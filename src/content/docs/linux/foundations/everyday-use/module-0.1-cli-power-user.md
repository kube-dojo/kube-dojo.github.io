---
title: "Module 0.1: The CLI Power User (Search & Streams)"
slug: linux/foundations/everyday-use/module-0.1-cli-power-user
citations_verified: true
revision_pending: false
sidebar:
  order: 2
lab:
  id: "linux-0.1-cli-power-user"
  url: "https://killercoda.com/kubedojo/scenario/linux-0.1-cli-power-user"
  duration: "45 min"
  difficulty: "intermediate"
  environment: "ubuntu"
---

> **Complexity**: `[QUICK]`
>
> **Time to Complete**: 70–100 minutes (long-form read + hands-on exercise)
>
> **Prerequisites**: [Zero to Terminal](/prerequisites/zero-to-terminal/) track — Module 0.3 (First Terminal Commands) and Module 0.4 (Files and Directories) cover the shell basics this lesson builds on
>
> This module assumes you can open a shell, move through directories, and run basic commands, then shows how those small skills become repeatable investigation workflows.

## Learning Outcomes

After this module, you will be able to:

- **Chain** commands with pipes and redirects to build reliable one-line investigations.
- **Search** files and content efficiently using `find`, `grep`, and `xargs` without losing results to shell expansion.
- **Process** text streams with `cut`, `sort`, `uniq`, and `awk` for log analysis.
- **Redirect** stdout, stderr, and combined streams for scripting, debugging, and audit trails.

## Why This Module Matters

**Hypothetical scenario:** It is 2 AM and checkout requests are failing. The application answers health checks, the database is reachable, and the dashboard shows only that errors are climbing. The explanation is somewhere in a directory full of log files. Opening them one at a time would use up the most expensive minutes of the incident.

The engineer on call does not need a new tool at that moment. They need to turn raw text into evidence:

```bash
grep -rhi "error" /var/log/app/ | grep -i "database" | sort | tail -20
```

Read it from left to right. Take every line that mentions an error in any file under `/var/log/app/`, keep the lines that also mention the database, put them in time order, and show the last 20. The `sort` matters. `grep` prints its matches file by file, so without it "the last 20 lines" would mean "the end of whichever file was read last". Sorting works here because each log line is assumed to start with a timestamp such as `2024-03-15 08:02:44`. The path belongs to the scenario; you will work with files of your own.

This module teaches the ideas behind that one line: how the shell expands patterns before a command starts, how output and errors travel separately, how to keep evidence in files, and how small tools combine into an investigation. The goal is not to memorize flags. It is to ask sharper questions of files and logs.

The same skills carry over to Kubernetes. `kubectl get pods --all-namespaces | grep CrashLoopBackOff` is the same kind of pipeline, reading from a cluster instead of a file.

### Set Up a Practice Directory

The examples use small files that you create yourself, so you can run each command and compare the result. Use an ordinary user account, not root.

```bash
mkdir -p ~/cli-practice/globs
cd ~/cli-practice/globs
mkdir -p reports backup
touch a.txt notes.txt notes.txt.bak file.txt file1.txt file12.txt fileA.txt
touch app.log app.log.1 app.log.2 app.log.10 archive.gz data.js photo.jpg
touch config.yaml app-config.json report.pdf report_2024.csv reports/q1.csv
```

> **Checked on 2026-12-22** with Ubuntu 26.04 LTS: Bash 5.3.9, GNU findutils 4.10.0, GNU grep 3.12, GNU Awk 5.3.2. Other systems can order names differently or word an error message differently. macOS ships different versions of these tools, and some GNU options used here do not exist there.

## 1. Wildcards: Pattern Matching for the Impatient

Typing full file names is slow, but the real risk is acting on more files than you intended. Wildcards, also called globs, let the shell match file names with a pattern. The timing is the key idea: the shell replaces the pattern with the matching names **before** the command starts. `ls`, `rm` and `cp` receive the finished list of names, not the pattern you typed.

The asterisk `*` matches zero or more characters:

```bash
# Every name that ends in .txt
ls *.txt
# Matches: a.txt file.txt file1.txt file12.txt fileA.txt notes.txt
# Does NOT match: notes.txt.bak (it does not end in .txt)

# Every name that starts with "report"
ls -d report*
# Matches: report.pdf report_2024.csv reports
# -d shows the directory reports itself; without it, ls lists what is inside

# Every name that contains "config"
ls *config*
# Matches: app-config.json config.yaml

# Copy all text files into an existing directory
cp *.txt backup/

# Remove all JPEG images
rm *.jpg
```

The question mark `?` is stricter. It matches exactly one character:

```bash
ls file?.txt
# Matches: file1.txt fileA.txt
# Does NOT match: file12.txt (two characters where ? expects one)
# Does NOT match: file.txt (no character where ? expects one)

ls app.log.?
# Matches: app.log.1 app.log.2
# Does NOT match: app.log.10

ls *.??
# Matches: app.log.10 archive.gz data.js (exactly two characters after a dot)
```

Square brackets match one character from a set or a range. `!` at the start of the set means "anything except these". Bash also accepts `^` there. Test a negative pattern with `ls` first, because it is easy to read backward.

```bash
ls app.log.[12]
# Matches: app.log.1 app.log.2

ls file[0-9].txt
# Matches: file1.txt

ls file[!0-9].txt
# Matches: fileA.txt
```

