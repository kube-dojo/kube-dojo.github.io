import type { DailyPack, DailyUnit } from './types';

const MODULE_PATH = '/prerequisites/modern-devops/module-1.4-observability/';
const LAB_ID = 'Hands-On Exercise';
const LAB_URL = `${MODULE_PATH}#hands-on-exercise`;
const PROM_DOCS =
  'https://raw.githubusercontent.com/prometheus/docs/05422021747fe0809176829dd730cf35f01893fe/docs';
const OTEL =
  'https://raw.githubusercontent.com/open-telemetry/opentelemetry-specification/v1.63.0/specification';

const SERIES = {
  title: 'Prometheus: overview',
  url: `${PROM_DOCS}/introduction/overview.md`,
};
const DATA_MODEL = {
  title: 'Prometheus: data model',
  url: `${PROM_DOCS}/concepts/data_model.md`,
};
const METRIC_TYPES = {
  title: 'Prometheus: metric types',
  url: `${PROM_DOCS}/concepts/metric_types.md`,
};
const FUNCTIONS = {
  title: 'Prometheus: query functions',
  url: 'https://raw.githubusercontent.com/prometheus/prometheus/v3.16.0/docs/querying/functions.md',
};
const OTEL_OVERVIEW = {
  title: 'OpenTelemetry: overview',
  url: `${OTEL}/overview.md`,
};
const OTEL_TRACE = {
  title: 'OpenTelemetry: trace data model',
  url: `${OTEL}/trace/data-model.md`,
};
const OTEL_LOGS = {
  title: 'OpenTelemetry: logs data model',
  url: `${OTEL}/logs/data-model.md`,
};
const K8S_LOGS = {
  title: 'Kubernetes: logging',
  url: 'https://kubernetes.io/docs/concepts/cluster-administration/logging/',
};
const AZURE_SLI = {
  title: 'Azure Monitor: service level indicators',
  url: 'https://learn.microsoft.com/azure/azure-monitor/fundamentals/service-level-indicators-create',
};
const METRICS_API = {
  title: 'Kubernetes: resource metrics pipeline',
  url: 'https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/',
};

