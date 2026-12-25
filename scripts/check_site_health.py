#!/usr/bin/env python3
"""KubeDojo Site Health Check — validates content integrity for Starlight (Astro).

Checks:
  1. Frontmatter (title, sidebar.order)
  2. Slug fields for dotted filenames
  3. Internal links and sidebar links resolve on the built site (every locale route);
     each redirect reaches a real page in one hop (no chain, loop or missing target)
  4. No .md extension in internal links
  5. No README.md files
  6. Ukrainian file placement
  7. Module count vs STATUS.md
  8. Index files reference their child modules
  9. Module naming consistency (X.Y format)
  10. Empty directories
  11. Sidebar config references valid directories
  12. No orphaned modules (every module dir has index.md)
  13. Title matches filename numbering
  14. Published routes removed since the base ref have a redirect
  15. No link carries userinfo (user@ before the domain), also inside an embedded or encoded URL
  16. No Markdown inside a raw-HTML <details>/<summary> block (code spans, emphasis or
      links in a summary; a Markdown answer with no blank line after the summary)
  17. A lab that creates its kind cluster with --kubeconfig also deletes it with --kubeconfig
  18. Such a lab (English pages) deletes its kind cluster only after checking that Docker
      answers from the daemon Setup recorded (`docker info --format '{{.ID}}'`)
  19. On every English page that mentions a docker-id record (selected by content),
      an expected refusal matches the message the task names (a branch chosen only by a
      value test is not a refusal), Setup writes the record, lost-session recovery reads
      it, and every removal of it, fenced or in prose, writes it back when a later
      step fails. On every English page whose fenced `kind delete cluster --name "$X"`
      deletes a name derived from a run directory's suffix, Cleanup derives that name
      itself or compares the supplied one with it and refuses on a mismatch.
  20. Internal links in the built HTML resolve (only with --dist-only, after a build)

Checks 3 and 14 model the routes the Astro/Starlight build publishes (see
"Site route model" below) instead of reading the built site, so the job needs
no build. Check 14 compares against a git base ref (``--base-ref``; default:
the merge base with ``origin/main``).
"""

import argparse
import bisect
import html
import json
import multiprocessing
import posixpath
import re
import subprocess
import sys
import unicodedata
from collections.abc import Iterable, Mapping
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit

REPO_ROOT = Path(__file__).parent.parent
DOCS_DIR = REPO_ROOT / "src" / "content" / "docs"
PAGES_DIR = REPO_ROOT / "src" / "pages"
PUBLIC_DIR = REPO_ROOT / "public"
CONFIG_FILE = REPO_ROOT / "astro.config.mjs"
DOCS_PREFIX = "src/content/docs/"
PAGES_PREFIX = "src/pages/"
CONFIG_PATH = "astro.config.mjs"
DEFAULT_BASE_REMOTE_REF = "origin/main"
# A local `git cat-file --batch` over every changed docs file takes well under a
# second; a minute means git is stuck (for example on a lock), not slow.
GIT_TIMEOUT_SECONDS = 60


@dataclass
class _Results:
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    total_files: int | None = None
    module_count: int | None = None
    links_checked: int | None = None


_results = _Results()


def _is_ignored_content_file(path: Path) -> bool:
    return path.name.endswith(".staging.md")


def _iter_markdown_files():
    for md in DOCS_DIR.rglob("*.md"):
        if not _is_ignored_content_file(md):
            yield md


def _iter_module_files():
    for md in DOCS_DIR.rglob("module-*.md"):
        if not _is_ignored_content_file(md):
            yield md


def error(msg: str) -> None:
    _results.errors.append(msg)


def warn(msg: str) -> None:
    _results.warnings.append(msg)


def _read_frontmatter(content: str) -> str | None:
    """Return the frontmatter block, or None if absent or malformed."""
    if not content.startswith("---"):
        return None
    parts = content.split("---", 2)
    return parts[1] if len(parts) >= 3 else None


# ── Site route model ─────────────────────────────────────────────────────────
#
# Astro builds one page per docs entry. Starlight serves an entry at /<id>/
# (trailingSlash: 'always'), where <id> is the frontmatter `slug` or the
# slugified file path without `/index`. Every default-locale entry is also
# rendered at /<locale>/<id>/ for each other locale that has no translation
# with that id (Starlight fallback pages). The browser resolves a relative
# href against that page URL, so `../x/` written in `a/b/page.md` (served at
# /a/b/page/) points to /a/b/x/, never to the file-relative a/x.
# Starlight: https://starlight.astro.build/guides/i18n/#fallback-content
# Astro:     https://docs.astro.build/en/reference/configuration-reference/#trailingslash

DOCS_EXTENSIONS = (".markdown", ".mdown", ".mkdn", ".mkd", ".mdwn", ".md", ".mdx")
ENDPOINT_EXTENSIONS = (".js", ".ts", ".mjs", ".mts")
SLUG_RE = re.compile(r"^slug:\s*(.+?)\s*$", re.MULTILINE)
SITE_RE = re.compile(r"^\s*site:\s*(['\"])([^'\"\n]+)\1", re.MULTILINE)
TRAILING_SLASH_RE = re.compile(r"^\s*trailingSlash:\s*(['\"])(\w+)\1", re.MULTILINE)
DEFAULT_LOCALE_RE = re.compile(r"^\s*defaultLocale:\s*(['\"])(\w+)\1", re.MULTILINE)
LOCALES_BLOCK_RE = re.compile(r"^\s*locales:\s*\{(.*?)^\s*\},", re.MULTILINE | re.DOTALL)
LOCALE_KEY_RE = re.compile(r"^\s*(?:(['\"])([\w-]+)\1|([\w-]+))\s*:\s*\{", re.MULTILINE)
REDIRECTS_BLOCK_RE = re.compile(r"^\s*redirects:\s*\{(.*?)^\s*\},", re.MULTILINE | re.DOTALL)
REDIRECT_PAIR_RE = re.compile(r"(['\"])(/[^'\"\n]*)\1\s*:\s*(['\"])(/[^'\"\n]*)\3\s*,?")
SIDEBAR_LINK_RE = re.compile(r"""\blink\s*:\s*(?:"([^"\n]+)"|'([^'\n]+)')""")
NOT_FOUND_PAGE = "/404.html"


class RouteModelError(ValueError):
    """The site configuration cannot be modelled; the link checks fail closed."""


@dataclass(frozen=True)
class SiteConfig:
    origin: str
    locales: tuple[str, ...]
    redirects: dict[str, str]
    sidebar_links: tuple[str, ...] = ()
    redirect_lines: Mapping[str, int] = field(default_factory=dict)
    sidebar_link_lines: tuple[int, ...] = ()


@dataclass
class RouteModel:
    config: SiteConfig
    page_routes: dict[str, list[str]]  # docs-relative source -> routes, primary first
    routes: set[str]  # every page route the build emits (docs, fallbacks, src/pages)
    files: set[str]  # site paths of files copied from public/

    @property
    def published(self) -> set[str]:
        """Every path a visitor can reach: page routes plus redirect sources."""
        return self.routes | set(self.config.redirects)

    def resolves(self, path: str) -> bool:
        """True when GitHub Pages serves `path` without a 404."""
        if path in self.routes or path in self.config.redirects or path in self.files:
            return True
        # GitHub Pages answers /dir with a 301 to /dir/ when dir/index.html exists.
        slashed = path + "/"
        return not path.endswith("/") and (slashed in self.routes or slashed in self.config.redirects)


def _normalize_site_path(path: str) -> str:
    """Normalize a site path to /leading/and/trailing/slash/ form."""
    clean = path.strip().strip('"').strip("'").replace("\\", "/")
    clean = clean.strip("/")
    return f"/{clean}/" if clean else "/"


def strip_js_comments(text: str) -> str:
    """Blank `//` and `/* */` comments outside string literals, keeping every newline.

    The config parser reads settings with line-anchored patterns, so a
    commented-out redirect or setting must not count as live configuration.
    Regex literals are not modelled; astro.config.mjs uses none.
    """
    out: list[str] = []
    i, n = 0, len(text)
    quote: str | None = None
    while i < n:
        ch = text[i]
        if quote is not None:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(text[i + 1])
                i += 2
                continue
            if ch == quote:
                quote = None
            i += 1
        elif ch in "'\"`":
            quote = ch
            out.append(ch)
            i += 1
        elif text.startswith("//", i):
            end = text.find("\n", i)
            i = n if end < 0 else end
        elif text.startswith("/*", i):
            end = text.find("*/", i + 2)
            if end < 0:
                raise RouteModelError(f"{CONFIG_PATH} has an unterminated /* comment")
            out.append("\n" * text.count("\n", i, end))
            i = end + 2
        else:
            out.append(ch)
            i += 1
    return "".join(out)


def parse_site_config(config_text: str) -> SiteConfig:
    """Read the settings the route model depends on from astro.config.mjs."""
    config_text = strip_js_comments(config_text)
    site = SITE_RE.search(config_text)
    if not site:
        raise RouteModelError(f"{CONFIG_PATH} has no `site:` URL; links cannot be resolved")
    origin = urlsplit(site.group(2))
    normalized_origin = _url_origin(origin)
    if (
        normalized_origin is None
        or origin.username is not None
        or origin.password is not None
    ):
        line_no = config_text.count("\n", 0, site.start()) + 1
        host = safe_href_host(site.group(2))
        raise RouteModelError(f"{CONFIG_PATH}:{line_no} ({host}) `site:` is not an http(s) URL")
    trailing = TRAILING_SLASH_RE.search(config_text)
    if not trailing or trailing.group(2) != "always":
        found = trailing.group(2) if trailing else "unset"
        raise RouteModelError(
            f"{CONFIG_PATH} trailingSlash is {found!r}; the route model supports only 'always'"
        )
    default_locale = DEFAULT_LOCALE_RE.search(config_text)
    if default_locale and default_locale.group(2) != "root":
        raise RouteModelError(
            f"{CONFIG_PATH} defaultLocale is {default_locale.group(2)!r}; "
            "the route model supports only 'root'"
        )
    locales: tuple[str, ...] = ()
    if re.search(r"^\s*locales:", config_text, re.MULTILINE):
        locales_block = LOCALES_BLOCK_RE.search(config_text)
        if not locales_block:
            raise RouteModelError(f"{CONFIG_PATH} `locales:` block could not be read")
        keys = (quoted or bare for _, quoted, bare in LOCALE_KEY_RE.findall(locales_block.group(1)))
        locales = tuple(key for key in keys if key != "root")
    redirects: dict[str, str] = {}
    redirect_lines: dict[str, int] = {}
    if re.search(r"^\s*redirects:", config_text, re.MULTILINE):
        redirects_block = REDIRECTS_BLOCK_RE.search(config_text)
        if not redirects_block:
            raise RouteModelError(f"{CONFIG_PATH} `redirects:` block could not be read")
        body = redirects_block.group(1)
        body_start_line = config_text.count("\n", 0, redirects_block.start(1)) + 1
        stripped_body = REDIRECT_PAIR_RE.sub(
            lambda m: "\n" * m.group(0).count("\n"), body
        )
        for offset, raw_line in enumerate(stripped_body.splitlines()):
            if raw_line.strip().strip(","):
                raise RouteModelError(
                    f"{CONFIG_PATH}:{body_start_line + offset} redirects must map a "
                    "'/path/' string to a '/path/' string; cannot read entry"
                )
        for match in REDIRECT_PAIR_RE.finditer(body):
            source = _normalize_site_path(match.group(2))
            target = _normalize_site_path(match.group(4))
            redirects[source] = target
            redirect_lines[source] = body_start_line + body.count("\n", 0, match.start())
    sidebar_matches = list(SIDEBAR_LINK_RE.finditer(config_text))
    sidebar_links = tuple(
        m.group(1) if m.group(1) is not None else m.group(2) for m in sidebar_matches
    )
    sidebar_link_lines = tuple(
        config_text.count("\n", 0, m.start()) + 1 for m in sidebar_matches
    )
    return SiteConfig(
        origin=normalized_origin,
        locales=locales,
        redirects=redirects,
        sidebar_links=sidebar_links,
        redirect_lines=redirect_lines,
        sidebar_link_lines=sidebar_link_lines,
    )


def _slugify_segment(segment: str) -> str:
    """Astro's path slug for one segment (github-slugger on ASCII file names)."""
    lowered = segment.lower()
    return re.sub(r"[^\w\- ]", "", lowered).replace(" ", "-")


def docs_entry_id(rel: str, content: str) -> str:
    """Return the collection id Astro gives a docs file (frontmatter slug wins)."""
    match = SLUG_RE.search(_read_frontmatter(content) or "")
    if match:
        entry_id = match.group(1).strip("'\"").strip("/")
    else:
        stem = rel.rsplit(".", 1)[0]
        segments = [_slugify_segment(seg) for seg in stem.split("/")]
        if segments[-1] == "index":
            segments.pop()
        entry_id = "/".join(segments)
    return "" if entry_id == "index" else entry_id


def is_docs_entry(rel: str) -> bool:
    """Mirror the docs loader glob in src/content.config.ts."""
    name = rel.rsplit("/", 1)[-1]
    return (
        name.endswith(DOCS_EXTENSIONS)
        and not name.startswith("_")
        and ".staging." not in name
    )


def static_page_route(rel: str) -> str | None:
    """Route for a src/pages-relative file, or None when it is dynamic or not a page."""
    if "[" in rel or rel.rsplit("/", 1)[-1].startswith("_"):
        return None
    if rel.endswith((".astro", ".md")):
        stem = rel.rsplit(".", 1)[0]
        if stem == "index":
            return "/"
        return _normalize_site_path(stem.removesuffix("/index"))
    if rel.endswith(ENDPOINT_EXTENSIONS):
        return "/" + rel.rsplit(".", 1)[0]
    return None


def _page_route(entry_id: str) -> str:
    return f"/{entry_id}/" if entry_id else "/"


def build_route_model(
    docs: Mapping[str, str],
    pages: Iterable[str],
    public_files: Iterable[str],
    config: SiteConfig,
) -> RouteModel:
    """Model the routes the build emits.

    ``docs`` maps docs-relative paths to file text, ``pages`` lists
    src/pages-relative paths and ``public_files`` lists public/-relative paths.
    """
    ids: dict[str, str] = {}
    for rel in sorted(docs):
        if is_docs_entry(rel):
            ids[rel] = docs_entry_id(rel, docs[rel])
    known_ids = set(ids.values())
    page_routes: dict[str, list[str]] = {}
    for rel, entry_id in ids.items():
        first = entry_id.split("/", 1)[0]
        # Astro writes the root 404 entry to /404.html, which GitHub Pages serves
        # for every missing path; /404/ itself is not a page.
        routes = [NOT_FOUND_PAGE] if entry_id == "404" else [_page_route(entry_id)]
        if first not in config.locales:
            for locale in config.locales:
                localized = f"{locale}/{entry_id}" if entry_id else locale
                if localized not in known_ids:
                    routes.append(_page_route(localized))
        page_routes[rel] = routes
    routes = {route for entries in page_routes.values() for route in entries}
    routes.update(route for rel in pages if (route := static_page_route(rel)))
    files = {"/" + rel for rel in public_files} | {"/404.html"}
    return RouteModel(config=config, page_routes=page_routes, routes=routes, files=files)


def _read_tree_files(root: Path) -> dict[str, str]:
    if not root.is_dir():
        return {}
    return {
        path.relative_to(root).as_posix(): path.read_text(errors="replace")
        for path in root.rglob("*")
        if path.is_file()
    }


def read_docs() -> dict[str, str]:
    """Text of every docs entry in the working tree, keyed by its docs-relative path."""
    return {rel: text for rel, text in _read_tree_files(DOCS_DIR).items() if is_docs_entry(rel)}


def load_route_model() -> tuple[RouteModel, dict[str, str]]:
    """Route model for the working tree, with the docs texts it was built from."""
    if not CONFIG_FILE.exists():
        raise RouteModelError(f"{CONFIG_PATH} not found")
    config = parse_site_config(CONFIG_FILE.read_text(errors="replace"))
    docs = read_docs()
    pages = sorted(_read_tree_files(PAGES_DIR)) if PAGES_DIR.is_dir() else []
    public = [
        path.relative_to(PUBLIC_DIR).as_posix() for path in PUBLIC_DIR.rglob("*") if path.is_file()
    ] if PUBLIC_DIR.is_dir() else []
    return build_route_model(docs, pages, public, config), docs


# ── Link extraction and browser resolution ───────────────────────────────────

FENCE_RE = re.compile(r"^\s*(`{3,}|~{3,})")
INLINE_CODE_RE = re.compile(r"(`+)(?:.+?)\1")
# Kept for external callers (scripts/quality/build_source_receipt.py imports HTML_HREF_RE
# and reads group(1)). extract_links uses _HTML_HREF_RE below for matched-quote handling.
HTML_HREF_RE = re.compile(r"\bhref\s*=\s*[\"']([^\"']+)[\"']")
FRONTMATTER_LINK_RE = re.compile(r"^\s*(?:-\s*)?link:\s*['\"]?([^'\"\s#]+)")

