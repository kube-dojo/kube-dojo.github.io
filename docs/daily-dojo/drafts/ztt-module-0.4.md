# Draft pack: Zero to Terminal 0.4: Files and Directories

**A draft for comparison, not a published pack.** It follows the size rule proposed in the [coverage review](../coverage-review-2026-12.md). The present pack is [`src/data/daily/ztt-module-0.4.ts`](../../../src/data/daily/ztt-module-0.4.ts); the lesson is [here](../../../src/content/docs/prerequisites/zero-to-terminal/module-0.4-files-and-directories.md).

| | Present pack | This draft |
|---|---|---|
| Units | 4 | 10 (4 kept, 6 new) |
| Questions | 4 | 21 (4 kept, 17 new) |
| Outcome 3, permissions | directories only | reading the mode, whose set applies, folders, tracing a refusal |

One new unit a day, with the reviews that are due, stays inside the present 5-minute session. The claim IDs name accepted
claims of the lesson to build on. The claim map per question, the source links and the new unit ids belong to the pack PR.

## 1. A Path That Works From Anywhere (kept, question added)

Outcome: choose and follow paths. Lesson section: Absolute and Relative Paths.

Unit `ztt-0-4-r2-path-for-a-script` keeps its idea, example and first question as they are: Which file does `../data/prices.csv` open when the script starts from `/home/user`?

**Question 2.** You are in `/home/user/shop/bin` and want to read `/home/user/shop/data/prices.csv`. Which command does it?

- `cat data/prices.csv`<br>This looks for `data` inside `bin`. A relative path starts where you are, and `data` is beside `bin`, not in it.
- **Right:** `cat ../data/prices.csv`<br>`..` goes up from `bin` to `shop`, and `data/prices.csv` continues down from there.
- `cat ../../data/prices.csv`<br>Two `..` steps go up to `/home/user`, one level too far, so this looks for `/home/user/data/prices.csv`.

## 2. Pick the Path Form Before You Write the Path (new)

Outcome: choose and follow paths. Lesson section: Absolute and Relative Paths. Claims to build on: ZTT04-ED3-110, ZTT04-ED3-116, ZTT04-063, ZTT04-R-59.

You put a path in a script, and it works until someone else runs it. Before you write a path, ask what must stay the same. If every run has to reach one particular file, wherever it starts and whoever starts it, write the absolute path, from `/`. If each person should reach their own file, such as personal settings, start with `~`: Bash replaces it with the home directory of the person running the command. Keep that `~` outside quotes. Inside double quotes it stays an ordinary character, so the command looks for a directory really called `~` in the folder you are in.

**Example: Three needs, three paths**

```text
One shared file for everybody:   cat /home/shop/prices.csv
Each user’s own notes:           cat ~/notes.txt
The same, but quoted:            cat "~/notes.txt"  -> No such file or directory
```

The absolute path names one file for everyone, `~` names a different file for each user, and the quoted `~` names neither.

**Question 1.** Each user of a shared computer keeps personal settings in `tool.conf` in their own home directory. A script that all of them run must show the settings of the person running it. Which line fits?

- `cat /home/amina/tool.conf`<br>This always reads Amina’s file, whoever runs the script. An absolute path suits one shared file.
- **Right:** `cat ~/tool.conf`<br>Bash replaces the unquoted `~` with the home directory of the person running the script, so each user gets their own file.
- `cat ./tool.conf`<br>This reads from the folder where the script was started, which may not be the home directory.

**Question 2.** A shop keeps one price list, `/home/shop/prices.csv`. Every employee runs the same script from a different folder, and all must see that list. Which line fits?

- **Right:** `cat /home/shop/prices.csv`<br>The absolute path starts at `/`, so it names the same file for every user and every starting folder.
- `cat ~/prices.csv`<br>`~` becomes the home directory of whoever runs the script, so each employee would look for a different file.
- `cat ../shop/prices.csv`<br>This counts from the folder where the script starts, so it works only from a neighbour of `shop`.

**Question 3.** `notes.txt` is in your home directory. You run `cat "~/notes.txt"` and get `No such file or directory`. What went wrong?

