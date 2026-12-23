"""Coverage must not break the local API or reuse changed evidence."""
import json
import os
import re
import subprocess
from datetime import UTC, datetime, timedelta

from tests.test_content_coverage import setup_pages
from tests.test_local_api import local_api


def test_home_counts_only_lesson_evidence_and_lists_gaps_in_course_order(tmp_path, monkeypatch):
    """Index or parked evidence, a stale lab result, and an unregistered pack must never inflate totals."""
    from quality.content_inventory import _digest

    docs, evidence, receipt = setup_pages(tmp_path)
    (docs / '404.mdx').write_text('---\ntitle: Error\n---\n')
    early = docs / 'linux/module-2-lesson.md'
    early.write_text('---\ntitle: Second & <script>\nsidebar:\n  order: 2\n---\n')
    late = docs / 'linux/module-10-lesson.md'
    late.write_text('---\ntitle: Tenth lesson\nsidebar:\n  order: 10\n---\n')
    current = {**receipt, 'path': 'linux/module-10-lesson.md', 'page_digest': _digest(late.read_bytes())}
    stale = {**current, 'path': 'linux/module-2-lesson.md'}
    evidence.write_text(json.dumps({'pages': [receipt, current, stale]}))
    daily = tmp_path / 'src/data/daily'
    daily.mkdir(parents=True)
    (daily / 'registry.ts').write_text("export { TENTH_PACK } from './tenth';\n")
    (daily / 'tenth.ts').write_text("const MODULE_PATH = '/linux/module-10-lesson/';\n"
                                   'export const TENTH_PACK: DailyPack = {\n  parentModulePath: MODULE_PATH,\n};\n')
    (daily / 'unregistered.ts').write_text("const MODULE_PATH = '/linux/module-2-lesson/';\n")
    now = datetime.now(UTC)
    changes = [
        {'date': now.isoformat(), 'paths': [str(early.relative_to(tmp_path)), 'src/content/docs/linux/index.md']},
        {'date': (now - timedelta(days=8)).isoformat(), 'paths': [str(late.relative_to(tmp_path))]},
    ]
    monkeypatch.setattr(local_api, '_landed_changes', lambda *args, **kwargs: changes)

    status, page, _ = local_api.route_request(tmp_path, '/')
    assert status == 200
    linux = page.split('coverage-track-name">Linux', 1)[1].split('</details>', 1)[0]
    assert re.findall(r'<strong>(\d+)</strong><span>([^<]+)', linux) == [
        ('2', 'Lessons'), ('1', 'Checked'), ('1', 'Lab runs'), ('1', 'Practice'), ('0', 'Accepted'),
    ]
    assert linux.index('Second &amp; &lt;script&gt;') < linux.index('Tenth lesson')
    assert 'Check the updated lesson' in linux and 'Make the corrections from the review' in linux
    assert '<strong>Linux</strong> · Updated Second &amp; &lt;script&gt;' in page
    assert '<strong>2</strong> · Index pages' in page and '<strong>1</strong> · Ukrainian pages on hold' in page
    assert '<strong>1</strong> · Error pages' in page
    assert 'linux/module-2-lesson.md' not in page and '<script>' not in page

    (daily / 'registry.ts').write_text("export * from './unknown';\n")
    page = local_api.route_request(tmp_path, '/')[1]
    assert page.count('Practice totals are unavailable') == 1
    assert 'aria-label="Unavailable">—</span></strong><span>Practice' in page