_HTML_NON_LINK_OPEN_RE = re.compile(r"<!--|<(code|pre)(?=[\s/>]|$)", re.IGNORECASE)
_CODE_CLOSE_RE = re.compile(r"</code\s*>", re.IGNORECASE)
_PRE_CLOSE_RE = re.compile(r"</pre\s*>", re.IGNORECASE)
_HTML_TAG_START_RE = re.compile(r"<[A-Za-z][A-Za-z0-9:._-]*(?=[\s/>])")
_LIST_ITEM_START_RE = re.compile(r"^[ ]{0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)")
_FOOTNOTE_DEF_START_RE = re.compile(r"^[ ]{0,3}\[\^[^\]\n]+\]:")
_REF_DEF_HEAD_RE = re.compile(
    r"^[ ]{0,3}(?:(?:>[ ]?)+|(?:[-+*]|\d{1,9}[.)])[ \t]+)?\[(?!\^)(?=[^\[\]\n]*\S)(?:[^\[\]\\]++|\\.)++\]:[ \t]*(?:\n[ \t]*)?",
    re.MULTILINE,
)
_REF_DEF_TRAIL_RE = re.compile(
    r"""(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'|\([^()\n]*\)))?[ \t]*(?:\n|\Z)"""
)
_BRACKET_RE = re.compile(r"[\[\]]|\n[ \t]*\n")
_WHITESPACE_CONTROL_RE = re.compile(r"[\x00-\x20\x7f]")
_PAREN_OR_ESC_RE = re.compile(r"\\.|[()]")
_DEST_SPECIAL_RE = re.compile(r"[\\()\x00-\x20\x7f]")
_MAX_PAREN_DEPTH = 32
_HTML_HREF_RE = re.compile(
    r"""(?<![\w-])href\s*=\s*(?:"([^"\n]+)"|'([^'\n]+)')""",
    re.IGNORECASE,
)
_ANGLE_AUTOLINK_RE = re.compile(
    r"<([A-Za-z][A-Za-z0-9+.-]{1,31}:[^\x00-\x20<>]+)>"
)
_BARE_URL_SCHEMES = frozenset({"http", "https", "ftp", "ws", "wss"})
_BARE_URL_TAIL_RE = re.compile(r"""[^\s<>"'`|]+""")
_BARE_URL_TRAILING_PUNCT = frozenset("?!.,:*_~\"'")
_ENTITY_BODY_CHARS = frozenset(
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#"
)
_HTML_NON_LINK_HINT_RE = re.compile(r"<!--|<code\b|<pre\b", re.IGNORECASE)
_HREF_HINT_RE = re.compile(r"href\s*=", re.IGNORECASE)
_UNSAFE_HOST_CHARS = frozenset("%&;@?#/\\ \t\r\n")


def _url_origin(parsed) -> str | None:
    """Normalized ``scheme://host[:port]`` origin without userinfo, matching browser URL.origin."""
    scheme = parsed.scheme.lower()
    if scheme not in ("http", "https"):
        return None
    try:
        host = parsed.hostname
        port = parsed.port
    except ValueError:
        return None
    if not host:
        return None
    default_port = 80 if scheme == "http" else 443
    netloc = f"[{host}]" if ":" in host else host
    if port is not None and port != default_port:
        netloc = f"{netloc}:{port}"
    return f"{scheme}://{netloc}"


def safe_href_host(href: str, fallback_origin: str | None = None) -> str:
    """Return only the host of ``href`` (or of ``fallback_origin`` for relative links).

    Never returns userinfo, paths, queries, fragments or raw URL text, so public
    logs cannot expose credentials or tokens carried in a link.
    """
    fallback = ""
    if fallback_origin:
        try:
            fallback = urlsplit(fallback_origin).hostname or ""
        except ValueError:
            fallback = ""
    raw = html.unescape(href.strip())
    if raw:
        try:
            host = urlsplit(raw).hostname
        except ValueError:
            host = None
        if host and not any(
            ord(ch) <= 0x20 or ord(ch) == 0x7F or ch in _UNSAFE_HOST_CHARS for ch in host
        ):
            return host
    return fallback or "<unknown-host>"


def fenced_lines(lines: list[str]) -> list[bool]:
    """Per line, whether it belongs to fenced code (its opening and closing fence included).

    A fence closes on a line holding only the same character, at least as many times.
    """
    flags: list[bool] = []
    fence: str | None = None
    for line in lines:
        marker = FENCE_RE.match(line)
        if fence is not None:
            closes = (
                marker is not None
                and marker.group(1)[0] == fence[0]
                and len(marker.group(1)) >= len(fence)
                and not line.strip()[len(marker.group(1)):].strip()
            )
            if closes:
                fence = None
            flags.append(True)
        elif marker:
            fence = marker.group(1)
            flags.append(True)
        else:
            flags.append(False)
    return flags


def _read_link_destination(text: str, pos: int) -> tuple[str, int, int] | None:
    """Read a CommonMark link destination at ``pos``: ``<...>`` or balanced parentheses.

    Returns ``(destination, destination_start, end_offset)`` or ``None``.
    """
    n = len(text)
    if pos >= n:
        return None
    if text[pos] == "<":
        dstart = pos + 1
        p = dstart
        while p < n and text[p] not in ">\n":
            if text[p] == "\\" and p + 1 < n:
                p += 2
            elif text[p] == "<":
                return None
            else:
                p += 1
        if p < n and text[p] == ">" and p > dstart:
            return text[dstart:p], dstart, p + 1
        return None
    dstart = pos
    p = pos
    depth = 0
    while p < n:
        match = _DEST_SPECIAL_RE.search(text, p)
        if match is None:
            p = n
            break
        p = match.start()
        ch = text[p]
        if ord(ch) <= 0x20 or ord(ch) == 0x7F:
            break
        if ch == "\\":
            if p + 1 < n and text[p + 1] not in "\r\n":
                p += 2
            else:
                p += 1
        elif ch == "(":
            depth += 1
            if depth > _MAX_PAREN_DEPTH:
                return None
            p += 1
        else:
            if depth == 0:
                break
            depth -= 1
            p += 1
    if depth != 0 or p == dstart:
        return None
    return text[dstart:p], dstart, p


def _strip_bare_url_trailing(raw: str) -> str:
    """Trim sentence punctuation and unmatched closing brackets from a bare URL (GFM §6.9)."""
    end = len(raw)
    open_parens = raw.count("(")
    close_parens = raw.count(")")
    open_brackets = raw.count("[")
    close_brackets = raw.count("]")
    while end > 0:
        last = raw[end - 1]
        if last in _BARE_URL_TRAILING_PUNCT:
            end -= 1
        elif last == ")":
            if close_parens > open_parens:
                close_parens -= 1
                end -= 1
            else:
                break
        elif last == "]":
            if close_brackets > open_brackets:
                close_brackets -= 1
                end -= 1
            else:
                break
        elif last == ";":
            k = end - 2
            while k >= 0 and raw[k] in _ENTITY_BODY_CHARS:
                k -= 1
            if 0 <= k < end - 2 and raw[k] == "&":
                break
            end -= 1
        else:
            break
    return raw[:end]


def _indented_code_lines(lines: list[str], fenced: list[bool]) -> list[bool]:
    """Per line, whether it belongs to a 4-space/tab CommonMark indented code block."""
    flags: list[bool] = []
    prev_blank = True
    in_code = False
    in_container = False
    for line, is_fenced in zip(lines, fenced, strict=True):
        if is_fenced:
            in_code = False
            prev_blank = False
            flags.append(False)
            continue
        if not line.strip():
            prev_blank = True
            flags.append(False)
            continue
        if line.startswith(("    ", "\t")):
            if in_code or (prev_blank and not in_container):
                in_code = True
                flags.append(True)
            else:
                in_code = False
                flags.append(False)
        else:
            in_code = False
            if _LIST_ITEM_START_RE.match(line) or _FOOTNOTE_DEF_START_RE.match(line):
                in_container = True
            elif not line.startswith((" ", "\t")):
                in_container = False
            flags.append(False)
        prev_blank = False
    return flags


def _at_block_indent(text: str, start: int) -> bool:
    """True when ``start`` follows a line start (or index 0) by at most three spaces."""
    i = start
    spaces = 0
    while i > 0 and text[i - 1] == " ":
        spaces += 1
        if spaces > 3:
            return False
        i -= 1
    return i == 0 or text[i - 1] == "\n"


def _mask_html_non_links(text: str) -> str:
    """Blank HTML comments and ``<code>``/``<pre>`` elements in linear time, keeping newlines."""
    spans: list[tuple[int, int]] = []
    pos = 0
    n = len(text)
    no_gt = False
    no_comment_close = False
    no_close = {"code": False, "pre": False}
    while (match := _HTML_NON_LINK_OPEN_RE.search(text, pos)) is not None:
        if _escaped(text, match.start()):
            pos = match.end()
            continue
        tag = match.group(1)
        if tag is None:
            if no_comment_close:
                if _at_block_indent(text, match.start()):
                    spans.append((match.start(), n))
                    break
                pos = match.end()
                continue
            close = text.find("-->", match.end())
            if close == -1:
                no_comment_close = True
                if _at_block_indent(text, match.start()):
                    spans.append((match.start(), n))
                    break
                pos = match.end()
                continue
            end = close + 3
            spans.append((match.start(), end))
            pos = end
            continue
        kind = tag.lower()
        if no_gt or no_close[kind]:
            pos = match.end()
            continue
        gt = text.find(">", match.end())
        if gt == -1:
            no_gt = True
            pos = match.end()
            continue
        if text[gt - 1] == "/":
            spans.append((match.start(), gt + 1))
            pos = gt + 1
            continue
        closer_re = _CODE_CLOSE_RE if kind == "code" else _PRE_CLOSE_RE
        close_match = closer_re.search(text, gt + 1)
        if close_match is None:
            no_close[kind] = True
            pos = match.end()
            continue
        spans.append((match.start(), close_match.end()))
        pos = close_match.end()
    return _blank_spans(text, spans)


def _mask_html_tags(text: str) -> str:
    """Blank HTML/JSX start tags in linear time so non-href attributes are not read as bare URLs."""
    if "<" not in text:
        return text
    spans: list[tuple[int, int]] = []
    pos = 0
    n = len(text)
    while (match := _HTML_TAG_START_RE.search(text, pos)) is not None:
        p = match.end()
        quote: str | None = None
        last_non_ws = ""
        while p < n:
            ch = text[p]
            if quote is not None:
                if ch == quote:
                    quote = None
                elif ch == "\n" and p + 1 < n and text[p + 1] == "\n":
                    pos = p + 1
                    break
            elif ch in "\"'" and last_non_ws == "=":
                quote = ch
            elif ch == ">":
                spans.append((match.start(), p + 1))
                pos = p + 1
                break
            elif ch == "<":
                pos = p
                break
            elif ch == "\n" and p + 1 < n and text[p + 1] == "\n":
                pos = p + 1
                break
            if ch not in " \t\r\n":
                last_non_ws = ch
            p += 1
        else:
            break
    return _blank_spans(text, spans)


def _blank_spans(text: str, spans: list[tuple[int, int]]) -> str:
    """Replace ``spans`` in ``text`` with spaces while preserving every newline."""
    if not spans:
        return text
    spans.sort()
    parts: list[str] = []
    cursor = 0
    for begin, end in spans:
        begin = max(begin, cursor)
        if begin >= end:
            continue
        parts.append(text[cursor:begin])
        chunk = text[begin:end]
        parts.append(re.sub(r"[^\n]", " ", chunk) if "\n" in chunk else " " * len(chunk))
        cursor = end
    parts.append(text[cursor:])
    return "".join(parts)


def extract_links(content: str, *, allow_indented_code: bool = True) -> list[tuple[int, str]]:
    """Return (line, href) for every link a reader can click in a docs file.

    Covers Markdown inline links (with angle-bracketed or balanced-parentheses
    destinations; not images, which Astro resolves file-relative at build time),
    link reference definitions, angle-bracket autolinks, bare URLs, HTML/JSX
    ``href`` attributes (with matched single or double quotes) and frontmatter
    ``link:`` values (hero actions, prev/next). Fenced code, indented code
    (when ``allow_indented_code`` is true; disabled for MDX), inline code, HTML
    comments and raw ``<code>``/``<pre>`` spans are skipped.
    """
    links: list[tuple[int, str]] = []
    lines = content.split("\n")
    start = 0
    if lines and lines[0].strip() == "---":
        for index in range(1, len(lines)):
            if lines[index].strip() == "---":
                for line_no in range(1, index):
                    match = FRONTMATTER_LINK_RE.match(lines[line_no])
                    if match:
                        links.append((line_no + 1, match.group(1)))
                start = index + 1
                break
    # Blank fenced code, indented code, inline code, HTML comments and <code>/<pre> while keeping line numbers.
    body = lines[start:]
    fenced = fenced_lines(body)
    indented = _indented_code_lines(body, fenced) if allow_indented_code else [False] * len(body)
    prose = [""] * start + [
        "" if (is_fenced or is_indented) else (
            INLINE_CODE_RE.sub(lambda m: " " * len(m.group(0)), line) if "`" in line else line
        )
        for line, is_fenced, is_indented in zip(body, fenced, indented, strict=True)
    ]
    cur = "\n".join(prose)
    if "<" in cur and _HTML_NON_LINK_HINT_RE.search(cur):
        cur = _mask_html_non_links(cur)

    line_starts = [0]
    pos = 0
    while (nl := cur.find("\n", pos)) != -1:
        line_starts.append(nl + 1)
        pos = nl + 1

    def line_of(offset: int) -> int:
        return bisect.bisect_right(line_starts, offset)

    # 1. Link reference definitions ([label]: destination "optional title"), excluding GFM footnotes.
    if "]:" in cur:
        spans: list[tuple[int, int]] = []
        for match in _REF_DEF_HEAD_RE.finditer(cur):
            parsed = _read_link_destination(cur, match.end())
            if parsed is None:
                continue
            dest, dstart, dend = parsed
            trail = _REF_DEF_TRAIL_RE.match(cur, dend)
            if trail is None:
                continue
            links.append((line_of(dstart), dest))
            spans.append((match.start(), trail.end()))
        cur = _blank_spans(cur, spans)

    # 2. Markdown inline links and images (linear-time bracket stack + cached paren matching).
    if "](" in cur:
        spans = []
        n = len(cur)
        opens: list[int] = []
        run_start = run_end = -1
        run_pairs: dict[int, int] = {}
        run_last_unmatched = -1
        no_title_close = {'"': False, "'": False, ")": False}
        idx = 0
        while (bmatch := _BRACKET_RE.search(cur, idx)) is not None:
            pos_b = bmatch.start()
            if cur[pos_b] == "\n":
                opens.clear()
                idx = bmatch.end()
                continue
            if _escaped(cur, pos_b):
                idx = pos_b + 1
                continue
            if cur[pos_b] == "[":
                opens.append(pos_b)
                idx = pos_b + 1
                continue
            if not opens:
                idx = pos_b + 1
                continue
            open_pos = opens.pop()
            if pos_b + 1 >= n or cur[pos_b + 1] != "(":
                idx = pos_b + 1
                continue
            lparen = pos_b + 1
            is_image = (
                open_pos > 0
                and cur[open_pos - 1] == "!"
                and not _escaped(cur, open_pos - 1)
            )
            link_start = open_pos - 1 if is_image else open_pos
            p = lparen + 1
            while p < n and cur[p] in " \t":
                p += 1
            if p < n and cur[p] == "\n":
                p += 1
                while p < n and cur[p] in " \t":
                    p += 1
            if (
                p == lparen + 1
                and p < n
                and cur[p] != "<"
                and not (ord(cur[p]) <= 0x20 or ord(cur[p]) == 0x7F)
            ):
                if not (run_start <= lparen < run_end):
                    ws_match = _WHITESPACE_CONTROL_RE.search(cur, lparen)
                    run_start = lparen
                    run_end = ws_match.start() if ws_match is not None else n
                    run_pairs = {}
                    pstack: list[int] = []
                    for pm in _PAREN_OR_ESC_RE.finditer(cur, run_start, run_end):
                        tok = pm.group(0)
                        if tok == "(":
                            pstack.append(pm.start())
                        elif tok == ")" and pstack:
                            run_pairs[pstack.pop()] = pm.start()
                    run_last_unmatched = pstack[-1] if pstack else -1
                if lparen in run_pairs:
                    close_p = run_pairs[lparen]
                    parsed = (cur[p:close_p], p, close_p) if close_p > p else None
                elif lparen == run_last_unmatched and run_end > p:
                    parsed = (cur[p:run_end], p, run_end)
                else:
                    parsed = None
            else:
                parsed = _read_link_destination(cur, p)
            end: int | None = None
            if parsed is not None:
                dest, dstart, dend = parsed
                q = dend
                saw_nl = False
                while q < n and cur[q] in " \t\n":
                    if cur[q] == "\n":
                        if saw_nl:
                            break
                        saw_nl = True
                    q += 1
                if q > dend and q < n and cur[q] in "\"'(":
                    opener = cur[q]
                    closer = ")" if opener == "(" else opener
                    if not no_title_close[closer]:
                        q += 1
                        while q < n and cur[q] != closer:
                            if cur[q] == "\\" and q + 1 < n:
                                q += 2
                            elif (opener == "(" and cur[q] == "(") or (
                                cur[q] == "\n" and q + 1 < n and cur[q + 1] == "\n"
                            ):
                                break
                            else:
                                q += 1
                        if q >= n:
                            no_title_close[closer] = True
                        elif cur[q] == closer:
                            q += 1
                            saw_nl = False
                            while q < n and cur[q] in " \t\n":
                                if cur[q] == "\n":
                                    if saw_nl:
                                        break
                                    saw_nl = True
                                q += 1
                if q < n and cur[q] == ")":
                    end = q + 1
            if end is not None and parsed is not None:
                if not is_image:
                    links.append((line_of(parsed[1]), parsed[0]))
                    opens.clear()
                spans.append((link_start, end))
                idx = end
            else:
                idx = pos_b + 1
        cur = _blank_spans(cur, spans)

    # 3. HTML/JSX href attributes (matched quotes, allowing the other quote kind inside).
    if "=" in cur and _HREF_HINT_RE.search(cur):
        spans = []
        for match in _HTML_HREF_RE.finditer(cur):
            dest = match.group(1) if match.group(1) is not None else match.group(2)
            dstart = match.start(1) if match.group(1) is not None else match.start(2)
            links.append((line_of(dstart), dest))
            spans.append((match.start(), match.end()))
        cur = _blank_spans(cur, spans)

    # 4. CommonMark angle-bracket autolinks (<scheme:path>).
    if "<" in cur and ":" in cur:
        spans = []
        for match in _ANGLE_AUTOLINK_RE.finditer(cur):
            if _escaped(cur, match.start()):
                continue
            links.append((line_of(match.start(1)), match.group(1)))
            spans.append((match.start(), match.end()))
        cur = _blank_spans(cur, spans)

    # Blank remaining HTML/JSX tags so non-href attributes (<img src=...>, <Card url=...>)
    # are not mistaken for bare URLs.
    cur = _mask_html_tags(cur)

    # 5. Bare URLs (GFM extended autolinks), anchored on "://" for linear-time scanning.
    pos = 0
    while (sep := cur.find("://", pos)) != -1:
        s = sep
        while s > 0 and cur[s - 1].isalpha():
            s -= 1
        scheme = cur[s:sep].lower()
        if scheme in _BARE_URL_SCHEMES and (
            s == 0 or not (cur[s - 1].isalnum() or cur[s - 1] in "_:/\\")
        ):
            tail = _BARE_URL_TAIL_RE.match(cur, sep + 3)
            if tail is not None:
                raw = _strip_bare_url_trailing(cur[s : tail.end()])
                if len(raw) > sep - s + 3:
                    links.append((line_of(s), raw))
                pos = tail.end()
                continue
        pos = sep + 3

    links.sort()
    return links


