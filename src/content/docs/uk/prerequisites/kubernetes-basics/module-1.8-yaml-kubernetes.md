---
title: "Модуль 1.8: YAML для Kubernetes"
slug: uk/prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes
sidebar:
  order: 9
revision_pending: false
en_commit: "de5ea07ce795048fae8b012e2fec081f292b4135"
en_file: "src/content/docs/prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes.md"
---
> **Складність**: `[MEDIUM]`
>
> **Час на виконання**: 60–90 хвилин, разом із вправою
>
> **Передумови**: Модулі 1.1–1.7: базові ресурси Kubernetes, Pod'и, об'єкти Service і Deployment, мітки (label) та робота з `kubectl`
>
> **Середовище для практики**: Для вправи потрібні Bash, Docker, kind і kubectl. Підготовка створює окремий кластер і приватний файл kubeconfig.

---

## Що ви зможете робити

Після цього модуля ви зможете:

1. **Складати** структурно правильні маніфести Kubernetes за допомогою скалярів (scalar), відображень (mapping), послідовностей (sequence), багаторядкових рядків і багатодокументних файлів YAML.
2. **Розбирати** спільні поля маніфестів Kubernetes (`apiVersion`, `kind` і `metadata`) та специфічні для ресурсу дані, як-от `spec` у Deployment чи `data` у ConfigMap, щоб пояснювати, як документи стають об'єктами API.
3. **Діагностувати** помилки синтаксису YAML, схеми та валідації типів, поєднуючи вивід пробного запуску (dry run), `kubectl explain` і прицільну перевірку вкладених шляхів маніфесту.
4. **Проєктувати** маніфести застосунків із кількома ресурсами, які поєднують об'єкти Deployment, Service і ConfigMap, змінні середовища, мітки, селектори (selector) та монтування томів.
5. **Порівнювати** клієнтську валідацію, серверну валідацію та перевірку змін через diff, щоб вибрати найбезпечніший крок перевірки перед застосуванням змін у промисловому середовищі (production).

## Чому цей модуль важливий

Гіпотетичний сценарій. Колега редагує Deployment і замінює `args: [verbose]` на `args: {mode: verbose}`. Обидві форми є дійсним YAML. API контейнера очікує для `args` список рядків, тому Kubernetes відхиляє нову форму до оновлення (rollout). У вправі ви простежите цю межу від файлу до API й діагностуєте невідповідність міток, яка може пройти валідацію.

## 1. Основи YAML для інфраструктури

Скаляр — це окреме значення, як-от `8080`, `true` або `"production"`. Відображення пов'язує унікальні ключі зі значеннями. Послідовність — це впорядкована колекція. У блоковому стилі пробіли задають вкладеність, а дефіс позначає кожен елемент послідовності.

```yaml
# This is a Mapping at the root level
server: nginx
port: 8080
is_active: true # Boolean scalar

# This is a Sequence (List) of scalars
allowed_origins:
  - https://example.com
  - https://api.example.com

# This is a Mapping containing a Sequence of Mappings
users:
  - name: alice
    role: admin
    permissions:
      - read
      - write
  - name: bob
    role: editor
    permissions:
      - read
```

Кореневе відображення має п'ять ключів. Перші три містять скаляри. `allowed_origins` містить послідовність рядків, а `users` — послідовність відображень. Усередині кожного відображення користувача `permissions` містить ще одну послідовність. Kubernetes використовує послідовності відображень для таких полів, як `containers`, `env` і `volumeMounts`.

У YAML для відступів використовують пробіли. Табуляція на початку рядка вмісту з відступом є недійсною. Відступ також має узгоджуватися з навколишнім блоком. Зміна відступу може змінити, до якого відображення чи послідовності належить значення.

**Порада.** Увімкніть показ пробільних символів у редакторі, коли відступи важко розрізнити.

Лапки можуть впливати на тип. У базовій схемі YAML `2` — це ціле число, а `"2"` — рядок. Перетворювач YAML, який використовує Kubernetes, може також інтерпретувати `yes` і `no` без лапок як логічні значення.

