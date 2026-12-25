---
title: "Модуль 4: Страхувальна сітка — скасування й відновлення"
slug: uk/prerequisites/git-deep-dive/module-4-undo-recovery
sidebar:
  order: 4
revision_pending: false
en_commit: "7f00b1dab3149c0cd0f17bd67574e2d136047f0b"
en_file: "src/content/docs/prerequisites/git-deep-dive/module-4-undo-recovery.md"
---

> **Складність**: `[MEDIUM]`
>
> **Час на виконання**: 100–130 хвилин (орієнтовна оцінка для читання, практики й тесту)
>
> **Передумови**: [Модуль 3: Історія як вибір — інтерактивне перебазування](../module-3-interactive-rebasing/). Ви маєте вміти додавати файл до індексу, робити коміт, перемикатися між гілками й читати вивід `git log --oneline`.

---

## Що ви зможете робити

- Обирати `git reset --soft`, `--mixed` або `--hard`, передбачаючи, що кожен режим залишає в робочому дереві та індексі.
- Відновлювати коміти після випадкового жорсткого скидання: читати журнал посилань (reflog) і зберігати стару верхівку на гілці.
- Обирати `git revert` або `git reset` залежно від того, чи став коміт спільним, зокрема визначати основну лінію для злиття.
- Відновлювати один файл з індексу або з коміту командою `git restore` і розпізнавати рівноцінну форму `git checkout` зі шляхом.
- Копіювати вибрані коміти в іншу гілку командою `git cherry-pick` у порядку залежностей.

## Чому цей модуль важливий

**Гіпотетичний сценарій.** Інженер хотів прибрати один файл з індексу перед обідом. Натомість він виконав `git reset --hard HEAD~3` у гілці функції (feature branch). Три коміти зникли з `git log`, а новий файл конфігурації зник із диска. Колега ставить два запитання: чи можна відновити ці коміти, і чи має виправлення переписати гілку або додати новий коміт?

Відповідь на обидва запитання починається з розуміння того, що саме змінює кожна команда. Огляд у документації самого Git розмежовує три команди зі схожими назвами. `git revert` створює новий коміт, який скасовує зміни, внесені іншими комітами. `git restore` відновлює файли в робочому дереві з індексу чи іншого коміту й не оновлює вашу гілку. `git reset` оновлює вашу гілку, переміщуючи її верхівку, а також може відновити індекс. [Огляд reset, restore і revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc)

Еталонний випуск для описаних тут команд і типових налаштувань — Git 2.56.1.

**Порада.** Випробовуйте руйнівну команду на кшталт `git reset --hard`, яка може відкинути не збережену в коміті роботу, лише в одноразовому репозиторії, де немає потрібної вам роботи.

## 1. Три дерева й `git reset`

Книга Pro Git пояснює скидання через три набори файлів, якими керує Git. `HEAD` — це знімок останнього коміту й наступний батьківський коміт. Індекс (index) — це запропонований знімок наступного коміту. Робочий каталог (working directory) — це пісочниця, де ви випробовуєте зміни, перш ніж додати їх до індексу й закомітити. [Reset Demystified](https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified)

```mermaid
graph LR
    WD["Working directory<br>(sandbox)"] -- "git add" --> SA["Index<br>(proposed next commit)"]
    SA -- "git commit" --> HEAD["HEAD<br>(last commit, next parent)"]

    Hard["--hard: move the branch, then update<br>the index and working tree"] -.-> WD
    Mixed["--mixed: move the branch,<br>then update the index"] -.-> SA
    Soft["--soft: move the branch only"] -.-> HEAD
```

`git reset <mode> <commit>` переставляє верхівку поточної гілки на вказаний коміт. Залежно від режиму команда також оновлює індекс, робочий каталог або обидва. Перш ніж перемістити гілку, Git записує стару верхівку в `ORIG_HEAD`. Типовий режим — `--mixed`. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)

| Режим | Верхівка гілки | Індекс | Робоче дерево |
| --- | --- | --- | --- |
| `--soft` | Переміщується на цільовий коміт | Без змін | Без змін |
| `--mixed` (типовий) | Переміщується на цільовий коміт | Оновлюється до стану цільового коміту, тож у ньому немає змін відносно цього коміту | Без змін |
| `--hard` | Переміщується на цільовий коміт | Оновлюється до стану цільового коміту | Відстежувані файли перезаписуються до стану цільового коміту; відстежувані файли, яких немає в цільовому коміті, видаляються; файли, які Git не відстежує, можуть бути перезаписані |

**М'яке скидання.** `git reset --soft HEAD~1` залишає індекс без змін. Якщо до скидання в індексі не було змін відносно останнього коміту, він збігався з ним, тому зміни, які вніс цей коміт, тепер відображаються як додані до індексу відносно нової верхівки. Посібник із reset наводить схожий приклад: якщо в індексі немає змін, `git reset --soft HEAD~5` і наступний `git commit` об'єднують останні п'ять комітів в один. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)

```bash
# Illustrative: uncommit the last commit and keep its changes staged
git reset --soft HEAD~1
git add configmap.yaml
git commit -m "Deploy backend with its configuration"
```

**Зупиніться й передбачте:** ваш останній коміт змінив кілька файлів, і зараз в індексі немає змін відносно нього. Ви виконуєте `git reset --soft HEAD~1`, а потім `git commit -m "Same thing"`. Як новий коміт співвідноситься з тим, який ви прибрали?

<details>
<summary>Перевірте своє передбачення</summary>