def resolve_internal_href(href: str, page_route: str, origin: str) -> str | None:
    """Resolve ``href`` as a browser does on ``page_route``.

    Returns the decoded site path for a same-origin link, or None for external,
    fragment-only, mailto/tel and other non-page links.
    """
    href = href.strip()
    if not href or href.startswith("#") or "{{" in href:
        return None
    try:
        scheme = urlsplit(href).scheme.lower()
    except ValueError:
        return None
    if scheme and scheme not in ("http", "https"):
        return None
    try:
        resolved = urlsplit(urljoin(origin + page_route, href))
    except ValueError:
        return None
    if _url_origin(resolved) != _url_origin(urlsplit(origin)):
        return None
    path = unquote(resolved.path) or "/"
    # urljoin keeps dot segments it cannot apply (`/a/..`); normalize like a browser.
    if "/." in path:
        normalized = posixpath.normpath(path)
        path = normalized + "/" if path.endswith("/") and normalized != "/" else normalized
    return path


# Where a URL's authority starts, also for a URL embedded in another (an archive
# snapshot's /web/<timestamp>/https://..., a redirect parameter): after http(s),
# ws(s) or ftp and any number of slashes, after "scheme://" for other schemes, and
# after a protocol-relative run of two or more slashes that does not continue a
# word, scheme or path. Browsers read "\" as "/" there. The authority ends at "/",
# "\", "?" or "#"; a link is one whole URL, so a space or quote stays inside it.
URL_AUTHORITY_RE = re.compile(
    r"(?:\b(?:https?|wss?|ftp):[/\\]*|[a-z0-9+.-]:[/\\]{2}|(?<![\w:/\\])[/\\]{2,})([^/\\?#]*)",
    re.IGNORECASE,
)
# A Markdown backslash escape of ASCII punctuation other than "/" and "\".
MARKDOWN_ESCAPE_RE = re.compile(r"\\([!-.:-@\[\]-`{-~])")


def has_userinfo(href: str) -> bool:
    """True when ``href``, or a URL embedded in it, puts ``user@`` before its domain.

    Reads ``href`` as the Markdown renderer and the browser do: character references
    (``&#64;``) and Markdown escapes are decoded first. The authority is found before
    percent-decoding, as a browser finds it, so ``%2F@`` cannot end it early; the
    percent-decoded link is read as well, for a URL encoded inside another
    (``?to=https%3A%2F%2Fuser%40...``).
    """
    plain = MARKDOWN_ESCAPE_RE.sub(r"\1", html.unescape(href.strip()))
    return any(
        "@" in match.group(1)
        for variant in (plain, unquote(plain))
        for match in URL_AUTHORITY_RE.finditer(variant)
    )


def _is_relative_href(href: str) -> bool:
    """True for a path-relative href (``x/``, ``../x/``), whose target depends on the page URL."""
    href = href.strip()
    if not href or href.startswith(("/", "#")) or "{{" in href:
        return False
    try:
        return not urlsplit(href).scheme
    except ValueError:
        return False


def find_broken_links(
    model: RouteModel,
    docs: Mapping[str, str],
    links_by_doc: Mapping[str, list[tuple[int, str]]] | None = None,
) -> tuple[list[str], int]:
    """Return one message per link that 404s on a route its page renders at, and the link count.

    Messages name only file, line and host (never the full address, query, fragment or userinfo),
    because site-health logs are public.
    """
    problems: list[str] = []
    checked = 0
    origin = model.config.origin
    origin_host = safe_href_host(origin)
    for rel in sorted(model.page_routes):
        routes = model.page_routes[rel]
        doc_links = (
            links_by_doc[rel]
            if links_by_doc is not None
            else extract_links(docs[rel], allow_indented_code=not rel.endswith(".mdx"))
        )
        for line_no, href in doc_links:
            if NOT_FOUND_PAGE in routes and _is_relative_href(href):
                checked += 1
                host = safe_href_host(href, origin)
                problems.append(
                    f"{DOCS_PREFIX}{rel}:{line_no} ({host}) -> relative link on the 404 page, which "
                    "GitHub Pages serves at every missing URL; use a root-absolute path"
                )
                continue
            missing_routes: list[str] = []
            internal = False
            for route in routes:
                path = resolve_internal_href(href, route, origin)
                if path is None:
                    continue
                internal = True
                if not model.resolves(path):
                    missing_routes.append(route)
            checked += internal
            if missing_routes:
                host = safe_href_host(href, origin)
                where = ", ".join(missing_routes)
                problems.append(f"{DOCS_PREFIX}{rel}:{line_no} ({host}) -> missing page (on {where})")
    for source, target in sorted(model.config.redirects.items()):
        line_no = model.config.redirect_lines.get(source, 1)
        if target in model.config.redirects:
            problems.append(
                f"{CONFIG_PATH}:{line_no} ({origin_host}) -> redirect chains through another redirect"
            )
        elif not model.resolves(target):
            problems.append(
                f"{CONFIG_PATH}:{line_no} ({origin_host}) -> redirect points to a missing page"
            )
    for idx, link in enumerate(model.config.sidebar_links):
        line_no = (
            model.config.sidebar_link_lines[idx]
            if idx < len(model.config.sidebar_link_lines)
            else 1
        )
        try:
            has_scheme = bool(urlsplit(link).scheme)
        except ValueError:
            has_scheme = False
        if not has_scheme:
            # Starlight adds a leading slash, then the locale, whatever the link starts with.
            rooted = link if link.startswith("/") else f"/{link}"
            labeled_hrefs = [
                ("root", rooted),
                *((locale, f"/{locale}{rooted}") for locale in model.config.locales),
            ]
        else:
            labeled_hrefs = [("root", link)]
        resolved_pairs = [
            (label, path)
            for label, href in labeled_hrefs
            if (path := resolve_internal_href(href, "/", origin)) is not None
        ]
        checked += bool(resolved_pairs)
        failed_locales = [label for label, path in resolved_pairs if not model.resolves(path)]
        if failed_locales:
            host = safe_href_host(link, origin)
            locales_str = ", ".join(failed_locales)
            problems.append(
                f"{CONFIG_PATH}:{line_no} ({host}) -> sidebar link points to a missing page ({locales_str})"
            )
    return problems, checked


# ── Built-HTML link check (--dist-only) ──────────────────────────────────────

# Resolves every link as a browser does, with the WHATWG URL parser in Node. Reads
# {origin, pages: [{url, base, hrefs}]} on stdin; writes, per page and href, the
# same-origin URL path, or null for a link that leaves the site or stays on the page.
# A data: or javascript: <base href> is ignored, as the HTML Standard requires.
# https://html.spec.whatwg.org/multipage/semantics.html#set-the-frozen-base-url
RESOLVE_LINKS_JS = """
const { origin, pages } = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const parse = (href, base) => { try { return new URL(href, base); } catch { return null; } };
const bare = (url) => url.href.split('#', 1)[0];
const results = pages.map(({ url, base, hrefs }) => {
  const page = new URL(url);
  const candidate = base === null ? null : parse(base, page);
  const ignored = !candidate || ['data:', 'javascript:'].includes(candidate.protocol);
  const documentBase = ignored ? page : candidate;
  return hrefs.map((href) => {
    const target = parse(href, documentBase);
    if (!target || target.origin !== origin || bare(target) === bare(page)) return null;
    return target.pathname;
  });
});
process.stdout.write(JSON.stringify(results));
"""
# The HTML Standard's refresh steps: a delay, an optional separator, an optional `url=`, then
# the URL, which a leading quote ends at the next such quote. `5` alone reloads the page.
# https://html.spec.whatwg.org/multipage/semantics.html#shared-declarative-refresh-steps
META_REFRESH_URL_RE = re.compile(
    r"\s*[\d.]++(?=[\s;,])\s*+[;,]?+\s*+(?:url\s*+=\s*+)?+(?:(['\"])(.*?)(?:\1|\Z)|(.+))",
    re.IGNORECASE | re.DOTALL | re.ASCII,
)


