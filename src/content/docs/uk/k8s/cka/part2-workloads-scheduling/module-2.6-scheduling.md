---
revision_pending: false
title: "Модуль 2.6: Планування"
slug: "uk/k8s/cka/part2-workloads-scheduling/module-2.6-scheduling"
sidebar:
  order: 7
en_commit: "2a50a6d4f65f0a90d983735df060415469187a9c"
en_file: "src/content/docs/k8s/cka/part2-workloads-scheduling/module-2.6-scheduling.md"
lab:
  id: cka-2.6-scheduling
  url: https://killercoda.com/kubedojo/scenario/cka-2.6-scheduling
  duration: "45 min"
  difficulty: advanced
  environment: kubernetes
---
> **Складність**: `[MEDIUM]`
>
> **Час на виконання**: 45–55 хвилин
>
> **Передумови**: [Модуль 2.1: Pod'и](../module-2.1-pods/) та [Модуль 2.5: Керування ресурсами](../module-2.5-resource-management/)

**Бракує часу?** Відпрацюйте цей модуль у коротких уроках по 3–5 хвилин у [Daily Dojo](/daily/#cka-module-2.6) (6 уроків, прогрес зберігається лише в браузері).

## Що ви зможете робити

- Створювати й перевіряти селектори вузлів (node selector), обов'язкову та бажану спорідненість вузлів (node affinity).
- Поєднувати обмеження вузла (taint) і допуск (toleration) із правилом вибору вузла для резервування пулу вузлів.
- Обирати між спорідненістю Pod'ів (pod affinity), неспорідненістю Pod'ів (pod anti-affinity) та обмеженнями топологічного розподілу (topology spread) для розміщення реплік.
- Діагностувати неприв'язаний Pod за його умовою планування, подіями та даними про вузли.

## Чому цей модуль важливий

Гіпотетичний сценарій: команда позначає мітками (label) три нові робочі вузли для сховища, а потім бачить, що репліки її бази даних перебувають у стані Pending. Один робочий вузол має обмеження без відповідного допуску. На двох інших уже працюють репліки, яких нові Pod'и мають уникати. Сам лише графік використання ресурсів не підкаже вам, який робочий вузол відповідає правилам розміщення цього Pod'а.

Цей урок орієнтований на іспитове середовище CKA — Kubernetes {{exam-version cka}}. Опрацьовуйте приклади як рішення про розміщення. Визначайте, які вузли придатні, а потім передбачайте, як перевага може впорядкувати ці вузли.

## Мітки вузлів, nodeSelector і найменше корисне обмеження

`nodeSelector` вимагає, щоб усі його пари «ключ — значення» збігалися з мітками на одному й тому самому вузлі. Використовуйте це поле для точної вимоги, як-от `kubernetes.io/os: linux` або мітки пулу, яку підтримує ваша команда. Перевірте мітки вузла, перш ніж використовувати їх у маніфесті. Топологічна мітка на кшталт `topology.kubernetes.io/zone` може бути відсутньою, а `kubernetes.io/hostname` не обов'язково збігається з назвою об'єкта Node.

Тут єдиними прийнятними вузлами є ті, що мають мітку `disk=ssd`. Контейнер nginx дає цьому прикладу робоче навантаження, розміщення якого можна перевірити.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: ssd-pod
spec:
  nodeSelector:
    disk: ssd
  containers:
  - name: web
    image: nginx:1.30.8
```

У вашому виділеному кластері перегляньте мітки командою `kubectl get nodes --show-labels`. У вправі ви додасте мітку на закріплений за вами вузол, перевірите поле `.spec.nodeName` у Pod'а, а потім знову вилучите цю мітку.

<details>
<summary>Pod вибирає водночас <code>disk: ssd</code> і <code>kubernetes.io/os: linux</code>. Чи може один вузол задовольняти лише одну половину селектора, а інший — другу?</summary>

Обидві мітки мають збігтися на обраному вузлі. Якщо жоден вузол не має обох міток одночасно, планувальник не може розмістити Pod. Порівнюйте селектор Pod'а з мітками кожного окремого вузла по черзі.

</details>

## Спорідненість вузлів: обов'язкові правила, бажані правила й оператори

`requiredDuringSchedulingIgnoredDuringExecution` фільтрує вузли. `preferredDuringSchedulingIgnoredDuringExecution` додає вагу кожного збіжного терму до необробленої оцінки плагіну спорідненості вузлів. Інші плагіни оцінювання можуть перевищити внесок цієї переваги. Суфікс `IgnoredDuringExecution` означає, що пізніша зміна мітки не спричиняє виселення через спорідненість вузлів.

Обов'язкова спорідненість поєднує елементи `nodeSelectorTerms` логікою АБО, а вирази в межах кожного терму — логікою І. Якщо Pod також задає `nodeSelector`, вузол має пройти обидва поля.

| Оператор | Збіг |
| --- | --- |
| `In` | Ключ є на вузлі, і його значення входить до списку. |
| `NotIn` | Ключ відсутній або його значення не входить до списку. |
| `Exists` | Ключ є на вузлі. |
| `DoesNotExist` | Ключ відсутній. |
| `Gt`, `Lt` | Значення мітки вузла відповідно більше або менше за єдине значення порівняння. Обидва значення мають розпізнаватися як цілі числа. |

Цей Pod приймає SSD або NVMe і віддає перевагу одній зоні. Якщо вузол не має мітки зони, цей вузол не може отримати бали за перевагу.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: storage-client
spec:
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - key: disk
            operator: In
            values: [ssd, nvme]
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 80
        preference:
          matchExpressions:
          - key: topology.kubernetes.io/zone
            operator: In
            values: [us-west-1a]
  containers:
  - name: web
    image: nginx:1.30.8
```

Бажаний терм приймає вагу в діапазоні 1–100. Планувальник підсумовує вагу кожного збіжного терму для вузла, перш ніж поєднати нормалізовану оцінку цього плагіну з оцінками інших плагінів. Два робочі вузли з прийнятними дисками можуть обидва пройти обов'язковий терм, навіть якщо лише один отримує перевагу.

## Спорідненість і неспорідненість Pod'ів: розміщення навантажень відносно інших Pod'ів

Спорідненість між Pod'ами порівнює вхідний Pod з іншими Pod'ами, вибраними за запитом міток. Топологічний домен об'єднує вузли з однаковим значенням мітки `topologyKey`. Використовуйте `kubernetes.io/hostname`, щоб отримати по одному домену на хост, коли кожен вузол має окреме значення. Використовуйте `topology.kubernetes.io/zone`, щоб згрупувати вузли за зонами. Узгоджено задайте топологічну мітку на вузлах-кандидатах, перш ніж покладатися на це правило.

Для обов'язкової спорідненості Pod'ів домен-кандидат має містити відповідний сусідній Pod. Якщо вхідний Pod сам відповідає власним термам спорідненості й жодного такого Pod'а ніде немає, планувальник може розмістити перший Pod на вузлі, що відповідає топологічним критеріям. Для неспорідненості обов'язковий терм відсіює домени, де вже є відповідні Pod'и. Бажані терми впливають на оцінки. Терм спорідненості без явного списку просторів імен і без селектора просторів імен шукає у власному просторі імен вхідного Pod'а.

У цьому прикладі новий Pod із міткою `app=web` не може ділити домен імені хосту з іншим Pod'ом `app=web` у тому самому просторі імен. На двох придатних робочих вузлах, де вже працює по одному Pod'у вебзастосунку, третя репліка не має жодного придатного імені хосту.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web-pod
  labels:
    app: web
spec:
  affinity:
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
      - labelSelector:
          matchLabels:
            app: web
        topologyKey: kubernetes.io/hostname
  containers:
  - name: web
    image: nginx:1.30.8
```

Поле `matchLabelKeys` дає змогу правилу вибирати сусідні Pod'и з тим самим значенням, що й у вхідного Pod'а, для кожного зазначеного ключа. Поле `mismatchLabelKeys` додає вирази `NotIn` зі значеннями міток вхідного Pod'а. API-сервер поєднує ці вирази з явним `labelSelector`. Пізніше редагування мітки вхідного Pod'а залишає об'єднаний селектор без змін. Наприклад, збіг за `pod-template-hash` обмежує множину сусідніх Pod'ів вхідною ревізією об'єкта Deployment, коли базовий селектор вибирає Pod'и цього Deployment.

## Обмеження вузлів і допуски: відштовхування, дозвіл і виселення

Обмеження вузла може відштовхувати Pod'и, яким бракує відповідного допуску. Допуск дає Pod'у змогу пройти перевірку цього обмеження, залишаючи чинними інші перевірки розміщення. Щоб зарезервувати пул, додайте обмеження на його вузли, позначте їх мітками й надайте цільовим Pod'ам як допуск, так і обов'язкове правило вибору.

| Ефект | Наслідок для Pod'а без відповідного допуску |
| --- | --- |
| `NoSchedule` | Планувальник відсіює вузол для нових розміщень. Pod'и, що вже працюють на вузлі, залишаються прив'язаними. |
| `PreferNoSchedule` | Планувальник намагається уникати цього вузла. Він усе одно може розмістити Pod на ньому. |
| `NoExecute` | Планувальник відсіює вузол, а контролер виселення за обмеженнями вузлів виселяє наявні Pod'и, які не мають допуску до цього обмеження. |

Для відповідного допуску з ефектом `NoExecute` поле `tolerationSeconds` задає, як довго Pod може залишатися прив'язаним після додавання обмеження. Якщо пропустити `tolerationSeconds`, допуск діє безстроково. За увімкненого типового плагіну контролю допуску (admission) `DefaultTolerationSeconds` API-сервер додає допуски на 300 секунд для `node.kubernetes.io/not-ready:NoExecute` та `node.kubernetes.io/unreachable:NoExecute`, якщо Pod ще не має допуску до відповідного обмеження.

Типовий оператор `Equal` порівнює ключ і значення. Оператор `Exists` перевіряє наявність ключа без порівняння значення. Порожній ефект відповідає всім ефектам для збіжного ключа. Порожній ключ разом з `Exists` збігається з будь-яким ключем і значенням, тож допуск, що складається лише з `operator: Exists`, покриває кожне обмеження вузла. Залишайте такий широкий дозвіл лише для робочих навантажень, яким він справді потрібен.

Ілюстративний приклад із GPU. Припустімо, що кластер має плагін пристроїв NVIDIA, вузол із міткою `accelerator=nvidia` та окреме обмеження `dedicated=gpu:NoSchedule`. Не запускайте цей приклад у вправі з kind.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: gpu-check
spec:
  restartPolicy: Never
  nodeSelector:
    accelerator: nvidia
  tolerations:
  - key: dedicated
    operator: Equal
    value: gpu
    effect: NoSchedule
  containers:
  - name: cuda
    image: nvidia/cuda:13.5.0-base-ubuntu24.04@sha256:8c30b31b13a97ee353c21e666b227dea44f4331d38a221f257de70fc04b437d0
    command: ["nvidia-smi"]
    resources:
      limits:
        nvidia.com/gpu: 1
```

Ліміт ресурсів задає запит на один GPU, який надає плагін пристроїв. Селектор вимагає мітку вузла, а допуск дозволяє розміщення на вузлах з обмеженням резервування. Вузол із відповідною міткою, але без вільного GPU усе одно не пройде розміщення.

## Обмеження топологічного розподілу: рівномірний розподіл без жорсткості «один на домен»

Обмеження розподілу підраховують відповідні Pod'и в кожному придатному топологічному домені. Для `DoNotSchedule` планувальник порівнює кількість Pod'ів у цільовому домені після розміщення з глобальним мінімумом. З `ScheduleAnyway` топологічний розподіл додає оцінку на користь розміщень, які зменшують перекіс (skew).

| Поле | Роль |
| --- | --- |
| `topologyKey` | Мітка вузла, окремі значення якої визначають домени для підрахунку. |
| `labelSelector` | Вибирає відповідні Pod'и у просторі імен вхідного Pod'а. Узгоджуйте цей селектор із власними мітками шаблону Pod'а, щоб репліки враховували самі себе. |
| `maxSkew` | З `DoNotSchedule` обмежує різницю між цільовою кількістю та глобальним мінімумом. Число має бути додатним. |
| `minDomains` | Застосовується лише з `DoNotSchedule`. За замовчуванням 1. Якщо придатних доменів менше за це значення, глобальним мінімумом вважається нуль. |
| `nodeAffinityPolicy` | За замовчуванням `Honor`, тому підрахунок охоплює вузли, що відповідають селектору вузлів та обов'язковій спорідненості вузлів вхідного Pod'а. Значення `Ignore` не враховує ці вимоги під час підрахунку. |
| `nodeTaintsPolicy` | За замовчуванням `Ignore`. Значення `Honor` вилучає з підрахунку вузли з обмеженнями, що блокують планування і не мають допуску. |
| `matchLabelKeys` | Звужує підрахунок, зіставляючи значення вхідного Pod'а для зазначених ключів. |

Політики врахування змінюють обчислення перекосу. Фільтрування за вимогами до вузлів і обмеженнями вузлів усе одно застосовується, коли планувальник обирає вузол. Домен може враховуватися для мінімуму, навіть коли всі його вузли не мають достатньо ресурсів для нового Pod'а.

Припустімо, що дві придатні зони містять два та один Pod вебзастосунку. З `maxSkew: 1` і `DoNotSchedule` додавання відповідного Pod'а до першої зони робить цільову кількість рівною 3, що дає перекіс 2. Друга зона може прийняти Pod із перекосом 1, якщо вона проходить інші фільтри. Якщо обмеження також вимагає `minDomains: 3`, мінімум стає нулем і жодна з цілей не проходить перевірку.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: spread-pod
  labels:
    app: web
spec:
  topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: DoNotSchedule
    labelSelector:
      matchLabels:
        app: web
  containers:
  - name: web
    image: nginx:1.30.8
```

Якщо вам потрібна сувора унікальність, використовуйте обов'язкову неспорідненість для відповідного домену. Якщо вам потрібні збалансовані репліки, але оновлення має продовжуватися, коли один із доменів заповнений, використовуйте `ScheduleAnyway` і перевірте фактичний розподіл після оновлення.

## Перебіг рішень планувальника й діагностика Pod'ів у стані Pending

Планувальник фільтрує вузли, перш ніж оцінювати їх. Вузол із високою оцінкою за бажаною спорідненістю все одно має пройти кожен застосовний фільтр. Pod може залишатися в стані Pending після прив'язування, поки kubelet готує контейнери цього Pod'а, тому почніть із перевірки, чи задано поле `.spec.nodeName`.

| Свідчення | Що перевірити далі |
| --- | --- |
| `PodScheduled=False` із причиною `Unschedulable` | Прочитайте подію `FailedScheduling` і порівняйте вимоги Pod'а з вузлами-кандидатами. |
| Подія повідомляє про брак CPU або пам'яті | Порівняйте запити з виділюваними ресурсами та вже наявними запитами на вузлі. Саме лише поточне споживання не доводить, що запити вмістяться. |
| Подія згадує обмеження вузла без допуску | Прочитайте обмеження вузлів і порівняйте кожен ключ, значення та ефект із допусками Pod'а. |
| Подія згадує топологічний розподіл або неспорідненість | З'ясуйте ключ топології та підрахуйте відповідні Pod'и за доменами. |
| Призначення на вузол уже є | Дослідіть підготовку на призначеному вузлі, наприклад завантаження образів або монтування томів. |
| Pod має бар'єр планування (scheduling gate) | Перевірте `.spec.schedulingGates` і з'ясуйте, який контролер або оператор має зняти цей бар'єр. |

Задавайте `schedulingGates` під час створення, щоб утримати Pod поза плануванням, доки не будуть готові передумови. Ви можете вилучати бар'єри після створення. Додавати нові після цього не можна.

Команда `kubectl describe pod` показує події, пов'язані з цим Pod'ом. У разі невідповідності вузлів планувальник може починати повідомлення з `0/N nodes are available:` і додавати кількість відхилень за кожною причиною. Фільтр обмежень вузлів повідомляє `node(s) had untolerated taint(s)`, не називаючи проблемний ключ або значення. Перевірте фактичні обмеження вузлів, перш ніж обирати допуск.

## Вдалі та хибні підходи

- Назвіть збій, якого прагнете уникнути, перш ніж додавати обов'язкове правило. Суворе правило «один Pod на хост» може залишити поступове оновлення без придатних хостів.
- Поєднуйте селектор вузлів із допуском зарезервованого пулу, коли робоче навантаження має потрапити саме в цей пул. Сам лише допуск усе одно дозволяє планування на вузли без обмежень.
- Узгоджуйте селектор розподілу з мітками робочого навантаження. Сторонній Pod, що відповідає цьому селектору, може враховуватися в перекосі.
- Зберігайте заплановану політику, коли усуваєте стан Pending у Pod'а. Помилково додана мітка й навмисно зарезервований вузол потребують різних виправлень.

## Схема вибору рішення

| Вимога | Перший варіант для розгляду | Перевірка |
| --- | --- | --- |
| Вимагати одну точну мітку обладнання або ОС | `nodeSelector` | Порівняйте мітки вузла й `.spec.nodeName`. |
| Вимагати альтернативи або віддавати перевагу одному пулу | Обов'язкова або бажана спорідненість вузлів | Для обов'язкової спорідненості шукайте принаймні один збіжний терм. Для бажаної спорідненості визначте збіжні терми з вагою. |
| Зарезервувати пул для певних навантажень | Обмеження вузла, допуск Pod'а й обов'язковий вибір вузла | Порівняйте Pod без допуску та ідентичний в усьому іншому Pod із допуском. |
| Працювати поруч з іншим навантаженням або окремо від нього | Спорідненість або неспорідненість Pod'ів | Порівняйте мітки Pod'ів, охоплення просторів імен і топологічні мітки. |
| Збалансувати кілька реплік між доменами відмови | Топологічний розподіл | Підрахуйте призначення за доменами й порівняйте кількості із запланованим перекосом. |

## Чи знали ви?

- Контролер DaemonSet додає допуски для кількох умов вузлів, зокрема безстрокові допуски `NoExecute` для неготових і недосяжних вузлів.
- Обмеження топологічного розподілу стали стабільними в Kubernetes 1.19. <!-- exam-version-literal: historical 1.19 -->
- Pod із заданим полем `.spec.nodeName` оминає планувальник, тому саме лише обмеження `NoSchedule` не може запобігти такому призначенню.

### Знімок версій (перевірено 2026-12-03)

| Можливість або інструмент | Перевірена поведінка або закріплена версія |
| --- | --- |
| Поля `matchLabelKeys` і `mismatchLabelKeys` для спорідненості Pod'ів | Стабільно. У вихідному коді за тегом прапорець `MatchLabelKeysInPodAffinity` зафіксовано увімкненим, попри суперечливу примітку про статус бета в посібнику з призначення Pod'ів. |
| Поля `nodeAffinityPolicy` і `nodeTaintsPolicy` для розподілу | Стабільно. У вихідному коді за тегом прапорець `NodeInclusionPolicyInPodTopologySpread` зафіксовано увімкненим. |
| Поле `matchLabelKeys` для розподілу | Бета, увімкнено за замовчуванням. Окремий прапорець у статусі бета `MatchLabelKeysInPodTopologySpreadSelectorMerge` змушує API-сервер за замовчуванням об'єднувати значення із селектором. |
| Поле `minDomains` для розподілу та `schedulingGates` у Pod'а | Стабільно. |
| Оператори `Gt` і `Lt` для допусків | Альфа, вимкнено за замовчуванням під прапорцем `TaintTolerationComparisonOperators`. Цілочислові оператори спорідненості вузлів є окремими. |
| kind і kubectl | У вправі використано kind v0.33.0 і Kubernetes 1.37.0. Допустимі мінорні версії клієнта kubectl — від 1.36 до 1.38, що відповідає підтримуваному розходженню в одну мінорну версію відносно цього API-сервера. <!-- exam-version-literal: example 1.36 1.37 1.38 --> |
| Приклади образів | nginx `1.30.8` дає невелике навантаження HTTP для перевірок розміщення. Приклад із CUDA `13.5.0-base-ubuntu24.04` ілюструє розміщення пристроїв і не входить до лабораторної. |

## Типові помилки

| Помилка | Перевірка |
| --- | --- |
| Припускати, що бажане правило гарантує розміщення | Шукайте жорстку умову або конкурентну оцінку, перш ніж посилювати правило. |
| Використовувати написання мітки, якого немає на жодному вузлі | Порівняйте кожен ключ і значення селектора з об'єктом Node. |
| Застосовувати `NoExecute`, щоб зупинити лише нові розміщення | Оберіть `NoSchedule`, якщо наявні Pod'и мають залишатися прив'язаними. |
| Використовувати ключ домену, відсутній на вузлах | Прочитайте мітки на кожному вузлі-кандидаті, перш ніж застосовувати робоче навантаження. |
| Трактувати стан Pending як вердикт планувальника | Перевіряйте призначення на вузол, умову та події разом. |

## Тест

<details>
<summary>Pod сховища має приймати вузли SSD або NVMe. Як виразити це одним правилом?</summary>

Використайте обов'язкову спорідненість вузлів з `operator: In` і значеннями `ssd` та `nvme` для одного ключа. Бажаний терм залишить інші класи дисків придатними.

</details>

<details>
<summary>Pod має допуск до <code>dedicated=gpu:NoSchedule</code>. Чи може планувальник обрати вузол без обмежень?</summary>

Так, якщо цей вузол відповідає іншим вимогам. Додайте обов'язковий селектор для пулу GPU, щоб зробити цей пул обов'язковим, і вкажіть запит на GPU як розширений ресурс, якщо застосунку потрібен пристрій.

</details>

<details>
<summary>Три відповідні репліки мають працювати на двох придатних робочих вузлах. Що станеться з обов'язковою неспорідненістю за іменем хосту?</summary>

Третя репліка залишиться неприв'язаною після того, як кожен робочий вузол прийме по одній, оскільки кожне придатне ім'я хосту вже містить відповідний Pod. Якщо вимога полягає у збалансованому розподілі, обмеження розподілу може дозволити дві репліки на одному робочому вузлі й одну на іншому.

</details>

<details>
<summary>Подія планування згадує брак CPU та обмеження вузла без допуску. Чи можна за лічильниками визначити, який саме вузол відхилила кожна перевірка?</summary>

Ні. Перевірте виділюваний CPU, наявні запити та обмеження кожного вузла-кандидата. Змінюйте запит CPU або додавайте допуск лише тоді, коли ця зміна відповідає вимогам розміщення й потужності цього робочого навантаження.

</details>

<details>
<summary>Pod вебзастосунку вимагає сусідній Pod із міткою <code>app=cache</code>. Кеш масштабують до нуля, і створюють Pod вебзастосунку. Що станеться?</summary>

Якщо вхідний Pod вебзастосунку не відповідає цьому селектору, він не може скористатися винятком власної спорідненості. Без відповідного сусіднього Pod'а в межах пошуку обов'язковий терм блокує планування. Використайте бажаний терм, якщо Pod вебзастосунку може працювати, коли кеш розміщений в іншому місці або недоступний.

</details>

<details>
<summary>Дві придатні зони містять дві та одну відповідні репліки. Що зміниться, якщо додати <code>minDomains: 3</code> до жорсткого правила розподілу з <code>maxSkew: 1</code>?</summary>

За наявності лише двох придатних доменів мінімум стає нулем. Прогнозована кількість два для меншої зони тепер перевищує допустимий перекіс, хоча її поточна кількість дорівнює лише одиниці.

</details>

## Практична вправа

Гіпотетичний сценарій: вам потрібно зарезервувати один робочий вузол для навантажень сховища, тримати репліки вебзастосунку на різних хостах там, де це можливо, і пояснити, чому одна репліка залишається в стані Pending. Передбачте кожне розміщення, перш ніж запускати блок команд.

Повну вправу було виконано 2026-12-03 на виконавці GitHub з kind v0.33.0 та закріпленим образом вузла Kubernetes 1.37.0 (`sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5`). <!-- exam-version-literal: example 1.37 -->

### Підготовка

Використовуйте одну сесію Bash із Docker на хості з cgroup v2 та версіями kind і kubectl зі [знімка версій](#знімок-версій-перевірено-2026-12-03). Підготовка створює одну площину управління і два робочі вузли із закріпленого образу вузла. Подбайте про ресурси для трьох контейнерів вузлів і доступ до Docker Hub. Лабораторна використовує закріплений офіційний образ nginx, щоб ви також могли перевірити готовність оновлення.

Скрипт підготовки відмовляється запускатися поверх попереднього запуску, записаного в цій оболонці. Він записує ідентифікатор демона Docker у приватному каталозі перед створенням кластера. Обгортка `schedlab` використовує лише kubeconfig, контекст, простір імен і каталог кешу цього запуску та встановлює тайм-аут для кожного запиту. Кожне завдання поєднує свої кроки через `&&`. Невдале читання зупиняє цей ланцюжок до того, як його вивід зможуть використати в порівнянні. Допоміжна функція перевірки очікуваної відмови спрацьовує успішно лише тоді, коли команда завершується помилкою, а текст помилки містить указане повідомлення API.

```bash
schedlab() {
  command kubectl --kubeconfig "${SCHEDLAB_DIR:?run Setup first}/kubeconfig" \
    --cache-dir "$SCHEDLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${SCHEDLAB_CLUSTER:?run Setup first}" --namespace scheduling-lab "$@"
}
schedlab_must_fail() {  # usage: schedlab_must_fail '<required error text>' <schedlab args...>
  local out
  if out=$(schedlab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
schedlab_expect() {
  if [[ $3 != "$2" ]]; then
    printf 'FAIL: %s expected [%s], got [%s].\n' "$1" "$2" "$3" >&2
    return 1
  fi
  printf 'PASS: %s is [%s].\n' "$1" "$3"
}
schedlab_pending() {
  local state uid events attempt
  schedlab wait "pod/$1" --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].reason}'=Unschedulable --timeout=90s &&
    state=$(schedlab get pod "$1" -o jsonpath='{.status.phase}/{.status.conditions[?(@.type=="PodScheduled")].status}/{.status.conditions[?(@.type=="PodScheduled")].reason}/{.spec.nodeName}') &&
    schedlab_expect "$1 phase, scheduling condition, reason and node" 'Pending/False/Unschedulable/' "$state" &&
    uid=$(schedlab get pod "$1" -o jsonpath='{.metadata.uid}') || return
  for ((attempt=0; attempt<12; attempt++)); do
    events=$(schedlab get events --field-selector "involvedObject.uid=$uid,reason=FailedScheduling" \
      -o jsonpath='{range .items[*]}{.message}{"\n"}{end}') || return
    if [[ $events == *"$2"* ]]; then
      printf 'PASS: %s has a matching FailedScheduling event.\n%s\n' "$1" "$events"
      return 0
    fi
    sleep 2
  done
  printf 'FAIL: %s had no FailedScheduling event containing [%s].\n' "$1" "$2" >&2
  return 1
}
if [[ -n ${SCHEDLAB_CREATED:-} || -n ${SCHEDLAB_DIR:-} ]]; then
  echo 'This shell already records a lab run. Run Cleanup first.' >&2
  false
elif ! schedlab_client=$(command kubectl version --client 2>/dev/null) ||
     [[ ! $schedlab_client =~ (^|[[:space:]])Client[[:space:]]Version:[[:space:]]v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client with minor 36, 37 or 38 before running Setup.' >&2
  false
elif ! schedlab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null) || [[ $schedlab_cgroup != 2 ]]; then
  echo 'This lab needs a running Docker daemon on a cgroup v2 host.' >&2
  false
elif ! SCHEDLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $SCHEDLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID. Setup needs it so Cleanup can refuse another daemon.' >&2
  unset SCHEDLAB_DOCKER_ID
  false
else
  SCHEDLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  SCHEDLAB_DIR=$(mktemp -d /tmp/cka-schedlab.XXXXXXXX) &&
    SCHEDLAB_CLUSTER=cka-schedlab-$(printf %s "${SCHEDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$SCHEDLAB_DOCKER_ID" > "$SCHEDLAB_DIR/docker-id" &&
    printf 'SCHEDLAB_DIR=%s\nSCHEDLAB_CLUSTER=%s\nSCHEDLAB_DOCKER_ID=%s\n' "$SCHEDLAB_DIR" "$SCHEDLAB_CLUSTER" "$SCHEDLAB_DOCKER_ID" &&
    printf '%s\n' 'kind: Cluster' 'apiVersion: kind.x-k8s.io/v1alpha4' 'nodes:' \
      '- role: control-plane' '- role: worker' '- role: worker' > "$SCHEDLAB_DIR/kind-config.yaml" &&
    if KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SCHEDLAB_CLUSTER" \
        --config "$SCHEDLAB_DIR/kind-config.yaml" --kubeconfig "$SCHEDLAB_DIR/kubeconfig" --wait 180s \
        --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 \
        > "$SCHEDLAB_DIR/kind-create.log" 2>&1; then
      SCHEDLAB_CREATED=true
      cat "$SCHEDLAB_DIR/kind-create.log" &&
        schedlab_server=$(schedlab version) &&
        if [[ $schedlab_server =~ (^|[[:space:]])Server[[:space:]]Version:[[:space:]]v1\.37\.0($|[[:space:]]) ]]; then
          schedlab create namespace scheduling-lab &&
            schedlab wait node --all --for=condition=Ready --timeout=180s &&
            schedlab_workers=$(schedlab get nodes -l '!node-role.kubernetes.io/control-plane' \
              -o jsonpath='{range .items[*]}{.metadata.name}{"\n"}{end}') &&
            schedlab_worker_count=$(awk 'END { print NR }' <<<"$schedlab_workers") &&
            schedlab_expect 'worker count' 2 "$schedlab_worker_count" &&
            SCHEDLAB_A=${schedlab_workers%%$'\n'*} && SCHEDLAB_B=${schedlab_workers#*$'\n'}
        else
          printf 'FAIL: expected the pinned Kubernetes release, got:\n%s\n' "$schedlab_server" >&2
          false
        fi
    else
      if ! schedlab_create_error=$(<"$SCHEDLAB_DIR/kind-create.log"); then
        echo 'Cannot read the kind result. Kept the run directory for Cleanup.' >&2
      else
        printf '%s\n' "$schedlab_create_error" >&2
        if [[ $schedlab_create_error == *'node(s) already exist for a cluster with the name'* ]]; then
          echo 'Name clash. Cleanup will leave the existing cluster alone.' >&2
        elif ! schedlab_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $schedlab_daemon != "$SCHEDLAB_DOCKER_ID" ]]; then
          echo 'Switch back to the original Docker daemon, then run Cleanup.' >&2
        elif ! schedlab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
          echo 'Cannot list kind clusters. Kept the run for Cleanup once Docker answers.' >&2
        elif grep -qx -- "$SCHEDLAB_CLUSTER" <<<"$schedlab_clusters"; then
          SCHEDLAB_CREATED=true
          echo "kind still lists this run's cluster. Run Cleanup to delete it." >&2
        else
          echo 'kind does not list this run. Run Cleanup to remove its local files.' >&2
        fi
      fi
      false
    fi
fi
```

Продовжуйте після того, як блок «Підготовка» завершиться й виведе `PASS: worker count is [2].` Скрипт підготовки вибирає робочі вузли з об'єктів Node та зберігає їхні назви у змінних `SCHEDLAB_A` і `SCHEDLAB_B`. Якщо підготовка зазнала невдачі, виконайте блок «Прибирання» перед новою спробою. Невдале створення може залишити вузли в системі, а збережений результат kind дає змогу прибиранню відрізнити збіг назв від частково створеного кластера цього запуску.

### Частина A: Розміщення Pod'а за допомогою nodeSelector

Позначте міткою робочий вузол A й передбачте, до якого вузла прив'яжеться Pod. Перевірте призначення через API, а потім видаліть Pod і мітку, навіть якщо перевірка розміщення не вдалася.

```bash
schedlab_observed=true
schedlab label node "$SCHEDLAB_A" scheduling-lab.example/disk=ssd &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: selected
spec:
  nodeSelector:
    scheduling-lab.example/disk: ssd
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab wait pod/selected --for=condition=PodScheduled --timeout=90s &&
  schedlab_node=$(schedlab get pod selected -o jsonpath='{.spec.nodeName}') &&
  schedlab_expect 'selected Pod node' "$SCHEDLAB_A" "$schedlab_node" ||
  schedlab_observed=false
schedlab_restored=true
schedlab delete pod selected --ignore-not-found --timeout=60s || schedlab_restored=false
schedlab label node "$SCHEDLAB_A" scheduling-lab.example/disk- &&
  schedlab_label=$(schedlab get node "$SCHEDLAB_A" -o go-template='{{with index .metadata.labels "scheduling-lab.example/disk"}}{{.}}{{end}}') &&
  schedlab_expect 'restored worker disk label' '' "$schedlab_label" || schedlab_restored=false
schedlab_expect 'worker A restore passed' true "$schedlab_restored" &&
  schedlab_expect 'selector observation passed' true "$schedlab_observed"
```

Очікувані результати. `selected` прив'язується до робочого вузла A. Останні перевірки підтверджують, що мітка знову відсутня, а спостереження за розміщенням пройшло успішно.

### Частина B: Пояснення стану Pending у Pod'а й додавання допуску

Зарезервуйте робочий вузол B одночасно міткою та обмеженням вузла. Перший Pod вимагає цю мітку й не має допуску. Другий Pod зберігає правило вибору й додає потрібний допуск. Перевірте умову та подію першого Pod'а, перш ніж створювати другий.

Напишіть специфікації обох Pod'ів у чернетковому файлі, перш ніж читати еталонний блок. Обидві специфікації мають вимагати мітку `scheduling-lab.example/pool=storage`. Перший Pod має залишитися неприв'язаним. Другий має допускати обмеження `scheduling-lab.example/reserved=storage:NoSchedule`. Порівняйте свої специфікації з наведеним блоком, перш ніж запускати його.

<details>
<summary>Підказка щодо маніфесту резервування</summary>

Узгодьте мітку пулу в `nodeSelector`. У другій специфікації використайте `operator: Equal` і скопіюйте ключ, значення та ефект обмеження в один допуск. Якщо другий Pod залишається в стані Pending, порівняйте всі три поля з об'єктом Node.

</details>

```bash
schedlab_observed=true
schedlab label node "$SCHEDLAB_B" scheduling-lab.example/pool=storage &&
  schedlab taint node "$SCHEDLAB_B" scheduling-lab.example/reserved=storage:NoSchedule &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: no-toleration
spec:
  nodeSelector:
    scheduling-lab.example/pool: storage
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab_pending no-toleration 'node(s) had untolerated taint(s)' &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: with-toleration
spec:
  nodeSelector:
    scheduling-lab.example/pool: storage
  tolerations:
  - key: scheduling-lab.example/reserved
    operator: Equal
    value: storage
    effect: NoSchedule
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab wait pod/with-toleration --for=condition=PodScheduled --timeout=90s &&
  schedlab_node=$(schedlab get pod with-toleration -o jsonpath='{.spec.nodeName}') &&
  schedlab_expect 'tolerating Pod node' "$SCHEDLAB_B" "$schedlab_node" ||
  schedlab_observed=false
schedlab_restored=true
schedlab delete pod no-toleration with-toleration --ignore-not-found --timeout=60s || schedlab_restored=false
schedlab label node "$SCHEDLAB_B" scheduling-lab.example/pool- &&
  schedlab_label=$(schedlab get node "$SCHEDLAB_B" -o go-template='{{with index .metadata.labels "scheduling-lab.example/pool"}}{{.}}{{end}}') &&
  schedlab_expect 'restored worker pool label' '' "$schedlab_label" || schedlab_restored=false
schedlab_taint=$(schedlab get node "$SCHEDLAB_B" -o jsonpath='{.spec.taints[?(@.key=="scheduling-lab.example/reserved")].effect}') &&
  { [[ -z $schedlab_taint ]] || schedlab taint node "$SCHEDLAB_B" scheduling-lab.example/reserved:NoSchedule-; } &&
  schedlab_taint=$(schedlab get node "$SCHEDLAB_B" -o jsonpath='{.spec.taints[?(@.key=="scheduling-lab.example/reserved")].effect}') &&
  schedlab_expect 'restored worker reservation taint' '' "$schedlab_taint" || schedlab_restored=false
schedlab_expect 'worker B restore passed' true "$schedlab_restored" &&
  schedlab_expect 'taint observation passed' true "$schedlab_observed"
```

Очікувані результати. `no-toleration` залишається неприв'язаним з умовою `PodScheduled=False` і причиною `Unschedulable`. Його подія `FailedScheduling` містить причину про обмеження вузла без допуску. Другий Pod прив'язується до робочого вузла B. Останні перевірки порівнюють відновлені мітку та обмеження з порожніми значеннями.

### Частина C: Перевірка обов'язкової неспорідненості Pod'ів

Розгорніть дві репліки й порівняйте їхні призначення на вузли з двома робочими вузлами. Потім створіть третій Pod із тією самою міткою та обов'язковим термом неспорідненості. Обмеження площини управління також діє на третій Pod.

Якщо репліки не розділилися, перевірте дві речі, перш ніж редагувати правило. Селектор сусідніх Pod'ів має збігатися з міткою `app` шаблону, а два робочі вузли повинні мати різні значення `kubernetes.io/hostname`, щоб вважатися окремими доменами.

```bash
schedlab apply -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: separate-web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: separate-web
  template:
    metadata:
      labels:
        app: separate-web
    spec:
      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
          - labelSelector:
              matchLabels:
                app: separate-web
            topologyKey: kubernetes.io/hostname
      containers:
      - name: web
        image: $SCHEDLAB_NGINX
EOF
  schedlab rollout status deployment/separate-web --timeout=120s &&
  schedlab_placed=$(schedlab get pods -l app=separate-web \
    -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}') &&
  schedlab_placed=$(LC_ALL=C sort <<<"$schedlab_placed") &&
  schedlab_expected=$(LC_ALL=C sort <<<"$SCHEDLAB_A"$'\n'"$SCHEDLAB_B") &&
  schedlab_expect 'anti-affinity node set' "$schedlab_expected" "$schedlab_placed" &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: third-web
  labels:
    app: separate-web
spec:
  affinity:
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
      - labelSelector:
          matchLabels:
            app: separate-web
        topologyKey: kubernetes.io/hostname
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab_pending third-web "node(s) didn't match pod anti-affinity rules" &&
  schedlab delete pod third-web --timeout=60s &&
  schedlab delete deployment separate-web --timeout=60s
```

Очікувані результати. Розгортання завершується з однією реплікою на кожному робочому вузлі. Третій Pod залишається неприв'язаним із причиною `Unschedulable` та відхиленням через неспорідненість у події. Якщо завдання зупиниться раніше, блок «Прибирання» видалить решту об'єктів разом із кластером цього запуску.

### Практичні тренування

### Тренування 1: Порівняння обов'язкової та бажаної спорідненості

Позначте робочий вузол A міткою `hdd`, а робочий вузол B — міткою `nvme`. Задайте вимогу SSD або NVMe, але віддайте перевагу імені хосту робочого вузла A. Поясніть рішення, перш ніж читати `.spec.nodeName`.

Спочатку напишіть блок `affinity` для Pod'а. Вимогу до диска має задовольняти або SSD, або NVMe. Робочий вузол A має отримувати бали переваги, якщо пройде фільтри. Порівняйте свої два терми з еталонним блоком нижче.

<details>
<summary>Підказка щодо термів спорідненості</summary>

Використайте `In` з обома значеннями диска в одному обов'язковому термі. Помістіть перевагу щодо імені хосту в окремий терм із вагою. Перевірте відступи біля `nodeAffinity`, якщо сервер відхиляє маніфест.

</details>

```bash
schedlab_observed=true
schedlab label node "$SCHEDLAB_A" scheduling-lab.example/disk=hdd &&
  schedlab label node "$SCHEDLAB_B" scheduling-lab.example/disk=nvme &&
  schedlab_host=$(schedlab get node "$SCHEDLAB_A" -o jsonpath='{.metadata.labels.kubernetes\.io/hostname}') &&
  schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: affinity-check
spec:
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - key: scheduling-lab.example/disk
            operator: In
            values: [ssd, nvme]
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        preference:
          matchExpressions:
          - key: kubernetes.io/hostname
            operator: In
            values: ["$schedlab_host"]
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab wait pod/affinity-check --for=condition=PodScheduled --timeout=90s &&
  schedlab_node=$(schedlab get pod affinity-check -o jsonpath='{.spec.nodeName}') &&
  schedlab_expect 'required affinity Pod node' "$SCHEDLAB_B" "$schedlab_node" ||
  schedlab_observed=false
schedlab_restored=true
schedlab delete pod affinity-check --ignore-not-found --timeout=60s || schedlab_restored=false
schedlab label node "$SCHEDLAB_A" "$SCHEDLAB_B" scheduling-lab.example/disk- &&
  schedlab_labels=$(schedlab get nodes "$SCHEDLAB_A" "$SCHEDLAB_B" \
    -o jsonpath='{range .items[*]}{.metadata.labels.scheduling-lab\.example/disk}{end}') &&
  schedlab_expect 'restored worker disk labels' '' "$schedlab_labels" || schedlab_restored=false
schedlab_expect 'worker disk restore passed' true "$schedlab_restored" &&
  schedlab_expect 'affinity observation passed' true "$schedlab_observed"
```

Очікуваний результат. Робочий вузол B проходить обов'язковий терм, а робочий вузол A — ні, тому перевага не може розмістити Pod на робочому вузлі A. Обидві мітки відсутні після відновлення.

### Тренування 2: Зняття бар'єра планування

Створіть Pod із бар'єром. Дочекайтеся умови планувальника й переконайтеся, що призначення на вузол порожнє. Спробуйте додати другий бар'єр і перевірте відмову API, перш ніж вилучати початковий бар'єр.

```bash
schedlab apply -f - <<EOF &&
apiVersion: v1
kind: Pod
metadata:
  name: gated
spec:
  schedulingGates:
  - name: scheduling-lab.example/ready
  containers:
  - name: web
    image: $SCHEDLAB_NGINX
EOF
  schedlab wait pod/gated --for=jsonpath='{.status.conditions[?(@.type=="PodScheduled")].reason}'=SchedulingGated --timeout=90s &&
  schedlab_node=$(schedlab get pod gated -o jsonpath='{.spec.nodeName}') &&
  schedlab_expect 'gated Pod assignment' '' "$schedlab_node" &&
  schedlab_must_fail 'only deletion is allowed, but found new scheduling gate' patch pod gated --type=json \
    -p '[{"op":"add","path":"/spec/schedulingGates/-","value":{"name":"scheduling-lab.example/extra"}}]' &&
  schedlab patch pod gated --type=json -p '[{"op":"remove","path":"/spec/schedulingGates/0"}]' &&
  schedlab wait pod/gated --for=condition=PodScheduled --timeout=90s &&
  schedlab_node=$(schedlab get pod gated -o jsonpath='{.spec.nodeName}') &&
  if [[ $schedlab_node == "$SCHEDLAB_A" || $schedlab_node == "$SCHEDLAB_B" ]]; then
    printf 'PASS: released Pod bound to worker %s.\n' "$schedlab_node"
  else
    printf 'FAIL: released Pod bound to [%s], outside the worker set.\n' "$schedlab_node" >&2
    false
  fi &&
  schedlab delete pod gated --timeout=60s
```

Очікувані результати. Pod із бар'єром не має призначення на вузол, додавання другого бар'єра відхиляється з очікуваним повідомленням, а вилучення першого дає Pod'у змогу прив'язатися до робочого вузла.

### Тренування 3: Вимірювання топологічного перекосу

Задайте кожному робочому вузлу синтетичну зону під ключем, специфічним для лабораторної. Передбачте кількість призначень для трьох відповідних реплік. Обчисліть різницю за `.spec.nodeName`, замість того щоб оцінювати відсортовану таблицю на око.

```bash
schedlab_observed=true
schedlab label node "$SCHEDLAB_A" scheduling-lab.example/zone=zone-a &&
  schedlab label node "$SCHEDLAB_B" scheduling-lab.example/zone=zone-b &&
  schedlab apply -f - <<EOF &&
apiVersion: apps/v1
kind: Deployment
metadata:
  name: spread-web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: spread-web
  template:
    metadata:
      labels:
        app: spread-web
    spec:
      topologySpreadConstraints:
      - maxSkew: 1
        minDomains: 2
        topologyKey: scheduling-lab.example/zone
        whenUnsatisfiable: DoNotSchedule
        nodeTaintsPolicy: Honor
        labelSelector:
          matchLabels:
            app: spread-web
      containers:
      - name: web
        image: $SCHEDLAB_NGINX
EOF
  schedlab rollout status deployment/spread-web --timeout=120s &&
  schedlab_placed=$(schedlab get pods -l app=spread-web \
    -o jsonpath='{range .items[*]}{.spec.nodeName}{"\n"}{end}') &&
  schedlab_counts=$(awk -v a="$SCHEDLAB_A" -v b="$SCHEDLAB_B" '
    $0 == a { first++; next }
    $0 == b { second++; next }
    { other++ }
    END {
      skew = first > second ? first - second : second - first
      printf "%d/%d/%d", first + second, other, skew
    }
  ' <<<"$schedlab_placed") &&
  schedlab_expect 'worker assignments, other assignments and skew' '3/0/1' "$schedlab_counts" ||
  schedlab_observed=false
schedlab_restored=true
schedlab delete deployment spread-web --ignore-not-found --timeout=60s || schedlab_restored=false
schedlab label node "$SCHEDLAB_A" "$SCHEDLAB_B" scheduling-lab.example/zone- &&
  schedlab_labels=$(schedlab get nodes "$SCHEDLAB_A" "$SCHEDLAB_B" \
    -o jsonpath='{range .items[*]}{.metadata.labels.scheduling-lab\.example/zone}{end}') &&
  schedlab_expect 'restored worker zone labels' '' "$schedlab_labels" || schedlab_restored=false
schedlab_expect 'worker zone restore passed' true "$schedlab_restored" &&
  schedlab_expect 'spread observation passed' true "$schedlab_observed"
```

Очікувані результати. Два робочі вузли отримують дві та одну репліку в довільному порядку. Перевірка звіряє три призначення на робочі вузли, нуль інших призначень і перекіс одиницю. Останні перевірки підтверджують, що обидві мітки зон вилучено.

### Самоперевірка

1. Що зміниться, якщо Pod із допуском у частині B не матиме селектора пулу?

<details>
<summary>Перевірте прогноз щодо пулу</summary>

Допуск дає Pod'у змогу пройти обмеження резервування робочого вузла B. Робочий вузол A також може прийняти цей Pod, оскільки селектор пулу більше не відсіює цей вузол. Планувальник може обрати будь-який із придатних робочих вузлів.

</details>

2. Що зміниться, якщо всі три Pod'и вебзастосунку в частині C використовуватимуть бажану неспорідненість?

<details>
<summary>Перевірте прогноз щодо неспорідненості</summary>

Третій Pod може ділити робочий вузол з іншим, якщо вузол пройде інші фільтри. Перевага впливає на оцінювання. Зміна правила лише у вхідного Pod'а все одно залишила б чинною обов'язкову неспорідненість наявних реплік.

</details>

3. Скільки Pod'ів у тренуванні 3 зможуть прив'язатися, якщо придатна лише одна зона, а `minDomains` залишається рівним двом?

<details>
<summary>Перевірте прогноз щодо перекосу</summary>

Глобальний мінімум дорівнює нулю, оскільки одна придатна зона — це менше ніж дві. Перший Pod може прив'язатися, якщо вузол пройде інші фільтри. Другий і третій залишаються в стані Pending, бо наступне розміщення підняло б кількість у єдиній зоні до двох — вище за `maxSkew: 1`.

</details>

### Перевірка на новому прикладі: резервування одного робочого вузла для нічного імпорту

Гіпотетичний сценарій: робочий вузол B належить команді сховища. Pod імпорту має працювати саме там, тоді як дві репліки сервісу для клієнтів мають залишатися придатними до призначення, коли доступний лише робочий вузол A. Віддавайте перевагу розподілу реплік сервісу, якщо пізніше з'являться додаткові придатні робочі вузли.

Оберіть мітки, обмеження вузла й правила розміщення. Напишіть маніфести й застосуйте їх через `schedlab` у кластері цього запуску. Перед поданням передбачте призначення вузла для Pod'а імпорту, призначення для сервісу та поведінку Pod'а імпорту, якщо вилучити допуск цього Pod'а перед повторним створенням.

Порівняйте свої прогнози з `.spec.nodeName` для всіх трьох Pod'ів. Повторно створіть Pod імпорту без допуску та перевірте умову `PodScheduled` цього Pod'а і подію планування. Поясніть, яке рішення відфільтровує вузол, а яке впливає на порядок придатних вузлів. Видаліть додані вами ресурси, мітки та обмеження вузла, а потім перевірте їхню відсутність через `schedlab` перед запуском блоку «Прибирання».

<details>
<summary>Якщо Pod імпорту залишається в стані Pending або сервіс втрачає репліку</summary>

Почніть із перетину вузлів, дозволених правилами цього Pod'а. Якщо подія повідомляє про обмеження вузла без допуску, порівняйте ключ, значення та ефект цього обмеження із допуском, як у частині B. Якщо правило розділення блокує другу репліку сервісу, перегляньте порівняння неспорідненості в самоперевірці та різницю між `DoNotSchedule` і `ScheduleAnyway` у розділі про обмеження топологічного розподілу.

</details>

Це необов'язкове завдання використовує ваші власні маніфести. Запуск на виконавці GitHub охоплював надані блоки команд.

### Прибирання

Видаліть лише кластер і приватні файли цього запуску. Скрипт прибирання визначає назву кластера з каталогу запуску й порівнює поточний ідентифікатор демона Docker із записом підготовки, перш ніж переглядати списки чи щось видаляти. Перед видаленням локальних файлів він отримує список поточних кластерів kind. Якщо він видаляє кластер цього запуску, то повторно отримує список, щоб підтвердити видалення. Зафіксований збіг назв залишає наявний кластер недоторканим.

```bash
schedlab_cleanup() {
  local clusters cluster daemon recorded create_result extra removed_dir
  [[ ${SCHEDLAB_DIR:-} =~ ^/tmp/cka-schedlab\.[A-Za-z0-9]{8}$ && -d $SCHEDLAB_DIR && -n ${SCHEDLAB_DOCKER_ID:-} ]] || {
    echo 'Expected this lab run directory and its recorded daemon ID. Nothing removed.' >&2; return 1;
  }
  cluster=cka-schedlab-$(printf %s "${SCHEDLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -L $SCHEDLAB_DIR || ! -O $SCHEDLAB_DIR ]]; then
    echo 'The lab directory must belong to this user and must not be a symlink.' >&2; return 1
  fi
  if [[ -n ${SCHEDLAB_CLUSTER:-} && $SCHEDLAB_CLUSTER != "$cluster" ]]; then
    echo "SCHEDLAB_CLUSTER does not match $cluster derived from this run directory." >&2; return 1
  fi
  if ! recorded=$(<"$SCHEDLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$SCHEDLAB_DOCKER_ID" ]]; then
    echo 'The daemon record is missing or differs from SCHEDLAB_DOCKER_ID. Nothing removed.' >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded). Switch back to it." >&2; return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters. Kept $SCHEDLAB_DIR." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters"; then
    if ! create_result=$(<"$SCHEDLAB_DIR/kind-create.log") || [[ -z $create_result ]]; then
      echo 'The cluster is listed but its create result is unavailable. Nothing removed.' >&2; return 1
    fi
    if [[ $create_result == *'node(s) already exist for a cluster with the name'* ]]; then
      printf 'Left the existing cluster %s alone.\n' "$cluster"
    else
      KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$SCHEDLAB_DIR/kubeconfig" || return
      if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
        echo "Cannot confirm deletion. Kept $SCHEDLAB_DIR." >&2; return 1
      fi
      if grep -qx -- "$cluster" <<<"$clusters"; then
        echo "kind still lists $cluster. Kept $SCHEDLAB_DIR." >&2; return 1
      fi
    fi
  fi
  if ! extra=$(find "$SCHEDLAB_DIR" -mindepth 1 -maxdepth 1 \
      ! -name docker-id ! -name kind-config.yaml ! -name kind-create.log ! -name cache \
      ! -name kubeconfig ! -name kubeconfig.lock -print -quit) || [[ -n $extra ]]; then
    echo "The run directory has unexpected files (${extra:-unreadable}). Move your files out and retry." >&2; return 1
  fi
  rm -rf -- "$SCHEDLAB_DIR/cache" &&
    rm -f -- "$SCHEDLAB_DIR/kubeconfig" "$SCHEDLAB_DIR/kubeconfig.lock" "$SCHEDLAB_DIR/kind-config.yaml" || return
  if [[ -e $SCHEDLAB_DIR/kind-create.log ]]; then
    create_result=$(<"$SCHEDLAB_DIR/kind-create.log") || return
  fi
  removed_dir=$SCHEDLAB_DIR
  rm -f -- "$SCHEDLAB_DIR/kind-create.log" &&
    rm -f -- "$SCHEDLAB_DIR/docker-id" && rmdir -- "$SCHEDLAB_DIR" &&
    unset SCHEDLAB_CREATED SCHEDLAB_CLUSTER SCHEDLAB_DOCKER_ID SCHEDLAB_NGINX SCHEDLAB_A SCHEDLAB_B &&
    unset SCHEDLAB_DIR ||
    { mkdir -p -- "$SCHEDLAB_DIR" && printf '%s\n' "$recorded" > "$SCHEDLAB_DIR/docker-id" &&
      if [[ ${create_result+x} ]]; then printf '%s\n' "$create_result" > "$SCHEDLAB_DIR/kind-create.log"; fi
      return 1; }
  unset schedlab_client schedlab_cgroup schedlab_server schedlab_workers schedlab_worker_count schedlab_create_error \
    schedlab_daemon schedlab_clusters schedlab_node schedlab_label schedlab_taint schedlab_placed \
    schedlab_observed schedlab_restored schedlab_expected schedlab_host schedlab_labels schedlab_counts
  unset -f schedlab schedlab_must_fail schedlab_expect schedlab_pending
  printf 'Removed the lab files in %s.\n' "$removed_dir"
}
if ! schedlab_cleanup; then
  echo 'Fix the cause above and run the Cleanup block again.' >&2
  false
fi
```

Очікуваний результат. kind видаляє кластер цього запуску, його назва зникає зі списку кластерів, а блок «Прибирання» виводить `Removed the lab files in /tmp/cka-schedlab.<suffix>.` Якщо kind повідомляє `failed to update kubeconfig`, видаліть kubeconfig цього запуску та файл блокування командою `rm -f -- "$SCHEDLAB_DIR/kubeconfig" "$SCHEDLAB_DIR/kubeconfig.lock"`, а потім запустіть прибирання знову. Якщо Docker повідомляє про інший демон, перемкніться назад на демон, ідентифікатор якого вивела підготовка. Якщо прибирання зупиниться з будь-якої іншої причини, усуньте вказану причину й запустіть блок ще раз. Залиште каталог запуску на місці для відновлення.

Якщо ви втратите сесію Bash, візьміть значення `SCHEDLAB_DIR=...` із виводу підготовки. За потреби команда `ls -d /tmp/cka-schedlab.*` покаже каталоги-кандидати. Не чіпайте каталог, якщо в ньому немає запису про демон або ви не можете впізнати цей каталог як створений вами запуск. Відновіть ідентифікатор командою `SCHEDLAB_DOCKER_ID=$(<"$SCHEDLAB_DIR/docker-id")`, залиште `SCHEDLAB_CLUSTER` не заданим і запустіть блок «Прибирання». Скрипт визначає назву кластера і, якщо потрібне видалення, виконує `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$SCHEDLAB_DIR/kubeconfig"`. Він може завершити запуск, кластер якого вже видалено.

## Джерела

Знімок версій вище подає версію кластера й теги прикладів образів.

- [Іспитове середовище Linux Foundation](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) підтверджує закріплену версію іспиту. [Домени та компетенції CKA](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/#domains-and-competencies) наводять контроль допуску (admission) Pod'ів і їхнє планування. Повний план іспиту дивіться в [PDF програми CNCF CKA](https://github.com/cncf/curriculum/blob/master/CKA_Curriculum_v1.37.pdf).
- [Призначення Pod'ів вузлам](https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/) охоплює селектори й спорідненість. [Загальновідомі мітки](https://kubernetes.io/docs/reference/labels-annotations-taints/) визначають ключі ОС, імені хосту та зони.
- [Обмеження вузлів і допуски](https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/) охоплюють зіставлення й виселення. [Вихідний код плагіну контролю допуску (admission) DefaultTolerationSeconds](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/plugin/pkg/admission/defaulttolerationseconds/admission.go) встановлює два типові допуски на 300 секунд. [Поведінка DaemonSet](https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/#taints-and-tolerations) описує допуски цього контролера.
- [Обмеження топологічного розподілу Pod'ів](https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/) визначають перекіс і політики врахування. [Історія топологічного розподілу від SIG Scheduling](https://kubernetes.io/blog/2023/04/17/fine-grained-pod-topology-spread-features-beta/) фіксує момент переходу базової можливості до загальної доступності. [Готовність Pod'а до планування](https://kubernetes.io/docs/concepts/scheduling-eviction/pod-scheduling-readiness/) охоплює додавання й вилучення бар'єрів. [Прапорці можливостей за тегом](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/features/kube_features.go) підтверджують стани й типові значення можливостей у знімку.
- [Планувальник Kubernetes](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/) пояснює фільтрування й оцінювання. [Помилка відповідності планувальника](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/scheduler/framework/types.go), [обробка невдачі планування](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/scheduler/schedule_one.go) та [фільтр обмежень вузлів](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/pkg/scheduler/framework/plugins/tainttoleration/taint_toleration.go) показують тексти подій і умов. [Життєвий цикл Pod'а](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/) пояснює фазу Pending.
- [Журнал змін Kubernetes 1.35](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [журнал змін 1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) та [журнал змін 1.37](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md) відстежують зміни випусків, зокрема вилучення ключів і значень обмежень вузлів із повідомлень про невдале планування. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Примітки до випуску kind](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) публікують дайджест образу вузла, [конфігурація kind](https://kind.sigs.k8s.io/docs/user/configuration/#nodes) документує багатовузлову схему, а вихідний код [створення в kind](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/create/create.go) і [видалення в kind](https://raw.githubusercontent.com/kubernetes-sigs/kind/v0.33.0/pkg/cluster/internal/delete/delete.go) пояснює обробку збоїв. [Деталі реалізації kubeadm](https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/#mark-the-node-as-control-plane) наводять обмеження площини управління.
- [Політика розходження версій Kubernetes](https://kubernetes.io/releases/version-skew-policy/#kubectl) задає вікно версій клієнта. Довідники [kubectl label](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_label/), [taint](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_taint/) і [wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) описують команди вправи.
- [Метадані офіційного тегу nginx](https://hub.docker.com/v2/repositories/library/nginx/tags/1.30.8) містять закріплений образ, а [завантаження nginx](https://nginx.org/en/download.html) визначають стабільний випуск. [Планування GPU](https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/) охоплює запит пристроїв, а [образ CUDA від NVIDIA](https://hub.docker.com/r/nvidia/cuda/) перелічує підтримуваний тег прикладу.

## Наступний модуль

[Модуль 2.7: Об'єкти ConfigMap і Secret](../module-2.7-configmaps-secrets/) охоплює налаштування застосунків.
