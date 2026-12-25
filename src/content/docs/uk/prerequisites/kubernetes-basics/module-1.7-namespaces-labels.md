---
title: "Модуль 1.7: Простори імен і мітки"
slug: uk/prerequisites/kubernetes-basics/module-1.7-namespaces-labels
revision_pending: false
sidebar:
  order: 8
en_commit: "0c53acac4f096f2a53f030bbe09956e3d8d0efd9"
en_file: "src/content/docs/prerequisites/kubernetes-basics/module-1.7-namespaces-labels.md"
---
> **Складність**: `[MEDIUM]`
>
> **Час на виконання**: 65–95 хвилин (орієнтовна оцінка)
>
> **Передумови**: [Модуль 1.1: Ваш перший кластер](/uk/prerequisites/kubernetes-basics/module-1.1-first-cluster/), [Модуль 1.4: Deployment](/uk/prerequisites/kubernetes-basics/module-1.4-deployments/) та [Модуль 1.5: Service](/uk/prerequisites/kubernetes-basics/module-1.5-services/). Інструменти для вправи перелічено в розділі [Підготовка](#підготовка).

---

## Що ви зможете робити

- Розподіляти робочі навантаження між просторами імен (namespace) і визначати, які ресурси залишаються на рівні кластера.
- Проєктувати мітки (label), за якими об'єкти Service, Deployment та операційні інструменти вибирають потрібні Pod'и.
- Порівнювати селектори (selector) на основі рівності й на основі множин та перевіряти ними Pod'и перед прибиранням.
- Налаштовувати об'єкти ResourceQuota й LimitRange, а потім діагностувати відхилення Pod'а на етапі допуску (admission).
- Вибирати між мітками та анотаціями (annotation) для метаданих, які використовують контролери, інструменти білінгу або люди.

## Чому цей модуль важливий

**Гіпотетичний сценарій.** Навантажувальне тестування для проміжного середовища (staging) і сервіс оформлення замовлень із промислового середовища (production) працюють в одному кластері. Тест потрапляє в `default`, де немає квоти, і його Pod'и конкурують за CPU з Pod'ами оформлення замовлень. Під час діагностики запит за міткою повертає обидва робочі навантаження, бо в них спільна мітка `app=checkout`. Куди ви розмістили б навантажувальне тестування, які Pod'и має вибирати об'єкт Service оформлення замовлень і яка політика могла б відхилити тестовий Pod, що перевищує бюджет? Практична вправа відповідає на ці запитання на меншому прикладі.

## Простори імен задають область дії операцій API

Простір імен задає межі дії імен для об'єктів, прив'язаних до простору імен. Об'єкт Service з іменем `redis` може існувати водночас у `frontend` і в `backend`. У межах одного простору імен два об'єкти Service не можуть мати однакове ім'я. Об'єкти Pod, Service, Deployment, ConfigMap, Secret і Role належать до простору імен. Об'єкти Node, PersistentVolume та ClusterRole діють на рівні кластера. Об'єкт RoleBinding надає дозволи в межах власного простору імен, навіть коли посилається на ClusterRole. Об'єкт ClusterRoleBinding надає дозволи з ClusterRole на весь кластер.

```text
Cluster-scoped: Node worker-1, PersistentVolume reports
Namespace test: Pod client, Service redis, Role test-reader
Namespace prod: Pod api,    Service redis, Role prod-reader
```

Ці два об'єкти Service з іменем `redis` — окремі об'єкти API. Їхні Pod'и все одно можуть працювати на тому самому вузлі. Самі по собі простори імен не забезпечують мережевої ізоляції. Обмежити трафік Pod'ів може об'єкт NetworkPolicy, якщо мережева реалізація його підтримує. Контроль доступу на основі ролей (RBAC) визначає, які операції API можуть виконувати користувачі.

На старті Kubernetes створює простори імен `default`, `kube-system`, `kube-public` і `kube-node-lease`. Компоненти Kubernetes розміщують системні об'єкти в `kube-system`. За домовленістю `kube-public` доступний для читання навіть без автентифікації. Простір імен `kube-node-lease` містить об'єкти Lease, які відстежують сигнали активності (heartbeats) вузлів.

Коли `kubectl` використовує kubeconfig, контекст вибирає кластер, облікові дані та за потреби простір імен. Явно заданий прапорець простору імен перевизначає простір імен із контексту. Якщо в контексті простір імен не задано, береться `default`. Ця команда звертається до `team-frontend`, не змінюючи збереженого контексту.

```bash
kubectl get pods -n team-frontend
kubectl api-resources --namespaced=false -o name
```

Друга команда запитує, які типи ресурсів сервер надає на рівні кластера. Наприклад, у стандартному кластері вона виводить `nodes` і `namespaces`. Щоб дізнатися типи ресурсів у межах простору імен, скористайтеся прапорцем `--namespaced=true`.

**Порада.** Перш ніж змінювати щось у спільному кластері, визначте і контекст, і простір імен. Спочатку перегляньте потрібні об'єкти в цих межах, а вже потім видаляйте. Для попереднього перегляду й самої операції використовуйте той самий контекст, простір імен і селектор.

**Передбачте DNS-запит.** Pod у просторі імен `test` шукає `data`. Єдиний об'єкт Service з іменем `data` міститься в `prod`. Який простір імен використає короткий запит і яке ім'я явно вкаже на об'єкт Service із промислового середовища?

<details>
<summary>Перевірте ім'я Service</summary>

Короткий запит спочатку шукає у власному просторі імен Pod'а. Ім'я `data.prod` визначає об'єкт Service в іншому просторі імен за звичайним списком пошуку DNS Pod'а. Повне доменне ім'я — `data.prod.svc.cluster.local`, якщо домен кластера — `cluster.local`. Визначення імені в DNS і мережева досяжність — це дві окремі перевірки.

</details>

Через список пошуку DNS Pod'а простір імен, названий як публічний домен верхнього рівня, може перекриватися з іменами в публічному DNS. Kubernetes радить обмежити коло тих, хто може створювати простори імен, і уникати таких назв.

## Мітки описують ідентичність, а селектори визначають належність

Мітка — це рядкова пара «ключ — значення» в метаданих об'єкта. Селектор відбирає об'єкти за їхніми мітками. Об'єкт Deployment описує шаблон Pod'а з мітками. Його об'єкт ReplicaSet використовує селектор, щоб знаходити підлеглі Pod'и, а об'єкт Service із селектором бере відповідні Pod'и зі свого простору імен як кінцеві точки. Pod, створений наново з того самого шаблону, отримує ті самі мітки.

Ключ мітки складається з необов'язкового префікса DNS-піддомену та обов'язкової назви, розділених скісною рискою. Префікси `kubernetes.io/` і `k8s.io/` зарезервовано для компонентів Kubernetes. Автоматизовані компоненти, що додають мітки до користувацьких об'єктів, повинні використовувати префікс. Беріть значення на кшталт `"true"` у лапки, щоб парсер YAML прочитав його як рядок.

Сегмент назви й непорожнє значення можуть містити щонайбільше по 63 символи. Кожен починається й закінчується літерою або цифрою, а всередині може також містити дефіси, підкреслення й крапки. Необов'язковий префікс має довжину не більш як 253 символи. Адреса електронної пошти містить `@`, а цей символ не входить до дозволених у значенні мітки.

У цьому показовому прикладі метадані Pod'а для обробника платежів задають окремі мітки для ідентичності, рівня, середовища й випуску. Завдяки цьому запит може фільтрувати один вимір без розбору імені Pod'а. Мітки з префіксом `app.kubernetes.io/` дотримуються рекомендованих у Kubernetes угод щодо метаданих застосунків.

```yaml
metadata:
  name: payment-processor-v2
  namespace: team-backend
  labels:
    app.kubernetes.io/name: payment-processor
    app.kubernetes.io/version: "2.1.4"
    tier: backend
    environment: production
    release: "true"
```

### Вибір форми селектора

| Вимога | Селектор у командному рядку | З чим збігається |
| :--- | :--- | :--- |
| Рівність | `environment=production` | Ключ існує і має значення `production`. |
| Нерівність | `tier!=frontend` | Значення відмінне від `frontend` або ключ відсутній. |
| Належність до множини | `environment in (production,staging)` | Одне з перелічених значень для цього ключа. |
| Виключення з множини | `tier notin (cache)` | Значення поза списком або відсутній ключ. |
| Наявність або відсутність | `release` або `!release` | Ключ існує або відсутній відповідно. |

Оператори `=` і `==` обидва перевіряють рівність. Вимоги, розділені комами, об'єднуються через логічне І (AND). Мова селекторів не має загального оператора АБО (OR) між різними ключами. Перший приклад вимагає збігу обох міток. Другий вибирає робочі навантаження з міткою випуску та виключає рівень кешу.

```bash
kubectl get pods -n team-backend -l app.kubernetes.io/name=payment-processor,environment=production
kubectl get pods -n team-backend -l 'tier notin (cache),release'
```

**Передбачте випадок без ключа.** Pod має мітку `release=true`, але не має мітки `tier`. Чи потрапить він у другий запит? Напишіть селектор, який також вимагає наявності ключа рівня.

<details>
<summary>Перевірте три вимоги</summary>

Умова `tier notin (cache)` збігається з відсутнім ключем, а `release` — із наявним. Додайте окрему вимогу `tier`: `tier,tier notin (cache),release`.

</details>

Селектор об'єкта Service — це словник (map). Збігтися мають усі перелічені пари «ключ — значення». Цей приклад вибирає лише Pod'и платежів із промислового середовища в просторі імен об'єкта Service. Порт 80 об'єкта Service зіставляється з портом 8080 його цільових Pod'ів.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: payment-svc
  namespace: team-backend
spec:
  selector:
    app.kubernetes.io/name: payment-processor
    environment: production
  ports:
  - protocol: TCP
    port: 80
    targetPort: 8080
```

Об'єкти Deployment і ReplicaSet використовують ширшу структуру селектора з полями `matchLabels` і `matchExpressions`. Об'єкт Deployment вимагає, щоб його селектор збігався з мітками шаблону Pod'а. Після створення цей селектор стає незмінним. Наведений фрагмент вимагає назву платіжного застосунку, одне з дозволених середовищ і мітку випуску. Показані мітки шаблону задовольняють усі три вимоги.

У `matchExpressions` оператори множин записуються як `In` і `NotIn` та вимагають щонайменше одного значення для кожного з них. Оператори `Exists` і `DoesNotExist` не приймають жодних значень.

```yaml
spec:
  selector:
    matchLabels:
      app.kubernetes.io/name: payment-processor
    matchExpressions:
    - {key: environment, operator: In, values: [production, staging]}
    - {key: release, operator: Exists}
  template:
    metadata:
      labels:
        app.kubernetes.io/name: payment-processor
        environment: production
        release: "true"
```

**Порада.** Давайте контролерам стабільні мітки ідентичності. Додайте окрему мітку версії для запитів під час оновлення (rollout). Додавайте версію в селектор об'єкта Service лише тоді, коли Service має обмежити список цільових Pod'ів саме цією версією.

Об'єкт Service із селектором лише `app=web` може охоплювати готові Pod'и з `version=v1` і готові Pod'и з `version=v2`. Якщо додати до селектора `version=v1`, Service більше не вибиратиме Pod'и версії v2. Кількість кінцевих точок описує склад учасників, але не встановлює відсоток запитів.

У модулі 1.5 об'єкти EndpointSlice використовувалися для перегляду цільових Pod'ів об'єкта Service. Kubernetes позначає кожен зріз (slice) міткою `kubernetes.io/service-name`, щоб клієнти могли знайти всі зрізи одного Service. У вправі кінцева точка вважається підтверджено готовою, коли має адресу та явне значення `ready=true`. API допускає не задане значення готовності, тому це спостереження свідомо вужче за загальну семантику готовності в API.

Зміна мітки може вплинути на те, чи підходить запущений Pod для об'єкта Service. Команда `kubectl label` встановлює пару «ключ — значення», замінює наявне значення з прапорцем `--overwrite` або вилучає ключ за допомогою дефіса в кінці. У вправі окрема мітка випуску додається до окремого канаркового Pod'а й виводиться як стовпець. Зміна мітки, якою користується ReplicaSet об'єкта Deployment, також може вплинути на склад його Pod'ів.

## Анотації зберігають контекст для об'єкта, який ви вже знайшли

І мітки, і анотації містяться в метаданих об'єкта. Селектори міток читають лише мітки. Анотації прикріплюють відомості на кшталт ідентифікатора збірки, інструкції з експлуатації (runbook) або налаштувань конкретного інструменту, не беручи участі у виборі за мітками. І ключі, і значення анотацій — це рядки.

```yaml
metadata:
  name: reporting-job
  namespace: team-backend
  labels:
    app: reporting
    team: analytics
    cost-center: finance-ops
  annotations:
    build.example.com/commit: "3f2a9c1e7b4d"
    ops.example.com/runbook: "https://example.com/runbooks/reporting"
```

Із цими показовими метаданими на Pod'і селектор `team=analytics` знайде його. Якщо перенести `team` в анотації, той самий селектор його пропустить. Інструмент усе одно зможе прочитати анотацію commit після того, як знайде Pod. Звіт про витрати зможе групувати Pod'и за `cost-center`, якщо інструмент білінгу читає цю мітку.

Команда `kubectl annotate` додає анотацію у форматі «ключ — значення» до наявного об'єкта. У вправі зчитується анотація відомого канаркового Pod'а й перевіряється, чи зможе запит за мітками знайти те саме значення.

**Порада.** Кожна мітка має слугувати для вибору або групування. Зберігайте значення в анотаціях, якщо воно потрібне інструменту чи оператору лише після того, як об'єкт уже знайдено. Для анотацій конкретного інструменту використовуйте його власний префікс.

## Об'єкти LimitRange задають типові значення, а ResourceQuota рахують підсумки

Запит CPU враховується в розрахунках планувальника під час розміщення. Kubernetes забезпечує ліміт CPU за допомогою пригальмовування (throttling). Квота CPU простору імен обмежує сукупні запити або ліміти в просторі імен залежно від ключів квоти. Вона не резервує CPU на вузлі.

Ядро може завершити контейнер, якщо той перевищить свій ліміт пам'яті. Окремо kubelet може витіснити Pod, коли на вузлі бракує пам'яті. Перший випадок стосується ліміту контейнера, а другий — доступної пам'яті на вузлі.

Об'єкт ResourceQuota може відстежувати запитані обчислювальні ресурси, ліміти й кількість об'єктів. Якщо запит на створення Pod'а перевищує квоту, API-сервер відхиляє його з помилкою заборони (forbidden) ще до того, як планувальник зможе розмістити цей Pod. Допуск — це етап, на якому API-сервер перевіряє або змінює запит перед збереженням об'єкта.

Для налаштувань CPU рівня контейнера в цьому уроці квота `requests.cpu` вимагає запиту CPU на кожному контейнері, а квота `limits.cpu` — ліміту CPU. Якщо ви вкажете лише ліміт і жоден інший механізм не підставить запит, Kubernetes візьме значення ліміту як запит. Сам по собі запит не задає ліміту.

Об'єкт LimitRange із `type: Container` може підставляти відсутні запити й ліміти контейнерів і не дозволяє виходити за встановлені межі. Його типові значення спрацьовують до того, як перевірка ResourceQuota врахує Pod. Якщо ви задасте запит CPU `300m` і не вкажете ліміту, з типовим лімітом `200m` такий запит буде недійсним, бо він перевищує ліміт.

Наприклад, якщо запит CPU контейнера не задано, об'єкт LimitRange бере для нього `500m`, а квота простору імен дозволяє сумарно `4` ядра CPU в запитах. Сім Pod'ів з одним контейнером і цим типовим значенням займають `3500m`. Восьмий доводить суму до `4000m` і вміщується, якщо іншого споживання немає та решта перевірок допуску завершилися успішно. Дев'ятий перевищує цей бюджет. Типові значення LimitRange застосовуються до нових Pod'ів. Додавання LimitRange не змінює наявних Pod'ів.

Запит на створення Deployment може виконатися успішно, навіть якщо квоти бракує, щоб ReplicaSet створив усі його Pod'и. Спроба контролера може породити подію Event `FailedCreate`. Відхилений Pod не має статусу планування, який можна було б переглянути.

**Порада.** Якщо під час оновлення створено менше Pod'ів, ніж запитано, спершу перевірте, чи не повідомляє ReplicaSet про помилку створення, перш ніж досліджувати планування. У разі відмови через квоту порівняйте використані (used) й граничні (hard) значення квоти із запитами та лімітами пропонованого Pod'а. Якщо Pod уже існує й перебуває в стані Pending, прочитайте його події: вони покажуть, що відбувалося під час планування.

Додайте прапорець `--show-events=true`, щоб вивести події Event, навіть коли селектор збігається з кількома об'єктами ReplicaSet.

```bash
kubectl describe replicaset -n team-backend -l app.kubernetes.io/name=payment-processor --show-events=true
```

## Чи знали ви?

- Kubernetes автоматично додає до кожного простору імен незмінну мітку `kubernetes.io/metadata.name`. Політика може вибирати простір імен за цією міткою.
- Видалення простору імен відбувається асинхронно. Kubernetes видаляє ресурси в просторі імен і чекає на фіналізатори (finalizers) — ключі, які утримують об'єкт у черзі на видалення, доки не виконаються умови прибирання. Простір імен, який очікує на фіналізацію, може залишатися у стані `Terminating`.

## Типові помилки

| Що ви бачите | Що це пояснює |
| :--- | :--- |
| Об'єкт з'являється в іншому середовищі, ніж ви планували. | Команда без явного простору імен може успадкувати його з контексту kubeconfig. |
| Фільтр за міткою не знаходить Pod, хоча в його YAML є ключ team. | Якщо ключ міститься в анотаціях, селектор міток не може з ним збігтися. |
| API Deployment відхиляє зміну його селектора. | Селектор наявного об'єкта Deployment є незмінним. |
| Об'єкт Service має чотири кінцеві точки, але кількість запитів на Pod'ах різниться. | Сам лише набір придатних кінцевих точок не визначає розподілу запитів. |

## Тест

<details>
<summary>Розробник може видаляти Pod'и в обох просторах імен для платежів. Які прив'язки можуть це пояснити?</summary>

Об'єкт ClusterRoleBinding може надавати право видаляти Pod'и в усіх просторах імен. Доступ до обох просторів імен може також пояснювати окремий об'єкт RoleBinding у кожному з них. Сам лише RoleBinding у `payments-dev` не дає права на видалення в `payments-prod`.

**Порада.** Перевірте правила й суб'єкти чинних дозволів в обох просторах імен.

</details>

<details>
<summary>Перед прибиранням вам потрібно перевірити в промисловому середовищі лише рівні frontend і cache. Який селектор ви виберете — на основі рівності чи на основі множин?</summary>

Запит на основі множин, наприклад `kubectl get pods -n production -l 'tier in (frontend,cache)' --show-labels`, вибирає два дозволені значення рівня в `production`. Вимога рівності може збігатися лише з одним значенням. Вимога `in` виключає Pod без мітки рівня, бо потребує цього ключа й одного зі значень.

**Порада.** Перегляньте результат у потрібному контексті та просторі імен.

</details>

<details>
<summary>Контролеру сповіщень потрібна контактна адреса після того, як він знайшов об'єкт Deployment. Оператори ніколи не фільтрують об'єкти Deployment за цією адресою. Де її розмістити?</summary>

**Порада.** Запишіть адресу в анотацію з префіксом інструменту. Контролер читає метадані вже знайденого об'єкта Deployment, а селектор міток не читає значень анотацій.

</details>

<details>
<summary>У просторі імен запроваджують об'єкт LimitRange із типовим лімітом CPU, тоді як наявні Pod'и не мають лімітів CPU. Які Pod'и отримають типове значення?</summary>

Типове значення отримають нові Pod'и, у яких відповідний ліміт не задано. Специфікація наявного Pod'а залишиться без змін. Після зміни шаблону Deployment можуть з'явитися нові Pod'и на заміну, і під час створення вони проходитимуть допуск.

</details>

## Практична вправа: Бюджет простору імен і канарковий випуск

Команда оформлення замовлень хоче додати канарковий випуск до наявного об'єкта Service. Створіть простір імен для цього прикладу, використайте той самий образ nginx для обох випусків і позначте дві версії їхніми мітками. Перевірте три стани: лише стабільний випуск, обидва випуски разом і стабільний випуск після звуження селектора Service. У тому самому просторі імен простежте за відхиленим запитом на створення Pod'а.

### Підготовка

**Знімок інструментів і образів, грудень 2026 року.** У цій вправі використовуються Bash, локальний Docker, kind v0.33.0 і клієнт kubectl для Kubernetes v1.37. Підготовка перевіряє версії, бере закріплений образ kind для Kubernetes v1.37.0 і фіксує образ nginx за дайджестом.

**Порада.** Відкрийте окремий термінал Bash. Виберіть контекст Docker із локальним сокетом Unix і не задавайте змінної `DOCKER_HOST`. Не закривайте термінал до прибирання. Якщо команда несподівано завершиться помилкою, зупиніться й прочитайте повідомлення, перш ніж продовжувати.

Підготовка створює тимчасовий кластер kind, приватний файл kubeconfig і простір імен `namespace-lab`. Вона виводить ім'я кластера та робочий каталог. Допоміжна функція `ns_lab` надсилає запити до явно заданого контексту й простору імен через цей kubeconfig. Підготовка не змінює вашого звичайного kubeconfig і поточного контексту.

<details>
<summary>Команди підготовки</summary>

```bash
ns_docker_endpoint() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before using this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

ns_lab() {
  [[ -n ${NS_NODE:-} && -s $NS_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$NS_CONFIG" --context "kind-$NS_CLUSTER" --namespace namespace-lab "$@"
}

ns_setup() {
  local clusters suffix client server
  [[ -z ${NS_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  ns_docker_endpoint || return 1
  NS_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $NS_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -E '^Client Version: v1\.37\.' <<<"$client" || return 1
  NS_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-ns.XXXXXXXX") || return 1
  suffix=$(printf '%s' "${NS_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  NS_CLUSTER=kb-ns-$suffix
  NS_CONFIG=$NS_DIR/kubeconfig
  NS_IMAGE=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$NS_CLUSTER" "$NS_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$NS_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$NS_CLUSTER" \
    --kubeconfig "$NS_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  NS_NODE=$(docker inspect --type container --format '{{.Id}}' "$NS_CLUSTER-control-plane") || return 1
  [[ $NS_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  server=$(ns_lab version) || return 1
  grep -x 'Server Version: v1.37.0' <<<"$server" || return 1
  ns_lab create namespace namespace-lab
}

ns_setup
```

</details>

Очікуйте побачити версії клієнта й сервера та рядок `namespace/namespace-lab created`.

**Порада.** Якщо підготовка завершиться помилкою після виведення імені кластера та робочого каталогу, збережіть обидві назви й спробуйте виконати прибирання. Якщо ви не можете перевірити, чи це справді кластер вашої вправи, попросіть власника кінцевої точки Docker його розпізнати.

### Завдання 1. Підтвердьте область дії простору імен і задайте його бюджет

Знайдіть сам простір імен в API рівня кластера й прочитайте його вбудовану мітку імені.

```bash
ns_lab api-resources --namespaced=false -o name &&
  ns_lab get namespace namespace-lab --show-labels
```

Очікуйте побачити `namespaces` серед типів ресурсів рівня кластера та мітку `kubernetes.io/metadata.name=namespace-lab` на просторі імен.

Задайте типовий запит CPU на контейнер `100m` і ліміт `200m`. Задайте бюджет простору імен: `400m` у запитах CPU та `800m` у лімітах CPU. Передбачте, скільки однакових Pod'ів з одним контейнером вміститься, якщо жодні інші Pod'и не витрачають бюджет.

<details>
<summary>Підказка для обох політик</summary>

Шукайте типовий ліміт і типовий запит в об'єкті LimitRange. Граничні значення в об'єкті ResourceQuota читайте як загальні підсумки для простору імен.

</details>

<details>
<summary>Застосуйте й перевірте політики</summary>

```bash
ns_lab apply -f - <<'YAML' &&
apiVersion: v1
kind: LimitRange
metadata:
  name: cpu-guardrails
spec:
  limits:
  - type: Container
    defaultRequest:
      cpu: "100m"
    default:
      cpu: "200m"
    max:
      cpu: "500m"
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: alpha-budget
spec:
  hard:
    requests.cpu: "400m"
    limits.cpu: "800m"
YAML
  ns_lab wait --for=jsonpath='{.status.hard.requests\.cpu}'=400m resourcequota/alpha-budget --timeout=45s &&
  ns_lab describe limitrange cpu-guardrails &&
  ns_lab describe quota alpha-budget
```

До створення Deployment очікуйте нульового використаного значення для обох позицій квоти. У бюджет вміщується рівно чотири контейнери з типовими значеннями. Команда очікування перевіряє, що статус квоти вже містить бюджет запитів, перш ніж створювати Pod'и.

</details>

### Завдання 2. Розгорніть і перевірте стабільний випуск

Запустіть три готові Pod'и з мітками `app=web` і `version=v1`. Не вказуйте ресурсів CPU в шаблоні Deployment. Порівняйте значення на Pod'ах із типовими й обчисліть використану квоту простору імен після оновлення.

<details>
<summary>Підказка для перевірки типових значень</summary>

Прочитайте ресурси з Pod'а, який створив ReplicaSet. Типові значення LimitRange застосовуються під час допуску Pod'а.

</details>

<details>
<summary>Розгорніть Pod'и й перевірте їхні налаштування CPU</summary>

```bash
ns_lab apply -f - <<YAML &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-v1
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
      version: v1
  template:
    metadata:
      labels:
        app: web
        version: v1
    spec:
      containers:
      - name: nginx
        image: $NS_IMAGE
        ports:
        - containerPort: 80
        readinessProbe:
          httpGet:
            path: /
            port: 80
YAML
  ns_lab rollout status deployment/web-v1 --timeout=120s &&
  ns_lab get pods -l app=web,version=v1 --show-labels &&
  ns_lab get pods -l app=web,version=v1 -o 'custom-columns=NAME:.metadata.name,REQUEST:.spec.containers[0].resources.requests.cpu,LIMIT:.spec.containers[0].resources.limits.cpu' &&
  ns_lab describe quota alpha-budget
```

Очікуйте три рядки Pod'ів, кожен із запитом `100m` і лімітом `200m`. Квота показує `300m` використаних запитів CPU та `600m` лімітів CPU.

</details>

### Завдання 3. Відкрийте обидва випуски через один селектор Service

Створіть `web-svc` на порту 80. Вибирайте за міткою, яка буде спільною для стабільних Pod'ів та канаркового Pod'а. Запишіть імена готових цільових Pod'ів перед створенням канаркового Pod'а.

<details>
<summary>Підказка для перевірки складу учасників</summary>

Порівняйте селектор Service зі стабільними мітками. В об'єктах EndpointSlice ім'я Service записано як мітка на кожному зрізі. Порівняйте унікальні імена готових кінцевих точок, які мають адресу, з іменами вибраних Pod'ів.

</details>

<details>
<summary>Застосуйте Service і порівняйте готові кінцеві точки</summary>

```bash
ns_ready_endpoints() {
  ns_lab get endpointslices -l kubernetes.io/service-name=web-svc --request-timeout=5s \
    -o go-template='{{range .items}}{{range .endpoints}}{{if and .conditions.ready .addresses}}{{.targetRef.name}}{{"\t"}}{{range .addresses}}{{.}}{{" "}}{{end}}{{"\n"}}{{end}}{{end}}{{end}}'
}

ns_wait_endpoints() {
  local expected actual rows attempt
  [[ -n $1 ]] || { echo 'No expected Pod names recorded.' >&2; return 1; }
  expected=$(LC_ALL=C sort -u <<<"$1") || return 1
  for ((attempt=0; attempt<30; attempt++)); do
    rows=$(ns_ready_endpoints) || return 1
    actual=$(cut -f 1 <<<"$rows" | LC_ALL=C sort -u) || return 1
    if [[ $actual == "$expected" ]]; then
      printf 'Ready endpoints match:\n%s\n' "$rows"
      return 0
    fi
    sleep 1
  done
  printf 'Endpoint names did not converge. Last ready rows:\n%s\n' "$rows" >&2
  return 1
}

ns_lab apply -f - <<'YAML' &&
apiVersion: v1
kind: Service
metadata:
  name: web-svc
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 80
YAML
  NS_STABLE=$(ns_lab get pods -l app=web,version=v1 -o go-template='{{range .items}}{{.metadata.name}}{{"\n"}}{{end}}') &&
  ns_wait_endpoints "$NS_STABLE" &&
  ns_lab get endpointslices -l kubernetes.io/service-name=web-svc
```

API може повернути кілька об'єктів EndpointSlice для одного Service. Порівняйте імена готових кінцевих точок з усіх зрізів із трьома іменами стабільних Pod'ів із завдання 2.

**Порада.** Якщо спливе час очікування, порівняйте останні рядки з мітками та готовністю Pod'ів, перш ніж продовжувати.

</details>

### Завдання 4. Додайте канарковий Pod і спробуйте створити один зайвий

Створіть один Pod із мітками `app=web` і `version=v2`. Передбачте набір готових цільових Pod'ів об'єкта Service. Потім, коли канарковий Pod запуститься, спробуйте створити ще один Pod без явно заданих ресурсів. Передбачте, на якому етапі він зазнає невдачі й чи з'явиться у списку Pod'ів.

<details>
<summary>Підказка для обох передбачень</summary>

Прочитайте фактичний селектор Service, а потім додайте значення CPU одного контейнера до використаної квоти від стабільного оновлення та канаркового Pod'а.

</details>

<details>
<summary>Застосуйте канарковий Pod і перевірте кінцеві точки та квоту</summary>

```bash
ns_lab apply -f - <<YAML &&
apiVersion: v1
kind: Pod
metadata:
  name: web-v2-canary
  labels:
    app: web
    version: v2
spec:
  containers:
  - name: nginx
    image: $NS_IMAGE
    ports:
    - containerPort: 80
    readinessProbe:
      httpGet:
        path: /
        port: 80
YAML
  ns_lab wait --for=condition=Ready pod/web-v2-canary --timeout=120s &&
  ns_lab get pods -l 'app=web,version in (v1,v2)' --show-labels &&
  NS_BOTH="$NS_STABLE"$'\n'web-v2-canary &&
  ns_wait_endpoints "$NS_BOTH" &&
  ns_lab describe quota alpha-budget
```

Селектор і досі вимагає лише `app=web`. Перевірте, що в списку готових кінцевих точок є три стабільні Pod'и та `web-v2-canary`. Чотири Pod'и з одним контейнером і типовими значеннями займають `400m` у запитах і `800m` у лімітах. Порівняйте ці підсумки з використаними значеннями квоти.

```bash
ns_lab run over-budget --image="$NS_IMAGE" --restart=Never
```

Очікуйте помилку `Forbidden` із текстом `exceeded quota: alpha-budget`. П'ятому Pod'у знадобилося б ще `100m` запиту та `200m` ліміту. Механізм допуску відхиляє його ще до планування. Переконайтеся, що Pod'а немає. Ця перевірка відсутності виводить підтвердження лише тоді, коли запит до API виконується успішно й не знаходить Pod'а.

```bash
NS_EXTRA=$(ns_lab get pod over-budget --ignore-not-found -o name) &&
  [[ -z $NS_EXTRA ]] && echo 'No over-budget Pod was created'
```

</details>

### Завдання 5. Перевірте мітку та анотацію

Додайте мітку випуску для групування та примітку про збірку для інструменту, який уже знає канарковий Pod. Передбачте, що саме побачить селектор міток. Останнім запитом лише на читання перегляньте Pod'и канаркового випуску.

<details>
<summary>Запишіть обидва ключі й порівняйте два запити</summary>

```bash
ns_lab label pod web-v2-canary release=canary &&
  ns_lab annotate pod web-v2-canary build.example.com/notes=checkout-canary &&
  NS_NOTE=$(ns_lab get pod web-v2-canary -o jsonpath='{.metadata.annotations.build\.example\.com/notes}') &&
  printf 'Build annotation: %s\n' "$NS_NOTE" &&
  NS_MATCH=$(ns_lab get pods -l build.example.com/notes=checkout-canary -o name) &&
  [[ $NS_NOTE == checkout-canary && -z $NS_MATCH ]] &&
  echo 'The annotation did not match the label query' &&
  ns_lab get pods -l app=web,release=canary -L release
```

Читання через JSONPath звертається до анотації на вказаному Pod'і. Звірте її значення з `checkout-canary`. Переконайтеся, що запит за міткою для значення анотації не знайшов жодного Pod'а, а запит за випуском показує `web-v2-canary` зі значенням `canary` у стовпці випуску.

</details>

### Додаткове завдання. Звузьте й відновіть селектор Service

Передбачте імена готових кінцевих точок після додавання `version=v1` до селектора Service. Потім відновіть початковий селектор і переконайтеся, що UID об'єкта Service не змінився. UID ідентифікує об'єкт Service впродовж усіх цих змін.

<details>
<summary>Перевірте ідентичність Service та обидва набори кінцевих точок</summary>

```bash
NS_SERVICE_UID=$(ns_lab get service web-svc -o jsonpath='{.metadata.uid}') &&
  [[ -n $NS_SERVICE_UID ]] && printf 'Service UID recorded: %s\n' "$NS_SERVICE_UID" &&
  ns_lab patch service web-svc --type=merge -p '{"spec":{"selector":{"version":"v1"}}}' &&
  ns_wait_endpoints "$NS_STABLE" &&
  ns_lab patch service web-svc --type=merge -p '{"spec":{"selector":{"version":null}}}' &&
  ns_wait_endpoints "$NS_BOTH" &&
  NS_CURRENT_UID=$(ns_lab get service web-svc -o jsonpath='{.metadata.uid}') &&
  [[ -n $NS_SERVICE_UID && $NS_CURRENT_UID == "$NS_SERVICE_UID" ]] &&
  echo 'Service UID unchanged'
```

Оновлення JSON Merge Patch вилучає ключ `version`, коли його значення дорівнює `null`, і залишає `app=web` на місці. Порівняйте імена готових кінцевих точок до й після відновлення. Переконайтеся, що канарковий Pod повернувся до списку, а UID об'єкта Service залишився тим самим.

**Порада.** Якщо початковий запит UID завершиться помилкою, повторіть це читання, перш ніж змінювати селектор. Якщо після звуження селектора перевірка завершиться помилкою, огляньте поточний селектор і кінцеві точки, перш ніж повторювати спробу або переходити до прибирання.

</details>

### Прибирання

Перед видаленням кластера прибирання перевіряє демон Docker і записаний ідентифікатор вузла. Якщо кластера на цьому демоні вже немає, прибирання лише видаляє приватний kubeconfig і порожній робочий каталог.

**Порада.** Запускайте прибирання в тому самому терміналі. Якщо ідентичність не вдається перевірити, збережіть ім'я кластера й назву робочого каталогу для подальшого з'ясування.

```bash
ns_cleanup() {
  local clusters node
  [[ -n ${NS_DIR:-} && -n ${NS_CLUSTER:-} && -n ${NS_DOCKER_ID:-} ]] ||
    { echo 'No lab workspace recorded.' >&2; return 1; }
  ns_docker_endpoint || return 1
  if [[ $(docker info --format '{{.ID}}') != "$NS_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$NS_CLUSTER" <<<"$clusters"; then
    [[ -n ${NS_NODE:-} ]] || { echo 'Lab cluster exists without a recorded node ID.' >&2; return 1; }
    node=$(docker inspect --type container --format '{{.Id}}' "$NS_CLUSTER-control-plane") || return 1
    [[ $node == "$NS_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$NS_CLUSTER" --kubeconfig "$NS_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$NS_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  if [[ -e $NS_CONFIG ]]; then
    rm -- "$NS_CONFIG" || return 1
  fi
  rmdir -- "$NS_DIR" || return 1
  printf 'Lab cluster and workspace absent: %s\n' "$NS_CLUSTER"
  unset NS_DIR NS_CLUSTER NS_CONFIG NS_DOCKER_ID NS_NODE NS_IMAGE NS_STABLE NS_BOTH NS_EXTRA NS_NOTE NS_MATCH NS_SERVICE_UID NS_CURRENT_UID
}

ns_cleanup
```

Перш ніж закривати термінал, переконайтеся, що кластера для вправи й робочого каталогу більше немає.

### Перевірка на новому прикладі

Скористайтеся рішеннями щодо бюджету простору імен і метаданих із завдань 1, 4 та 5. Команда ділить кластер із промисловим середовищем. Її нічним завданням звітності потрібні окремий бюджет CPU, спосіб відфільтрувати всі Pod'и звітів і адреса інструкції з експлуатації на кожному Pod'і. Вирішіть, куди віднести кожну частину. Що покаже, що пакетний Pod відхилили ще до планування?

<details>
<summary>Перевірте план для робочого навантаження звітності</summary>

**Порада.** Виділіть для звітності окремий простір імен і застосуйте там об'єкт ResourceQuota. Додайте LimitRange, якщо Pod'ам звітів потрібні типові значення обчислювальних ресурсів. Дайте Pod'ам звітів спільну мітку, наприклад `app=reporting`, а адресу інструкції з експлуатації збережіть в анотації. У разі відмови через квоту шукайте помилку допуску від запиту на створення або події Event контролера робочого навантаження. Порівняйте її з використаними й граничними значеннями квоти.

</details>

### Критерії успіху

- [ ] Вправа працює у власному кластері та просторі імен через приватний kubeconfig.
- [ ] Простір імен відображається як тип ресурсу рівня кластера й має вбудовану мітку імені.
- [ ] Три стабільні Pod'и мають типовий запит і ліміт CPU, а квота фіксує їхні сумарні значення.
- [ ] Імена готових кінцевих точок змінюються зі стабільного набору на стабільні Pod'и разом із канарковим Pod'ом.
- [ ] Зайвий Pod зазнає невдачі на етапі допуску, а запит до API підтверджує його відсутність.
- [ ] Мітка випуску вибирає канарковий Pod. Читання анотації завершується успішно, тоді як запит за міткою для цієї анотації не повертає жодного Pod'а.
- [ ] У додатковому завданні набір готових кінцевих точок звужується й відновлюється, а UID об'єкта Service залишається незмінним.
- [ ] Прибирання підтверджує, що кластера для вправи й робочого каталогу немає.

## Джерела

- [Простори імен](https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/) та [kubeconfig](https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/)
- [RBAC у Kubernetes](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) та [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/)
- [DNS для Service та Pod'ів](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Мітки й селектори](https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/), [рекомендовані мітки](https://kubernetes.io/docs/concepts/overview/working-with-objects/common-labels/) та [анотації](https://kubernetes.io/docs/concepts/overview/working-with-objects/annotations/)
- [Об'єкти Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/), [Service](https://kubernetes.io/docs/concepts/services-networking/service/) та [EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [ResourceQuota](https://kubernetes.io/docs/concepts/policy/resource-quotas/) та [LimitRange](https://kubernetes.io/docs/concepts/policy/limit-range/)
- [Швидкий старт kind](https://kind.sigs.k8s.io/docs/user/quick-start/) та [випуск kind і образ вузла](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)
- [JSON Merge Patch](https://www.rfc-editor.org/rfc/rfc7396.txt) та [визначення скалярів у YAML](https://yaml.org/spec/1.2.2/#1032-tag-resolution)

## Наступний модуль

[Модуль 1.8: YAML для Kubernetes](/uk/prerequisites/kubernetes-basics/module-1.8-yaml-kubernetes/)