class _BuiltLinkParser(HTMLParser):
    """Collect the links, meta-refresh targets and <base href> of one built HTML page."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.base: str | None = None
        self.links: dict[str, int] = {}  # href -> first line

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = {name: value or "" for name, value in attrs}
        href = values.get("href")
        if tag == "base" and self.base is None:
            self.base = href
        elif tag == "meta" and values.get("http-equiv", "").lower() == "refresh":
            match = META_REFRESH_URL_RE.match(values.get("content", ""))
            href = match.group(2) or match.group(3) if match else None
        elif tag not in ("a", "area"):
            return
        if href is not None and tag != "base":
            self.links.setdefault(href, self.getpos()[0])


def _parse_built_page(path: Path) -> tuple[str | None, dict[str, int]]:
    parser = _BuiltLinkParser()
    parser.feed(path.read_text(encoding="utf-8"))
    parser.close()
    return parser.base, parser.links


def find_broken_built_links(dist_dir: Path, origin: str) -> tuple[list[str], int, int]:
    """Return one message per built link that 404s, the link count and the page count."""
    files = {"/" + path.relative_to(dist_dir).as_posix() for path in dist_dir.rglob("*") if path.is_file()}
    # A top-level name longer than every built one, so nothing exists under it.
    absent = "x" * (1 + max((len(file.split("/")[1]) for file in files), default=0))
    sources: list[tuple[str, dict[str, int]]] = []
    pages = []
    names = sorted(file for file in files if file.endswith(".html"))
    # Reading thousands of pages takes nearly all of the time, so every core reads some. Forked
    # workers need no import of this file, which the tests load under another name.
    with ProcessPoolExecutor(mp_context=multiprocessing.get_context("fork")) as pool:
        parsed = list(pool.map(_parse_built_page, [dist_dir / name[1:] for name in names], chunksize=20))
    for name, (base, links) in zip(names, parsed, strict=True):
        url_path = re.sub(r"/index\.html$", "/", name)
        if name == NOT_FOUND_PAGE:
            # GitHub Pages serves this page at every missing URL, so no link on it may depend
            # on that URL. This one lies under an absent top-level name, has more segments than
            # the longest link has characters, so no link can climb out of it, and ends in a
            # segment too long for any link to spell.
            longest = max(map(len, links), default=0) + len(base or "")
            url_path = f"/{absent}" * longest + "/" + "x" * (longest + 1)
        sources.append((name, links))
        pages.append({"url": origin + quote(url_path), "base": base, "hrefs": list(links)})
    result = subprocess.run(
        ["node", "-e", RESOLVE_LINKS_JS],
        input=json.dumps({"origin": origin, "pages": pages}),
        stdout=subprocess.PIPE,
        check=True,
        encoding="utf-8",
        timeout=300,
    )
    problems: list[str] = []
    checked = 0
    for (name, links), targets in zip(sources, json.loads(result.stdout), strict=True):
        for (href, line_no), target in zip(links.items(), targets, strict=True):
            if target is None:
                continue
            checked += 1
            path = unquote(target)
            if path not in files and path.rstrip("/") + "/index.html" not in files:
                host = safe_href_host(href, origin)
                problems.append(f"{name[1:]}:{line_no} ({host}) -> missing page")
    return problems, checked, len(pages)


def check_built_links(dist_dir: Path) -> None:
    """Every internal link in the built HTML must reach a built page or file."""
    print(f"\n20. Internal links in the built HTML under {dist_dir} resolve...")
    origin = parse_site_config(CONFIG_FILE.read_text()).origin
    problems, checked, pages = find_broken_built_links(dist_dir, origin)
    if not checked:
        error(f"No internal links found in the HTML under {dist_dir}; build the site first")
    for problem in problems:
        error(f"Broken link in built HTML: {problem}")
    print(f"    {len(problems)} of {checked} internal links on {pages} built pages are broken")
    for message in _results.errors:
        print(f"  ✗ {message}")


# ── Base-ref routes (removed-route check) ────────────────────────────────────

def _git(*args: str, input_bytes: bytes | None = None) -> bytes:
    try:
        result = subprocess.run(
            ["git", "-C", str(REPO_ROOT), *args],
            input=input_bytes,
            capture_output=True,
            check=False,
            timeout=GIT_TIMEOUT_SECONDS,
        )
    except subprocess.TimeoutExpired as exc:
        raise RouteModelError(f"git {' '.join(args)} timed out after {GIT_TIMEOUT_SECONDS}s") from exc
    except OSError as exc:
        raise RouteModelError(f"git {' '.join(args)} could not run: {exc}") from exc
    if result.returncode != 0:
        raise RouteModelError(
            f"git {' '.join(args)} failed: {result.stderr.decode(errors='replace').strip()}"
        )
    return result.stdout


def resolve_base_ref(base_ref: str | None) -> str:
    """Return the commit to compare against: the given ref, or the merge base with origin/main."""
    if base_ref:
        return _git("rev-parse", "--verify", f"{base_ref}^{{commit}}").decode().strip()
    try:
        return _git("merge-base", "HEAD", DEFAULT_BASE_REMOTE_REF).decode().strip()
    except RouteModelError as exc:
        raise RouteModelError(
            f"cannot find the merge base with {DEFAULT_BASE_REMOTE_REF} for the removed-route "
            f"check ({exc}); fetch it or pass --base-ref <commit>"
        ) from exc


def _read_blobs(commit: str, paths: list[str]) -> dict[str, str]:
    if not paths:
        return {}
    request = "".join(f"{commit}:{path}\n" for path in paths).encode()
    out = _git("cat-file", "--batch", input_bytes=request)
    blobs: dict[str, str] = {}
    offset = 0
    for path in paths:
        header_end = out.index(b"\n", offset)
        header = out[offset:header_end].split()
        if len(header) != 3 or header[1] != b"blob":
            raise RouteModelError(f"git cat-file cannot read {commit}:{path}")
        size = int(header[2])
        start = header_end + 1
        blobs[path] = out[start : start + size].decode(errors="replace")
        offset = start + size + 1
    return blobs


def load_base_route_model(commit: str) -> RouteModel:
    """Route model for ``commit``; unchanged files are read from the working tree."""
    listing = _git("ls-tree", "-r", "-z", "--name-only", commit, "--", DOCS_PREFIX, PAGES_PREFIX, CONFIG_PATH)
    base_paths = [path for path in listing.decode().split("\0") if path]
    changed = {
        path
        for path in _git("diff", "--name-only", "-z", "--no-renames", commit, "--", DOCS_PREFIX, PAGES_PREFIX, CONFIG_PATH)
        .decode()
        .split("\0")
        if path
    }
    wanted = [
        path
        for path in base_paths
        if path == CONFIG_PATH or (path.startswith(DOCS_PREFIX) and is_docs_entry(path))
    ]
    blobs = _read_blobs(commit, [path for path in wanted if path in changed])
    texts: dict[str, str] = {}
    for path in wanted:
        texts[path] = blobs[path] if path in blobs else (REPO_ROOT / path).read_text(errors="replace")
    if CONFIG_PATH not in texts:
        raise RouteModelError(f"{commit} has no {CONFIG_PATH}")
    config = parse_site_config(texts.pop(CONFIG_PATH))
    docs = {path.removeprefix(DOCS_PREFIX): text for path, text in texts.items()}
    pages = [path.removeprefix(PAGES_PREFIX) for path in base_paths if path.startswith(PAGES_PREFIX)]
    return build_route_model(docs, pages, [], config)


def find_removed_routes(base: RouteModel, head: RouteModel) -> list[str]:
    """Published base paths that the head neither serves nor redirects."""
    return sorted(path for path in base.published if not head.resolves(path))


# ── Check 1: Frontmatter ─────────────────────────────────────────────────────

def check_frontmatter():
    """Check all .md files have valid Starlight frontmatter."""
    print("\n 1. Frontmatter validation...")
    missing_fm = missing_title = missing_order = 0
    _results.total_files = 0

    for md in sorted(_iter_markdown_files()):
        _results.total_files += 1
        rel = str(md.relative_to(DOCS_DIR))
        content = md.read_text(errors="replace")

        fm = _read_frontmatter(content)
        if fm is None:
            label = "Malformed frontmatter" if content.startswith("---") else "Missing frontmatter"
            error(f"{label}: {rel}")
            missing_fm += 1
            continue

        if "title:" not in fm:
            error(f"Missing title: {rel}")
            missing_title += 1
        if md.name.startswith("module-") and "order:" not in fm:
            warn(f"Missing sidebar.order: {rel}")
            missing_order += 1

    print(f"    {_results.total_files - missing_fm}/{_results.total_files} files have valid frontmatter")
    if missing_title:
        print(f"    {missing_title} missing title")
    if missing_order:
        print(f"    {missing_order} modules missing sidebar.order")


# ── Check 2: Slug fields for dotted filenames ────────────────────────────────

def check_slugs():
    """Files with dots in name (module-1.1-foo.md) MUST have slug: field."""
    print("\n 2. Slug fields for dotted filenames...")
    missing = 0

    for md in sorted(_iter_markdown_files()):
        if "." not in md.stem:
            continue
        rel = str(md.relative_to(DOCS_DIR))
        fm = _read_frontmatter(md.read_text(errors="replace")) or ""
        if "slug:" not in fm:
            error(f"Dotted filename without slug: {rel}")
            missing += 1

    if missing == 0:
        print("    All dotted filenames have slug fields")
    else:
        print(f"    {missing} files need slug fields")


# ── Check 3: Internal links resolve on the built site ────────────────────────

def check_internal_links(
    model: RouteModel,
    docs: Mapping[str, str],
    links_by_doc: Mapping[str, list[tuple[int, str]]] | None = None,
) -> None:
    """Every internal link must reach a page on every route its page renders at."""
    print("\n 3. Internal links resolve on the built site (all locales)...")
    problems, checked = find_broken_links(model, docs, links_by_doc=links_by_doc)
    _results.links_checked = checked
    for problem in problems:
        error(f"Broken internal link: {problem}")
        print(f"    ✗ {problem}")
    routes = sum(len(routes) for routes in model.page_routes.values())
    if problems:
        print(f"    {len(problems)} of {checked} internal links 404 ({routes} page routes modelled)")
        print("    Fix: use a root-absolute path such as /k8s/cka/part2-workloads-scheduling/module-2.1-pods/")
    else:
        print(f"    {checked} internal links resolve on {routes} page routes")


# ── Check 4: No .md extension in internal links ──────────────────────────────

def find_md_links(
    docs: Mapping[str, str],
    origin: str | None = None,
    links_by_doc: Mapping[str, list[tuple[int, str]]] | None = None,
) -> list[str]:
    """Return one ``file:line (host)`` message per internal link ending in ``.md``."""
    problems: list[str] = []
    for rel in sorted(docs):
        if rel.startswith("uk/"):
            continue
        doc_links = (
            links_by_doc[rel]
            if links_by_doc is not None
            else extract_links(docs[rel], allow_indented_code=not rel.endswith(".mdx"))
        )
        for line_no, href in doc_links:
            if origin is not None:
                path = resolve_internal_href(href, "/", origin)
                if path is None:
                    continue
            else:
                try:
                    parsed = urlsplit(href.strip())
                except ValueError:
                    continue
                if parsed.scheme:
                    continue
                path = unquote(parsed.path)
            if path.lower().endswith(".md"):
                host = safe_href_host(href, origin)
                problems.append(f"{DOCS_PREFIX}{rel}:{line_no} ({host})")
    return problems


def check_no_md_links(
    docs: Mapping[str, str] | None = None,
    origin: str | None = None,
    links_by_doc: Mapping[str, list[tuple[int, str]]] | None = None,
) -> None:
    """Internal links should use slug format, not .md extension."""
    print("\n 4. No .md extension in internal links...")
    if docs is None:
        docs = {
            str(md.relative_to(DOCS_DIR)): md.read_text(errors="replace")
            for md in sorted(_iter_markdown_files())
        }
    problems = find_md_links(docs, origin, links_by_doc=links_by_doc)
    for problem in problems:
        error(f"Internal .md link: {problem}")
        print(f"    ✗ {problem}")

    if not problems:
        print("    All internal links use slug format")
    else:
        print(f"    {len(problems)} links still use .md extension")


# ── Check 5: No README.md ────────────────────────────────────────────────────

def check_no_readme():
    """No README.md files should remain."""
    print("\n 5. No README.md files...")
    readmes = list(DOCS_DIR.rglob("README.md"))
    for readme in readmes:
        error(f"README.md not renamed: {readme.relative_to(DOCS_DIR)}")
    if not readmes:
        print("    All READMEs converted to index.md")


# ── Check 6: Ukrainian file placement ────────────────────────────────────────

def check_uk_placement():
    """Ukrainian files should be in uk/ subdirectory."""
    print("\n 6. Ukrainian file placement...")
    misplaced = [str(f.relative_to(DOCS_DIR)) for f in DOCS_DIR.rglob("*.uk.md")]
    for m in misplaced:
        error(f"Ukrainian file with .uk.md suffix: {m}")
    if not misplaced:
        print("    All Ukrainian files in uk/ directory")


# ── Check 7: Module count ────────────────────────────────────────────────────

def check_module_count():
    """Check STATUS.md module count matches reality."""
    print("\n 7. Module count consistency...")
    status_file = REPO_ROOT / "STATUS.md"
    if not status_file.exists():
        warn("STATUS.md not found")
        return

    status = status_file.read_text()
    m = re.search(r'\*\*(\d+)\*\*', status)
    if m:
        claimed = int(m.group(1))
        actual = sum(
            1 for f in _iter_module_files()
            if not str(f.relative_to(DOCS_DIR)).startswith("uk/")
        )
        _results.module_count = actual
        if claimed != actual:
            warn(f"STATUS.md claims {claimed} modules but found {actual}")
        else:
            print(f"    Module count matches: {actual}")
    else:
        warn("Could not parse module count from STATUS.md")


# ── Check 8: Index completeness ──────────────────────────────────────────────

def check_index_completeness():
    """Index files should reference their child modules."""
    print("\n 8. Index files reference child modules...")
    missing = 0

    for index in sorted(DOCS_DIR.rglob("index.md")):
        rel = str(index.relative_to(DOCS_DIR))
        if rel.startswith("uk/"):
            continue

        modules = sorted(f for f in index.parent.glob("module-*.md") if not _is_ignored_content_file(f))
        if not modules:
            continue

        content = index.read_text(errors="replace")
        for mod in modules:
            if mod.stem not in content and mod.name not in content:
                warn(f"{rel} doesn't mention {mod.name}")
                missing += 1

    if missing == 0:
        print("    All index files reference their modules")
    else:
        print(f"    {missing} missing module references in index files")


# ── Check 9: Module naming consistency ────────────────────────────────────────

def check_naming_consistency():
    """All modules should use module-X.Y-name.md format."""
    print("\n 9. Module naming consistency (X.Y format)...")
    inconsistent = 0

    old_pattern = re.compile(r'^module-(\d+)-[a-z]')
    new_pattern = re.compile(r'^module-(\d+\.\d+)-[a-z]')

    for md in sorted(_iter_module_files()):
        rel = str(md.relative_to(DOCS_DIR))
        if rel.startswith("uk/"):
            continue
        if rel.startswith("prerequisites/git-deep-dive/"):
            # Intentionally linear module-N numbering (single Git course, not X.Y tree)
            continue

        if old_pattern.match(md.stem) and not new_pattern.match(md.stem):
            warn(f"Old naming format (module-N, not X.Y): {rel}")
            inconsistent += 1

    if inconsistent == 0:
        print("    All modules use X.Y naming format")
    else:
        print(f"    {inconsistent} modules still use old naming")


# ── Check 10: Empty directories ──────────────────────────────────────────────

def check_empty_dirs():
    """No empty directories should exist in content."""
    print("\n10. Empty directories...")
    empty = 0

    for d in sorted(DOCS_DIR.rglob("*")):
        if d.is_dir() and not any(d.iterdir()):
            warn(f"Empty directory: {d.relative_to(DOCS_DIR)}")
            empty += 1

    if empty == 0:
        print("    No empty directories")
    else:
        print(f"    {empty} empty directories found")


# ── Check 11: Sidebar config references valid directories ─────────────────────

def check_sidebar_dirs():
    """All directory references in astro.config.mjs should exist."""
    print("\n11. Sidebar config directory references...")

    if not CONFIG_FILE.exists():
        warn("astro.config.mjs not found")
        return

    config = CONFIG_FILE.read_text()
    missing = 0

    for match in re.finditer(r"directory:\s*['\"]([^'\"]+)['\"]", config):
        dir_path = match.group(1)
        if not (DOCS_DIR / dir_path).is_dir():
            error(f"Sidebar references missing directory: {dir_path}")
            missing += 1

    if missing == 0:
        dirs_found = len(re.findall(r"directory:", config))
        print(f"    All {dirs_found} directory references valid")
    else:
        print(f"    {missing} missing directories")


# ── Check 12: Every module directory has index.md ─────────────────────────────

def check_dirs_have_index():
    """Every directory containing modules should have an index.md."""
    print("\n12. Module directories have index.md...")
    missing = 0

    for d in sorted(DOCS_DIR.rglob("*")):
        if not d.is_dir():
            continue
        rel = str(d.relative_to(DOCS_DIR))
        if rel.startswith("uk/"):
            continue

        modules = [f for f in d.glob("module-*.md") if not _is_ignored_content_file(f)]
        if modules and not (d / "index.md").exists():
            error(f"Directory has modules but no index.md: {rel}")
            missing += 1

    if missing == 0:
        print("    All module directories have index.md")
    else:
        print(f"    {missing} directories missing index.md")


# ── Check 13: Title matches filename numbering ───────────────────────────────

def check_title_numbering():
    """Module title number should match filename number."""
    print("\n13. Title-filename number consistency...")
    mismatches = 0

    for md in sorted(_iter_module_files()):
        rel = str(md.relative_to(DOCS_DIR))
        if rel.startswith("uk/"):
            continue

        fn_match = re.match(r'module-(\d+\.?\d*)', md.stem)
        if not fn_match:
            continue
        fn_num = fn_match.group(1)

        fm = _read_frontmatter(md.read_text(errors="replace")) or ""
        title_match = re.search(r'title:\s*["\']?(?:Module\s+)?(\d+\.?\d*)', fm)
        if title_match:
            title_num = title_match.group(1)
            if fn_num != title_num:
                warn(f"Number mismatch in {rel}: filename={fn_num}, title={title_num}")
                mismatches += 1

    if mismatches == 0:
        print("    All titles match filenames")
    else:
        print(f"    {mismatches} title-filename mismatches")


# ── Check 14: Removed routes keep a redirect ─────────────────────────────────

def check_removed_routes(model: RouteModel, base_ref: str | None) -> None:
    """A page or redirect published at the base ref must still resolve."""
    print("\n14. Published routes removed since the base ref have a redirect...")
    try:
        commit = resolve_base_ref(base_ref)
        base = load_base_route_model(commit)
    except RouteModelError as exc:
        error(f"Removed-route check cannot run: {exc}")
        print(f"    ✗ {exc}")
        return
    removed = find_removed_routes(base, model)
    for path in removed:
        message = (
            f"{path} is published at {commit[:12]} but is no longer a page or redirect; "
            f"add a redirect for it in {CONFIG_PATH}"
        )
        error(f"Removed route: {message}")
        print(f"    ✗ {message}")
    if removed:
        print(f"    {len(removed)} published routes would 404")
    else:
        print(f"    All {len(base.published)} routes published at {commit[:12]} still resolve")


# ── Check 15: Links carry no userinfo ────────────────────────────────────────

def find_userinfo_links(
    docs: Mapping[str, str],
    links_by_doc: Mapping[str, list[tuple[int, str]]] | None = None,
) -> list[str]:
    """One ``file:line`` per line where a link (as check 3 reads links) carries userinfo.

    Only the file and line are reported: the userinfo may hold a credential.
    """
    problems: list[str] = []
    for rel in sorted(docs):
        doc_links = (
            links_by_doc[rel]
            if links_by_doc is not None
            else extract_links(docs[rel], allow_indented_code=not rel.endswith(".mdx"))
        )
        lines = sorted({line_no for line_no, href in doc_links if has_userinfo(href)})
        problems.extend(f"{DOCS_PREFIX}{rel}:{line_no}" for line_no in lines)
    return problems


def check_link_userinfo(
    docs: Mapping[str, str],
    links_by_doc: Mapping[str, list[tuple[int, str]]] | None = None,
) -> None:
    """No link may put userinfo before a domain: links never need it, and spam and phishing use it."""
    print("\n15. Links carry no userinfo (user@ before the domain)...")
    problems = find_userinfo_links(docs, links_by_doc=links_by_doc)
    for problem in problems:
        error(f"Link with userinfo: {problem}")
        print(f"    ✗ {problem}")
    if problems:
        print(f"    {len(problems)} lines link a URL with userinfo; link the page without 'user@'")
    else:
        print("    No link carries userinfo")


# ── Check 16: No Markdown inside raw-HTML quiz blocks ────────────────────────
#
# A line that starts with a <details> or <summary> tag opens a CommonMark raw
# HTML block (type 6), which runs to the next blank line. Nothing in it is
# parsed as Markdown: a `code span` keeps its backticks and a <placeholder>
# inside it is eaten as an unknown tag, **bold** shows its asterisks, and an
# answer written right under the <summary> line shows as raw text. The scanner
# below follows the CommonMark block rules the site's renderer (micromark)
# applies: blockquote and list-item containers, fenced and indented code, and
# HTML block types 1-7, so it judges only lines that really sit in such a block.
# CommonMark HTML blocks: https://spec.commonmark.org/0.31.2/#html-blocks

QUIZ_HTML_TAGS = frozenset({"details", "summary"})
# micromark-util-html-tag-name htmlBlockNames: the type 6 tag names.
HTML_BLOCK_TAGS = frozenset({
    "address", "article", "aside", "base", "basefont", "blockquote", "body", "caption", "center",
    "col", "colgroup", "dd", "details", "dialog", "dir", "div", "dl", "dt", "fieldset",
    "figcaption", "figure", "footer", "form", "frame", "frameset", "h1", "h2", "h3", "h4", "h5",
    "h6", "head", "header", "hr", "html", "iframe", "legend", "li", "link", "main", "menu",
    "menuitem", "nav", "noframes", "ol", "optgroup", "option", "p", "param", "search", "section",
    "summary", "table", "tbody", "td", "tfoot", "th", "thead", "title", "tr", "track", "ul",
})
HTML_RAW_TAGS = ("pre", "script", "style", "textarea")  # type 1, ends at the closing tag
_TAG_NAME = r"[A-Za-z][A-Za-z0-9-]*"
_ATTRIBUTE = r"""\s+[A-Za-z_:][\w.:-]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?"""
_HTML6_START_RE = re.compile(rf"</?({_TAG_NAME})(?=[\s>]|/>|$)")
_HTML7_START_RE = re.compile(rf"(?:<{_TAG_NAME}(?:{_ATTRIBUTE})*\s*/?>|</{_TAG_NAME}\s*>)\s*$")
_BLOCKQUOTE_RE = re.compile(r" {0,3}> ?")
_LIST_MARKER_RE = re.compile(r"( {0,3})([-+*]|\d{1,9}[.)])(?=[ \t]|$)")
_FENCE_OPEN_RE = re.compile(r" {0,3}(`{3,}(?!.*`)|~{3,})")
_DIRECTIVE_FENCE_RE = re.compile(r" {0,3}:{3,}")
_THEMATIC_BREAK_RE = re.compile(r" {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$")
_SETEXT_RE = re.compile(r" {0,3}(?:=+|-+)[ \t]*$")
_ATX_RE = re.compile(r" {0,3}#{1,6}(?:[ \t]|$)")
_TABLE_ROW_RE = re.compile(r" {0,3}\|.*\|[ \t]*$")
# Link text holds only balanced brackets and the destination only balanced
# parentheses (both as in CommonMark, one level deep), so every scan stops at
# the next unbalanced bracket or parenthesis and a line is read in linear time
# ("[" * n once took seconds per 10,000 characters).
_LINK_RE = re.compile(
    r"!?\[(?:[^\[\]\n]|\[[^\[\]\n]*\])*\]\([^()\s]*(?:\([^()\s]*\)[^()\s]*)*(?:\s+(?:\"[^\"]*\"|'[^']*'))?\)"
)
_BACKTICK_RUN_RE = re.compile(r"`+")
# Each line of a quiz block is read on its own, left to right, the way the HTML
# tokenizer reads it, with one addition: a backtick code span is a token too.
# The leftmost token wins, as CommonMark gives code spans and HTML tags the
# same precedence, so a "<code>" or "<!--" spelled inside backticks opens
# nothing and the code span itself is reported. Only a comment, or a <code> or
# <pre> element, that opens and closes on the same line sets its text aside.
# Nothing pairs across lines. A summary, comment, code element or tag that a
# line leaves open, or an element whose text is not markup, means the block
# cannot be read line by line, so the check refuses the block there.
# HTML tokenizer: https://html.spec.whatwg.org/multipage/parsing.html#tokenization
_TAG_WHITESPACE = "\t\n\f\r "
_COMMENT_CLOSE_RE = re.compile(r"--!?>")
# Their start tag switches the tokenizer to raw text, RCDATA or PLAINTEXT
# (script, rawtext and rcdata states), where "<!--" and "<code>" are text.
HTML_RAW_TEXT_TAGS = frozenset({
    "iframe", "noembed", "noframes", "noscript", "plaintext", "script", "style", "textarea", "title", "xmp",
})
# A <code> or <pre> element sets its text aside only when nothing inside it but
# comments and (inside <pre>) <code> tags can end it early: tree construction
# closes an element at the end tag of an element around it (</summary>,
# </details>, </li>), so any other tag inside leaves the text to be judged.
_SET_ASIDE_INNER_TAGS = {"code": frozenset(), "pre": frozenset({"code"})}

QUIZ_HTML_FIXES = {
    "a": (
        (
            "code span in a <summary>, which raw HTML shows with its backticks (a <placeholder> "
            "in it disappears)"
        ),
        "write <code>...</code> and escape <, > and & inside it as &lt; &gt; &amp;",
    ),
    "b": (
        "Markdown emphasis or link in a <summary>, which raw HTML shows as typed",
        "write <strong>, <em> or <a href=\"...\"> instead",
    ),
    "c": (
        "Markdown answer text inside the raw HTML block, which shows as typed",
        (
            "put a blank line after the <summary>...</summary> line and before </details>, so the "
            "answer is parsed as Markdown"
        ),
    ),
    "c-tag-line": (
        "Markdown answer text on a <details>/<summary> tag line, which shows as typed",
        (
            "move the answer to its own lines with a blank line before and after it, or write "
            "HTML inline markup (<code>, <strong>, <em>)"
        ),
    ),
    # Refusals: the block cannot be read line by line, so it is not judged past this line.
    "multi-line-summary": (
        "<summary> left open at the end of its line; quiz blocks are checked line by line",
        "keep <summary>...</summary> on one line",
    ),
    "multi-line-comment": (
        "HTML comment left open at the end of its line; quiz blocks are checked line by line",
        "close the comment on the line it opens: <!-- ... -->",
    ),
    "multi-line-code": (
        "<code> or <pre> element left open at the end of its line; quiz blocks are checked line by line",
        (
            "keep <code>...</code> on one line, or put a multi-line listing after a blank line, "
            "outside the HTML block, as a fenced code block"
        ),
    ),
    "multi-line-markup": (
        "tag or <!...> markup left open at the end of its line; quiz blocks are checked line by line",
        "keep each tag, with its attributes, on one line, or write a literal < as &lt;",
    ),
    "raw-text-element": (
        "<script>, <style>, <textarea>, <title> or another element whose text is not markup, in a quiz block",
        "move the element out of the quiz block",
    ),
}


def _expand_tabs(line: str) -> str:
    return line.expandtabs(4)


def _indent(text: str) -> int:
    return len(text) - len(text.lstrip(" "))


def _comment_end(line: str, start: int) -> int | None:
    """End of the comment that opens with "<!--" at ``start``, or None when the line leaves it open."""
    body = start + 4
    if line.startswith(">", body):
        return body + 1  # <!--> is an empty comment
    if line.startswith("->", body):
        return body + 2  # and so is <!--->
    closer = _COMMENT_CLOSE_RE.search(line, body)  # stops at the first closer, so each comment is read once
    return closer.end() if closer else None


def _tag_end(line: str, start: int) -> tuple[int | None, str]:
    """End and lowercase name of the tag token at ``start`` ("<" or "</", then a letter).

    The end is None when the line leaves the tag open. Follows the tokenizer's
    tag and attribute states: the name ends at whitespace, "/" or ">", and a
    ">" inside a quoted attribute value does not end the tag.
    """
    name_start = start + (2 if line.startswith("</", start) else 1)
    n = len(line)
    i = name_start
    while i < n and line[i] not in _TAG_WHITESPACE and line[i] not in "/>":
        i += 1
    name = line[name_start:i].lower()
    while i < n:
        if line[i] in _TAG_WHITESPACE or line[i] == "/":
            i += 1
            continue
        if line[i] == ">":
            return i + 1, name
        i += 1  # an attribute name; its first character may be "="
        while i < n and line[i] not in _TAG_WHITESPACE and line[i] not in "/>=":
            i += 1
        while i < n and line[i] in _TAG_WHITESPACE:
            i += 1
        if i < n and line[i] == "=":
            i += 1
            while i < n and line[i] in _TAG_WHITESPACE:
                i += 1
            if i < n and line[i] in "\"'":
                close = line.find(line[i], i + 1)
                if close < 0:
                    return None, name
                i = close + 1
            else:
                while i < n and line[i] not in _TAG_WHITESPACE and line[i] != ">":
                    i += 1
    return None, name


def _markup_at(line: str, start: int) -> tuple[str, int | None, str]:
    """Classify the markup that a "<" at ``start`` opens: (kind, end, lowercase tag name).

    Kinds: "comment"; "declaration" (<!...>, <?...>, </ followed by no letter);
    "start" or "end" tag; "text" when the "<" opens nothing. ``end`` is None
    when the line leaves the markup open.
    """
    if line.startswith("<!--", start):
        return "comment", _comment_end(line, start), ""
    after = line[start + 1:start + 2]
    closing = after == "/"
    letter = line[start + 2:start + 3] if closing else after
    if letter.isascii() and letter.isalpha():
        end, name = _tag_end(line, start)
        return ("end" if closing else "start"), end, name
    if after in ("!", "?") or closing:
        end = line.find(">", start + 2)
        return "declaration", (end + 1 if end >= 0 else None), ""
    return "text", start + 1, ""


def _set_aside_end(line: str, start: int, name: str) -> int | None | bool:
    """Where the <code>/<pre> element whose start tag ends at ``start`` closes on this line.

    Returns the end of its end tag; False when another tag inside could end
    it early (its text is then judged); None when the line leaves it open.
    """
    i = start
    while True:
        i = line.find("<", i)
        if i < 0:
            return None
        kind, end, tag = _markup_at(line, i)
        if end is None:
            return None
        if kind == "end" and tag == name:
            return end
        if kind in ("start", "end") and tag not in _SET_ASIDE_INNER_TAGS[name]:
            return False
        i = end


@dataclass
class QuizLine:
    """One quiz-block line as read by ``read_quiz_line``."""

    refusal: str | None = None
    # The line with markup and set-aside elements blanked; code spans are kept.
    text: str = ""
    # The line with only comments and set-aside elements blanked, for Markdown block syntax.
    block: str = ""
    # Code spans outside every summary.
    spans: list[tuple[int, int]] = field(default_factory=list)
    # Each summary's content range and the code spans in it.
    summaries: list[tuple[int, int, list[tuple[int, int]]]] = field(default_factory=list)
    # Whether a <details> or <summary> tag is on the line.
    quiz_tag: bool = False


def read_quiz_line(line: str) -> QuizLine:
    """Read one line of a quiz block the way the HTML tokenizer does, code spans first.

    One left-to-right pass: each backtick run, "<" and set-aside element is
    read once, so the time is linear in the line's length. Any markup the line
    leaves open is a refusal, never a pairing with a later line.
    """
    n = len(line)
    runs: dict[int, list[int]] = {}
    for match in _BACKTICK_RUN_RE.finditer(line):
        runs.setdefault(len(match.group(0)), []).append(match.start())
    text = list(line)
    block = list(line)
    read = QuizLine()
    summary_from: int | None = None
    summary_spans: list[tuple[int, int]] = []

    def blank(view: list[str], start: int, end: int) -> None:
        view[start:end] = " " * (end - start)

    i = 0
    while i < n:
        if line[i] == "`":
            run_end = i
            while run_end < n and line[run_end] == "`":
                run_end += 1
            opener = i + 1 if _escaped(line, i) else i  # "\`" is a literal backtick
            closers = runs.get(run_end - opener, [])
            k = bisect.bisect_left(closers, run_end)
            if opener < run_end and k < len(closers):
                span = (opener, closers[k] + run_end - opener)
                (read.spans if summary_from is None else summary_spans).append(span)
                i = span[1]
            else:
                i = run_end
            continue
        if line[i] != "<":
            i += 1
            continue
        kind, end, tag = _markup_at(line, i)
        if end is None:
            return QuizLine(refusal="multi-line-comment" if kind == "comment" else "multi-line-markup")
        if kind == "text":
            i = end
            continue
        blank(text, i, end)
        if kind == "comment":
            blank(block, i, end)
        if kind not in ("start", "end"):
            i = end
            continue
        read.quiz_tag = read.quiz_tag or tag in QUIZ_HTML_TAGS
        if kind == "start" and tag in HTML_RAW_TEXT_TAGS:
            return QuizLine(refusal="raw-text-element")
        if tag == "summary" and kind == "start" and summary_from is None:
            summary_from = end
        elif tag == "summary" and kind == "end" and summary_from is not None:
            read.summaries.append((summary_from, i, summary_spans))
            summary_from, summary_spans = None, []
        elif kind == "start" and tag in _SET_ASIDE_INNER_TAGS:
            close = _set_aside_end(line, end, tag)
            if close is None:
                return QuizLine(refusal="multi-line-code")
            if close is not False:
                blank(text, i, close)
                blank(block, i, close)
                end = close
        i = end
    if summary_from is not None:
        return QuizLine(refusal="multi-line-summary")
    read.text = "".join(text)
    read.block = "".join(block)
    return read


def _inline_kinds(text: str, spans: list[tuple[int, int]]) -> set[str]:
    """Inline Markdown in ``text`` that raw HTML shows as typed: 'a' code span, 'b' emphasis or link.

    ``spans`` are the code spans in ``text`` (offsets into it).
    """
    kinds = {"a"} if spans else set()
    rest = list(text)
    for start, end in spans:
        rest[start:end] = " " * (end - start)
    rest_text = "".join(rest)
    if _has_emphasis(rest_text) or _LINK_RE.search(rest_text):
        kinds.add("b")
    return kinds


def _escaped(text: str, index: int) -> bool:
    """True when an odd run of backslashes ends right before ``index``."""
    start = index
    while index > 0 and text[index - 1] == "\\":
        index -= 1
    return (start - index) % 2 == 1


def _char_class(ch: str) -> str:
    if not ch or ch.isspace():
        return "space"
    category = unicodedata.category(ch)
    return "punct" if category.startswith(("P", "S")) else "other"


def _has_emphasis(text: str) -> bool:
    """True when a */_/~~ delimiter run can open and a later one of the same kind can close."""
    openers: dict[str, bool] = {}
    for m in re.finditer(r"\*+|_+|~~", text):
        if _escaped(text, m.start()):
            continue
        char = m.group(0)[0]
        before = _char_class(text[m.start() - 1] if m.start() else "")
        after = _char_class(text[m.end()] if m.end() < len(text) else "")
        left = after != "space" and (after != "punct" or before in ("space", "punct"))
        right = before != "space" and (before != "punct" or after in ("space", "punct"))
        if char == "_":
            can_open = left and (not right or before == "punct")
            can_close = right and (not left or after == "punct")
        else:
            can_open, can_close = left, right
        if can_close and openers.get(char):
            return True
        if can_open:
            openers[char] = True
    return False


def _block_markdown(line: str) -> bool:
    """A line that would start a Markdown block (heading, list, quote, fence, rule, table row)."""
    return bool(
        _ATX_RE.match(line)
        or _LIST_MARKER_RE.match(line)
        or _BLOCKQUOTE_RE.match(line)
        or _FENCE_OPEN_RE.match(line)
        or _THEMATIC_BREAK_RE.match(line)
        or _TABLE_ROW_RE.match(line)
    )


def _html_block_start(text: str, in_paragraph: bool) -> tuple[int, str | None] | None:
    """Return (type, tag) when `text` (container prefixes removed) opens a raw HTML block."""
    if _indent(text) > 3:
        return None
    body = text.lstrip(" ")
    if not body.startswith("<"):
        return None
    lowered = body.lower()
    for tag in HTML_RAW_TAGS:
        if re.match(rf"<{tag}(?:[\s>]|$)", lowered):
            return 1, tag
    if lowered.startswith("<!--"):
        return 2, None
    if lowered.startswith("<?"):
        return 3, None
    if lowered.startswith("<![cdata["):
        return 5, None
    if re.match(r"<![a-z]", lowered):
        return 4, None
    match = _HTML6_START_RE.match(body)
    if match and match.group(1).lower() in HTML_BLOCK_TAGS:
        return 6, match.group(1).lower()
    if not in_paragraph and _HTML7_START_RE.match(body):
        return 7, None
    return None


def _html_block_ends(kind: int, tag: str | None, text: str) -> bool:
    lowered = text.lower()
    if kind == 1:
        return f"</{tag}>" in lowered
    return {2: "-->", 3: "?>", 4: ">", 5: "]]>"}.get(kind, "\0") in lowered


def quiz_html_blocks(content: str) -> list[list[tuple[int, str]]]:
    """Return the raw HTML blocks a <details>/<summary> tag line opens.

    Each block is its ``(line number, text)`` pairs, with blockquote and list
    container prefixes removed, as CommonMark (micromark) parses them.
    Frontmatter, fenced code and indented code are skipped.
    """
    lines = [_expand_tabs(line) for line in content.split("\n")]
    start = 0
    if lines and lines[0].strip() == "---":
        for index in range(1, len(lines)):
            if lines[index].strip() == "---":
                start = index + 1
                break
    blocks: list[list[tuple[int, str]]] = []
    containers: list[tuple[str, int]] = []  # ("bq", 0) or ("li", content indent)
    fence: tuple[str, int, int] | None = None  # (char, length, depth)
    html: dict | None = None
    paragraph = False

    def close_html() -> None:
        nonlocal html
        if html is not None and html["quiz"]:
            blocks.append(html["lines"])
        html = None

    for number in range(start + 1, len(lines) + 1):
        rest = lines[number - 1]
        matched = 0
        for kind, width in containers:
            if kind == "bq":
                m = _BLOCKQUOTE_RE.match(rest)
                if not m:
                    break
                rest = rest[m.end():]
            else:
                if rest.strip() and _indent(rest) < width:
                    break
                rest = rest[width:] if rest.strip() else ""
            matched += 1
        blank = not rest.strip()
        if matched < len(containers):
            lazy = (
                paragraph
                and html is None
                and fence is None
                and not blank
                and not _block_markdown(rest)
                and _html_block_start(rest, True) is None
            )
            if lazy:
                continue
            close_html()
            if fence is not None and fence[2] > matched:
                fence = None
            del containers[matched:]
            paragraph = False
        if fence is not None:
            m = _FENCE_OPEN_RE.match(rest)
            if m and m.group(1)[0] == fence[0] and len(m.group(1)) >= fence[1] and not rest.strip()[len(m.group(1)):].strip():
                fence = None
            continue
        if html is not None:
            if html["kind"] in (6, 7) and blank:
                close_html()
                continue
            if _DIRECTIVE_FENCE_RE.match(rest) and html["kind"] in (6, 7):
                close_html()
            else:
                html["lines"].append((number, rest))
                if html["kind"] not in (6, 7) and _html_block_ends(html["kind"], html["tag"], rest):
                    close_html()
                continue
        # Open new containers on this line.
        while True:
            if _indent(rest) > 3 and not paragraph:
                break
            m = _BLOCKQUOTE_RE.match(rest)
            if m:
                containers.append(("bq", 0))
                rest = rest[m.end():]
                paragraph = False
                continue
            m = _LIST_MARKER_RE.match(rest)
            if m and not _THEMATIC_BREAK_RE.match(rest) and not (paragraph and _SETEXT_RE.match(rest)):
                after = rest[m.end():]
                spaces = _indent(after)
                if not after.strip() or spaces > 4:
                    spaces = 1
                containers.append(("li", len(m.group(0)) + spaces))
                rest = rest[m.end() + spaces:] if after.strip() else ""
                paragraph = False
                continue
            break
        if not rest.strip():
            paragraph = False
            continue
        if _indent(rest) > 3 and not paragraph:
            continue  # indented code
        m = _FENCE_OPEN_RE.match(rest)
        if m:
            fence = (m.group(1)[0], len(m.group(1)), len(containers))
            paragraph = False
            continue
        opened = _html_block_start(rest, paragraph)
        if opened:
            kind, tag = opened
            html = {"kind": kind, "tag": tag, "quiz": tag in QUIZ_HTML_TAGS, "lines": [(number, rest)]}
            paragraph = False
            if kind not in (6, 7) and _html_block_ends(kind, tag, rest[rest.index("<") + 1:]):
                close_html()
            continue
        # A heading, rule, directive fence or setext underline ends the paragraph.
        paragraph = not (
            _ATX_RE.match(rest)
            or _THEMATIC_BREAK_RE.match(rest)
            or _DIRECTIVE_FENCE_RE.match(rest)
            or (paragraph and _SETEXT_RE.match(rest))
        )
    close_html()
    return blocks


def find_quiz_html_markdown(content: str) -> list[tuple[int, str]]:
    """Return ``(line, kind)`` for every Markdown member inside a raw-HTML quiz block.

    Kinds: 'a' code span in a summary; 'b' emphasis or link in a summary; 'c'
    Markdown in an answer-body line; 'c-tag-line' Markdown answer text that
    shares its line with a details/summary tag. A refusal kind (see
    QUIZ_HTML_FIXES) marks the line where a block stops being readable line by
    line; the rest of that block is not judged.
    """
    problems: list[tuple[int, str]] = []
    for block in quiz_html_blocks(content):
        for number, line in block:
            read = read_quiz_line(line)
            if read.refusal:
                problems.append((number, read.refusal))
                break
            rest = list(read.text)
            for start, end, spans in read.summaries:
                inside = [(s - start, e - start) for s, e in spans]
                problems.extend((number, kind) for kind in sorted(_inline_kinds(read.text[start:end], inside)))
                rest[start:end] = " " * (end - start)
            kinds = _inline_kinds("".join(rest), read.spans)
            if read.quiz_tag:
                if kinds:
                    problems.append((number, "c-tag-line"))
            elif read.block.strip() and (kinds or _block_markdown(read.block)):
                problems.append((number, "c"))
    return sorted(problems)


def check_quiz_html_markdown() -> None:
    """Quiz and prediction <details> blocks show their Markdown as Markdown, never as typed."""
    print("\n16. No Markdown inside raw-HTML <details>/<summary> blocks...")
    count = 0
    for md in sorted(_iter_markdown_files()):
        rel = md.relative_to(REPO_ROOT).as_posix()
        try:
            content = md.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError) as exc:
            error(f"{rel}: could not read, raw-HTML quiz check did not run on it: {exc}")
            continue
        for number, kind in find_quiz_html_markdown(content):
            what, fix = QUIZ_HTML_FIXES[kind]
            error(f"{rel}:{number}: {what}; fix: {fix}")
            print(f"    ✗ {rel}:{number}: {what}; fix: {fix}")
            count += 1
    if count:
        print(f"    {count} lines put Markdown inside a raw-HTML quiz block or cannot be read line by line")
    else:
        print("    No Markdown inside raw-HTML quiz blocks")


# ── Check 17: A lab deletes its kind cluster through the run's kubeconfig ────
#
# `kind create cluster --kubeconfig FILE` writes the cluster's credentials only to
# FILE. `kind delete cluster` without --kubeconfig instead locks and rewrites every
# file in $KUBECONFIG, or ~/.kube/config (kind v0.33.0
# pkg/cluster/internal/kubeconfig/internal/kubeconfig: paths.go, remove.go, lock.go),
# so a lab that keeps its kubeconfig in a run file must delete through that file.
# Labs that create the cluster in the default kubeconfig delete through it too and
# are not checked.

KIND_CLUSTER_COMMAND_RE = re.compile(r"\bkind\s+(create|delete)\s+clusters?\b((?:(?!&&)[^;|\n])*)")


def kind_cluster_commands(content: str) -> list[tuple[int, str, str]]:
    """(line, verb, arguments) for each `kind create|delete cluster` a reader is told to run.

    Commands are read from fenced code, where a trailing backslash continues the command on
    the next line, and from inline code in prose. An inline span with no arguments, such as
    `kind delete cluster` in a sentence, names the command rather than running it. Arguments
    end at a shell list operator (;, &&, ||, |), the end of the command or the end of the span.
    """
    lines = content.split("\n")
    fenced = fenced_lines(lines)
    commands: list[tuple[int, str, str]] = []
    index = 0
    while index < len(lines):
        first = index
        if fenced[index]:
            command = lines[index]
            while command.endswith("\\") and index + 1 < len(lines) and fenced[index + 1]:
                index += 1
                command = command[:-1] + " " + lines[index]
            commands.extend(
                (first + 1, match.group(1), match.group(2))
                for match in KIND_CLUSTER_COMMAND_RE.finditer(command)
            )
        else:
            for span in INLINE_CODE_RE.finditer(lines[index]):
                ticks = len(span.group(1))
                commands.extend(
                    (first + 1, match.group(1), match.group(2))
                    for match in KIND_CLUSTER_COMMAND_RE.finditer(span.group(0)[ticks:-ticks])
                    if match.group(2).strip()
                )
        index += 1
    return commands


def find_kind_deletes_without_run_kubeconfig(docs: Mapping[str, str]) -> list[str]:
    """One ``file:line`` per `kind delete cluster` without --kubeconfig in a file whose lab
    creates its kind cluster with --kubeconfig."""
    problems: list[str] = []
    for rel in sorted(docs):
        commands = kind_cluster_commands(docs[rel])
        if not any(verb == "create" and "--kubeconfig" in args for _, verb, args in commands):
            continue
        problems.extend(
            f"{DOCS_PREFIX}{rel}:{line}"
            for line, verb, args in commands
            if verb == "delete" and "--kubeconfig" not in args
        )
    return problems


def check_kind_cleanup_kubeconfig(docs: Mapping[str, str]) -> None:
    """A lab that creates its kind cluster with --kubeconfig also deletes it with --kubeconfig."""
    print("\n17. Labs delete a kind cluster through the run's kubeconfig...")
    problems = find_kind_deletes_without_run_kubeconfig(docs)
    for problem in problems:
        error(f"kind delete cluster without --kubeconfig: {problem}")
        print(f"    ✗ {problem}")
    if problems:
        print(
            f"    {len(problems)} kind deletes in labs that create the cluster with --kubeconfig "
            "omit it, so kind would lock and rewrite the learner's default kubeconfig; "
            "pass the run's kubeconfig"
        )
    else:
        print("    Every lab that creates a kind cluster with --kubeconfig deletes it with --kubeconfig")


# ── Check 18: A lab deletes its kind cluster only on the Docker daemon Setup used ──
#
# kind's Docker provider finds a cluster's nodes by label on whichever daemon the
# Docker CLI selects (its context or DOCKER_HOST), and `kind delete cluster` reports
# success when that daemon has no such nodes (kind v0.33.0
# pkg/cluster/internal/providers/docker/provider.go). After a context switch, Cleanup
# would remove the run directory while the cluster keeps running. So in every lab that
# check 17 reads, each fenced `kind delete cluster` must come after a line, in the same
# fenced block, that compares `docker info --format '{{.ID}}'` with a variable the page
# records from that same command (issue #4020; CKAD 4.3 is the pattern). A value read
# back from a record, such as a file Setup wrote (CKAD 4.6), counts too, once an earlier
# line of the same block assigns it and compares it with such a variable. English pages
# only: the Ukrainian mirrors are a separate follow-up (#4020 non-goal), so `uk/` is not
# read until they carry the fix.

DOCKER_ID_COMMAND = r"docker info --format '\{\{\.ID\}\}'"
DOCKER_ID_RECORD_RE = re.compile(r"\b(\w+)=\$\(" + DOCKER_ID_COMMAND)
DOCKER_ID_COMPARE_RE = re.compile(DOCKER_ID_COMMAND + r".*!= \"\$\{?(\w+)\}?\"")
READ_BACK_CHECK_RE = re.compile(r"\$\{?(\w+)\}? != \"\$\{?(\w+)\}?\"")
ASSIGNMENT_RE = re.compile(r"\b(\w+)=\$\(")


def find_kind_deletes_without_daemon_check(docs: Mapping[str, str]) -> list[str]:
    """One ``file:line`` per fenced `kind delete cluster` with no earlier Docker daemon check
    in its block, in an English page whose lab creates its kind cluster with --kubeconfig."""
    problems: list[str] = []
    for rel in sorted(docs):
        if rel.startswith("uk/"):
            continue
        commands = kind_cluster_commands(docs[rel])
        if not any(verb == "create" and "--kubeconfig" in args for _, verb, args in commands):
            continue
        lines = docs[rel].split("\n")
        fenced = fenced_lines(lines)
        recorded = {
            match.group(1)
            for index, line in enumerate(lines)
            if fenced[index]
            for match in DOCKER_ID_RECORD_RE.finditer(line)
        }
        for line_number, verb, _ in commands:
            if verb != "delete" or not fenced[line_number - 1]:
                continue
            # This block's opening fence is the first fence line above the delete.
            start = line_number - 2
            while start >= 0 and not FENCE_RE.match(lines[start]):
                start -= 1
            trusted = set(recorded)
            checked = False
            for line in lines[start + 1 : line_number - 1]:
                match = DOCKER_ID_COMPARE_RE.search(line)
                if match:
                    checked = checked or match.group(1) in trusted
                    continue
                assigned = set(ASSIGNMENT_RE.findall(line))
                trusted.update(
                    check.group(1)
                    for check in READ_BACK_CHECK_RE.finditer(line)
                    if check.group(1) in assigned and check.group(2) in trusted
                )
            if not checked:
                problems.append(f"{DOCS_PREFIX}{rel}:{line_number}")
    return problems


def check_kind_cleanup_docker_daemon(docs: Mapping[str, str]) -> None:
    """A lab deletes its kind cluster only after checking Docker answers from Setup's daemon."""
    print("\n18. Labs delete a kind cluster only on the Docker daemon Setup used...")
    problems = find_kind_deletes_without_daemon_check(docs)
    for problem in problems:
        error(f"kind delete cluster without a Docker daemon check: {problem}")
        print(f"    ✗ {problem}")
    if problems:
        print(
            f"    {len(problems)} kind deletes do not first compare `docker info --format '{{{{.ID}}}}'` "
            "with the ID Setup recorded, so after a Docker context or DOCKER_HOST switch kind "
            "reports success on the wrong daemon and the lab cluster keeps running; record the "
            "ID in Setup and refuse on a mismatch, as CKAD 4.3 does"
        )
    else:
        print("    Every kind delete in a --kubeconfig lab first checks the Docker daemon Setup recorded")


