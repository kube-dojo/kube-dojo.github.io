---
revision_pending: false
title: "Модуль 2.4: Об'єкти Job і CronJob"
slug: "uk/k8s/cka/part2-workloads-scheduling/module-2.4-jobs-cronjobs"
sidebar:
  order: 5
en_commit: "b9f2566a3e520ddebd1b2b39eed98e3be050a5c9"
en_file: "src/content/docs/k8s/cka/part2-workloads-scheduling/module-2.4-jobs-cronjobs.md"
lab:
  id: cka-2.4-jobs-cronjobs
  url: https://killercoda.com/kubedojo/scenario/cka-2.4-jobs-cronjobs
  duration: "30 min"
  difficulty: intermediate
  environment: kubernetes
---
> **Складність**: `[MEDIUM]` — розлогий модуль про пакетні робочі навантаження з практичною роботою над об'єктами Job і CronJob
>
> **Час на виконання**: 35–45 хвилин
>
> **Передумови**: [Модуль 2.1 (Pod'и)](../module-2.1-pods/)

---

## Що ви зможете робити

Після цього модуля ви зможете:
- **Реалізувати** об'єкти Job і CronJob із відповідними налаштуваннями завершень, паралелізму, політики перезапуску та повторних спроб.
- **Діагностувати** невдалі об'єкти Job, зіставляючи статус Job, події Pod'ів, поведінку завершення контейнерів і журнали.
- **Налаштувати** розклад CronJob, політику одночасного виконання, зберігання історії, призупинення та ручний запуск для експлуатаційного використання.
- **Порівняти** об'єкти Job, CronJob і Deployment, щоб обрати правильний контролер для пакетної або тривалої роботи.

---

## Чому цей модуль важливий

Гіпотетичний сценарій: оновлення застосунку потребує міграції бази даних, перш ніж нові Pod'и зможуть обслуговувати трафік. Об'єкт Deployment підтримує свої репліки запущеними, тож міграція може перезапуститися навіть після успішного завершення. Об'єкт Job задає для міграції цільову кількість завершень, бюджет повторних спроб і один об'єкт для перевірки. Об'єкт CronJob додає розклад для таких завдань, як нічні звіти або резервне копіювання.

Іспитове середовище CKA працює на Kubernetes {{exam-version cka}}. У межах розділу CNCF «Workloads and Scheduling», присвяченого надійним робочим навантаженням із самовідновленням, відпрацьовуйте перетворення вимоги на маніфест і перевірку отриманого об'єкта. Клієнтський пробний запуск (dry run) дає початковий маніфест. Використовуйте `kubectl explain job.spec` або `kubectl explain cronjob.spec`, щоб перевірити, до якого рівня належить поле.

## Об'єкт Job: завершення — це бажаний стан

Об'єкт Job керує скінченним завданням. Він створює Pod'и, підраховує успішні завершення й зупиняється, коли роботу виконано або її припиняє правило обробки збоїв. Шаблон Pod'а вимагає значення `restartPolicy: Never` або `OnFailure`. За політики `Never` невдале завершення контейнера залишає невдалий Pod, і контролер Job може створити заміну. За політики `OnFailure` компонент kubelet може перезапустити несправний контейнер у тому самому Pod'і, тому перевіряйте лічильник перезапусків і використовуйте `kubectl logs --previous <pod-name>`, коли існує попередній екземпляр контейнера.

Об'єкт Job пов'язує Pod'и за допомогою селектора міток (label selector) і посилань на контролер-власник (owner reference). Вбудований контролер додає до своїх Pod'ів finalizer `batch.kubernetes.io/job-tracking` і видаляє його після обліку цих Pod'ів у статусі Job. Це дає контролеру змогу підрахувати завершений Pod ще до того, як цей Pod зникне.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: checksum
spec:
  backoffLimit: 4
  template:
    spec:
      containers:
      - name: checksum
        image: busybox:1.38.0
        command: ["sh", "-c", "printf '%s' sample | sha256sum"]
      restartPolicy: Never
```

Цей об'єкт Job обчислює контрольну суму й завершується. Ви можете згенерувати ту саму базову структуру за допомогою `kubectl create job`, а потім додати ліміт повторних спроб або обмеження часу виконання, перш ніж застосувати маніфест.

```bash
kubectl create job checksum --image=busybox:1.38.0 --dry-run=client -o yaml -- \
  sh -c "printf '%s' sample | sha256sum"
```

Спершу перевіряйте контролер, так само як у випадку з Deployment. За командою `kubectl logs job/checksum` клієнт kubectl сам вибирає один із Pod'ів. Виведіть список фактичних Pod'ів, коли потрібно розрізнити невдалі спроби.

```bash
kubectl get job checksum
kubectl describe job checksum
kubectl get pods -l batch.kubernetes.io/job-name=checksum
kubectl logs job/checksum
```

**Зупиніться й передбачте.** Об'єкт Job запускає команду, яка щоразу завершується з помилкою. Що зміниться у списку Pod'ів, якщо змінити політику перезапуску цього Job з `Never` на `OnFailure`?

<details>
<summary>Перевірте своє передбачення</summary>

За політики `Never` ви зазвичай бачите окремі невдалі Pod'и під час повторних спроб Job. За політики `OnFailure` кілька спроб можуть відбутися в тому самому Pod'і. Невелика кількість Pod'ів може приховувати повторювані збої, тому також перевіряйте лічильники перезапусків контейнерів і попередні журнали.

</details>

## Завершення, паралелізм і форма роботи

Для фіксованого обсягу роботи поле `completions` визначає потрібну кількість успішних завершень, а `parallelism` — цільову кількість активних Pod'ів. Об'єкт Job може задавати два активні Pod'и й водночас потребувати п'ять успішних завершень. Контролер замінює невдалі Pod'и, доки це дозволяє його політика повторних спроб, а планувальнику потрібна достатня місткість кластера для розміщення цих Pod'ів.

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: batch-job
spec:
  completions: 5
  parallelism: 2
  template:
    spec:
      containers:
      - name: worker
        image: busybox:1.38.0
        command: ["sh", "-c", "echo Processing item; sleep 5"]
      restartPolicy: Never
```

| Форма роботи | Кількість завершень | Паралелізм | Як завершується |
|---|---|---|---|
| Один Pod | 1 | 1 | Якщо обидва поля пропущено, обидва за замовчуванням дорівнюють 1. |
| Фіксована кількість | N | M | У типовому режимі завершення об'єкт Job відлічує N успішних Pod'ів. |
| Черга завдань | Пропущено | Задано явно | Щойно один Pod завершується успішно, контролер більше не запускає нових Pod'ів і чекає, поки завершаться решта. Обробники мають узгоджувати роботу через чергу. |

```bash
kubectl patch job batch-job -p '{"spec":{"parallelism":3}}'
kubectl wait --for=condition=Complete job/batch-job --timeout=90s
kubectl get job batch-job
```

Зміна `parallelism` у цьому об'єкті Job коригує кількість обробників, яку прагне підтримувати контролер. Цільова кількість завершень лишається незмінною. Для індексованого Job поля `completions` і `parallelism` можна змінювати разом, якщо після оновлення обидва значення рівні.

Укажіть `completionMode: Indexed`, коли обробнику потрібен стабільний номер сегмента (shard). Кожен індекс від нуля до `completions - 1` доступний у змінній `JOB_COMPLETION_INDEX`, а також за ключем `batch.kubernetes.io/job-completion-index` і в анотаціях, і в мітках Pod'а. Повторні спроби використовують той самий індекс. Один і той самий індекс може спробувати обробити більше ніж один Pod, тому зробіть запис результатів сегмента безпечним для повторення.

**Зупиніться й передбачте.** Об'єкт Job задає десять завершень і трьох обробників. Якщо планувальник може розмістити одночасно лише два Pod'и, скільки успішних завершень усе одно має нарахувати цей Job? Десять. Перевірте події Pod'ів щодо обмежень, перш ніж змінювати цільовий обсяг роботи.

## Обробка збоїв, обмеження часу виконання та докази для діагностики

Поле `backoffLimit` об'єкта Job за замовчуванням дорівнює шести. За політики `Never` і без політики обробки збоїв, яка перевизначає підрахунок, контролер позначає Job як невдалий, коли кількість невдалих Pod'ів перевищує цей ліміт. Затримка заміни Pod'а починається з 10 секунд, подвоюється після послідовних збоїв (20, 40 тощо) і обмежується 10 хвилинами. За політики `OnFailure` контролер також підсумовує перезапуски контейнерів, зокрема контейнерів ініціалізації (init container), у Pod'ах у фазах Pending і Running. Ця сума спричиняє збій Job, коли досягає ліміту, або на першому перезапуску, якщо ліміт дорівнює нулю. Час перезапусків усередині Pod'а визначає kubelet.

Поле `activeDeadlineSeconds` на рівні Job обмежує загальну тривалість активного виконання від `status.startTime` цього Job, включно з часом очікування в стані Pending і часом повторних спроб. Коли це обмеження перевищено, контролер більше не запускає нових спроб, навіть якщо бюджет повторних спроб ще не вичерпано. Якщо під час того самого циклу узгодження перевищено обидва пороги, вбудований контролер спершу перевіряє ліміт повторних спроб і може повідомити `BackoffLimitExceeded`. Задавайте це обмеження в `spec` об'єкта Job. Поле з такою самою назвою в специфікації Pod'а обмежує кожен Pod окремо. Відновлення призупиненого об'єкта Job скидає час початку його виконання.

**Зупиніться й передбачте.** Об'єкт Job має обмеження часу виконання 60 секунд і ліміт повторних спроб десять. Його команда виконується 15 секунд на кожну спробу й завжди завершується з помилкою. Яке обмеження, найімовірніше, зупинить цей Job першим?

<details>
<summary>Перевірте своє передбачення</summary>

Очікуйте `DeadlineExceeded`. Повторні спроби витрачають активний час не лише на виконання команди, а й на планування, запуск і затримку перед повтором, тому самого маніфесту недостатньо, щоб визначити точну кількість спроб. Прочитайте причину в умові `Failed` зі значенням True у статусі Job.

</details>

| Причина збою Job | Що перевірити |
|---|---|
| `BackoffLimitExceeded` | Невдалі Pod'и або перезапуски контейнерів вичерпали бюджет повторних спроб. |
| `DeadlineExceeded` | Об'єкт Job перевищив активне обмеження часу виконання. Перевірте, на що витрачено час, зокрема події Pod'ів, якщо контейнери так і не запустилися. |
| `PodFailurePolicy` | Невдалий Pod підпав під правило `FailJob`. |
| `MaxFailedIndexesExceeded` | Кількість невдалих індексів перевищила значення `maxFailedIndexes`. |
| `FailedIndexes` | Усі індекси опрацьовано, але частина з них завершилася з помилкою. Перевірте `.status.failedIndexes` і `.status.completedIndexes`. |

Об'єкт Job може показувати умову `FailureTarget` або `SuccessCriteriaMet`, доки його Pod'и ще завершують роботу. Вбудований контролер додає термінальну умову `Failed` або `Complete` після того, як решта Pod'ів завершать роботу й будуть враховані в статусі. Саме термінальної умови варто чекати, якщо запуск заміни не повинен перекриватися з тими Pod'ами.

Почніть із `kubectl describe job <name>`, а потім перегляньте список спроб за допомогою `kubectl get pods -l batch.kubernetes.io/job-name=<name>`. Перевірте невдалий Pod або Pod у стані Pending безпосередньо. Події цього Pod'а можуть пояснити відсутність тому, обмеження планування або помилку завантаження образу, навіть якщо контейнер ще не має журналів. Де це доречно, `podFailurePolicy` разом із `restartPolicy: Never` може негайно позначити Job як невдалий за відомого критичного коду завершення або проігнорувати переривання, яке не повинно витрачати повторну спробу.

Завершені об'єкти Job залишаються доступними, якщо інша політика очищення не видаляє їх. Укажіть `ttlSecondsAfterFinished`, щоб об'єкт Job став придатним для каскадного очищення через задану кількість секунд після набуття стану `Complete` або `Failed`. Зберіть статус і журнали до очищення, якщо вони потрібні для діагностики.

## Об'єкт CronJob: планування завдань без приховування об'єкта Job

Об'єкт CronJob зберігає розклад і шаблон Job. Якщо розклад не спрацював, перевірте статус і події об'єкта CronJob. Якщо CronJob створив об'єкт Job і робота завершилася з помилкою, перейдіть від цього Job до його Pod'ів. Розклад є приблизним. Підготуйте команду до повторного виконання й продумайте, що має відбутися в разі пропущеного запуску.

П'ять полів розкладу cron читаються зліва направо: хвилина, година, день місяця, місяць, день тижня.

| Розклад | Коли запускається |
|---|---|
| `* * * * *` | Щохвилини |
| `0 * * * *` | Щогодини |
| `0 2 * * *` | Щодня о 02:00 |
| `0 0 * * 0` | У неділю опівночі |
| `*/5 * * * *` | Кожні п'ять хвилин |
| `0 9-17 * * 1-5` | На початку кожної години з 09:00 до 17:00 включно, з понеділка до п'ятниці |

Задайте в `.spec.timeZone` іменований часовий пояс, наприклад `Etc/UTC`. Якщо поле не вказано, застосовується локальний часовий пояс компонента controller-manager. API-сервер відхиляє нові розклади з префіксом `TZ` або `CRON_TZ` і повідомляє, що натомість потрібно використати поле `timeZone`.

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: backup
spec:
  schedule: "0 2 * * *"
  timeZone: Etc/UTC
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 600
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 1
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: backup
            image: busybox:1.38.0
            command: ["echo", "Backup placeholder"]
          restartPolicy: OnFailure
```

Налаштування розкладу належать до `spec` об'єкта CronJob. Налаштування Job, як-от активне обмеження часу виконання, належать до `spec.jobTemplate.spec`. Політика перезапуску Pod'а розташована на один рівень глибше — у `spec.jobTemplate.spec.template.spec`.

Поле `startingDeadlineSeconds` визначає, із яким запізненням контролер може створити Job для запланованого часу. Воно не обмежує тривалість виконання нового Job. Коли це обмеження задано, контролер обмежує перегляд минулих запусків цим вікном. Якщо контролер нараховує понад 100 пропущених запусків, він записує попередження `TooManyMissedTimes` і все одно може запустити Job для найпізнішого придатного моменту. Попередні пропущені запуски не виконуються як накопичена черга.

| `concurrencyPolicy` | Вплив на об'єкти Job, заплановані цим CronJob |
|---|---|
| `Allow` (за замовчуванням) | Запускати новий Job, навіть коли попередній запуск ще активний. |
| `Forbid` | Пропускати запланований запуск, доки контролер бачить попередній запуск активним. Пропущений запуск усе одно може стартувати пізніше, якщо ще придатний за часом. Використовуйте блокування на рівні застосунку, якщо навіть рідкісне перекриття може пошкодити дані. |
| `Replace` | Видалити активний Job і запустити новий. Враховуйте роботу, перервану посеред виконання, а також Pod'и, які ще завершують роботу. |

Типові ліміти історії — три успішні об'єкти Job і один невдалий Job. Нуль означає, що жодного Job із таким результатом не зберігатиметься. Політика TTL об'єкта Job та історія CronJob — це окремі політики очищення, тому Job може зникнути раніше, ніж підказує сам лише ліміт історії.

Значення `suspend: true` призупиняє майбутні заплановані запуски й не зачіпає наявні об'єкти Job. Моменти розкладу, які минають під час призупинення, зараховуються як пропущені. Після відновлення контролер може запустити найсвіжіший придатний пропущений запуск. Перевірте `.status.lastScheduleTime` і підпорядковані об'єкти Job, щоб побачити, що сталося.

```bash
if [[ -n ${backup_created:-} ]]; then
  echo 'This example already created backup. Run cleanup first.'
elif kubectl create cronjob backup --image=busybox:1.38.0 --schedule="0 2 * * *" \
  -- echo "Backup placeholder"; then
  backup_created=yes
  kubectl describe cronjob backup
  if kubectl create job backup-manual --from=cronjob/backup; then
    backup_job=yes
  fi
else
  echo 'CronJob creation failed. Skipping the manual Job.' >&2
fi
```

```bash
# Cleanup in the same shell.
if [[ ${backup_job:-} == yes ]]; then
  kubectl delete job backup-manual --ignore-not-found && unset backup_job
fi
if [[ ${backup_created:-} == yes && -z ${backup_job:-} ]]; then
  kubectl delete cronjob backup --cascade=foreground --ignore-not-found && unset backup_created
fi
if [[ -z ${backup_created:-} && -z ${backup_job:-} ]]; then
  echo 'No example CronJob or manual Job left to remove.'
fi
```

Під час ручного запуску клієнт kubectl копіює шаблон Job з об'єкта CronJob і встановлює посилання на контролер-власник із UID цього CronJob. Розклад і час останнього запуску за розкладом при цьому не змінюються. Так можна створити Job, навіть коли CronJob призупинено або політика `Forbid` пропустила б запланований запуск. Перевірте наявність активної роботи перед ручним запуском. Видалення об'єкта CronJob може призвести до автоматичного видалення (збирання сміття) як ручного Job, так і запланованих об'єктів Job, якими він володіє.

## Вдалі та хибні підходи

Повторна або дубльована спроба має залишати той самий результат, що й одна успішна спроба. Імпорт може використовувати унікальний ключ для кожного запису, а міграція — записувати, яку ревізію схеми вже застосовано. Для паралельної роботи виділіть кожному обробнику власний сегмент або налаштуйте атомарне захоплення елементів із черги.

| Хибний підхід | Наслідок | Кращий вибір |
|---|---|---|
| Об'єкт Deployment для міграції | Успішне завершення процесу може призвести до ще однієї спроби міграції. | Використовуйте Job із явною цільовою кількістю завершень. |
| Високий паралелізм до того, як запис став безпечним для повторення | Обробники можуть конфліктувати або дублювати результати. | Спершу зробіть повторні спроби безпечними, а вже потім підвищуйте паралелізм. |
| Політика `Allow` у CronJob для конфліктних операцій запису | Заплановані запуски можуть конкурувати за блокування або перезаписувати результати. | Розгляньте `Forbid` або довший інтервал розкладу. |
| Нульова історія до налаштування вивантаження журналів | Завершені об'єкти Job та їхні Pod'и можуть зникнути до діагностики. | Зберігайте корисну історію або спершу збирайте статус і журнали в іншому місці. |

Гіпотетичний сценарій: нічне очищення видаляє застарілі записи, тоді як інший обробник іноді сканує той самий діапазон. Визначте, чи безпечне повторне видалення, і перевірте, чи можуть одночасні обробники конкурувати за ті самі блокування. Використовуйте одного обробника або розділіть діапазон на частини. Якщо перекриття запланованих запусків створюватиме проблеми, налаштуйте `Forbid` і відстежуйте пропущені запуски.

## Схема вибору рішення

Обирайте контролер за станом, який має підтримувати Kubernetes.

| Потреба | Що використати | Що потрібно вирішити |
|---|---|---|
| Виконати команду один раз | Job | Скільки повторних спроб доцільно дозволити й коли Job має завершитися за тайм-аутом? |
| Обробити незалежні сегменти | Індексований Job | Як кожен сегмент витримає повторні спроби? Скільки обробників витримає зовнішня система? |
| Виконувати за календарем | CronJob | Який часовий пояс, обмеження запізнення старту й політика історії підходять для завдання? |
| Підтримувати роботу сервісу | Deployment | Як мають оновлюватися репліки і як перевіряти їхню готовність? |

Гіпотетичний сценарій: аналітикам потрібен звіт у робочі дні та негайний повторний запуск після виправлення вхідного файлу. Тримайте опис звіту в шаблоні Job об'єкта CronJob. Перевірте наявність активного виконання перед ручним запуском Job, а потім надайте повторному запуску окреме ім'я, щоб можна було перевірити обидва виконання.

## Чи знали ви?

Об'єкт CronJob перейшов до стабільного API `batch/v1` у Kubernetes 1.21. <!-- exam-version-literal: historical 1.21 -->

**Знімок випуску й практикуму, перевірено 2026-12-03.** Перевіряйте ці прапорці можливостей та артефакти повторно, коли змінюється цільовий випуск.

| Поле або артефакт | Перевірений стан |
|---|---|
| `podFailurePolicy` | Стабільно. Колишній прапорець `JobPodFailurePolicy` відсутній у закріпленому вихідному коді. |
| `backoffLimitPerIndex` і `maxFailedIndexes` | Стабільно для індексованих об'єктів Job із політикою `Never`. Встановлення бюджету на кожен індекс змінює типовий глобальний `backoffLimit` на 2,147,483,647. Колишній прапорець `JobBackoffLimitPerIndex` відсутній. |
| `successPolicy` | Стабільно для індексованих об'єктів Job. Правило може оголосити успішне завершення після успіху підмножини індексів. Політики збоїв можуть завершити Job раніше. Колишній прапорець `JobSuccessPolicy` відсутній. |
| `podReplacementPolicy` | Стабільно. Значення `TerminatingOrFailed` діє за замовчуванням, якщо не задано `podFailurePolicy`; у разі його задання обов'язковим і типовим є `Failed`. Колишній прапорець `JobPodReplacementPolicy` відсутній. |
| `managedBy` | Стабільно. Прапорець `JobManagedBy` зафіксовано увімкненим (`LockToDefault: true`). Нетипова назва контролера делегує узгодження стану. |
| Директиви планування для призупинених об'єктів Job | Початковий випадок для ще не запущеного Job є стабільним. Прапорець `MutableSchedulingDirectivesForSuspendedJobs` перебуває в статусі бета, увімкнений за замовчуванням і не зафіксований. Він також дозволяє зміни в раніше запущеному Job, щойно його призупинено з істинною умовою `Suspended` і без активних Pod'ів. |
| Запити й ліміти ресурсів Pod'а для призупинених об'єктів Job | Прапорець `MutablePodResourcesForSuspendedJobs` перебуває в статусі бета, увімкнений за замовчуванням і не зафіксований. Застосовуються ті самі перевірки призупинення та відсутності активних Pod'ів. |
| Поле `timeZone` об'єкта CronJob | Стабільно. Колишній прапорець `CronJobTimeZone` відсутній. |
| Вузол Kubernetes і kind | Практикум працює на Kubernetes 1.37.0 з образом вузла й дайджестом індексу, опублікованими разом із kind `v0.33.0`. <!-- exam-version-literal: example 1.37 --> |
| kubectl | Підтримуване вікно версій клієнта для цього практикуму — від 1.36 до 1.38. Linux Foundation публікує мінорну версію кластера для іспиту. Практикум перевіряє локальний клієнт на відповідність офіційній політиці розходження версій. <!-- exam-version-literal: example 1.36 1.38 --> |
| Робочий образ | `busybox:1.38.0` — це тег офіційного образу Docker (Docker Official Image). Практикум закріплює дайджест його індексу в реєстрі. |

## Типові помилки

| Помилка | Чому виникає | Як виправити |
|---------|----------------|---------------|
| Використання `restartPolicy: Always` | Учень копіює шаблон Pod'а в стилі Deployment у маніфест Job | Використовуйте `Never` або `OnFailure`, а потім вирішіть, де мають бути видимі невдалі спроби |
| Пропуск `backoffLimit` | Завдання здається простим, тому поведінку повторних спроб залишають неявною | Задайте бюджет повторних спроб відповідно до того, чи є збій тимчасовим, чи детермінованим |
| Сприйняття `parallelism` як цільової кількості успіхів | Назва нагадує «кількість завдань» | Використовуйте `completions` для потрібної кількості успіхів, а `parallelism` — для одночасних обробників |
| Використання `Allow` у CronJob для резервного копіювання | Типове значення залишають без урахування тривалості виконання | Використовуйте `Forbid`, коли перекриття може пошкодити результат або перевантажити спільні системи |
| Перевірка лише `kubectl logs job/name` | Скорочена команда приховує, з якого саме Pod'а взято журнали | Виведіть список Pod'ів за міткою `batch.kubernetes.io/job-name`, а потім перевірте конкретний невдалий Pod і його події |
| Розміщення полів CronJob усередині `jobTemplate.spec.template` | Вкладені шаблони Job і Pod'а легко переплутати | Тримайте розклад, призупинення, політику одночасного виконання та історію у специфікації CronJob |
| Видалення невдалих об'єктів Job до збору доказів | Очищення під час інциденту здається поступом | Опишіть Job, виведіть список Pod'ів, збережіть журнали й перегляньте події перед видаленням |

## Тест

<details>
<summary>Питання 1: Розробник створює Job із <code>restartPolicy: Always</code>, і API відхиляє маніфест. Він вважає, що повторні спроби означають нескінченні перезапуски. Як пояснити причину відхилення та яку політику перезапуску обрати для зручної перевірки збоїв?</summary>

Політика `restartPolicy: Always` неприпустима для Job, бо об'єкту Job потрібне завершення Pod'а як ознака поступу до виконання або збою. Контейнер, який завжди перезапускається, ніколи не зможе чітко засвідчити: «це завдання успішно завершено». Для зручної перевірки збоїв оберіть `Never`, оскільки кожна невдала спроба зазвичай залишає окремий невдалий Pod із власним статусом і журналами. Політика `OnFailure` також може бути прийнятною, але вона перезапускає контейнер у тому самому Pod'і, тому для аналізу повторюваних збоїв можуть знадобитися лічильники перезапусків і попередні журнали.

</details>

<details>
<summary>Питання 2: Гіпотетичний сценарій: конвеєр обробки даних має опрацювати сто незалежних об'єктів. Кожен займає близько тридцяти секунд, а зовнішній API витримує шість обробників. Ви хочете вкластися менш ніж у десять хвилин. Із яких значень <code>completions</code> і <code>parallelism</code> варто почати, і що станеться, якщо один Pod зазнає збою?</summary>

Почніть із `completions: 100`, `completionMode: Indexed` та `parallelism: 6`. Зіставте кожен індекс з одним об'єктом. Сімнадцять ідеальних хвиль по тридцять секунд тривають вісім із половиною хвилин, тож планування, запуск і повторні спроби мають уміститися в решту часу. Якщо Pod зазнає збою, контролер може повторити той самий індекс, доки це дозволяє його політика обробки збоїв. Зробіть запис для цього індексу безпечним для повторення.

</details>

<details>
<summary>Питання 3: Гіпотетичний сценарій: ранній ранок, а об'єкт CronJob для резервного копіювання з розкладом <code>0 2 * * *</code> показує <code>LAST SCHEDULE: &lt;none&gt;</code>. Як дослідити проблему з розкладом і як запустити резервне копіювання негайно, поки ви продовжуєте діагностику?</summary>

Спершу перевірте сам CronJob, а не рівень Pod'ів, бо жодного запланованого Job, схоже, не було створено. Перевірте, чи має поле `spec.suspend` значення true, переконайтеся в правильності виразу cron, підтвердьте очікуваний часовий пояс і прочитайте події контролера у виводі `kubectl describe cronjob backup`. Щоб негайно виконати резервне копіювання, створіть Job із шаблону CronJob командою `kubectl create job --from=cronjob/backup backup-manual`. Такий ручний Job дає звичайний статус і журнали Job, водночас зберігаючи шаблон розкладу для усунення першопричини.

</details>

<details>
<summary>Питання 4: Гіпотетичний сценарій: об'єкт CronJob для агрегації метрик запускається кожні п'ять хвилин, але деякі запуски тривають сім хвилин. Із політикою <code>Allow</code> ви бачите дубльовані дані. Ви перемикаєтеся на <code>Forbid</code>, і тепер частина запусків за розкладом пропускається. Як порівняти <code>Forbid</code> і <code>Replace</code>?</summary>

Політика `Forbid` пропускає запланований запуск, коли контролер бачить попередній Job активним. Використовуйте цю політику, якщо кожен розпочатий запуск має дійти до кінця, а пропущені старти допустимі. `Replace` видаляє активний Job і запускає новий, тому підходить для роботи, де найважливіший найсвіжіший запуск, а переривання безпечне. Для такої агрегації спершу перевірте, чи охоплює попередній запуск пропущений інтервал. Скоротіть тривалість завдання або збільште інтервал, якщо потрібно охопити кожен період.

</details>

<details>
<summary>Питання 5: Гіпотетичний сценарій: об'єкт Job позначено як невдалий, а <code>kubectl logs job/import</code> показує лише коротку помилку з одного Pod'а. Команда хоче видалити цей Job і створити його заново. Що потрібно перевірити перед видаленням і чому?</summary>

Виведіть список Pod'ів командою `kubectl get pods -l batch.kubernetes.io/job-name=import`, щоб побачити кожну спробу, а не лише той Pod, який обрала скорочена команда перегляду журналів. Опишіть Job, щоб прочитати умови, лічильники повторних спроб і події контролера, а потім опишіть невдалі Pod'и, щоб перевірити образ, планування, томи та команду. Якщо контейнери перезапускалися в тому самому Pod'і, перевірте також попередні журнали цього Pod'а. Видалення Job видаляє залежні Pod'и, тому попередній збір доказів запобігає втраті інформації, потрібної для виправлення маніфесту або команди.

</details>

<details>
<summary>Питання 6: Гіпотетичний сценарій: завдання очищення зараз працює як Deployment з однією реплікою. Контейнер видаляє старі записи й завершується з нульовим кодом, а потім Kubernetes знову запускає його. Порівняйте варіанти контролерів і запропонуйте безпечніше рішення.</summary>

Об'єкт Deployment не підходить, бо його бажаний стан — безперервно запущена репліка, і kubelet перезапускає контейнер після успішного завершення. Об'єкт Job — правильний контролер, якщо очищення має виконуватися одноразово на вимогу, адже успіх визначається завершеними виходами Pod'ів. Об'єкт CronJob — правильний контролер, якщо очищення має виконуватися за розкладом, бо він створює об'єкти Job із шаблону й дає змогу налаштувати перекриття та історію. Безпечніше рішення — CronJob з ідемпотентною командою очищення, продуманим бюджетом повторних спроб і політикою `Forbid`, якщо паралельні видалення можуть конкурувати за блокування.

</details>

## Практична вправа

**НЕ ВИКОНУВАЛОСЯ.** Очікувані результати нижче взято з наведених джерел випуску, контролерів і клієнта Kubernetes. Виконуйте завдання по черзі в одній і тій самій сесії Bash, а потім виконайте «Прибирання», навіть якщо якесь завдання завершиться з помилкою. Закладіть до 90 секунд на появу першого запланованого Job і ще до 95 секунд на спостереження пропущеного запуску.

### Підготовка

Використовуйте Bash і Docker на хості з cgroup v2. Встановіть випуск kind і клієнт kubectl із вікна версій, зазначеного у [знімку випуску й практикуму](#чи-знали-ви). Образ вузла фіксує тестовану версію Kubernetes. BusyBox надає оболонку, `echo` та `sleep` для пакетних команд.

Блок підготовки перевіряє версію клієнта й демон Docker, перш ніж щось створювати. Він відмовляється запускатися поверх запуску, уже зафіксованого в цій оболонці. Він створює приватний каталог для kubeconfig і кешу цього запуску та виводить шлях до каталогу, щоб ви могли його відновити в разі закриття оболонки. Обгортка `joblab` задає лише контекст цього запуску й простір імен `jobs-lab`.

```bash
joblab() {
  command kubectl --kubeconfig "${JOBLAB_DIR:?run the Setup block first}/kubeconfig" \
    --cache-dir "$JOBLAB_DIR/cache" --request-timeout=30s \
    --context "kind-${JOBLAB_CLUSTER:?run the Setup block first}" --namespace jobs-lab "$@"
}
joblab_must_fail() {  # usage: joblab_must_fail '<text the error must contain>' <joblab arguments...>
  local out
  if out=$(joblab "${@:2}" 2>&1); then
    printf 'UNEXPECTED: the command succeeded:\n%s\n' "$out" >&2
    return 1
  elif [[ $out != *"$1"* ]]; then
    printf 'UNEXPECTED: the command failed without "%s":\n%s\n' "$1" "$out" >&2
    return 1
  fi
  printf 'Failed as expected: %s\n' "$out"
}
if [[ -n ${JOBLAB_CREATED:-} || -n ${JOBLAB_DIR:-} ]]; then
  echo 'This shell already records a lab run. Run Cleanup first.' >&2
  false
elif ! joblab_client=$(command kubectl version --client 2>/dev/null) ||
     [[ ! $joblab_client =~ (^|[[:space:]])Client[[:space:]]Version:[[:space:]]v1\.(36|37|38)\.[0-9]+ ]]; then
  echo 'Install a kubectl client with minor 36, 37 or 38 before running Setup.' >&2
  false
elif ! joblab_cgroup=$(docker info --format '{{.CgroupVersion}}' 2>/dev/null) || [[ $joblab_cgroup != 2 ]]; then
  echo 'This lab needs a running Docker daemon on a cgroup v2 host.' >&2
  false
elif ! JOBLAB_DOCKER_ID=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ -z $JOBLAB_DOCKER_ID ]]; then
  echo 'Docker reported no daemon ID. Setup needs it so Cleanup can refuse another daemon.' >&2
  unset JOBLAB_DOCKER_ID
  false
