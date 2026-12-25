---
title: "Модуль 1.6: ConfigMap і Secret"
slug: uk/prerequisites/kubernetes-basics/module-1.6-configmaps-secrets
revision_pending: false
sidebar:
  order: 7
en_commit: "af54c1d55812b3a25f9fce69bdb03fee320153bb"
en_file: "src/content/docs/prerequisites/kubernetes-basics/module-1.6-configmaps-secrets.md"
---

> **Складність**: `[MEDIUM]`
>
> **Час на виконання**: 60–90 хвилин (орієнтовна оцінка для планування)
>
> **Передумови**: [Модуль 1.3: Pod'и](../module-1.3-pods/) та [Модуль 1.4: Deployment](../module-1.4-deployments/)

## Що ви зможете робити

- Проєктувати робоче навантаження, яке передає налаштування та облікові дані конкретного середовища без повторного складання образу контейнера.
- Передавати значення через змінні середовища, змонтовані файли та проєктовані томи (projected volumes). Передбачати, які зміни вимагають заміни Pod'ів.
- Діагностувати хибне кодування об'єкта Secret, відсутні ключі, невідповідність просторів імен, обмеження статичних Pod'ів і застарілі монтування `subPath`.
- Порівнювати захист, який забезпечують RBAC для Secret, шифрування збережених даних (encryption at rest) і KMS v2, із ризиком розголошення, що лишається в робочому навантаженні, яке використовує ці дані.
- Вирішувати, коли варто застосовувати незмінні об'єкти ConfigMap або Secret, і планувати оновлення із заміною на об'єкти з новими версіями в назві.

## Чому цей модуль важливий

Розгляньмо вебсервіс, образ якого вже працює в проміжному середовищі (staging). Промислове середовище (production) використовує іншу кінцеву точку бази даних та інші облікові дані. Під час інциденту рівень логування може змінитися. Якби доводилося щоразу наново збирати образ під кожне значення, випуск застосунку залежав би від зміни конфігурації. Pod може використовувати те саме посилання на образ, тоді як простір імен цього Pod'а передає інші налаштування.
<!-- incident-xref: uber-2022-hardcoded-creds -->

Об'єкт ConfigMap призначений для звичайних налаштувань, наприклад рівнів логування або текстових файлів конфігурації. Об'єкт Secret зберігає чутливі значення, як-от пароль, токен чи приватний ключ. Вирішальне питання — якою була б ціна розголошення. Кінцева точка сама по собі може розкривати відомості з обмеженим доступом, а публічний сертифікат і його приватний ключ мають різні вимоги до поводження. [Об'єкти ConfigMap](https://kubernetes.io/docs/concepts/configuration/configmap/) та [об'єкти Secret](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/secret-v1/) — це окремі об'єкти API.

**Порада.** Розділіть перевірку звичайних налаштувань і перевірку облікових даних на різні шляхи. Зберігайте однакові ключі об'єктів у різних середовищах, щоб той самий шаблон Pod'а міг використовувати імена зі свого простору імен. Перевіряйте, хто може читати облікові дані або зробити так, щоб робоче навантаження їх використало.

**Передбачте.** Змінилися облікові дані бази даних. Застосунок читає їх зі змінної середовища, яку наповнює об'єкт Secret. Що потрібно змінити: образ, Secret, Pod'и чи якусь їхню комбінацію?

<details>
<summary>Перевірте своє передбачення</summary>

**Порада.** Виконайте ротацію облікових даних у видавця, оновіть Secret і поступово замініть Pod'и, що використовують цей Secret. Наявний контейнер зберігає змінні середовища, які отримав під час запуску. Нові Pod'и можуть працювати з тим самим образом.

</details>

## Анатомія об'єктів і межі API

| Об'єкт | Поля | Призначення |
|---|---|---|
| ConfigMap | `data`, `binaryData` | Поле `data` зберігає рядки UTF-8, а `binaryData` подає двійкові значення в API у форматі base64. Один ключ може міститися лише в одному із цих полів. |
| Secret | `data`, `stringData` | JSON і YAML подають значення `data` у форматі base64. Поле `stringData` призначене лише для запису: API приймає через нього відкритий текст, об'єднує його з `data` і під час читання повертає лише `data`. Якщо ключ задано в обох полях, перевагу має `stringData`. |

Обсяг даних одного ConfigMap і розмір окремого Secret обмежено 1 MiB. `Opaque` — це загальний тип Secret. Kubernetes також визначає типи для окремих потреб, як-от TLS та автентифікація в реєстрі. Для Secret типу `kubernetes.io/tls` обов'язкові ключі `tls.crt` і `tls.key`. Тип описує очікувану структуру й призначення значення. Авторизація перевіряється окремо.

Звичайні посилання Pod'а на ConfigMap і Secret шукаються в просторі імен цього Pod'а. Статичним Pod'ом керує безпосередньо kubelet, і специфікація такого Pod'а не може посилатися на об'єкти API, як-от ConfigMap чи Secret. Перехід на статичний Pod не може усунути невідповідність просторів імен. Дивіться [обмеження статичних Pod'ів](https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/).