- The file is hidden, so its name has to start with a dot.<br>Only names that start with a dot are left out of a plain `ls`, and you can open those by name too.
- **Right:** The quotes kept `~` as an ordinary character.<br>Bash replaces `~` with your home directory only outside quotes. In quotes the command looks for a directory called `~` where you are.
- The path is relative, so it needs `../` in front of it.<br>`../` moves up one level from where you are. It does not lead to your home directory from every folder.

## 3. Read the Part of the File You Need (kept, question added)

Outcome: read the right part of a file. Lesson section: Reading Files Without Flooding Your Terminal.

Unit `ztt-0-4-r2-read-the-right-end` keeps its idea, example and first question as they are: Which command shows the ten most recent requests in a very long log?

**Question 2.** A report has thousands of rows, and its first two lines explain the columns. You want only that explanation. Which command fits?

- `tail -n 2 report.csv`<br>`tail` shows the end of the file, so you get the last two rows, not the explanation.
- `cat report.csv`<br>`cat` prints the whole report, and the two lines you want scroll away.
- **Right:** `head -n 2 report.csv`<br>`head` starts at the beginning, and `-n 2` stops after the two lines you need.

## 4. Hidden Does Not Mean Secret (kept, question added)

Outcome: dotfiles. Lesson section: Hidden Names and Configuration.

Unit `ztt-0-4-r2-hidden-is-not-secret` keeps its idea, example and first question as they are: What does renaming `env.txt` to `.env` change?

**Question 2.** A program says it saved its settings as `.menu-tool` in the folder you are in, but `ls` does not show that name. What do you do first?

- **Right:** Run `ls -a` in the same folder.<br>`-a` includes names that start with a dot. Plain `ls` leaves them out, even when the file is there.
- Run `ls -l` in the same folder.<br>`-l` adds owner, size and permissions, but it still leaves out names that start with a dot.
- Run the program again to save it.<br>The file is probably there already. A plain listing that leaves it out does not show that it is missing.

## 5. Read the Ten Characters (new)

Outcome: read permissions and diagnose access. Lesson section: Reading Permission Strings from `ls -l`. Claims to build on: ZTT04-ED3-207, ZTT04-R-297, ZTT04-R-305, ZTT04-R-309.

`ls -l` starts each line with ten characters such as `-rw-r-----`. Once you can read them, you can say who may do what without trying it. The first character is the type: `-` is a regular file and `d` is a directory. The other nine are three sets of three: first the owner, then the group, then everyone else. In each set, `r` means read, `w` means write and `x` means execute, always in that order. A `-` in a place means that permission is not given. So split the string as `-`, `rw-`, `r--`, `---` and read it from left to right.

**Example: One line, split into four**

```text
-rw-r-----  notes.txt
-     a regular file
rw-   the owner can read and write
r--   the group can read
---   everyone else gets nothing
```

Four short pieces answer who can read and who can change `notes.txt`.

**Question 1.** Who can change the contents of this file?

```text
-rw-r--r--  menu.txt
```

- The owner and the members of the group.<br>The group set is `r--`: it has `r` but no `w`, so members can only read.
- **Right:** Only the owner of the file.<br>The first set, `rw-`, is the owner’s and has `w`. The group set `r--` and the last set `r--` have no `w`.
- Everyone who can reach the file.<br>The last set, for everyone else, is `r--`. Without `w` they can read but not write.

**Question 2.** You try `cd recipes` and get `Not a directory`. Which part of this line explains it?

```text
-rw-r-----  recipes
```

- **Right:** The `-` at the start of the line.<br>The first character is the type. `-` means a regular file, and `cd` can enter only a directory, shown as `d`.
- The `rw-` that follows for the owner.<br>This set says the owner can read and write. It says nothing about the type of the entry.
- The `---` at the end for everyone else.<br>This set refuses access to other people. That would lead to `Permission denied`, not `Not a directory`.

## 6. Only One Set Is Yours (new)

Outcome: read permissions and diagnose access. Lesson section: Reading Permission Strings from `ls -l`. Claims to build on: ZTT04-ED3-207, ZTT04-R-271, ZTT04-R-424.

A file line shows three permission sets, but only one of them counts for you, and the sets are never added together. Go through them in order. If you own the file, the owner set applies, and you stop there. If you do not own it but belong to its group, the group set applies. In every other case it is the last set. This can surprise you: an owner with fewer permissions than the group is still held to the owner set. `ls -l` names the owner and the group, and `id -Gn` prints the groups you belong to, so you can always find your set.

