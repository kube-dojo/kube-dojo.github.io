"""Site health checks (#3952, #2280): every test names the defect it must catch.

Defect classes: an internal link, or a renamed or removed slug, that resolves to a
404 on the built site even though the markdown target exists on disk; a link
that carries userinfo (user@ before the domain); Markdown inside a raw-HTML
<details>/<summary> quiz block, which the site shows as typed; and lab cleanup
that deletes a kind cluster through the learner's default kubeconfig; and, on every
page that records the Docker daemon in a docker-id file, a refusal that accepts any
failure (while a value assertion is not one), a lost-session recovery that reads the
live Docker daemon, and a removal of the recorded daemon id, fenced or in prose,
that is not written back when a later step fails; and a kind lab Cleanup that deletes
a supplied cluster name it never checks against the run directory.
"""

import importlib.util
import subprocess
import sys
import time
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
    assert problems == [
        (
            "src/content/docs/k8s/cka/part4/module-4.1-volumes.md:6 (example.org) -> "
            "missing page (on /k8s/cka/part4/module-4.1-volumes/, /uk/k8s/cka/part4/module-4.1-volumes/)"
        )
    ]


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
    assert problems == [
        "src/content/docs/guide/index.md:5 (example.org) -> missing page (on /guide/, /uk/guide/)",
        "src/content/docs/uk/guide/kept.md:5 (example.org) -> missing page (on /uk/guide/kept/)",
    ]


def test_section_folder_without_an_index_page_is_a_404():
    """A directory with child pages but no index.md is not a page on the built site."""
    docs = {
        "platform/data-ai/mlops/index.md": _page(),
        "hub.md": _page(body="[Data & AI](/platform/data-ai/)\n[MLOps](/platform/data-ai/mlops/)"),
    }
    problems, checked = csh.find_broken_links(_model(docs), docs)
    assert checked == 2
    assert problems == [
        "src/content/docs/hub.md:5 (example.org) -> missing page (on /hub/, /uk/hub/)"
    ]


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
    assert problems == ["astro.config.mjs:5 (example.org) -> redirect points to a missing page"]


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
    with pytest.raises(csh.RouteModelError, match=r"astro\.config\.mjs:5 redirects must map"):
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
        "404.mdx": _page(body='[ok](/guide/)\n<a href="/gone/">x</a>\n[relative](guide/)'),
        "uk/404.mdx": _page(),
        "guide.md": _page(),
    }
    model = _model(docs)
    assert model.page_routes["404.mdx"] == ["/404.html"]
    problems, checked = csh.find_broken_links(model, docs)
    assert checked == 3
    assert problems == [
        "src/content/docs/404.mdx:6 (example.org) -> missing page (on /404.html)",
        (
            "src/content/docs/404.mdx:7 (example.org) -> relative link on the 404 page, which "
            "GitHub Pages serves at every missing URL; use a root-absolute path"
        ),
    ]


def test_link_with_userinfo_is_refused_even_inside_an_archive_url():
    """Defect class: a link whose URL, or a URL embedded in it, puts userinfo (user@) before the domain.

    An archive snapshot once linked https://<handle>@gateway-api.sigs.k8s.io/faq/ from a lesson;
    its outer domain was clean, so only reading embedded URLs catches it. Character references,
    percent-escapes (decoded too early, %2F would end the authority), extra slashes on a
    protocol-relative URL, and backslashes or spaces in a link hide it the same way. The report
    names only the file and line, since the userinfo may hold a credential.
    """
    docs = {
        "faq.md": _page(body=(
            "[archived](https://web.archive.org/web/20260513062249/https://Spam-Handle@gateway-api.sigs.k8s.io/faq/)\n"
            "[direct](https://reader:pw@example.org/docs/)\n"
            "[encoded](https://example.org/go?to=https%3A%2F%2Fspam%40example.net%2F)\n"
            "[entity](https://entity&#64;example.net/)\n"
            '<a href="https:\\\\raw@example.com/">raw</a>\n'
            "[phish](https://trusted.example%2F@phish.example/)\n"
            "[redirect](https://example.org/go?next=//proto@example.com/)\n"
            "[triple](///triple@example.com/)\n"
            "[spaced](<https://user name@example.org/>)\n"
            "[profile](https://medium.com/@author/post) [mail](mailto:team@example.org) `[c](https://app@db/)`\n"
            "[adjacent](https://example.org)[links](mailto:team@example.org)\n"
            "```\n[fenced](https://app@db.example/)\n```\n"
        )),
    }
    assert csh.find_userinfo_links(docs) == [f"src/content/docs/faq.md:{line}" for line in range(5, 14)]


def test_lab_cleanup_that_deletes_a_kind_cluster_through_the_learners_default_kubeconfig_is_refused():
    """Defect class: lab cleanup deletes a kind cluster through the learner's default kubeconfig.

    A lab that creates its cluster with --kubeconfig keeps the credentials in a run file;
    `kind delete cluster` without --kubeconfig locks and rewrites $KUBECONFIG or ~/.kube/config
    instead. Found in renewed CKA/CKAD labs, whose lost-session note ran
    `kind delete cluster --name <name>`. A --kubeconfig after a shell list operator belongs to
    another command; a flag on a continued line belongs to the delete; a bare inline mention of
    the command is not an instruction; a lab that creates the cluster in the default kubeconfig
    deletes through it too.
    """
    setup = (
        "```bash\n"
        'KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$LAB" \\\n'
        '  --kubeconfig "$DIR/kubeconfig"\n'
        "```\n"
    )
    refused = _page(body=setup + (
        "```bash\n"
        'kind delete cluster --name "$LAB"; command kubectl --kubeconfig "$DIR/kubeconfig" version\n'
        "```\n"
        "If you lose the session, run `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name <name>`.\n"
    ))
    accepted = _page(body=setup + (
        "```bash\n"
        'KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$LAB" \\\n'
        '  --kubeconfig "$DIR/kubeconfig" || return\n'
        "```\n"
        "Passing `--kubeconfig` keeps `kind delete cluster` away from your default kubeconfig.\n"
    ))
    default_kubeconfig_lab = _page(body="```bash\nkind create cluster --name lab\nkind delete cluster --name lab\n```\n")
    docs = {"refused.md": refused, "accepted.md": accepted, "default.md": default_kubeconfig_lab}
    assert csh.find_kind_deletes_without_run_kubeconfig(docs) == [
        "src/content/docs/refused.md:10",
        "src/content/docs/refused.md:12",
    ]


def test_lab_cleanup_not_bound_to_the_setup_docker_daemon_is_refused():
    """Defect class: lab Cleanup not bound to the Setup Docker daemon (#4020).

    After a Docker context or DOCKER_HOST switch, `kind delete cluster` talks to the new
    daemon, reports success because no nodes match, and Cleanup removes the run directory
    while the lab cluster keeps running. Found in renewed CKA/CKAD labs whose Cleanup went
    straight to kind. A comparison in another fenced block, or with a variable Setup never
    recorded from `docker info`, does not bind the delete; a value read back from a record
    binds it only when an earlier line of the block compares that value itself with the
    recorded ID; the Ukrainian mirrors are a separate follow-up and are not read.
    """
    setup = (
        "```bash\n"
        "LAB_DOCKER_ID=$(docker info --format '{{.ID}}') &&\n"
        '  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$LAB" \\\n'
        '    --kubeconfig "$DIR/kubeconfig"\n'
        "```\n"
    )
    delete = 'KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$LAB" --kubeconfig "$DIR/kubeconfig"\n'
    compare = "if ! daemon=$(docker info --format '{{.ID}}') || [[ $daemon != \"$%s\" ]]; then return 1; fi\n"
    old_cleanup = _page(body=setup + "```bash\nlab_cleanup() {\n  " + delete + "}\n```\n")
    other_block = _page(body=setup + "```bash\n" + compare % "LAB_DOCKER_ID" + "```\n```bash\n" + delete + "```\n")
    unrecorded = _page(body=setup + "```bash\n" + compare % "OTHER_ID" + delete + "```\n")
    fixed = _page(body=setup + "```bash\nlab_cleanup() {\n  " + compare % "LAB_DOCKER_ID" + "  " + delete + "}\n```\n")
    read_back = "if ! recorded=$(<\"$DIR/docker-id\") || [[ $recorded != \"$LAB_DOCKER_ID\" ]]; then return 1; fi\n"
    record_file = _page(body=setup + "```bash\n" + read_back + compare % "recorded" + delete + "```\n")
    self_check = _page(body=setup + "```bash\n" + read_back.replace("$recorded !=", "$LAB_DOCKER_ID !=")
                       + compare % "recorded" + delete + "```\n")
    late_read_back = _page(body=setup + "```bash\n" + compare % "recorded" + read_back + delete + "```\n")
    docs = {
        "old.md": old_cleanup,
        "other.md": other_block,
        "unrecorded.md": unrecorded,
        "fixed.md": fixed,
        "record_file.md": record_file,
        "self_check.md": self_check,
        "late_read_back.md": late_read_back,
        "uk/old.md": old_cleanup,
    }
    assert csh.find_kind_deletes_without_daemon_check(docs) == [
        "src/content/docs/late_read_back.md:13",
        "src/content/docs/old.md:12",
        "src/content/docs/other.md:14",
        "src/content/docs/self_check.md:13",
        "src/content/docs/unrecorded.md:12",
    ]


