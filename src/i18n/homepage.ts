/**
 * Homepage translations — add a new locale by adding a builder case here.
 * The homepage template (src/layouts/Homepage.astro) reads from this with
 * build-time counts from src/lib/homepage-counts.ts.
 */
import type { HomepageCounts } from '../lib/homepage-counts';

export const SUPPORTED_LOCALES = ['en', 'uk'] as const;
export type HomepageLocale = (typeof SUPPORTED_LOCALES)[number];

export interface UkPluralForms {
  one: string;
  few: string;
  many: string;
  other: string;
}

const enPluralRules = new Intl.PluralRules('en');
const ukPluralRules = new Intl.PluralRules('uk');

export function pluralizeEn(count: number, one: string, other: string): string {
  return enPluralRules.select(count) === 'one' ? one : other;
}

export function pluralizeUk(count: number, forms: UkPluralForms): string {
  const category = ukPluralRules.select(count);
  if (category === 'one' || category === 'few' || category === 'many') {
    return forms[category];
  }
  return forms.other;
}

const UK_MODULE_LOWER: UkPluralForms = {
  one: 'модуль',
  few: 'модулі',
  many: 'модулів',
  other: 'модуля',
};

const UK_MODULE_TITLE: UkPluralForms = {
  one: 'Модуль',
  few: 'Модулі',
  many: 'Модулів',
  other: 'Модуля',
};

const UK_TRACK_TITLE: UkPluralForms = {
  one: 'Трек',
  few: 'Треки',
  many: 'Треків',
  other: 'Треку',
};

const UK_K8S_MODULE_TITLE: UkPluralForms = {
  one: 'Модуль K8s-треку',
  few: 'Модулі K8s-треку',
  many: 'Модулів K8s-треку',
  other: 'Модуля K8s-треку',
};

const UK_TRANSLATION_TITLE: UkPluralForms = {
  one: 'Український модуль',
  few: 'Українські модулі',
  many: 'Українських модулів',
  other: 'Українського модуля',
};

const UK_STRUCTURED_TRACK: UkPluralForms = {
  one: 'структурований трек',
  few: 'структуровані треки',
  many: 'структурованих треків',
  other: 'структурованого треку',
};

const UK_TOOLKIT_MODULE: UkPluralForms = {
  one: 'модуль інструментарію',
  few: 'модулі інструментарію',
  many: 'модулів інструментарію',
  other: 'модуля інструментарію',
};

function formatEnModules(count: number): string {
  return `${count} ${pluralizeEn(count, 'module', 'modules')}`;
}

function formatUkModules(count: number): string {
  return `${count} ${pluralizeUk(count, UK_MODULE_LOWER)}`;
}

export interface HomepageStrings {
  lang: string;
  dir: string;
  prefix: string; // URL prefix: '' for root, '/uk' for Ukrainian
  title: string;
  description: string;
  canonical: string;

  // Nav
  navHome: string;
  navFundamentals: string;
  navLinux: string;
  navCloud: string;
  navCertifications: string;
  navPlatform: string;
  navOnPrem: string;
  searchPlaceholder: string;
  langFlag: string; // e.g. '🇬🇧 EN'
  langSwitchHref: string; // e.g. '/uk/'

  // Hero
  heroBadge: string;
  heroTitle1: string; // before accent
  heroAccent: string;
  heroTitle2: string; // after accent
  heroSubtitle: string;
  ctaStart: string;
  ctaWhatsNew: string;
  ctaProgress: string;
  statModules: string;
  statTracks: string;
  statCerts: string;
  statTranslations: string;

  // Tracks
  tracksTitle: string;
  tracksDesc: string;
  trackFundTitle: string;
  trackFundDesc: string;
  trackFundMeta: string;
  trackLinuxTitle: string;
  trackLinuxDesc: string;
  trackLinuxMeta: string;
  trackCloudTitle: string;
  trackCloudDesc: string;
  trackCloudMeta: string;
  trackCertTitle: string;
  trackCertDesc: string;
  trackCertMeta: string;
  trackPlatTitle: string;
  trackPlatDesc: string;
  trackPlatMeta: string;
  trackPremTitle: string;
  trackPremDesc: string;
  trackPremMeta: string;
  trackAiTitle: string;
  trackAiDesc: string;
  trackAiMeta: string;
  trackAimlTitle: string;
  trackAimlDesc: string;
  trackAimlMeta: string;