# ── Check 19: Refusal message and recorded-daemon record on every docker-id lab ──
#
# An `if <command>; then echo UNEXPECTED; fi` guard treats every non-zero status as the
# expected refusal, including a timeout or a different error (issue #4035, class found
# on the CKAD 4.6 review). The matched form, `cdlab_must_fail` in CKAD 4.6, prints
# UNEXPECTED both when the command succeeds and when its output lacks the required
# text (`failed without`). A branch chosen only by a value test (`[[ ... ]]`,
# `(( ... ))`, or `! v=$(cmd)`, a read that was expected to work) is an assertion, not
# a refusal guard, so it is not read as one (#4055); a test of `$?`, or of a variable
# the same fence assigns from `$?`, is still a command's status. Lost-session recovery
# told the learner to set the daemon id from `docker info`, which is whichever daemon
# the CLI selects now. Setup writes that id to `docker-id` before it creates the
# cluster, and recovery reads the file. A removal of that file followed by `rmdir` or
# `unset` drops the record first: if the later step fails, the directory stays without
# the record, and every later Cleanup refuses. Each removal, in a fenced block or in
# prose, writes the id back on that failure path (CKAD 4.2's `kept_id` sentence, the
# CKAD 4.7 `elif` form): the failure path covers the `rmdir`, and the value written
# back is the one read from, or written to, the record. The check reads every English
# page that mentions the `docker-id` record (#4048), so a renewed lab is covered
# without a hand-kept list, and a page that mentions the record but does not write it
# in Setup, before `kind create cluster`, fails.