_SCOPED = "k8s/cka/part1-cluster-architecture/module-1.1-control-plane.md"


def test_lab_refusal_that_accepts_any_failure_or_reads_the_live_daemon_is_refused():
    """Defect class: lab refusal or recovery that trusts any failure or the live daemon.

    An `if command; then echo UNEXPECTED; fi` guard treats a timeout or a different
    error as the expected refusal. Lost-session recovery that sets the daemon id from
    `docker info` records whichever daemon the CLI selects now, so Cleanup can delete
    on the wrong daemon. The matched form requires the task's message (`failed without`)
    and reads the docker-id file Setup wrote. Two more defect classes: a page that
    records the daemon but sits outside a hand-kept page list is never read (the
    check selects every English page that mentions the `docker-id` record, #4048);
    and a value assertion (`[[ -z $x ]]`, `(( n < 5 ))`, `! v=$(cmd)` then a test of
    `v`) read as a refusal guard makes correct labs fail (#4055), while a branch on a
    command's status (`if cmd`, `[[ $? ... ]]`, `rc=$?` or `|| rc=$?` then
    `(( rc == 0 ))`, `if v=$(cmd)`, `[[ -n $(cmd) ]]`, the `else` after
    `! v=$(cmd)`, a command on the line before `then`, a value test nested in a
    command's success branch, or `cmd && echo UNEXPECTED` in a value branch) must stay
    flagged; a one-line `if cmd; then …; fi` closes on its own line and does not
    enclose a later value test, including one on the very next line, and a `fi &&`
    closes its `if` as a bare `fi` does. A page whose only record write is a Cleanup write-back, or a prose
    mention, has no Setup record before `kind create cluster` and fails. Last defect
    class (#4054): a `kind delete cluster --name "$X"` of a run-directory-derived name
    that trusts the supplied `X`, on any English page, with or without a docker-id record.
    """
    bad = _page(body=(
        "Setup writes the daemon id to a `docker-id` file.\n"
        "```bash\n"
        "if cplab get secrets; then\n"
        "  echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "fi\n"
        "```\n"
        "If you lose the Bash session, set `CPLAB_DOCKER_ID` to the output of "
        "`docker info --format '{{.ID}}'` only when Docker points at the daemon you ran Setup on. "
        "Do this only for a run you created.\n"
    ))
    recovery = (
        "If you lose the Bash session, take the daemon ID from the run's own record with "
        "`CPLAB_DOCKER_ID=$(<\"$CPLAB_DIR/docker-id\")`. Do this only for a run you created.\n"
    )
    values = _page(body=(
        "```bash\n"
        "printf '%s\\n' \"$CPLAB_DOCKER_ID\" > \"$CPLAB_DIR/docker-id\"\n"
        "kind create cluster --name c --kubeconfig \"$CPLAB_DIR/kubeconfig\"\n"
        "if [[ -z $cplab_a ]] ||\n"
        "   [[ -z $cplab_b ]]; then\n"
        "  echo 'UNEXPECTED: a value is missing.' >&2\n"
        "elif ((cplab_n < 5)); then\n"
        "  echo 'UNEXPECTED: too fast.' >&2\n"
        "fi\n"
        "if ! cplab_v=$(cplab get pod p -o jsonpath='{.spec}'); then\n"
        "  echo 'UNEXPECTED: reading the pod failed.' >&2\n"
        "elif [[ -n $cplab_v ]]; then\n"
        "  echo \"UNEXPECTED: stored: $cplab_v\" >&2\n"
        "fi\n"
        "```\n"
        "```bash\n"
        "cplab get pods\n"
        "if [[ $? -eq 0 ]]; then\n"
        "  echo 'UNEXPECTED: pods were listed.' >&2\n"
        "fi\n"
        "cplab get nodes; rc=$?\n"
        "if ((rc == 0)); then\n"
        "  echo 'UNEXPECTED: nodes were listed.' >&2\n"
        "fi\n"
        "status=0\n"
        "cplab get secrets || status=$?\n"
        "if (( status == 0 )); then\n"
        "  echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "fi\n"
        "if cplab_v=$(cplab get secrets); then\n"
        "  echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "fi\n"
        "if [[ -n $(cplab get secrets -o name) ]]; then\n"
        "  echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "fi\n"
        "if ! cplab_v=$(cplab get secrets); then\n"
        "  echo 'Refused.'\n"
        "else\n"
        "  echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "fi\n"
        "if [[ -n $cplab_x ]]\n"
        "   cplab get secrets; then\n"
        "  echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "fi\n"
        "if cplab get secrets; then\n"
        "  if [[ -n $cplab_x ]]; then\n"
        "    echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "  fi\n"
        "fi\n"
        "if [[ -n $cplab_x ]]; then\n"
        "  cplab get secrets && echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "fi\n"
        "if cplab get pods >/dev/null; then cplab_ok=1; fi\n"
        "if [[ -z $cplab_x ]]; then\n"
        "  echo 'UNEXPECTED: the value is empty.' >&2\n"
        "fi\n"
        "if cplab get secrets; then echo 'UNEXPECTED: secrets were listed.' >&2; fi\n"
        "if [[ -n $cplab_x ]]; then echo ok; else echo 'UNEXPECTED: the value is empty.' >&2; fi\n"
        "if cplab get pods >/dev/null; then cplab_ok=1; fi\n"
        "if [[ -z $cplab_x ]]; then echo 'UNEXPECTED: the value is empty.' >&2; fi\n"
        "if [[ -z $cplab_y ]]; then cplab_ok=1; fi\n"
        "if [[ -z $cplab_x ]]; then echo 'UNEXPECTED: the value is empty.' >&2\n"
        "fi\n"
        "if ! cplab_v=$(cplab get pod p -o name); then\n"
        "  echo 'Reading the pod failed.' >&2\n"
        "else\n"
        "  echo \"Read $cplab_v\"\n"
        "fi &&\n"
        "  cplab_n=1\n"
        "if [[ -z $cplab_x ]]; then\n"
        "  echo 'UNEXPECTED: the value is empty.' >&2\n"
        "fi\n"
        "```\n"
        + recovery
    ))
    writeback_only = _page(body=(
        "Setup writes the daemon id to a `docker-id` file.\n"
        "```bash\n"
        "kind create cluster --name c --kubeconfig \"$CPLAB_DIR/kubeconfig\"\n"
        "recorded=$(<\"$CPLAB_DIR/docker-id\")\n"
        "rm -f -- \"$CPLAB_DIR/docker-id\" && rmdir -- \"$CPLAB_DIR\" || "
        "{ printf '%s\\n' \"$recorded\" > \"$CPLAB_DIR/docker-id\"; return 1; }\n"
        "```\n"
        + recovery
    ))
    unrecorded = _page(body=(
        "```bash\n"
        "if cplab get secrets; then\n"
        "  echo 'UNEXPECTED: secrets were listed.' >&2\n"
        "fi\n"
        "```\n"
    ))
    matched = _page(body=(
        "```bash\n"
        "cplab_must_fail() {\n"
        "  local out\n"
        "  if out=$(\"${@:2}\" 2>&1); then\n"
        "    printf 'UNEXPECTED: the command succeeded:\\n%s\\n' \"$out\" >&2\n"
        "    return 1\n"
        "  elif [[ $out != *\"$1\"* ]]; then\n"
        "    printf 'UNEXPECTED: the command failed without \"%s\":\\n%s\\n' \"$1\" \"$out\" >&2\n"
        "    return 1\n"
        "  fi\n"
        "}\n"
        "printf '%s\\n' \"$CPLAB_DOCKER_ID\" > \"$CPLAB_DIR/docker-id\"\n"
        "kind create cluster --name c --kubeconfig \"$CPLAB_DIR/kubeconfig\"\n"
        "```\n"
        "```bash\n"
        "cplab_must_fail 'secrets is forbidden' cplab get secrets\n"
        "```\n"
        "If you lose the Bash session, take the daemon ID from the run's own record with "
        "`CPLAB_DOCKER_ID=$(<\"$CPLAB_DIR/docker-id\")`, never from whatever daemon Docker selects now. "
        "Do this only for a run you created.\n"
    ))
    sibling_in_scope = _page(body=(
        "```bash\n"
        "cplab_must_fail() {\n"
        "  elif [[ $out != *\"$1\"* ]]; then\n"
        "    printf 'UNEXPECTED: the command failed without \"%s\"\\n' \"$1\" >&2\n"
        "  fi\n"
        "}\n"
        "printf '%s\\n' \"$CPLAB_DOCKER_ID\" > \"$CPLAB_DIR/docker-id\"\n"
        "kind create cluster --name c --kubeconfig \"$CPLAB_DIR/kubeconfig\"\n"
        "```\n"
        "```bash\n"
        "if cplab get pods; then\n"
        "  echo 'UNEXPECTED: pods were listed.' >&2\n"
        "fi\n"
        "```\n"
        "If you lose the Bash session, take the id from `CPLAB_DOCKER_ID=$(<\"$CPLAB_DIR/docker-id\")`. "
        "Do this only for a run you created.\n"
    ))
    unread_record = _page(body=(
        "If you lose the Bash session, take the daemon ID from the run's own record with "
        "`CPLAB_DOCKER_ID=$(<\"$CPLAB_DIR/docker-id\")`. Do this only for a run you created.\n"
    ))
    same_fence = _page(body=(
        "```bash\n"
        "if cplab get pods; then\n"
        "  echo 'UNEXPECTED: pods were listed.' >&2\n"
        "fi\n"
        "cplab_must_fail() {\n"
        "  if out=$(\"${@:2}\" 2>&1); then\n"
        "    printf 'UNEXPECTED: the command succeeded:\\n%s\\n' \"$out\" >&2\n"
        "    return 1\n"
        "  elif false; then\n"
        "    printf 'UNEXPECTED: the command failed without \"%s\":\\n%s\\n' \"$1\" \"$out\" >&2\n"
        "    return 1\n"
        "  fi\n"
        "}\n"
        "printf '%s\\n' \"$CPLAB_DOCKER_ID\" > \"$CPLAB_DIR/docker-id\"\n"
        "kind create cluster --name c --kubeconfig \"$CPLAB_DIR/kubeconfig\"\n"
        "```\n"
        "If you lose the Bash session, take the daemon ID from the run's own record with "
        "`CPLAB_DOCKER_ID=$(<\"$CPLAB_DIR/docker-id\")`. Do this only for a run you created.\n"
    ))
    named_file = _page(body=(
        "printf '%s\\n' \"$CPLAB_DOCKER_ID\" > \"$CPLAB_DIR/docker-id\"\n"
        "If you lose the Bash session, reuse the saved variables; the run directory holds a "
        "`/docker-id` file. Do this only for a run you created.\n"
    ))
    later_page = "k8s/cka/part5-troubleshooting/module-5.5-networking.md"
    newly_scoped = "k8s/releases/practice-kind-matrix.md"
    value_page = "k8s/cka/part1-cluster-architecture/module-1.6-rbac.md"
    any_path = "k8s/new-track/module-9.9-new-lab.md"
    docs = {
        _SCOPED: bad,
        "k8s/cka/part1-cluster-architecture/module-1.2-extension-interfaces.md": matched,
        "k8s/cka/part1-cluster-architecture/module-1.3-helm.md": sibling_in_scope,
        "k8s/cka/part1-cluster-architecture/module-1.4-kustomize.md": unread_record,
        "k8s/cka/part1-cluster-architecture/module-1.5-crds-operators.md": same_fence,
        "k8s/cka/part1-cluster-architecture/module-1.7-kubeadm.md": named_file,
        value_page: values,
        "k8s/writeback-only.md": writeback_only,
        newly_scoped: bad,
        later_page: bad,
        any_path: bad,
        "k8s/no-record.md": unrecorded,
        f"uk/{_SCOPED}": bad,
    }
    assert csh.lab_pages_with_daemon_record(docs) == sorted(
        rel for rel in docs if rel not in {"k8s/no-record.md", f"uk/{_SCOPED}"}
    )
    problems = csh.find_unmatched_lab_refusal_or_live_daemon_recovery(docs)
    assert problems == [
        f"src/content/docs/{_SCOPED}:8: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{_SCOPED}:11: recovery reads the current daemon",
        f"src/content/docs/{_SCOPED}:11: recovery does not read the daemon id Setup recorded",
        f"src/content/docs/{_SCOPED}:1: Setup does not write the docker-id file recovery reads before it creates the cluster",
        "src/content/docs/k8s/cka/part1-cluster-architecture/module-1.3-helm.md:8: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        "src/content/docs/k8s/cka/part1-cluster-architecture/module-1.3-helm.md:16: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        "src/content/docs/k8s/cka/part1-cluster-architecture/module-1.4-kustomize.md:1: Setup does not write the docker-id file recovery reads before it creates the cluster",
        "src/content/docs/k8s/cka/part1-cluster-architecture/module-1.5-crds-operators.md:7: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        "src/content/docs/k8s/cka/part1-cluster-architecture/module-1.5-crds-operators.md:11: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        "src/content/docs/k8s/cka/part1-cluster-architecture/module-1.5-crds-operators.md:14: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:23: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:27: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:32: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:35: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:38: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:43: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:47: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:51: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:55: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:61: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{value_page}:62: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        "src/content/docs/k8s/cka/part1-cluster-architecture/module-1.7-kubeadm.md:6: recovery does not read the daemon id Setup recorded",
        "src/content/docs/k8s/cka/part1-cluster-architecture/module-1.7-kubeadm.md:1: Setup does not write the docker-id file recovery reads before it creates the cluster",
        f"src/content/docs/{later_page}:8: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{later_page}:11: recovery reads the current daemon",
        f"src/content/docs/{later_page}:11: recovery does not read the daemon id Setup recorded",
        f"src/content/docs/{later_page}:1: Setup does not write the docker-id file recovery reads before it creates the cluster",
        f"src/content/docs/{any_path}:8: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{any_path}:11: recovery reads the current daemon",
        f"src/content/docs/{any_path}:11: recovery does not read the daemon id Setup recorded",
        f"src/content/docs/{any_path}:1: Setup does not write the docker-id file recovery reads before it creates the cluster",
        f"src/content/docs/{newly_scoped}:8: unmatched UNEXPECTED guard (the refusal accepts any failure)",
        f"src/content/docs/{newly_scoped}:11: recovery reads the current daemon",
        f"src/content/docs/{newly_scoped}:11: recovery does not read the daemon id Setup recorded",
        f"src/content/docs/{newly_scoped}:1: Setup does not write the docker-id file recovery reads before it creates the cluster",
        "src/content/docs/k8s/writeback-only.md:1: Setup does not write the docker-id file recovery reads before it creates the cluster",
    ]
    assert "module-1.2-extension-interfaces.md" not in "\n".join(problems)
    for value_line in (10, 12, 15, 17, 59, 64, 66, 75):
        assert f"{value_page}:{value_line}:" not in "\n".join(problems)

    # Defect class (#4054): Cleanup deletes the kind cluster named by a supplied
    # `PODLAB_CLUSTER` that it never checks against the run directory, so a name restored
    # by hand from another run deletes that run's cluster (CKA 2.1 and CKAD 4.6 at
    # 4a150f283). A refusal that does not stop the delete (an echo-only branch, `fi;`
    # after `false`, a `fi &&` list broken before the delete, `return` only inside the
    # message, `echo … || return`), a compare with something other than the directory's
    # derivation, checks joined so one failing check does not refuse (`&&` in an `if`
    # guard), a derived name overwritten (on its own line or the same one) or a checked
    # name unset before the delete, a `--name` wrapped onto the next line, a shape test
    # whose line does not refuse (`]] &&` or `]]&&`: a later guard's refusal is not its
    # own), a guard inside a branch that never runs, or a missing `mktemp` shape guard is
    # the same defect; compact `]]||{` and `]];then` stay readable. Pages are selected by
    # content: no docker-id mention or hand-kept list needed.
    setup = (
        "```bash\n"
        "PODLAB_DIR=$(mktemp -d /tmp/cka-podlab.XXXXXXXX) &&\n"
        "  PODLAB_CLUSTER=cka-podlab-$(printf %s \"${PODLAB_DIR##*.}\" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&\n"
        "  printf '%s\\n' \"$PODLAB_DOCKER_ID\" > \"$PODLAB_DIR/docker-id\" &&\n"
        "  kind create cluster --name \"$PODLAB_CLUSTER\" --kubeconfig \"$PODLAB_DIR/kubeconfig\"\n"
        "```\n"
        "If you lose the Bash session, take the id from "
        "`PODLAB_DOCKER_ID=$(<\"$PODLAB_DIR/docker-id\")`. Do this only for a run you created.\n"
    )
    guard = (
        "  [[ ${PODLAB_CREATED:-} == true && -n ${PODLAB_CLUSTER:-} && -d ${PODLAB_DIR:-} ]] || {\n"
        "    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;\n"
        "  }\n"
    )
    shape = "^/tmp/cka-podlab\\.[[:alnum:]]{8}$"
    derive = "cka-podlab-$(printf %s \"${PODLAB_DIR##*.}\" | LC_ALL=C tr '[:upper:]' '[:lower:]')"
    delete = "  kind delete cluster --name \"$PODLAB_CLUSTER\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
    supplied = _page(body=setup + (
        "```bash\n"
        "podlab_cleanup() {\n" + guard + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made.' >&2\n"
        "  fi\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  if [[ $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made.' >&2; return 1\n"
        "  fi\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  cluster={derive}\n"
        "  kind delete cluster --name \"$cluster\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
        "}\n"
        "```\n"
        "```bash\n"
        + f"if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "  echo 'Not a pair Setup made.' >&2; false\n"
        "fi;\n" + delete.replace(" || return", "") +
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"$other\" ]]; then\n"
        "    echo 'Not a pair Setup made.' >&2; return 1\n"
        "  fi\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  if [[ ! $PODLAB_DIR =~ {shape} && $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made.' >&2; return 1\n"
        "  fi\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made; return to Setup.' >&2\n"
        "  fi\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n"
        f"  [[ ${{PODLAB_DIR:-}} =~ {shape} ]] || {{ echo 'No run directory.' >&2; return 1; }}\n"
        f"  cluster={derive}\n"
        "  cluster=$PODLAB_CLUSTER\n"
        "  if [[ $PODLAB_CLUSTER != \"$cluster\" ]]; then echo 'Mismatch.' >&2; return 1; fi\n"
        "  kind delete cluster --name \"$cluster\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
        "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + "  kind delete cluster --name \\\n"
        "      \"$PODLAB_CLUSTER\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
        "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made.' >&2; return 1\n"
        "  fi\n"
        "  unset PODLAB_CLUSTER\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n"
        f"  [[ ${{PODLAB_DIR:-}} =~ {shape} ]] && echo 'The run directory looks right.'\n"
        "  [[ ${PODLAB_CREATED:-} == true ]] || { echo 'No lab cluster.' >&2; return 1; }\n"
        f"  cluster={derive}\n"
        "  kind delete cluster --name \"$cluster\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
        "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n"
        f"  [[ ${{PODLAB_DIR:-}} =~ {shape} ]]&& echo 'The run directory looks right.'\n"
        "  [[ ${PODLAB_CREATED:-} == true ]] || { echo 'No lab cluster.' >&2; return 1; }\n"
        f"  cluster={derive}\n"
        "  kind delete cluster --name \"$cluster\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
        "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made.' >&2 || return 1\n"
        "  fi\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n"
        f"  [[ ${{PODLAB_DIR:-}} =~ {shape} ]] || {{ echo 'No run directory.' >&2; return 1; }}\n"
        f"  cluster={derive}; cluster=$PODLAB_CLUSTER\n"
        "  kind delete cluster --name \"$cluster\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
        "}\n"
        "```\n"
        "```bash\n"
        + f"if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "  echo 'Not a pair Setup made.' >&2; false\n"
        "fi &&\n"
        "  echo 'Checked.'\n" + delete.replace(" || return", "") +
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + "  if false; then\n"
        f"  if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made.' >&2; return 1\n"
        "  fi\n"
        "  fi\n" + delete + "}\n"
        "```\n"
    ))
    checked = _page(body=setup + (
        "```bash\n"
        "podlab_cleanup() {\n"
        "  local cluster\n"
        f"  [[ ${{PODLAB_CREATED:-}} == true && ${{PODLAB_DIR:-}} =~ {shape} && -d $PODLAB_DIR ]] || {{\n"
        "    echo 'This session did not create a lab cluster; nothing removed.' >&2; return 1;\n"
        "  }\n"
        f"  cluster={derive}\n"
        "  if [[ -n ${PODLAB_CLUSTER:-} && $PODLAB_CLUSTER != \"$cluster\" ]]; then\n"
        "    echo \"PODLAB_CLUSTER does not belong to $PODLAB_DIR; nothing removed.\" >&2; return 1\n"
        "  fi\n"
        "  kind delete cluster --name \"$cluster\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
        "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n" + guard
        + f"  if [[ ! $PODLAB_DIR =~ {shape} ||\n"
        f"    $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made.' >&2; return 1\n"
        "  fi\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "if [[ ${PODLAB_CREATED:-} == true ]]; then\n"
        f"  if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "    echo 'Not a pair Setup made; nothing removed.' >&2\n"
        "  elif ! kind delete cluster --name \"$PODLAB_CLUSTER\" --kubeconfig \"$PODLAB_DIR/kubeconfig\"; then\n"
        "    echo 'kind could not delete the cluster.' >&2\n"
        "  fi\n"
        "fi\n"
        "```\n"
        "```bash\n"
        + f"if [[ ! $PODLAB_DIR =~ {shape} || $PODLAB_CLUSTER != \"{derive}\" ]]; then\n"
        "  echo 'Not a pair Setup made.' >&2; false\n"
        "fi &&\n" + delete.replace(" || return", "") +
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n"
        "  local expected\n"
        f"  [[ ${{PODLAB_DIR:-}} =~ {shape} &&\n"
        "     -d $PODLAB_DIR ]] || {\n"
        "    echo 'No run directory.' >&2\n"
        "    return 1\n"
        "  }\n"
        "  expected=$(printf 'cka-podlab-%s' \"${PODLAB_DIR##*.}\" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return\n"
        "  if [[ ${PODLAB_CLUSTER:-} != \"$expected\" ]]; then\n"
        "    echo 'The cluster name does not match the run directory.' >&2\n"
        "    return 1\n"
        "  fi\n" + delete + "}\n"
        "```\n"
        "```bash\n"
        "podlab_cleanup() {\n"
        f"  [[ ${{PODLAB_DIR:-}} =~ {shape} && -d $PODLAB_DIR ]]||{{ echo 'No run directory.' >&2; return 1; }}\n"
        f"  cluster={derive}\n"
        "  if [[ -n ${PODLAB_CLUSTER:-} && $PODLAB_CLUSTER != \"$cluster\" ]];then echo 'Mismatch.' >&2; return 1; fi\n"
        "  kind delete cluster --name \"$cluster\" --kubeconfig \"$PODLAB_DIR/kubeconfig\" || return\n"
        "}\n"
        "```\n"
    ))
    no_record = supplied.replace("docker-id", "daemon-id")
    fixed_name = _page(body="```bash\nkind delete cluster --name lab --kubeconfig \"$1\"\nkind delete cluster --name \"$1\"\n```\n")
    names = "trusts a supplied cluster name (derive it from PODLAB_DIR as CKAD 4.2 does)"
    pods = "k8s/cka/part2-workloads-scheduling/module-2.1-pods.md"
    renewed = "k8s/new-track/module-9.9-unrecorded-lab.md"
    problems = csh.find_unmatched_lab_refusal_or_live_daemon_recovery({
        pods: supplied,
        "k8s/ckad/part4-environment/module-4.2-secrets.md": checked,
        renewed: no_record,
        "k8s/fixed-name.md": fixed_name,
        f"uk/{pods}": supplied,
    })
    assert renewed not in csh.lab_pages_with_daemon_record({renewed: no_record})
    assert problems == [
        f"src/content/docs/{rel}:{line}: kind delete {names}"
        for rel in (pods, renewed)
        for line in (17, 28, 39, 48, 55, 65, 76, 87, 96, 104, 117, 125, 133, 144, 151, 159, 171)
    ]