  // Recommended path
  pathTitle: string;
  pathDesc: string;
  pathStep1: string;
  pathStep1Mod: string;
  pathStep2: string;
  pathStep2Mod: string;
  pathStep3: string;
  pathStep3Mod: string;
  pathStep4: string;
  pathStep4Mod: string;
  pathStep5: string;
  pathStep5Mod: string;
  pathStep6: string;
  pathStep6Mod: string;

  // Where to start
  whereTitle: string;
  whereYouAre: string;
  whereStart: string;
  whereRows: Array<[string, string, string]>; // [description, label, href]

  // Philosophy
  philTitle: string;
  philBody: string;
  philBody2: string;

  // Contributing
  contribTitle: string;
  contribBody: string;

  // Dedication
  dedTitle: string;
  dedBody1: string;
  dedBody2: string;
  dedPoemTitle: string;
  dedPoemAuthor: string;
  dedPoem: string;

  // Footer
  footerText: string;
  footerChangelog: string;
  footerProgress: string;
  licenseText: string;
  quoteText: string;
}

export function getHomepageStrings(locale: HomepageLocale, counts: HomepageCounts): HomepageStrings {
  const fund = counts.tracks.fundamentals.enModules;
  const linux = counts.tracks.linux.enModules;
  const cloud = counts.tracks.cloud.enModules;
  const certs = counts.tracks.certifications.enModules;
  const plat = counts.tracks.platform.enModules;
  const onPrem = counts.tracks.onPremises.enModules;
  const ai = counts.tracks.ai.enModules;
  const aiml = counts.tracks.aiMlEngineering.enModules;

  const byLocale: Record<HomepageLocale, HomepageStrings> = {
    en: {
    lang: 'en',
    dir: 'ltr',
    prefix: '',
    title: 'KubeDojo — Free Cloud Native Education',
    description: 'Free cloud native education from terminal basics to platform engineering, AI literacy, on-prem Kubernetes, and AI/ML systems.',
    canonical: 'https://kube-dojo.github.io/',

    navHome: 'Home',
    navFundamentals: 'Fundamentals',
    navLinux: 'Linux',
    navCloud: 'Cloud',
    navCertifications: 'Certifications',
    navPlatform: 'Platform',
    navOnPrem: 'On-Premises',
    searchPlaceholder: 'Search docs...',
    langFlag: '🇬🇧 EN',
    langSwitchHref: '/uk/',

    heroBadge: 'Free & Open Source',
    heroTitle1: 'Master ',
    heroAccent: 'Cloud Native',
    heroTitle2: 'from Zero to Production',
    heroSubtitle: 'Free cloud native education from terminal basics to production systems, AI literacy, private infrastructure, and local-first AI/ML. Theory-first, hands-on always.',
    ctaStart: 'Start Learning →',
    ctaWhatsNew: "What's New",
    ctaProgress: 'My Progress',
    statModules: pluralizeEn(counts.totalModules, 'Module', 'Modules'),
    statTracks: pluralizeEn(counts.trackCount, 'Track', 'Tracks'),
    statCerts: pluralizeEn(counts.k8sModules, 'K8s track module', 'K8s track modules'),
    statTranslations: pluralizeEn(counts.ukModules, 'Ukrainian module', 'Ukrainian modules'),

    tracksTitle: 'Learning Tracks',
    tracksDesc: `${counts.trackCount} structured ${pluralizeEn(counts.trackCount, 'track', 'tracks')} from absolute beginner to production systems, AI literacy, private infrastructure, and AI/ML engineering.`,
    trackFundTitle: 'Fundamentals',
    trackFundDesc: "Zero to Terminal, Cloud Native 101, K8s Basics. Start here if you're new.",
    trackFundMeta: `📚 ${formatEnModules(fund)}`,
    trackLinuxTitle: 'Linux',
    trackLinuxDesc: 'Everyday Use + Deep Dive. From basic commands to kernel internals.',
    trackLinuxMeta: `📚 ${formatEnModules(linux)}`,
    trackCloudTitle: 'Cloud',
    trackCloudDesc: 'AWS, GCP, Azure essentials. EKS/GKE/AKS deep dives. Architecture patterns.',
    trackCloudMeta: `📚 ${formatEnModules(cloud)}`,
    trackCertTitle: 'Certifications',
    trackCertDesc: 'Core Kubernetes certs plus specialist and platform-oriented learning paths.',
    trackCertMeta: `📚 ${formatEnModules(certs)}`,
    trackPlatTitle: 'Platform Engineering',
    trackPlatDesc: `SRE, GitOps, DevSecOps, MLOps, FinOps, Chaos Engineering. ${counts.subcounts.platformToolkits} toolkit ${pluralizeEn(counts.subcounts.platformToolkits, 'module', 'modules')}.`,
    trackPlatMeta: `📚 ${formatEnModules(plat)}`,
    trackPremTitle: 'On-Premises',
    trackPremDesc: 'Bare metal K8s from rack to cluster. Networking, storage, operations.',
    trackPremMeta: `📚 ${formatEnModules(onPrem)}`,
    trackAiTitle: 'AI',
    trackAiDesc: 'AI foundations, prompting, verification, privacy, and AI-native work from zero.',
    trackAiMeta: `📚 ${formatEnModules(ai)}`,
    trackAimlTitle: 'AI/ML Engineering',
    trackAimlDesc: 'Local-first AI, RAG, MLOps, inference, fine-tuning, and AI platform paths.',
    trackAimlMeta: `📚 ${formatEnModules(aiml)}`,

    pathTitle: 'Recommended Path',
    pathDesc: 'Not sure where to start? Follow this progression.',
    pathStep1: 'Fundamentals',
    pathStep1Mod: formatEnModules(fund),
    pathStep2: 'CKA Certification',
    pathStep2Mod: formatEnModules(counts.subcounts.cka),
    pathStep3: 'CKAD + CKS',
    pathStep3Mod: formatEnModules(counts.subcounts.ckadAndCks),
    pathStep4: 'Cloud, AI, or AI/ML Route',
    pathStep4Mod: `${cloud} / ${ai} / ${aiml} ${pluralizeEn(aiml, 'module', 'modules')}`,
    pathStep5: 'Platform Engineering',
    pathStep5Mod: formatEnModules(plat),
    pathStep6: 'On-Prem / Specialization',
    pathStep6Mod: `${onPrem}+ modules`,

    whereTitle: 'Where to Start',
    whereYouAre: 'You are...',
    whereStart: 'Start here',
    whereRows: [
      ['Never used a terminal before', 'Zero to Terminal (start here!)', '/prerequisites/zero-to-terminal/'],
      ['New to containers/K8s', 'Prerequisites', '/prerequisites/'],
      ['Want K8s admin certification', 'CKA', '/k8s/cka/'],
      ['Want K8s developer certification', 'CKAD', '/k8s/ckad/'],
      ['Want K8s security certification', 'CKS', '/k8s/cks/'],
      ['Entry-level K8s cert', 'KCNA or KCSA', '/k8s/kcna/'],
      ['Platform engineer', 'CNPE Learning Path', '/k8s/cnpe/'],
      ['Multi-cloud Kubernetes', 'Cloud Track (AWS, GCP, Azure)', '/cloud/'],
      ['Need AI literacy from zero', 'AI', '/ai/'],
      ['Building AI systems or local-first ML workflows', 'AI/ML Engineering', '/ai-ml-engineering/'],
      ['Running K8s on bare metal', 'On-Premises Track', '/on-premises/'],
      ['Already certified, want depth', 'Platform Engineering', '/platform/'],
    ],

    philTitle: 'Philosophy',
    philBody: "<strong>Theory before hands-on.</strong> You can't troubleshoot what you don't understand. <strong>Principles over tools.</strong> Tools change; foundations don't. <strong>No memorization.</strong> K8s docs are available during exams — we teach navigation, not YAML memorization.",
    philBody2: 'KubeDojo is free, open-source, and text-based. For exam simulation, use <a href="https://killer.sh">killer.sh</a>. For interactive labs, use <a href="https://killercoda.com">killercoda.com</a>.',

    contribTitle: 'Contributing',
    contribBody: 'We welcome hands-on exercises, production war stories, tool deep-dives, and error fixes. Open an issue to discuss before large PRs, follow existing module structure, and test all commands and YAML before submitting.',

    dedTitle: '🇺🇦 Dedication',
    dedBody1: 'This project is dedicated to Ukrainian IT engineers who gave their lives defending their homeland. They were developers, DevOps engineers, system administrators. They built systems, wrote code, maintained infrastructure. When the war came, they left their keyboards and took up arms.',
    dedBody2: 'Their code lives on. Their sacrifice is not forgotten. Slava Ukraini.',
    dedPoemTitle: 'My Testament (Заповіт)',
    dedPoemAuthor: 'Taras Shevchenko, 1845 — translated by John Weir',
    dedPoem: `When I am dead, bury me<br/>
In my beloved Ukraine,<br/>
My tomb upon a grave mound high<br/>
Amid the spreading plain,<br/>
So that the fields, the boundless steppes,<br/>
The Dnieper's plunging shore<br/>
My eyes could see, my ears could hear<br/>
The mighty river roar.<br/><br/>
When from Ukraine the Dnieper bears<br/>
Into the deep blue sea<br/>
The blood of foes … then will I leave<br/>
These hills and fertile fields —<br/>
I'll leave them all and fly away<br/>
To the abode of God,<br/>
And then I'll pray …<br/>
But until that day I know nothing of God.<br/><br/>
Oh bury me, then rise ye up<br/>
And break your heavy chains<br/>
And water with the tyrants' blood<br/>
The freedom you have gained.<br/>
And in the great new family,<br/>
The family of the free,<br/>
With softly spoken, kindly word<br/>
Remember also me.`,

    footerText: 'KubeDojo — Free, comprehensive cloud native education.',
    footerChangelog: 'Changelog',
    footerProgress: 'My Progress',
    licenseText: 'Content: CC BY-SA 4.0. Code: MIT. Free to use, share, and adapt.',
    quoteText: '"In the dojo, everyone starts as a white belt. What matters is showing up to train."',
  },

    uk: {
    lang: 'uk',
    dir: 'ltr',
    prefix: '/uk',
    title: 'KubeDojo — Безкоштовна хмарна освіта',
    description: 'Безкоштовна cloud native освіта: від терміналу й Kubernetes до платформної інженерії, AI literacy, on-prem та AI/ML.',
    canonical: 'https://kube-dojo.github.io/uk/',

    navHome: 'Головна',
    navFundamentals: 'Основи',
    navLinux: 'Linux',
    navCloud: 'Хмара',
    navCertifications: 'Сертифікації',
    navPlatform: 'Платформа',
    navOnPrem: 'On-Premises',
    searchPlaceholder: 'Пошук...',
    langFlag: '🇺🇦 UK',
    langSwitchHref: '/',

    heroBadge: 'Безкоштовний та відкритий код',
    heroTitle1: 'Опануйте ',
    heroAccent: 'Cloud Native',
    heroTitle2: 'від нуля до продакшну',
    heroSubtitle: 'Безкоштовна cloud native освіта: від терміналу до продакшн-систем, AI literacy, приватної інфраструктури та local-first AI/ML. Спочатку теорія, завжди практика.',
    ctaStart: 'Почати навчання →',
    ctaWhatsNew: 'Що нового',
    ctaProgress: 'Мій прогрес',
    statModules: pluralizeUk(counts.totalModules, UK_MODULE_TITLE),
    statTracks: pluralizeUk(counts.trackCount, UK_TRACK_TITLE),
    statCerts: pluralizeUk(counts.k8sModules, UK_K8S_MODULE_TITLE),
    statTranslations: pluralizeUk(counts.ukModules, UK_TRANSLATION_TITLE),

    tracksTitle: 'Навчальні треки',
    tracksDesc: `${counts.trackCount} ${pluralizeUk(counts.trackCount, UK_STRUCTURED_TRACK)} від абсолютного початківця до продакшн-систем, AI literacy, приватної інфраструктури та AI/ML.`,
    trackFundTitle: 'Основи',
    trackFundDesc: 'Від нуля до терміналу, Cloud Native 101, основи K8s. Починайте тут, якщо ви новачок.',
    trackFundMeta: `📚 ${formatUkModules(fund)}`,
    trackLinuxTitle: 'Linux',
    trackLinuxDesc: 'Повсякденне використання + глибоке занурення. Від базових команд до внутрішньої будови ядра.',
    trackLinuxMeta: `📚 ${formatUkModules(linux)}`,
    trackCloudTitle: 'Хмара',
    trackCloudDesc: 'Основи AWS, GCP, Azure. Глибоке занурення в EKS/GKE/AKS. Архітектурні патерни.',
    trackCloudMeta: `📚 ${formatUkModules(cloud)}`,
    trackCertTitle: 'Сертифікації',
    trackCertDesc: 'Базові Kubernetes-сертифікації плюс спеціалізовані та платформні навчальні шляхи.',
    trackCertMeta: `📚 ${formatUkModules(certs)}`,
    trackPlatTitle: 'Платформна інженерія',
    trackPlatDesc: `SRE, GitOps, DevSecOps, MLOps, FinOps, Chaos Engineering. ${counts.subcounts.platformToolkits} ${pluralizeUk(counts.subcounts.platformToolkits, UK_TOOLKIT_MODULE)}.`,
    trackPlatMeta: `📚 ${formatUkModules(plat)}`,
    trackPremTitle: 'On-Premises',
    trackPremDesc: 'K8s на bare metal від стійки до кластера. Мережі, сховища, операції.',
    trackPremMeta: `📚 ${formatUkModules(onPrem)}`,
    trackAiTitle: 'AI',
    trackAiDesc: 'Основи AI, prompting, verification, privacy та AI-native work з нуля.',
    trackAiMeta: `📚 ${formatUkModules(ai)}`,
    trackAimlTitle: 'AI/ML Engineering',
    trackAimlDesc: 'Local-first AI, RAG, MLOps, inference, fine-tuning та AI platform-шляхи.',
    trackAimlMeta: `📚 ${formatUkModules(aiml)}`,

    pathTitle: 'Рекомендований шлях',
    pathDesc: 'Не знаєте, з чого почати? Дотримуйтесь цієї послідовності.',
    pathStep1: 'Основи',
    pathStep1Mod: formatUkModules(fund),
    pathStep2: 'Сертифікація CKA',
    pathStep2Mod: formatUkModules(counts.subcounts.cka),
    pathStep3: 'CKAD + CKS',
    pathStep3Mod: formatUkModules(counts.subcounts.ckadAndCks),
    pathStep4: 'Хмара, AI або AI/ML',
    // Coordinated numerals preceding one noun agree with the nearest (final) numeral.
    pathStep4Mod: `${cloud} / ${ai} / ${aiml} ${pluralizeUk(aiml, UK_MODULE_LOWER)}`,
    pathStep5: 'Платформна інженерія',
    pathStep5Mod: formatUkModules(plat),
    pathStep6: 'On-Prem / Спеціалізація',
    // "N+" reads as "N і більше", which governs genitive plural ("модулів").
    pathStep6Mod: `${onPrem}+ ${UK_MODULE_LOWER.many}`,

    whereTitle: 'З чого почати',
    whereYouAre: 'Ви...',
    whereStart: 'Починайте тут',
    whereRows: [
      ['Ніколи не користувалися терміналом', 'Від нуля до терміналу (починайте тут!)', '/uk/prerequisites/zero-to-terminal/'],
      ['Новачок у контейнерах/K8s', 'Передумови', '/uk/prerequisites/'],
      ['Хочете сертифікацію адміністратора K8s', 'CKA', '/uk/k8s/cka/'],
      ['Хочете сертифікацію розробника K8s', 'CKAD', '/uk/k8s/ckad/'],
      ['Хочете сертифікацію з безпеки K8s', 'CKS', '/uk/k8s/cks/'],
      ['Початкова сертифікація K8s', 'KCNA або KCSA', '/uk/k8s/kcna/'],
      ['Платформний інженер', 'Навчальний шлях CNPE', '/uk/k8s/cnpe/'],
      ['Мультихмарний Kubernetes', 'Хмарний трек (AWS, GCP, Azure)', '/uk/cloud/'],
      ['Потрібна AI-грамотність з нуля', 'AI', '/ai/'],
      ['Будуєте AI-системи або local-first ML-проєкти', 'AI/ML Engineering', '/ai-ml-engineering/'],
      ['Запуск K8s на bare metal', 'Трек On-Premises', '/uk/on-premises/'],
      ['Вже сертифіковані, хочете глибини', 'Платформна інженерія', '/uk/platform/'],
    ],

    philTitle: 'Філософія',
    philBody: "<strong>Теорія перед практикою.</strong> Не можна діагностувати те, чого не розумієш. <strong>Принципи важливіші за інструменти.</strong> Інструменти змінюються — фундамент залишається. <strong>Без зубріння.</strong> Документація K8s доступна під час іспитів — ми вчимо навігації, а не запам'ятовуванню YAML.",
    philBody2: 'KubeDojo — безкоштовний, з відкритим кодом, текстовий. Для симуляції іспитів використовуйте <a href="https://killer.sh">killer.sh</a>. Для інтерактивних лабораторій — <a href="https://killercoda.com">killercoda.com</a>.',

    contribTitle: 'Як долучитися',
    contribBody: 'Ми вітаємо практичні вправи, історії з продакшну, глибокі огляди інструментів та виправлення помилок. Відкрийте issue для обговорення перед великими PR, дотримуйтесь структури модулів та перевіряйте всі команди й YAML перед надсиланням.',

    dedTitle: '🇺🇦 Присвята',
    dedBody1: "Цей проєкт присвячений українським IT-інженерам, які віддали життя, захищаючи Батьківщину. Вони були розробниками, DevOps-інженерами, системними адміністраторами. Вони будували системи, писали код, підтримували інфраструктуру. Коли прийшла війна, вони залишили клавіатури й узяли до рук зброю.",
    dedBody2: 'Їхній код живе далі. Їхня жертва не забута. Слава Україні.',
    dedPoemTitle: 'Заповіт',
    dedPoemAuthor: 'Тарас Шевченко, 1845',
    dedPoem: `Як умру, то поховайте<br/>
Мене на могилі,<br/>
Серед степу широкого,<br/>
На Вкраїні милій,<br/>
Щоб лани широкополі,<br/>
І Дніпро, і кручі<br/>
Було видно, було чути,<br/>
Як реве ревучий.<br/><br/>
Як понесе з України<br/>
У синєє море<br/>
Кров ворожу... отоді я<br/>
І лани і гори —<br/>
Все покину і полину<br/>
До самого Бога<br/>
Молитися... а до того<br/>
Я не знаю Бога.<br/><br/>
Поховайте та вставайте,<br/>
Кайдани порвіте<br/>
І вражою злою кров'ю<br/>
Волю окропіте.<br/>
І мене в сем'ї великій,<br/>
В сем'ї вольній, новій,<br/>
Не забудьте пом'янути<br/>
Незлим тихим словом.`,

    footerText: 'KubeDojo — Безкоштовна, всеосяжна хмарна освіта.',
    footerChangelog: 'Журнал змін',
    footerProgress: 'Мій прогрес',
    licenseText: 'Матеріали: CC BY-SA 4.0. Код: MIT. Вільне використання, поширення та адаптація.',
    quoteText: '"У доджо кожен починає як білий пояс. Головне — приходити на тренування."',
  },
  };

  return byLocale[locale];
}
