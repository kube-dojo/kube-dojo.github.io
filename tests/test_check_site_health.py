"""Site health link checks (#3952): every test names the defect it must catch.

Defect classes: an internal link, or a renamed or removed slug, that resolves to a
404 on the built site even though the markdown target exists on disk; and a URL
outside code that carries userinfo (user@ before the domain).
"""

import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest


def _load_check_site_health():
    module_path = Path(__file__).resolve().parent.parent / "scripts" / "check_site_health.py"
    spec = importlib.util.spec_from_file_location("check_site_health_test", module_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


csh = _load_check_site_health()

CONFIG = """export default defineConfig({
  site: 'https://example.org',
  trailingSlash: 'always',
  redirects: {
%s
  },
  integrations: [
    starlight({
      defaultLocale: 'root',
      locales: {
        root: { label: 'English', lang: 'en' },
        uk: { label: 'Ukrainian', lang: 'uk' },
      },
    }),
  ],
});
"""


def _config(*redirects: tuple[str, str]) -> str:
    return CONFIG % "\n".join(f"    '{source}': '{target}'," for source, target in redirects)


def _page(slug: str | None = None, body: str = "") -> str:
    slug_line = f"slug: {slug}\n" if slug else ""
    return f"---\ntitle: T\n{slug_line}---\n\n{body}\n"


def _model(docs: dict[str, str], *redirects: tuple[str, str]):
    config = csh.parse_site_config(_config(*redirects))
    return csh.build_route_model(docs, [], [], config)


def test_relative_link_from_a_module_resolves_against_its_page_url():
    """`../x/` in a/b/page.md is /a/b/x/ in the browser (trailingSlash 'always'), not /a/x/."""
    docs = {
        "k8s/cka/part2/module-2.1-pods.md": _page("k8s/cka/part2/module-2.1-pods"),
        "k8s/cka/part4/module-4.1-volumes.md": _page(
            "k8s/cka/part4/module-4.1-volumes",
            "[file-relative](../part2/module-2.1-pods/)\n"
            "[browser-relative](../../part2/module-2.1-pods/)\n"
            "[absolute](/k8s/cka/part2/module-2.1-pods/)\n",
        ),
    }
    problems, checked = csh.find_broken_links(_model(docs), docs)
    assert checked == 3
    assert len(problems) == 1
    assert "module-4.1-volumes.md:6 ../part2/module-2.1-pods/" in problems[0]
    assert "/k8s/cka/part4/part2/module-2.1-pods/ (on /k8s/cka/part4/module-4.1-volumes/)" in problems[0]


def test_links_are_checked_in_translations_and_on_fallback_routes():
    """A link 404s on the /uk/ route too: in a translation, or in an EN page Starlight falls back to."""
    docs = {
        "guide/index.md": _page(body="[missing](/guide/gone/)"),
        "guide/kept.md": _page(),
        "uk/guide/kept.md": _page(body="[зламане](../gone/)"),
    }
    model = _model(docs)
    assert model.page_routes["guide/index.md"] == ["/guide/", "/uk/guide/"]
    assert model.page_routes["guide/kept.md"] == ["/guide/kept/"]
    problems, _ = csh.find_broken_links(model, docs)
    assert any("guide/index.md:5 /guide/gone/ -> /guide/gone/ (on /guide/)" in p for p in problems)
    assert any("uk/guide/kept.md:5 ../gone/ -> /uk/guide/gone/" in p for p in problems)


def test_section_folder_without_an_index_page_is_a_404():
    """A directory with child pages but no index.md is not a page on the built site."""
    docs = {
        "platform/data-ai/mlops/index.md": _page(),
        "hub.md": _page(body="[Data & AI](/platform/data-ai/) and [MLOps](/platform/data-ai/mlops/)"),
    }
    problems, checked = csh.find_broken_links(_model(docs), docs)
    assert checked == 2
    assert [p.split(" -> ")[0] for p in problems] == ["src/content/docs/hub.md:5 /platform/data-ai/"]


def test_removed_slug_without_a_redirect_is_reported_for_every_locale():
    """Renaming a slug drops the old page and its /uk/ fallback; each needs a redirect."""
    base = _model({"releases/v1.36.md": _page("v1.36")})
    head_docs = {"releases/v1.36.md": _page("k8s/releases/v1.36")}
    assert csh.find_removed_routes(base, _model(head_docs)) == ["/uk/v1.36/", "/v1.36/"]
    redirected = _model(
        head_docs,
        ("/v1.36/", "/k8s/releases/v1.36/"),
        ("/uk/v1.36", "/uk/k8s/releases/v1.36/"),
    )
    assert csh.find_removed_routes(base, redirected) == []


def test_removed_redirect_source_is_reported():
    """Deleting a redirect makes its once-published source path 404 again."""
    docs = {"new.md": _page()}
    base = _model(docs, ("/old/", "/new/"))
    assert csh.find_removed_routes(base, _model(docs)) == ["/old/"]


def test_redirect_to_a_missing_page_is_reported():
    """A redirect whose target is not a page sends visitors to the 404 page."""
    docs = {"new.md": _page()}
    problems, _ = csh.find_broken_links(_model(docs, ("/old/", "/renamed/")), docs)
    assert problems == ["astro.config.mjs redirect /old/ -> /renamed/ points to a missing page"]


def test_extract_links_skips_code_and_images_and_reads_wrapped_link_text():
    """Links in fenced or inline code and image sources are not clickable page links."""
    content = (
        "---\ntitle: T\nhero:\n  actions:\n    - text: Go\n      link: /start/\n---\n"
        "```md\n[in fence](/fence/)\n```\n"
        "`[inline](/inline/)` ![img](./diagram.png)\n"
        "[Container\nInvestigation](../cks/module-6.3/) <a href=\"/html/\">x</a>\n"
    )
    assert csh.extract_links(content) == [(6, "/start/"), (13, "../cks/module-6.3/"), (13, "/html/")]


def test_unsupported_site_config_fails_closed():
    """The route model refuses settings it does not model instead of passing every link."""
    with pytest.raises(csh.RouteModelError, match="trailingSlash"):
        csh.parse_site_config(_config().replace("'always'", "'ignore'"))
    with pytest.raises(csh.RouteModelError, match="cannot read: \"/object/\""):
        csh.parse_site_config(_config().replace(
            "  redirects: {\n", '  redirects: {\n    "/object/": { status: 302, destination: "/x/" },\n'))


def test_config_comments_and_double_quotes_are_read_as_astro_reads_them():
    """A commented-out redirect is not live, and a double-quoted one is (else a 404 passes or a valid tree fails)."""
    config = csh.parse_site_config(_config().replace(
        "  redirects: {\n",
        '  redirects: {\n'
        "    // '/commented/': '/new/',\n"
        "    /* '/blocked/': '/new/', */\n"
        '    "/double/": "/new/",\n',
    ))
    assert config.redirects == {"/double/": "/new/"}
    assert config.locales == ("uk",)


def test_links_on_the_root_404_page_are_checked():
    """GitHub Pages serves 404.html at every missing URL: its links must resolve and be root-absolute."""
    docs = {
        "404.mdx": _page(body='[ok](/guide/) <a href="/gone/">x</a> [relative](guide/)'),
        "uk/404.mdx": _page(),
        "guide.md": _page(),
    }
    model = _model(docs)
    assert model.page_routes["404.mdx"] == ["/404.html"]
    problems, checked = csh.find_broken_links(model, docs)
    assert checked == 3
    assert [p.split(" -> ")[0] for p in problems] == [
        "src/content/docs/404.mdx:5 /gone/",
        "src/content/docs/404.mdx:5 guide/",
    ]
    assert "relative link on the 404 page" in problems[1]


def test_url_with_userinfo_is_refused_in_every_link_form_even_inside_an_archive_url():
    """Defect class: a URL outside code that puts userinfo (user@) before the domain, which renders as a link.

    An archive snapshot once linked https://<handle>@gateway-api.sigs.k8s.io/faq/ from a lesson;
    its outer domain was clean, so only reading embedded URLs catches it. Character references,
    percent-escapes (decoded too early, %2F would end the authority), autolinks, bare URLs,
    protocol-relative links, spaces in a link destination and backslashes in raw HTML hide it
    the same way.
    """
    docs = {
        "faq.md": _page(body=(
            "[archived](https://web.archive.org/web/20260513062249/https://Spam-Handle@gateway-api.sigs.k8s.io/faq/)\n"
            "[direct](https://reader:pw@example.org/docs/)\n"
            "[encoded](https://example.org/go?to=https%3A%2F%2Fspam%40example.net%2F)\n"
            "[entity](https://entity&#64;example.net/)\n"
            "<https://angle@example.com/>\n"
            "bare https://bare@example.edu/ text\n"
            '<a href="https:\\\\raw@example.com/">raw</a>\n'
            "[phish](https://trusted.example%2F@phish.example/)\n"
            "[redirect](https://example.org/go?next=//proto@example.com/)\n"
            "[spaced](<https://user name@example.org/>)\n"
            "[profile](https://medium.com/@author/post) [mail](mailto:team@example.org) `postgres://app@db/x`\n"
            "```\npostgres://app@db:5432/orders\n```\n"
        )),
    }
    assert csh.find_userinfo_urls(docs) == [
        "src/content/docs/faq.md:5 -> 'Spam-Handle@' before gateway-api.sigs.k8s.io",
        "src/content/docs/faq.md:6 -> 'reader:***@' before example.org",
        "src/content/docs/faq.md:7 -> 'spam@' before example.net",
        "src/content/docs/faq.md:8 -> 'entity@' before example.net",
        "src/content/docs/faq.md:9 -> 'angle@' before example.com",
        "src/content/docs/faq.md:10 -> 'bare@' before example.edu",
        "src/content/docs/faq.md:11 -> 'raw@' before example.com",
        "src/content/docs/faq.md:12 -> 'trusted.example%2F@' before phish.example",
        "src/content/docs/faq.md:13 -> 'proto@' before example.com",
        "src/content/docs/faq.md:14 -> 'user name@' before example.org",
    ]


def test_base_route_model_reads_the_base_commit_from_git(tmp_path, monkeypatch):
    """A slug renamed in the working tree is still published at the base commit."""
    def git(*args):
        subprocess.run(
            ["git", "-C", str(tmp_path), "-c", "core.hooksPath=/dev/null", "-c", "user.name=t",
             "-c", "user.email=t@example.org", *args],
            check=True,
            capture_output=True,
            timeout=60,
        )

    docs = tmp_path / "src" / "content" / "docs"
    docs.mkdir(parents=True)
    (tmp_path / "astro.config.mjs").write_text(_config())
    page = docs / "releases" / "v1.36.md"
    page.parent.mkdir()
    page.write_text(_page("v1.36"))
    (docs / "other.md").write_text(_page())
    git("init", "-q")
    git("add", ".")
    git("commit", "-q", "-m", "base")
    page.write_text(_page("k8s/releases/v1.36"))
    monkeypatch.setattr(csh, "REPO_ROOT", tmp_path)
    monkeypatch.setattr(csh, "DOCS_DIR", docs)
    monkeypatch.setattr(csh, "PAGES_DIR", tmp_path / "src" / "pages")
    monkeypatch.setattr(csh, "PUBLIC_DIR", tmp_path / "public")
    monkeypatch.setattr(csh, "CONFIG_FILE", tmp_path / "astro.config.mjs")

    base = csh.load_base_route_model(csh.resolve_base_ref("HEAD"))
    head, _ = csh.load_route_model()
    assert csh.find_removed_routes(base, head) == ["/uk/v1.36/", "/v1.36/"]