else
  JOBLAB_BUSYBOX=busybox:1.38.0@sha256:a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4
  JOBLAB_DIR=$(mktemp -d /tmp/cka-joblab.XXXXXXXX) &&
    JOBLAB_CLUSTER=cka-joblab-$(printf %s "${JOBLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]') &&
    printf '%s\n' "$JOBLAB_DOCKER_ID" > "$JOBLAB_DIR/docker-id" &&
    printf 'JOBLAB_DIR=%s\nJOBLAB_CLUSTER=%s\nJOBLAB_DOCKER_ID=%s\n' "$JOBLAB_DIR" "$JOBLAB_CLUSTER" "$JOBLAB_DOCKER_ID" &&
    if KIND_EXPERIMENTAL_PROVIDER=docker kind create cluster --name "$JOBLAB_CLUSTER" \
        --kubeconfig "$JOBLAB_DIR/kubeconfig" --wait 180s \
        --image kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5 \
        > "$JOBLAB_DIR/kind-create.log" 2>&1; then
      JOBLAB_CREATED=true
      cat "$JOBLAB_DIR/kind-create.log" &&
        joblab create namespace jobs-lab &&
        joblab_server=$(joblab version) &&
        if [[ $joblab_server =~ (^|[[:space:]])Server[[:space:]]Version:[[:space:]]v1\.37\.0($|[[:space:]]) ]]; then
          printf 'PASS: jobs-lab is on the pinned server.\n'
        else
          printf 'FAIL: expected the pinned server, got:\n%s\n' "$joblab_server" >&2
          false
        fi
    else
      if ! joblab_create_error=$(<"$JOBLAB_DIR/kind-create.log"); then
        echo 'Cannot read the kind result. Kept the run directory for Cleanup.' >&2
      else
        printf '%s\n' "$joblab_create_error" >&2
        if [[ $joblab_create_error == *'node(s) already exist for a cluster with the name'* ]]; then
          echo 'Name clash. Cleanup will leave the existing cluster alone.' >&2
        elif ! joblab_daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $joblab_daemon != "$JOBLAB_DOCKER_ID" ]]; then
          echo 'Switch back to the original Docker daemon, then run Cleanup.' >&2
        elif ! joblab_clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
          echo 'Cannot list kind clusters. Kept this run for Cleanup once Docker answers.' >&2
        elif grep -qx -- "$JOBLAB_CLUSTER" <<<"$joblab_clusters"; then
          JOBLAB_CREATED=true
          echo "kind still lists this run's cluster. Run Cleanup to delete it." >&2
        else
          echo 'kind does not list this run. Run Cleanup to remove its local files.' >&2
        fi
      fi
      false
    fi