def test_setup_failure_that_removes_a_daemon_id_unguarded_is_refused():
    """Defect class: a lab page tells learners to remove a daemon id unguarded and the check stays green.

    Setup-failure guidance that runs ``rm`` on the docker-id file and then ``rmdir``
    drops the record first. When ``rmdir`` fails, the next attempt cannot put the id
    back. The guarded form reads the id first and writes it back when ``rmdir`` or
    ``unset`` fails. The same defect in a fenced Cleanup or Setup block (CKA 2.1,
    CKA 2.2 and CKAD 4.6 before #4048) is refused too, as is a write-back that is not
    on the failure path, whose failure path does not cover the ``rmdir``, or that
    restores a variable reassigned after the record was read. A removal hidden by a
    ``\\`` continuation, spelled ``"$DIR"/docker-id`` or ``unlink``, or a recursive
    removal of the whole run directory (``"$DIR"``, ``"$DIR/"``) is refused as well. Every page that mentions
    the record is read, CKA 5.5 included; ``uk/`` mirrors are not.
    """
    page = "k8s/cka/part2-workloads-scheduling/module-2.1-pods.md"
    outside = "k8s/cka/part5-troubleshooting/module-5.5-networking.md"
    lab = (
        "```bash\n"
        "printf '%s\\n' \"$PODLAB_DOCKER_ID\" > \"$PODLAB_DIR/docker-id\"\n"
        "kind create cluster --name c --kubeconfig \"$PODLAB_DIR/kubeconfig\"\n"
        "```\n"
        "If you lose the Bash session, take the id from "
        "`PODLAB_DOCKER_ID=$(<\"$PODLAB_DIR/docker-id\")`. Do this only for a run you created.\n"
    )
    unguarded = _page(body=lab + (
        "Stop if `kind create cluster` fails. "
        "remove the empty directory with "
        '`rm -f "$PODLAB_DIR/docker-id"; rmdir "$PODLAB_DIR"`, '
        "run `unset PODLAB_DIR PODLAB_CLUSTER PODLAB_DOCKER_ID`. "
        "If the listing succeeds and does not show the name, remove the run's directory with "
        '`rm -rf "$PODLAB_DIR/cache"; rm -f "$PODLAB_DIR/kubeconfig" "$PODLAB_DIR/docker-id"; '
        'rmdir "$PODLAB_DIR"` and run `unset PODLAB_DIR PODLAB_CLUSTER PODLAB_DOCKER_ID`.\n'
    ))
    guarded = _page(body=lab + (
        "Stop if `kind create cluster` fails. "
        "remove the empty directory with "
        '`kept_id=$(<"$PODLAB_DIR/docker-id"); rm -f "$PODLAB_DIR/docker-id" && '
        "rmdir \"$PODLAB_DIR\" && unset PODLAB_DIR PODLAB_CLUSTER PODLAB_DOCKER_ID || "
        "{ printf '%s\\n' \"$kept_id\" > \"$PODLAB_DIR/docker-id\"; false; }`.\n"
        "```bash\n"
        'recorded=$(<"$PODLAB_DIR/docker-id")\n'
        'rm -f -- "$PODLAB_DIR/docker-id" && rmdir -- "$PODLAB_DIR" || '
        "{ printf '%s\\n' \"$recorded\" > \"$PODLAB_DIR/docker-id\"; return 1; }\n"
        'if false; then true; elif rm -f -- "$PODLAB_DIR/docker-id" && rmdir -- "$PODLAB_DIR"; then true; '
        "else printf '%s\\n' \"$recorded\" > \"$PODLAB_DIR/docker-id\"; false; fi\n"
        'rm -f -- "$PODLAB_DIR"/docker-id && rmdir -- "$PODLAB_DIR" || '
        "{ printf '%s\\n' \"$recorded\" > \"$PODLAB_DIR\"/docker-id; return 1; }\n"
        "```\n"
        "```bash\n"
        "printf '%s\\n' \"$PODLAB_DOCKER_ID\" > \"$PODLAB_DIR/docker-id\" &&\n"
        '  rm -f -- "$PODLAB_DIR/kubeconfig" "$PODLAB_DIR/docker-id" &&\n'
        '  rmdir -- "$PODLAB_DIR" && unset PODLAB_DIR ||\n'
        "  { printf '%s\\n' \"$PODLAB_DOCKER_ID\" > \"$PODLAB_DIR/docker-id\"; false; }\n"
        "```\n"
    ))
    fenced = _page(body=lab + (
        "```bash\n"
        'recorded=$(<"$PODLAB_DIR/docker-id")\n'
        'rm -f -- "$PODLAB_DIR/docker-id" && rmdir -- "$PODLAB_DIR" || return\n'
        'rm -f -- "$PODLAB_DIR/docker-id" && rmdir -- "$PODLAB_DIR" && '
        "printf '%s\\n' \"$recorded\" > \"$PODLAB_DIR/docker-id\"\n"
        'rm -f -- "$PODLAB_DIR/docker-id" && rmdir -- "$PODLAB_DIR" || '
        "{ printf '%s\\n' \"$other\" > \"$PODLAB_DIR/docker-id\"; return 1; }\n"
        "```\n"
        "```bash\n"
        "printf '%s\\n' \"$PODLAB_DOCKER_ID\" > \"$PODLAB_DIR/docker-id\" &&\n"
        '  rm -f -- "$PODLAB_DIR/kubeconfig" "$PODLAB_DIR/docker-id" &&\n'
        '  rmdir -- "$PODLAB_DIR" && unset PODLAB_DIR\n'
        "```\n"
        "```bash\n"
        'recorded=$(<"$PODLAB_DIR/docker-id")\n'
        'rm -f -- "$PODLAB_DIR/docker-id" || '
        "{ printf '%s\\n' \"$recorded\" > \"$PODLAB_DIR/docker-id\"; return 1; }\n"
        'rmdir -- "$PODLAB_DIR" || return\n'
        'recorded=\n'
        'rm -f -- "$PODLAB_DIR/docker-id" && rmdir -- "$PODLAB_DIR" || '
        "{ printf '%s\\n' \"$recorded\" > \"$PODLAB_DIR/docker-id\"; return 1; }\n"
        'rm -f -- "$PODLAB_DIR/kubeconfig" \\\n'
        '  "$PODLAB_DIR/docker-id" && rmdir -- "$PODLAB_DIR"\n'
        'rm -rf -- "$PODLAB_DIR"\n'
        'unlink "$PODLAB_DIR"/docker-id && rmdir -- "$PODLAB_DIR"\n'
        'rm -rf -- "$PODLAB_DIR/"\n'
        "```\n"
    ))
    prose = "the guidance removes the daemon id without writing it back when a later step fails"
    in_fence = "a fenced block removes the daemon id without writing it back when a later step fails"
    problems = csh.find_unmatched_lab_refusal_or_live_daemon_recovery(
        {page: unguarded, outside: unguarded, f"uk/{page}": unguarded}
    )
    assert problems == [
        f"src/content/docs/{page}:10: {prose}",
        f"src/content/docs/{page}:10: {prose}",
        f"src/content/docs/{outside}:10: {prose}",
        f"src/content/docs/{outside}:10: {prose}",
    ]
    assert csh.find_unmatched_lab_refusal_or_live_daemon_recovery({page: guarded}) == []
    assert csh.find_unmatched_lab_refusal_or_live_daemon_recovery({page: fenced}) == [
        f"src/content/docs/{page}:12: {in_fence}",
        f"src/content/docs/{page}:13: {in_fence}",
        f"src/content/docs/{page}:14: {in_fence}",
        f"src/content/docs/{page}:18: {in_fence}",
        f"src/content/docs/{page}:23: {in_fence}",
        f"src/content/docs/{page}:26: {in_fence}",
        f"src/content/docs/{page}:27: {in_fence}",
        f"src/content/docs/{page}:29: {in_fence}",
        f"src/content/docs/{page}:30: {in_fence}",
        f"src/content/docs/{page}:31: {in_fence}",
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


@pytest.mark.parametrize(
    ("markdown", "expected"),
    [
        pytest.param(
            "<details>\n<summary>Why does `kubectl describe pvc <name>` help?</summary>\n\nAnswer.\n\n</details>\n",
            [(2, "a")],
            id="code-span-in-summary",
        ),
        pytest.param(
            "<details>\n<summary>**Scenario:** a node is NotReady.</summary>\n\nAnswer.\n\n</details>\n",
            [(2, "b")],
            id="emphasis-in-summary",
        ),
        pytest.param(
            "1. Question?\n   <details>\n   <summary>Answer</summary>\n   Run `kubectl get pods`.\n   </details>\n",
            [(4, "c")],
            id="answer-body-without-blank-line",
        ),
        pytest.param(
            "```markdown\n<details>\n<summary>Why does `kubectl get` help?</summary>\nRun `kubectl get pods`.\n</details>\n```\n",
            [],
            id="fenced-example-passes",
        ),
        pytest.param(
            "<details>\n<summary>Why does <code>kubectl describe pvc &lt;name&gt;</code> help? <strong>Scenario</strong></summary>\n\n"
            "Run `kubectl get pods`.\n\n</details>\n",
            [],
            id="fixed-form-passes",
        ),
        pytest.param(
            "<details>\n<summary>\nWhy does `kubectl get` help?\n</summary>\n\nAnswer.\n\n</details>\n",
            [(2, "multi-line-summary")],
            id="multi-line-summary-is-refused",
        ),
        pytest.param(
            "<details>\n<summary>Which listing?</summary>\n<pre>\nkubectl get pods **-o wide**\n</pre>\n</details>\n",
            [(3, "multi-line-code")],
            id="multi-line-pre-is-refused",
        ),
        pytest.param(
            "<details>\n<summary>Which command?</summary>\n<!-- note\n-->Run `kubectl get pods`.\n</details>\n",
            [(3, "multi-line-comment")],
            id="multi-line-comment-is-refused",
        ),
    ],
)
def test_quiz_html_markdown_is_refused_until_fixed(markdown, expected):
    """Raw-HTML Markdown regressions slipping past site health: code spans, emphasis, unseparated answers,
    and multi-line summaries, comments or <pre>/<code> elements read across lines (refused, never paired)."""
    assert csh.find_quiz_html_markdown(_page(body=markdown)) == [(line + 4, kind) for line, kind in expected]


def test_redirect_chain_and_loop_are_reported():
    """Defect class: redirect chain (>1 hop) or loop in astro.config.mjs."""
    docs = {"final.md": _page()}
    model = _model(
        docs,
        ("/a/", "/b/"),
        ("/b/", "/final/"),
        ("/loop1/", "/loop2/"),
        ("/loop2/", "/loop1/"),
    )
    problems, _ = csh.find_broken_links(model, docs)
    assert problems == [
        "astro.config.mjs:5 (example.org) -> redirect chains through another redirect",
        "astro.config.mjs:7 (example.org) -> redirect chains through another redirect",
        "astro.config.mjs:8 (example.org) -> redirect chains through another redirect",
    ]


def test_broken_sidebar_link_is_reported():
    """Defect class: astro.config.mjs sidebar link points to a missing page (EN or localized /uk/)."""
    docs = {
        "guide/index.md": _page(),
        "uk/guide/index.md": _page(),
        "ok/index.md": _page(),
    }
    config_text = _config().replace(
        "      locales: {",
        "      sidebar: [\n"
        "        { label: 'OK', link: '/ok/' },\n"
        "        { label: 'Missing', link: '/missing/' },\n"
        "        { label: 'External', link: 'https://example.org/missing/' },\n"
        "      ],\n"
        "      locales: {",
    )
    config = csh.parse_site_config(config_text)
    model = csh.build_route_model(docs, [], [], config)
    problems, checked = csh.find_broken_links(model, docs)
    assert checked == 3
    assert problems == [
        "astro.config.mjs:12 (example.org) -> sidebar link points to a missing page (root, uk)",
        "astro.config.mjs:13 (example.org) -> sidebar link points to a missing page (root)",
    ]


@pytest.mark.parametrize(
    ("link", "expected_host"),
    [
        ("/uk/guide/", "example.org"),
        ("uk/guide/", "example.org"),
        ("//other.example/guide/", "other.example"),
    ],
)
def test_sidebar_link_is_checked_with_the_prefix_starlight_adds(link, expected_host):
    """Defect class: a sidebar link that works in English but 404s once Starlight prepends /uk to it."""
    docs = {"uk/guide/index.md": _page()}
    config_text = _config().replace(
        "      locales: {", "      sidebar: [{ label: 'G', link: 'LINK' }],\n      locales: {"
    )
    model = csh.build_route_model(docs, [], [], csh.parse_site_config(config_text.replace("LINK", link)))
    problems, _ = csh.find_broken_links(model, docs)
    assert problems == [
        f"astro.config.mjs:10 ({expected_host}) -> sidebar link points to a missing page (uk)"
    ]


def _built_link_problems(dist: Path, pages: dict[str, str]) -> list[str]:
    for name, markup in pages.items():
        path = dist / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(markup)
    problems, _, _ = csh.find_broken_built_links(dist, "https://example.org")
    return problems


def test_built_page_link_to_a_missing_page_is_reported(tmp_path):
    """Defect class: a link or redirect in built HTML that 404s, which the Markdown checks cannot see."""
    assert _built_link_problems(
        tmp_path,
        {
            "index.html": '<a href="/guide">ok</a><a href="/app.js">ok</a><a href="#top">ok</a>'
            '<a href="https://other.example/gone/">ok</a><a href="mailto:a@example.org">ok</a>'
            '<a href="https://example.org/gone-absolute/">bad</a>',
            "app.js": "",
            "guide/index.html": '<a href="../">ok</a>\n<a href="../gone-relative/?q=1#top">bad</a>',
            "old/index.html": '<meta http-equiv="refresh" content="0;url=/gone-redirect/">',
            "older/index.html": '<meta http-equiv="refresh" content="0; /gone-short-form/">',
            "multiline/index.html": '<meta http-equiv="refresh" content="0; /gone-multiline/\n?q=1">',
            "quoted/index.html": """<meta http-equiv="refresh" content="0; '/guide/' trailing">""",
            "reload/index.html": '<meta http-equiv="refresh" content="30">',
            "search-index.html": '<a href="?q=filter">ok</a>',
        },
    ) == [
        "guide/index.html:2 (example.org) -> missing page",
        "index.html:1 (example.org) -> missing page",
        "multiline/index.html:1 (example.org) -> missing page",
        "old/index.html:1 (example.org) -> missing page",
        "older/index.html:1 (example.org) -> missing page",
    ]


@pytest.mark.parametrize(
    ("href", "broken"),
    [(".", True), ("./x", True), ("../" * 40, True), ("?q=1", True), ("#top", False), ("/x/", False)],
)
def test_relative_link_on_404_page_is_reported_wherever_github_pages_serves_it(tmp_path, href, broken):
    """Defect class: a relative link on 404.html that the check resolves to a real page, although
    GitHub Pages serves 404.html at every missing URL, where the same link reaches another missing one."""
    pages = {"index.html": "", "404.html": f'<a href="{href}">l</a>'}
    # Directory names a fixed probe URL could use, published so that a collision would hide the link.
    pages |= {f"{name}/index.html": "" for name in ("x", "xx", "x" * 18, "no-such-section", "no-such-page")}
    problems = _built_link_problems(tmp_path, pages)
    assert problems == (["404.html:1 (example.org) -> missing page"] if broken else [])


@pytest.mark.parametrize(
    "base",
    [
        "data:text/html,x",
        "javascript:void(0)",
        "https://example.org:bad/",
        "https://other%20example/",
        "https://example%E3%80%82org/",
        "HTTPS://EXAMPLE.ORG:443/",
    ],
)
def test_built_page_base_href_does_not_hide_a_broken_link(tmp_path, base):
    """Defect class: a <base href> that browsers ignore, or read as this site, hides a broken link (#4774 F1, F7)."""
    markup = f'<base href="{base}"><a href="/gone/">bad</a>'
    assert _built_link_problems(tmp_path, {"index.html": markup}) == ["index.html:1 (example.org) -> missing page"]


def test_built_page_base_href_on_another_site_is_followed(tmp_path):
    """Defect class: a link that a valid off-site <base href> sends elsewhere is reported as broken here."""
    markup = '<base href="https://other.example/docs/"><a href="/gone/">ok</a>'
    assert _built_link_problems(tmp_path, {"index.html": markup}) == []


@pytest.mark.parametrize(
    ("body", "expected_href"),
    [
        pytest.param(
            "[guide]: https://example.org/missing-ref/\n",
            "https://example.org/missing-ref/",
            id="reference-definition",
        ),
        pytest.param(
            "See <https://example.org/missing-angle/> for details.\n",
            "https://example.org/missing-angle/",
            id="angle-autolink",
        ),
        pytest.param(
            "See https://example.org/missing-bare/ for details.\n",
            "https://example.org/missing-bare/",
            id="bare-url",
        ),
        pytest.param(
            """<a href="https://example.org/missing'single/">a</a>\n""",
            "https://example.org/missing'single/",
            id="href-containing-other-quote",
        ),
        pytest.param(
            "[wiki](https://example.org/wiki/Kubernetes_(software))\n",
            "https://example.org/wiki/Kubernetes_(software)",
            id="balanced-parentheses-destination",
        ),
    ],
)
def test_extract_links_reads_all_five_link_forms_for_dead_link_and_userinfo_checks(body, expected_href):
    """Defect class (#3967): extract_links misses reference definitions, angle autolinks,
    bare URLs, href attributes containing the other quote kind, and destinations with
    balanced parentheses, letting dead links and userinfo credentials slip past checks 3 and 15."""
    page = _page(body=body)
    assert csh.extract_links(page) == [(5, expected_href)]
    docs = {"page.md": page}
    problems, checked = csh.find_broken_links(_model(docs), docs)
    assert checked == 1
    assert len(problems) == 1
    assert problems[0].startswith("src/content/docs/page.md:5 ")

    userinfo_body = body.replace("https://example.org/", "https://alice:pw@example.org/")
    assert csh.find_userinfo_links({"page.md": _page(body=userinfo_body)}) == ["src/content/docs/page.md:5"]


def test_extract_links_edge_cases_and_code_block_exclusions():
    """Defect class (#3967): link forms inside code blocks, inline code, HTML comments,
    or GFM footnotes are falsely read as clickable links, or valid variants (next-line
    reference definitions, single-quoted href with double quote, nested parens, trailing
    sentence punctuation on bare URLs) are misparsed or double-counted."""
    code_only = _page(body=(
        "```markdown\n"
        "[ref]: https://alice:pw@example.org/ref\n"
        "<https://alice:pw@example.org/angle>\n"
        "https://alice:pw@example.org/bare\n"
        """<a href="https://alice:pw@example.org/a'b">x</a>\n"""
        "[p](https://alice:pw@example.org/wiki/K8s_(v1))\n"
        "```\n"
        "~~~text\n"
        "[ref2]: /missing/\n"
        "<https://example.org/tilde-angle/>\n"
        "https://example.org/tilde-bare/\n"
        """<a href='https://example.org/a"b'>x</a>\n"""
        "[p2](/docs/a_(b)/)\n"
        "~~~\n"
        "`[inline-ref]: /missing/` `<https://example.org/in/>` "
        "`https://example.org/bare/` `<a href=\"/a'b\">x</a>` `[p](/a_(b)/)`\n"
        "<!-- https://alice:pw@example.org/comment -->\n"
        "<code>https://alice:pw@example.org/code-tag</code>\n"
        "<pre>https://alice:pw@example.org/pre-tag</pre>\n"
        '<img src="https://alice:pw@example.org/x.png">\n'
        '<Card url="https://alice:pw@example.org/card/" />\n'
        "para\n\n"
        "    curl https://alice:pw@example.org/api?token=abc\n\n"
        "[^1]: Multiple secondary sources discuss this history.\n"
        r"\<mailto:escaped@example.org>" + "\n"
        """<a href="/mismatched'>bad</a>\n"""
    ))
    assert csh.extract_links(code_only) == []
    assert csh.find_userinfo_links({"code.md": code_only}) == []

    variants = _page(body=(
        "[nextline]:\n"
        "  </docs/next_(1)/> \"Title\"\n"
        """<a href='https://example.org/say"hi"'>q</a>\n"""
        "(see https://example.org/wiki/Foo_(bar)).\n"
        "[deep](/docs/a_(b_(c))/)\n"
        "![img](https://example.org/image_(1).png)\n"
        "[![linked-img](pic.png)](/docs/linked_(2)/)\n"
        "[^2]: Footnote with https://example.org/footnote-bare.\n"
        "| col | https://example.org/in-table|\n"
        "- [listref]: /listref/\n"
        "1. First item\n\n"
        "    See https://example.org/list-continuation\n"
        "[^3]: Footnote note\n\n"
        "    See [fn-cont](/footnote-continuation/)\n"
        "Pass <namespace name (don't omit)> and https://example.org/after-placeholder\n"
        "text <!-- [midline-comment](/midline/)\n"
        r"\<!-- [escaped-comment](/escaped/)" + "\n\n"
        "[after-escaped](/after-escaped/)\n"
        "https://example.org/?a=1&amp; and https://example.org/?a=1&;\n"
    ))
    assert csh.extract_links(variants) == [
        (6, "/docs/next_(1)/"),
        (7, 'https://example.org/say"hi"'),
        (8, "https://example.org/wiki/Foo_(bar)"),
        (9, "/docs/a_(b_(c))/"),
        (11, "/docs/linked_(2)/"),
        (12, "https://example.org/footnote-bare"),
        (13, "https://example.org/in-table"),
        (14, "/listref/"),
        (17, "https://example.org/list-continuation"),
        (20, "/footnote-continuation/"),
        (21, "https://example.org/after-placeholder"),
        (22, "/midline/"),
        (23, "/escaped/"),
        (25, "/after-escaped/"),
        (26, "https://example.org/?a=1&"),
        (26, "https://example.org/?a=1&amp;"),
    ]

    # MDX files disable CommonMark indented code blocks: 4-space indented JSX/Markdown after a blank line stays live.
    mdx_docs = {
        "page.mdx": _page(body=(
            "<CardGrid>\n<Card>\n\n"
            '    <LinkCard href="/gone-mdx/" />\n\n'
            "    [mdx-link](/gone-mdx2/)\n"
            "</Card>\n</CardGrid>\n"
        )),
    }
    mdx_problems, mdx_checked = csh.find_broken_links(_model(mdx_docs), mdx_docs)
    assert mdx_checked == 2
    assert len(mdx_problems) == 2


@pytest.mark.parametrize(
    ("body", "expected"),
    [
        pytest.param("[a](" * 20000, [], id="unbalanced-inline-openers"),
        pytest.param("[a](x" * 20000, [], id="unbalanced-inline-with-text"),
        pytest.param("[a](x (" * 20000, [], id="unclosed-paren-titles"),
        pytest.param("[a](x (" * 20000 + ")", [], id="unclosed-paren-titles-with-tail-close"),
        pytest.param("<code>" * 20000, [], id="unclosed-code-tags"),
        pytest.param("<pre>" * 20000, [], id="unclosed-pre-tags"),
        pytest.param("<code " * 20000, [], id="unterminated-code-open-tags"),
        pytest.param("<a " * 20000, [], id="unterminated-html-tags"),
        pytest.param("text <!-- " * 20000, [], id="unclosed-midline-comments"),
        pytest.param("[a[b]" * 20000 + "[x](y)", [(5, "y")], id="nested-bracket-run"),
        pytest.param(
            "https://a.example/" + "&" * 20000 + ";" * 20000,
            [(5, "https://a.example/" + "&" * 20000)],
            id="bare-url-trailing-semicolons-after-ampersands",
        ),
        pytest.param(
            "https://a.example/" + "a" * 20000 + ";" * 20000,
            [(5, "https://a.example/" + "a" * 20000)],
            id="bare-url-trailing-semicolons-after-word",
        ),
        pytest.param(
            "https://a.example/" + ")" * 40000,
            [(5, "https://a.example/")],
            id="bare-url-trailing-parens",
        ),
        pytest.param(
            "https://a.example/" + "]" * 40000,
            [(5, "https://a.example/")],
            id="bare-url-trailing-brackets",
        ),
    ],
)
def test_extract_links_stays_linear_on_unbalanced_destinations_and_unclosed_html_tags(body, expected):
    """Defect class (#3967 F1): quadratic extraction on untrusted docs input with repeated
    unbalanced inline-link destinations, unclosed title delimiters, unclosed <code>/<pre>/HTML/comment
    tags, or bare URLs with long trailing punctuation runs."""
    doc = _page(body=body)
    start = time.perf_counter()
    result = csh.extract_links(doc)
    elapsed = time.perf_counter() - start
    assert result == expected
    assert elapsed < 2.0, f"extract_links took {elapsed:.2f}s (expected linear-time < 2.0s)"


def test_no_check_prints_userinfo_query_or_fragment_from_an_address(tmp_path, monkeypatch, capsys):
    """Defect class (#3967): public site-health logs print raw URLs, exposing credentials
    in userinfo, tokens in query strings, or tokens in fragments across checks that report
    addresses (checks 3, 4, 15, 20 and site config validation)."""
    user = "inv-user-991"
    secret = "inv-pass-992"
    qtok = "inv-qtok-993"
    ftok = "inv-ftok-994"
    path_seg = "inv-secret-path-995"
    secret_url = f"https://{user}:{secret}@example.org/{path_seg}.md?token={qtok}#{ftok}"
    rel_404_url = f"{path_seg}/page?token={qtok}#{ftok}"
    rel_md_url = f"{path_seg}.md?token={qtok}#{ftok}"
    bad_site_url = f"ftp://{user}:{secret}@example.org/{path_seg}?token={qtok}#{ftok}"
    forbidden = (user, secret, qtok, ftok, path_seg)

    docs_dir = tmp_path / "src" / "content" / "docs"
    docs_dir.mkdir(parents=True)
    docs = {
        "page.md": _page(body=f"[broken]({secret_url})\n[md]({rel_md_url})\n"),
        "404.mdx": _page(body=f"[rel404]({rel_404_url})\n"),
        "uk/404.mdx": _page(),
    }
    for rel, text in docs.items():
        target = docs_dir / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text)

    config_text = _config(
        (f"/{path_seg}/old/?token={qtok}#{ftok}", f"/{path_seg}/missing/?token={qtok}#{ftok}"),
    ).replace(
        "      locales: {",
        f"      sidebar: [{{ label: 'Bad', link: '{secret_url}' }}],\n      locales: {{",
    )
    config_file = tmp_path / "astro.config.mjs"
    config_file.write_text(config_text)
    config = csh.parse_site_config(config_text)
    model = csh.build_route_model(docs, [], [], config)

    # Check 3: broken doc link, 404 relative link, redirect, and sidebar link (return value + stdout)
    monkeypatch.setattr(csh, "_results", csh._Results())
    csh.check_internal_links(model, docs)
    c3_errors = list(csh._results.errors)
    c3_out = capsys.readouterr().out
    assert len(c3_errors) == 5
    assert any("src/content/docs/page.md:5 (example.org)" in e for e in c3_errors)
    assert any("src/content/docs/404.mdx:5 (example.org)" in e for e in c3_errors)
    assert any("astro.config.mjs:5 (example.org) -> redirect points to a missing page" in e for e in c3_errors)
    assert any("astro.config.mjs:" in e and "sidebar link" in e and "(example.org)" in e for e in c3_errors)

    # Check 4: internal .md link (same-origin URL with userinfo/query/fragment + relative .md)
    monkeypatch.setattr(csh, "DOCS_DIR", docs_dir)
    monkeypatch.setattr(csh, "_results", csh._Results())
    csh.check_no_md_links(docs, config.origin)
    c4_errors = list(csh._results.errors)
    c4_out = capsys.readouterr().out
    assert len(c4_errors) == 2
    assert any("src/content/docs/page.md:5 (example.org)" in e for e in c4_errors)
    assert any("src/content/docs/page.md:6 (example.org)" in e for e in c4_errors)

    # Check 15: userinfo link (file:line only)
    monkeypatch.setattr(csh, "_results", csh._Results())
    csh.check_link_userinfo(docs)
    c15_errors = list(csh._results.errors)
    c15_out = capsys.readouterr().out
    assert c15_errors == ["Link with userinfo: src/content/docs/page.md:5"]

    # Check 20: built HTML link
    dist_dir = tmp_path / "dist"
    dist_dir.mkdir()
    (dist_dir / "index.html").write_text(f'<a href="{secret_url}">bad</a>')
    monkeypatch.setattr(csh, "CONFIG_FILE", config_file)
    monkeypatch.setattr(csh, "_results", csh._Results())
    csh.check_built_links(dist_dir)
    c20_errors = list(csh._results.errors)
    c20_out = capsys.readouterr().out
    assert c20_errors == ["Broken link in built HTML: index.html:1 (example.org) -> missing page"]

    # Config errors: non-http(s) site: URL and unreadable redirect containing a full secret URL
    with pytest.raises(csh.RouteModelError) as exc_info:
        csh.parse_site_config(_config().replace("https://example.org", bad_site_url))
    cfg_site_err = str(exc_info.value)
    assert "astro.config.mjs:2 (example.org)" in cfg_site_err

    with pytest.raises(csh.RouteModelError) as exc_info:
        csh.parse_site_config(_config().replace(
            "  redirects: {\n",
            f"  redirects: {{\n    '{secret_url}': '/dest/',\n",
        ))
    cfg_redir_err = str(exc_info.value)
    assert "astro.config.mjs:5" in cfg_redir_err

    # Encoded and entity-escaped userinfo must never leak through safe_href_host either.
    encoded_hosts = [
        csh.safe_href_host(f"https://{user}&#64;example.org/{path_seg}?token={qtok}#{ftok}", config.origin),
        csh.safe_href_host(f"https://{user}%40example.org/{path_seg}?token={qtok}#{ftok}", config.origin),
    ]
    assert encoded_hosts == ["example.org", "example.org"]

    all_output = "\n".join([
        *c3_errors, c3_out,
        *c4_errors, c4_out,
        *c15_errors, c15_out,
        *c20_errors, c20_out,
        cfg_site_err, cfg_redir_err,
        *encoded_hosts,
    ])
    for leaked in forbidden:
        assert leaked not in all_output, f"secret fragment {leaked!r} leaked into output: {all_output}"
