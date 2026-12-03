/**
 * Display labels for curriculum path segments, shared by the page breadcrumbs (PageTitle.astro)
 * and the Daily Dojo hub grouping, so both name a track, course or part the same way.
 */

export type CurriculumLocale = 'en' | 'uk';

const SEGMENT_LABELS: Readonly<Record<CurriculumLocale, Readonly<Record<string, string>>>> = {
  en: {
    'k8s': 'Certifications', 'platform': 'Platform', 'prerequisites': 'Fundamentals',
    'cloud': 'Cloud', 'linux': 'Linux', 'on-premises': 'On-Premises',
    'cka': 'CKA', 'ckad': 'CKAD', 'cks': 'CKS', 'kcna': 'KCNA', 'kcsa': 'KCSA',
    'extending': 'Extending K8s', 'disciplines': 'Disciplines', 'foundations': 'Foundations',
    'toolkits': 'Toolkits', 'sre': 'SRE', 'gitops': 'GitOps', 'devsecops': 'DevSecOps',
    'mlops': 'MLOps', 'aiops': 'AIOps', 'finops': 'FinOps', 'iac': 'IaC',
  },
  uk: {
    'k8s': 'Сертифікації', 'platform': 'Платформа', 'prerequisites': 'Основи',
    'cloud': 'Хмара', 'linux': 'Linux', 'on-premises': 'On-Premises',
    'cka': 'CKA', 'ckad': 'CKAD', 'cks': 'CKS', 'kcna': 'KCNA', 'kcsa': 'KCSA',
    'extending': 'Розширення K8s', 'disciplines': 'Дисципліни', 'foundations': 'Основи',
    'toolkits': 'Інструменти', 'sre': 'SRE', 'gitops': 'GitOps', 'devsecops': 'DevSecOps',
    'mlops': 'MLOps', 'aiops': 'AIOps', 'finops': 'FinOps', 'iac': 'IaC',
  },
};

function titleCase(words: string): string {
  return words.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Label for one path segment: "part3-services-networking" is "Part 3: Services Networking". */
export function segmentLabel(segment: string, locale: CurriculumLocale = 'en'): string {
  const labels = SEGMENT_LABELS[locale];
  if (Object.hasOwn(labels, segment)) return labels[segment];
  const part = /^part(\d+)-(.+)/.exec(segment);
  if (part) return `Part ${part[1]}: ${titleCase(part[2])}`;
  return titleCase(segment);
}
