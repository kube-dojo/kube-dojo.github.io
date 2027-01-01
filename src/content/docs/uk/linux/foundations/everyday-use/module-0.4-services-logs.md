---
title: "Модуль 0.4: Сервіси та логи без таємниць"
slug: uk/linux/foundations/everyday-use/module-0.4-services-logs
sidebar:
  order: 5
lab:
  id: "linux-0.4-services-logs"
  url: "https://killercoda.com/kubedojo/scenario/linux-0.4-services-logs"
  duration: "30 min"
  difficulty: "intermediate"
  environment: "ubuntu"
en_commit: 107527e3a699d752e71f3eaaa6b9ff3efb3d9f87
---

> **Щоденне використання** | Складність: `[QUICK]` | Час: 40 хв

## Передумови

Перед початком цього модуля:
- **Обов'язково**: [Модуль 0.3: Путівник по процесах і ресурсах](../module-0.3-processes-resources/)
- **Бажано**: Мати систему Linux із доступом `sudo`

---

## Що ви зможете робити після цього модуля

Після завершення цього модуля ви зможете:
- **Керувати** сервісами за допомогою systemctl (start, stop, enable, status) та читати їхню конфігурацію
- **Запитувати** логи через journalctl з фільтрами за часом, юнітами та пріоритетом
- **Діагностувати** сервіс, що не запускається, читаючи записи журналу та залежності unit-файлу
- **Пояснити** зв'язок між systemd, journald та syslog

---

## Чому цей модуль важливий

У попередньому модулі ви навчилися бачити, що запущено в системі, і зупиняти процеси. Але ось у чому річ: більшість важливих програм на сервері не запускаються введенням команди в терміналі. Вони тихо працюють у фоні, запускаються автоматично при включенні машини й самі перезапускаються, якщо впали.

Ці фонові програми називаються **сервісами** (або демонами), і вони є основою кожного сервера Linux. Ваш вебсервер, база даних, середовище виконання контейнерів, SSH-сервер — усе це сервіси, якими керує система під назвою **systemd**.

Розуміння сервісів та логів допоможе вам:

- **Підтримувати роботу** — Запускати, зупиняти й перезапускати сервіси без перезавантаження всієї машини.
- **Виживати на чергуванні** — Коли щось ламається о 2-й ночі, логи розкажуть вам, що саме сталося.
- **Налагодити Kubernetes** — kubelet, containerd та etcd — це сервіси systemd «під капотом».
- **Впевнено деплоїти** — Знати, як гарантувати, що ваш застосунок запуститься при старті й не вимкнеться сам по собі.

Цей модуль заповнює прогалину між «я вмію запустити команду» та «я вмію керувати продакшн-сервісом».

---

## Чи знали ви?

- **Слово «демон» (daemon) походить із грецької міфології** — Демон Максвелла був уявним помічником, що працював у фоні. Unix перейняв цей термін у 1960-х для фонових процесів. Маскот BSD — це буквально демон із тризубом.

- **systemd керує набагато більшим, ніж просто сервісами** — Він відповідає за налаштування мережі, резолвінг DNS, синхронізацію часу, логін-сесії й навіть очищення тимчасових файлів. На типовому сервері systemd керує понад 100 різними компонентами.

- **journald може зберігати логи після перезавантаження** — За замовчуванням у багатьох системах логи втрачаються при ребуті. Але якщо ввімкнути постійне зберігання, ви зможете перевірити, що сталося за мить до останнього падіння сервера. Це критично для пошуку причин проблем у вузлах Kubernetes.

- **Один неправильно налаштований сервіс може заблокувати завантаження системи** — Якщо сервіс позначений як обов'язковий (required) і він не запускається, ви можете опинитися в консолі відновлення. Тому розуміння `enable`/`disable` та залежностей сервісів справді важливе.

---

## Від процесів до сервісів

У Модулі 0.3 ви запускали команди типу `sleep 300 &` для фонової роботи. Це підходить для коротких завдань, але має проблеми для справжніх програм:

| Запуск команди | Запуск сервісу |
|-------------------|-------------------|
| Вмирає при закритті термінала | Виживає після закриття термінала та ребутів |
| Немає авто-перезапуску при збої | Перезапускається сам, якщо впав |
| Логи йдуть у термінал (і губляться) | Логи збираються і зберігаються journald |
| Керуєте вручну | systemd керує за вас |
| Немає черговості залежностей | Запускається тільки тоді, коли база даних готова |

Уявіть це так: запуск `python app.py &` — це як попросити друга потримати двері. Запуск сервісу systemd — це як встановити автоматичні двері: вони працюють незалежно від того, чи стоїть хтось поруч.

### Що таке демон (Daemon)?

**Демон** — це просто процес, що працює в фоні без підключеного до нього термінала. За домовленістю назви демонів часто закінчуються на літеру «d»:

- `sshd` — демон SSH (обробляє віддалені підключення).
- `containerd` — демон контейнерів (запускає контейнери для Kubernetes).
- `kubelet` — технічно назва не на «d», але це теж демон.

### Що таке systemd?

**systemd** — це система ініціалізації та менеджер сервісів у майже всіх сучасних дистрибутивах Linux. Це найперший процес, що запускається (PID 1), і він відповідає за:

1. **Запуск сервісів** у правильному порядку при старті системи.
2. **Нагляд за сервісами** та їх перезапуск у разі збоїв.
3. **Збір логів** з усіх сервісів в одне місце (journald).
4. **Керування залежностями** — гарантування, що база даних запуститься раніше за додаток, який її потребує.

Think of systemd as the **shift manager** at a restaurant. It does not cook or serve food, but it makes sure the cooks and servers show up on time, in the right order, and gets replacements if someone calls in sick.

```
┌──────────────────────────────────────────────────────────┐
│                    systemd (PID 1)                        │
│                  "Менеджер зміни"                         │
├──────────────────────────────────────────────────────────┤
│                                                          │
│   ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│   │  sshd    │  │  nginx   │  │containerd│              │
│   │(віддал.  │  │  (веб-   │  │(рантайм  │              │
│   │ доступ)  │  │  сервер) │  │контейнер)│              │
│   └──────────┘  └──────────┘  └──────────┘              │
│                                                          │
│   ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│   │ kubelet  │  │ chronyd  │  │  rsyslog │              │
│   │ (k8s     │  │  (час)   │  │ (збір    │              │
│   │ агент)   │  │          │  │  логів)  │              │
│   └──────────┘  └──────────┘  └──────────┘              │
│                                                          │
│   Хтось упав? → systemd перезапускає                     │
│   При включенні → запускає в правильному порядку         │
└──────────────────────────────────────────────────────────┘
```

---

## Керування сервісами через systemctl

`systemctl` — це команда, яку ви використовуєте для спілкування з systemd. Це ваш головний інструмент.

### Перевірка статусу

Найчастіше ви будете перевіряти, чи працює сервіс:

```bash
# Перевірити статус nginx
systemctl status nginx
```

Вивід покаже:
- Чи завантажений файл сервісу.
- **Active**: чи він запущений (`running`) чи зупинений (`inactive`).
- **Main PID**: номер головного процесу.
- **Logs**: останні кілька рядків виводу програми.

Кольорова крапка зліва підкаже стан:
- Зелена `●` — працює.
- Біла `○` — зупинено.
- Червона `●` — помилка.

### Старт, Стоп та Рестарт

```bash
# Запустити зупинений сервіс
sudo systemctl start UNIT_NAME

# Зупинити сервіс
sudo systemctl stop UNIT_NAME

# Перезапустити (stop + start)
sudo systemctl restart UNIT_NAME

# Перезавантажити конфіг (reload) — без обриву з'єднань
# Не всі сервіси це підтримують
sudo systemctl reload UNIT_NAME
```

**Коли робити restart, а коли reload?**
- **Restart** повністю вбиває процес і запускає новий. З'єднання з сервером обриваються. Використовуйте, якщо змінили щось суттєве.
- **Reload** каже процесу перечитати свої налаштування «на льоту». З'єднання залишаються живими. Використовуйте при зміні конфіг-файлів.

> **Порада**: Не впевнені, чи підтримує сервіс reload? Використовуйте `systemctl reload-or-restart UNIT_NAME`.

### Автовключення при старті (Enable/Disable)

Запуск сервісу (`start`) робить його робочим *зараз*. Включення (`enable`) робить так, щоб він запускався *автоматично при старті комп'ютера*:

```bash
# Ввімкнути автозапуск
sudo systemctl enable UNIT_NAME

# Вимкнути автозапуск
sudo systemctl disable UNIT_NAME

# Ввімкнути І запустити одночасно
sudo systemctl enable --now UNIT_NAME

# Перевірити, чи ввімкнено автозапуск
systemctl is-enabled UNIT_NAME
```

---

## Перегляд логів через journalctl

Усі сервіси systemd відправляють свої повідомлення в **journald**. Ви читаєте їх через `journalctl`.

### Основні команди

```bash
# Подивитися ВСІ логи (обережно, їх дуже багато)
journalctl

# Перейти до кінця (найсвіжіші записи)
journalctl -e

# Стежити за логами наживо (як tail -f)
journalctl -f
```

### Фільтрація (найважливіше)

Найчастіше вам потрібні логи конкретного сервісу. Прапор `-u` означає "Unit":

```bash
# Тільки логи nginx
journalctl -u nginx

# Логи nginx в реальному часі
journalctl -u nginx -f

# Логи тільки з сьогоднішнього дня
journalctl -u nginx --since today

# Тільки помилки
journalctl -u nginx -p err
```

