import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

export const DEFAULT_PIN_FILE = resolve(process.cwd(), 'docs/pins/kubernetes.yaml');

const MINOR_RE = /^[1-9]\d*\.\d+$/;

export interface ExamVersionEntry {
  key: string;
  name: string;
  format: string;
  kubernetesMinor: string | null;
}

export interface K8sReleaseFacts {
  newestCoveredRelease: string;
  supportedMinors: string[];
  supportedAsOf: string;
  supportedSource: string;
  examVerifiedDate: string;
  exams: Record<string, ExamVersionEntry>;
}

function compareMinors(a: string, b: string): number {
  const [aMaj, aMin] = a.split('.').map(Number);
  const [bMaj, bMin] = b.split('.').map(Number);
  return aMaj - bMaj || aMin - bMin;
}

export function loadK8sReleaseFacts(
  pinFile = process.env.KUBEDOJO_EXAM_PIN_FILE || DEFAULT_PIN_FILE,
): K8sReleaseFacts {
  const raw = readFileSync(pinFile, 'utf8');
  const doc = parse(raw);

  const track = doc?.latest_stable_track;
  if (!track || !Array.isArray(track.supported_minors) || track.supported_minors.length === 0) {
    throw new Error(`${pinFile}: latest_stable_track.supported_minors must be a non-empty array`);
  }

  const supportedMinors: string[] = track.supported_minors.map((value: unknown) => {
    if (typeof value !== 'string' || !MINOR_RE.test(value)) {
      throw new Error(
        `${pinFile}: latest_stable_track.supported_minors entries must be quoted minors like "1.37", got ${JSON.stringify(value)}`,
      );
    }
    return value;
  });

  const sortedMinors = [...supportedMinors].sort(compareMinors);
  const newestCoveredRelease = sortedMinors[sortedMinors.length - 1];

  const examPin = doc?.exam_pin;
  const rawExams = examPin?.exams;
  if (!rawExams || typeof rawExams !== 'object' || Array.isArray(rawExams)) {
    throw new Error(`${pinFile}: exam_pin.exams must map exam keys to entries`);
  }

  const exams: Record<string, ExamVersionEntry> = {};
  for (const [key, entry] of Object.entries(rawExams as Record<string, Record<string, unknown>>)) {
    const minor = entry?.kubernetes_minor;
    if (minor !== null && (typeof minor !== 'string' || !MINOR_RE.test(minor))) {
      throw new Error(
        `${pinFile}: exam_pin.exams.${key}.kubernetes_minor must be a quoted minor such as "1.37" or null, got ${JSON.stringify(minor)}`,
      );
    }
    exams[key] = {
      key,
      name: typeof entry?.name === 'string' ? entry.name : key.toUpperCase(),
      format: typeof entry?.format === 'string' ? entry.format : 'unknown',
      kubernetesMinor: minor,
    };
  }

  return {
    newestCoveredRelease,
    supportedMinors: [...supportedMinors].sort((a, b) => compareMinors(b, a)),
    supportedAsOf: typeof track.as_of === 'string' ? track.as_of : '',
    supportedSource: typeof track.source === 'string' ? track.source : 'https://kubernetes.io/releases/',
    examVerifiedDate: typeof examPin.verified_date === 'string' ? examPin.verified_date : '',
    exams,
  };
}

export const k8sReleaseFacts = loadK8sReleaseFacts();
