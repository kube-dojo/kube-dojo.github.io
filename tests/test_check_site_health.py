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
        "astro.config.mjs redirect /a/ -> /b/ chains through another redirect",
        "astro.config.mjs redirect /loop1/ -> /loop2/ chains through another redirect",
        "astro.config.mjs redirect /loop2/ -> /loop1/ chains through another redirect",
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
        "astro.config.mjs sidebar link /missing/ -> /missing/ points to a missing page",
        "astro.config.mjs sidebar link /missing/ -> /uk/missing/ (on /uk/) points to a missing page",
        "astro.config.mjs sidebar link https://example.org/missing/ -> /missing/ points to a missing page",
    ]


def test_built_html_internal_link_to_nonexistent_page_is_reported(tmp_path):
    """Defect class: internal link in built HTML (dist/) points to a non-existent page (#4770).

    Covers relative and root-absolute <a> links, same-origin absolute URLs, meta-refresh
    redirect targets and chains, relative links on /404.html, and valid/external links.
    """
    (tmp_path / "index.html").write_text(
        '<a href="/guide/">ok</a>'
        '<a href="/guide">ok-no-slash</a>'
        '<a href="https://example.org/missing-abs/">abs</a>'
        '<a href="https://other.example/anything/">ext</a>'
        '<a href="#section">frag</a>'
        '<a href="mailto:team@example.org">mail</a>'
        '<a href="/assets/app.js">asset</a>'
    )
    (tmp_path / "guide").mkdir()
    (tmp_path / "guide" / "index.html").write_text(
        '<a href="../nope/">rel</a>'
        '<a href="/guide/?q=1#top">self</a>'
        '<script>const x = "<a href=\\"/ignored/\\">js</a>";</script>'
    )
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "app.js").write_text("console.log('ok');")
    (tmp_path / "old-ok").mkdir()
    (tmp_path / "old-ok" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=/guide/">'
    )
    (tmp_path / "old-chain").mkdir()
    (tmp_path / "old-chain" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=/old-ok/">'
    )
    (tmp_path / "old-broken").mkdir()
    (tmp_path / "old-broken" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=/gone/">'
    )
    (tmp_path / "404.html").write_text(
        '<a href="/guide/">ok</a><a href="guide/">rel404</a>'
    )

    problems, checked, pages = csh.find_broken_dist_links(tmp_path, "https://example.org")
    assert pages == 6
    assert checked == 11
    assert problems == [
        "dist/404.html:1 guide/ -> relative link on the 404 page, which GitHub Pages serves at every missing URL; use a root-absolute path",
        "dist/guide/index.html:1 ../nope/ -> /nope/ (on /guide/)",
        "dist/index.html:1 https://example.org/missing-abs/ -> /missing-abs/ (on /)",
        "dist/old-broken/index.html:1 redirect /old-broken/ -> /gone/ points to a missing page",
        "dist/old-chain/index.html:1 redirect /old-chain/ -> /old-ok/ chains through another redirect",
    ]


def test_built_html_base_href_explicit_index_chain_and_empty_dir(tmp_path, monkeypatch):
    """Defect classes (#4770 R1 F1-F3): <base href> ignored for fragments or external origins,
    meta-refresh chain through explicit index.html missed, and empty dist dir passing silently.
    """
    base_dir = tmp_path / "site"
    base_dir.mkdir()
    (base_dir / "missing-base.html").write_text(
        '<base href="/missing/"><a href="#section">frag</a>'
    )
    (base_dir / "ext-base.html").write_text(
        '<base href="https://other.example/docs/"><a href="/external-page/">ext</a>'
    )
    (base_dir / "old-a").mkdir()
    (base_dir / "old-a" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=/old-b/index.html">'
    )
    (base_dir / "old-b").mkdir()
    (base_dir / "old-b" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=/">'
    )
    (base_dir / "index.html").write_text('<a href="/">home</a>')

    problems, checked, pages = csh.find_broken_dist_links(base_dir, "https://example.org")
    assert pages == 5
    assert checked == 4
    assert problems == [
        "dist/missing-base.html:1 #section -> /missing/ (on /missing-base.html)",
        "dist/old-a/index.html:1 redirect /old-a/ -> /old-b/index.html chains through another redirect",
    ]

    empty_dir = tmp_path / "empty"
    empty_dir.mkdir()
    monkeypatch.setattr(csh, "_results", csh._Results())
    csh.check_dist_links(empty_dir, "https://example.org")
    assert csh._results.errors == [f"Built-HTML link check found no HTML pages in {empty_dir}"]