**Порада.** Коли поле очікує рядок, беріть у лапки значення, які мають вигляд чисел або логічних значень.

**Зупиніться й передбачте:** у наведеному вище блоці `users` — скільки елементів містить послідовність `users` і який тип даних зберігає `permissions`?

<details>
<summary>Перевірте своє передбачення</summary>

У послідовності є два елементи користувачів. Кожен із них — це відображення. `permissions` містить послідовність рядків усередині кожного відображення користувача.

</details>

### Багаторядкові рядки: оператори `|` і `>`

ConfigMap може містити вміст файлу конфігурації як рядок. Буквальний блоковий скаляр (`|`) зберігає розриви рядків. Згорнутий блоковий скаляр (`>`) замінює розриви між звичайними сусідніми рядками на пробіли. Для порожніх рядків і рядків із більшим відступом діють окремі правила згортання. Відступ вмісту блоку прибирається, а індикатори обрізання (chomping) керують кінцевими розривами рядків.

```yaml
# Result has two command lines.
setup_script: |
  printf 'Loading settings\n'
  printf 'Starting service\n'

# Result has one line of descriptive text.
description: >
  Settings for the inventory service
  in the staging namespace.
```

**Зупиніться й передбачте.** Що може статися, якщо Secret використовує `>` для сертифіката PEM у `stringData`?

<details>
<summary>Перевірте своє передбачення</summary>

`stringData` приймає рядкові дані для Secret. Згортання може змінити текст PEM, навіть якщо YAML успішно розбирається. RFC 7468 визначає межі PEM за рядками, а вимоги різних споживачів до формату різняться.

**Порада.** Використовуйте `|`, щоб зберегти рядкову структуру сертифіката. Якщо споживач відхиляє його, порівняйте декодоване значення із задуманим вхідним текстом.

</details>

## 2. Анатомія маніфесту Kubernetes

| Поле | Що зчитує Kubernetes |
| --- | --- |
| `apiVersion` | Група й версія API. `apps/v1` означає групу `apps`, версію `v1`. Базова група використовує `v1` для Pod'ів, об'єктів Service і ConfigMap. |
| `kind` | Тип об'єкта в межах версії API. `Deployment` належить до `apps/v1`. |
| `metadata` | Ім'я та, для ресурсів у просторі імен, простір імен ідентифікують об'єкт у межах типу ресурсу. За мітками можна робити вибірку. Анотації містять інші метадані для людей та інструментів. |
| Тіло ресурсу | Deployment використовує `spec`, щоб оголосити репліки, селектор і шаблон Pod'а. ConfigMap зберігає свій вміст у `data` та `binaryData`. |

Механізм виявлення API (API discovery) перелічує групи, версії та типи ресурсів, які обслуговує API-сервер. Kubectl використовує це виявлення, щоб зіставити групу, версію і тип із кінцевою точкою ресурсу. Неправильна пара, як-от `v1` і `Deployment`, може спричинити помилку до того, як клієнт надішле об'єкт. Власний ресурс (custom resource) має використовувати версію, яку обслуговує встановлений CustomResourceDefinition (CRD).

У Deployment шаблон Pod'а має власне поле `spec`. Якщо розмістити `image` безпосередньо в `spec` самого Deployment, файл може бути дійсним YAML, але поле образу контейнера має міститися в записі контейнера за шляхом `spec.template.spec.containers[]`.

Цей фрагмент показує вкладений шлях. Повний Deployment із селектором і відповідними мітками шаблону наведено у вправі.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
spec:
  template:
    spec:
      containers:
      - name: nginx
        image: nginx