**Example: Find Sam’s set**

```text
-rw-r-----  1 amina recipe-team  220 Mar 23 08:30 notes.txt
Sam runs id -Gn:  sam recipe-team
Owner?  no, the owner is amina
Group?  yes, recipe-team -> the middle set r-- applies
```

Sam is not the owner but is in the group, so Sam can read the file and cannot change it.

**Question 1.** Amina owns this file and is also a member of `recipe-team`. Can Amina write to it?

```text
-r--rw----  1 amina recipe-team  220 Mar 23 08:30 plan.txt
```

- Yes, because the group set `rw-` applies as well.<br>The sets are not added together. Amina owns the file, so the group set is never used for Amina.
- **Right:** No, because the owner set `r--` applies.<br>The owner set comes first. It has no `w`, and the more generous group set does not count for the owner.
- Yes, because the owner of a file can write to it.<br>Under the ordinary check the owner is held to the owner set, and here that set has no `w`.

**Question 2.** Your account is `sam`, and `id -Gn` prints `sam kitchen`. Which characters decide what you can do with this file?

```text
-rw-r-----  1 amina recipe-team  220 Mar 23 08:30 notes.txt
```

- The first set, `rw-`.<br>That set belongs to the owner, `amina`. Your account is `sam`.
- The middle set, `r--`.<br>That set is for members of `recipe-team`, and your groups are `sam` and `kitchen`.
- **Right:** The last set, `---`.<br>You are neither the owner nor in `recipe-team`, so the set for everyone else applies, and it gives no access.

## 7. On a Directory, `x` Means You Can Go In (kept, question added)

Outcome: read permissions and diagnose access. Lesson section: Reading Permission Strings from `ls -l`.

Unit `ztt-0-4-r2-directory-r-and-x` keeps its idea, example and first question as they are: The set `--x` applies to you on `shared`: can you list it, open a known file in it, or neither?

**Question 2.** You belong to the group of the directory `recipes`, and `ls -ld recipes` shows `drwxr-----`. Its parent directories let you through. What can you do?

- Open a file inside by its name, but not list the names.<br>That is what `--x` would allow. Your set is `r--`: it has `r` for listing and no `x` for looking up a name.
- **Right:** List the names inside, but not open the files.<br>`r` on a directory lets you list the names. Opening a file inside needs `x` on the directory, which `r--` lacks.
- List the names inside and open the files too.<br>`r` on a directory covers only the list of names. To reach a file inside, you also need `x`.

## 8. Deleting Is a Change to the Folder (new)

Outcome: read permissions and diagnose access. Lesson section: Reading Permission Strings from `ls -l`. Claims to build on: ZTT04-R-284, ZTT04-ED3-227.

You can edit a file but not delete it, or delete a file you cannot edit. It makes sense once you know what each action changes. Editing changes the contents, so it needs `w` on the file. Adding, renaming or deleting changes the list of names in the directory, so it normally needs `w` and `x` on that directory. The `w` of the file itself does not decide it. Before you predict whether someone can remove a file, look at the permissions of the folder that holds it.

**Example: Same file, two actions**

```text
drwxr-xr-x  amina recipe-team  recipes
-rw-rw-r--  amina recipe-team  recipes/menu.txt
Sam, in recipe-team, edits menu.txt    -> works, the file’s group set has w
Sam runs rm recipes/menu.txt           -> refused, the directory’s group set has no w
```

Sam may change what is in the file but not the list of names in `recipes`, so the file cannot be removed.

**Question 1.** Your set on the directory `drafts` is `rwx`. Your set on `drafts/old.txt` is `r--`. What happens when you try to delete `old.txt` with `rm`?

- It cannot be deleted, because the file’s set has no `w`.<br>`w` on the file is about its contents. `rm` may ask you to confirm, but the directory decides.
- **Right:** It can be deleted, because the directory’s set has `w` and `x`.<br>Deleting removes a name from the directory, so the permissions of the directory decide.
- It is emptied but stays, because you may just read it.<br>Emptying would change the contents and need `w` on the file. Deleting removes the name.

**Question 2.** A teammate can edit `shared/menu.txt` but gets `Permission denied` when creating `shared/new.txt`. Which permission is missing?