def test_hosted_lab_counts_only_when_the_current_proof_and_every_required_block_pass(tmp_path):
    from quality.content_inventory import _digest
    from quality.lesson_progress import _lab_runs
    from quality.source_acceptance import (
        LAB_MAIN,
        LAB_REPOSITORY,
        LAB_WORKFLOW,
        canonical_digest,
    )

    page = 'src/content/docs/linux/module-1.md'
    proof = 'scripts/labs/proofs/linux-1.json'
    spec = {'page': page, 'blocks': [{'run': 'skip'}, {'run': 'required'}, {'run': 'required'}]}
    seed = tmp_path / 'docs/citation-seeds/linux-module-1.json'
    for path in (tmp_path / page, tmp_path / proof, seed):
        path.parent.mkdir(parents=True, exist_ok=True)
    (tmp_path / page).write_text('lesson')
    (tmp_path / proof).write_text(json.dumps(spec))
    index = {
        'schema': 'kubedojo.lab_run.v1', 'repository': LAB_REPOSITORY, 'workflow_path': LAB_WORKFLOW,
        'ref': LAB_MAIN, 'event': 'push', 'checkout': 'a' * 40, 'workflow_revision': 'a' * 40,
        'run_id': 1, 'run_attempt': 1, 'job_id': 1, 'page': page, 'proof': proof,
        'page_sha256': _digest((tmp_path / page).read_bytes()).removeprefix('sha256:'),
        'proof_sha256': _digest((tmp_path / proof).read_bytes()).removeprefix('sha256:'),
        'tools': dict.fromkeys(('bash', 'kind', 'kubectl', 'docker', 'buildx', 'compose', 'git', 'curl', 'image'), '1'),
        'blocks': {'1': 'SKIPPED', '2': 'PASS', '3': 'PASS'},
    }

    def retain_run():
        seed.write_text(json.dumps({'lab_runs': {'1': {'proofs': {proof: index},
            'manifest': f'{canonical_digest(index).removeprefix("sha256:")}  linux-1/index.json'}}}))

    assert _lab_runs(tmp_path) == ({page}, set())
    retain_run()
    assert _lab_runs(tmp_path) == ({page}, {page})
    index['blocks']['3'] = 'NOT RUN'
    retain_run()
    assert _lab_runs(tmp_path) == ({page}, set())
    index['blocks']['3'] = 'PASS'
    retain_run()
    (tmp_path / proof).write_text(json.dumps(spec, indent=2))
    assert _lab_runs(tmp_path) == ({page}, set())


def test_course_order_follows_real_navigation_and_linux_milestone():
    from pathlib import Path

    from quality.lesson_progress import _course_order, _published_order

    published = _published_order(Path(__file__).resolve().parents[1])
    linux = [
        'linux/foundations/networking/module-3.1.md', 'linux/security/hardening/module-4.1.md',
        'linux/operations/module-8.1.md', 'linux/operations/performance/module-5.1.md',
        'linux/operations/troubleshooting/module-6.1.md', 'linux/operations/shell-scripting/module-7.1.md',
    ]
    def key(path, order=1):
        return _course_order(Path(path), path.removesuffix('.md'), order, published)

    linux_order = [key(path) for path in linux]
    assert linux_order == sorted(set(linux_order))
    for sections in (
        ('prerequisites/zero-to-terminal', 'prerequisites/cloud-native-101', 'prerequisites/modern-devops'),
        ('k8s/lfcs', 'k8s/kcna', 'k8s/kcsa', 'k8s/cka', 'k8s/ckad', 'k8s/cks'),
        ('cloud/aws-essentials', 'cloud/eks-deep-dive', 'cloud/advanced-operations'),
        ('platform/foundations', 'platform/disciplines/business-value/finops', 'platform/toolkits/infrastructure-networking/iac-tools'),
        ('on-premises/planning', 'on-premises/ai-ml-infrastructure'),
        ('ai/foundations', 'ai/ai-engineering-foundations', 'ai/ai-building'),
        ('ai-ml-engineering/prerequisites', 'ai-ml-engineering/ai-native-development', 'ai-ml-engineering/advanced-genai'),
    ):
        section_order = [key(f'{section}/module-example.md')[0] for section in sections]
        assert section_order == sorted(set(section_order)), sections
        assert all(rank != float('inf') for rank in section_order), sections

    foundations = ('systems-thinking', 'reliability-engineering', 'observability-theory', 'security-principles',
                   'distributed-systems', 'advanced-networking', 'ebpf', 'engineering-leadership')
    foundation_order = [key(f'platform/foundations/{section}/module-example.md')[1] for section in foundations]
    assert foundation_order == list(range(len(foundations)))

    deep = 'ai-ml-engineering/deep-learning/'
    first = key(deep + 'module-1.1-numpy-pandas-data-tooling.md')
    inserted = key(deep + 'module-1.1.1-nn-math-warmup.md')
    bridge = key(deep + 'module-1.2-pytorch-fundamentals.md')
    assert first[0] < inserted[0] < bridge[0] < float('inf')
    ai = [('module-1.1.md', 1002), ('module-1.1.1.md', 1002.1), ('module-1.2.md', 1003)]
    ai_order = [key(deep + name, order) for name, order in ai]
    assert ai_order == sorted(set(ai_order))