_MSG_COND_RE = re.compile(r"\[\[\s+\$\w+\s+!=\s+\*")
_STATUS_143_RE = re.compile(r"-(?:eq|ne)\s+143\b")
_STATUS_ZERO_RE = re.compile(r"-eq\s+0\b")
_CAPTURE_COND_RE = re.compile(r"\bout=\$\(")
_VALUE_TEST_RE = re.compile(r"\[\[\s.*?\s\]\]|\(\(.*?\)\)")
_NAMED_CAPTURE_RE = re.compile(r"\w+=\$\(")
_STATUS_VAR_RE = re.compile(r"\b(\w+)=\$\{?\?")
_DOCKER_ID_WRITE_RE = re.compile(r"> \"\$[A-Z0-9_]+/docker-id\"")
_RECORDED_READ_RE = re.compile(r"""[A-Z0-9_]+_DOCKER_ID=\$\(<"\$[A-Z0-9_]+/docker-id"\)""")
_LIVE_DAEMON_READ = "docker info --format '{{.ID}}'"
# `rm` or `unlink` and its arguments, up to the next list operator, closing paren or brace.
_RM_COMMAND_RE = re.compile(r"\b(?:rm|unlink)\b([^;&|\n`)}]*)")
# `$DIR/docker-id`, `${DIR}/docker-id` or `"$DIR"/docker-id`.
_RECORD_PATH_RE = re.compile(r"\$\{?(\w+)\}?\"?/docker-id\b")
_RECORD_READ_RE = re.compile(r"""\b(\w+)=\$\(<"?\$\{?(\w+)\}?"?/docker-id"?\)""")
_RECORD_WRITE_RE = re.compile(r"""printf '%s\\n' "\$\{?(\w+)\}?" > "?\$\{?(\w+)\}?"?/docker-id""")
_RECURSIVE_RE = re.compile(r"(?:^|\s)(?:-[A-Za-z]*[rR][A-Za-z]*|--recursive)(?=\s|$)")
_FAILURE_PATH_RE = re.compile(r"\|\||\belse\b")
_THEN_RE = re.compile(r"(?:^|[;\s])then(?=\s|$)")
_OUTPUT_RE = re.compile(r"(?:echo|printf)\b")
_ONE_LINE_IF_RE = re.compile(r"(?:^|[;\s])then\s.*[;\s]fi$")
_KIND_CREATE_RE = re.compile(r"\bkind\s+create\s+cluster\b")


def _fenced_blocks(text: str) -> list[tuple[int, str]]:
    """Each fenced region as (1-based start line, text including the fence lines).

    Adjacent fences are separate regions. A run of fenced lines is not one region:
    the closing line of one fence is flagged the same way as the opening line of
    the next, so grouping by that flag would let a matcher in the first fence
    bless an unmatched refusal in the second.
    """
    lines = text.split("\n")
    blocks: list[tuple[int, str]] = []
    fence: str | None = None
    start = 0
    buf: list[str] = []
    for index, line in enumerate(lines):
        marker = FENCE_RE.match(line)
        if fence is not None:
            buf.append(line)
            closes = (
                marker is not None
                and marker.group(1)[0] == fence[0]
                and len(marker.group(1)) >= len(fence)
                and not line.strip()[len(marker.group(1)) :].strip()
            )
            if closes:
                blocks.append((start + 1, "\n".join(buf)))
                fence = None
                buf = []
        elif marker:
            fence = marker.group(1)
            start = index
            buf = [line]
    if fence is not None:
        blocks.append((start + 1, "\n".join(buf)))
    return blocks


def _condition_from(lines: list[str], index: int, keyword: str) -> str:
    """The whole condition list of the ``if``/``elif`` on ``lines[index]``, up to ``then``.

    Bash reads the list up to ``then`` across any number of lines, and its status is
    the last command's. Lines are joined with a space, so two commands on separate
    lines never read as one value test. Without a ``then`` the condition is
    incomplete and never a value test.
    """
    text = lines[index].strip()[len(keyword) :]
    following = index + 1
    while (match := _THEN_RE.search(text)) is None and following < len(lines):
        text = text.rstrip().rstrip("\\") + " " + lines[following].strip()
        following += 1
    if match is None:
        return text.strip() + " <no then>"
    return text[: match.start()].strip()


def _capture_end(text: str, opening: int) -> int | None:
    """Index just past the ``)`` that closes the ``$(`` whose ``(`` is at ``opening``."""
    depth = 0
    quote: str | None = None
    for index in range(opening, len(text)):
        char = text[index]
        if quote:
            if char == quote:
                quote = None
        elif char in "'\"":
            quote = char
        elif char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
            if depth == 0:
                return index + 1
    return None


def _is_value_test(condition: str, status_vars: set[str], allow_failed_read: bool) -> bool:
    """Whether a branch condition tests only values, never a command's exit status.

    Operands, joined by ``&&`` or ``||`` and each optionally negated, are ``[[ ... ]]``
    or ``(( ... ))`` with no command substitution inside. ``! v=$(cmd)`` also counts when ``allow_failed_read`` is set: it
    is a read the lab expected to work, not a refusal. ``$?`` or a variable assigned
    from it in the same fence is a command's status, so it never counts.
    """
    if "$?" in condition or "${?}" in condition:
        return False
    if any(re.search(rf"\b{re.escape(name)}\b", condition) for name in status_vars):
        return False
    rest = condition.strip().rstrip(";").strip()
    while rest:
        negated = rest.startswith("!")
        if negated:
            rest = rest[1:].lstrip()
        test = _VALUE_TEST_RE.match(rest)
        capture = _NAMED_CAPTURE_RE.match(rest)
        if test and ("$(" in test.group(0) or "`" in test.group(0)):
            # `[[ -n $(cmd) ]]` drops cmd's status: a failed read passes as empty.
            return False
        if test:
            rest = rest[test.end() :]
        elif capture and negated and allow_failed_read:
            end = _capture_end(rest, capture.end() - 1)
            if end is None:
                return False
            rest = rest[end:]
        else:
            return False
        rest = rest.lstrip()
        if not rest:
            return True
        if rest[:2] not in ("&&", "||"):
            return False
        rest = rest[2:].lstrip()
        if not rest:
            return False
    return False