Якщо змінна середовища має обов'язкове посилання на об'єкт або ключ, якого немає, може виникнути помилка `CreateContainerConfigError`. Відсутнє обов'язкове джерело тому може завадити монтуванню й залишити Pod у стані очікування. Сам лише стан очікування Pod'а не визначає, якого саме посилання бракує.

Цей фрагмент конфігурації контейнера задає `optional: true` для посилання на ключ ConfigMap. Коли цих вхідних даних немає, kubelet пропускає цю змінну, і контейнер може запуститися, якщо решта вхідних даних контейнера доступні.

```yaml
env:
- name: MODE
  valueFrom:
    configMapKeyRef:
      name: app-config
      key: MODE
      optional: true
```

**Порада.** Залишайте вхідні дані обов'язковими, якщо застосунок не може працювати без них. Під час діагностики порівняйте простір імен Pod'а, ім'я в посиланні та ключ із самим об'єктом і пошукайте конкретну причину збою в подіях Pod'а. [Повторіть діагностику Pod'ів](../module-1.3-pods/#діагностика-збоїв-podа-без-вгадування).

## Створення об'єктів ConfigMap і Secret

Ці маніфести ілюструють обидва формати даних. Практична вправа створює власні об'єкти в одноразовому кластері.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: app-config
data:
  LOG_LEVEL: "debug"
  config.json: |
    {"cacheTtlSeconds": 3600}
```

Ключ `config.json` стає файлом, коли ConfigMap монтується як том. Літеральний блоковий скаляр YAML зберігає переноси рядків. Команда створення ConfigMap також приймає літеральні значення й файли. Якщо передати їй каталог, kubectl упаковує придатні звичайні файли з допустимими іменами ключів. Водночас kubectl пропускає каталоги й об'єкти файлової системи, які не є звичайними файлами, як-от символічні посилання. Дивіться [налаштування Pod'а для використання ConfigMap](https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/).

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: app-secret
type: Opaque
stringData:
  DB_PASS: "demo"
```

Під час читання Secret подає чотири байти синтетичного значення `demo` як `ZGVtbw==` у полі `data`. Обидва подання містять ті самі байти. Зайвий символ нового рядка змінює байти, які отримує споживач. Рядок відкритого тексту в полі `data` може бути відхилений як некоректно закодований base64 або розкодований у непередбачені байти, якщо він випадково виявиться коректним рядком base64. Дивіться [правила полів Secret](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/secret-v1/) та [RFC 4648, розділ 4](https://www.rfc-editor.org/rfc/rfc4648#section-4).

**Порада.** Використовуйте синтетичні дані, щоб опанувати обидва способи створення. Для справжніх облікових даних не допускайте потрапляння до Git і журналів значень, які можна відновити, зокрема й закодованих у base64. У [належних практиках роботи із Secret](https://kubernetes.io/docs/concepts/security/secrets-good-practices/) описано засоби контролю зберігання й доступу.

## Використання значень у Pod'ах

Контейнер може отримати один ключ через змінну середовища з явним посиланням на нього або імпортувати ключі групою через `envFrom`. Монтування томів подає значення як файли. Процес бачить звичайне середовище або інтерфейс файлової системи, якими він і так користується.

| Спосіб передавання | Коли вихідний об'єкт змінюється |
|---|---|
| `env` із `configMapKeyRef` чи `secretKeyRef`, або масовий імпорт через `envFrom` | Запущений контейнер зберігає значення, які отримав під час запуску. Створення нових контейнерів з оновленими вхідними даними передає їм нові значення. |
| Звичайний том ConfigMap або Secret | Kubelet з часом оновлює змонтовані файли. Час оновлення залежить від періоду синхронізації kubelet і поширення кешу. |
| Том ConfigMap, Secret або проєктований том, змонтований із `subPath` | Наявне монтування не отримує оновлень від вихідного об'єкта. |
| Проєктований том (projected volume) | Том поєднує кілька джерел в одному каталозі. Об'єкт ConfigMap, об'єкт Secret і запис downward API можуть надавати різні файли в цьому каталозі. Об'єкти, на які посилається том, залишаються окремими й мають бути в просторі імен Pod'а. |

**Порада.** Обирайте змінні середовища на старті для скалярних налаштувань, коли оновлення Pod'ів є прийнятним. Обирайте монтування каталогу, якщо застосунок читає структуровані файли або має підтримуваний механізм перечитування. Під час оновлення наживо перевіряйте файл і поведінку застосунку окремо. Якщо процес читає дані лише під час запуску, заплануйте оновлення Pod'ів.

### Розібраний приклад: винесення рівня логування та пароля за межі образу

Сервіс читає скалярні значення `LOG_LEVEL` і `DB_PASSWORD` під час запуску. Об'єкт ConfigMap зберігає `LOG_LEVEL`, а стабільний ключ об'єкта Secret має назву `DB_PASS`. Цей фрагмент конфігурації контейнера імпортує ConfigMap і зіставляє один ключ Secret з іменем, якого очікує процес.

```yaml
envFrom:
- configMapRef:
    name: app-config
env:
- name: DB_PASSWORD
  valueFrom:
    secretKeyRef:
      name: app-secret
      key: DB_PASS
```

Припустімо, що ConfigMap змінюється з `debug` на `info`, поки Pod працює. Читання ConfigMap показало б `info`. Читання середовища наявного контейнера все ще показало б `debug`. Замінний Pod із тим самим образом і посиланням отримав би `info` під час запуску. У практичній вправі об'єкт API й запущений контейнер перевіряються окремо.

Якщо інший споживач очікує один каталог, проєктований том може розмістити ключ `LOG_LEVEL` із ConfigMap за шляхом `log-level`, ключ `DB_PASS` із Secret — за шляхом `password`, а поле `metadata.name` з downward API — за шляхом `pod-name`. Кожне джерело використовує власний шлях у точці монтування. Практична вправа містить повний маніфест із трьома джерелами.

**Передбачте.** Об'єкт Secret змінився, але контейнер читає початкове значення з монтування `subPath`. Що можна виправити зараз і що варто було б змінити для наступної ротації?

<details>
<summary>Перевірте своє рішення щодо монтування</summary>

**Порада.** Замініть Pod, щоб нове монтування могло використовувати поточне значення. Якщо майбутні ротації спиратимуться на оновлення наживо, монтуйте каталог без `subPath` і перевірте, як споживач перечитує файл.

</details>

## Що захищає Secret?

| Рівень | Що він контролює |
|---|---|
| Авторизація API | Операції `get`, `list` і `watch` для Secret можуть розкривати вміст Secret. Дозвіл створювати робочі навантаження в тому самому просторі імен також може давати непрямий доступ до Secret. |
| Збережені дані API | За замовчуванням Kubernetes зберігає об'єкти Secret в etcd без шифрування. Адміністратор може налаштувати API-сервер для шифрування вибраних ресурсів під час зберігання. Провайдер KMS v2 використовує конвертне шифрування й зовнішню службу керування ключами. |
| Доставлення до контейнера | Об'єкт Secret надсилається на вузол, коли Pod на цьому вузлі потребує цього об'єкта Secret. Kubelet на Linux монтує дані Secret за допомогою `tmpfs`. На Windows змонтовані дані Secret записуються у сховище вузла. |
| Використання застосунком | Процес, який отримує значення, може його прочитати. Шифрування сховища не може захистити відкритий текст після авторизованого читання або завадити застосунку розкрити це значення в журналах. |

Рівні зберігання й доступу закривають різні ризики розголошення. Публічний маніфест зі справжнім значенням у `stringData` розкриває це значення ще до того, як воно потрапляє в кластер. Закодоване значення в полі `data` у маніфесті також можна відновити. Дивіться [належні практики роботи із Secret](https://kubernetes.io/docs/concepts/security/secrets-good-practices/), [шифрування збережених даних](https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/) і [провайдери KMS](https://kubernetes.io/docs/tasks/administer-cluster/kms-provider/).

Коли для ресурсу налаштовано шифрування, API-сервер шифрує його під час запису. Уже збережені об'єкти залишаються в попередньому форматі, доки їх не перезапишуть. Провайдер `identity` зберігає об'єкти без шифрування. Локальні провайдери, як-от `aescbc` і `aesgcm`, використовують ключ із конфігурації шифрування API-сервера. У документації Kubernetes зазначено, що ключ `aesgcm` потрібно ротувати кожні 200 000 записів.

**Порада.** Під час перегляду доступу перевіряйте як права на читання Secret, так і те, хто може створювати робочі навантаження в цьому просторі імен. Передавайте значення лише тим контейнерам, яким воно потрібне. Перевіряйте, як застосунок поводиться із цим значенням, зокрема які журнали він записує.

## Незмінність і стратегія оновлення

Параметр `immutable: true` забороняє змінювати дані ConfigMap чи Secret, і це налаштування не можна скасувати на цьому об'єкті. Щоб замінити дані під тим самим іменем, потрібно видалити об'єкт і створити його заново. Kubernetes може закривати спостереження за незмінними об'єктами ConfigMap, а kubelet не потрібно відстежувати незмінні об'єкти Secret. Це може зменшити навантаження на API-сервер у кластерах із великою кількістю таких монтувань. Наявні Pod'и можуть зберігати монтування на видалений об'єкт. Kubernetes рекомендує перестворити ці Pod'и під час заміни об'єкта.

**Порада.** Для стабільних спільних вхідних даних розгляньте нове ім'я об'єкта, як-от `app-config-v2`, і оновіть шаблон Pod'а в Deployment так, щоб він посилався на цей об'єкт. Зберігайте попередній об'єкт, доки він потрібен старим Pod'ам або дозволеному відкочуванню. Під час ротації облікових даних усе одно важливо відкликати старі облікові дані у видавця. Старий об'єкт Secret не показує, чи ще дійсні облікові дані, які в ньому містяться. [Повторіть оновлення Deployment](../module-1.4-deployments/#поступові-оновлення-й-відкочування).

## Чи знали ви?

- У звичайному монтуванні ConfigMap на Linux шлях кожного ключа веде через символічне посилання `..data`, яким керує kubelet. Kubelet публікує нові файли, перемикаючи це посилання на новий каталог. Натомість монтування `subPath` прив'язує безпосередньо цільовий файл, на який вказувало посилання, тому воно залишається прикріпленим до попереднього файлу.
- Необов'язковий том ConfigMap може спочатку бути порожнім і підхопити файли, якщо об'єкт створять пізніше. Необов'язковий ключ, вибраний через `items`, спершу може не мати відповідного файлу. Звичайний том може оновитися пізніше, тоді як змінна середовища, якої не було під час запуску, так і залишається відсутньою в цьому контейнері.

## Типові помилки й рішення

| Ситуація | Порада |
|---|---|
| Нове середовище, той самий застосунок | Залишайте дайджест образу незмінним і передавайте значення для конкретного середовища під тими самими ключами. |
| Відкочування ризикованої зміни | Помістіть нові дані в об'єкт із новим іменем і переведіть шаблон на цей об'єкт. Перш ніж обирати відкочування, перевірте, чи старий об'єкт і його облікові дані досі придатні до використання. |
| Один файл у наявному каталозі | Перевірте, чи підійде монтування каталогу за окремим шляхом. Монтування `subPath` зберігає решту початкового каталогу, але має зворотний бік: змонтований файл залишається застарілим. |
| Спільні облікові дані видно в журналах | Вважайте їх розголошеними. Виконайте ротацію у видавця й усуньте причину, через яку вони потрапляють у журнали. Саме лише перенесення в Secret цього не припинить. |

## Тест

Запишіть свою відповідь, перш ніж відкривати кожне пояснення.

<details>
<summary>Робоче навантаження використовує той самий образ контейнера в проміжному й промисловому середовищах. Обом середовищам потрібні різні налаштування та облікові дані. Що має бути в образі, а що змінюється залежно від простору імен?</summary>

**Порада.** Залиште застосунок в образі. Помістіть звичайні налаштування в ConfigMap, а облікові дані — в Secret у кожному просторі імен робочого навантаження. Зберігайте узгоджені імена ключів і об'єктів, щоб шаблон Pod'а міг використовувати ті самі посилання. Керуйте обліковими даними через шлях із контролем доступу.

</details>

<details>
<summary>Зараз потрібне налагоджувальне логування. Pod використовує envFrom, не має змонтованої конфігурації й запускається п'ять хвилин. Чи допоможе додавання монтування файлу уникнути цієї затримки запуску сьогодні?</summary>

Зміна ConfigMap не зачіпає середовище наявного контейнера. Додавання монтування тому вимагає нового Pod'а, навіть якщо образ залишається тим самим.

**Порада.** Зараз врахуйте в плані час, потрібний на запуск. Для майбутнього інциденту монтування каталогу в поєднанні з перевіреним механізмом перечитування файлу може дати змогу змінювати налаштування без заміни Pod'ів.

</details>

<details>
<summary>API прийняв об'єкт Secret, але сервіс не може пройти автентифікацію. Автор вставив незакодоване значення в поле data. Як можуть статися обидві події?</summary>

Деякі рядки відкритого тексту випадково виявляються коректним записом у base64. API може розкодувати такі рядки в байти, що відрізняються від задуманого значення. Поле `stringData` приймає відкритий текст на межі API. Поле `data` приймає закодоване подання потрібних байтів.

</details>

<details>
<summary>Pod і далі перебуває в стані очікування, а єдина копія його ConfigMap міститься в іншому просторі імен. Чи виправить це використання статичного Pod'а?</summary>

Звичайне посилання шукає об'єкт лише в просторі імен Pod'а. Статичний Pod узагалі не може посилатися на ConfigMap в API. Відсутнє налаштування потрібно передати в просторі імен Pod'а через його звичайне джерело конфігурації.

</details>

<details>
<summary>Кластер використовує KMS v2. Маніфест зі справжнім Secret з'являється в публічному репозиторії Git. Який захист не спрацював?</summary>

Шифрування збережених даних захищає вибрані дані API, збережені в etcd. Читачі репозиторію можуть відновити значення з маніфесту, бо Git перебуває поза межами цього захисту.

</details>

<details>
<summary>Відсутній обов'язковий ключ MODE. Чи відновить позначення посилання як необов'язкового роботу сервісу, який відмовляється запускатися без MODE?</summary>

Kubernetes може запустити контейнер без необов'язкових вхідних даних, але застосунку все одно потрібне це налаштування. Щоб виправити ситуацію, потрібно надати обов'язкове значення. Порівняйте це з необов'язковим налаштуванням, для якого застосунок може безпечно взяти типове значення.

</details>

<details>
<summary>Сотні Pod'ів спільно використовують ConfigMap, який змінюється раз на випуск. Інше налаштування потребує оновлення наживо. Які вхідні дані краще підходять для незмінного об'єкта?</summary>

**Порада.** Зробіть вхідні дані випуску незмінними, якщо застосунок може прийняти контрольоване оновлення Pod'ів. Kubelet може не відкривати спостереження за незмінними об'єктами ConfigMap. Змінюйте шаблон Pod'а так, щоб для кожного випуску він посилався на новий об'єкт, і зберігайте попередній, доки дозволено відкочування. Для налаштування, що змінюється наживо, використовуйте монтування каталогу зі змінного об'єкта, якщо застосунок має перевірений механізм перечитування.

</details>

## Практична вправа

Сервісу потрібно змінити рівень логування без повторного складання образу. Другий Pod очікує на відсутнє налаштування. Відновіть роботу другого Pod'а, порівняйте передавання через змінні середовища з передаванням через файли й поясніть, що результати говорять про синтетичні облікові дані. Протягом усієї вправи використовуйте лише чотирибайтовий заповнювач `demo`.

### Підготовка

**Порада.** Використовуйте один окремий термінал Bash. Оберіть контекст Docker із локальним Unix-сокетом і переконайтеся, що змінну `DOCKER_HOST` не задано під час цієї лабораторної роботи. Не закривайте цей термінал до прибирання. Якщо команда несподівано завершиться помилкою, прочитайте повідомлення про помилку й зупиніться на цьому кроці.

**Знімок інструментів і образів, грудень 2026 року.** У цій вправі використано зафіксовану в репозиторії навчальну версію Kubernetes v1.37. Для роботи потрібні Bash, Docker, kind v0.33.0 і клієнт kubectl v1.37. Підготовка перевіряє версії kind і kubectl та фіксує за дайджестом образ kind для Kubernetes v1.37.0 і образ BusyBox.

**Порада.** Перевірте ці зафіксовані версії інструментів і образів, перш ніж повторно використовувати підготовку поза цим уроком.

Підготовка виводить ім'я кластера та шлях до робочого каталогу. Вона записує ідентифікатори демона Docker і вузла для прибирання. Функція `cfg_lab` надсилає запити через приватний kubeconfig нового кластера з явно вказаним контекстом і простором імен. Лабораторна робота не перемикає ваш типовий контекст kubeconfig.

<details>
<summary>Команди підготовки</summary>

```bash
cfg_docker_endpoint() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before using this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

cfg_setup() {
  local clusters suffix client server
  [[ -z ${CFG_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  cfg_docker_endpoint || return 1
  CFG_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $CFG_DOCKER_ID ]] || return 1
  kind version | grep -E '^kind v0\.33\.0([[:space:]]|$)' || return 1
  client=$(command kubectl version --client) || return 1
  grep -E '^Client Version: v1\.37\.' <<<"$client" || return 1
  CFG_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-config.XXXXXXXX") || return 1
  suffix=$(printf '%s' "${CFG_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') || return 1
  CFG_CLUSTER=kb-config-$suffix
  CFG_CONFIG=$CFG_DIR/kubeconfig
  CFG_IMAGE=busybox:1.36.1@sha256:73aaf090f3d85aa34ee199857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$CFG_CLUSTER" "$CFG_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$CFG_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$CFG_CLUSTER" \
    --kubeconfig "$CFG_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  CFG_NODE=$(docker inspect --type container --format '{{.Id}}' "$CFG_CLUSTER-control-plane") || return 1
  [[ $CFG_NODE =~ ^[0-9a-f]{64}$ ]] || return 1
  server=$(cfg_lab version) || return 1
  grep -x 'Server Version: v1.37.0' <<<"$server" || return 1
  cfg_lab create namespace config-lab
}

cfg_lab() {
  [[ -n ${CFG_NODE:-} && -s $CFG_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$CFG_CONFIG" --context "kind-$CFG_CLUSTER" --namespace config-lab "$@"
}

cfg_setup
```

</details>

Очікуйте виводу версій клієнта й сервера та створення простору імен `config-lab`.

**Порада.** Якщо перевірка Docker завершилася невдачею, огляньте вибраний контекст. Якщо помилка сталася на пізнішому етапі підготовки, скористайтеся командами прибирання, щоб перевірити, чи існує кластер. Якщо його ім'я є у списку, а підготовка не записала ідентифікатор вузла, збережіть виведені імена й попросіть власника кінцевої точки Docker розпізнати цей кластер.

### Завдання 1. Створіть і огляньте вхідні дані

Створіть ConfigMap із параметром `LOG_LEVEL=debug` та Secret із чотирма байтами `demo` у ключі `DB_PASS`. Запустіть Pod, який імпортує цей ConfigMap і зіставляє ключ Secret зі змінною `DB_PASSWORD`. Передбачте, що міститиме YAML об'єкта Secret і що зможе прочитати контейнер. Pod має записувати в журнал лише нечутливий рівень логування.

<details>
<summary>Підказка щодо двох подань</summary>

**Порада.** Порівняйте дані на межі API із середовищем під час запуску. Огляньте рівно один синтетичний ключ Secret. Записуйте в журнал лише налаштування з ConfigMap.

</details>

<details>
<summary>Створення й перевірки</summary>

```bash
cfg_lab create configmap app-config --from-literal=LOG_LEVEL=debug
cfg_lab create secret generic app-secret --from-literal=DB_PASS=demo

cfg_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: config-test
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: test
    image: ${CFG_IMAGE}
    command: ['sh', '-c', 'printf "LOG_LEVEL=%s\\n" "\$LOG_LEVEL"; sleep 3600']
    envFrom:
    - configMapRef:
        name: app-config
    env:
    - name: DB_PASSWORD
      valueFrom:
        secretKeyRef:
          name: app-secret
          key: DB_PASS
YAML

cfg_lab wait --for=condition=Ready pod/config-test --timeout=90s
cfg_lab get configmap app-config -o yaml
CFG_ENCODED=$(cfg_lab get secret app-secret -o jsonpath='{.data.DB_PASS}')
printf '%s\n' "$CFG_ENCODED"
(set -o pipefail; printf '%s' "$CFG_ENCODED" | base64 -d | cmp -s - <(printf '%s' demo)) &&
  printf 'Decoded placeholder matches\n'
(set -o pipefail; cfg_lab exec config-test -- printenv DB_PASSWORD | cmp -s - <(printf '%s\n' demo)) &&
  printf 'Container placeholder matches\n'
cfg_lab logs config-test
```

</details>

Порівняйте закодоване значення з `ZGVtbw==`, перевірте наявність обох повідомлень про збіг заповнювача й занотуйте рівень логування зі стартового журналу. Якщо порівняння в контейнері завершилося успішно, контейнер прочитав чотири байти відкритого тексту. Шифрування сховища — це окрема перевірка.

**Порада.** Якщо будь-яке з порівнянь завершиться невдачею, перевірте ключ у посиланні та переконайтеся, що у вхідних даних немає зайвого символу нового рядка.

### Завдання 2. Продіагностуйте Pod у стані очікування

Другому Pod'у потрібен ключ `MODE`. Створіть цей Pod, перевірте, якого налаштування бракує, і виправте вхідні дані без заміни Pod'а. Збережіть UID Pod'а як підтвердження.

<details>
<summary>Хибні вхідні дані й діагностика</summary>

```bash
cfg_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: config-diagnosis
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: test
    image: ${CFG_IMAGE}
    command: ['sleep', '3600']
    env:
    - name: MODE
      valueFrom:
        configMapKeyRef:
          name: app-config
          key: MODE
YAML

CFG_DIAG_UID=$(cfg_lab get pod config-diagnosis -o jsonpath='{.metadata.uid}')
[[ -n $CFG_DIAG_UID ]] && printf 'Waiting Pod UID recorded\n'
cfg_lab wait --for=jsonpath='{.status.containerStatuses[0].state.waiting.reason}'=CreateContainerConfigError \
  pod/config-diagnosis --timeout=90s
cfg_lab get pod config-diagnosis -o jsonpath='{.status.containerStatuses[0].state.waiting.reason}{"\n"}'
cfg_lab get events --field-selector "involvedObject.uid=$CFG_DIAG_UID,reason=Failed" \
  -o custom-columns=MESSAGE:.message
cfg_lab get configmap app-config -o yaml
```

</details>

**Порада.** Пошукайте подію, у якій названо відсутній ключ `MODE`, а потім підтвердьте, що ConfigMap містить `LOG_LEVEL`, але не має `MODE`. Якщо подія вказує на проблему з образом, спершу розберіться з помилкою образу. Сама лише назва причини очікування може виникати з інших підстав. Порівняйте простір імен, ім'я об'єкта й обов'язковий ключ, перш ніж виправляти помилку.

<details>
<summary>Точкове виправлення й перевірки</summary>

```bash
cfg_lab patch configmap app-config --type=merge -p '{"data":{"MODE":"practice"}}'
cfg_lab wait --for=condition=Ready pod/config-diagnosis --timeout=120s
[[ $(cfg_lab get pod config-diagnosis -o jsonpath='{.metadata.uid}') == "$CFG_DIAG_UID" ]] &&
  printf 'Same Pod UID after repair\n'
cfg_lab exec config-diagnosis -- printenv MODE
```

</details>

Очікуйте рядків `Same Pod UID after repair` і `practice`. Початковий Pod запускається, щойно kubelet може знайти ключ. Якщо повідомлення про збіг немає, відновлення початкового Pod'а лишається непідтвердженим.

### Завдання 3. Порівняйте стан API із середовищем контейнера

Змініть рівень логування в ConfigMap на `info`. Передбачте значення в API й значення в поточному контейнері, перш ніж читати будь-яке з них. Залиште наявний Pod для цього порівняння.

<details>
<summary>Оновлення й порівняння</summary>

```bash
CFG_ENV_UID=$(cfg_lab get pod config-test -o jsonpath='{.metadata.uid}')
[[ -n $CFG_ENV_UID ]] && printf 'Pod UID recorded\n'
CFG_CONTAINER=$(cfg_lab get pod config-test -o jsonpath='{.status.containerStatuses[0].containerID}')
[[ -n $CFG_CONTAINER ]] && printf 'Container ID recorded\n'
cfg_lab patch configmap app-config --type=merge -p '{"data":{"LOG_LEVEL":"info"}}'
cfg_lab get configmap app-config -o jsonpath='{.data.LOG_LEVEL}{"\n"}'
cfg_lab exec config-test -- printenv LOG_LEVEL
[[ $(cfg_lab get pod config-test -o jsonpath='{.metadata.uid}') == "$CFG_ENV_UID" ]] &&
  printf 'Pod UID unchanged\n'
[[ $(cfg_lab get pod config-test -o jsonpath='{.status.containerStatuses[0].containerID}') == "$CFG_CONTAINER" ]] &&
  printf 'Container ID unchanged\n'
```

</details>

Очікуйте `info` з об'єкта та `debug` із контейнера. Повідомлення `Pod UID unchanged` і `Container ID unchanged` підтверджують, що перевірка стосується того самого контейнера. Стартові журнали показують лише те, що було записано тоді, під час запуску.

### Завдання 4. Прочитайте оновлення змонтованого файлу

Замініть `config-test` на Pod, який монтує весь ConfigMap у каталог `/etc/app-config`. Використайте той самий образ, а в описі тому й у записі про його монтування вкажіть те саме ім'я. Передбачте, що відбувається на рівні API, у змонтованому файлі та в застосунку, який читає свій файл один раз під час запуску.

<details>
<summary>Підказка щодо монтування</summary>

**Порада.** Для цього порівняння скористайтеся звичайним монтуванням каталогу. Із `subPath` очікуваного оновлення файлу не відбулося б. Сам лише стан готовності Pod'а (Ready) не говорить про те, що в нього змонтовано потрібні дані.

</details>

<details>
<summary>Змонтуйте ConfigMap і перевірте початковий файл</summary>

```bash
cfg_lab delete pod config-test --wait=true --timeout=90s
cfg_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: config-test
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: test
    image: ${CFG_IMAGE}
    command: ['sleep', '3600']
    volumeMounts:
    - name: settings
      mountPath: /etc/app-config
      readOnly: true
  volumes:
  - name: settings
    configMap:
      name: app-config
YAML

cfg_lab wait --for=condition=Ready pod/config-test --timeout=90s
CFG_FILE_UID=$(cfg_lab get pod config-test -o jsonpath='{.metadata.uid}')
[[ -n $CFG_FILE_UID && $CFG_FILE_UID != "$CFG_ENV_UID" ]] && printf 'Replacement Pod UID confirmed\n'
cfg_lab exec config-test -- cat /etc/app-config/LOG_LEVEL
cfg_lab exec config-test -- readlink /etc/app-config/LOG_LEVEL
```

</details>

Очікуйте повідомлення `Replacement Pod UID confirmed`, початкового значення у файлі `info` та цілі символічного посилання `..data/LOG_LEVEL`. Оновіть об'єкт до `trace` і порівняйте значення в API зі вмістом файлу, доки новий Pod зберігає свій UID. Обмежений цикл повідомить, якщо за відведену кількість зчитувань не вдасться зафіксувати оновлення файлу.

<details>
<summary>Перевірте поширення змін у тому самому Pod'і</summary>

```bash
cfg_observe_file() {
  local attempt value uid
  for ((attempt=1; attempt<=36; attempt++)); do
    value=$(cfg_lab exec config-test -- cat /etc/app-config/LOG_LEVEL) || return 1
    uid=$(cfg_lab get pod config-test -o jsonpath='{.metadata.uid}') || return 1
    [[ $uid == "$CFG_FILE_UID" ]] || { echo 'Pod identity changed.' >&2; return 1; }
    printf 'Read %s: file=%s\n' "$attempt" "$value"
    [[ $value == trace ]] && return 0
    sleep 5 || return 1
  done
  echo 'Inconclusive: mounted update not observed.' >&2
  return 1
}

cfg_lab patch configmap app-config --type=merge -p '{"data":{"LOG_LEVEL":"trace"}}'
cfg_lab get configmap app-config -o jsonpath='{.data.LOG_LEVEL}{"\n"}'
cfg_observe_file
```

</details>

Читання з API має показати `trace`. Читання файлу спочатку може показати будь-яке з двох значень. Пізніше значення `trace` з того самого Pod'а свідчить про доставлення оновленого файлу. Застосунок, який читає файл лише під час запуску, усе ще може використовувати `info`.

**Порада.** Якщо час спостереження спливе, огляньте джерело тому й підтвердьте, що відповідне монтування не містить `subPath`, перш ніж робити висновок.

### Завдання 5. Скомпонуйте один проєктований каталог

Спроєктуйте Pod для споживача, який очікує файли `log-level`, `password` і `pod-name` в одному каталозі. Назвіть джерело та ключ для кожного файлу, перш ніж порівнювати з маніфестом. Визначте, який файл ніколи не слід виводити в реальному робочому навантаженні.

<details>
<summary>Проєктований том і перевірки</summary>

```bash
cfg_lab apply -f - <<YAML
apiVersion: v1
kind: Pod
metadata:
  name: projection-demo
spec:
  terminationGracePeriodSeconds: 1
  containers:
  - name: demo
    image: ${CFG_IMAGE}
    command: ['sleep', '3600']
    volumeMounts:
    - name: settings
      mountPath: /etc/demo-settings
      readOnly: true
  volumes:
  - name: settings
    projected:
      sources:
      - configMap:
          name: app-config
          items:
          - key: LOG_LEVEL
            path: log-level
      - secret:
          name: app-secret
          items:
          - key: DB_PASS
            path: password
      - downwardAPI:
          items:
          - path: pod-name
            fieldRef:
              fieldPath: metadata.name
YAML

cfg_lab wait --for=condition=Ready pod/projection-demo --timeout=90s
cfg_lab exec projection-demo -- cat /etc/demo-settings/log-level
cfg_lab exec projection-demo -- cat /etc/demo-settings/pod-name
(set -o pipefail; cfg_lab exec projection-demo -- cat /etc/demo-settings/password | cmp -s - <(printf '%s' demo)) &&
  printf 'Projected placeholder matches\n'
```

</details>

Очікуйте рівня логування `trace`, імені `projection-demo` та повідомлення `Projected placeholder matches`. Це порівняння показує, що контейнер може читати файл із Secret, хоча джерела залишаються окремими об'єктами API.

### Прибирання

Прибирання перевіряє поточний демон Docker і порівнює ідентифікатор вузла, перш ніж видаляти кластер. Якщо кластера немає на записаному демоні, прибирання видаляє лише приватний kubeconfig і порожній робочий каталог.

**Порада.** Запускайте прибирання з того самого термінала. Якщо не вдається підтвердити, що це той самий демон Docker, або якщо кластер існує, але не вдається підтвердити, що це той самий вузол, зупиніться й збережіть імена кластера та робочого каталогу для подальшого розслідування.

```bash
cfg_cleanup() {
  local clusters node
  [[ -n ${CFG_DIR:-} && -n ${CFG_CLUSTER:-} && -n ${CFG_DOCKER_ID:-} ]] ||
    { echo 'No lab workspace recorded.' >&2; return 1; }
  cfg_docker_endpoint || return 1
  if [[ $(docker info --format '{{.ID}}') != "$CFG_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$CFG_CLUSTER" <<<"$clusters"; then
    [[ -n ${CFG_NODE:-} ]] || { echo 'Lab cluster exists without a recorded node ID.' >&2; return 1; }
    node=$(docker inspect --type container --format '{{.Id}}' "$CFG_CLUSTER-control-plane") || return 1
    [[ $node == "$CFG_NODE" ]] || { echo 'Lab node changed.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$CFG_CLUSTER" --kubeconfig "$CFG_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$CFG_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  if [[ -e $CFG_CONFIG ]]; then
    rm -- "$CFG_CONFIG" || return 1
  fi
  rmdir -- "$CFG_DIR" || return 1
  printf 'Lab cluster and workspace absent: %s\n' "$CFG_CLUSTER"
  unset CFG_CLUSTER CFG_DIR CFG_CONFIG CFG_NODE CFG_DOCKER_ID CFG_IMAGE CFG_DIAG_UID CFG_ENV_UID CFG_CONTAINER CFG_FILE_UID CFG_ENCODED
}

cfg_cleanup
```

Очікуйте повідомлення `Lab cluster and workspace absent`, перш ніж закривати термінал.

### Перевірка на новому прикладі

Скористайтеся відмінністю між доставленням файлу й переходом застосунку на нові дані із завдання 4.

Сервіс читає сертифікат зі змонтованого об'єкта Secret під час запуску. Видавець виконує ротацію сертифіката, і в точці монтування вже з'явився новий файл. Як відрізнити доставлення файлу від того, що застосунок справді перейшов на новий сертифікат? Що б ви змінили, якби сервіс мав продовжувати обслуговувати запити під час ротації?

<details>
<summary>Перевірте свій план ротації</summary>

**Порада.** Огляньте змонтований сертифікат, а потім виконайте перевірку на рівні застосунку, щоб побачити, який саме сертифікат пред'являє сервіс. Якщо застосунок не має перевіреного способу перечитування, заплануйте поступову заміну й перевірте роботу застосунку на нових Pod'ах. Зберігайте старі облікові дані лише протягом періоду одночасної дії, який дозволяють видавець і ваша політика ротації.

</details>

### Критерії успіху

- [ ] Синтетичний Secret закодовано в поданні API й доступно для читання потрібному контейнеру, тоді як стартовий журнал показує нечутливе налаштування.
- [ ] Відсутній ключ `MODE` виявлено за подією Event та об'єктом ConfigMap, і після виправлення той самий Pod переходить у стан готовності (Ready).
- [ ] Рівень логування в API змінюється, тоді як наявна змінна середовища в запущеному контейнері залишається без змін.
- [ ] Замінний Pod бачить файл із ConfigMap, а спостереження в тому самому Pod'і дає змогу відрізнити доставлення файлу від перечитування його застосунком.
- [ ] Проєктований каталог містить значення з ConfigMap, синтетичне значення із Secret та ім'я Pod'а.
- [ ] Розпізнаний навчальний кластер і його приватний робочий каталог видалено.

## Джерела

- Kubernetes: [ConfigMap](https://kubernetes.io/docs/concepts/configuration/configmap/), [довідник API для Secret](https://kubernetes.io/docs/reference/kubernetes-api/config-and-storage-resources/secret-v1/) та [налаштування ConfigMap](https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/).
- Kubernetes: [томи](https://kubernetes.io/docs/concepts/storage/volumes/), [проєктовані томи](https://kubernetes.io/docs/concepts/storage/projected-volumes/) і [downward API](https://kubernetes.io/docs/concepts/workloads/pods/downward-api/).
- Kubernetes: [належні практики роботи із Secret](https://kubernetes.io/docs/concepts/security/secrets-good-practices/), [RBAC](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) та [шифрування збережених даних](https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/).
- Kubernetes: [безпека вузлів Linux](https://kubernetes.io/docs/concepts/security/linux-security/) та [безпека вузлів Windows](https://kubernetes.io/docs/concepts/security/windows-security/).
- Kubernetes: [базові типи API](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/core/v1/types.go) та [пошук ключів у kubelet](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/kubelet/kubelet_pods.go).
- [Швидкий старт із kind](https://kind.sigs.k8s.io/docs/user/quick-start/) та [зафіксований випуск kind](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0).

## Наступний модуль

[Модуль 1.7: Простори імен і мітки](../module-1.7-namespaces-labels/) пояснює, як групувати об'єкти й вибирати їх за мітками.