| Пріоритет | Ключове слово | Що це означає |
|----------|---------------|---------------|
| 3 | err | Помилки |
| 4 | warning | Попередження |
| 6 | info | Інформаційні повідомлення |

---

## Чому systemd кращий за nohup?

Ви можете запитати: «Чому б просто не запускати програму як `nohup python app.py &`?». В продакшні так не роблять, і ось чому:

```bash
# Шлях nohup — крихкий
# nohup python APP_PATH > LOG_PATH 2>&1 &
# Що, як він впаде о 3-й ночі? 
# Нічого. Він залишиться мертвим. Ви плачете.
```

```bash
# Шлях systemd — надійний
sudo systemctl start UNIT_NAME
# Що, як він впаде о 3-й ночі?
# systemd миттєво його перезапустить.
# Ви спокійно спите.
```

---

## Типовий шлях вирішення проблем (Troubleshooting)

Коли сервіс не працює, дотримуйтесь цього алгоритму:

1. **Перевірте статус**: `systemctl status назва` (Чи він взагалі живий?).
2. **Подивіться логи**: `journalctl -u назва -n 50 --no-pager` (Що він "сказав" перед смертю?).
3. **Спробуйте запустити**: `sudo systemctl start UNIT_NAME`.
4. **Якщо впав відразу** — знову в логи, там буде причина (немає доступу до файлу, зайнятий порт тощо).
5. **Виправте конфіг** і зробіть `sudo systemctl restart UNIT_NAME`.

---

## Типові помилки

| Помилка | Наслідки | Рішення |
|---------|---------|----------|
| Забули `sudo` | Команда не виконається (Permission denied) | Команди зміни стану (start/stop) потребують root |
| Плутанина між `enable` та `start` | «Я ж увімкнув, а він не працює!» | `enable` — це про майбутній старт, `start` — про зараз |
| Не дивитися в логи після збою | Гадання замість знання причини | Завжди дивіться `journalctl -u` |
| Використання `kill` замість `systemctl stop` | systemd подумає, що це збій, і перезапустить сервіс | Зупиняйте сервіси правильно через systemctl |

---

## Тест

1. **Яка різниця між `systemctl start` та `systemctl enable`?**
   <details>
   <summary>Відповідь</summary>

   `start` запускає сервіс негайно в поточній сесії. `enable` налаштовує систему так, щоб сервіс запускався автоматично кожного разу при включенні (boot) комп'ютера.

   </details>

2. **Як подивитися останні 20 рядків логів сервісу sshd і стежити за новими?**
   <details>
   <summary>Відповідь</summary>

   `journalctl -u sshd -n 20 -f`. Прапор `-n 20` обмежує кількість рядків, а `-f` вмикає режим стеження.

   </details>

3. **Сервіс "myapp" постійно перезапускається. Де шукати причину?**
   <details>
   <summary>Відповідь</summary>

   У логах цього сервісу: `journalctl -u myapp`. Зазвичай там буде повідомлення про помилку (Error), яке пояснює, чому програма аварійно завершується.

   </details>

4. **Навіщо використовувати `systemctl reload` замість `restart`?**
   <details>
   <summary>Відповідь</summary>

   `reload` дозволяє застосувати нові налаштування без повної зупинки програми. Це зберігає активні з'єднання користувачів, тоді як `restart` обриває все і створює новий процес з нуля.

   </details>

---

## Практична вправа

### Підготовка

Виконайте вправу на окремій віртуальній машині. Відкрийте новий термінал Bash і закрийте його після прибирання. Якщо назва або порт зайняті, зупиніться. Повідомлення `mine: command not found` означає, що в цьому терміналі немає функції перевірки й команда після `&&` не виконається.