Він записує те саме дерево. Індекс збігався з прибраним комітом, а м'яке скидання залишило його без змін. Ідентифікатор коміту відрізняється щоразу, коли відрізняються будь-які його метадані, наприклад повідомлення або часова позначка коміту. Об'єкт коміту зберігає своє дерево, батьківський коміт, автора, особу, яка записала коміт (committer), і повідомлення, тому зміна будь-чого з цього дає інший об'єкт. [Об'єкти Git](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)

</details>

**Змішане скидання.** `git reset HEAD~1` діє так само, як `git reset --mixed HEAD~1`. Команда переміщує гілку й оновлює індекс до стану цільового коміту, тому в індексі немає змін відносно цього коміту. Робоче дерево зберігає ваші файли. Припустімо, у них досі містяться версії, які записав прибраний коміт. Тоді файли, змінені цим комітом, відображаються як зміни, не додані до індексу. Файли, які цей коміт додав, більше не перебувають в індексі, тому Git перестає їх відстежувати: `git status` показує їх, якщо вони не відповідають правилу ігнорування, а `git add --force` додає до індексу файл, що відповідає правилу ігнорування. Після цього ви можете додавати зміни до індексу й фіксувати їх комітами меншими групами. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc) · [Git 2.56.1: status](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-status.adoc) · [Git 2.56.1: add](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-add.adoc)

```bash
# Illustrative: split one commit into two
git reset HEAD~1
git add deployment.yaml
git commit -m "Configure backend deployment"
git add configmap.yaml
git commit -m "Add backend configuration"
```

**Жорстке скидання.** `git reset --hard <commit>` перезаписує відстежувані файли й каталоги версією з цільового коміту. Відстежувані файли, яких немає в цільовому коміті, видаляються. Файли, які Git не відстежує, також можуть бути перезаписані. Посібник із revert застерігає, що цей варіант відкидає не зафіксовані в коміті зміни у вашому робочому каталозі. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc) · [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc)

**Порада.** Перед жорстким скиданням виконайте `git status` і `git diff`; `git status --ignored` також показує файли, що відповідають правилу ігнорування. Збережіть цінну роботу у відстежуваних файлах і файлах, які Git не відстежує, за допомогою `git stash --include-untracked` або коміту в гілці. `--include-untracked` пропускає ігноровані файли, тому цінний ігнорований файл спочатку збережіть командою `git stash --all` або скопіюйте поза межі робочого дерева. [Git 2.56.1: stash](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-stash.adoc) · [Git 2.56.1: status](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-status.adoc)

## 2. `git reflog`: як знайти, куди раніше вказувала гілка

Скидання переміщує посилання гілки. Коміти, від яких гілка відійшла, більше не показуються в `git log` для цієї гілки, але об'єкти комітів лишаються в репозиторії, доки збирання сміття (garbage collection) не вилучить недосяжні об'єкти. `git gc` зберігає об'єкти, на які досі посилаються журнали посилань. [Git 2.56.1: gc](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-gc.adoc)

Журнал посилань записує, коли в локальному репозиторії оновлювалася верхівка гілки або інше посилання. Журнал посилань `HEAD` також записує перемикання гілок. У репозиторії з робочим каталогом Git веде журнали посилань за замовчуванням завдяки `core.logAllRefUpdates`. `git reflog` за замовчуванням показує журнал посилань `HEAD`, а `HEAD@{2}` позначає позицію, де `HEAD` був два переміщення тому. [Git 2.56.1: reflog](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reflog.adoc) · [Git 2.56.1: налаштування core](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/core.adoc)

```text
Illustrative reflog after a hard reset (placeholders for IDs):
<id-1> HEAD@{0}: reset: moving to HEAD~3
<id-2> HEAD@{1}: commit: Set HPA CPU threshold
<id-3> HEAD@{2}: commit: Add HPA manifest
<id-4> HEAD@{3}: commit: Increase replicas to 3
```