- `w` on `menu.txt`, in the teammate’s set<br>Editing `menu.txt` already works, and that file has nothing to do with creating another one.
- `r` on `shared`, in the teammate’s set<br>`r` on a directory lets you list its names. It does not let you add one.
- **Right:** `w` on `shared`, in the teammate’s set<br>A new file adds a name to the directory, which normally needs `w` together with `x` on the directory.

## 9. Look at the Entry, Not Inside It (new)

Outcome: read permissions and diagnose access. Lesson section: Reading Permission Strings from `ls -l`. Claims to build on: ZTT04-139, ZTT04-R-260, ZTT04-ED3-314.

You want to know who may read a file, and the file holds a password. You do not have to open it. `ls -l` followed by the path shows the type, the permissions, the owner and the group, and prints nothing from the contents. For a directory there is one more step. `ls -l recipes` lists the entries inside `recipes`, so you would read the permissions of the wrong things. Add `-d`: `ls -ld recipes` shows the line for the directory itself. When a path is refused, that is the line you need.

**Example: With and without `-d`**

```text
$ ls -l recipes
-rw-r-----  1 amina recipe-team  220 Mar 23 08:30 notes.txt
$ ls -ld recipes
drwxr-x---  2 amina recipe-team 4096 Mar 23 10:00 recipes
```

The first command describes what is inside `recipes`; only the second shows who may enter `recipes` itself.

**Question 1.** A teammate cannot enter the directory `reports`. You want to see the permissions of `reports` itself. Which command shows them?

- `ls -l reports`<br>This lists the entries inside `reports`, so you would read the permissions of its files.
- `ls -a reports`<br>This lists the names inside, including names that start with a dot. It shows no permissions.
- **Right:** `ls -ld reports`<br>`-d` shows the directory’s own line instead of what is inside, and `-l` adds its permissions, owner and group.

**Question 2.** You are sharing your screen and want to check who can read `.env`, which holds a password. Which command is safe to run?

- **Right:** `ls -l .env`<br>It prints the permissions, owner and group of the file, and nothing from its contents.
- `head .env`<br>It prints the first ten lines, so the password may appear on the shared screen.
- `cat .env`<br>It prints the whole file on the shared screen, and it still does not show who can read it.

## 10. Find the Step Where the Path Breaks (new)

Outcome: read permissions and diagnose access. Lesson section: Check a path one component at a time. Claims to build on: ZTT04-R-279, ZTT04-R-379, ZTT04-ED3-227.

A long path fails and you want to know why. A path is a chain: the system looks up one name after another, and it stops at the first one that does not work. So check it in the same order. Start with `pwd`, because a relative path begins there. Then look at each directory in turn. The error message tells you what to look for. `No such file or directory`: a name is missing or misspelt. `Not a directory`: a regular file stands where a directory is needed. `Permission denied`: a directory on the way lacks `x` for you, or the file lacks `r`.

**Example: Walk the path**

```text
$ cat recipes/desserts/tiramisu.txt
cat: recipes/desserts/tiramisu.txt: No such file or directory
$ pwd             /home/you/kubedojo-recipes
$ ls              recipes
$ ls recipes      appetizers  dessert  main-courses
```

The chain breaks at the second name: the directory is called `dessert`, not `desserts`.

**Question 1.** `cat team/plans/june.txt` answers `Permission denied`. `team` and `plans` are directories, and all the names are right. What do you check?

- **Right:** `x` on `team` and `plans`, then `r` on `june.txt`<br>Reading needs `x` on every directory on the way and `r` on the file. One missing permission stops the path.
- Whether `june.txt` is spelled right and is in `plans`<br>A wrong or missing name gives `No such file or directory`, and here the names are right.
- `w` on `plans`, then `w` on the file `june.txt`<br>`w` is for changing names or contents. You only want to read the file.

**Question 2.** From `/home/you/shop`, `cat shop/prices.csv` answers `No such file or directory`, although the file `/home/you/shop/prices.csv` exists. Where does the path break?

- At `prices.csv`, because you may not read it<br>A file you may not read gives `Permission denied`. This message says that a name was not found.
- **Right:** At `shop`, because you are already inside it<br>A relative path starts where you are, so the command looks for another `shop` inside `shop`. `cat prices.csv` works.
- At `/`, because a path starts from there<br>Only a path that begins with `/` starts there. This one starts in your current folder.