def test_built_html_normalized_origin_and_offsite_redirect_hop(tmp_path):
    """Defect classes (#4770 R2 F1, F4): default port / uppercase host in <base href> bypassing
    same-origin check, and a meta-refresh hop through a page redirecting offsite going unreported.
    """
    (tmp_path / "port-base.html").write_text(
        '<base href="HTTPS://EXAMPLE.ORG:443/"><a href="/missing-after-port/">bad</a>'
    )
    (tmp_path / "other-port.html").write_text(
        '<base href="https://example.org:8443/"><a href="/different-origin/">ok</a>'
    )
    (tmp_path / "hop-a").mkdir()
    (tmp_path / "hop-a" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=/hop-b/index.html">'
    )
    (tmp_path / "hop-b").mkdir()
    (tmp_path / "hop-b" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=https://other.example/">'
    )

    problems, checked, pages = csh.find_broken_dist_links(tmp_path, "https://example.org")
    assert pages == 4
    assert checked == 2
    assert problems == [
        "dist/port-base.html:1 /missing-after-port/ -> /missing-after-port/ (on /port-base.html)",
        "dist/hop-a/index.html:1 redirect /hop-a/ -> /hop-b/index.html chains through another redirect",
    ]


def test_built_html_invalid_base_falls_back_and_invalid_offsite_host_is_not_a_hop(tmp_path):
    """Defect classes (#4770 R3 F1, F5): invalid <base href> suppressing link checks or crashing,
    and an unparseable offsite meta-refresh hostname (space) falsely counting as a redirect hop.
    """
    (tmp_path / "bad-port-base.html").write_text(
        '<base href="https://example.org:abc/"><a href="/missing-after-bad-base/">bad</a>'
    )
    (tmp_path / "bad-ipv6-base.html").write_text(
        '<base href="https://[bad"><a href="/missing-after-ipv6-base/">bad</a>'
    )
    (tmp_path / "ok-hop").mkdir()
    (tmp_path / "ok-hop" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=/bad-offsite/">'
    )
    (tmp_path / "bad-offsite").mkdir()
    (tmp_path / "bad-offsite" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=https://other example/">'
    )

    problems, checked, pages = csh.find_broken_dist_links(tmp_path, "https://example.org")
    assert pages == 4
    assert checked == 3
    assert problems == [
        "dist/bad-ipv6-base.html:1 /missing-after-ipv6-base/ -> /missing-after-ipv6-base/ (on /bad-ipv6-base.html)",
        "dist/bad-port-base.html:1 /missing-after-bad-base/ -> /missing-after-bad-base/ (on /bad-port-base.html)",
    ]


def test_built_html_encoded_hostname_and_non_http_base(tmp_path):
    """Defect classes (#4770 R4 F1, F6): percent-encoded forbidden domain chars (%20) or valid
    encoded same-origin hostnames (%2e) misclassified before UTF-8 host decoding, and valid
    non-HTTP document bases (ftp://) discarded as invalid.
    """
    (tmp_path / "encoded-space-base.html").write_text(
        '<base href="https://other%20example/"><a href="/absent/">bad</a>'
    )
    (tmp_path / "encoded-dot-base.html").write_text(
        '<base href="https://example%2eorg/"><a href="/absent-dot/">bad</a>'
    )
    (tmp_path / "encoded-pct-base.html").write_text(
        '<base href="https://example%25org/"><a href="/absent-pct/">bad</a>'
    )
    (tmp_path / "ftp-base.html").write_text(
        '<base href="ftp://other.example/docs/"><a href="/external/">ok</a>'
    )
    (tmp_path / "ok-enc-hop").mkdir()
    (tmp_path / "ok-enc-hop" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=/bad-enc-offsite/">'
    )
    (tmp_path / "bad-enc-offsite").mkdir()
    (tmp_path / "bad-enc-offsite" / "index.html").write_text(
        '<meta http-equiv="refresh" content="0;url=https://other%20example/">'
    )

    problems, checked, pages = csh.find_broken_dist_links(tmp_path, "https://example.org")
    assert pages == 6
    assert checked == 4
    assert problems == [
        "dist/encoded-dot-base.html:1 /absent-dot/ -> /absent-dot/ (on /encoded-dot-base.html)",
        "dist/encoded-pct-base.html:1 /absent-pct/ -> /absent-pct/ (on /encoded-pct-base.html)",
        "dist/encoded-space-base.html:1 /absent/ -> /absent/ (on /encoded-space-base.html)",
    ]
