# Ukrainian words for KubeDojo pages

For #2291. The word list for every new or renewed Ukrainian page, first for Fundamentals.
Where the glossary page or an older translation differs, this list wins.

Sources, in this order: ULIF and VESUM for the word and its forms, Правопис 2019 for spelling, СУМ-20
for what they lack, then the usage of the Ukrainian Kubernetes documentation. The 24 terms of the
cloud dictionary (#4963) are marked •. No Russian sources, no СУМ-11.

## Rules

1. **Stays in English:** Kubernetes object names (Pod, Service, Deployment, Node as an object, Namespace
   as an object, ConfigMap, Secret, EndpointSlice), field names, commands, tool and product names, and
   everything in a code block: commands, comments, output and diagrams, byte for byte.
2. **Object names in a sentence.** Pod takes Ukrainian endings after an apostrophe: Pod, Pod'а, Pod'у,
   Pod'ом, у Pod'і, Pod'и, Pod'ів, Pod'ам, Pod'ами, у Pod'ах. Every other object name keeps one form and
   is masculine. Show case and number with a Ukrainian word: «об'єкти Service», «у маніфесті
   Deployment», «два об'єкти ConfigMap». Never an English plural: not «Pods», not «Services».
3. **Object or idea.** The API object is Service or Namespace; the general idea is «сервіс» or «простір
   імен». A physical or virtual machine in the cluster is «вузол».
4. **First use.** Give the English term in brackets once, if the reader will meet it in commands,
   documentation or an exam: «мітка (label)». After that only the Ukrainian word.
5. **Commands.** Address the reader as «ви» in the imperative: «запустіть», «перевірте», «порівняйте».
6. **Punctuation.** «Ялинки» for quotes, an em dash with spaces between parts of a sentence, an en dash
   without spaces for ranges (70–100), the apostrophe `'`.
7. **Sense, not word order.** One English sentence may become two Ukrainian ones or the other way round.
   Every fact, condition, number and «може / має / лише» stays; nothing is added.
8. If a word is not in the list and not in ULIF or VESUM, look for one that is. If there is none, use
   the usual technical word and tell the coordinator.

## Page parts

| English | Ukrainian |
|---|---|
| Module 1.5 | Модуль 1.5 |
| Complexity | Складність |
| Time to Complete | Час на виконання |
| Prerequisites (line in a lesson) | Передумови |
| What You'll Be Able to Do | Що ви зможете робити |
| Why This Module Matters | Чому цей модуль важливий |
| Did You Know? | Чи знали ви? |
| Common Mistakes | Типові помилки |
| Quiz | Тест |
| Hands-On Exercise | Практична вправа |
| Setup / Cleanup | Підготовка / Прибирання |
| Task 1 | Завдання 1 |
| Hint | Підказка |
| Success Criteria | Критерії успіху |
| Sources | Джерела |
| Next Module | Наступний модуль |
| Hypothetical scenario | Гіпотетичний сценарій |
| Lesson advice | Порада |
| Transfer, Transfer check | Перевірка на новому прикладі |
| Pause and predict | Зупиніться й передбачте |
| Fundamentals | Основи |
| Zero to Terminal | Від нуля до термінала |

## Words

The form in brackets is the genitive, given where people often get it wrong.

| English | Ukrainian | Not |
|---|---|---|
| annotation | анотація | |
| API server | API-сервер | |
| application • | застосунок (застосунку) | додаток |
| authorization / authentication | авторизація / автентифікація | |
| canary release • | канарковий випуск; canary deployment — канаркове розгортання | канарковий деплоймент |
| client | клієнт | |
| cloud | хмара | |
| cluster • | кластер (кластера) | |
| command line | командний рядок | |
| container • | контейнер | |
| container image • | образ контейнера (образу) | імідж |
| container runtime • | середовище виконання контейнерів | рантайм |
| control plane • | площина управління | панель управління |
| controller | контролер | |
| CPU | процесор; у ресурсах Kubernetes — CPU | |
| data plane | площина даних | |
| default | типовий, за замовчуванням | по замовчуванню |
| deployment (the action) | розгортання | деплоймент, деплой |
| desired state / actual state | бажаний стан / фактичний стан | |
| digest | дайджест | |
| directory / folder | каталог (каталогу) / тека | директорія |
| disk, storage | диск (диска), сховище | |
| endpoint | кінцева точка | ендпоінт |
| event | подія; об'єкт — Event | |
| field | поле | |
| file | файл (файлу) | |
| firewall • | фаєрвол (фаєрволу) | файрвол |
| host | хост (хосту) | |
| idempotent • | ідемпотентний | |
| immutable infrastructure • | незмінна інфраструктура | |
| infrastructure as code • | інфраструктура як код (інфраструктури як коду) | |
| kernel | ядро | |
| label | мітка | лейбл |
| layer (of an image) | шар (шару) | |
| listener | процес, що слухає порт | слухач |
| load | навантаження | |
| look (seem) | здаватися, мати вигляд | виглядати |
| delivery (of software) | доставляння; continuous delivery — безперервне доставляння | доставка |
| load balancer • | балансувальник навантаження | |
| logs / logging • | журнал, журнали / логування | логи |
| manifest | маніфест (маніфесту) | |
| memory | пам'ять | |
| microservice • | мікросервіс | |
| namespace • | простір імен | неймспейс |
| node • | вузол (вузла); worker node — робочий вузол | нода |
| observability • | спостережуваність | |
| operating system | операційна система | |
| orchestration • | оркестрування контейнерів | оркестрація |
| output (of a command) | вивід (виводу) | |
| patch, patching | виправлення, встановлення виправлень | лише «оновлення безпеки» |
| pod • | Pod (Pod'а) | под, Под |
| port | порт (порту) | |
| port mapping | зіставлення портів | мапінг |
| probe, readiness probe | проба, проба готовності | |
| production (environment) | промислове середовище; staging — проміжне середовище | робоче середовище |
| prompt (in a terminal) | запрошення | промпт |
| pull an image | завантажити образ | спулити |
| quota | квота | |
| ready / readiness | готовий / готовність | |
| include, cover | містити, охоплювати | включати |
| registry | реєстр | |
| replica | репліка | |
| request (a query; CPU and memory of a container) | запит (запиту) | |
| request (three replicas, a state) | задати, указати | запитати |
| resolve (a name) | визначити адресу за іменем | резолвити |
| rollback • | відкочування | відкат |
| rollout | оновлення; rolling update — поступове оновлення | ролаут |
| route, routing | маршрут, маршрутизація; to route — спрямовувати | роутинг, маршрутизувати |
| scale | масштабувати | |
| scheduler | планувальник | |
| script | скрипт (скрипту) | |
| selector | селектор (селектора) | |
| self-healing • | самовідновлення | самозцілення |
| server | сервер (сервера) | |
| service • | сервіс (сервісу) | |
| service mesh • | сервісна сітка | сервісна мережа |
| shell | оболонка | шел |
| switch on / off, enable / disable | вмикати / вимикати | включати / виключати |
| tag (of an image) | тег (тегу) | |
| terminal | термінал (термінала) | терміналу |
| throttle (CPU) | обмежувати процесорний час (throttle) | |
| tracing • | трасування | трейсинг |
| traffic | трафік (трафіку) | |
| troubleshoot, diagnose | шукати причину збою, діагностувати | |
| upload (files; to upload) | файли, які надсилають клієнти; надсилати файл | завантаження |
| virtual machine | віртуальна машина | віртуалка |
| volume | том (тому) | |
| workload | робоче навантаження | ворклоад |

## What the readers found most often

1. **A possibility became a fact.** "Can, may, might, usually, only, likely" got lost: "an SSD can improve responsiveness"
   is «SSD може прискорити відгук», not «прискорить». Compare the page with the English line by line for these words.
2. **"Need not" is not "must not".** «Не обов'язково», not «не має» or «не можна».
3. **Who does it?** Commands, examples and paths do nothing by themselves. Bash passes a path on, the program opens the
   file; the team releases software, not the monolith.
4. **«Його», «її», «їх»** must have one possible owner in the sentence; else repeat the noun: «контейнери цього Pod'а».
5. **Two things under one word.** An image and its reference; an HTTP status that is printed and an exit code; the HTML
   title and an HTTP header; a port and a protocol.
6. **Short English phrases need their missing words.** "Runtime questions" is «що буде під час роботи застосунку», not
   «питання часу виконання».
7. **Where and where to:** «де вказати», «в записі»; «куди надіслати», «до запису».

VESUM has no «под», «нода», «деплоймент», «рантайм», «лог», «порта», «файла» or «хоста». It also
has no «мікросервіс», but there is no other word for it, and both this site and the Ukrainian
Kubernetes documentation use it. ULIF does not have «застосунок» yet; VESUM and СУМ-20 do.