```bash
mine() {
  [ ! -L /srv/dojo-web ] && [ -f /srv/dojo-web/.kubedojo-0.4 ] &&
  [ -f /etc/systemd/system/dojo-web.service ] &&
  [ ! -L /etc/systemd/system/dojo-web.service ] &&
  sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null ||
    { echo 'Зупиніться! Перевірте файл сервісу.' >&2; return 1; }
}

taken=$(find /srv/dojo-web /etc/systemd/system/dojo-web.service{,.d} -maxdepth 0 2>/dev/null
  state=$(systemctl show -p LoadState -p ActiveState --value dojo-web.service | xargs)
  [ "$state" = 'not-found inactive' ] || echo "dojo-web.service: $state"
  ss -Hltn 'sport = :8088' || echo 'Помилка ss')
if [ -n "$taken" ]; then
  printf 'Зупиніться! Уже зайнято\n%s\n' "$taken"
elif sudo mkdir /srv/dojo-web && sudo touch /srv/dojo-web/.kubedojo-0.4 &&
  echo 'hello from dojo-web' | sudo tee /srv/dojo-web/index.html; then
  if [ -e /etc/systemd/system/dojo-web.service ] || [ -L /etc/systemd/system/dojo-web.service ] || [ -e /etc/systemd/system/dojo-web.service.d ] || [ "$(systemctl show -p LoadState -p ActiveState --value dojo-web.service | xargs)" != 'not-found inactive' ]; then
    echo 'Зупиніться! dojo-web.service уже існує.'
  elif sudo tee /etc/systemd/system/dojo-web.service >/dev/null <<'EOF'
[Unit]
Description=KubeDojo practice web service
StartLimitIntervalSec=60
StartLimitBurst=3
[Service]
Type=exec
DynamicUser=yes
Environment=PYTHONUNBUFFERED=1
ExecStartPre=/usr/bin/test -r /srv/dojo-web/index.html
ExecStart=/usr/bin/python3 -m http.server 8088 --bind 127.0.0.1 --directory /srv/dojo-web
Restart=on-failure
RestartSec=1s
[Install]
WantedBy=multi-user.target
EOF
  then sha256sum /etc/systemd/system/dojo-web.service | sudo tee /srv/dojo-web/.kubedojo-0.4-unit >/dev/null
  fi
fi
```

Функція `mine` перевіряє контрольну суму файлу сервісу. Запустіть сервіс і перевірте, чи бачите `active`, `enabled` та `hello from dojo-web`.

```bash
systemd-analyze verify /etc/systemd/system/dojo-web.service
mine && sudo systemctl daemon-reload && sudo systemctl enable --now dojo-web.service
sleep 1
systemctl is-active dojo-web.service
systemctl is-enabled dojo-web.service
curl -sS http://127.0.0.1:8088/
```

Зупиніть сервіс, перевірте стан `inactive`, знову запустіть сервіс і перегляньте журнал.

```bash
mine && sudo systemctl stop dojo-web.service
sleep 3
systemctl is-active dojo-web.service
mine && sudo systemctl start dojo-web.service
journalctl -u dojo-web.service -n 20
```

### Прибирання

```bash
mine() {
  [ ! -L /srv/dojo-web ] && [ -f /srv/dojo-web/.kubedojo-0.4 ] &&
  [ -f /etc/systemd/system/dojo-web.service ] &&
  [ ! -L /etc/systemd/system/dojo-web.service ] &&
  sha256sum -c --status /srv/dojo-web/.kubedojo-0.4-unit 2>/dev/null ||
    { echo 'Зупиніться! Перевірте файл сервісу.' >&2; return 1; }
}
cleanup_dojo() {
  local unit=/etc/systemd/system/dojo-web.service web=/srv/dojo-web extra
  [ ! -L "$web" ] && [ -f "$web/.kubedojo-0.4" ] || { echo 'Немає позначки вправи. Нічого не видалено.'; return 0; }
  if [ -e /srv/dojo-web/.kubedojo-0.4-unit ]; then
    if [ -e "$unit" ] || [ -L "$unit" ]; then
      mine && sudo systemctl disable --now dojo-web.service && sudo rm -- /etc/systemd/system/dojo-web.service || return 1
    fi
    sudo systemctl daemon-reload || return 1
    sudo systemctl reset-failed dojo-web.service 2>/dev/null || true
  fi
  sudo rm -f -- "${web:?}"/index.html || return 1
  extra=$(sudo find /srv/dojo-web -mindepth 1 -maxdepth 1 ! -name '.kubedojo-0.4' ! -name '.kubedojo-0.4-unit' -printf x -quit) || return 1
  [ -z "$extra" ] || { echo 'У /srv/dojo-web залишилися інші файли.' >&2; return 1; }
  sudo rm -f -- "${web:?}"/.kubedojo-0.4-unit "${web:?}"/.kubedojo-0.4 && sudo rmdir "$web"
}
cleanup_dojo || { echo 'Прибирання не завершено. Перевірте файли й повторіть спробу.' >&2; false; }
```

Якщо ви змінили файл навчального сервісу, спочатку зупиніть цей сервіс і вимкніть його автоматичний запуск, а потім видаліть його файл. Повторіть прибирання.

**Критерії успіху**: Ви вмієте перевіряти стан сервісу, керувати його роботою та читати його логи.

---

## Підсумок

**Сервіси** — це фундамент сервера Linux:
- Ними керує **systemd** (PID 1).
- Ви керуєте ними через **systemctl**.
- Логи збираються в **journalctl**.

**Головні уроки**:
- `start` — зараз, `enable` — назавжди.
- Логи — ваше перше джерело правди при проблемах.
- У продакшні завжди використовуйте сервіси замість ручного запуску команд.

---

**Далі**: [Модуль 0.5: Щоденні мережеві інструменти](../module-0.5-networking-tools/) — навчіться перевіряти зв'язок, порти та DNS.
