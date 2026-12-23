"""The monitor renders read-only coverage and separate operational snapshots."""
import importlib.util
from pathlib import Path


def test_monitor_shells_are_separate_and_use_shared_assets():
    path = Path(__file__).resolve().parents[1] / 'scripts/local_api_monitor.py'
    spec = importlib.util.spec_from_file_location('monitor_renderer', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    overview = module.render_coverage_page('<nav>Nav</nav>', {
        'tracks': [], 'excluded': {}, 'recent': None, 'practice_known': True, 'records_known': False,
    })
    operations = module.render_operations_page('')
    assert '<nav>Nav</nav><main' in overview
    assert 'data-monitor-view="coverage"' in overview and 'What comes next' in overview
    assert 'data-monitor-view="operations"' in operations and all(f'id="{name}-body"' in operations for name in ('leases', 'pipeline'))
    assert '/static/content-coverage.js' in operations and '/static/monitor.js' in operations
    assert '<script' not in overview
    for page in (overview, operations):
        assert '/static/design-system.css' in page and '/static/monitor.css' in page
        assert '<form' not in page and 'method="post"' not in page.lower()