Читайте `HEAD@{0}` як найновіший запис. Що більше число, то давніша позиція: кожна одиниця — це один крок назад. Ідентифікатор у кожному рядку — це коміт, на який `HEAD` вказував після цього переміщення. У цьому прикладі `HEAD@{1}` — це верхівка безпосередньо перед скиданням. Для скидання Git записує `reset: moving to <target>`, для перемикання гілок — `checkout: moving from <old> to <new>`, коли `HEAD` переходить на іншу гілку, а запис про коміт починає зі слова `commit`. [Git 2.56.1: код reset](https://raw.githubusercontent.com/git/git/v2.56.1/builtin/reset.c) · [Git 2.56.1: код checkout](https://raw.githubusercontent.com/git/git/v2.56.1/builtin/checkout.c) · [Git 2.56.1: код commit](https://raw.githubusercontent.com/git/git/v2.56.1/builtin/commit.c)

Є три способи скористатися старою верхівкою. Ви можете повернути до неї поточну гілку через скидання. Ви можете створити на ній нову гілку командою `git branch <name> <commit>`, не змінюючи положення поточної гілки. Або ви можете застосувати один втрачений коміт до поточної гілки командою `git cherry-pick`, яка запише новий коміт. [Git 2.56.1: branch](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-branch.adoc) · [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc)

```bash
# Illustrative: preserve the old tip first, then move the branch back to it
git reflog -4
git branch rescue/scaling 'HEAD@{1}'
git log --oneline -3 rescue/scaling
git reset --hard rescue/scaling
```

**Порада.** Щойно помітите руйнівну помилку, припиніть вносити зміни й перегляньте журнал посилань. Створіть рятівну гілку на потрібному коміті, перш ніж виконувати будь-яке подальше відновлення. Гілка тримає коміт досяжним, поки ви його оглядаєте, тоді як термін дії запису в журналі посилань може спливти.

**Зупиніться й передбачте:** після виконання `git reset --hard rescue/scaling` який запис з'явиться у верхньому рядку `git reflog`?

<details>
<summary>Перевірте своє передбачення</summary>

Новий запис `HEAD@{0}` із повідомленням `reset: moving to rescue/scaling`. Попередні записи змістяться на одну позицію вниз. Журнал посилань додає відновлення як ще одне переміщення, а не видаляє помилку.

</details>

Журнали посилань мають обмеження. `git gc` очищає старі записи журналу посилань: `git reflog expire` видаляє записи, старіші за `gc.reflogExpire` (за замовчуванням 90 днів). Записи, недосяжні з поточної верхівки, видаляються раніше — після `gc.reflogExpireUnreachable` (за замовчуванням 30 днів). Під час очищення `git gc` зберігає недосяжні об'єкти, новіші за захисний термін `gc.pruneExpire` — два тижні за замовчуванням. Видалення гілки командою `git branch -d` або `-D` також видаляє журнал посилань цієї гілки, хоча журнал посилань `HEAD` усе ще може містити коміти, зроблені на цій гілці. [Git 2.56.1: налаштування gc](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/gc.adoc) · [Git 2.56.1: branch](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-branch.adoc)

## 3. `git revert`: новий коміт, що скасовує інший

`git reset` змінює коміт, на який указує гілка, а отже, змінює історію гілки. Посібник із rebase застерігає, що переписування гілки, на яку спираються інші учасники, змушує всіх, хто працює на її основі, виправляти свою історію вручну. Натомість `git revert` записує новий коміт, який скасовує зміни, внесені попереднім комітом. Він скасовує зміни в даних, але не в історії: початковий коміт лишається, а гілка просувається вперед. Команда потребує чистого робочого дерева. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) · [Огляд reset, restore і revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc) · [Git 2.56.1: rebase](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-rebase.adoc) · [Посібник Git щодо хибного злиття](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/howto/revert-a-faulty-merge.adoc)

```mermaid
graph LR
    A["Commit A<br>Add Deployment"] --> B["Commit B (bad)<br>Change ingress"]
    B --> C["Commit C<br>Revert of B"]
```

```bash
# Illustrative: reverse one published commit
git revert <bad-commit>
```

За замовчуванням новий коміт скасування отримує тему `Revert "<original subject>"`, а тіло його повідомлення називає скасований коміт у рядку, що починається з `This reverts commit`. Один випадок відрізняється: коли початкова тема починається з `Revert "`, але не з `Revert "Revert "`, нова тема натомість починається з `Reapply "`. Посібник із revert радить додати пояснення, чому ви виконали скасування. Якщо пізніші коміти змінили ті самі рядки, скасування може зупинитися з конфліктами. Ви розв'язуєте їх і додаєте файли до індексу, а потім виконуєте `git revert --continue`, або запускаєте `git revert --abort`, щоб повернутися до стану до початку операції. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) · [Git 2.56.1: параметри sequencer](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/sequencer.adoc) · [Git 2.56.1: код sequencer](https://raw.githubusercontent.com/git/git/v2.56.1/sequencer.c)

**Порада.** Використовуйте `git revert` для коміту, який уже отримали інші або який міститься у спільній гілці. Залиште `git reset` для локальних комітів, яких немає більше ні в кого. Перед кожною з цих команд починайте з чистого робочого дерева.

**Зупиніться й передбачте:** ви виконуєте `git revert <bad-commit>` на `main`. Що `git log --oneline` покаже вгорі?

<details>
<summary>Перевірте своє передбачення</summary>

Новий коміт, тема якого починається з `Revert "` і теми помилкового коміту. Якщо помилковий коміт сам був скасуванням, тема натомість може починатися з `Reapply "`. Помилковий коміт лишається нижче. Гілка просунулася на один коміт уперед, а не назад.

</details>

**Скасування злиття.** Коміт злиття має більше ніж один батьківський коміт, тому Git не може знати, яку сторону залишити. `git revert -m <parent-number> <merge>` вказує батьківський коміт основної лінії з нумерацією від 1 і скасовує зміни відносно нього. Коли ви виконуєте `git merge topic`, першим батьківським комітом нового коміту злиття є попередній `HEAD`, а другим — верхівка гілки, яку злили. `<merge>^1` і `<merge>^2` позначають ці батьківські коміти. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) · [Pro Git: Advanced Merging](https://git-scm.com/book/en/v2/Git-Tools-Advanced-Merging) · [Git 2.56.1: ревізії](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/revisions.adoc)

```bash
# Illustrative: check both parents, then keep parent 1
git log --oneline -1 '<merge>^1'
git log --oneline -1 '<merge>^2'
git revert -m 1 <merge>
```

Скасування злиття означає, що ви ніколи не захочете отримати зміни дерева, які принесло це злиття. Пізніші злиття переносять лише зміни з комітів, які не є предками скасованого злиття. Тому повторне злиття тієї самої незміненої гілки нічого не додасть. Щоб повернути цю роботу, посібник щодо хибного злиття описує скасування самого коміту скасування. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc) · [Посібник Git щодо хибного злиття](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/howto/revert-a-faulty-merge.adoc)

## 4. Відновлення окремих файлів: `git restore` і `git checkout`

`git restore` відновлює шляхи в робочому дереві з певного джерела, не переміщуючи гілку. Без параметрів команда відновлює робоче дерево з індексу. Із `--staged` вона відновлює індекс — за замовчуванням із `HEAD`. `--source=<tree>` задає інше джерело, наприклад коміт. Якщо шлях відстежується, але відсутній у джерелі, команда restore видаляє його, щоб стан збігався. [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)