Two rules explain most surprises. Wildcards skip names that start with a dot, such as `.bashrc`, unless your pattern starts with a dot too. And when nothing matches, Bash passes the pattern to the command unchanged, which is why the error names the pattern itself ([Bash manual: Filename Expansion](https://www.gnu.org/software/bash/manual/html_node/Filename-Expansion.html)):

```bash
ls *.zip
# ls: cannot access '*.zip': No such file or directory
```

Brace expansion looks similar but does a different job. It **generates** names and never checks whether they exist. That is why `cp config.yaml{,.bak}` works before `config.yaml.bak` exists: the shell simply writes out two arguments.

```bash
# Create several files at once
touch report_{jan,feb,mar}.txt
# Creates: report_jan.txt report_feb.txt report_mar.txt

# Back up a file under a new extension
cp config.yaml{,.bak}
# Expands to: cp config.yaml config.yaml.bak

# Create a directory structure
mkdir -p project/{src,tests,docs}
```

**Pause and predict:** what exactly does `echo file_{1,2,3}.txt` print in this directory, where no such files exist? What does `echo file_?.txt` print? Decide on both before you open the answer.

<details>
<summary>Check your prediction</summary>

The first prints `file_1.txt file_2.txt file_3.txt`. Braces generate text, so the files do not have to exist. The second prints `file_?.txt`. The question mark has to match real names, none exist, and Bash passes the pattern on unchanged. In both cases `echo` only prints the arguments the shell prepared for it.

</details>

This gives you a safe habit: put `ls -d` or `echo` in front of a pattern to see the exact list, and only then use the same pattern with `rm` or `mv`.

## 2. Streams: How Data Flows Through Commands

A command normally starts with three open streams. Standard input (stdin) is where it reads data. Standard output (stdout) is where it writes results. Standard error (stderr) is where it writes error messages and other diagnostics. In a terminal, stdout and stderr both appear on your screen, but Linux keeps them separate so that you can treat results and problems differently.

```mermaid
flowchart LR
    Keyboard["Keyboard<br/>(stdin)<br/>Stream 0"] --> Command["Your Command<br/>(e.g., grep)"]
    Command -- "Stream 1" --> Stdout["Screen<br/>(stdout)"]
    Command -- "Stream 2" --> Stderr["Screen<br/>(stderr)"]
```

The numbers matter because redirection uses them: 0 is stdin, 1 is stdout, 2 is stderr. A plain `>` means `1>`, so it moves results and leaves errors where they were.

**Pause and predict:** a search prints some matches and some "Permission denied" messages. You run it again with `> results.txt` at the end. What is still on your screen, and why is that useful?

<details>
<summary>Check your prediction</summary>

The "Permission denied" messages stay on the screen, because `>` moved only stream 1. The file contains clean results, and you are still told that part of the search was skipped. If the errors had gone into the file too, a tool that reads the file later could mistake them for results.

</details>

## 3. Redirection: Controlling Where Output Goes

Redirection chooses where a stream goes before the command runs. The command does not know whether it writes to a screen, a file or another program. The shell sets that up, so redirection works with every command you already know.

### Overwrite or Append

`>` replaces the file. Use it for a snapshot, where an old version would mislead you:

```bash
cd ~/cli-practice
ls -la /etc > etc_contents.txt
date > timestamp.txt
hostname > server_info.txt
```

The sharp edge is the timing. The shell empties the target file **before** the command starts. A typo can destroy a file even when the command then fails.

`>>` adds to the end of the file. Use it for a history, where each line is a new observation:

```bash
echo "=== Deploy started ===" >> deploy.log
echo "Version: 2.4.1" >> deploy.log
echo "$(date): Deploy finished" >> deploy.log
df -h >> daily_disk_report.txt
```

A file that is only ever appended to grows without limit, so long-running systems also rotate or delete old logs.

### Errors

`2>` moves stderr. This is what keeps a broad search readable. It does not give the command more access; it only moves the complaints somewhere else.

```bash
# Send the error to a file
ls /root 2> errors.log
cat errors.log
# ls: cannot open directory '/root': Permission denied

# Results in one file, problems in another
find /etc -name "*.conf" > results.txt 2> skipped.txt

# Throw the problems away
find /etc -name "*.conf" 2> /dev/null
```

`/dev/null` is a device that accepts everything written to it and discards it ([null(4)](https://man7.org/linux/man-pages/man4/null.4.html)). It is easy to overuse. During an investigation, save the errors to a file first, so you can see what was skipped. Discard them once you know they do not matter.

### Both Streams Together

To practise, create a small script that writes to both streams. The lines between `<< 'EOF'` and `EOF` become the input of `cat`, which writes them to the file. `>&2` sends that one `echo` to stderr.

```bash
cat > check.sh << 'EOF'
#!/bin/bash
echo "step 1 ok"
echo "step 2 failed: disk full" >&2
EOF

# Two files, two purposes
bash check.sh > progress.txt 2> alerts.txt

# One transcript with everything
bash check.sh > all.txt 2>&1
cat all.txt
# step 1 ok
# step 2 failed: disk full
```

Redirections are handled from left to right ([Bash manual: Redirections](https://www.gnu.org/software/bash/manual/html_node/Redirections.html)). In `> all.txt 2>&1`, stream 1 is first pointed at the file. Then `2>&1` points stream 2 at whatever stream 1 points to **at that moment**, which is the file. Bash has the short form `&> all.txt`. Scripts that start with `#!/bin/sh` should use the long form, because `&>` is not part of the standard shell language.

A combined transcript is good for a human who wants to replay what happened. Do not rely on its exact order. Many programs hold back stdout when it goes to a file and write stderr at once, so an error can appear above the step that came before it.

When only success or failure matters, silence both streams and test the result:

```bash
if grep -q "failed" alerts.txt 2> /dev/null; then
    echo "The check reported a failure"
fi
# The check reported a failure
```

### Input

`<` feeds a file to a command's stdin:

```bash
wc -l < deploy.log
sort < results.txt
```

Many commands also accept a file name. The difference shows in the output: `wc -l deploy.log` prints the file name after the count, while `wc -l < deploy.log` prints only the number, because `wc` never learns the name.

## 4. Pipes: The Assembly Line

A pipe `|` connects the stdout of one command to the stdin of the next. Each program can stay simple: one lists, one filters, one counts, one sorts.

```mermaid
flowchart LR
    cmd1["cmd1"] -- "stdout becomes stdin" --> cmd2["cmd2"]
    cmd2 -- "stdout becomes stdin" --> cmd3["cmd3"]
    cmd3 -- "stdout becomes stdin" --> cmd4["cmd4"]
    cmd4 -- "stdout" --> final["Final output"]
```

If the final answer looks wrong, run only the first command, look at its output, and add the next stage when the text has the shape you expect.

```bash
# Scroll through long output (press q to leave)
ls -la /etc | less

# Count the entries in a directory (-A includes hidden names)
ls -A /etc | wc -l

# The five largest files or directories in /var/log that you may read
du -sh /var/log/* 2> /dev/null | sort -rh | head -5

# Every login shell in use on this system
cut -d: -f7 /etc/passwd | sort -u
```

**Stop and think:** in `cmd1 | cmd2 | cmd3`, the middle command writes an error message. Does `cmd3` receive it?

<details>
<summary>Check your prediction</summary>

No. A pipe carries stdout only. The error message from `cmd2` goes straight to your terminal, so you can see an error on the screen while `cmd3` still gets clean input. If you want the next stage to receive the errors too, write `cmd2 2>&1 | cmd3`.

</details>

### Fields: `cut` and `awk`

`cut` extracts fields that are separated by one fixed character. `/etc/passwd` uses colons, so `-d:` sets the separator and `-f1,7` keeps fields 1 and 7:

```bash
# Each account and its login shell, in alphabetical order
cut -d: -f1,7 /etc/passwd | sort
```

`awk` splits on any amount of white space, which suits columns that are lined up with several spaces. `$1` is the first field, `$2` the second, and so on. Create a small web server log to try it:

```bash
cat > access.log << 'EOF'
10.0.0.15 - - [15/Mar/2024:08:01:12 +0000] "GET /api/users HTTP/1.1" 200 512
10.0.0.16 - - [15/Mar/2024:08:01:13 +0000] "GET /api/users HTTP/1.1" 200 512
10.0.0.15 - - [15/Mar/2024:08:01:15 +0000] "GET /api/none HTTP/1.1" 404 162
10.0.0.15 - - [15/Mar/2024:08:02:01 +0000] "GET /api/orders HTTP/1.1" 200 404
10.0.0.16 - - [15/Mar/2024:08:02:44 +0000] "GET /api/orders HTTP/1.1" 500 170
10.0.0.17 - - [15/Mar/2024:08:02:50 +0000] "GET /api/users HTTP/1.1" 200 512
EOF

# Which addresses send the most requests?
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -5
#      3 10.0.0.15
#      2 10.0.0.16
#      1 10.0.0.17
```

Read it as a chain of small changes to the text:

1. `awk '{print $1}'` keeps the first field of each line, the address.
2. `sort` puts equal addresses next to each other.
3. `uniq -c` replaces each run of equal lines with one line and a count.
4. `sort -rn` orders by that number, highest first.
5. `head -5` keeps the top five.

The same chain answers a different question when you change the field:

```bash
# How often does each HTTP status occur? The status is field 9 here.
awk '{print $9}' access.log | sort | uniq -c | sort -rn
#      4 200
#      1 500
#      1 404
```

Look at a few raw lines before you trust a field number. Compare the result above with `grep -c "404" access.log`, which prints 2: one line has status 404, and another has a response size of 404 bytes. `grep` sees characters. Only the field tells you what the number means.

**Pause and predict:** what would the address report show if you removed the first `sort`?

<details>
<summary>Check your prediction</summary>

`uniq` only merges **adjacent** equal lines ([uniq(1)](https://man7.org/linux/man-pages/man1/uniq.1.html)). The address `10.0.0.15` would appear twice, once with count 1 and once with count 2, instead of once with count 3. The numbers look believable, which makes the mistake dangerous. Sort first, then count.

</details>

### Filtering the Process List

`ps aux` prints one line per running process, so you can filter it like a file. There is one trap:

```bash
ps aux | grep bash
# The last line is usually: ... grep bash
```

`grep` is itself a running process, and its command line contains the word `bash`, so it finds itself. A count such as `ps aux | grep bash | wc -l` is then one too high. Put one letter in brackets:

```bash
ps aux | grep "[b]ash"
```

The pattern still means `bash`, but the text of the command line is now `[b]ash`, which the pattern does not match.

A pipe is not always better than a file. Two runs of `ps` give two different answers, because processes come and go. If you want to ask several questions about the same moment, save the output once with `ps aux > processes.txt` and search the file.

## 5. `find`: Locating Files Like a Detective

`find` walks through a directory tree and tests every path it meets. A wildcard is expanded once, by the shell, in the current directory. `find` keeps working as it walks, so it can reach files many levels down and combine tests on name, type, size and time. The basic form is `find [where to look] [what to match]`.

Build a small tree to search. `truncate -s` sets a file's size without writing that much data, so the large files take almost no disk space:

```bash
mkdir -p ~/cli-practice/tree/src ~/cli-practice/tree/logs "$HOME/cli-practice/tree/old reports"
cd ~/cli-practice/tree
echo "db_host: db.example.com" > config.yaml
cp config.yaml src/config.yaml
touch src/B.YAML src/empty.txt
echo "small" > src/small.txt
echo "// TODO: check the input" > src/app.js
echo "// TODO: write tests" > "old reports/notes v2.ts"
truncate -s 150M logs/app.log
truncate -s 60M logs/app.log.1 logs/app.log.2.gz
touch -d "100 days ago" logs/old.log
```

`find` prints matches in the order in which it meets them, so your lines can come in a different order than the comments show.

### Name and Type

```bash
# Files named exactly config.yaml
find . -name "config.yaml"

# Every .yaml file, then the same without regard to case (also finds B.YAML)
find . -name "*.yaml"
find . -iname "*.yaml"

# Only directories, only regular files, only symbolic links
find . -type d
find . -type f
find . -type l
```

Always quote the pattern. Without quotes, the shell expands `*.yaml` in the current directory first, and `find` never sees the asterisk. If exactly one name matches, `find` quietly searches for that one name everywhere. If several match, `find` stops with an error such as this:

```text
find: paths must precede expression: `utils.py'
find: possible unquoted pattern after predicate `-name'?
```

If none match, the command happens to work. That is the worst case, because it teaches you a habit that fails in the next directory.

### Size

```bash
# Files larger than 100 MiB
find . -type f -size +100M
# ./logs/app.log

# Files smaller than 1 KiB (1024 bytes), then empty files only
find . -type f -size -1024c
find . -type f -empty
```

Do not write the "smaller than 1 KiB" search as `-size -1k`. `find` rounds a file's size **up** to whole units before it compares. A file of 1 byte already counts as `1k`, so "less than 1k" leaves only files of 0 bytes. The suffix `c` counts single bytes, so nothing is rounded ([find(1)](https://man7.org/linux/man-pages/man1/find.1.html#EXPRESSION), test `-size`).

### Time

```bash
# Changed within the last 24 hours, then within the last 30 minutes
find . -type f -mtime -1
find . -type f -mmin -30

# Not changed for more than 90 days
find . -type f -mtime +90
# ./logs/old.log
```

Time filters answer an incident question: what changed around the moment the problem began? Rounding matters here as well. `-mtime` counts complete 24-hour periods and ignores the rest, so `+90` means at least 91 full days.

There is also `-atime` and `-amin` for the time a file was last **read**. Treat it as a hint only. By default Linux does not update that time on every read, to save disk writes ([mount(8)](https://man7.org/linux/man-pages/man8/mount.8.html), option `relatime`).

### Acting on the Matches

`-exec` runs a command on what `find` found. `{}` stands for the file name. The two endings behave differently:

```bash
# \; runs the command once for each file
find . -name "*.yaml" -exec wc -l {} \;

# + passes many files to one command
find . -name "*.yaml" -exec wc -l {} +
```

Ten thousand matches with `\;` start ten thousand processes. With `+` they start only a few. Both forms are safe for names that contain spaces. Use `+` for reading many files, and `\;` when the command must handle one file at a time.

`-delete` removes the matches, and there is no undo. Run the search without it first, read the list, and only then add `-delete` **at the end**. `find` works through its expression from left to right, so `find . -delete -name "*.tmp"` deletes everything under the current directory before it looks at a single name.

**Pause and predict:** you want to delete `.log` files under `logs` that have not changed for more than 30 days. Which tests do you need so that no directory and no other file can be removed? Write the command you would run first.

<details>
<summary>Check your prediction</summary>

First, look: `find logs -type f -name "*.log" -mtime +30`. It prints only `logs/old.log`. The start path limits the search, `-type f` excludes directories, and the quoted name excludes other files. When the list is right, run the same command with `-delete` at the end.

</details>

## 6. `grep`: Searching Inside Files

`find` locates files. `grep` searches the text inside them and prints the lines that match. Logs, configuration, process lists and package lists are all lines of text, so `grep` works on all of them. The basic form is `grep [options] "pattern" file`.

```bash
cd ~/cli-practice
cat > app.log << 'EOF'
2024-03-15 08:02:40 INFO user=17 GET /api/orders
2024-03-15 08:02:41 DEBUG pool size 100
2024-03-15 08:02:44 ERROR database timeout after 3000 ms
2024-03-15 08:02:45 WARN retry 1 for user=17
2024-03-15 08:02:46 INFO 2 errors since start
EOF

# Exact case, then any case
grep "error" app.log
grep -i "error" app.log
```

The first command finds only the `2 errors` line. The second also finds `ERROR`. Early in an investigation `-i` protects you from inconsistent spelling. In a precise audit the exact form avoids unrelated words.

```bash
# Whole words only: finds ERROR, but not "errors"
grep -i -w "error" app.log

# Several files, then a whole directory tree
grep "timeout" app.log deploy.log
grep -r "db.example.com" tree/
```

System logs often need more rights. On an Ubuntu server, `/var/log/syslog` can be read by its owner `syslog`, the group `adm`, and root. Any other user gets "Permission denied" and needs `sudo grep -i "error" /var/log/syslog`.

### Context

One matching line often shows the symptom but not the request or user behind it. Context options keep the neighbours:

```bash
# 2 lines Before each match
grep -B 2 "timeout" app.log

# 1 line After, then 1 line on both sides (Context)
grep -A 1 "timeout" app.log
grep -C 1 "timeout" app.log
```

The first command shows `user=17`, two lines above the timeout.

### Counts, Names and Line Numbers

```bash
# How many lines match?
grep -c "INFO" app.log
# 2

# Which files contain a match?
grep -rl "TODO" tree/

# Where is it? -H prints the file name even for a single file
grep -Hn "TODO" tree/src/app.js
# tree/src/app.js:1:// TODO: check the input
```

`grep` prints file names by default only when it searches more than one file. `-H` always prints them, and `-h` never does. Remember this when another command reads the output.

### Excluding Lines and Marking Positions

```bash
# Everything except DEBUG lines
grep -v "DEBUG" app.log

# ^ is the start of a line, $ is the end
grep "^#" /etc/ssh/ssh_config
grep "\.conf$" results.txt
```

The backslash in `\.conf$` makes the dot a real dot. In a `grep` pattern, a plain dot means "any one character".

`grep` also filters the output of other commands:

```bash
# What listens on port 22? (with sudo, ss also shows the program names)
ss -tlnp | grep ":22 "

# Is a package installed? (Debian and Ubuntu)
dpkg -l | grep "openssh"

# Which docker commands did I run?
history | grep "docker"
```

**Stop and think:** you run `grep -v "INFO" app.log | grep -v "DEBUG"` to see only problems. Which useful line does this hide in the sample log?

<details>
<summary>Check your prediction</summary>

It leaves the `ERROR` and `WARN` lines and hides `INFO user=17 GET /api/orders`, the request that led to the timeout. A negative filter is a bet about what does not matter. Use it to find the time of the problem, then go back to the full log around that time.

</details>

## 7. The Power Combo: `find` + `grep` + Pipes

`find` chooses the files, `grep` searches them. For a small set of files, `-exec` is enough:

```bash
cd ~/cli-practice/tree
find . -type f -name "*.yaml" -exec grep -l "db.example.com" {} +
# ./config.yaml
# ./src/config.yaml
```

`xargs` does a similar job in a pipeline. It reads names from stdin and turns them into arguments of a command. Its weakness is that it splits the input at white space, so `notes v2.ts` becomes two wrong names. The safe form separates names with a null byte, a character that no file name can contain:

```bash
find . -type f \( -name "*.js" -o -name "*.ts" \) -print0 \
  | xargs -0 -r grep -Hc "TODO" \
  | grep -v ":0$"
# ./src/app.js:1
# ./old reports/notes v2.ts:1
```

This counts the open task markers in each source file and hides files that have none. Every part is there for a reason:

- `\( ... \)` groups the two names. `-o` means "or" and binds more weakly than "and". Without the group, `-print0` would belong only to `*.ts`, and the `.js` files would vanish from the result.
- `-print0` and `-0` keep each name in one piece.
- `-r` tells `xargs` to run nothing when there are no names.
- `-H` prints the file name even if only one file is found. Without it, a single file gives a bare number such as `0`, and the filter `:0$` cannot remove it.

`-exec ... {} +` or `xargs`? If the command is the last step, `-exec ... {} +` is shorter and needs no null bytes. Use `find -print0 | xargs -0` when you want an `xargs` feature, such as running several processes at once with `-P`.

The difference between a **name** and the file's **contents** is easy to lose in a pipeline. `find` on its own sends names down the pipe, and a plain `grep` after it searches only those names. `-exec` and `xargs` turn the names into arguments, so that `grep` opens the files. Ask this about every pipe: is the text that flows here a list of names, lines from a file, or numbers?

A pipeline can also end in an action. Practise it on a process that you start yourself:

```bash
sleep 300 &
ps aux | grep "[s]leep 300"
ps aux | grep "[s]leep 300" | awk '{print $2}'
```

The second field of `ps aux` is the process ID. Check that the printed ID belongs to the process you mean. Only then add the last stage:

```bash
ps aux | grep "[s]leep 300" | awk '{print $2}' | xargs -r kill
```

### From a Question to a Command

**Hypothetical scenario:** Payments fail for some customers. A junior engineer opens a log of several gigabytes in an editor and scrolls. A colleague asks what they want to know. "Payment errors, the latest ones." That sentence is already a pipeline (the path is an example):

```bash
grep -i "payment" /var/log/app.log | grep -i "error" | tail -20
```

This time there is no `sort`. It is one file, and a log file is already in time order.

An empty result is not proof that nothing is wrong. It says only that this search, in these files, with these permissions, found nothing. Before you conclude more, check the scope: did the pattern match the way the application spells the word, did `find` start in the right directory, and what did stderr say was skipped?

## Habits That Prevent Mistakes

**Look before you change.** Run `find` without `-delete`, the process search without `kill`, and `ls -d` with the pattern before `rm`. A correct action on a wrong list still does damage, and the list is cheap to check.

**Give each stage one job, and say what flows through it.** "File names, then matching lines, then one field, then counts." When two neighbours disagree about what kind of text they exchange, the pipeline is wrong even if it prints something.

**Keep the command with the result.** When output becomes part of a decision, save the output and the exact command that produced it. A colleague can then repeat the search instead of trusting your memory.

**Do not hide errors on the first run.** `2> /dev/null` makes a search look complete when half of it was refused.

**Do not rerun a command from history without reading it.** The current directory or the file names may have changed since it was safe.

## When You'd Use This vs Alternatives

| Situation | Use | Why |
|:---|:---|:---|
| Lines of text, a question you ask once or twice | A pipeline | Fast, and the tools are on almost every Linux server |
| Several steps with conditions, retries or other users | A script | It can be tested, reviewed and given clear error handling |
| JSON, YAML or CSV with quoted values | A parser such as `jq` | A separator inside a value breaks `cut` and `awk` without any warning |
| Events across many machines, trends over time | Log collection, metrics or tracing | One machine's files cannot show the whole path of a request |
| Changing a file or reading one place closely | An editor | Let `grep -n` find the line, then read around it |

## Did You Know?

1. **`grep` is named after an editor command.** In the old line editor `ed`, `g/regular expression/p` meant "globally find this regular expression and print the lines" ([GNU grep manual](https://www.gnu.org/software/grep/manual/grep.html)).
2. **Pipes came to Unix in 1972.** Dennis Ritchie wrote that they were added "at the suggestion (or perhaps insistence)" of Doug McIlroy ([The Evolution of the Unix Time-sharing System](https://www.nokia.com/bell-labs/about/dennis-m-ritchie/hist.html)).

## Common Mistakes

| Mistake | Why It Happens | How to Fix It |
|:---|:---|:---|
| Using `>` when you meant `>>` | You wanted to add to a log but replaced it. | Ask whether the file is a snapshot or a history. Use `>>` for a history. |
| Unquoted wildcard in `find` | The shell expands `*.txt` in the current directory before `find` starts. | Quote the pattern: `find . -name "*.txt"`. |
| Writing `-size -1k` for "under 1 KiB" | `find` rounds sizes up, so only empty files are below one unit. | Count bytes: `-size -1024c`. |
| Piping names into `rm` or `ls` | These commands take arguments and do not read names from stdin. | Use `find ... -exec command {} +` or `find ... -print0 \| xargs -0 command`. |
| Filtering for a word after adding context | The later `grep` also removes the context lines, because they do not contain the word. | Select the lines in one `grep`, and make the context option part of that last `grep`. |
| Counting processes with `ps aux \| grep name \| wc -l` | `grep` finds its own command line. | Use `grep "[n]ame"`. |
| Expecting `grep "text" directory/` to search the files in it | `grep` reports `Is a directory` and searches nothing. | Add `-r` for the whole tree. |
| Giving `find -name` a path | `-name` compares only the last part of the path. | Use `-path "*/src/config.yaml"` when directories matter. |

## Quiz

**Test your understanding. Try to answer before revealing the solution.**

<details>
<summary>1. <strong>Scenario:</strong> A directory contains <code>backup_1.tar</code>, <code>backup_12.tar</code>, and <code>backup_final.tar</code>. You run <code>rm backup_?.tar</code>. Which files are deleted and why?</summary>

Only `backup_1.tar`. The `?` matches exactly one character. `12` has two characters and `final` has five, so the shell never passes those names to `rm`. With `*` instead of `?`, all three would match. `ls backup_?.tar` would have shown the list first.
</details>

<details>
<summary>2. <strong>Scenario:</strong> A script runs every hour and should record the output of <code>uptime</code> in <code>health.log</code>, so that you can review the whole week on Friday. Which redirection operator do you use, and what would the other one leave you with?</summary>

Use `uptime >> health.log`. It adds each observation to the end of the file. With `>`, the shell empties the file on every run, so on Friday you would find one line: the last hour. The file is a history, not a snapshot.
</details>

<details>
<summary>3. <strong>Scenario:</strong> You run <code>find / -name "secret.key"</code> as a regular user. The screen fills with "Permission denied" lines and you cannot see whether the file was found. How do you change the command, and what do you still not know afterwards?</summary>

Add `2> skipped.txt`. Matches travel on stdout and complaints on stderr, so moving stream 2 leaves only real matches on the screen. `2> /dev/null` works too, but then you cannot review what was skipped. In both cases the search has not become more powerful. If nothing is printed, the file may still exist in a directory you were not allowed to read, and `skipped.txt` lists those directories.
</details>

<details>
<summary>4. <strong>Scenario:</strong> A disk is nearly full. You suspect old, rotated logs in <code>/var/log</code>, with names such as <code>app.log.1</code> and <code>app.log.2.gz</code>. A colleague suggests <code>find /var/log -type f -name "*.log" -size +50M</code>. What does it find, and what do you run instead?</summary>

The suggestion finds only active logs, because the pattern must match the whole name and `app.log.1` does not end in `.log`. Use `find /var/log -type f -name "*.log.*" -size +50M`, which requires something after `.log.`. Check how your system names rotated files first. The rotation tool can add a date instead of a number, as in `app.log-20240315` ([logrotate(8)](https://man7.org/linux/man-pages/man8/logrotate.8.html), option `dateext`), and Ubuntu's `syslog.1` has no `.log` in it at all. If you are not sure, drop the name test: `find /var/log -type f -size +50M` shows every large file. Run it with `sudo`, because some log directories are closed to ordinary users.
</details>

<details>
<summary>5. <strong>Scenario:</strong> A customer reported a timeout at 14:32. You find the line with <code>grep "timeout" app.log</code>, but it does not say which user was affected. The application logs the user ID when a request starts. What command do you run next?</summary>

`grep -B 5 "timeout" app.log`. The request started before it timed out, so the user ID is in the lines above the match, and `-B` prints lines before it. Raise the number if the request is not in view. On a busy server, lines of other requests can sit in between, so check that the ID really belongs to the failed request.
</details>

<details>
<summary>6. <strong>Scenario:</strong> You find this command in the history of a server that had a traffic spike: <code>awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10</code>. What question did it answer? How would you change it to find the most requested <em>paths</em>?</summary>

It listed the ten client addresses with the most requests, which helps to tell a few heavy clients from a broad rise in traffic. For paths, print the field that holds the path. In the log format used in this module that is field 7: `awk '{print $7}' access.log | sort | uniq -c | sort -rn | head -10`. The rest of the chain stays the same, because sorting, counting and ranking do not depend on what the text means. Check one raw line first to confirm the field number.
</details>

<details>
<summary>7. <strong>Scenario:</strong> Your directory contains <code>script.py</code>, <code>utils.py</code>, and a subdirectory with more Python files. You run <code>find . -name *.py</code> and get <code>find: paths must precede expression: `utils.py'</code>. What did <code>find</code> actually receive? Why would the same command have printed a result, and a wrong one, with only <code>script.py</code> present?</summary>

The shell expanded the pattern first, so `find` received `find . -name script.py utils.py`. `-name` takes one value, and the second name stands where no path is allowed, hence the error. With only `script.py` present, `find` would receive `-name script.py`, which is valid. It would search the whole tree for that one name and silently ignore all other Python files. The fix is the same: `find . -name "*.py"`.
</details>

<details>
<summary>8. <strong>Scenario:</strong> You start a long migration with <code>./migrate.sh</code>. Progress messages should go to <code>progress.txt</code> and failures to <code>alerts.txt</code>. Later, a colleague wants one file with everything. Give both commands. What do you lose in the second case?</summary>

Separate files: `./migrate.sh > progress.txt 2> alerts.txt`. One file: `./migrate.sh > migration.txt 2>&1`, or `&> migration.txt` in Bash. With one file you can no longer tell which lines were errors unless the text says so, and the order of normal output and errors can differ from the order in which things happened. This works only if the script writes its failures to stderr, so check that first.
</details>

<details>
<summary>9. <strong>Scenario:</strong> <code>find . -name "*.csv" | xargs wc -l</code> has worked for months. Today it prints <code>wc: ./sales: No such file or directory</code> and <code>wc: 2024.csv: No such file or directory</code>. What changed, and how do you repair the command?</summary>

Someone added a file named `sales 2024.csv`. `xargs` splits its input at white space, so one name became two. Repair it with `find . -type f -name "*.csv" -print0 | xargs -0 -r wc -l`, or with `find . -type f -name "*.csv" -exec wc -l {} +`. Renaming the file would only hide the problem until the next space.
</details>

## Hands-On Exercise: The Server Investigation

You investigate a short outage on a small server. You have three current logs, an archive with older files, and one question: what failed first, and what followed? Do the tasks in order. Try each one first, open the hint if you are stuck, and compare with the solution at the end. The check after each task works on **your** result.

Use an ordinary user account. As root, Task 8 behaves differently, because root can read every file.

First, create the files:

```bash
mkdir -p ~/investigation/logs ~/investigation/archive

cat > ~/investigation/logs/web.log << 'EOF'
2024-03-15 08:01:12 INFO Request received: GET /api/users
2024-03-15 08:01:13 INFO Response sent: 200 OK
2024-03-15 08:02:44 ERROR Connection to database timed out
2024-03-15 08:02:45 ERROR Failed to process request: GET /api/orders
2024-03-15 08:03:01 WARN Retry attempt 1 for database connection
2024-03-15 08:03:02 INFO Database connection restored
2024-03-15 08:05:30 INFO Request received: GET /api/products
2024-03-15 08:07:15 ERROR OutOfMemoryError: heap space exhausted
2024-03-15 08:07:16 ERROR Service crashed - restarting
EOF

cat > ~/investigation/logs/db.log << 'EOF'
2024-03-15 08:00:00 INFO Database server started
2024-03-15 08:02:40 WARN Connection pool exhausted (max: 100)
2024-03-15 08:02:42 ERROR Too many connections - rejecting new requests
2024-03-15 08:02:43 ERROR Query timeout: SELECT * FROM orders WHERE status='pending'
2024-03-15 08:03:00 INFO Connection pool recovered
2024-03-15 08:06:00 INFO Routine backup started
2024-03-15 08:07:10 ERROR Disk space critical: /var/lib/mysql at 98%
EOF

cat > ~/investigation/logs/app.log << 'EOF'
2024-03-15 08:00:05 INFO Application started on port 8080
2024-03-15 08:01:10 INFO Health check passed
2024-03-15 08:02:44 ERROR Upstream service unavailable: payment-gateway
2024-03-15 08:02:50 WARN Circuit breaker opened for payment-gateway
2024-03-15 08:04:00 INFO Circuit breaker closed for payment-gateway
2024-03-15 08:07:14 ERROR Memory usage exceeded threshold: 95%
2024-03-15 08:07:15 ERROR Initiating graceful shutdown
2024-03-15 08:07:16 INFO Shutdown complete
EOF

echo "2024-03-14 23:10:02 ERROR Request timed out: GET /api/orders" > ~/investigation/archive/"web old.log"
echo "2024-03-14 23:10:01 ERROR Query timeout" > ~/investigation/archive/locked.log
chmod 000 ~/investigation/archive/locked.log

echo "This is a config file" > ~/investigation/config.txt
echo "Important notes here" > ~/investigation/notes.txt
```

**Task 1:** List only the three `.log` files in `~/investigation/logs/`, with one command and one wildcard.

<details>
<summary>Hint</summary>

The shell can match every name that ends in `.log`. See section 1.
</details>

<details>
<summary>Solution</summary>

```bash
ls ~/investigation/logs/*.log
```

The shell replaces the pattern with three names: `app.log`, `db.log` and `web.log`, each with its full path.
</details>

**Check:** this counts what is in the directory. Your list should show the same number of names. In a wide terminal, `ls` can put several names on one line.

```bash
ls ~/investigation/logs | wc -l
```

**Task 2:** Collect every line that contains `ERROR` from those three files in `~/investigation/all_errors.txt`.

<details>
<summary>Hint</summary>

`grep` accepts several files, so the wildcard from Task 1 works again. The result belongs in a new file, not at the end of an old one.
</details>

<details>
<summary>Solution</summary>

```bash
grep "ERROR" ~/investigation/logs/*.log > ~/investigation/all_errors.txt
```

Each line starts with the name of the log it came from, because `grep` searched more than one file.
</details>

**Check:** the first number should be 10. The second counts lines without `ERROR` and should be 0.

```bash
wc -l < ~/investigation/all_errors.txt
grep -v "ERROR" ~/investigation/all_errors.txt | wc -l
```

**Task 3:** Show how many `ERROR` lines each of the three files has, without showing the lines.

<details>
<summary>Hint</summary>

You do not need `wc`. One `grep` option replaces the lines with a count for each file.
</details>

<details>
<summary>Solution</summary>

```bash
grep -c "ERROR" ~/investigation/logs/*.log
```

Expected output, with your own home directory:

```text
/home/user/investigation/logs/app.log:3
/home/user/investigation/logs/db.log:3
/home/user/investigation/logs/web.log:4
```
</details>

**Check:** your three numbers should add up to the 10 lines from Task 2.

**Task 4:** Find the `ERROR` lines that mention "database" or "memory" in any spelling, with one line of context before each match. Save the result in `~/investigation/context.txt`.

<details>
<summary>Hint</summary>

`grep -E` lets you write `a|b` for "a or b", and `.*` means "any text". Describe the whole line in one pattern, because a second `grep` after the pipe would filter the context lines too.
</details>

<details>
<summary>Solution</summary>

```bash
grep -i -B 1 -E "ERROR.*(database|memory)" ~/investigation/logs/*.log > ~/investigation/context.txt
cat ~/investigation/context.txt
```

Expected output, shortened to the file names:

```text
app.log-2024-03-15 08:04:00 INFO Circuit breaker closed for payment-gateway
app.log:2024-03-15 08:07:14 ERROR Memory usage exceeded threshold: 95%
--
web.log-2024-03-15 08:01:13 INFO Response sent: 200 OK
web.log:2024-03-15 08:02:44 ERROR Connection to database timed out
--
web.log-2024-03-15 08:05:30 INFO Request received: GET /api/products
web.log:2024-03-15 08:07:15 ERROR OutOfMemoryError: heap space exhausted
```

A colon after the file name marks a match, and a dash marks a context line. `grep -B 1 "ERROR" ... | grep -i -E "database|memory"` does not solve this task: the second `grep` removes every context line that does not contain one of the words.
</details>

**Check:** three matches with one context line each. Both numbers should be 3. If the second is 0, your context lines were filtered out.

```bash
grep -c "ERROR" ~/investigation/context.txt
grep -c "INFO" ~/investigation/context.txt
```

**Task 5:** Use `find` to list every `.txt` file under `~/investigation`, at any depth. Do not list directories.

<details>
<summary>Hint</summary>

You need a start path and two tests, one for the type and one for the name. Remember the quotes.
</details>

<details>
<summary>Solution</summary>

```bash
find ~/investigation -type f -name "*.txt"
```

It lists `config.txt`, `notes.txt`, and the two files you made, `all_errors.txt` and `context.txt`. The order can differ.
</details>

**Check:** all the `.txt` files are directly in `~/investigation`, so this simpler command should show the same number of names as yours.

```bash
ls ~/investigation/*.txt | wc -l
```

**Task 6:** Did the errors come at a steady rate or in bursts? Count the `ERROR` lines per minute across the three files, and answer in one sentence.

<details>
<summary>Hint</summary>

You need one value per line, such as `08:02`, before you can count. The time is the second field when you split at spaces. Splitting that time at `:` gives hours and minutes. Use `grep -h`, so that no file name stands in front of the date.
</details>

<details>
<summary>Solution</summary>

```bash
grep -h "ERROR" ~/investigation/logs/*.log | cut -d' ' -f2 | cut -d: -f1,2 | sort | uniq -c
```

Expected output:

```text
      5 08:02
      5 08:07
```

There were two separate bursts of five errors, with five minutes between them. The first starts with connection problems, the second with a full disk and memory errors. The counts tell you where to look; they do not prove that one burst caused the other.
</details>

**Check:** your counts should again add up to 10. If every count is 1, you are still counting whole lines or full times.

**Task 7:** Write one pipeline that takes the `ERROR` lines from all three files, puts them in time order, keeps the last five, and saves them in `~/investigation/recent_critical.txt`.

<details>
<summary>Hint</summary>

Three stages: select, order, cut off. `sort` compares lines from their first character, so each line must begin with the date.
</details>

<details>
<summary>Solution</summary>

```bash
grep -h "ERROR" ~/investigation/logs/*.log | sort | tail -5 > ~/investigation/recent_critical.txt
cat ~/investigation/recent_critical.txt
```

Expected output:

```text
2024-03-15 08:07:10 ERROR Disk space critical: /var/lib/mysql at 98%
2024-03-15 08:07:14 ERROR Memory usage exceeded threshold: 95%
2024-03-15 08:07:15 ERROR Initiating graceful shutdown
2024-03-15 08:07:15 ERROR OutOfMemoryError: heap space exhausted
2024-03-15 08:07:16 ERROR Service crashed - restarting
```

Without `-h`, each line would start with a file name, and `sort` would order by file instead of by time.
</details>

**Check:** the file should have 5 lines, each starting with the date. `cut` shows the times, which should never go backward.

```bash
wc -l < ~/investigation/recent_critical.txt
cut -d' ' -f1,2 ~/investigation/recent_critical.txt
```

**Task 8:** Was this the first time? Search **every** `.log` file under `~/investigation`, including the archive, for "timeout" or "timed out". Save the matching lines in `timeouts.txt` and all error messages in `skipped.txt`, both in `~/investigation`. Then decide whether the search was complete.

<details>
<summary>Hint</summary>

One file name contains a space, so use the null-separated form of `find` and `xargs`. The two redirections belong to the last command of the pipeline.
</details>

<details>
<summary>Solution</summary>

```bash
find ~/investigation -type f -name "*.log" -print0 | xargs -0 -r grep -H -i -E "timeout|timed out" > ~/investigation/timeouts.txt 2> ~/investigation/skipped.txt || echo "Something went wrong: read skipped.txt"
```

`||` runs the command after it only when the pipeline before it reports a failure, and a pipeline reports the result of its last command. Here `grep` could not read one file, `xargs` passed that on, and the message appears.

`timeouts.txt` has three lines: one from `web.log`, one from `db.log`, and one from `archive/web old.log`. The archive shows that a timeout also happened the evening before. `skipped.txt` has one line, which ends in `archive/locked.log: Permission denied`.

So the search was **not** complete. The correct report is: "Two timeouts today, at least one yesterday, and one archived file I could not read." You own that file, so `chmod u+r ~/investigation/archive/locked.log` lets you finish the search.
</details>

**Check:** read both files. You should have three matches, one of them from the archive. If `skipped.txt` mentions a file named `old.log`, the space has split a name in two.

```bash
cat ~/investigation/timeouts.txt
cat ~/investigation/skipped.txt
```

### Diagnose From the Evidence

These cards practise chaining, processing and redirecting. For each one, write down what the transcript proves, what is wrong with the command, and what you would run instead. Then open the answer. The transcripts come from real runs with the files of this module.

**Card 1.** A teammate wants one transcript with progress and errors. `check.sh` is the script from section 3.

```text
$ bash check.sh 2>&1 > all.txt
step 2 failed: disk full
$ cat all.txt
step 1 ok
```

<details>
<summary>What happened, and what do you run instead?</summary>

The error reached the screen, not the file. Redirections are handled from left to right. When `2>&1` was processed, stream 1 still pointed at the screen, so stream 2 was pointed at the screen too. Only then did `> all.txt` move stream 1. Write the file first: `bash check.sh > all.txt 2>&1`.
</details>

**Card 2.** A teammate wants to sort a list in place.

```text
$ cat names.txt
charlie
alice
bob
$ sort names.txt > names.txt
$ wc -l names.txt
0 names.txt
```

<details>
<summary>What happened, and what do you run instead?</summary>

The list is gone, and `sort` reported no error. The shell emptied `names.txt` before `sort` started, so `sort` read an empty file and correctly sorted nothing. Write to another name and then rename it: `sort names.txt > names.sorted && mv names.sorted names.txt`. `sort` also has an option for this, `sort -o names.txt names.txt`, because it reads all input before it opens the output. The lost content has to come from a backup.
</details>

**Card 3.** A teammate wants to know which log level is most common in `~/investigation/logs`.

```text
$ cat ~/investigation/logs/*.log | sort | uniq -c | sort -rn | head -3
      1 2024-03-15 08:07:16 INFO Shutdown complete
      1 2024-03-15 08:07:16 ERROR Service crashed - restarting
      1 2024-03-15 08:07:15 ERROR OutOfMemoryError: heap space exhausted
```

<details>
<summary>What happened, and what do you run instead?</summary>

Every count is 1, although the input is sorted. `uniq` compares whole lines, and the timestamp makes every line different. Reduce each line to the thing you want to count before you sort: `cat ~/investigation/logs/*.log | awk '{print $3}' | sort | uniq -c | sort -rn`. The result is 11 `INFO`, 10 `ERROR` and 3 `WARN`.
</details>

**Card 4.** A teammate concludes from this that no log contains an error.

```text
$ find ~/investigation/logs -name "*.log" | grep "ERROR"
$ find ~/investigation/logs -name "*.log" | wc -l
3
```

<details>
<summary>What happened, and what do you run instead?</summary>

The conclusion is wrong. `grep` received three file **names** on stdin and searched that text. No name contains `ERROR`. The files were never opened. To search their contents, the names must become arguments: `find ~/investigation/logs -name "*.log" -exec grep -H "ERROR" {} +`.
</details>

### Success Criteria

- [ ] `~/investigation/all_errors.txt` contains 10 lines, all with `ERROR`.
- [ ] You can explain why Task 4 needs one `grep` and not two.
- [ ] You can name the two minutes in which the errors cluster, and show the pipeline that proves it.
- [ ] `~/investigation/recent_critical.txt` contains exactly 5 lines in time order.
- [ ] `~/investigation/timeouts.txt` contains 3 lines, and you can say which file was not searched and how you know.
- [ ] For each card, you named the cause from the transcript and wrote a corrected command.

**Use it on a real system:** pick one log on your own machine that you may read, for example `/var/log/dpkg.log` on Ubuntu. Ask one question about it, such as "on which day were most packages changed?", and answer it with a pipeline. Then explain what each stage passes to the next.

### Cleanup

```bash
cd ~
rm -rf ~/investigation ~/cli-practice
```

## Next Module

Next up: [Module 0.2: Environment & Permissions (Who You Are & Where You Are)](../module-0.2-environment-permissions/) teaches how Linux knows who you are, how shell configuration shapes your working environment, and how permissions protect shared systems.

## Sources

- [GNU Bash Manual: Filename Expansion](https://www.gnu.org/software/bash/manual/html_node/Filename-Expansion.html)
- [GNU Bash Manual: Redirections](https://www.gnu.org/software/bash/manual/html_node/Redirections.html)
- [GNU Bash Manual: Pipelines](https://www.gnu.org/software/bash/manual/html_node/Pipelines.html)
- [GNU grep Manual](https://www.gnu.org/software/grep/manual/grep.html)
- [GNU awk User's Guide](https://www.gnu.org/software/gawk/manual/gawk.html)
- [Linux man-pages: find(1)](https://man7.org/linux/man-pages/man1/find.1.html)
- [Linux man-pages: grep(1)](https://man7.org/linux/man-pages/man1/grep.1.html)
- [Linux man-pages: xargs(1)](https://man7.org/linux/man-pages/man1/xargs.1.html)
- [Linux man-pages: sort(1)](https://man7.org/linux/man-pages/man1/sort.1.html)
- [Linux man-pages: uniq(1)](https://man7.org/linux/man-pages/man1/uniq.1.html)
- [Linux man-pages: null(4)](https://man7.org/linux/man-pages/man4/null.4.html)
- [Linux man-pages: mount(8)](https://man7.org/linux/man-pages/man8/mount.8.html)
- [Linux man-pages: logrotate(8)](https://man7.org/linux/man-pages/man8/logrotate.8.html)
- [Dennis M. Ritchie: The Evolution of the Unix Time-sharing System](https://www.nokia.com/bell-labs/about/dennis-m-ritchie/hist.html)