```

**Зупиніться й передбачте:** ви створюєте ConfigMap — яке стандартне кореневе поле замінюється і як називається заміна?

<details>
<summary>Перевірте своє передбачення</summary>

ConfigMap не використовує поле `spec`, характерне для робочих навантажень. Він зберігає пари «ключ — значення» в `data` і, за потреби, у `binaryData`. Вам усе одно потрібні `apiVersion`, `kind` і `metadata`, бо API-сервер має знати, який об'єкт створюється і як його ідентифікувати.

</details>

## 3. Дослідження схеми за допомогою `kubectl explain`

`kubectl explain` зчитує опубліковану сервером схему OpenAPI й приймає шлях до поля, розділений крапками. Наприклад, `kubectl explain deployment.spec.template.spec.containers` переходить зі специфікації Deployment до шаблону Pod'а. Обране поле — це масив об'єктів контейнерів. У блоковому стилі YAML це означає один елемент послідовності на кожен контейнер із полем `image` усередині елемента.

Параметр `--recursive` виводить список назв і типів полів. Запит конкретного поля також повертає його опис. Кластер може публікувати схему й для власних ресурсів.

**Зупиніться й передбачте.** Чи має `nodeSelector` у Pod'і використовувати список міток, чи відображення ключів міток на значення?

<details>
<summary>Перевірте своє передбачення</summary>

`nodeSelector` — це відображення рядкових ключів на рядкові значення, як-от `disktype: ssd`. Кожна названа мітка має збігатися на обраному вузлі.

</details>

## 4. Типові патерни YAML у Kubernetes

Поле `env` контейнера — це послідовність відображень. Кожен запис має поле `name` і може задавати пряме значення `value` або посилання `valueFrom`. Посилання може вибирати ключ ConfigMap чи Secret, поле об'єкта або значення ресурсу контейнера. Цей приклад показує форму полів. Названий Secret — це приклад вхідних даних.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: env-demo
spec:
  containers:
  - name: my-app
    image: nginx:alpine
    env:                   # The 'env' field takes a Sequence (List)
      - name: DATABASE_URL # First item in the list, direct value
        value: "postgres://db:5432"
      - name: LOG_LEVEL    # Second item in the list
        value: "debug"
      - name: API_KEY      # Third item, value injected from a Secret
        valueFrom:
          secretKeyRef:
            name: app-secrets
            key: api-key
```

Кожен запис змінної середовища починається з дефіса на тому самому рівні відступу. Поле `valueFrom` із відступом належить до запису над ним. Якщо прибрати маркер елемента, поля можуть потрапити в попереднє відображення або спричинити синтаксичну помилку — залежно від решти відступів.

Послідовність `spec.volumes` на рівні Pod'а оголошує іменовані джерела томів. Послідовність `volumeMounts` кожного контейнера вказує шлях монтування для тому, який він використовує. У цьому прикладі `config-store` — це том, а `my-app-config` — ConfigMap, який надає його вміст.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: volume-demo
spec:
  containers:
  - name: app-container
    image: busybox
    command: ["sleep", "3600"]
    volumeMounts:          # Where does the container see the volume?
    - name: config-store   # Must match the volume name below exactly!
      mountPath: /etc/config
      readOnly: true
  volumes:                 # What is the actual volume backing this?
  - name: config-store     # The identifier
    configMap:             # The volume type (populates files from a ConfigMap)
      name: my-app-config
```

Поле `name` у монтуванні має збігатися з іменем тому в Pod'і. Невідповідність може розібратися як YAML, але не пройти валідацію API. Різні контейнери в одному Pod'і можуть монтувати різні підмножини його томів.

Service із селектором обирає Pod'и за мітками. Контролер EndpointSlice оновлює дані про цільові кінцеві точки, щойно змінюються відповідні Pod'и.

```yaml
# A Service looking for specific pods
apiVersion: v1
kind: Service
metadata:
  name: frontend-svc
spec:
  selector:              # Select Pods...
    app: frontend        # ...that have this exact label
    tier: web            # ...AND this exact label.
  ports:
  - port: 80