Розгляньмо один файл у трьох версіях: у `HEAD` записано `replicas: 1`, до індексу додано `replicas: 2`, а в робочому дереві є не додана до індексу версія `replicas: 3`.

| Команда | Індекс після виконання | Робоче дерево після виконання |
| --- | --- | --- |
| `git restore statefulset.yaml` | `replicas: 2` | `replicas: 2` (скопійовано з індексу) |
| `git restore --source=HEAD statefulset.yaml` | `replicas: 2` | `replicas: 1` |
| `git restore --staged statefulset.yaml` | `replicas: 1` (скопійовано з `HEAD`) | `replicas: 3` |
| `git checkout HEAD -- statefulset.yaml` | `replicas: 1` | `replicas: 1` |

Форма `git checkout <tree-ish> -- <pathspec>` замінює файли версією із вказаного коміту й також додає їх до індексу. Без коміту `git checkout -- <pathspec>` копіює з індексу. Неоднозначний аргумент Git тлумачить як гілку або коміт, а `--` позначає наступні аргументи як шляхи. [Git 2.56.1: checkout](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-checkout.adoc)

**Зупиніться й передбачте:** маючи три описані вище версії, ви виконуєте `git restore --source=HEAD statefulset.yaml`, а потім `git commit -m "Reset replicas"`. Яку кількість реплік запише новий коміт?

<details>
<summary>Перевірте своє передбачення</summary>

`replicas: 2`. Коміт записує поточний вміст індексу, а відновлення з `HEAD` змінило лише робоче дерево. У робочому файлі й надалі записано `replicas: 1`, тож `git status` після цього показав би його як змінений відносно нового коміту. [Git 2.56.1: commit](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-commit.adoc) · [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)

</details>

**Відновлення видаленого файлу.** `git log -- <path>` показує коміти, які змінювали шлях, навіть після того, як файл зник із поточного знімка, а `--name-status` позначає видалення літерою `D`. `<commit>^` означає перший батьківський коміт цього коміту, а `<commit>:<path>` позначає файл у тому стані, який він мав у цьому коміті. [Git 2.56.1: log](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-log.adoc) · [Git 2.56.1: параметри diff](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/diff-options.adoc) · [Git 2.56.1: ревізії](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/revisions.adoc)

```bash
# Illustrative: find the deleting commit, inspect the parent's copy, restore it
git log --oneline --name-status -- dashboard.json
git show <deleting-commit>^:dashboard.json
git restore --source=<deleting-commit>^ dashboard.json
```

Без `--staged` таке відновлення записує файл лише в робоче дерево, тож відновлений файл не потрапляє до індексу, доки ви не виконаєте `git add`. [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)

**Порада.** Перш ніж виконувати команду на рівні файлів, назвіть джерело й призначення, наприклад: «відновити `statefulset.yaml` із `HEAD` у робоче дерево». Якщо не можете цього зробити, спершу перевірте `git status`, `git diff` і `git diff --staged`.

## 5. `git cherry-pick`: копіювання вибраних комітів

`git cherry-pick <commit>` застосовує зміни, які вносить наявний коміт, і записує новий коміт у поточній гілці. Команда потребує чистого робочого дерева. Якщо передати кілька комітів, вона застосовує їх по одному й записує новий коміт для кожного застосованого. Коли верхівка поточної гілки не є батьківським комітом початкового коміту, як на схемі нижче, новий коміт має інший батьківський коміт, тому це інший об'єкт коміту з іншим ідентифікатором. [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc) · [Об'єкти Git](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)

```mermaid
graph LR
    subgraph feature-x[Branch: feature-x]
        A["A"] --> B["B"]
        B --> C["C (security fix)"]
    end

    subgraph main[Branch: main]
        D["D"] --> E["E"]
        E --> C_prime["C' (same change, new commit)"]
    end

    C -. "cherry-pick C" .-> C_prime
```

```bash
# Illustrative: copy one fix from feature-x onto main
git switch main
git cherry-pick <fix-commit>
```

Коли зміна не застосовується чисто, cherry-pick зупиняється. Гілка лишається на останньому створеному коміті, `CHERRY_PICK_HEAD` вказує на коміт, який застосовується, а шляхи без конфліктів оновлюються. Для кожного конфліктного шляху індекс записує до трьох версій. Там, де конфліктують текстові правки, Git може показати спірну ділянку у файлі робочого дерева між маркерами конфлікту; інші необ'єднані шляхи, як-от двійкові файли та видалення файлів, можуть не мати маркерів. Ви розв'язуєте конфлікти, додаєте файли до індексу, а потім виконуєте `git cherry-pick --continue`. Команда `git cherry-pick --abort` повертає стан до початку операції. Якщо коміт, що змінює файли, застосовується чисто, але залишає файли поточної гілки без змін, перенесення за замовчуванням зупиняється, щоб ви могли оглянути цей коміт. [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc) · [Git 2.56.1: параметри sequencer](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/sequencer.adoc) · [Git 2.56.1: merge](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-merge.adoc) · [Git 2.56.1: add](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-add.adoc)

```bash
# Illustrative: after resolving a conflict in deployment.yaml
git add deployment.yaml
git cherry-pick --continue
```

