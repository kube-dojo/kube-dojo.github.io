---
revision_pending: false
title: "Модуль 1.5: Об'єкти Service — стабільна мережа"
slug: uk/prerequisites/kubernetes-basics/module-1.5-services
sidebar:
  order: 6
lab:
  id: "prereq-k8s-1.5-services"
  url: "https://killercoda.com/kubedojo/scenario/prereq-k8s-1.5-services"
  duration: "25 min"
  difficulty: "beginner"
  environment: "kubernetes"
en_commit: "26802fb11c5f83dc1c033d393dc952564f89a5f2"
en_file: "src/content/docs/prerequisites/kubernetes-basics/module-1.5-services.md"
---
> **Складність**: `[MEDIUM]` — спроєктуйте й продіагностуйте Service.
>
> **Час на виконання**: 70–100 хвилин (орієнтовний час на читання, тест і локальну практику).
>
> **Передумови**: пройдіть [Модуль 1.4: Об'єкти Deployment](../module-1.4-deployments/), звернувши особливу увагу на мітки (label) у шаблоні Pod'а та оновлення (rollout). Для локальної практики потрібні Bash, kind, kubectl і локальний Docker Engine із доступом для завантаження образів лабораторної роботи.

## Що ви зможете робити

- **Проєктувати** об'єкти Service, які приховують зміну IP-адрес Pod'ів за стабільними кластерними DNS-іменами та віртуальними IP-адресами.
- **Порівнювати** об'єкти Service типів ClusterIP, NodePort і LoadBalancer за областю доступу, безпекою, вартістю та придатністю для експлуатації.
- **Реалізовувати** маніфести (manifest) Service із селекторами (selector), `port`, числовими й іменованими значеннями `targetPort` і протоколами.
- **Діагностувати** збої Service, перевіряючи мітки Pod'ів, селектори Service, об'єкти EndpointSlice, DNS і зіставлення портів (port mapping) між Service та Pod'ом. Читати вивід Endpoints, коли його використовує старіша інструкція.

Цей урок присвячено вбудованому API об'єкта Service. Маршрутизацією вищого рівня займаються Ingress і Gateway API.

## Чому цей модуль важливий

**Гіпотетичний сценарій.** Застосунок оформлення замовлень звертається за IP-адресою одного платіжного Pod'а. Під час оновлення Deployment замінює цей Pod. Новий платіжний Pod уже готовий, але застосунок оформлення замовлень і далі звертається за старою адресою. Якщо для платежів використати ім'я Service, застосунок збереже ту саму адресу призначення, поки Kubernetes оновлюватиме бекенди.

## Проблема, яку вирішують об'єкти Service

Deployment керує взаємозамінними Pod'ами. Кожен Pod на заміну отримує власну мережеву ідентичність. Перезапуск контейнера в межах того самого Pod'а залишає його ідентичність незмінною. Service із кластерною IP-адресою надає клієнтам віртуальну IP-адресу та DNS-ім'я, тоді як вибрані ним Pod'и можуть змінюватися.

```mermaid
flowchart LR
    Client[Checkout client] -->|lookup| DNS[payments.finance]
    DNS -->|A or AAAA answer| VIP[Service cluster IP]
    Client -->|connect to Service port| VIP
    VIP -->|forward to backend port| P1[Ready payment Pod]
    VIP -->|another connection| P2[Another ready payment Pod]
```

Розглядайте дві стрілки від клієнта окремо. DNS повертає адресу Service. Коли клієнт підключається до цієї адреси й порту, площина даних (data plane) Service обирає бекенд для з'єднання. У кластері з kube-proxy цей проксі відстежує об'єкти Service та EndpointSlice і програмує вузли (node), наприклад за допомогою iptables або nftables. Реалізація мережі може забезпечувати аналогічну обробку Service.

Селектор Service зіставляється з мітками Pod'ів. Kubernetes записує відповідні бекенди та їхню готовність в об'єкти EndpointSlice. Звичайна маршрутизація Service використовує готові кінцеві точки (endpoint). Кінцева точка може бути в EndpointSlice зі значенням готовності false. HTTP-проба готовності (readiness probe) може утримувати Pod поза звичайним трафіком, поки він запускається.

**Зупиніться й передбачте.** Service з одним IP-стеком (single-stack) вибирає Pod'и об'єкта Deployment, який масштабують із трьох Pod'ів до десяти. Скільки IP-адрес Service потрібно в конфігурації клієнта після масштабування? Поясніть, що насправді змінюється.

<details>
<summary>Перевірте передбачення щодо масштабування</summary>

Клієнту, як і раніше, потрібна одна адреса Service, яку він зазвичай отримує, визначаючи адресу за іменем. Набір бекендів може зрости до десяти готових Pod'ів. Кластерна IP-адреса Service під час масштабування залишається незмінною.

</details>

## Створення об'єктів Service

Service вибирає Pod'и за мітками. Саме в шаблоні Pod'а об'єкта Deployment робоче навантаження (workload) призначає ці мітки новим Pod'ам. Команда `kubectl expose deployment` може визначити селектор із Deployment і створити Service. Маніфест робить селектор і зіставлення портів видимими під час перегляду. Deployment зберігає власний селектор незмінним. Додаткові мітки шаблону Pod'а можуть змінюватися між ревізіями й впливати на селектор окремого Service.

Цей фрагмент шаблону Pod'а з лабораторної роботи показує мітку та іменований порт, потрібні для Service.

```yaml
metadata:
  labels:
    app: web
spec:
  containers:
  - name: nginx
    # Image and readiness probe appear in the complete manifest below.
    ports:
    - name: http
      containerPort: 80
```

Ось Service для лабораторної роботи. Його селектор відповідає мітці `app: web` робочого навантаження. Клієнт звертається до TCP-порту 8080. Значення `targetPort: http` посилається на порт із назвою `http` у вибраному Pod'і. У лабораторній роботі ця назва відповідає порту 80. Числове значення `targetPort: 80` також спрацювало б для цих Pod'ів.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  type: ClusterIP
  selector:
    app: web
  ports:
  - port: 8080
    targetPort: http
    protocol: TCP
```

**Порада.** Перед застосуванням маніфесту звірте селектор із мітками Pod'а, а цільовий порт — із портом, який слухає процес робочого навантаження.

| Поле | Що звіряти |
| --- | --- |
| `selector` | Кожен ключ і значення селектора мають бути на Pod'і. Додаткові мітки на Pod'і дозволені. |
| `port` | Клієнти використовують цей порт Service. |
| `targetPort` | Якщо тут число, процес на бекенді має слухати порт із цим номером. Якщо назва, контейнер має оголошувати порт із цією назвою, а процес — слухати цей порт. Якщо поле не вказано, за замовчуванням береться порт Service. |
| `protocol` | Типовий протокол — TCP. API об'єкта Service також підтримує UDP і SCTP. Процесу, що слухає UDP-порт, потрібні UDP-трафік і клієнт із підтримкою UDP. |

**Зупиніться й передбачте.** Стабільні Pod'и та Pod'и попереднього перегляду мають мітку `app: web`. Лише стабільні Pod'и додатково мають `track: stable`. Які мітки має вибирати Service, якщо трафік попереднього перегляду має залишатися окремим?

<details>
<summary>Перевірте, які Pod'и підходять</summary>

Вкажіть для цього Service обидві мітки: `app: web` і `track: stable`. Кожна обов'язкова пара має збігатися. Селектор лише з першою парою вибрав би також і Pod'и попереднього перегляду.

</details>

## Порівняння компромісів типів Service

Кожен тип доступу дає клієнтам інший спосіб дістатися робочого навантаження. У таблиці описано об'єкти Service із кластерною IP-адресою. Headless Service та ExternalName — це окремі випадки виявлення сервісів.

| Тип | Точка входу клієнта | Експлуатаційний компроміс |
| --- | --- | --- |
| **ClusterIP** | DNS-ім'я Service або кластерна IP-адреса зсередини кластера | Типовий тип. Не додає точки входу через порт вузла чи балансувальник навантаження (load balancer) провайдера. Спробувати підключитися може будь-який клієнт, який уже має до нього мережевий доступ. |
| **NodePort** | Доступна адреса вузла й виділений порт | Kubernetes відкриває порт на вузлах разом із кластерною IP-адресою. Доступність залежить від адрес вузлів, маршрутизації та правил фаєрволу. Типовий діапазон NodePort — 30000–32767, і його можна налаштувати. |
| **LoadBalancer** | Адреса або ім'я хосту, надані інтеграцією з балансувальником навантаження | Інтеграція керує зовнішнім шляхом і може створювати платну інфраструктуру. Service може очікувати на адресу, якщо жоден відповідний контролер не виділяє її. Обмеження джерел трафіку та тарифікація залежать від провайдера. |

**Порада.** Для Pod'ів оформлення замовлень, які звертаються до платежів, обирайте ClusterIP і налаштовуйте Kubernetes NetworkPolicy та авторизацію в застосунку, коли доступ потрібно обмежити. Для окремо керованого балансувальника навантаження, що пересилає трафік на адреси робочих вузлів, розгляньте NodePort і обмежте перелік джерел, які можуть звертатися до вузлів. Для клієнта, якому потрібна адреса під керуванням провайдера, порівняйте LoadBalancer зі спільною точкою входу HTTP.

Service типу LoadBalancer за замовчуванням виділяє порти вузлів. Деякі інтеграції спрямовують трафік безпосередньо до Pod'ів і підтримують встановлення `spec.allocateLoadBalancerNodePorts` у значення false. Kubernetes публікує виділену вхідну адресу або ім'я хосту у статусі Service. Кластеру kind потрібна інтеграція з балансувальником навантаження, наприклад Cloud Provider KIND, щоб налаштувати такий шлях.

**Зупиніться й передбачте.** Реалізація балансувальника навантаження спрямовує трафік безпосередньо до Pod'ів і підтримує вимкнення виділення портів вузлів. Що потрібно задати у специфікації Service, щоб не виділяти порти вузлів?

<details>
<summary>Перевірте налаштування виділення портів</summary>

Під час створення такого Service типу LoadBalancer задайте для `spec.allocateLoadBalancerNodePorts` значення false. Інтеграція з балансувальником навантаження забезпечить зовнішній шлях, а Service збереже свою кластерну IP-адресу.

</details>

## Виявлення сервісів і DNS

Для звичайного Service кластерне DNS-ім'я має вигляд `service.namespace.svc.cluster-domain`; за ним визначається кластерна IP-адреса цього Service. Домен кластера можна налаштувати. У лабораторній роботі використовується типовий домен kind — `cluster.local`.

| Клієнт | Ім'я для Service `payments` у просторі імен (namespace) `finance` |
| --- | --- |
| Pod у `finance` зі звичайним кластерним списком пошуку | `payments` |
| Pod в іншому просторі імен зі звичайним кластерним списком пошуку | `payments.finance` |
| Клієнт, що робить запит до кластерного DNS без суфіксів пошуку | `payments.finance.svc.cluster.local` — для домену лабораторної роботи |

Короткий запит для `payments` може вибрати Service у просторі імен самого клієнта. Звичайний Service може й далі повертати адресу під час DNS-запиту, навіть коли всі його готові бекенди зникли. DNS-запит перевіряє лише ім'я. Запит застосунку перевіряє шлях клієнта далі за визначення адреси.

## Селектори, кінцеві точки та зіставлення портів

Об'єкт EndpointSlice для Service має мітку `kubernetes.io/service-name`. Один Service може мати кілька об'єктів EndpointSlice. Списки портів в EndpointSlice задають порт і протокол бекенду, а умови для кожної кінцевої точки описують її готовність. Старіший API Endpoints у кожній підмножині зберігає готові адреси в `addresses`, а неготові — у `notReadyAddresses`. Якщо стара інструкція показує `kubectl get endpoints web`, стовпець `ENDPOINTS` підсумовує пари готових адрес і портів. Цей API визнано застарілим. У практичній вправі використовуються об'єкти EndpointSlice.

Розгляньте цей ілюстративний розбір для оформлення замовлень. Запит на `payments.finance:80` має потрапити до платіжного Pod'а, де процес слухає порт 8080. Service вибирає `app: payments` і використовує `targetPort: 8080`.

| Перевірка | Ілюстративний результат | Що вона встановлює |
| --- | --- | --- |
| Визначте адресу `payments.finance` із клієнтського Pod'а. | Відповідь — `10.96.40.10`. | Клієнт знайшов потрібний Service, якщо отримана адреса збігається з адресою цього Service у виводі команди з наступного рядка. |
| `kubectl get service payments -n finance` і `kubectl describe service payments -n finance` | Таблиця показує `ClusterIP`, `10.96.40.10` і `80/TCP`. Опис показує селектор `app=payments` і цільовий порт `8080/TCP`. | Клієнтський порт, селектор і порт бекенду узгоджуються із задуманим контрактом. |
| `kubectl get endpointslices -n finance -l kubernetes.io/service-name=payments -o yaml` | В EndpointSlice зазначено адресу `10.244.0.12`, `ready: true` і TCP-порт 8080. | API фіксує готового кандидата в бекенди за цією адресою та портом. |
| Надішліть запит на `http://payments.finance:80/health` із клієнтського Pod'а. | Ілюстративний застосунок відповідає HTTP 200. | Клієнтський шлях через Service і процес, що слухає порт у застосунку, спрацювали для цього запиту. |

## Діагностика Service від базових принципів

Запит через Service проходить окремі ланки. Клієнт визначає адресу Service за іменем. Селектор Service обирає Pod'и за мітками. Вибрані Pod'и з'являються як кінцеві точки, і звичайна маршрутизація Service використовує готові з них. Service зіставляє свій порт із портом бекенду, на якому процес має приймати трафік за очікуваним протоколом. Кожна перевірка нижче тестує одну ланку. **Порада.** Починайте з клієнта й зупиняйтеся на першій ланці, дані якої розходяться із задуманим контрактом.

**Порада.** Для звичайного Service із кластерною IP-адресою дотримуйтеся цього порядку. Кожна гілка «Ні» підказує, що перевірити далі.

```mermaid
flowchart TD
    Start[Request through the Service fails] --> Q1{Name resolves from the client Pod?}
    Q1 -->|No| F1[Check the queried name, namespace and cluster domain]
    Q1 -->|Yes| Q2{Answer matches the intended cluster IP?}
    Q2 -->|No| F2[Name reached another record, often a same-named Service in the caller's namespace: qualify the name]
    Q2 -->|Yes| Q3{EndpointSlices list endpoints?}
    Q3 -->|No| F3[Compare the Service selector with the Pod labels]
    Q3 -->|Yes| Q4{Endpoints ready?}
    Q4 -->|No| F4[Describe the Pod: readiness probe failures and container state]
    Q4 -->|Yes| Q5{Request to an endpoint address and slice port succeeds?}
    Q5 -->|No| F5[Compare targetPort with the process listener, and check NetworkPolicy]
    Q5 -->|Yes| F6[Check the Service port, protocol, NetworkPolicy and Service proxy]
```

1. **Від імені до адреси.** Для звичайного Service DNS-запит із клієнтського Pod'а повертає `CLUSTER-IP` цього Service. Невдалий DNS-запит може виникати через запитуване ім'я, його простір імен, домен кластера, список пошуку DNS у Pod'і або сам кластерний DNS. Інша адреса показує, що ім'я привело не до потрібного Service; однією з причин буває однойменний Service у просторі імен клієнта. **Порада.** Шукайте саме те ім'я, яке використовує застосунок, із клієнтського Pod'а у просторі імен клієнта.
2. **Від Service до Pod'ів.** Service вибирає Pod лише тоді, коли кожен ключ і значення селектора є серед міток Pod'а. Коли він не вибирає жодного Pod'а, його об'єкти EndpointSlice не містять жодної кінцевої точки, хоча DNS і далі визначає адресу Service. **Порада.** Порівняйте селектор із `kubectl describe service` з виводом `kubectl get pods --show-labels`, а потім виправте селектор або мітки шаблону Pod'а, а не DNS.
3. **Від Pod'ів до готових кінцевих точок.** Кожна кінцева точка має умову `ready`, і звичайна маршрутизація Service використовує готові кінцеві точки. Для Pod'а ця умова залежить від його готовності, а kubelet записує невдалі проби як події (Event) Pod'а. **Порада.** Для кінцевих точок із `ready: false` прочитайте `kubectl describe pod`, щоб побачити невдалі проби й стан контейнера.
4. **Від порту Service до процесу, що слухає порт.** Порт в EndpointSlice — це порт бекенду, на який перетворюється `targetPort` об'єкта Service. Запит із клієнтського Pod'а на адресу кінцевої точки за цим портом оминає Service. Він не проходить, коли жоден процес не слухає цей порт або коли трафік блокує NetworkPolicy. **Порада.** Виконайте такий прямий запит, а потім порівняйте `targetPort` і будь-який іменований порт контейнера з портом, який процес справді слухає.
5. **Порт і протокол Service.** Service відкриває порти, перелічені в `spec.ports`, кожен із власним полем `protocol`. **Порада.** Коли Pod відповідає напряму, а адреса Service — ні, надішліть запит на адресу Service за портом Service із протоколом бекенду. Перевірте `spec.ports`, `protocol` і можливу NetworkPolicy, перш ніж підозрювати проксі Service.

Запис `containerPort` не визначає доступність. Процес, який слухає типову адресу `0.0.0.0` усередині контейнера, доступний через мережу, навіть якщо порт не вказано в списку. **Порада.** Порівнюйте порт в EndpointSlice із портом, який застосунок справді слухає, а не лише зі специфікацією Pod'а.

**Порада.** Коли клієнт перебуває за межами кластера, спершу перевірте тип Service. Service типу ClusterIP не додає порту вузла чи балансувальника навантаження провайдера. Шлях через NodePort залежить від адрес вузлів, маршрутизації та правил фаєрволу. LoadBalancer, який показує `<pending>` у стовпці `EXTERNAL-IP`, очікує, поки інтеграція виділить адресу.

### Покроковий розбір: DNS і кінцеві точки здаються справними, але запити не проходять

**Гіпотетичний сценарій.** Застосунок оформлення замовлень звертається до `payments.finance:80` і тепер отримує помилки. Хтось відредагував Service для платежів і видалив рядок `targetPort`. **Порада.** Перевіряйте ланки по черзі й нічого не змінюйте, доки факти не вкажуть на зламану ланку.

**Зупиніться й передбачте.** Перш ніж читати кроки, вирішіть, яку перевірку ви запустите першою і який результат поведе вас до наступної ланки.

| Крок | Ілюстративні дані | Що це підтверджує або відкидає |
| --- | --- | --- |
| 1. Із Pod'а оформлення замовлень визначте адресу `payments.finance`. | Відповідь — `10.96.40.10`, кластерна IP-адреса зі списку об'єктів Service. | Ім'я, простір імен і домен кластера правильні. |
| 2. `kubectl describe service payments -n finance` | Селектор `app=payments`. Порт `80/TCP`. TargetPort `80/TCP`. | Селектор здається правильним. Цільовий порт не задано, тому взято порт Service. |
| 3. `kubectl get endpointslices -n finance -l kubernetes.io/service-name=payments -o yaml` | Адреса `10.244.0.12`, `ready: true`, порт `80`. | Селектор знаходить готовий Pod, отже проблема не у виборі Pod'ів і не в готовності. |
| 4. Із Pod'а оформлення замовлень виконайте `wget -qO- http://10.244.0.12:80/health` | Запит завершується помилкою. | Pod не обслуговує запити на порту з EndpointSlice. |
| 5. Із Pod'а оформлення замовлень виконайте `wget -qO- http://10.244.0.12:8080/health` | Застосунок відповідає. | Застосунок слухає порт 8080, тож Service зіставляє свій порт не з тим портом бекенду. |

Кроки 4 і 5 оминають Service та звертаються безпосередньо до Pod'а за його портом. Вони відокремлюють процес, що слухає порт у застосунку, від зіставлення портів у Service. **Порада.** Відновіть `targetPort: 8080` або назвіть порт контейнера й вкажіть цю назву в `targetPort`. Потім переконайтеся, що в EndpointSlice зазначено порт 8080, і повторіть запит на `payments.finance:80`.

## Чи знали ви?

Один бекенд Service може з'явитися більш ніж в одному об'єкті EndpointSlice, поки Kubernetes оновлює ці об'єкти. **Порада.** Для повного обліку об'єднуйте всі об'єкти EndpointSlice і враховуйте дублікати записів кінцевих точок.

## Типові помилки

Кожен рядок поєднує помилку зі слідами, які вона залишає. **Порада.** Застосовуйте виправлення лише після того, як ці дані підтвердять помилку.

| Помилка | Що ви спостерігаєте | Виправлення |
| --- | --- | --- |
| Клієнт зберігає IP-адресу Pod'а. | Запити перестають проходити після того, як Deployment замінює цей Pod. | Налаштуйте клієнт на використання DNS-імені Service. |
| Значення селектора відрізняється від мітки в шаблоні Pod'а. | DNS визначає адресу Service, а його об'єкти EndpointSlice не містять жодної кінцевої точки. | Виправте селектор або мітку в шаблоні, а потім перевірте наявність готових кінцевих точок. |
| `targetPort` пропущено або він застарів і більше не збігається з портом процесу. | Готові кінцеві точки є, але запити на порт з EndpointSlice завершуються помилкою. | Спрямуйте `targetPort` на реальний порт процесу або на іменований порт контейнера. |
| З іншого простору імен використовується коротке ім'я Service. | DNS-запит завершується помилкою або повертає власний однойменний Service у просторі імен клієнта. | Використовуйте `service.namespace` або повне ім'я з доменом кластера. |
| За портом без поля `protocol` працює UDP-бекенд. | Адреса за іменем визначається, але порт Service використовує TCP. | Вкажіть `protocol: UDP` і правильний `targetPort`. |
| ClusterIP сприймають як засіб контролю доступу. | Будь-який клієнт, який уже має доступ до Service, може спробувати підключитися. | Використовуйте підтримувану NetworkPolicy та авторизацію в застосунку. |

Під час оновлення в кластері можуть недовго працювати Pod'и, що слухають різні номери портів. Коли обидві ревізії оголошують однакову назву порту, Service з іменованим цільовим портом може спрямовувати трафік на номер кожної ревізії. Kubernetes може розмістити різні числові порти в різних об'єктах EndpointSlice. Числовий цільовий порт залишається незмінним протягом усього оновлення.

## Тест

<details>
<summary>Клієнт зберігає IP-адресу Pod'а й перестає працювати після того, як Deployment замінює цей Pod. Що ви зміните?</summary>

**Порада.** Налаштуйте клієнт на використання DNS-імені Service. Звичайний Service зберігає власну адресу, коли Deployment замінює Pod. Новий Pod на заміну може отримати іншу IP-адресу.

</details>

<details>
<summary>Кеш платежів має бути доступним лише для Pod'ів оформлення замовлень. Чи забезпечує вибір ClusterIP таку політику доступу клієнтів?</summary>

ClusterIP надає Service внутрішньокластерну точку входу. **Порада.** Використовуйте підтримувану NetworkPolicy та авторизацію в застосунку, коли доступ потрібно обмежити конкретними клієнтами. Тип Service визначає точку входу, а ці механізми обмежують доступ через неї.

</details>

<details>
<summary>Селектор Service вимагає <code>app: frontend</code> і <code>tier: web</code>. Pod'и мають <code>app: frontend</code> і <code>env: prod</code>. Про що свідчить успішний DNS-запит?</summary>

DNS може визначити кластерну IP-адресу Service без жодного готового бекенду. Тут Pod'ам бракує обов'язкової мітки `tier`. Service вибирає Pod'и, у яких збігаються обидві пари.

</details>

<details>
<summary>І <code>default</code>, і <code>finance</code> мають Service із назвою <code>payments</code>. Клієнту в <code>default</code> потрібен Service із простору імен finance. Яке ім'я визначає саме його?</summary>

Використовуйте `payments.finance` зі звичайним кластерним шляхом пошуку або `payments.finance.svc.cluster.local` у кластері з таким доменом. Короткий запит `payments` може вибрати локальний Service.

</details>

<details>
<summary>Бекенд слухає TCP-порт 3000, але його клієнти звертаються до порту 80. Які числа мають бути в маніфесті Service?</summary>

Вкажіть `port: 80` і `targetPort: 3000` із протоколом TCP. Перший — це порт, який клієнти використовують за адресою Service. Другий спрямовує цей трафік до процесу, що слухає порт.

</details>

<details>
<summary>Команді потрібна зовнішня адреса під керуванням провайдера на стандартному порту. Що варто перевірити перед вибором LoadBalancer?</summary>

**Порада.** З'ясуйте, яка інтеграція виділяє адресу, а також перевірте заплановану відкритість у мережі й вартість. Service типу LoadBalancer запитує інфраструктуру в цієї інтеграції. За замовчуванням він може виділяти порти вузлів, тому перевірте фактичний шлях пересилання трафіку у провайдера.

</details>

<details>
<summary>UDP-клієнт може визначити адресу свого Service за іменем, але в описі порту Service пропущено <code>protocol</code>. Де тут невідповідність?</summary>

За замовчуванням Service використовує TCP. Бекенду, що приймає лише UDP, потрібен порт Service із `protocol: UDP` і правильним цільовим портом. DNS-запис може бути правильним, тоді як налаштування транспортного протоколу хибне.

</details>

## Практична вправа

**Гіпотетичний сценарій.** Застосунку оформлення замовлень потрібна стабільна адреса для робочого навантаження вебсервера. Реалізуйте внутрішньокластерний Service, переконайтеся, що клієнт може до нього дістатися, і продіагностуйте помилку в селекторі, не замінюючи Service. Порівняйте інший тип Service, перш ніж відкривати щось за межами кластера.

Необов'язковий 25-хвилинний браузерний сценарій за посиланням вище охоплює ClusterIP, запит усередині кластера та створення NodePort у реальному часі. Локальна вправа нижче містить діагностику через EndpointSlice і відновлення роботи.

### Підготовка

Використовуйте один окремий термінал Bash. Виконуйте блоки по черзі й не закривайте термінал до прибирання. Якщо команда несподівано завершиться помилкою, зупиніться й прочитайте текст помилки. Використовуйте контекст Docker із локальним Unix-сокетом і залиште змінну `DOCKER_HOST` не заданою.

**Знімок версій інструментів і образів, грудень 2026 року.** У цій вправі використовуються kind v0.33.0, клієнт kubectl v1.37 і зафіксований образ kind для Kubernetes v1.37.0. Перед повторним використанням цього налаштування перевірте зафіксовані версії інструментів і образів. Образи вузла, nginx і BusyBox нижче вказано за тегом і дайджестом.

Підготовка створює приватний kubeconfig і зберігає ідентифікатори демона Docker та вузла для прибирання. Допоміжна функція `slab` передає цей kubeconfig, контекст кластера й типовий простір імен лабораторної роботи у свої запити kubectl.

<details>
<summary>Створіть тимчасовий кластер</summary>

```bash
slab_check_docker() {
  local endpoint
  [[ ! ${DOCKER_HOST+x} ]] || { echo 'Unset DOCKER_HOST before using this lab.' >&2; return 1; }
  endpoint=$(docker context inspect --format '{{.Endpoints.docker.Host}}') || return 1
  [[ $endpoint == unix://* ]] || { echo 'Select a local Unix-socket Docker context.' >&2; return 1; }
}

slab_setup() {
  [[ -z ${SLAB_DIR:-} ]] || { echo 'Use Cleanup before repeating Setup.' >&2; return 1; }
  slab_check_docker || return 1
  SLAB_DOCKER_ID=$(docker info --format '{{.ID}}') && [[ -n $SLAB_DOCKER_ID ]] || return 1
  SLAB_DIR=$(mktemp -d "${TMPDIR:-/tmp}/kb-service.XXXXXXXX") || return 1
  local suffix=${SLAB_DIR##*.} clusters
  SLAB_CLUSTER=kb-service-${suffix,,}
  SLAB_CONFIG=$SLAB_DIR/kubeconfig
  SLAB_NGINX=nginx:1.30.8@sha256:755983e0e0e568e4c86297cc91485d7a6f9fb73e42d8a19cdba3eac9e8b8cfc9
  SLAB_BUSYBOX=busybox:1.37.0@sha256:a7dbc319b1438115a207e11930dc4bb3e643dcb3ec0bdd694bb36cd8fad289ec
  printf 'Lab cluster: %s\nLab workspace: %s\n' "$SLAB_CLUSTER" "$SLAB_DIR"
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$SLAB_CLUSTER" <<<"$clusters"; then
    echo 'Cluster name in use. Stop here.' >&2
    return 1
  fi
  KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$SLAB_CLUSTER" \
    --kubeconfig "$SLAB_CONFIG" --wait 180s \
    --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 || return 1
  SLAB_NODE=$(docker inspect --type container --format '{{.Id}}' "$SLAB_CLUSTER-control-plane") || return 1
  [[ $SLAB_NODE =~ ^[0-9a-f]{64}$ ]]
}

slab() {
  [[ -n ${SLAB_NODE:-} && -s $SLAB_CONFIG ]] || { echo 'Complete Setup first.' >&2; return 1; }
  command kubectl --kubeconfig "$SLAB_CONFIG" --context "kind-$SLAB_CLUSTER" --namespace service-lab "$@"
}

kind version
SLAB_CLIENT=$(kubectl version --client)
grep '^Client Version: v1\.37\.' <<<"$SLAB_CLIENT"
slab_setup
SLAB_VERSION=$(slab version)
grep '^Server Version: v1\.37\.' <<<"$SLAB_VERSION"
slab create namespace service-lab
slab --namespace kube-system rollout status deployment/coredns --timeout=120s
```

</details>

Перевірте рядки версій клієнта й сервера та результат створення простору імен. **Порада.** Якщо перевірка Docker завершиться помилкою, перевірте кінцеву точку вибраного контексту. Якщо підготовка перерветься, попросіть власника кінцевої точки Docker назвати ресурси лабораторної роботи, перш ніж прибирати їх вручну.

### Завдання 1. Створіть робоче навантаження з іменованим портом

Створіть три репліки `web`. Знайдіть мітку Pod'а, яку зможе вибрати Service, а також назву й номер порту, який слухає процес. До завершення перевірки оновлення передбачте, що саме має зафіксувати HTTP-проба готовності, перш ніж контейнер стане готовим.

<details>
<summary>Підказка щодо робочого навантаження</summary>

Селектор Deployment і мітка шаблону Pod'а утворюють один зв'язок. Service використає мітку Pod'а в другому зв'язку. Знайдіть іменований порт і простежте, як проба звертається до цього порту.

</details>

<details>
<summary>Застосуйте робоче навантаження й перевірте мітки Pod'ів</summary>

```bash
slab apply -f - <<YAML
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: nginx
        image: $SLAB_NGINX
        ports:
        - name: http
          containerPort: 80
        readinessProbe:
          httpGet:
            path: /
            port: http
YAML
slab rollout status deployment/web --timeout=120s
slab get pods -l app=web --show-labels
```

</details>

Перевірте наявність трьох готових Pod'ів із міткою `app=web`. HTTP-проба використовує іменований порт і позначає контейнер готовим після успішної перевірки. **Порада.** Якщо перевірка оновлення завершиться помилкою, огляньте Pod'и та їхні події. Перевірте стан контейнера, чи не очікує він на завантаження образу, і прочитайте повідомлення про невдалі проби в подіях.

### Завдання 2. Створіть внутрішньокластерний Service і перевірте його порти бекендів

Напишіть маніфест ClusterIP для клієнтів на порту 8080. Він має вибирати три Pod'и `web` і використовувати їхній іменований цільовий порт. Передбачте кількість готових адрес і номер порту, які ви очікуєте побачити в об'єктах EndpointSlice.

<details>
<summary>Підказка щодо двох номерів портів</summary>

Візьміть клієнтський порт з умови завдання. Визначте цільовий порт за назвою порту контейнера в Deployment. Знайдіть об'єкти EndpointSlice за міткою з назвою Service.

</details>

<details>
<summary>Застосуйте Service, дочекайтеся появи бекендів і перевірте його</summary>

```bash
slab_ready_addresses() {
  slab get endpointslices --request-timeout=5s -l kubernetes.io/service-name=web \
    -o go-template='{{range .items}}{{range .endpoints}}{{if .conditions.ready}}{{index .addresses 0}}{{" "}}{{end}}{{end}}{{end}}'
}

slab_wait_ready() {
  local expected=$1 deadline=$((SECONDS + 60)) result=
  local -a addresses
  while (( SECONDS < deadline )); do
    result=$(slab_ready_addresses) || return 1
    read -r -a addresses <<<"$result"
    if (( ${#addresses[@]} == expected )); then
      printf 'Ready backend addresses: %s\n' "$expected"
      return 0
    fi
    sleep 1
  done
  printf 'Expected %s ready addresses. Last result: %s\n' "$expected" "$result" >&2
  return 1
}

slab apply -f - <<'YAML'
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  type: ClusterIP
  selector:
    app: web
  ports:
  - port: 8080
    targetPort: http
    protocol: TCP
YAML
SLAB_IP=$(slab get service web -o jsonpath='{.spec.clusterIP}')
[[ -n $SLAB_IP && $SLAB_IP != None ]]
slab_wait_ready 3
slab get service web
slab get endpointslices -l kubernetes.io/service-name=web -o yaml
```

</details>

Переконайтеся, що таблиця Service показує ClusterIP і порт 8080/TCP. Готові адреси належать трьом Pod'ам, а порт в EndpointSlice — 80. Очікування читає всі об'єкти EndpointSlice, доки не побачить очікувану кількість або не спливе відведений час. Об'єкт EndpointSlice без кінцевих точок додає нуль адрес. **Порада.** У разі перевищення часу очікування порівняйте селектор Service, мітки Pod'ів та умови готовності, перш ніж редагувати маніфест.

### Завдання 3. Перевірте визначення адреси за іменем і HTTP-відповідь

Скористайтеся клієнтським Pod'ом, щоб визначити адресу за іменем із простором імен і виконати HTTP-запит. Занотуйте адресу й ознаку з тіла відповіді. Яке з цих спостережень перевіряє процес, що слухає порт у застосунку?

<details>
<summary>Підказка щодо клієнтського запиту</summary>

Використайте кластерну IP-адресу для порівняння з відповіддю DNS. Надішліть HTTP-запит на порт Service із завдання 2. Цільовий порт належить до шляху бекенду.

</details>

<details>
<summary>Знайдіть Service через DNS і завантажте сторінку</summary>

```bash
SLAB_DNS=web.service-lab.svc.cluster.local
SLAB_HTTP="http://$SLAB_DNS:8080/"
slab run client --image="$SLAB_BUSYBOX" --restart=Never --command -- sleep 86400
slab wait --for=condition=Ready pod/client --timeout=120s
slab exec client -- nslookup "$SLAB_DNS"
slab_wait_http() {
  local expected=$1 deadline=$((SECONDS + 30)) result
  while (( SECONDS < deadline )); do
    result=$(slab exec client -- sh -c '
      if wget -T 5 -qO- "$1"; then
        printf "\nHTTP check: reachable\n"
      else
        printf "\nHTTP check: request failed\n"
      fi
    ' sh "$SLAB_HTTP") || return 1
    if [[ ${result##*$'\n'} == "HTTP check: $expected" ]]; then
      printf '%s\n' "$result"
      return 0
    fi
    sleep 1
  done
  printf 'HTTP check did not reach the expected state: %s\n' "$expected" >&2
  return 1
}
slab_wait_http reachable
```

</details>

Переконайтеся, що DNS-запит повертає IP-адресу Service, а HTTP-запит завантажує вітальну сторінку nginx. **Порада.** Якщо DNS-запит не спрацював, перевірте запитуване ім'я, простір імен і домен кластера. Якщо DNS-запит працює, але HTTP-запит завершується помилкою, перевірте умови бекендів і зіставлення портів.

### Завдання 4. Порівняйте NodePort, не виділяючи його

Колега пропонує відкрити лабораторний вебсервер на вузлі. Згенеруйте приклад NodePort на боці клієнта й перевірте, які поля потрібно було б змінити перед його використанням. Поясніть, чому для лабораторного клієнта достатньо наявного ClusterIP.

<details>
<summary>Порівняйте запропоноване й чинне визначення Service</summary>

```bash
slab create service nodeport web-external --tcp=8080:80 --dry-run=client -o yaml
slab get service web -o yaml
```

</details>

Згенерований Service має тип NodePort і селектор `app: web-external`. Попередній перегляд не надсилає запиту на створення. **Порада.** Порівняйте цей зразок із Service, створеним у завданні 2. Перевірте, які Pod'и вибирає кожен селектор і яку точку входу додав би NodePort.

### Завдання 5. Продіагностуйте зміну селектора й перевірте відновлення

Зробіть описку в селекторі, змінивши потрібне значення мітки. Передбачте, чи зміниться IP-адреса Service або відповідь DNS. Перш ніж відновити селектор, зберіть дані, за якими можна відрізнити проблему з бекендами від проблеми з визначенням адреси за іменем.

<details>
<summary>Підказка щодо розрізнення DNS і складу бекендів</summary>

Перевірте те саме ім'я з того самого клієнта. Порівняйте вибрані мітки й об'єкти EndpointSlice незалежно від відповіді DNS.

</details>

<details>
<summary>Створіть невідповідність і перевірте її наслідки</summary>

```bash
slab patch service web -p '{"spec":{"selector":{"app":"missing-web"}}}'
slab_wait_ready 0
slab get pods -l app=web --show-labels
slab get endpointslices -l kubernetes.io/service-name=web -o yaml
slab exec client -- nslookup "$SLAB_DNS"
slab_wait_http "request failed"
```

</details>

Переконайтеся, що DNS-запит і далі повертає IP-адресу Service, читання EndpointSlice знаходить нуль готових адрес бекендів, а HTTP-перевірка повідомляє про невдалий запит. Тепер Service шукає `app: missing-web`, тоді як Pod'и й далі мають `app: web`.

<details>
<summary>Відновіть відповідність і повторіть перевірку HTTP</summary>

```bash
slab patch service web -p '{"spec":{"selector":{"app":"web"}}}'
slab_wait_ready 3
slab_wait_http reachable
```

</details>

Переконайтеся, що три готові адреси повернулися, а клієнт знову завантажує вітальну сторінку. Перевірка відновлення дає пересиланню трафіку Service час наздогнати стан API. Поясніть, чому зміна DNS залишила б невідповідний селектор на місці.

### Прибирання

Коли завершите або перервете лабораторну роботу, виконайте прибирання в тому самому терміналі, якщо підготовка вже записала ідентифікатор вузла. Прибирання перевіряє демон Docker, назву активного кластера та ідентифікатор вузла перед видаленням кластера. Після підтвердження відсутності кластера воно видаляє приватний kubeconfig і порожній робочий каталог.

<details>
<summary>Видаліть лабораторний кластер і приватний робочий каталог</summary>

```bash
slab_cleanup() {
  local clusters node
  [[ -n ${SLAB_NODE:-} ]] || { echo 'No recorded lab node ID. Stop here.' >&2; return 1; }
  slab_check_docker || return 1
  if [[ $(docker info --format '{{.ID}}') != "$SLAB_DOCKER_ID" ]]; then
    echo 'Docker daemon changed or could not be read.' >&2
    return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$SLAB_CLUSTER" <<<"$clusters"; then
    node=$(docker inspect --type container --format '{{.Id}}' "$SLAB_CLUSTER-control-plane") || return 1
    [[ $node == "$SLAB_NODE" ]] || { echo 'Lab node ID changed. Stop here.' >&2; return 1; }
    KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$SLAB_CLUSTER" --kubeconfig "$SLAB_CONFIG" || return 1
  fi
  clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters) || return 1
  if grep -Fxq -- "$SLAB_CLUSTER" <<<"$clusters"; then
    echo 'Lab cluster is still present.' >&2
    return 1
  fi
  if [[ -e $SLAB_CONFIG ]]; then
    rm -- "$SLAB_CONFIG" || return 1
  fi
  rmdir -- "$SLAB_DIR" || return 1
  printf 'Removed lab cluster and workspace: %s\n' "$SLAB_CLUSTER"
  unset SLAB_NODE SLAB_DIR SLAB_DOCKER_ID
}

slab_cleanup
```

</details>

**Порада.** Якщо перевірка демона або вузла завершиться помилкою, збережіть ідентифікатори й перевірте початкову кінцеву точку. Якщо кластера вже немає, але в робочому каталозі є інший файл, огляньте його перед видаленням.

### Перевірка на новому прикладі. Продіагностуйте чотири збої Service

Відпрацюйте навички порівняння й діагностики на чотирьох випадках, що спираються на завдання 4 і 5 та схему діагностики вище. Для кожного випадку запишіть своє рішення, перш ніж відкривати пояснення.

**Збій під час оновлення.** DNS працює, а об'єкти EndpointSlice містять готові адреси. Оновлення API каталогу зберігає селектор і порт Service, але нові Pod'и слухають порт 9090. Старі Pod'и й далі слухають порт 8080. Обидві версії проходять власні проби готовності. Service має числовий `targetPort: 8080`. Передбачте, які запити можуть не пройти, що ви порівняєте з портами в EndpointSlice і як зберегти доступність обох версій під час наступного оновлення.

<details>
<summary>Перевірте діагностику оновлення</summary>

Запити, переслані до нових Pod'ів на порт 8080, можуть не пройти, бо новий процес слухає порт 9090. Порівняйте порт, який слухає процес кожної ревізії, із портом кінцевої точки. **Порада.** Під час запланованого оновлення зробіть так, щоб обидва шаблони Pod'а оголошували однакову назву порту, і переведіть Service на цю назву ще до появи ревізії з новим номером. Перевірте порти в EndpointSlice для обох версій і виконайте клієнтський запит під час оновлення.

</details>

**Зовнішня адреса в стані очікування.** Service типу LoadBalancer у локальному кластері kind показує `<pending>` у стовпці `EXTERNAL-IP`. Його перевірки DNS і внутрішньокластерного HTTP проходять успішно. Кластер не має інтеграції з балансувальником навантаження. Поясніть відсутність адреси та виберіть тип Service для клієнта, що працює всередині кластера.

<details>
<summary>Перевірте діагностику зовнішньої адреси</summary>

Service працює на своєму внутрішньокластерному шляху. Зовнішню адресу виділяє окрема інтеграція. У цьому кластері її немає, тому нікому заповнити вхідний статус Service. **Порада.** Для внутрішнього клієнта обирайте ClusterIP. Якщо з'явиться вимога обслуговувати зовнішнього клієнта, перевірте, яку інтеграцію та мережевий шлях може надати кластер.

</details>

**Мітки збігаються, але жоден Pod не готовий.** Service вибирає `app: catalog`, і Pod'и каталогу мають цю мітку. DNS повертає кластерну IP-адресу. Об'єкти EndpointSlice містять три кінцеві точки, кожна з яких має `ready: false`. Події Pod'а показують невдалі проби готовності для шляху `/healthz`, який застосунок не обслуговує. Передбачте, чи надсилатиме Service запити на ці Pod'и, яка ланка в схемі діагностики зламана і що ви зміните.

<details>
<summary>Перевірте діагностику готовності</summary>

Звичайна маршрутизація Service використовує готові кінцеві точки, тому ці Pod'и не отримують звичайного трафіку Service. Ланка селектора працює, оскільки кінцеві точки існують. Зламана ланка — готовність. **Порада.** Спрямуйте пробу готовності на шлях, який обслуговує застосунок, або додайте таку кінцеву точку перевірки працездатності в застосунок. Потім переконайтеся, що в об'єктах EndpointSlice з'явилося `ready: true`, і повторіть запит через Service.

</details>

**Ім'я працює лише в одному просторі імен.** Клієнтський Pod у `default` надсилає запит на `http://catalog:8080/`. Service `catalog` розміщено в просторі імен `shop`, а в `default` немає Service із такою назвою. DNS-запит завершується помилкою. Із Pod'а в `shop` той самий запит проходить успішно. Поясніть різницю й назвіть найменше виправлення в конфігурації клієнта.

<details>
<summary>Перевірте діагностику простору імен</summary>

Коротке ім'я `catalog` спершу доповнюється власним простором імен клієнта, тому клієнт у `default` не знаходить Service у `shop`. Service та його бекенди справні, адже той самий запит працює з `shop`. **Порада.** Налаштуйте клієнт на `catalog.shop` або на повне ім'я з доменом кластера. Потім повторіть пошук імені й запит із клієнтського Pod'а.

</details>

### Критерії успіху

- [ ] Запишіть стабільне DNS-ім'я та порт Service, які ви вкажете в конфігурації клієнта.
- [ ] Поясніть додаткові припущення щодо доступності та зміну селектора у зразку NodePort.
- [ ] Запишіть три придатні адреси бекендів і різницю між портом Service та портом в EndpointSlice.
- [ ] Поясніть робочу відповідь DNS за нуля готових бекендів і зафіксуйте як невдалий HTTP-запит, так і успішну відповідь після відновлення.
- [ ] Підтвердьте, що тимчасовий кластер і приватний робочий каталог видалено.

## Джерела

- [Kubernetes: об'єкти Service](https://kubernetes.io/docs/concepts/services-networking/service/)
- [Kubernetes: DNS для об'єктів Service і Pod'ів](https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/)
- [Kubernetes: об'єкти EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)
- [Kubernetes: віртуальні IP-адреси та проксі Service](https://kubernetes.io/docs/reference/networking/virtual-ips/)
- [Kubernetes: діагностика об'єктів Service](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
- [Типи Service API для тегу цієї вправи](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/core/v1/types.go)
- [Типи EndpointSlice API для тегу цієї вправи](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.37.0/staging/src/k8s.io/api/discovery/v1/types.go)
- [Швидкий старт із kind](https://kind.sigs.k8s.io/docs/user/quick-start/)
- [Випуск kind і зафіксовані образи вузлів](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0)

## Наступний модуль

[Модуль 1.6: Об'єкти ConfigMap і Secret](../module-1.6-configmaps-secrets/) показує, як робочі навантаження отримують конфігурацію окремо від своїх образів.
