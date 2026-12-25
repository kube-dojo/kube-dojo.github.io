---
title: "Передумови"
sidebar:
  order: 1
  label: "Основи"
en_commit: "8258a5de0d1c75561fabcdf37799638ece660b50"
en_file: "src/content/docs/prerequisites/index.md"
---

**Почніть звідси — це основи для початківців, що ведуть до Kubernetes і роботи з платформами.**

Цей розділ охоплює термінал, контейнери, основи Kubernetes, декларативне мислення, Git і сучасні практики доставлення програмного забезпечення.

## Для кого цей розділ

- абсолютних початківців, яким потрібна справжня точка відліку

## Почніть звідси, якщо

- ви ще невпевнено працюєте з терміналом, SSH, файлами й пакетами

Цей рівень закладає спільну основу для подальших напрямів — скористайтеся ним, якщо ці теми для вас незнайомі.

> **Необов'язковий попередній огляд термінала:** ви можете заздалегідь переглянути наявний [посібник про те, як відкрити термінал і читати запрошення](zero-to-terminal/module-0.2-what-is-a-terminal/#відкриття-термінала-й-читання-запрошення), а також [вправу для першого сеансу в терміналі](zero-to-terminal/module-0.2-what-is-a-terminal/#практична-вправа-ваш-перший-сеанс-у-терміналі). Потім почніть розділ [«Від нуля до термінала»](zero-to-terminal/) з [Модуля 0.1](zero-to-terminal/module-0.1-what-is-a-computer/) і проходьте його послідовно — попередній огляд не замінює самих модулів. Перед вправами прочитайте [поради з підготовки до «Від нуля до термінала»](zero-to-terminal/#для-кого-цей-трек) та примітки кожного модуля щодо платформ і витрат там, де вони є.

---

## Основні розділи

### [Від нуля до термінала](zero-to-terminal/) — 11 модулів
Для абсолютних початківців. Опануйте основи роботи з комп'ютером і терміналом, а потім із командного рядка запустіть вебсервер, який віддаватиме сторінки сайту: локально або на хмарній віртуальній машині, якою вам дозволено користуватися.