**Порада.** Коли вам потрібно кілька комітів, застосовуйте кожен із них після комітів, на які він спирається. Cherry-pick застосовує зміну кожного коміту відносно його батьківського коміту, тому пізніший коміт може змінювати файл, який додає лише раніший коміт. `git log --oneline --topo-order --reverse <target>..<source>` виводить коміти вихідної гілки, яких бракує в цільовій, не показуючи жодного коміту раніше за його батьківські. Перед копіюванням `git log --oneline --left-right --cherry-mark <target>...<source>` позначає знаком `=` коміти, які вже мають рівноцінну зміну на іншій стороні. [Git 2.56.1: log](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-log.adoc) · [Git 2.56.1: параметри списку ревізій](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/rev-list-options.adoc) · [Git 2.56.1: ревізії](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/revisions.adoc)

**Зупиніться й передбачте:** чисте перенесення одного коміту з `feature-x` у `main` командою cherry-pick завершилося. Що покаже `git log --oneline -3` на `main`?

<details>
<summary>Перевірте своє передбачення</summary>

Першим з'явиться новий коміт зі своїм скороченим ідентифікатором і першим рядком повідомлення перенесеного коміту, а за ним — два коміти, які вже були на верхівці `main`. Жоден інший коміт із `feature-x` не з'явиться, оскільки cherry-pick копіює лише зміни зазначених вами комітів.

</details>

## Схема вибору рішення

**Порада.** Класифікуйте проблему, перш ніж обирати команду. Дерево нижче підсумовує варіанти вибору з розділів 1–5.

```text
Need to undo or recover?
|
+-- Only one file or its staged state is wrong?
|   +-- git restore (or git checkout <commit> -- <path>)
|
+-- The bad commit is already shared?
|   +-- git revert (with -m <parent> for a merge)
|
+-- Committed work disappeared locally?
|   +-- git reflog, then a rescue branch; reset or cherry-pick from it
|
+-- The last local commit is shaped wrong?
|   +-- Keep the staged snapshot: git reset --soft
|   +-- Keep the files, unstage them: git reset --mixed
|   +-- Discard tracked changes too: git reset --hard, after inspection
|
+-- One commit belongs on another branch?
    +-- git cherry-pick on the target branch, oldest commit first
```

**Порада.** Під час спільної роботи над інцидентом запишіть команду й причину перед її виконанням, наприклад: «спільна `main`: скасувати помилковий коміт ingress через revert, не скидати». Така нотатка дає команді змогу перевірити вибір до того, як історія зміниться.

## Чи знали ви?

1. **Одне відновлення може виправити обидва місця.** `git restore --staged --worktree <path>` відновлює індекс і робоче дерево разом. Із `--staged` і без `--source` вміст береться з `HEAD`. [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)
2. **У сховок можна відкласти й файли, які Git не відстежує.** `git stash --include-untracked` (`-u`) також відкладає файли, які Git не відстежує, а потім прибирає їх із робочого дерева. Для файлів, що відповідають правилу ігнорування, потрібен параметр `--all`. [Git 2.56.1: stash](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-stash.adoc)
3. **Повторні скасування утворюють довгі теми.** Скасування коміту скасування створює тему, що починається з `Reapply "`, а повторення циклу вкладає лапки одні в одних. Посібник із revert радить переформульовувати такі теми. [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc)
4. **`git reset <path>` — це протилежність `git add <path>`.** Команда оновлює лише індекс і рівноцінна `git restore --staged <path>`. [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)
5. **Cherry-pick може вказувати, звідки взято коміт.** `git cherry-pick -x` додає до повідомлення рядок `(cherry picked from commit ...)`, якщо перенесення пройшло без конфліктів. Посібник радить цей параметр під час перенесення між двома публічними гілками, а не з приватної гілки. [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc)

## Типові помилки

| Помилка | Що відбувається | Порада |
| --- | --- | --- |
| Виконання `git reset --hard`, щоб «прибрати» не зафіксовану в коміті роботу | Не зафіксовані в коміті зміни у відстежуваних файлах відкидаються, а файли, які Git не відстежує, можуть бути перезаписані. | Спершу перевірте `git status`, `git status --ignored` і `git diff`. Збережіть роботу за допомогою `git stash --include-untracked` або коміту, а для цінного ігнорованого файлу використайте `git stash --all`. |
| Скидання гілки, на яку спираються інші учасники | Переписування гілки змушує їх виправляти свою історію вручну. | На спільних гілках використовуйте `git revert`. |
| Припущення, що видалена гілка зникла | `git branch -D` видаляє гілку та її журнал посилань, але журнал посилань `HEAD` усе ще може містити її коміти. | Знайдіть стару верхівку в `git reflog` і створіть гілку наново командою `git branch <name> <commit>`. |
| Перенесення через cherry-pick зміни, яка вже внесена в цільовій гілці іншим комітом | Якщо коміт застосовується чисто й залишає файли без змін, перенесення за замовчуванням зупиняється. | Спершу порівняйте гілки командою `git log --left-right --cherry-mark <target>...<source>`. |
| Ставлення до журналу посилань як до резервної копії | Журнал посилань записує оновлення в локальному репозиторії, і термін дії його записів спливає. | Зафіксуйте потрібну роботу в коміті й надішліть її до віддаленого репозиторію; надсилання передає коміти, а не файли, які Git не відстежує, чи не зафіксовані в коміті зміни. |
| Виконання `git checkout <name>` для відновлення файлу | Коли назва неоднозначна, Git тлумачить її як гілку або коміт. | Використовуйте `git restore` або ставте `--` перед шляхом. |
| Виконання `git revert -m 1` без перевірки батьківських комітів | Команда скасовує зміни відносно того батьківського коміту, який ви вказали. | Перед вибором перевірте `<merge>^1` і `<merge>^2`. |