fi
```

Продовжуйте після появи `namespace/jobs-lab created` і `PASS: jobs-lab is on the pinned server.` Якщо підготовка завершиться помилкою, виконайте «Прибирання» перед новою спробою. Інструмент kind може залишити вузли після невдалого створення. Збережений вивід створення дає змогу блоку «Прибирання» відрізнити збіг назв від кластера, створеного під час цього запуску.

Кожне завдання з'єднує кроки оператором `&&`, тому команда з помилкою зупиняє весь блок. Допоміжна функція перевірки очікуваної відмови завершується успішно лише тоді, коли команда завершується помилкою, а її повідомлення містить зазначений текст API. Журнали слугують діагностичними підказками. Успіх і збій у завданнях визначаються за станом об'єктів Kubernetes.

### Завдання 1: Створення об'єкта Job і перевірка його завершеного Pod'а

Дочекайтеся умови `Complete` об'єкта Job. Знайдіть завершений Pod і перевірте код завершення контейнера, перш ніж читати його журнали.

```bash
joblab create job hello --image="$JOBLAB_BUSYBOX" -- echo "Hello from job" &&
  joblab wait --for=condition=Complete job/hello --timeout=90s &&
  joblab_pod=$(joblab get pods -l batch.kubernetes.io/job-name=hello \
    --field-selector=status.phase=Succeeded -o name) &&
  if [[ $joblab_pod == pod/* && $joblab_pod != *$'\n'* ]]; then
    joblab_exit=$(joblab get "$joblab_pod" -o jsonpath='{.status.containerStatuses[0].state.terminated.exitCode}') &&
      if [[ $joblab_exit == 0 ]]; then
        joblab logs "$joblab_pod" &&
          printf 'PASS: Job complete, pod exit code 0.\n'
      else
        printf 'FAIL: expected exit code 0, got %s.\n' "$joblab_exit" >&2
        false
      fi
  else
    printf 'FAIL: expected one succeeded pod, got %s.\n' "$joblab_pod" >&2
    false
  fi
```

Очікуйте `Hello from job` від завершеного Pod'а. Успішне очікування умови й код завершення підтверджують, що робота виконана успішно.

### Завдання 2: Запуск трьох індексованих завершень із двома обробниками

Команда в Pod'і перевіряє, що отримала коректний індекс. Пауза дає час побачити два активні Pod'и до перших завершень.

```bash
joblab create -f - <<EOF &&
apiVersion: batch/v1
kind: Job
metadata:
  name: shards
spec:
  completionMode: Indexed
  completions: 3
  parallelism: 2
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: worker
        image: $JOBLAB_BUSYBOX
        command: ["sh", "-c", 'test "\$JOB_COMPLETION_INDEX" -ge 0 && test "\$JOB_COMPLETION_INDEX" -lt 3 && sleep 15']
EOF
  if joblab wait --for=jsonpath='{.status.active}'=2 job/shards --timeout=90s; then
    joblab wait --for=condition=Complete job/shards --timeout=120s &&
      joblab_shards=$(joblab get job shards -o jsonpath='{.spec.parallelism} {.status.succeeded}') &&
      joblab_indexes=$(joblab get pods -l batch.kubernetes.io/job-name=shards \
        --field-selector=status.phase=Succeeded \
        --sort-by='{.metadata.labels.batch\.kubernetes\.io/job-completion-index}' \
        -o jsonpath='{range .items[*]}{.metadata.labels.batch\.kubernetes\.io/job-completion-index}{" "}{end}') &&
      if [[ $joblab_shards == '2 3' && $joblab_indexes == '0 1 2 ' ]]; then
        printf 'PASS: two active workers observed and indexes 0, 1, 2 succeeded.\n'
      else
        printf 'FAIL: expected parallelism/succeeded "2 3" and indexes "0 1 2", got "%s" and "%s".\n' \
          "$joblab_shards" "$joblab_indexes" >&2
        false
      fi
  else
    printf 'FAIL: did not observe two active pods within the wait.\n' >&2
    false
  fi
```

Очікуйте два активні Pod'и під час виконання, а потім три успішні завершення з різними мітками індексів. Лічильник активних охоплює Pod'и, які створив Job і які ще можуть перебувати у фазі Pending.

### Завдання 3: Розрізнення невдалої спроби й перевищення обмеження часу

Створіть два об'єкти Job. Один завершується з ненульовим кодом без повторних спроб. Інший спить довше за своє обмеження часу виконання, маючи доступні повторні спроби. Прочитайте причину в умові `Failed` зі значенням True для кожного з них.

```bash
joblab create -f - <<EOF &&
apiVersion: batch/v1
kind: Job
metadata:
  name: bad-command
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers:
      - name: worker
        image: $JOBLAB_BUSYBOX
        command: ["sh", "-c", "exit 1"]
---
apiVersion: batch/v1
kind: Job
metadata:
  name: over-deadline
spec:
  backoffLimit: 4
  activeDeadlineSeconds: 25
  template:
    spec:
      restartPolicy: Never
      terminationGracePeriodSeconds: 1
      containers:
      - name: worker
        image: $JOBLAB_BUSYBOX
        command: ["sleep", "120"]
EOF
  joblab wait --for=condition=Failed job/bad-command job/over-deadline --timeout=100s &&
  joblab_failure=$(joblab get job bad-command \
    -o jsonpath='{.status.conditions[?(@.type=="Failed")].reason}') &&
  joblab_deadline=$(joblab get job over-deadline \
    -o jsonpath='{.status.conditions[?(@.type=="Failed")].reason}') &&
  if [[ $joblab_failure == BackoffLimitExceeded && $joblab_deadline == DeadlineExceeded ]]; then
    printf 'PASS: bad-command hit the retry limit and over-deadline hit the deadline.\n'
  else
    printf 'FAIL: unexpected terminal reasons "%s" and "%s".\n' "$joblab_failure" "$joblab_deadline" >&2
    false
  fi
```

Очікуйте `BackoffLimitExceeded` для `bad-command` і `DeadlineExceeded` для `over-deadline`. Якщо Job не набуває стану `Failed` у межах часу очікування, перевірте опис його Pod'ів, щоб з'ясувати, чи запустилася команда.

### Завдання 4: Запуск призупиненого CronJob і перевірка валідації розкладу

Створіть призупинений CronJob із щохвилинним розкладом. Запустіть його шаблон вручну й прочитайте посилання на контролер-власник. Видаліть ручний Job, перш ніж увімкнути розклад у Завданні 5. Спробуйте додати префікс часового поясу в розклад за допомогою серверного пробного запуску.

```bash
joblab create -f - <<EOF &&
apiVersion: batch/v1
kind: CronJob
metadata:
  name: tick
spec:
  schedule: "* * * * *"
  timeZone: Etc/UTC
  suspend: true
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 30
  jobTemplate:
    metadata:
      labels:
        app: joblab-tick
    spec:
      template:
        spec:
          restartPolicy: Never
          terminationGracePeriodSeconds: 1
          containers:
          - name: worker
            image: $JOBLAB_BUSYBOX
            command: ["sleep", "240"]
EOF
  joblab_uid=$(joblab get cronjob tick -o jsonpath='{.metadata.uid}') &&
  joblab create job tick-manual --from=cronjob/tick &&
  joblab_owner=$(joblab get job tick-manual \
    -o jsonpath='{range .metadata.ownerReferences[*]}{.apiVersion} {.kind} {.name} {.uid} {.controller}{end}') &&
  if [[ -n $joblab_uid && $joblab_owner == "batch/v1 CronJob tick $joblab_uid true" ]]; then
    joblab delete job tick-manual --cascade=foreground --timeout=45s &&
      joblab_must_fail 'cannot use TZ or CRON_TZ in schedule, use timeZone field instead' \
        patch cronjob tick --dry-run=server -p '{"spec":{"schedule":"CRON_TZ=Etc/UTC * * * * *"}}' &&
      printf 'PASS: manual Job was owned by tick, and the API rejected the time-zone prefix.\n'
  else
    printf 'FAIL: expected a controller owner reference to tick (%s), got "%s".\n' \
      "$joblab_uid" "$joblab_owner" >&2
    false
  fi
```

Очікуйте, що посилання власника ручного Job вказуватиме на `tick` за назвою та UID, а операція patch завершиться помилкою із зазначеним повідомленням. Відмова з іншої причини зупиняє виконання блоку.

### Завдання 5: Спостереження запланованого запуску й перевірка пропущеного перекриття

Відновіть роботу CronJob. Межі хвилин визначають, коли може з'явитися придатний Job, тому зачекайте до 90 секунд на появу `lastScheduleTime`. Цей Job спить чотири хвилини, тому на наступній межі хвилини він усе ще активний. Знайдіть подію `JobAlreadyActive` від контролера для цього CronJob, а потім переконайтеся, що контролер досі показує перший Job як активний і що існує лише один відповідний Job. Подія фіксує пропущений такт розкладу. Самі об'єкти Job дають змогу перевірити, чи було фактично створено нове завдання.

```bash
joblab patch cronjob tick -p '{"spec":{"suspend":false}}' &&
  joblab wait --for=jsonpath='{.status.lastScheduleTime}' cronjob/tick --timeout=90s &&
  joblab_scheduled=$(joblab get cronjob tick -o jsonpath='{.status.active[0].name}') &&
  joblab_before=$(joblab get job "$joblab_scheduled" \
    -o jsonpath='{.metadata.ownerReferences[0].uid} {.metadata.annotations.batch\.kubernetes\.io/cronjob-scheduled-timestamp}') &&
  if [[ $joblab_scheduled == tick-* && $joblab_before == "$joblab_uid "* && $joblab_before != "$joblab_uid " ]]; then
    joblab_until=$((SECONDS + 95))
    joblab_skipped=''
    while (( SECONDS < joblab_until )); do
      if ! joblab_skipped=$(joblab get events \
          --field-selector="involvedObject.uid=$joblab_uid,reason=JobAlreadyActive" -o name); then
        printf 'FAIL: could not read events for CronJob tick.\n' >&2
        joblab_skipped=''
        break
      fi
      [[ -n $joblab_skipped ]] && break
      sleep 2
    done
    if [[ -n $joblab_skipped ]]; then
      joblab_active=$(joblab get cronjob tick -o jsonpath='{range .status.active[*]}{.name}{" "}{end}') &&
        joblab_jobs=$(joblab get jobs -l app=joblab-tick -o name) &&
        if [[ $joblab_active == "$joblab_scheduled " && $joblab_jobs == "job.batch/$joblab_scheduled" ]]; then
          printf 'PASS: the next tick was skipped and %s is the only Job from tick.\n' "$joblab_scheduled"
        else
          printf 'FAIL: expected only %s active, got "%s" and Jobs "%s".\n' \
            "$joblab_scheduled" "$joblab_active" "$joblab_jobs" >&2
          false
        fi
    else
      printf 'FAIL: did not observe the overlap event within the wait.\n' >&2
      false
    fi
  else
    printf 'FAIL: expected a Job owned and scheduled by tick, got "%s" and "%s".\n' \
      "$joblab_scheduled" "$joblab_before" >&2
    false
  fi
```

Очікуйте один активний Job із назвою `tick-<suffix>`, UID власника CronJob і міткою часу запланованого запуску. Подія для наступного такту супроводжує той самий активний Job без створення другого Job. Якщо очікування події завершиться помилкою, перевірте CronJob і його об'єкти Job, а потім виконайте «Прибирання». Обмеження часу в циклі очікування події запобігає нескінченному очікуванню, а кожен API-запит має власне обмеження часу.

### Прибирання

Виконайте цей блок після останнього завдання або після будь-якої помилки в «Підготовці» чи завданнях. Скрипт визначає назву кластера з приватного каталогу запуску, звіряє демон Docker із записом підготовки й підтверджує відсутність кластера, перш ніж видаляти його kubeconfig і кеш. Зафіксований збіг назв залишає наявний кластер недоторканим. «Прибирання» зупиняється й залишає каталог запуску на місці, якщо не може перевірити власника або отримати список кластерів.

```bash
joblab_cleanup() {
  local clusters cluster daemon recorded create_result extra removed_dir
  [[ ${JOBLAB_DIR:-} =~ ^/tmp/cka-joblab\.[A-Za-z0-9]{8}$ && -d $JOBLAB_DIR && -n ${JOBLAB_DOCKER_ID:-} ]] || {
    echo 'Expected the private run directory and recorded daemon ID. Nothing removed.' >&2; return 1;
  }
  cluster=cka-joblab-$(printf %s "${JOBLAB_DIR##*.}" | LC_ALL=C tr '[:upper:]' '[:lower:]')
  if [[ -L $JOBLAB_DIR || ! -O $JOBLAB_DIR ]]; then
    echo 'The lab directory must belong to this user and must not be a symlink.' >&2; return 1
  fi
  if [[ -n ${JOBLAB_CLUSTER:-} && $JOBLAB_CLUSTER != "$cluster" ]]; then
    echo "JOBLAB_CLUSTER '$JOBLAB_CLUSTER' does not belong to $JOBLAB_DIR (expected '$cluster')." >&2; return 1
  fi
  if ! recorded=$(<"$JOBLAB_DIR/docker-id") || [[ -z $recorded || $recorded != "$JOBLAB_DOCKER_ID" ]]; then
    echo 'The daemon record is missing or differs from JOBLAB_DOCKER_ID. Nothing removed.' >&2; return 1
  fi
  if ! daemon=$(docker info --format '{{.ID}}' 2>/dev/null) || [[ $daemon != "$recorded" ]]; then
    echo "Docker is not answering from the daemon Setup used ($recorded). Switch back to it." >&2; return 1
  fi
  if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
    echo "Cannot list kind clusters. Kept $JOBLAB_DIR." >&2; return 1
  fi
  if grep -qx -- "$cluster" <<<"$clusters" && [[ -e $JOBLAB_DIR/kind-create.log ]]; then
    if ! create_result=$(<"$JOBLAB_DIR/kind-create.log"); then
      echo 'Cannot read the kind create result. Kept the run directory.' >&2; return 1
    fi
    if [[ $create_result == *'node(s) already exist for a cluster with the name'* ]]; then
      printf 'Left the existing cluster %s alone.\n' "$cluster"
    else
      KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$JOBLAB_DIR/kubeconfig" || return
      if ! clusters=$(KIND_EXPERIMENTAL_PROVIDER=docker kind get clusters); then
        echo "Cannot confirm deletion. Kept $JOBLAB_DIR." >&2; return 1
      fi
      if grep -qx -- "$cluster" <<<"$clusters"; then
        echo "kind still lists $cluster. Kept $JOBLAB_DIR." >&2; return 1
      fi
    fi
  elif grep -qx -- "$cluster" <<<"$clusters"; then
    echo 'The cluster is listed but the run has no kind create record. Nothing removed.' >&2; return 1
  fi
  if ! extra=$(find "$JOBLAB_DIR" -mindepth 1 -maxdepth 1 \
      ! -name docker-id ! -name kind-create.log ! -name cache ! -name kubeconfig ! -name kubeconfig.lock -print -quit) ||
     [[ -n $extra ]]; then
    echo "The run directory has unexpected files (${extra:-unreadable}). Move your files out and retry." >&2; return 1
  fi
  rm -rf -- "$JOBLAB_DIR/cache" &&
    rm -f -- "$JOBLAB_DIR/kubeconfig" "$JOBLAB_DIR/kubeconfig.lock" || return
  # Keep the create result until the other files are gone, including on the name-clash path.
  if [[ -e $JOBLAB_DIR/kind-create.log ]]; then
    create_result=$(<"$JOBLAB_DIR/kind-create.log") || return
  fi
  removed_dir=$JOBLAB_DIR
  rm -f -- "$JOBLAB_DIR/kind-create.log" &&
    rm -f -- "$JOBLAB_DIR/docker-id" && rmdir -- "$JOBLAB_DIR" &&
    unset JOBLAB_CREATED JOBLAB_CLUSTER JOBLAB_DOCKER_ID && unset JOBLAB_DIR ||
    { mkdir -p -- "$JOBLAB_DIR" && printf '%s\n' "$recorded" > "$JOBLAB_DIR/docker-id" &&
      if [[ ${create_result+x} ]]; then printf '%s\n' "$create_result" > "$JOBLAB_DIR/kind-create.log"; fi
      return 1; }
  unset JOBLAB_BUSYBOX joblab_client joblab_cgroup joblab_server joblab_create_error joblab_daemon joblab_clusters \
    joblab_pod joblab_exit joblab_shards joblab_indexes joblab_failure joblab_deadline joblab_uid joblab_owner \
    joblab_scheduled joblab_before joblab_until joblab_skipped joblab_active joblab_jobs
  unset -f joblab joblab_must_fail
  printf 'Removed the lab files in %s.\n' "$removed_dir"
}
if ! joblab_cleanup; then
  echo 'Fix the cause above and run the Cleanup block again.' >&2
  false
fi
```

Під час звичайного запуску kind повідомляє про видалення `cka-joblab-<suffix>`, а блок «Прибирання» виводить `Removed the lab files in /tmp/cka-joblab.<suffix>.` Якщо kind повідомляє `failed to update kubeconfig`, видаліть kubeconfig цього запуску та його файл блокування командою `rm -f -- "$JOBLAB_DIR/kubeconfig" "$JOBLAB_DIR/kubeconfig.lock"` і запустіть «Прибирання» знову. Якщо Docker повідомляє про інший демон, поверніться до демона, ідентифікатор якого вивів блок «Підготовка». Якщо «Прибирання» зупиняється з іншої причини, усуньте вказану причину й повторіть запуск блоку. Залиште каталог запуску на місці для відновлення.

Якщо ви втратили сесію Bash, візьміть значення `JOBLAB_DIR=...` із виводу «Підготовки». За потреби команда `ls -d /tmp/cka-joblab.*` покаже каталоги-кандидати. Не чіпайте каталог, якщо в ньому немає запису `docker-id`. Відновіть ідентифікатор командою `JOBLAB_DOCKER_ID=$(<"$JOBLAB_DIR/docker-id")`, не задавайте `JOBLAB_CLUSTER` і виконайте «Прибирання». Скрипт сам визначить назву кластера і, якщо потрібне видалення, виконає `KIND_EXPERIMENTAL_PROVIDER=docker kind delete cluster --name "$cluster" --kubeconfig "$JOBLAB_DIR/kubeconfig"`. Він може завершити очищення навіть після запуску, кластер якого вже видалено. Робіть це лише для каталогу запуску, щодо якого ви впевнені, що його створила ця вправа.

## Джерела

Перевірено 2026-12-03.

- [Часті запитання Linux Foundation щодо CKA](https://docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad-cks#what-application-version-is-running-in-the-exam-environment) і [сторінка сертифікації CKA](https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/) підтверджують іспитове середовище. [Програма CKA від CNCF](https://github.com/cncf/curriculum/blob/master/CKA_Curriculum_v1.37.pdf) визначає цілі розділу «Workloads and Scheduling».
- [Об'єкти Job](https://kubernetes.io/docs/concepts/workloads/controllers/job/), [Job API](https://kubernetes.io/docs/reference/kubernetes-api/batch/job-v1/) і [TTL після завершення](https://kubernetes.io/docs/concepts/workloads/controllers/ttlafterfinished/) охоплюють підтримувані поля, режими завершення, умови та зберігання.
- Закріплений тегом [контролер Job](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/job/job_controller.go), [реалізація затримки перед повтором](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/job/backoff_utils.go) та [реалізація індексованого Job](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/job/indexed_job_utils.go) визначають причини умов, пороги підрахунку, затримку, поведінку finalizer і передавання індексів. [Типові значення Batch API](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/batch/v1/defaults.go) задають значення за замовчуванням для Job і CronJob.
- [Об'єкти CronJob](https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/) і [CronJob API](https://kubernetes.io/docs/reference/kubernetes-api/batch/cron-job-v1/) пояснюють поля розкладу, одночасне виконання, призупинення та зберігання. Закріплені тегом [контролер CronJob](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/cronjob/cronjob_controllerv2.go), [обчислення розкладу](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/controller/cronjob/utils.go) і [валідація batch](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/apis/batch/validation/validation.go) визначають подію пропуску, поведінку надолуження та відхилення часового поясу.
- Довідники [kubectl create job](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_job/), [create cronjob](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_create/kubectl_create_cronjob/), [wait](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_wait/) і [logs](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/) документують використані тут форми команд CLI. Закріплена тегом [реалізація ручного Job](https://github.com/kubernetes/kubernetes/blob/v1.37.0/staging/src/k8s.io/kubectl/pkg/cmd/create/create_job.go) задає посилання на контролер-власник. [Політика розходження версій](https://kubernetes.io/releases/version-skew-policy/#kubectl) визначає підтримуване вікно версій клієнта.
- [Прапорці можливостей](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates/), [видалені прапорці](https://kubernetes.io/docs/reference/command-line-tools-reference/feature-gates-removed/), закріплений тегом [реєстр можливостей](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/features/kube_features.go) і [стратегія оновлення Job](https://github.com/kubernetes/kubernetes/blob/v1.37.0/pkg/registry/batch/job/strategy.go) визначають зрілість, типові значення прапорців, статус фіксації та умови зміни призупиненого Job. [Журнал змін 1.35](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.35.md), [журнал змін 1.36](https://github.com/kubernetes/kubernetes/blob/master/CHANGELOG/CHANGELOG-1.36.md) і [журнал змін 1.37](https://github.com/kubernetes/kubernetes/blob/v1.37.0/CHANGELOG/CHANGELOG-1.37.md) відстежують зміни в цьому вікні випусків. <!-- exam-version-literal: historical 1.35 1.36 1.37 -->
- [Примітки до випуску kind](https://github.com/kubernetes-sigs/kind/releases/tag/v0.33.0) публікують дайджест образу вузла. [Реалізація створення в kind](https://github.com/kubernetes-sigs/kind/blob/v0.33.0/pkg/cluster/internal/create/create.go) документує перевірку збігу назв і очищення в міру можливості після невдалого створення. [Тег BusyBox на Docker Hub](https://hub.docker.com/layers/library/busybox/1.38.0/images/sha256-a46257e06c82ad85242d0d38077d0a52d9896389ca60a1a59d3463db586e5fa4) визначає робочий образ.

## Наступний модуль

[Модуль 2.5: Керування ресурсами](../module-2.5-resource-management/) пояснює, як запити, ліміти та класи QoS визначають планування й поведінку під час виконання для Pod'ів, створених такими контролерами, як Job, CronJob і Deployment.