const units: readonly DailyUnit[] = [
  {
    id: 'md-1-4-r1-query-the-unnamed-event',
    number: 1,
    title: 'Read a Record the Chart Does Not Name',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'You keep a Prometheus time series as a check you chose before the question arrived. Prometheus stores metrics as time series: each value is stored with the timestamp at which it was recorded, alongside optional labels. Every series is identified by its metric name and those labels, so it names an event when that name and those labels name the event. A log record can still be read for an event the series does not name when it carries SeverityText, the severity text also called log level, Body, the body of the log record, and TraceId, the request trace ID. Adding a label, removing a label, or changing a label value creates a new series. That new series is not the chart you already chose.',
    workedExample: {
      title: 'One timeout is missing from the rate chart',
      language: 'text',
      code:
        'Your request-rate series is identified by its name and the job label api.\n' +
        'One checkout times out. The series has no label for that checkout.\n' +
        'A log record carries SeverityText Error, Body checkout timed out, and a TraceId.',
      takeaway:
        'The rate series remains the check you chose in advance. The log record is what you can read for the checkout that series does not name.',
    },
    checks: [
      {
        id: 'md-1-4-r1-query-the-unnamed-event-q1',
        prompt:
          'You chart a request-rate series identified by its metric name and a job label. One payment is declined, and the series has no label for that payment. Which record can you query for the decline?',
        options: [
          {
            id: 'a',
            label: 'The request-rate series you already keep on the chart.',
            correct: false,
            explanation:
              'That series is identified by its metric name and its labels. With no label for this payment, the chart does not name the decline.',
          },
          {
            id: 'b',
            label: 'The same series after you add a label for this payment.',
            correct: false,
            explanation:
              'Adding a label creates a new time series. The chart you already keep is still the series that has no label for this payment.',
          },
          {
            id: 'c',
            label: 'A log record with SeverityText, Body, and TraceId for that payment.',
            correct: true,
            explanation:
              'SeverityText is the severity text, Body is the body of the log record, and TraceId is the request trace ID. Those fields can name the decline the series does not.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-query-the-unnamed-event-q2',
        variantOf: 'md-1-4-r1-query-the-unnamed-event-q1',
        prompt:
          'The chart you have is a request-rate series for the shop job. One checkout times out, and the series has no label for that checkout. A teammate wants to add the checkout id as a label on the charted series. Which record answers the timeout?',
        options: [
          {
            id: 'a',
            label: 'A log with Body set to the timeout and TraceId set.',
            correct: true,
            explanation:
              'Body is the body of the log record and TraceId is the request trace ID, with SeverityText as the severity text. That record can name the checkout the charted series does not.',
          },
          {
            id: 'b',
            label: 'The charted request-rate series, read just as it stands now.',
            correct: false,
            explanation:
              'The charted series is identified by the name and labels it already has. It has no label for this checkout, so it does not name the timeout.',
          },
          {
            id: 'c',
            label: 'A new series created by adding the checkout id as a label.',
            correct: false,
            explanation:
              'Changing the labels creates a new series. It does not turn the chart you already chose into a record of this checkout.',
          },
        ],
      },
    ],
    parentAnchor: 'why-this-module-matters',
    parentSectionTitle: 'Why This Module Matters',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [SERIES, DATA_MODEL, OTEL_LOGS],
  },
  {
    id: 'md-1-4-r1-parent-span-and-trace',
    number: 2,
    title: 'Find the Parent Span and Its Log',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'A distributed trace contains events that cross process boundaries. A trace is a directed acyclic graph of spans. ParentSpanId is the SpanId of the parent span, or empty for a root span. When an identifier is passed to a child span, it becomes the parent span id of that child: the child records its parent SpanId as ParentSpanId. The trace ID is shared by every span in the trace. TraceId on a log is the request trace ID, so the log that carries the same trace ID belongs to that request.',
    workedExample: {
      title: 'A pay span names its shop parent',
      language: 'text',
      code:
        'Span shop: SpanId 1122334455667788, ParentSpanId empty, TraceId ffeeddcc.\n' +
        'Span pay: SpanId 99aabbccddeeff00, ParentSpanId 1122334455667788, TraceId ffeeddcc.\n' +
        'Log pay: Body payment declined, TraceId ffeeddcc.\n' +
        'Log other: Body disk full, TraceId 00112233.',
      takeaway:
        'An empty ParentSpanId marks the shop span as the root. The pay span records that SpanId, and the payment log shares the trace ID.',
    },
    checks: [
      {
        id: 'md-1-4-r1-parent-span-and-trace-q1',
        prompt:
          'A request crossed from the shop process to the pay process. The shop span has SpanId 1122334455667788 and an empty ParentSpanId. The pay span has ParentSpanId 1122334455667788. Which span is the parent of the pay span?',
        options: [
          {
            id: 'a',
            label: 'The pay span, because its ParentSpanId is filled in.',
            correct: false,
            explanation:
              'A filled ParentSpanId names the parent. It does not make the span that carries the field into the parent.',
          },
          {
            id: 'b',
            label: 'The shop span, whose SpanId the pay span records.',
            correct: true,
            explanation:
              'The child records its parent SpanId as ParentSpanId. The shop SpanId is the one the pay span records, and an empty ParentSpanId would mark a root.',
          },
          {
            id: 'c',
            label: 'No parent can be read, because the shop ParentSpanId is empty.',
            correct: false,
            explanation:
              'ParentSpanId is empty for a root span. An empty parent field marks the shop span as the root of this trace, not as a missing parent.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-parent-span-and-trace-q2',
        variantOf: 'md-1-4-r1-parent-span-and-trace-q1',
        prompt:
          'A request crosses three processes. The api span has an empty ParentSpanId and SpanId aaaa. The auth span records ParentSpanId aaaa. The pay span records the auth SpanId as ParentSpanId, not the api SpanId. Which span is the parent of the pay span?',
        options: [
          {
            id: 'a',
            label: 'The api span, because it is the root of the trace.',
            correct: false,
            explanation:
              'An empty ParentSpanId marks the api span as the root. The pay span records the auth SpanId, so the root is not the parent of the pay span.',
          },
          {
            id: 'b',
            label: 'The pay span, because it is the latest span in the request.',
            correct: false,
            explanation:
              'Being the latest span does not make it the parent. ParentSpanId on the pay span names the span whose SpanId it recorded.',
          },
          {
            id: 'c',
            label: 'The auth span, whose SpanId the pay span records.',
            correct: true,
            explanation:
              'The pay span records the auth SpanId as ParentSpanId. That recorded SpanId is the parent span id, even though the api span is the root.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-parent-span-and-trace-q3',
        prompt:
          'The shop span and the pay span share TraceId ffeeddccbbaa99887766554433221100. One log has Body payment declined and that same TraceId. Another log has Body disk full and TraceId 00112233445566778899aabbccddeeff. Which log belongs to this request?',
        options: [
          {
            id: 'a',
            label: 'The disk-full log, because both logs can use the same severity text.',
            correct: false,
            explanation:
              'Severity text does not group a log with a trace. The log that belongs to the request carries the trace ID the spans share.',
          },
          {
            id: 'b',
            label: 'The payment log, whose TraceId equals the trace ID the spans share.',
            correct: true,
            explanation:
              'The trace ID is shared by every span in the trace, and TraceId on the log is the request trace ID. The payment log carries that id.',
          },
          {
            id: 'c',
            label: 'No log, because a log TraceId is a separate identifier.',
            correct: false,
            explanation:
              'TraceId on the log is the request trace ID. A log that carries the id shared by the spans belongs to that request.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-parent-span-and-trace-q4',
        variantOf: 'md-1-4-r1-parent-span-and-trace-q3',
        prompt:
          'The parent span runs in the shop process and the child span runs in the pay process. Both spans share one trace ID. The pay log TraceId equals that id and its Body is payment declined. A shop log has a different TraceId and Body shop restarted. Which log belongs to the child span?',
        options: [
          {
            id: 'a',
            label: 'The shop log, because the parent span runs in the shop process.',
            correct: false,
            explanation:
              'The process that holds the parent span does not pick the log. The log that shares the request carries the trace ID the spans share.',
          },
          {
            id: 'b',
            label: 'No log, because the child span is in another process.',
            correct: false,
            explanation:
              'A distributed trace contains events that cross process boundaries. The child can still share the trace ID with a log written in its own process.',
          },
          {
            id: 'c',
            label: 'The pay log, whose TraceId equals the trace ID both spans share.',
            correct: true,
            explanation:
              'Every span in the trace shares the trace ID, and the log TraceId is the request trace ID. The pay log carries that id.',
          },
        ],
      },
    ],
    parentAnchor: 'signals-you-can-record',
    parentSectionTitle: 'Signals You Can Record',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [OTEL_OVERVIEW, OTEL_TRACE, OTEL_LOGS],
  },
  {
    id: 'md-1-4-r1-rate-before-the-sum',
    number: 3,
    title: 'Choose the Type, Then the Query',
    estimatedMinutes: 5,
    reviewMinutes: 2,
    idea:
      'A counter value can only increase or be reset to zero on restart. Do not use a counter for a value that can decrease, such as the number of currently running processes; use a gauge. A histogram counts observations, such as response sizes, in configurable buckets, and it also provides a sum of all observed values. When you combine rate() with an aggregation such as sum(), take rate() first, then aggregate. Otherwise rate() cannot detect counter resets when the target restarts, and rate() is what adjusts for those resets. For a classic histogram, each float sample needs the label le, the inclusive upper bound of the bucket. histogram_quantile() ignores float samples without that label, so le has to stay in the by clause: histogram_quantile(0.9, sum by (job, le) (rate(http_request_duration_seconds_bucket[10m]))).',
    workedExample: {
      title: 'Three ways to ask for the 0.9 quantile',
      language: 'text',
      code:
        'Keep: histogram_quantile(0.9, sum by (job, le) (rate(http_request_duration_seconds_bucket[10m])))\n' +
        'Rate after the sum: histogram_quantile(0.9, rate(sum by (job, le) (http_request_duration_seconds_bucket[10m])))\n' +
        'Drop le: histogram_quantile(0.9, sum by (job) (rate(http_request_duration_seconds_bucket[10m])))',
      takeaway:
        'The kept expression takes rate() on each bucket series before the sum, and it keeps le. The other two either aggregate first or drop the bucket label.',
    },
    checks: [
      {
        id: 'md-1-4-r1-rate-before-the-sum-q1',
        prompt:
          'You want the number of processes running now. The number falls when a process exits. Which metric type fits that number?',
        options: [
          {
            id: 'a',
            label: 'A counter of processes that have ever started.',
            correct: false,
            explanation:
              'A counter value can only increase or be reset to zero on restart. It is the wrong type for a number that falls when a process exits.',
          },
          {
            id: 'b',
            label: 'A gauge of the processes running now.',
            correct: true,
            explanation:
              'Do not use a counter for the number of currently running processes. Use a gauge for that value, because the number can decrease.',
          },
          {
            id: 'c',
            label: 'A histogram that buckets the running-process count.',
            correct: false,
            explanation:
              'A histogram counts observations such as response sizes in buckets and provides a sum. It is not the type for the current number of processes.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-rate-before-the-sum-q2',
        variantOf: 'md-1-4-r1-rate-before-the-sum-q1',
        prompt:
          'You want response sizes counted in configurable buckets, and you want a sum of all observed sizes. You do not want a single level that falls. Which metric type fits?',
        options: [
          {
            id: 'a',
            label: 'A histogram of the observed response sizes.',
            correct: true,
            explanation:
              'A histogram counts observations such as response sizes in configurable buckets, and it also provides a sum of all observed values.',
          },
          {
            id: 'b',
            label: 'A gauge holding the latest response size.',
            correct: false,
            explanation:
              'A gauge is what you use for a single value that can decrease, such as a current level. It does not count observations into buckets or provide their sum.',
          },
          {
            id: 'c',
            label: 'A counter you reset whenever you want the spread.',
            correct: false,
            explanation:
              'A counter value can only increase or be reset to zero on restart. Resetting it does not count observations into configurable buckets.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-rate-before-the-sum-q3',
        prompt:
          'One instance of job api restarted during the last 10 minutes. You want the 0.9 quantile of request duration by job from a classic histogram. Which combination do you run?',
        options: [
          {
            id: 'a',
            label: 'Sum the bucket series, then take rate() with le kept.',
            correct: false,
            explanation:
              'Take rate() first, then aggregate. If you sum first, rate() cannot detect counter resets when the target restarts.',
          },
          {
            id: 'b',
            label: 'Take rate() on each bucket series, then sum by job and le.',
            correct: true,
            explanation:
              'rate() adjusts for counter resets, so it has to run before the sum. histogram_quantile() needs the le label, so the by clause keeps le.',
          },
          {
            id: 'c',
            label: 'Take rate() on each bucket series, then sum by job without le.',
            correct: false,
            explanation:
              'Each float sample needs the le label, the inclusive upper bound of the bucket. histogram_quantile() ignores float samples that lack it.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-rate-before-the-sum-q4',
        variantOf: 'md-1-4-r1-rate-before-the-sum-q3',
        prompt:
          'Jobs checkout and search use the same classic histogram buckets. One checkout instance restarted, and you want a 0.9 quantile for each job. A teammate summed every bucket series first because the buckets match, then dropped le to leave one number per job. Which combination do you keep?',
        options: [
          {
            id: 'a',
            label: 'Take rate() on each bucket series, then sum by job and le.',
            correct: true,
            explanation:
              'Shared bucket bounds do not change the order. Take rate() before the sum so resets stay visible, and keep le so the quantile can see each bucket.',
          },
          {
            id: 'b',
            label: 'Sum the matching bucket series first, then take rate().',
            correct: false,
            explanation:
              'Matching bounds are not a reason to aggregate first. Otherwise rate() cannot detect the counter reset on the checkout instance that restarted.',
          },
          {
            id: 'c',
            label: 'Take rate() first, then sum by job and drop le.',
            correct: false,
            explanation:
              'Dropping le leaves float samples without the bucket label. histogram_quantile() ignores those samples, so you do not get the quantile.',
          },
        ],
      },
    ],
    parentAnchor: 'metrics',
    parentSectionTitle: 'Metrics',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [METRIC_TYPES, FUNCTIONS],
  },
  {
    id: 'md-1-4-r1-name-the-log-fields',
    number: 4,
    title: 'Name the Fields on a Log Record',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'Containers write to stdout and stderr, but with no agreed format. When you write one structured record, you still name its fields. SeverityText is the severity text, also called log level. Body is the body of the log record. TraceId is the request trace ID. If SpanId is present, TraceId should also be present. A raw line from the container is not a substitute for those names.',
    workedExample: {
      title: 'A span id without a trace id',
      language: 'text',
      code:
        'SeverityText: Error\n' +
        'Body: payment declined\n' +
        'SpanId: 0011223344556677\n' +
        'TraceId: (absent)',
      takeaway:
        'SeverityText and Body are present, and so is SpanId. TraceId should also be present before you store the record.',
    },
    checks: [
      {
        id: 'md-1-4-r1-name-the-log-fields-q1',
        prompt:
          'You are storing a record that already has SeverityText Error, Body payment declined, and SpanId 0011223344556677. TraceId is absent. What should you add before you store it?',
        options: [
          {
            id: 'a',
            label: 'Nothing further, because the level and the body are set.',
            correct: false,
            explanation:
              'SeverityText and Body name the level and the body, and they are already set. SpanId is also present, so TraceId should be present too.',
          },
          {
            id: 'b',
            label: 'TraceId, the request trace ID for this span.',
            correct: true,
            explanation:
              'If SpanId is present, TraceId should also be present. TraceId is the request trace ID.',
          },
          {
            id: 'c',
            label: 'A new stdout format, because containers have none agreed.',
            correct: false,
            explanation:
              'Containers write to stdout and stderr with no agreed format. That does not replace TraceId when SpanId is already on the record.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-name-the-log-fields-q2',
        variantOf: 'md-1-4-r1-name-the-log-fields-q1',
        prompt:
          'A search timeout has a level and a message, and you copied SpanId from the search span onto the record. The request trace id is not on the record yet. The container also printed a raw line with no field names. Which record do you store?',
        options: [
          {
            id: 'a',
            label: 'SeverityText and Body with SpanId, and no TraceId.',
            correct: false,
            explanation:
              'The level, the body, and the span id are not enough on their own. If SpanId is present, TraceId should also be present.',
          },
          {
            id: 'b',
            label: 'The raw stdout line, because no container format is agreed.',
            correct: false,
            explanation:
              'No agreed stdout format means the container line has no field names. You still store SeverityText, Body, and TraceId, and TraceId joins the SpanId.',
          },
          {
            id: 'c',
            label: 'SeverityText, Body, SpanId, and TraceId on one record.',
            correct: true,
            explanation:
              'SeverityText is the severity text, Body is the body, and TraceId is the request trace ID. With SpanId present, TraceId should be present too.',
          },
        ],
      },
    ],
    parentAnchor: 'logs',
    parentSectionTitle: 'Logs',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [K8S_LOGS, OTEL_LOGS],
  },
  {
    id: 'md-1-4-r1-budget-the-success-target',
    number: 5,
    title: 'Measure Success, Then the Budget',
    estimatedMinutes: 4,
    reviewMinutes: 1,
    idea:
      'An SLI is a measured value: whether requests or time windows satisfy a success condition. You set a baseline target for that measurement. The error budget is the unreliability the service can still absorb before it misses the baseline target, and it equals 100% minus that target. A baseline target of 99.9% leaves an error budget of 0.1%. CPU and memory from the resource metrics API are usage of the node or pod. They are not the success measurement, even when that usage is high while the target is still met.',
    workedExample: {
      title: 'A high CPU gauge beside a met target',
      language: 'text',
      code:
        'Baseline target: 99.9% of searches succeed this week.\n' +
        'Error budget: 100% minus 99.9%, which is 0.1%.\n' +
        'Search success still meets the target. The container CPU gauge is high.',
      takeaway:
        'The SLI is whether searches satisfy the success condition. The 0.1% is the error budget that target leaves, and the CPU gauge is resource usage.',
    },
    checks: [
      {
        id: 'md-1-4-r1-budget-the-success-target-q1',
        prompt:
          'Your baseline target is 99.9% of searches succeeding over the week. Container CPU is high, and search success still meets the target. Which measurement is the SLI?',
        options: [
          {
            id: 'a',
            label: 'The container CPU usage during that week.',
            correct: false,
            explanation:
              'The resource metrics API gives CPU usage for the node or pod. That usage is not whether searches satisfy the success condition.',
          },
          {
            id: 'b',
            label: 'The 0.1% error budget left by the 99.9% target.',
            correct: false,
            explanation:
              'The error budget equals 100% minus the baseline target, here 0.1%. It is the unreliability you can still absorb, not the measured success itself.',
          },
          {
            id: 'c',
            label: 'Whether the searches satisfy the success condition.',
            correct: true,
            explanation:
              'An SLI is a measured value of whether requests satisfy a success condition. The high CPU gauge can sit beside a target that is still met.',
          },
        ],
      },
      {
        id: 'md-1-4-r1-budget-the-success-target-q2',
        variantOf: 'md-1-4-r1-budget-the-success-target-q1',
        prompt:
          'Your baseline target is 99% of five-minute windows succeeding. Node memory is high, and the request counter looks healthy. The windows, not the requests, are what you score. Which measurement is the SLI?',
        options: [
          {
            id: 'a',
            label: 'Whether those time windows satisfy the success condition.',
            correct: true,
            explanation:
              'An SLI can be whether time windows satisfy a success condition. A healthy request counter is a different measurement from the windows you score.',
          },
          {
            id: 'b',
            label: 'The node memory usage while those windows were open.',
            correct: false,
            explanation:
              'Memory usage from the resource metrics API is resource usage for the node. It is not whether the time windows satisfy the success condition.',
          },
          {
            id: 'c',
            label: 'The healthy request counter for the same stretch of time.',
            correct: false,
            explanation:
              'Requests can be an SLI when requests are what you score. Here the success condition is on the time windows, so the request counter is not that SLI.',
          },
        ],
      },
    ],
    parentAnchor: 'service-objectives',
    parentSectionTitle: 'Service Objectives',
    labId: LAB_ID,
    labUrl: LAB_URL,
    sources: [AZURE_SLI, METRICS_API],
  },
];

export const MODERN_DEVOPS_MODULE_1_4_PACK: DailyPack = {
  id: 'modern-devops-module-1.4',
  title: 'Observability',
  subtitle:
    'Practice choosing a log when a chart misses the event, reading a parent span, rating a histogram, naming log fields, and budgeting a success target.',
  parentModulePath: MODULE_PATH,
  parentModuleTitle: 'Module 1.4: Observability Fundamentals',
  labId: LAB_ID,
  labUrl: LAB_URL,
  units,
};