## Тест

<details>
<summary>Запитання 1: Ви закомітили три файли, але забули файл ConfigMap, який має бути в тому самому коміті. Ви хочете залишити ці три файли в індексі, додати ConfigMap і зробити коміт знову. Яке скидання ви використаєте?</summary>

`git reset --soft HEAD~1`. М'яке скидання залишає індекс без змін, тож три файли лишаються в індексі. Коли ви додасте `configmap.yaml` і зробите коміт, усі чотири файли потраплять в один коміт. Змішане скидання також зберегло б файли, але оновило б індекс до батьківського коміту, тож вам довелося б знову додавати всі чотири файли до індексу.

</details>

<details>
<summary>Запитання 2: Ви хочете, щоб лише <code>deployment.yaml</code> відповідав вашому останньому коміту, а інші файли залишилися без змін. У файлі немає змін, доданих до індексу. Яку команду використати?</summary>

`git restore --source=HEAD deployment.yaml` копіює версію з коміту в робоче дерево, не переміщуючи гілку й не змінюючи індекс. Оскільки версія цього файлу в індексі збігається з версією в останньому коміті, `git restore deployment.yaml`, яка копіює з індексу, тут дає той самий результат. `git reset --hard` торкнулася б кожного відстежуваного файлу.

</details>

<details>
<summary>Запитання 3: Злиття у спільній гілці внесло зламану міграцію бази даних, а інші команди вже отримали цю гілку. Що ви зробите?</summary>

**Порада.** Перевірте батьківські коміти злиття, а потім виконайте `git revert -m 1 <merge>`, якщо батьківський коміт 1 — це попередня верхівка гілки. Скасування через revert записує новий коміт, тому гілка просувається вперед і нічия історія не переписується. Параметр `-m` обов'язковий, бо коміт злиття має більше ніж один батьківський коміт. Продумайте, як повернути цю роботу пізніше: повторне злиття тієї самої незміненої гілки нічого не додасть.

</details>

<details>
<summary>Запитання 4: У гілці без комітів злиття ви хотіли прибрати файли з індексу, але ввели <code>git reset --hard HEAD~2</code>. Останні два коміти гілки тепер зникли з <code>git log</code>. Як їх відновити?</summary>

Запис одразу під `reset: moving to HEAD~2` у `git reflog` називає стару верхівку, яка досі існує як об'єкт. **Порада.** Створіть на цій верхівці гілку командою `git branch rescue/<name> <commit>` й огляньте її, а потім скиньте поточну гілку на створену гілку командою `git reset --hard rescue/<name>`.

</details>

<details>
<summary>Запитання 5: Гілка функції має п'ять комітів. Третій виправляє витік пам'яті, і це виправлення потрібне в <code>main</code> уже зараз. Решта змін ще не завершені. Як перенести це виправлення?</summary>

**Порада.** Перемкніться на `main` і виконайте `git cherry-pick <fix-commit>`. Команда запише новий коміт зі змінами виправлення й залишить гілку функції без змін. Якщо виправлення залежить від ранішого коміту, спочатку перенесіть через cherry-pick той коміт.

</details>

<details>
<summary>Запитання 6: Ви видалили <code>feature-ingress</code> командою <code>git branch -D</code>, а потім згадали, що в ній були необ'єднані коміти. Чи може допомогти журнал посилань?</summary>

Можливо. Власний журнал посилань гілки видалився разом із нею, але журнал посилань `HEAD` усе ще може містити коміти, які ви робили або на які перемикалися на цій гілці. Якщо знайдете там стару верхівку, `git branch feature-ingress <commit>` створить гілку наново, не переміщуючи поточну. Файли з тієї гілки, які не були зафіксовані в коміті, не входять до жодного коміту, тому гілка не зможе їх повернути.

</details>

<details>
<summary>Запитання 7: Колега пропонує виконати <code>git reset --hard</code> на <code>main</code>, щоб прибрати надісланий і перевірений коміт ingress. Що ви відповісте?</summary>

**Порада.** Відмовтеся й використайте `git revert <bad-commit>`. Скидання спільної гілки переписує історію, на яку спираються інші учасники, що змушує їх виправляти свою історію вручну. Команда revert додає коміт, який скасовує зміну, і гілка просувається вперед.

</details>

## Практична вправа

**Гіпотетичний сценарій.** Ви створите невеликий репозиторій, знищите гілку функції жорстким скиданням, відновите її, скопіюєте два схвалені коміти в `main`, розплутаєте три версії одного файлу й скасуєте злиття. Усі файли — це навчальні дані в тимчасовому каталозі.

### Підготовка

Використовуйте Bash і Git; еталонний випуск — Git 2.56.1. Відкрийте нову сесію Bash і виконайте підготовку повністю. Зупиніться, якщо якась команда завершиться помилкою. У цій сесії команди підготовки спочатку скидають кожну змінну середовища Git, яку `git rev-parse --local-env-vars` визначає як локальну для репозиторію, щоб успадковані `GIT_DIR` або `GIT_WORK_TREE` не могли спрямувати Git на інший репозиторій. Далі вони ігнорують ваші глобальні й системні налаштування Git і створюють навчальний репозиторій у новому тимчасовому каталозі.