def _unmatched_unexpected_offsets(body: str) -> list[int]:
    """Line offsets of UNEXPECTED guards whose branch does not test the expected outcome.

    A fence-wide mention of ``failed without`` does not count. The message comparison
    or the wait status test has to be the condition of that branch, or of the sibling
    branch that decides the helper's failure. The helper's success branch is the
    ``out=$(...)`` capture next to that comparison. The operator wait's success branch
    is ``-eq 0`` next to an explicit 143 test. A branch reached only through value
    tests (its own condition and every earlier one in its ``if``, see
    ``_is_value_test``) is an assertion, not a refusal guard. An ``else`` branch counts
    as one only when every condition before it is a ``[[ ]]`` or ``(( ))`` test: after
    ``! v=$(cmd)`` the ``else`` is the branch where ``cmd`` succeeded. Every ``if``
    that encloses the line must be reached that way, not only the innermost one.
    """
    lines = body.split("\n")
    status_vars = set(_STATUS_VAR_RE.findall(body))
    stack: list[list[list[object]]] = []
    compounds: list[list[list[object]]] = []
    for index, line in enumerate(lines):
        stripped = line.strip()
        if (stripped.startswith("if ") or stripped == "if") and _ONE_LINE_IF_RE.search(stripped):
            # `if cmd; then …; fi` on one line closes here; left open, it would enclose
            # every later `if` in the fence. Its branches share one line, so a
            # one-line `else` or `elif` is never read as a value-only branch.
            condition = _condition_from(lines, index, "if")
            if re.search(r"[;\s](?:else|elif)\b", stripped):
                condition += " <one-line else>"
            compounds.append([[condition, index, index + 1]])
        elif stripped.startswith("if ") or stripped == "if":
            condition = _condition_from(lines, index, "if")
            stack.append([[condition, index, None]])
        elif stripped.startswith("elif ") and stack:
            stack[-1][-1][2] = index
            condition = _condition_from(lines, index, "elif")
            stack[-1].append([condition, index, None])
        elif stripped == "else" and stack:
            stack[-1][-1][2] = index
            stack[-1].append([None, index, None])
        elif re.match(r"fi\b", stripped) and stack:
            # `fi`, or `fi &&` / `fi ||` / `fi;` continuing the list, closes the `if`.
            stack[-1][-1][2] = index
            compounds.append(stack.pop())
    while stack:
        stack[-1][-1][2] = len(lines)
        compounds.append(stack.pop())

    def reached_by_values(compound: list[list[object]], index: int) -> tuple[str | None, bool]:
        """The condition of the branch holding ``index``, and whether only value tests
        reach that branch."""
        earlier: list[str] = []
        for condition, start, end in compound:
            if int(start) <= index < int(end):
                if condition is None:
                    return None, all(_is_value_test(c, status_vars, False) for c in earlier)
                branch = str(condition)
                return branch, all(_is_value_test(c, status_vars, True) for c in [*earlier, branch])
            if isinstance(condition, str):
                earlier.append(condition)
        return None, False

    def only_output_before(compound: list[list[object]], index: int) -> bool:
        """Whether the line and everything above it in its branch are plain ``echo`` or
        ``printf`` statements, so no command's status (``cmd && echo …``) gates it."""
        for condition, start, end in compound:
            if not int(start) <= index < int(end):
                continue
            body_start = int(start)
            if condition is not None:
                while body_start < index and _THEN_RE.search(lines[body_start]) is None:
                    body_start += 1
            header = _THEN_RE.search(lines[body_start]) if condition is not None else None
            statements = [lines[body_start][header.end() :] if header else ""]
            statements += lines[body_start + 1 : index + 1]
            for statement in statements:
                text = statement.strip()
                if not text or text.startswith("#"):
                    continue
                if not _OUTPUT_RE.match(text) or text.endswith(("&&", "||", "|", "\\")):
                    return False
            return True
        return False

    unmatched: list[int] = []
    for index, line in enumerate(lines):
        if "UNEXPECTED" not in line:
            continue
        enclosing = sorted(
            # Half-open, like the branch ranges: a compound ends before its `fi` line,
            # and a one-line `if … fi` ends before the next line.
            (c for c in compounds if int(c[0][1]) <= index < int(c[-1][2])),
            key=lambda c: int(c[0][1]),
        )
        if not enclosing:
            unmatched.append(index)
            continue
        owner = enclosing[-1]
        branch, _ = reached_by_values(owner, index)
        # A value test nested in a command's success branch still runs only when the
        # command succeeded, so every enclosing branch must be reached by values alone,
        # and inside its branch the line must not sit behind a command (`cmd && echo`).
        if all(reached_by_values(compound, index)[1] for compound in enclosing) and only_output_before(
            owner, index
        ):
            continue
        conditions = "\n".join(condition for condition, _, _ in owner if isinstance(condition, str))
        bound = bool(branch) and (
            _MSG_COND_RE.search(branch) is not None or _STATUS_143_RE.search(branch) is not None
        )
        if (
            not bound
            and branch
            and _CAPTURE_COND_RE.search(branch)
            and _MSG_COND_RE.search(conditions)
        ):
            bound = True
        if (
            not bound
            and branch
            and _STATUS_ZERO_RE.search(branch)
            and _STATUS_143_RE.search(conditions)
        ):
            bound = True
        if not bound:
            unmatched.append(index)
    return unmatched


def _mask_fenced_blocks(text: str) -> str:
    """Fence bodies replaced with spaces, newlines kept, so prose offsets still match."""
    masked = list(text)
    line_at = [0]
    for line in text.split("\n")[:-1]:
        line_at.append(line_at[-1] + len(line) + 1)
    for start, body in _fenced_blocks(text):
        begin = line_at[start - 1]
        end = min(begin + len(body), len(masked))
        for index in range(begin, end):
            if masked[index] != "\n":
                masked[index] = " "
    return "".join(masked)


def _removal_is_guarded(before: str, after: str, directory: str) -> bool:
    """Whether a removal of ``$directory/docker-id`` writes the id back on failure.

    ``after`` is the rest of the command from the ``rm``. The ``rmdir`` of the same
    directory has to come before the first ``||`` or ``else``, so that failure path
    covers it, and that path must write a variable back to the same record.
    ``before`` (earlier text of the same fence or inline span) must hold that
    variable's value of the record: it read the file into it, or wrote the file from
    it, and nothing assigned the variable again after that.
    """
    failure = _FAILURE_PATH_RE.search(after)
    if failure is None:
        return False
    rmdir = re.compile(rf"\brmdir\b[^;&|\n]*\$\{{?{re.escape(directory)}\b")
    if rmdir.search(after[: failure.start()]) is None:
        return False
    sources: set[str] = set()
    for match in [*_RECORD_READ_RE.finditer(before), *_RECORD_WRITE_RE.finditer(before)]:
        name = match.group(1)
        reassigned = re.search(rf"(?:^|[\s;&|(!]){re.escape(name)}=", before[match.end() :])
        if match.group(2) == directory and reassigned is None:
            sources.add(name)
    return any(
        name in sources and owner == directory
        for name, owner in _RECORD_WRITE_RE.findall(after[failure.start() :])
    )


def _removes_record_directory(arguments: str, record_dirs: set[str]) -> bool:
    """Whether recursive ``rm`` arguments name a directory that holds a docker-id record.

    Removing the whole run directory removes the record with it, and nothing is left
    to write the id back into, so such a removal is never guarded.
    """
    if _RECURSIVE_RE.search(arguments) is None:
        return False
    return any(
        re.search(rf'(?:^|\s)"?\$\{{?{re.escape(name)}\}}?/?"?/?(?=\s|$)', arguments)
        for name in record_dirs
    )


def _logical_lines(lines: list[str]) -> list[tuple[int, str]]:
    """(first index, text) per command line, a trailing ``\\`` joining the next line."""
    joined: list[tuple[int, str]] = []
    index = 0
    while index < len(lines):
        first, text = index, lines[index]
        while text.rstrip().endswith("\\") and index + 1 < len(lines):
            index += 1
            text = text.rstrip()[:-1] + " " + lines[index].strip()
        joined.append((first, text))
        index += 1
    return joined


def _unguarded_docker_id_removals(text: str) -> list[tuple[int, bool]]:
    """(line, fenced) for each removal of the docker-id record that is not written back.

    In a fence a ``\\`` continues a command line, and the command runs on while a line
    ends with ``&&``, ``||`` or ``|``. In prose the command is the inline code span. A
    removal is any ``rm`` whose arguments name ``$DIR/docker-id``.
    """
    found: list[tuple[int, bool]] = []
    record_dirs = set(_RECORD_PATH_RE.findall(text))
    for start, body in _fenced_blocks(text):
        lines = _logical_lines(body.split("\n"))
        for position, (index, line) in enumerate(lines):
            for match in _RM_COMMAND_RE.finditer(line):
                if _removes_record_directory(match.group(1), record_dirs):
                    found.append((start + index, True))
                    continue
                record = _RECORD_PATH_RE.search(match.group(1))
                if record is None:
                    continue
                last = position
                while last + 1 < len(lines) and lines[last][1].rstrip().endswith(("&&", "||", "|")):
                    last += 1
                before = "\n".join([text for _, text in lines[:position]] + [line[: match.start()]])
                after = "\n".join([line[match.start() :]] + [text for _, text in lines[position + 1 : last + 1]])
                if not _removal_is_guarded(before, after, record.group(1)):
                    found.append((start + index, True))
    masked = _mask_fenced_blocks(text)
    for span in re.finditer(r"`([^`]*)`", masked):
        code = span.group(1)
        for match in _RM_COMMAND_RE.finditer(code):
            if _removes_record_directory(match.group(1), record_dirs):
                found.append((masked.count("\n", 0, span.start()) + 1, False))
                continue
            record = _RECORD_PATH_RE.search(match.group(1))
            if record is None:
                continue
            if not _removal_is_guarded(code[: match.start()], code[match.start() :], record.group(1)):
                found.append((masked.count("\n", 0, span.start()) + 1, False))
    return sorted(found)


def _setup_records_daemon_before_create(text: str) -> bool:
    """Whether a fence writes the docker-id record before its ``kind create cluster``.

    A write-back in Cleanup or recovery is not Setup's record: without the record
    written first, Cleanup stops at its record read and never reaches a write-back.
    """
    for _, body in _fenced_blocks(text):
        lines = body.split("\n")
        for index, line in enumerate(lines):
            if _KIND_CREATE_RE.search(line) and _DOCKER_ID_WRITE_RE.search("\n".join(lines[:index])):
                return True
    return False


# A kind lab names its cluster after the suffix of its private run directory
# (`X=prefix-$(printf %s "${P_DIR##*.}" | …)`, CKA 2.2's `$(printf 'prefix-%s' "${P_DIR##*.}")`
# or `prefix-${P_DIR##*.}`). Cleanup that deletes `--name "$X"` with the value the learner
# supplied (recovery asks them to set it by hand) can delete another run's cluster, so
# Cleanup either derives the name from the directory itself (CKAD 4.2, CKA 2.3) or compares
# the supplied name with that derivation and refuses on a mismatch (CKAD 4.3), and in both
# forms a refusing guard first checks the directory's `mktemp` shape (#4054). A guard counts
# only when each check is a term that decides the refusal on its own: an `if` whose
# condition is an `||` list of failure tests (`! $DIR =~ …`, `$X != …`), or a
# `[[ … ]] || { …; return; }` whose condition is an `&&` list of success tests. Its refusal
# branch may only print and then stop (`return`, `exit`, or `false` joined by `fi &&` to
# an unbroken `&&` list that reaches the delete), and it stays in scope down to the delete.
# The value that reaches a check or the delete is the one the last assignment before it
# gave, command by command. This is a lint for mistakes on reviewed pages: shell that hides
# its effect (`eval`, `source`, aliases, redefined builtins) is not read.
_DERIVED_NAME_RE = re.compile(r"\b(\w+)=\"?[\w.-]*(?:\$\([^\n)]*?)?\$\{(\w+)##\*\.\}")
_DELETE_NAME_RE = re.compile(r"(?:^|\s)(?:--name|-n)(?:=|\s+)\"?\$\{?(\w+)\}?")
_BRANCH_END_RE = re.compile(r"(?:fi|elif|else)\b")
# A statement that only prints: `echo`/`printf` with no list operator, pipe, group or
# subshell (a `>&2` redirection is allowed).
_OUTPUT_ONLY_RE = re.compile(r"(?:echo|printf)\b(?:[^&|(){}]|[<>]&[0-9-])*")
_STOP_RE = re.compile(r"(?:return|exit)(?:\s+[0-9]+)?")
# The `]]` token that closes a `[[ … ]]` test (Bash needs a blank before it), never the
# `]]` of `[[:alnum:]]`; a control operator may follow it directly (`]]&&`, `]]||`).
_TEST_CLOSE_RE = re.compile(r"(?<=\s)\]\](?=\s|;|&|\||$)")


def _shell_levels(text: str) -> list[bool]:
    """Per character of ``text``: whether it is outside every quote and ``$( … )``.

    Quotes nest inside a command substitution, as Bash reads them, so the ``"`` inside
    ``"prefix-$(printf %s "${DIR##*.}")"`` does not end the outer string.
    """
    stack: list[str] = []
    outside: list[bool] = []
    index = 0
    while index < len(text):
        char = text[index]
        top = stack[-1] if stack else ""
        outside.append(not stack)
        if top == "'":
            if char == "'":
                stack.pop()
        elif char == "\\":
            outside.append(not stack)
            index += 1
        elif char == "$" and text[index + 1 : index + 2] == "(":
            stack.append("(")
            outside.append(False)
            index += 1
        elif char == "(" and top == "(":
            stack.append("(")
        elif char == ")" and top == "(":
            stack.pop()
        elif char == '"':
            if top == '"':
                stack.pop()
            else:
                stack.append('"')
        elif char == "'" and top != '"':
            stack.append("'")
        index += 1
    return outside[: len(text)]


def _unquoted(text: str) -> str:
    """``text`` without its quoted strings and command substitutions, so the words of a
    message (`echo 'return to Setup'`) never read as commands."""
    return "".join(char for char, outside in zip(text, _shell_levels(text)) if outside)


def _commands(line: str) -> list[str]:
    """The commands of one line, split at top-level ``;``, ``&&``, ``||``, ``|`` and ``&``
    (outside quotes and command substitutions; ``>&2`` is a redirection, not a split)."""
    outside = _shell_levels(line)
    parts: list[str] = []
    begin = index = 0
    while index < len(line):
        char = line[index]
        if outside[index] and char in ";&|":
            if char == "&" and (line[index - 1 : index] in ("<", ">") or line[index + 1 : index + 2] == ">"):
                index += 1
                continue
            parts.append(line[begin:index])
            index += 2 if line[index : index + 2] in ("&&", "||") else 1
            begin = index
            continue
        index += 1
    parts.append(line[begin:])
    return [part.strip() for part in parts if part.strip()]


def _condition_terms(condition: str) -> tuple[list[str], set[str]]:
    """The terms of a condition list split at top-level ``&&`` and ``||``, without the
    ``[[``/``]]`` brackets, and the set of operators that joined them."""
    outside = _shell_levels(condition)
    terms: list[str] = []
    operators: set[str] = set()
    begin = index = 0
    while index < len(condition) - 1:
        pair = condition[index : index + 2]
        if outside[index] and pair in ("&&", "||"):
            terms.append(condition[begin:index])
            operators.add(pair)
            begin = index = index + 2
            continue
        index += 1
    terms.append(condition[begin:])
    cleaned = [re.sub(r"^\[\[?\s*|\s*\]\]?$", "", term.strip().rstrip(";").strip()) for term in terms]
    return cleaned, operators


def _stops(body: str) -> str | None:
    """How a refusal branch ends: ``"stop"`` when it only prints and then returns or exits,
    ``"false"`` when it only prints and then runs ``false``, ``"print"`` when it only
    prints, and ``None`` otherwise (`echo … || return` can skip its ``return``)."""
    statements = [s.strip() for s in re.split(r"[;\n]", _unquoted(body)) if s.strip()]
    if any(_OUTPUT_ONLY_RE.fullmatch(s) is None for s in statements[:-1]):
        return None
    if not statements or _OUTPUT_ONLY_RE.fullmatch(statements[-1]):
        return "print"
    if _STOP_RE.fullmatch(statements[-1]):
        return "stop"
    return "false" if statements[-1] == "false" else None


def _indent(line: str) -> int:
    return len(line) - len(line.lstrip())


def _depths(lines: list[str]) -> list[int]:
    """Compound depth after each line: ``if``/``while``/``until``/``for``/``case``/
    ``select``, ``{`` (a group or a function body) and a ``(`` subshell open one level;
    ``fi``/``done``/``esac``, ``}`` and ``)`` close one. Here-document bodies are skipped.
    Counting keywords, not indentation, keeps a misindented dead branch visible."""
    depths: list[int] = []
    depth = 0
    heredoc: str | None = None
    for line in lines:
        if heredoc is not None:
            if line.strip() == heredoc:
                heredoc = None
            depths.append(depth)
            continue
        for command in _commands(line):
            text = _unquoted(command).strip()
            word = text.split()[0] if text.split() else ""
            opens = word in ("if", "while", "until", "for", "case", "select", "{") or text.endswith("{")
            if opens or (text.startswith("(") and not text.startswith("((")):
                depth += 1
            if word in ("fi", "done", "esac") or text.startswith(("}", ")")) and not text.startswith("))"):
                depth -= 1
        marker = re.search(r"<<-?\s*['\"]?(\w+)['\"]?", line)
        if marker and "<<<" not in line:
            heredoc = marker.group(1)
        depths.append(depth)
    return depths


def _in_scope(lines: list[str], first: int, after: int, stop: int) -> bool:
    """Whether the guard starting on ``lines[first]`` is still in scope at ``lines[stop]``:
    from the guard's end (``after``) to the delete the compound depth never drops below
    the depth the guard started at, so no compound that holds the guard (a dead branch,
    another function, a subshell) has closed."""
    depths = _depths(lines)
    base = depths[first - 1] if first else 0
    return all(depth >= base for depth in depths[after:stop])


def _and_chain_reaches(lines: list[str], first: int, closing: int, stop: int) -> bool:
    """Whether the ``fi &&`` on ``lines[closing]`` joins one ``&&`` list that reaches
    ``lines[stop]``: every line before the delete that ends a statement at the guard's
    depth ends with ``&&``, and none leaves that depth."""
    depths = _depths(lines)
    base = depths[first - 1] if first else 0
    for index in range(closing + 1, stop):
        if not lines[index].strip() or depths[index] > base:
            continue
        if depths[index] < base or not _unquoted(lines[index]).rstrip().endswith("&&"):
            return False
    return True