```

Щоб відповідати селектору, Pod повинен містити обидві мітки: `app: frontend` і `tier: web`. Pod із міткою `tier: ui` не потрапляє під цей селектор, навіть якщо його маніфест проходить валідацію. Відповідна кінцева точка все одно може залишатися неготовою.

Об'єкти EndpointSlice містять цільові адреси та умови готовності. Команда `kubectl get endpointslices -l kubernetes.io/service-name=frontend-svc -o yaml` вибирає об'єкти EndpointSlice для цього прикладу Service у поточному просторі імен.

## 5. Файли з кількома ресурсами

Потік YAML може містити кілька документів. Рядок із `---` починає наступний документ. ConfigMap, Deployment і Service можуть міститися в одному файлі, і кожен документ зберігає власні тип, ім'я та тіло.

Kubectl зчитує документи по черзі й застосовує їхні об'єкти окремо. Контролери узгоджують прийняті об'єкти асинхронно. Pod, який посилається на обов'язковий ConfigMap, не може запуститися, доки цього ConfigMap немає.

**Порада.** У невеликих наборах розміщуйте обов'язкові вхідні ресурси перед робочими навантаженнями. Після часткового збою перевірте, які об'єкти кластер прийняв.

## 6. Клієнтська та серверна валідація

Помилка розбору вказує на текст YAML. Помилка виявлення API може вказувати на пару `apiVersion` і `kind`. Помилка валідації поля може вказувати на невідоме поле, неправильний тип або інше обмеження схеми. Відмова на етапі допуску (admission) може вказувати на політику кластера. Після збереження об'єкта стан робочого навантаження та події дають свідчення про узгодження.

| Перевірка | Що вона показує |
| --- | --- |
| `kubectl apply --dry-run=client -f dojo-app.yaml` | Kubectl готує об'єкт локально. Він може звертатися до API-сервера по дані виявлення API або схему, але не надсилає об'єкт на серверну валідацію полів і контроль допуску. |
| `kubectl apply --dry-run=server -f dojo-app.yaml` | API-сервер виконує авторизацію, підставлення типових значень, валідацію та контроль допуску без збереження об'єкта. Якщо webhook допуску (admission webhook) не підтримує пробний запуск, запит може завершитися помилкою. |
| `kubectl diff -f dojo-app.yaml` | Kubectl використовує серверний пробний запуск, щоб порівняти наявний у кластері об'єкт із тим, яким він стане після застосування. Код завершення 0 означає відсутність змін, 1 — наявність змін, а більше значення — помилку. |

Сувора валідація полів може відхиляти невідомі або повторювані поля. Ключі відображення YAML мають бути унікальними. Список портів використовує один ключ `ports` із послідовністю записів портів.

**Порада.** Під час редагування використовуйте клієнтський пробний запуск для раннього зворотного зв'язку. Перед випуском запускайте серверний пробний запуск із налаштуваннями API та контролю допуску цільового кластера. Прочитайте вивід diff, щоб підтвердити запропоновані зміни, а після реального застосування перевірте стан робочого навантаження.

## Тест

<details>
<summary>Парсер маніфесту повідомляє про помилку YAML у рядку з <code>image</code>. Чому проблема може бути в попередньому рядку?</summary>

Парсер вказує місце, де виявив проблему. Через незакриту послідовність або рядок він може інакше зчитувати наступні рядки.

**Порада.** Перевірте навколишні відступи, лапки й маркери елементів, перш ніж змінювати значення образу.

</details>

<details>
<summary>Том на основі PVC і монтування в контейнері обидва мають поле <code>readOnly</code>. Яку область дії має кожен параметр?</summary>

Параметр джерела тому PVC може примусово перевести монтування цього тому в режим лише для читання. Поле `volumeMounts[].readOnly` контейнера стосується саме цього монтування.

**Порада.** Щоб побачити обидва поля в цільовій схемі, порівняйте `kubectl explain pod.spec.volumes.persistentVolumeClaim` і `kubectl explain pod.spec.containers.volumeMounts`.

</details>

<details>
<summary>Клієнт не може розпізнати дійсний документ YAML для власного ресурсу. Які поля допоможуть знайти причину?</summary>

Група й версія в `apiVersion` разом із `kind` визначають ресурс, який клієнт має виявити. Встановлений CRD повинен обслуговувати запитану версію.

</details>

<details>
<summary>Клієнтський пробний запуск проходить успішно. Справжній запит відхиляє політика допуску, яка вимагає мітку. Чому попередня перевірка цього не виявила?</summary>

Під час клієнтського пробного запуску об'єкт не доходить до контролю допуску. Під час серверного пробного запуску запит доходить до етапу контролю допуску, а об'єкт не зберігається.

**Порада.** Використовуйте серверний пробний запуск із потрібними налаштуваннями допуску, щоб виявити таку відмову до застосування змін.

</details>

<details>
<summary>Набір починається з Deployment і завершується потрібним йому ConfigMap. Чи доводить успішний запит щодо Deployment, що його Pod'и зможуть запуститися?</summary>

Pod'у, який використовує обов'язковий ConfigMap, потрібні ці дані для запуску. Успішний запит щодо Deployment показує, що API прийняв об'єкт Deployment.

**Порада.** Поставте ConfigMap першим, щоб потрібні дані вже могли існувати на момент запуску Pod'а.

</details>

## Практична вправа

Колега залишив вам маніфест для невеликого вебсервісу. Виправте версію API, тип скаляра та форму опису контейнера. Потім зберіть Deployment, його ConfigMap і Service в один файл. Перегляньте зміни заздалегідь і перевірте, які твердження все ще потребують підтвердження під час виконання. Підготовка створює лабораторний простір імен. Маніфести застосунку подаються в режимі пробного запуску.

У кожному завданні спочатку зробіть передбачення, а потім скористайтеся блоком команд, щоб перевірити відповідь. Перші два завдання містять навмисні помилки. Збережіть їхні повідомлення про помилки для порівняння.

### Підготовка

**Знімок версій інструментів, грудень 2026 року.** У цій вправі використано закріплену в репозиторії версію Kubernetes 1.37, образ вузла kind v0.33.0 для Kubernetes v1.37.0 та клієнт kubectl v1.37. Потрібні Bash і локальний Docker Engine. [Випуск kind і дайджест образу](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

**Порада.** Перевірте ці закріплені версії, перш ніж повторно запускати команди. Якщо команда несподівано завершилася помилкою, зупиніться на цьому кроці й прочитайте її повідомлення.

Почніть у новому терміналі Bash. Підготовка створює новий робочий каталог і кластер kind, перевіряє версії клієнта й сервера та створює простір імен `yaml-lab`. Файл kubeconfig зберігається в робочому каталозі. Кожен запит використовує цей файл, контекст і простір імен, не змінюючи ваш типовий контекст.

<details>
<summary>Команди підготовки</summary>

```bash
yaml_docker_endpoint() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