```bash
if ! git_local_env=$(git rev-parse --local-env-vars); then
  printf '%s\n' 'Could not list the Git repository variables.' >&2
  exit 1
fi
while IFS= read -r git_variable; do
  unset "$git_variable"
done <<< "$git_local_env"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null LC_ALL=C
practice_parent=$(pwd -P)
if ! practice_root=$(mktemp -d) ||
   ! git init -b main "$practice_root/recovery" ||
   ! cd "$practice_root/recovery"; then
  printf '%s\n' 'Could not open the practice repository.' >&2
  exit 1
fi
readonly practice_parent practice_root
git config --local user.name 'KubeDojo Learner'
git config --local user.email learner@example.invalid
printf '%s\n' 'apiVersion: apps/v1' > deployment.yaml
git add deployment.yaml
git commit -m 'Add base deployment'
git switch -c feature-scaling
printf '%s\n' 'replicas: 3' >> deployment.yaml
git commit -am 'Increase replicas to 3'
printf '%s\n' 'apiVersion: autoscaling/v2' 'kind: HorizontalPodAutoscaler' > hpa.yaml
git add hpa.yaml
git commit -m 'Add HPA manifest'
printf '%s\n' 'cpu: 80%' >> hpa.yaml
git commit -am 'Set HPA CPU threshold'
git log --oneline --reverse main..HEAD
```

Журнал виводить три коміти гілки функції від найдавнішого до найновішого: `Increase replicas to 3`, `Add HPA manifest` і `Set HPA CPU threshold`.

### Завдання 1. Переформуйте останній коміт м'яким і змішаним скиданням

Скасуйте останній коміт двічі — по разу кожним режимом — і зробіть коміт знову з тим самим повідомленням. Перш ніж виконувати блок, передбачте, що `git status --short` виведе після кожного скидання.

```bash
git reset --soft HEAD~1
git status --short
git commit -m 'Set HPA CPU threshold'
git reset HEAD~1
git status --short
git add hpa.yaml
git commit -m 'Set HPA CPU threshold'
git log --oneline --reverse main..HEAD
```

<details>
<summary>Перевірте своє передбачення</summary>

Після м'якого скидання `git status --short` виводить `M  hpa.yaml`: літера `M` у першому стовпці означає, що зміну додано до індексу. Після змішаного скидання команда виводить ` M hpa.yaml`: літера `M` у другому стовпці означає, що зміна є лише в робочому дереві, тож ви додаєте її до індексу знову перед комітом. У короткому форматі перший стовпець показує індекс, а другий — робоче дерево. Журнал усе ще виводить ті самі три теми. [Git 2.56.1: status](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-status.adoc)

</details>

### Завдання 2. Втратьте гілку, а потім відновіть її

Скиньте гілку функції на три коміти назад, ніби ви ввели хибну команду. Потім подивіться, що показує звичайна історія.

```bash
git reset --hard HEAD~3
git log --oneline
ls
```

Тепер `git log` показує лише `Add base deployment`, а `ls` виводить лише `deployment.yaml`: файл `hpa.yaml` відстежувався, але відсутній у цільовому коміті, тому скидання видалило цей файл.

Знайдіть втрачену верхівку без угадування хешу, збережіть її на гілці з назвою `rescue/scaling` і поверніть `feature-scaling` назад до цієї верхівки.

<details><summary>Підказка</summary>Перегляньте найновіші записи журналу посилань. Запис безпосередньо перед скиданням — це стара верхівка; підтвердьте її повідомлення, перш ніж використовувати.</details>

<details>
<summary>Розв'язання для завдання 2</summary>

```bash
git reflog -4
git branch rescue/scaling 'HEAD@{1}'
git log --oneline -1 rescue/scaling
git reset --hard rescue/scaling
cat hpa.yaml
```

`HEAD@{1}` — це запис `commit: Set HPA CPU threshold`. Рятівна гілка вказує на нього, тому `git log --oneline -1 rescue/scaling` показує цю тему. Після другого скидання файл `hpa.yaml` повертається з усіма трьома рядками, а `git reflog -1` показав би `reset: moving to rescue/scaling`.

</details>

### Завдання 3. Скопіюйте два схвалені коміти в `main`

Ваш керівник схвалює для `main` два коміти HPA, але не зміну кількості реплік. Скопіюйте лише ці два коміти — починаючи з найдавнішого — і залиште `feature-scaling` без змін.

<details><summary>Підказка</summary>Виведіть коміти, яких бракує в <code>main</code>, починаючи з найдавнішого, і вкажіть два коміти HPA відносно верхівки гілки.</details>

<details>
<summary>Розв'язання для завдання 3</summary>

```bash
git switch main
git log --oneline --reverse main..feature-scaling
git cherry-pick feature-scaling~1
git cherry-pick feature-scaling
git log --oneline
git show main:deployment.yaml
```

`feature-scaling~1` — це `Add HPA manifest`, а `feature-scaling` — це `Set HPA CPU threshold`. Тепер `main` має три коміти: дві теми HPA поверх `Add base deployment`. Файл `deployment.yaml` у `main` досі містить лише `apiVersion: apps/v1`.

</details>

### Завдання 4. Розплутайте три версії одного файлу

Створіть файл, версії якого в коміті, індексі й робочому дереві відрізняються. Потім передбачте результат кожного відновлення, перш ніж виконувати команду.

```bash
printf '%s\n' 'replicas: 1' > statefulset.yaml
git add statefulset.yaml
git commit -m 'Add statefulset with one replica'
printf '%s\n' 'replicas: 2' > statefulset.yaml
git add statefulset.yaml
printf '%s\n' 'replicas: 3' > statefulset.yaml
git show HEAD:statefulset.yaml
git show :statefulset.yaml
cat statefulset.yaml
```

Ці три команди виводять `replicas: 1` (коміт), `replicas: 2` (індекс) і `replicas: 3` (робоче дерево). Форма `:statefulset.yaml` позначає запис цього файлу в індексі.