def test_worktree_ledger_override_refresh_and_static_boundary(tmp_path, monkeypatch):
    _, evidence, receipt = setup_pages(tmp_path)
    wt = tmp_path / '.worktrees/quality'; ledger = wt / 'docs/content-upgrade/page-reviews.json'
    ledger.parent.mkdir(parents=True); (wt / 'static').mkdir()
    (wt / 'static/monitor.js').write_text('worktree asset')
    row = {'path': receipt['path'], 'page_digest': receipt['page_digest'], 'state': 'prepared',
           'updated_at': '2026-10-31T09:00:00Z', 'summary': 'Prepared', 'next_action': 'Review', 'evidence_refs': ['issue:1']}
    ledger.write_text(json.dumps({'pages': [receipt], 'work': [row]}))
    monkeypatch.setenv('KUBEDOJO_UPGRADE_LEDGER', str(ledger)); monkeypatch.setenv('KUBEDOJO_UI_ROOT', str(wt))
    first = local_api._content_coverage_report(tmp_path)
    assert next(p for p in first['pages'] if p['path'] == receipt['path'])['work']['state'] == 'prepared'
    row['state'] = 'review_failed'; ledger.write_text(json.dumps({'pages': [receipt], 'work': [row]}))
    second = local_api._content_coverage_report(tmp_path)
    assert next(p for p in second['pages'] if p['path'] == receipt['path'])['work']['state'] == 'review_failed'
    assert second['locales'] == first['locales'] and evidence.exists()
    assert local_api.serve_static_file(tmp_path, 'monitor.js')[1] == b'worktree asset'
    assert local_api.serve_static_file(tmp_path, '../outside')[0] == 404
    monkeypatch.setenv('KUBEDOJO_UI_ROOT', str(tmp_path)); assert local_api.serve_static_file(tmp_path, 'monitor.js')[0] == 404
    monkeypatch.setenv('KUBEDOJO_UPGRADE_LEDGER', str(evidence)); assert local_api._content_coverage_report(tmp_path)['status'] == 'unavailable'


def test_api_cache_invalidates_pages_ledger_and_seeds(tmp_path, monkeypatch):
    from quality import content_coverage
    docs, evidence, receipt = setup_pages(tmp_path)
    calls = []
    original = content_coverage.build_coverage

    def counted(root):
        calls.append(root)
        return original(root)

    monkeypatch.setattr(content_coverage, "build_coverage", counted)
    code, first, _ = local_api.route_request(tmp_path, "/api/content/coverage")
    assert code == 200 and first["locales"]["en"]["review_recorded"] == 1
    local_api._content_coverage_report(tmp_path, compact=True)
    assert len(calls) == 1
    (docs / "linux/index.md").write_text("changed")
    assert local_api._content_coverage_report(tmp_path)["locales"]["en"]["stale"] == 1
    evidence.write_text('{"pages": []}')
    assert local_api._content_coverage_report(tmp_path)["locales"]["en"]["stale"] == 0
    seed = tmp_path / "docs/citation-seeds/new.json"
    seed.parent.mkdir(parents=True)
    seed.write_text('{"claims": []}')
    local_api._content_coverage_report(tmp_path)
    assert len(calls) == 4
    seed.unlink()
    local_api._content_coverage_report(tmp_path)
    assert len(calls) == 5
    evidence.write_text(json.dumps({"pages": [receipt, receipt]}))
    duplicate = local_api._content_coverage_report(tmp_path)
    assert duplicate["locales"]["en"]["invalid"] == 1 and duplicate["coverage_health"] == "unknown"
    duplicate["receipt_errors"] = ["x" * 1000] * 12
    compact = local_api._content_coverage_report(tmp_path, compact=True)
    assert compact["receipt_error_count"] == 12 and len(compact["receipt_errors"]) == 5
    assert all(len(item) == 200 for item in compact["receipt_errors"])