| Модуль | Тема |
|--------|-------|
| 0.1 | [Що таке комп'ютер?](zero-to-terminal/module-0.1-what-is-a-computer/) |
| 0.2 | [Що таке термінал?](zero-to-terminal/module-0.2-what-is-a-terminal/) |
| 0.3 | [Перші команди в терміналі](zero-to-terminal/module-0.3-first-commands/) |
| 0.4 | [Файли та каталоги](zero-to-terminal/module-0.4-files-and-directories/) |
| 0.5 | [Редагування файлів](zero-to-terminal/module-0.5-editing-files/) |
| 0.6 | [Основи Git](zero-to-terminal/module-0.6-git-basics/) |
| 0.7 | [Що таке мережі?](zero-to-terminal/module-0.7-what-is-networking/) |
| 0.8 | [Сервери та SSH](zero-to-terminal/module-0.8-servers-and-ssh/) |
| 0.9 | [Програмне забезпечення та пакети](zero-to-terminal/module-0.9-software-and-packages/) |
| 0.10 | [Що таке хмара?](zero-to-terminal/module-0.10-what-is-the-cloud/) |
| 0.11 | [Ваш перший сервер](zero-to-terminal/module-0.11-your-first-server/) |

### [Cloud Native 101](cloud-native-101/) — 5 модулів
Контейнери, Docker, Kubernetes та екосистема cloud-native.

| Модуль | Тема |
|--------|-------|
| 1.1 | [Що таке контейнери?](cloud-native-101/module-1.1-what-are-containers/) |
| 1.2 | [Основи Docker](cloud-native-101/module-1.2-docker-fundamentals/) |
| 1.3 | [Що таке Kubernetes?](cloud-native-101/module-1.3-what-is-kubernetes/) |
| 1.4 | [Екосистема Cloud Native](cloud-native-101/module-1.4-cloud-native-ecosystem/) |
| 1.5 | [Від моноліту до мікросервісів](cloud-native-101/module-1.5-monolith-to-microservices/) |

### [Основи Kubernetes](kubernetes-basics/) — 8 модулів
Практичний вступний шлях до Kubernetes із `kubectl`, Pod'ами, об'єктами Deployment і Service, конфігурацією та YAML.

| Модуль | Тема |
|--------|-------|
| 1.1 | [Ваш перший кластер](kubernetes-basics/module-1.1-first-cluster/) |
| 1.2 | [Основи kubectl](kubernetes-basics/module-1.2-kubectl-basics/) |
| 1.3 | [Pod'и — атомарна одиниця](kubernetes-basics/module-1.3-pods/) |
| 1.4 | [Об'єкти Deployment — керування застосунками](kubernetes-basics/module-1.4-deployments/) |
| 1.5 | [Об'єкти Service — стабільна мережа](kubernetes-basics/module-1.5-services/) |
| 1.6 | [Об'єкти ConfigMap і Secret](kubernetes-basics/module-1.6-configmaps-secrets/) |
| 1.7 | [Простори імен і мітки](kubernetes-basics/module-1.7-namespaces-labels/) |
| 1.8 | [YAML для Kubernetes](kubernetes-basics/module-1.8-yaml-kubernetes/) |

### [Філософія та дизайн](philosophy-design/) — 4 модулі
Архітектурні рішення Kubernetes, планування навчання відповідно до мети й технологічні компроміси; оцініть цінність технології у власному контексті.

| Модуль | Тема |
|--------|-------|
| 1.1 | [Походження Kubernetes і компроміси оркестрування](philosophy-design/module-1.1-why-kubernetes-won/) |
| 1.2 | [Декларативний та імперативний підходи](philosophy-design/module-1.2-declarative-vs-imperative/) |
| 1.3 | [Сплануйте обсяг навчання за метою](philosophy-design/module-1.3-what-we-dont-cover/) |
| 1.4 | [Глухі кути — технології, які ми пропускаємо](philosophy-design/module-1.4-dead-ends/) |

### [Глибоке занурення в Git](git-deep-dive/) — 10 модулів
Дослідіть внутрішню будову Git, перебазування (rebase), відновлення, масштабування, співпрацю та міст до GitOps.

| Модуль | Тема |
|--------|-------|
| 1 | [Внутрішня будова Git](git-deep-dive/module-1-git-internals/) |
| 2 | [Поглиблене злиття](git-deep-dive/module-2-advanced-merging/) |
| 3 | [Інтерактивне перебазування](git-deep-dive/module-3-interactive-rebasing/) |
| 4 | [Скасування змін і відновлення](git-deep-dive/module-4-undo-recovery/) |
| 5 | [Робочі дерева (worktree) і відкладання змін (stash)](git-deep-dive/module-5-worktrees-stashing/) |
| 6 | [Діагностика й пошук](git-deep-dive/module-6-troubleshooting/) |
| 7 | [Віддалені репозиторії та PR](git-deep-dive/module-7-remotes-prs/) |
| 8 | [Sparse Checkout і LFS](git-deep-dive/module-8-scale/) |
| 9 | [Хуки (hooks) і Rerere](git-deep-dive/module-9-hooks-rerere/) |
| 10 | [Міст до GitOps](git-deep-dive/module-10-gitops-bridge/) |

### [Сучасний DevOps](modern-devops/) — 6 модулів
IaC, GitOps, CI/CD, спостережуваність (observability), платформна інженерія та DevSecOps.

| Модуль | Тема |
|--------|-------|
| 1.1 | [Інфраструктура як код](modern-devops/module-1.1-infrastructure-as-code/) |
| 1.2 | [GitOps](modern-devops/module-1.2-gitops/) |
| 1.3 | [Конвеєри CI/CD](modern-devops/module-1.3-cicd-pipelines/) |
| 1.4 | [Основи спостережуваності](modern-devops/module-1.4-observability/) |
| 1.5 | [Концепції платформної інженерії](modern-devops/module-1.5-platform-engineering/) |
| 1.6 | [Практики безпеки (DevSecOps)](modern-devops/module-1.6-devsecops/) |

---

## Пропонований маршрут

```text
Zero to Terminal
   |
   +--> Linux track (if you want deeper systems knowledge)
   |
Cloud Native 101
   |
Kubernetes Basics
   |
Philosophy & Design

Zero to Terminal
   |
Git Deep Dive
   |
Modern DevOps
```

Перед розділом «Сучасний DevOps» повторіть «Основи Kubernetes» — розгортання, об'єкти Service і маніфести.

Переходьте до [«Глибокого занурення в Git»](git-deep-dive/) після того, як упевнено опануєте базовий Git із розділу [«Від нуля до термінала»](zero-to-terminal/). Цей розділ не обов'язковий перед «Cloud Native 101» або «Основами Kubernetes»; навчальна програма рекомендує пройти його перед «Сучасним DevOps» із темами IaC, GitOps та CI/CD.

## Куди рухатися далі

- [Linux](../linux/) — для глибших знань про системи
- [Сертифікації Kubernetes](../k8s/) — для підготовки до сертифікації
- [Хмарні технології](../cloud/) — для вивчення основ конкретних хмарних провайдерів і керованого Kubernetes
- [On-Premises Kubernetes](../on-premises/) — для запуску Kubernetes на власному обладнанні
- [ШІ](../ai/) — для початкової грамотності у сфері ШІ та звичок роботи з ним
- [Інженерія AI/ML](../ai-ml-engineering/) — для побудови систем ШІ, локальних моделей або MLOps

Перед розділом [«Платформна інженерія»](../platform/) навчіться впевнено працювати з Kubernetes, діагностувати Linux, співпрацювати в Git і розуміти термінологію cloud-native. Скористайтеся його [контрольним переліком перед початком](../platform/#почніть-з-основ), щоб оцінити свою готовність.

Перевірте вхідні вимоги кожного напряму й оберіть основи, що відповідають вашій меті. Повний маршрут cloud-native — це пропозиція, а не вимога пройти всі 44 модулі перед кожним шляхом, зокрема й перед ШІ для початківців.