Передбачте вміст робочого файлу після `git restore statefulset.yaml`, після `git restore --source=HEAD statefulset.yaml`, а також стан після `git restore --staged statefulset.yaml`.

<details>
<summary>Розв'язання для завдання 4</summary>

```bash
git restore statefulset.yaml
cat statefulset.yaml
git restore --source=HEAD statefulset.yaml
cat statefulset.yaml
git show :statefulset.yaml
git restore --staged statefulset.yaml
git status --short
```

Звичайне відновлення копіює індекс у робоче дерево, тож у файлі опиняється `replicas: 2`. Відновлення з `HEAD` записує `replicas: 1` у робоче дерево, тоді як індекс усе ще зберігає `replicas: 2`. Відновлення індексу з `HEAD` узгоджує всі три версії, тож `git status --short` нічого не виводить.

</details>

### Завдання 5. Скасуйте злиття на `main`

Відтепер вважайте `main` спільною гілкою. Злийте невелику функцію, а потім скасуйте її, не переписуючи `main`.

```bash
git switch -c feature-probe
printf '%s\n' 'readinessProbe: /ready' > probe.yaml
git add probe.yaml
git commit -m 'Add readiness probe'
git switch main
git merge --no-ff -m 'Merge feature-probe' feature-probe
git log --oneline -1 'HEAD^1'
git log --oneline -1 'HEAD^2'
```

Батьківський коміт 1 — це `Add statefulset with one replica`, попередня верхівка `main`. Батьківський коміт 2 — це `Add readiness probe`. Оберіть батьківський коміт основної лінії, скасуйте злиття з типовим повідомленням, а потім спробуйте злити `feature-probe` ще раз. Передбачте, чи повернеться `probe.yaml`.

<details>
<summary>Розв'язання для завдання 5</summary>

```bash
git revert --no-edit -m 1 HEAD
git log -1 --format=%s
test ! -e probe.yaml
git merge feature-probe
test ! -e probe.yaml
```

Тема коміту скасування — `Revert "Merge feature-probe"`, а файл `probe.yaml` зник. Повторне злиття незміненої гілки виводить `Already up to date.`, оскільки її коміт уже є предком `main`, тож `probe.yaml` і далі відсутній. Щоб повернути пробу, вам знадобилося б скасувати цей коміт скасування.

</details>

### Перевірка на новому прикладі

В іншому одноразовому репозиторії локальний коміт поєднує дві зміни. Після цього коміту ви додали до індексу ще одну правку, а іншу правку залишили лише в робочому дереві. Ви хочете розділити коміт і зберегти обидві пізніші правки. Який режим скидання збереже правку в робочому дереві, і що станеться з правкою в індексі? Якщо давніша верхівка здається корисною, але ви хочете порівняти її перед переміщенням гілки, ви створите рятівну гілку чи виконаєте скидання одразу?

<details>
<summary>Перевірте свої міркування</summary>

Змішане скидання оновлює індекс до цільового коміту й не чіпає робоче дерево. Правка в робочому дереві збережеться. Правка, додана до індексу, більше не перебуватиме в індексі, а якщо робочий файл також містив пізнішу правку того самого файлу, залишиться лише ця робоча версія. **Порада.** Якщо обидві версії важливі, спершу збережіть їх, наприклад за допомогою `git stash`. Рятівна гілка на давнішій верхівці зберігає цю верхівку, не переміщуючи поточну гілку, тож ви зможете порівняти стан перед скиданням.

</details>

### Критерії успіху

- [ ] Ви передбачили обидва результати `git status --short` у завданні 1 і можете пояснити, який стовпець змінився й чому.
- [ ] Ви відновили `feature-scaling` із журналу посилань і можете вказати запис, який використали.
- [ ] У `main` є два коміти HPA, а файл `deployment.yaml` у `main` не містить рядка `replicas: 3`.
- [ ] Ви передбачили кожне відновлення в завданні 4 перед виконанням і можете пояснити, яке саме місце змінила кожна команда.
- [ ] Ви скасували злиття з обраним батьківським комітом і можете пояснити, чому повторне злиття тієї самої гілки нічого не додало.

### Прибирання

Цей блок повертає вас у початковий каталог, надає право на запис навчальним файлам і видаляє їх. Надання права на запис дозволяє уникнути запитів на підтвердження для об'єктів Git, доступних лише для читання, в інтерактивному терміналі. Щоб зберегти файли, пропустіть цей блок і занотуйте шлях зі змінної `practice_root`.

```bash
cd "$practice_parent" &&
  test -d "$practice_root/recovery/.git" &&
  chmod -R -- u+w "$practice_root" &&
  rm -r -- "$practice_root"
```

## Джерела

- [Git 2.56.1: огляд reset, restore і revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git.adoc)
- [Git 2.56.1: reset](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reset.adoc)
- [Git 2.56.1: reflog](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-reflog.adoc)
- [Git 2.56.1: налаштування gc](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/config/gc.adoc)
- [Git 2.56.1: revert](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-revert.adoc)
- [Git 2.56.1: посібник щодо хибного злиття](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/howto/revert-a-faulty-merge.adoc)
- [Git 2.56.1: restore](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-restore.adoc)
- [Git 2.56.1: checkout](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-checkout.adoc)
- [Git 2.56.1: cherry-pick](https://raw.githubusercontent.com/git/git/v2.56.1/Documentation/git-cherry-pick.adoc)
- [Pro Git: Reset Demystified](https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified)

## Наступний модуль

[Модуль 5: Майстерність багатозадачності — worktree і stash](../module-5-worktrees-stashing/)