yaml_lab() {
  [[ -n ${YAML_NODE:-} && -s $YAML_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$YAML_CONFIG" --context "kind-$YAML_CLUSTER" --namespace yaml-lab "$@"
}

yaml_setup() {
  local clusters suffix client server
  [[ -z ${YAML_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  yaml_docker_endpoint || return 1
  YAML_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $YAML_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -E '^Client Version: v1\.37\.' <<<"$client" || return 1
  YAML_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-yaml.XXXXXXXX") || return 1
  suffix=$(printf '%s' "${YAML_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  YAML_CLUSTER=kb-yaml-$suffix
  YAML_CONFIG=$YAML_DIR/kubeconfig
  YAML_FILE=$YAML_DIR/dojo-app.yaml
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$YAML_CLUSTER" "$YAML_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$YAML_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$YAML_CLUSTER" \
    --kubeconfig "$YAML_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  YAML_NODE=$(docker inspect --type container --format '{{.Id}}' "$YAML_CLUSTER-control-plane") || return 1
  [[ $YAML_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  server=$(yaml_lab version) || return 1
  grep -x 'Server Version: v1.37.0' <<<"$server" || return 1
  yaml_lab create namespace yaml-lab || return 1
  YAML_READY=yes
}

yaml_check() {
  [[ ${YAML_READY:-} == yes ]] || { echo 'Complete Setup first.' >&2; return 1; }
  yaml_lab apply --dry-run=server --validate=strict -f "$YAML_FILE"
}

yaml_edit() {
  sed "$1" "$YAML_FILE" > "$YAML_DIR/edit.yaml" &&
    mv -- "$YAML_DIR/edit.yaml" "$YAML_FILE"
}

yaml_setup
```

</details>

Очікуйте виводу версій клієнта й сервера та створення простору імен `yaml-lab`. Функція `yaml_edit` перезаписує лише лабораторний маніфест. Ті самі правки можна внести в текстовому редакторі.

### Завдання 1. Визначте версію API

Початковий маніфест має дві помилки. Передбачте, яка з них завадить клієнту знайти кінцеву точку API.

<details>
<summary>Підказка 1. Визначте рівень</summary>

Щоб знайти кінцеву точку, клієнту потрібні тип об'єкта та версія.

</details>

<details>
<summary>Підказка 2. Знайдіть поля</summary>

**Порада.** Порівняйте початкові `apiVersion` і `kind` із фрагментом Deployment у розділі 2.

</details>

```bash
cat > "$YAML_FILE" <<'YAML'
apiVersion: v1
kind: Deployment
metadata:
  name: web-app
spec:
  replicas: "2"
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
        tier: qa
    spec:
      containers:
      - name: nginx
        image: nginx
YAML
yaml_check
```

<details>
<summary>Діагностика й виправлення</summary>

Перевірте, чи повідомляє помилка, що немає відповідності для `Deployment` у версії `v1`. Наступна команда змінює версію на `apps/v1`, щоб наступний пробний запуск дійшов до валідації типів цього ресурсу.

```bash
yaml_edit 's|^apiVersion: v1$|apiVersion: apps/v1|'
yaml_check
```

</details>

### Завдання 2. Порівняйте помилки розбору, типу та форми

Тепер сервер повідомляє про проблему з `replicas`. Знайдіть у схемі його тип і форму списку контейнерів. Що зміниться, якщо прибрати лапки навколо `"2"`? Що зміниться, якщо прибрати маркер елемента контейнера?

<details><summary>Підказка 1. Порівняйте типи</summary>Число в лапках — це рядок. Кожен контейнер потребує власного елемента послідовності.</details>
<details><summary>Підказка 2. Знайдіть список</summary>Маркер елемента контейнера має стояти в рядку з <code>name: nginx</code>.</details>

<details>
<summary>Пошук у схемі та перевірки</summary>

```bash
yaml_lab explain deployment.spec.replicas
yaml_lab explain deployment.spec.template.spec.containers
yaml_edit 's/^  replicas: "2"$/  replicas: 2/'
yaml_check
yaml_edit 's/^      - name: nginx$/        name: nginx/'
yaml_lab apply --dry-run=client -f "$YAML_FILE"
yaml_check
yaml_edit 's/^        name: nginx$/      - name: nginx/'
yaml_check
printf 'kind: [\n' | yaml_lab apply --dry-run=server -f -
```

Схема описує цілочислову кількість реплік і масив об'єктів контейнерів. Якщо прибрати дефіс, послідовність контейнерів перетворюється на відображення. Порівняйте результати пробного запуску після того, як ви приберете лапки з кількості реплік, видалите дефіс і відновите його. Коли дефіса немає, порівняйте клієнтський попередній перегляд із відповіддю сервера для того самого файлу. Остання команда передає в kubectl окремий фрагмент YAML із незакритою послідовністю. Перевірте, чи стосується помилка синтаксису YAML, чи поля Kubernetes.

**Порада.** Якщо в помилці згадано `replicas` і рядок — перевірте лапки. Якщо згадано `containers` і об'єкт — перевірте маркер послідовності.

</details>

### Завдання 3. Додайте Service

Додайте в кінець файлу окремий документ Service для порту 80. Шаблон Deployment використовує `app: web` і `tier: qa`. Передбачте, що станеться, якщо Service вибиратиме `tier: preview`.

<details><summary>Підказка 1. Порахуйте документи</summary>Service має власні тип, ім'я та тіло.</details>
<details><summary>Підказка 2. Простежте селектор</summary>Кожен запис селектора має збігатися з міткою на тому самому Pod'і.</details>

<details>
<summary>Маніфест Service і пробний запуск</summary>

```bash
cat >> "$YAML_FILE" <<'YAML'
---
apiVersion: v1
kind: Service
metadata:
  name: web-app-svc
spec:
  selector:
    app: web
    tier: preview
  ports:
  - port: 80
    targetPort: 80
YAML
yaml_check
```

Перевірте результат пробного запуску для кожного об'єкта. Селектор Service вимагає `tier: preview`, тоді як шаблон Pod'а задає `tier: qa`. Pod'и з цього шаблону не відповідають селектору.

</details>

### Завдання 4. Додайте вхідні дані й узгодьте селектор

Поставте першим ConfigMap з іменем `app-config`. Додайте в нього дворядкове значення `welcome-message`. Пошліться на цей ключ у змінній середовища та змонтуйте ConfigMap як файли. Оновіть селектор Service так, щоб він відповідав шаблону Pod'а.

<details><summary>Підказка 1. Збережіть два рядки</summary>Буквальний скаляр зберігає розриви між рядками повідомлення.</details>
<details><summary>Підказка 2. Простежте імена</summary>Ім'я ConfigMap вказують у джерелі тому. Обране ім'я тому вказують у монтуванні контейнера.</details>

<details>
<summary>Повний набір</summary>

```bash
cat > "$YAML_FILE" <<'YAML'
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  welcome-message: |
    Hello KubeDojo!
    The web service is ready to preview.
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
        tier: qa
    spec:
      containers:
      - name: nginx
        image: nginx
        env:
        - name: GREETING
          valueFrom:
            configMapKeyRef:
              name: app-config
              key: welcome-message
        volumeMounts:
        - name: welcome
          mountPath: /etc/dojo
          readOnly: true
      volumes:
      - name: welcome
        configMap:
          name: app-config
---
apiVersion: v1
kind: Service
metadata:
  name: web-app-svc
spec:
  selector:
    app: web
    tier: qa
  ports:
  - port: 80
    targetPort: 80
YAML
yaml_check
```

Перевірте, про які об'єкти повідомляє пробний запуск. І посилання змінної середовища, і джерело тому вказують `app-config`. Коли Pod запускається, том ConfigMap подає ключ як файл. Шаблон Pod'а й селектор Service тепер узгоджені. Серверний пробний запуск не зберігає об'єкти.

**Порада.** Якщо помилка монтування вказує на відсутній том, порівняйте `volumeMounts[].name` з іменами в `volumes`.

</details>

### Завдання 5. Порівняйте попередні перевірки

Запустіть клієнтський пробний запуск і diff для виправленого набору. Як обидві команди можуть успішно виконати свою роботу, якщо diff завершується з кодом 1?

<details><summary>Підказка 1. Порівняйте з фактичним станом</summary>Перевірте, які об'єкти застосунку існують у лабораторному просторі імен.</details>
<details><summary>Підказка 2. Прочитайте код завершення</summary>Команда diff використовує код 1, щоб показати наявність відмінностей.</details>

<details>
<summary>Команди та тлумачення результатів</summary>

```bash
yaml_lab apply --dry-run=client -f "$YAML_FILE"
YAML_DIFF_STATUS=0
yaml_lab diff -f "$YAML_FILE" || YAML_DIFF_STATUS=$?
printf 'diff exit: %s\n' "$YAML_DIFF_STATUS"
[[ $YAML_DIFF_STATUS == 1 ]]
yaml_lab get configmap/app-config deployment/web-app service/web-app-svc --ignore-not-found -o name
```

Знайдіть у виводі diff додавання ConfigMap і порівняйте код завершення з підказкою. За допомогою останньої команди `get` перевірте, чи існують якісь об'єкти застосунку. Ці попередні перевірки не відповідають на запитання, що буде під час роботи застосунку, зокрема чи запуститься контейнер і чи матиме Service готові кінцеві точки.

</details>

### Прибирання

Виконайте цей блок у тому самому терміналі Bash, у якому ви запускали підготовку. Занотуйте назви кластера та робочого каталогу з етапу підготовки.

**Порада.** Якщо під час прибирання виникне помилка, прочитайте повідомлення, перш ніж пробувати іншу команду очищення.

```bash
yaml_cleanup() {
  local clusters node file
  [[ -n ${YAML_DIR:-} && -n ${YAML_CLUSTER:-} && -n ${YAML_DOCKER_ID:-} ]] ||
    { echo 'No lab workspace recorded.' >&2; return 1; }
  yaml_docker_endpoint || return 1
  if [[ $(docker info --format '{{.ID}}') != "$YAML_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$YAML_CLUSTER" <<<"$clusters"; then
    [[ -n ${YAML_NODE:-} ]] || { echo 'Lab cluster exists without a recorded node ID.' >&2; return 1; }
    node=$(docker inspect --type container --format '{{.Id}}' "$YAML_CLUSTER-control-plane") || return 1
    [[ $node == "$YAML_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$YAML_CLUSTER" --kubeconfig "$YAML_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$YAML_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  for file in "$YAML_CONFIG" "$YAML_FILE" "$YAML_DIR/edit.yaml"; do
    if [[ -e $file ]]; then
      rm -- "$file" || return 1
    fi
  done
  rmdir -- "$YAML_DIR" || return 1
  printf 'Lab cluster and workspace absent: %s\n' "$YAML_CLUSTER"
  unset YAML_CLUSTER YAML_DIR YAML_CONFIG YAML_FILE YAML_NODE YAML_DOCKER_ID YAML_DIFF_STATUS YAML_READY
}

yaml_cleanup
```

Переконайтеся, що лабораторний кластер і його робочий каталог видалено.

### Перевірка на новому прикладі

Колега додає HTTP-пробу готовності й змінює селектор Service. Серверний пробний запуск проходить успішно, але після розгортання Service не має готових кінцевих точок. Де ви знайдете форму проби? За якими спостереженнями можна відрізнити невідповідність селектора від збою перевірки готовності?

<details>
<summary>Перевірте хід думок</summary>

Навіть кінцева точка, що відповідає селектору, може мати позначку неготової. Серверний пробний запуск цього не покаже: такі результати видно лише на запущеному робочому навантаженні.

**Порада.** Скористайтеся `kubectl explain pod.spec.containers.readinessProbe.httpGet`, щоб перевірити поля HTTP-проби. Після розгортання порівняйте селектор Service з фактичними мітками Pod'а, перевірте об'єкти EndpointSlice і готовність Pod'а.

</details>

### Контрольний список виконання вправи

- [ ] За повідомленням про помилку й `kubectl explain` відрізніть проблему синтаксису YAML від неправильного типу поля, форми опису контейнера чи версії API.
- [ ] Простежте посилання змінної середовища й тому до ConfigMap, а селектора Service — до шаблону Pod'а.
- [ ] Порівняйте клієнтську валідацію, серверну валідацію та diff. Підтвердьте, що після цих попередніх перевірок об'єкти застосунку не були створені.
- [ ] Підтвердьте, що лабораторний кластер і його робочий каталог видалено.

## Джерела

- [Специфікація YAML 1.2.2](https://yaml.org/spec/1.2.2/)
- [Текстове кодування PEM у RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)
- [Об'єкти Kubernetes](https://kubernetes.io/docs/concepts/overview/working-with-objects/)
- [Довідник API для Pod](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/)
- [Довідник API для Deployment](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/deployment-v1/)
- [Довідник API для Service](https://kubernetes.io/docs/reference/kubernetes-api/service-resources/service-v1/)
- [Налаштування Pod'ів за допомогою ConfigMap](https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/)
- [Об'єкти Service та EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Концепції API: пробний запуск і валідація полів](https://kubernetes.io/docs/reference/using-api/api-concepts/#dry-run)
- [kubectl explain](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_explain/)
- [kubectl apply](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/)
- [kubectl diff](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_diff/)

## Наступний модуль

Переходьте до [Модуля 1.1: Витоки Kubernetes і компроміси оркестрування](/uk/prerequisites/philosophy-design/module-1.1-why-kubernetes-won/).