def test_coverage_route_and_readiness_isolate_coverage_failure(tmp_path, monkeypatch):
    from quality import content_coverage
    setup_pages(tmp_path)

    def broken(_root):
        raise TypeError("private source text must not escape")

    monkeypatch.setattr(content_coverage, "build_coverage", broken)
    code, result, _ = local_api.route_request(tmp_path, "/api/content/coverage")
    assert code == 200
    assert result["status"] == "unavailable" and result["coverage_health"] == "unknown"
    assert "TypeError" in result["errors"][0] and "private source" not in json.dumps(result)
    ready = local_api.build_tracks_readiness(tmp_path)
    assert ready["readiness_pct_metric"] == "legacy_frontmatter_flags"
    assert ready["content_coverage"]["endpoint"] == "/api/content/coverage"


def test_merged_content_changes_reach_the_overview_and_explain_stale_records(tmp_path):
    """Defect class (#4815): merged work is invisible because the overview reads only work records."""
    docs, evidence, receipt = setup_pages(tmp_path)
    now = datetime.now(UTC)
    record = {'path': receipt['path'], 'page_digest': receipt['page_digest'], 'state': 'prepared',
              'updated_at': (now - timedelta(days=20)).isoformat(), 'summary': 'Prepared', 'next_action': 'Review',
              'evidence_refs': ['issue:1']}
    malformed = {**record, 'path': 'index.md', 'updated_at': 'yesterday'}
    naive = {**record, 'path': 'prerequisites/module-one.md', 'updated_at': '2026-10-31T09:00:00'}
    evidence.write_text(json.dumps({'pages': [], 'work': [malformed, naive, record]}))

    def commit(title, age_days):
        when = (now - timedelta(days=age_days)).isoformat()
        subprocess.run(['git', '-C', str(tmp_path), 'add', '-A'], check=True)
        subprocess.run(['git', '-C', str(tmp_path), '-c', 'user.name=t', '-c', 'user.email=t@example.invalid',
                        'commit', '-q', '-m', title], check=True,
                       env={**os.environ, 'GIT_AUTHOR_DATE': when, 'GIT_COMMITTER_DATE': when})

    subprocess.run(['git', 'init', '-q', str(tmp_path)], check=True)
    commit('initial (#1)', 30)
    (docs / receipt['path']).write_text('new bytes')
    commit('docs(linux): rewrite (#12) (#34)', 10)
    (docs / 'index.md').write_text('home')
    commit('docs: refresh the home page (#40)', 2)
    (tmp_path / 'README.md').write_text('not content')
    commit('chore: readme (#41)', 1)
    (docs / 'uk/linux/index.md').write_text('direct')
    commit('direct commit', 1)

    report = local_api.route_request(tmp_path, '/api/content/coverage')[1]
    assert [(c['title'], c['pr']) for c in report['recent_changes']] == [
        ('direct commit', None), ('docs: refresh the home page (#40)', 40)]
    direct, home = report['recent_changes']
    assert home['url'].endswith('/pull/40') and home['paths'] == ['src/content/docs/index.md']
    assert direct['url'].endswith(f"/commit/{direct['sha']}")
    assert datetime.fromisoformat(home['date']).date() == (now - timedelta(days=2)).date()
    errors = {e.split(': ')[1].split(' ')[0]: e for e in report['work_errors']}
    assert 'the page was last changed by #34 on' in errors[receipt['path']]
    assert errors['index.md'] == 'invalid or stale work record: index.md'

    evidence.write_text('broken')
    broken = local_api.route_request(tmp_path, '/api/content/coverage')[1]
    assert broken['status'] == 'unavailable' and len(broken['recent_changes']) == 2


def test_unreadable_git_history_is_reported_as_unknown_not_empty(tmp_path):
    """Defect class (#4815): a history that cannot be read looks like a week without merges."""
    setup_pages(tmp_path)
    assert local_api._content_coverage_report(tmp_path)['recent_changes'] is None