def _refusing_guards(lines: list[str], stop: int) -> list[tuple[int, str, bool]]:
    """(index, condition, refuses when true) for each guard in ``lines[:stop]`` whose
    refusal stops ``lines[stop]`` from running.

    An ``if``/``elif`` guard refuses when its condition is true: its branch only prints
    and then returns or exits, or prints and runs ``false`` with a ``fi &&`` whose
    ``&&`` list reaches ``lines[stop]``, or only prints as a sibling of a later branch of
    the same chain that holds ``lines[stop]``. A ``[[ … ]] || { …; return 1; }`` or
    ``[[ … ]] || return`` guard refuses when its condition is false. Every guard must
    still be in scope at ``lines[stop]``.
    """
    guards: list[tuple[int, str, bool]] = []
    for index in range(stop):
        stripped = lines[index].strip()
        keyword = next((k for k in ("if", "elif") if stripped.startswith(k + " ")), None)
        if keyword:
            condition = _condition_from(lines, index, keyword)
            then_at = index
            while then_at < stop and (then := _THEN_RE.search(lines[then_at])) is None:
                then_at += 1
            if then_at >= stop or then is None:
                continue
            after = lines[then_at][then.end() :]
            inline_end = re.search(r"(?:^|[;\s])((?:fi|elif|else)\b.*)", after)
            if inline_end:
                body, end, closing = after[: inline_end.start()], then_at, inline_end.group(1)
            else:
                # The branch may end on ``lines[stop]`` itself: ``elif ! kind delete …``.
                end = then_at + 1
                while end <= stop and _BRANCH_END_RE.match(lines[end].strip()) is None:
                    end += 1
                if end > stop:
                    continue
                body, closing = "\n".join([after, *lines[then_at + 1 : end]]), lines[end].strip()
            ends = _stops(body)
            indent = _indent(lines[index])
            chain_end = next(
                (k for k in range(end, len(lines)) if lines[k].strip().startswith("fi") and _indent(lines[k]) == indent),
                len(lines),
            )
            refuses = (
                (ends == "stop" and _in_scope(lines, index, end, stop))
                or (
                    ends == "false"
                    and re.fullmatch(r"fi\s*&&", _unquoted(closing).strip()) is not None
                    and _in_scope(lines, index, end, stop)
                    and _and_chain_reaches(lines, index, end, stop)
                )
                or (ends is not None and re.match(r"(?:elif|else)\b", closing) is not None and stop < chain_end)
            )
            if refuses:
                guards.append((index, condition, True))
        elif stripped.startswith("[["):
            # Join lines only until the `]]` token that closes this test, so a later,
            # separate guard never lends this test its refusal.
            joined, last = stripped, index
            while (close := _TEST_CLOSE_RE.search(joined)) is None and last + 1 < stop:
                last += 1
                joined += " " + lines[last].strip()
            rest = joined[close.end() :].lstrip() if close else ""
            if close is None or not rest.startswith("||"):
                continue
            action = rest[2:].strip()
            if action.startswith("{"):
                body = [action]
                while re.search(r"(?:^|[;\s])\}\s*$", _unquoted(body[-1])) is None and last + 1 < stop:
                    last += 1
                    body.append(lines[last])
                group = "\n".join(body).strip()
                stopped = group.endswith("}") and _stops(group[1:-1]) == "stop"
            else:
                stopped = _STOP_RE.fullmatch(_unquoted(action).strip().rstrip(";").strip()) is not None
            if last < stop and stopped and _in_scope(lines, index, last, stop):
                guards.append((index, joined[: close.start()], False))
    return guards


_SETS_RE = r"(?:^|[\s(]){0}\+?=(?!=)|^printf\s+-v\s+{0}\b|^(?:read|unset|mapfile|readarray)\b.*(?<![\w$]){0}\b"


def _last_assignment(lines: list[str], name: str) -> tuple[int, str] | None:
    """(line index, command) of the last command in ``lines`` that sets or clears
    ``name``: ``name=`` or ``name+=`` (not ``==``), ``printf -v name``, ``read``,
    ``unset``, ``mapfile`` or ``readarray`` naming it. Commands are read in order within
    a line, so ``x=derived; x=$OTHER`` ends with the second."""
    sets = re.compile(_SETS_RE.format(re.escape(name)))
    found = None
    for index, line in enumerate(lines):
        for command in _commands(line):
            if sets.search(_unquoted(command)):
                found = (index, command)
    return found


def _derivation(directory: str) -> str:
    """Regex text for the cluster name derived from ``directory``'s ``mktemp`` suffix."""
    return rf"[\w.-]*(?:\$\([^\n)]*?)?\$\{{{re.escape(directory)}##\*\.\}}"


def _derives(lines: list[str], variable: str, directory: str) -> bool:
    """Whether the last command in ``lines`` that sets ``variable`` derives it from
    ``directory`` with a plain ``=``."""
    last = _last_assignment(lines, variable)
    if last is None:
        return False
    command = last[1]
    plain = re.search(rf"(?:^|[\s(]){re.escape(variable)}=", _unquoted(command)) is not None
    return plain and (variable, directory) in _DERIVED_NAME_RE.findall(command)


def _unchecked_supplied_name_deletes(text: str) -> list[tuple[int, str]]:
    """(line, run-directory variable) for each fenced ``kind delete cluster --name "$X"``
    that trusts a supplied ``X``.

    Only deletes whose ``X`` the page derives from a run directory's suffix are read.
    Such a delete passes when, earlier in its fenced block, a refusing guard checks the
    directory's ``mktemp`` shape with nothing setting the directory from that guard on,
    and either the last command before the delete that sets ``X`` derives it from that
    directory, or a refusing guard compares ``X`` with the derivation (or with a variable
    whose last setting before the guard derives it) and nothing sets ``X`` from that
    guard on.
    """
    lines = text.split("\n")
    fenced = fenced_lines(lines)
    derived: dict[str, set[str]] = {}
    for index, line in enumerate(lines):
        if fenced[index]:
            for name, directory in _DERIVED_NAME_RE.findall(line):
                derived.setdefault(name, set()).add(directory)
    found: list[tuple[int, str]] = []
    for line_number, verb, args in kind_cluster_commands(text):
        name = _DELETE_NAME_RE.search(args)
        if verb != "delete" or not fenced[line_number - 1] or name is None:
            continue
        target = name.group(1)
        directories = sorted(derived.get(target, ()))
        if not directories:
            continue
        start = line_number - 2
        while start >= 0 and not FENCE_RE.match(lines[start]):
            start -= 1
        block = lines[start + 1 : line_number]
        stop = len(block) - 1
        guards = _refusing_guards(block, stop)
        checked = False
        for directory in directories:
            shape = re.compile(
                rf"(!\s*)?\$\{{?{re.escape(directory)}(?:##\*/|:-)?\}}?\s*=~\s*\^\S*\\\."
                r"(?:\[\[:alnum:\]\]|\[A-Za-z0-9\])\{8\}\$"
            )
            compare = re.compile(
                rf"\$\{{?{re.escape(target)}(?::-)?\}}?\s*(!=|==)\s*"
                rf"\"(?:{_derivation(directory)}[^\n]*|\$\{{?(\w+)\}}?)\""
            )
            shaped = compared = False
            for index, condition, refuses_when_true in guards:
                terms, operators = _condition_terms(condition)
                if operators - {"||" if refuses_when_true else "&&"}:
                    continue
                since = block[index:stop]
                for term in terms:
                    if (match := shape.fullmatch(term)) and bool(match.group(1)) == refuses_when_true:
                        shaped = shaped or _last_assignment(since, directory) is None
                    match = compare.fullmatch(term)
                    if match and (match.group(1) == "!=") == refuses_when_true:
                        expected = match.group(2)
                        if expected is None or _derives(block[:index], expected, directory):
                            compared = compared or _last_assignment(since, target) is None
            if shaped and (compared or _derives(block[:stop], target, directory)):
                checked = True
                break
        if not checked:
            found.append((line_number, directories[0]))
    return found


def lab_pages_with_daemon_record(docs: Mapping[str, str]) -> list[str]:
    """English pages check 19 reads: every page that mentions the ``docker-id`` record.

    Selection is by content, not a list, so a renewed lab is covered as soon as it
    records the daemon. ``uk/`` mirrors are not read until they carry the English
    fixes (English first). A page that mentions the record but never writes it is
    selected and fails, rather than dropping out of the check.
    """
    return sorted(rel for rel, text in docs.items() if not rel.startswith("uk/") and "docker-id" in text)


def find_unmatched_lab_refusal_or_live_daemon_recovery(docs: Mapping[str, str]) -> list[str]:
    """One ``file:line: reason`` per unmatched UNEXPECTED guard, live-daemon recovery,
    missing docker-id write, or removal of the docker-id record that is not written
    back on failure, on each page ``lab_pages_with_daemon_record`` selects, and per
    ``kind delete`` that trusts a supplied cluster name on any English page
    (``_unchecked_supplied_name_deletes``)."""
    problems: list[str] = []
    for rel in lab_pages_with_daemon_record(docs):
        text = docs[rel]
        for start, body in _fenced_blocks(text):
            for offset in _unmatched_unexpected_offsets(body):
                problems.append(
                    f"{DOCS_PREFIX}{rel}:{start + offset}: unmatched UNEXPECTED guard "
                    "(the refusal accepts any failure)"
                )
        lose_at = text.find("If you lose the Bash session")
        if lose_at < 0:
            problems.append(
                f"{DOCS_PREFIX}{rel}:1: lost-session recovery does not read the daemon id Setup recorded"
            )
        else:
            line_no = text.count("\n", 0, lose_at) + 1
            end = text.find("Do this only", lose_at)
            span = text[lose_at : end if end != -1 else lose_at + 1600]
            if _LIVE_DAEMON_READ in span:
                problems.append(
                    f"{DOCS_PREFIX}{rel}:{line_no}: recovery reads the current daemon"
                )
            if _RECORDED_READ_RE.search(span) is None:
                problems.append(
                    f"{DOCS_PREFIX}{rel}:{line_no}: recovery does not read the daemon id Setup recorded"
                )
        if not _setup_records_daemon_before_create(text):
            problems.append(
                f"{DOCS_PREFIX}{rel}:1: Setup does not write the docker-id file recovery reads "
                "before it creates the cluster"
            )
        for line_no, fenced in _unguarded_docker_id_removals(text):
            where = "a fenced block" if fenced else "the guidance"
            problems.append(
                f"{DOCS_PREFIX}{rel}:{line_no}: {where} removes the daemon id without "
                "writing it back when a later step fails"
            )
    for rel in sorted(docs):
        if rel.startswith("uk/"):
            continue
        problems.extend(
            f"{DOCS_PREFIX}{rel}:{line_no}: kind delete trusts a supplied cluster name "
            f"(derive it from {directory} as CKAD 4.2 does)"
            for line_no, directory in _unchecked_supplied_name_deletes(docs[rel])
        )
    return problems


def check_lab_refusal_and_recorded_daemon(docs: Mapping[str, str]) -> None:
    """Labs that record the daemon match the refusal text and keep Setup's daemon id."""
    print(
        "\n19. Labs that record the Docker daemon match a refusal message and keep its id, "
        "and delete only the run's own cluster..."
    )
    pages = lab_pages_with_daemon_record(docs)
    problems = find_unmatched_lab_refusal_or_live_daemon_recovery(docs)
    for problem in problems:
        error(f"lab refusal or recorded-daemon handling: {problem}")
        print(f"    ✗ {problem}")
    if problems:
        print(
            f"    {len(problems)} lab refusal or daemon-record defects on the {len(pages)} pages "
            "that mention a docker-id record: an UNEXPECTED guard must require the task's "
            "message, lost-session recovery must read the docker-id file Setup wrote, as "
            "CKAD 4.6 does, and every removal of that file must write the id back when a "
            "later step fails, as CKAD 4.2 and CKAD 4.7 do; a kind delete must use the cluster "
            "name derived from the run directory, or refuse a supplied name that differs"
        )
    else:
        print(
            f"    {len(pages)} pages that mention a docker-id record match the expected "
            "refusal, read the recorded daemon id and keep it until Cleanup finishes, and "
            "no kind delete trusts a supplied cluster name"
        )


# ── Main ──────────────────────────────────────────────────────────────────────

def _parse_args(argv: list[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Validate KubeDojo content integrity: frontmatter, internal links on every built "
            "route (EN and fallback/UK), redirects for removed routes, no userinfo in links, and "
            "no Markdown inside raw-HTML <details>/<summary> quiz blocks, kind labs that "
            "delete their cluster through the run's kubeconfig and only on the Docker daemon "
            "Setup recorded, and, on every page that mentions a docker-id record, a refusal "
            "that matches the expected message, a recovery that reads Setup's docker-id file, "
            "and removals of that file that write the id back when a later step fails, and "
            "kind deletes that use the cluster name derived from the run directory.\n"
            "Run before pushing any content, slug or astro.config.mjs change; it reads the "
            "working tree and git, never the network. Only --dist-only reads a built site."
        ),
        epilog=(
            "Examples:\n"
            "  .venv/bin/python scripts/check_site_health.py\n"
            "  .venv/bin/python scripts/check_site_health.py --base-ref HEAD^1   # CI: the PR merge commit's base\n"
            "  .venv/bin/python scripts/check_site_health.py --base-ref origin/main\n"
            "\n"
            "Outputs: a report on stdout; writes no files.\n"
            "Exit codes: 0 = no errors (warnings are non-blocking); 1 = at least one error, "
            "including a link that 404s, a removed route without a redirect, a link with "
            "userinfo (user@), Markdown inside a raw-HTML quiz block (each error names "
            "file:line and the fix), a 'kind delete cluster' without --kubeconfig in a lab "
            "that creates its cluster with --kubeconfig, such a delete with no earlier check of "
            "the Docker daemon ID Setup recorded, an unmatched UNEXPECTED guard, a "
            "lost-session recovery that reads the current daemon or a docker-id removal "
            "without write-back on a page that records the daemon, a kind delete that trusts "
            "a supplied cluster name, or a check that could not run.\n"
            "Related: .github/workflows/link-check.yml (required 'Site health link check'), "
            "astro.config.mjs redirects, issues #3952, #2280, #4020, #4048, #4054 and #4055."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--base-ref",
        metavar="REF",
        help=(
            "commit or ref whose published routes (pages and redirect sources) must still "
            "resolve, for check 14; e.g. HEAD^1 or origin/main. "
            f"Default: the merge base of HEAD and {DEFAULT_BASE_REMOTE_REF}"
        ),
    )
    parser.add_argument(
        "--dist-only",
        type=Path,
        metavar="DIR",
        help="check only the internal links in the HTML built under DIR, e.g. dist (needs node)",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None):
    args = _parse_args(argv)
    print("=" * 60)
    print("KubeDojo Site Health Check (Comprehensive)")
    print("=" * 60)

    if args.dist_only is not None:
        check_built_links(args.dist_only)
        sys.exit(1 if _results.errors else 0)

    if not DOCS_DIR.exists():
        print(f"\nERROR: Content directory not found: {DOCS_DIR}")
        sys.exit(1)

    try:
        model, docs = load_route_model()
    except RouteModelError as exc:
        model = docs = None
        error(f"Site route model unavailable, link checks did not run: {exc}")

    all_docs = docs if docs is not None else read_docs()
    links_by_doc = {
        rel: extract_links(text, allow_indented_code=not rel.endswith(".mdx"))
        for rel, text in all_docs.items()
    }
    check_frontmatter()
    check_slugs()
    if model is not None:
        check_internal_links(model, docs, links_by_doc=links_by_doc)
    check_no_md_links(
        all_docs,
        model.config.origin if model is not None else None,
        links_by_doc=links_by_doc,
    )
    check_no_readme()
    check_uk_placement()
    check_module_count()
    check_index_completeness()
    check_naming_consistency()
    check_empty_dirs()
    check_sidebar_dirs()
    check_dirs_have_index()
    check_title_numbering()
    check_quiz_html_markdown()
    if model is not None:
        check_removed_routes(model, args.base_ref)
        check_link_userinfo(docs, links_by_doc=links_by_doc)
    check_kind_cleanup_kubeconfig(all_docs)
    check_kind_cleanup_docker_daemon(all_docs)
    check_lab_refusal_and_recorded_daemon(all_docs)

    print("\n" + "=" * 60)
    e_count = len(_results.errors)
    w_count = len(_results.warnings)
    print(f"RESULTS: {e_count} errors, {w_count} warnings")

    parts = []
    if _results.total_files is not None:
        parts.append(f"{_results.total_files} files")
    if _results.module_count is not None:
        parts.append(f"{_results.module_count} modules")
    if _results.links_checked is not None:
        parts.append(f"{_results.links_checked} links checked")
    if parts:
        print(f"STATS:   {', '.join(parts)}")

    print("=" * 60)

    if _results.errors:
        print(f"\nERRORS ({e_count}):")
        for e in _results.errors[:30]:
            print(f"  ✗ {e}")
        if e_count > 30:
            print(f"  ... and {e_count - 30} more")

    if _results.warnings:
        print(f"\nWARNINGS ({w_count}):")
        for w in _results.warnings[:50]:
            print(f"  ⚠ {w}")
        if w_count > 50:
            print(f"  ... and {w_count - 50} more")

    if not _results.errors and not _results.warnings:
        print("\nAll checks passed.")
    elif not _results.errors:
        print("\nNo errors. Warnings are non-blocking.")
    else:
        print("\nFix errors before pushing.")

    sys.exit(1 if _results.errors else 0)


if __name__ == "__main__":
    main()
