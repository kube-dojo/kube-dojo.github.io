# Files and Directories example observations

The shared lab harness executed the 41 statements below in order across all
11 blocks, from an empty home as an ordinary Linux user. Each returned zero,
as did all 26 follow-up checks. See the [lab proof](../../../scripts/labs/proofs/ztt-0.4-files-and-directories.json)
for the assertions. The tested page SHA-256 is
`42158a3f16439ae2d30df8a326197ee7c73e189c088eedceb4236640640a0a18`.
This record witnesses the concrete course fixtures and outputs. The upstream
manual candidates support the general utility and filesystem behavior.

## Recipe lab commands

Block 1

```bash
cd ~
mkdir kubedojo-recipes
cd kubedojo-recipes
pwd
ls -a
```

Block 2

```bash
mkdir -p recipes/appetizers
mkdir -p recipes/main-courses
mkdir -p recipes/desserts
ls recipes
```

Block 3

```bash
pwd
touch .draft-menu
ls
ls -a
ls -l .draft-menu
```

Block 4

```bash
touch recipes/appetizers/bruschetta.txt
touch recipes/main-courses/pasta-carbonara.txt
touch recipes/desserts/tiramisu.txt
```

Block 5

```bash
echo 'Ingredients: bread, tomatoes, basil, olive oil' > recipes/appetizers/bruschetta.txt
echo 'Ingredients: pasta, eggs, pancetta, parmesan' > recipes/main-courses/pasta-carbonara.txt
echo 'Ingredients: coffee, mascarpone, ladyfingers, cocoa' > recipes/desserts/tiramisu.txt
```

Block 6

```bash
ls -a
cat recipes/appetizers/bruschetta.txt recipes/main-courses/pasta-carbonara.txt recipes/desserts/tiramisu.txt > recipe-summary.txt
cat recipe-summary.txt
head -n 1 recipe-summary.txt
tail -n 1 recipe-summary.txt
```

Block 7

```bash
ls -l recipes/appetizers/bruschetta.txt
ls -ld recipes
id -u -n
id -Gn
```

Block 8

```bash
cd recipes/desserts
pwd
cd ..
pwd
cd -
pwd
```

Block 9

```bash
pwd
ls
```

Block 10

```bash
ls -ld tiramisu.txt
```

Block 11

```bash
tail -n 1 ../../recipe-summary.txt
cd ~
pwd
```

The directory listing showed the three category names. The plain listing
omitted the draft and the all-names listing included it. The summary contained
the three ingredient lines in the written order. Its first and last lines
matched the appetizer and dessert. The file and directory listings showed
their respective mode prefixes. The printed user name matched the file owner
and the group list included the primary group. The path checks found
`recipes/desserts`, read the appetizer with
`cat ../appetizers/bruschetta.txt` without changing that directory, and
returned to the isolated home after reading the last summary line.

## Additional examples

The following checks ran with Bash 5.3.9 and C locale in a separate empty
fixture directory configured as the subprocess home. OBSERVED_FIXTURE
designates that directory. The absolute examples passed lexical
normalization checks; they designate illustrative paths. The original host's
home directories and credentials were outside the fixture.

```bash
#!/usr/bin/env bash
set -euo pipefail
umask 022
mkdir -p Documents Downloads config recipes/desserts
touch notes.txt .env .bashrc shopping-list.txt .draft-menu
printf '%s\n' '#!/bin/sh' 'printf "sample\n"' > script.sh
chmod +x script.sh
test "$(./script.sh)" = sample  # the named file in the current directory
test "$(PATH="$PWD:$PATH" script.sh)" = sample  # lookup by bare command name
cd Documents
test "$(pwd)" = "$OBSERVED_FIXTURE/Documents"
test -d ../Downloads
cd ..
test -d ~/Documents
test -f ~/notes.txt
test ! -e "~/notes.txt"
ls -ld .env
ls -l ~/.bashrc
test "$(ls config)" = ""
test "$(ls -a | grep -Fx .draft-menu)" = .draft-menu
test -z "$(ls | grep -F .draft-menu)"
test -f .draft-menu
mkdir -p a/config b/config listing/recipes
touch listing/shopping-list.txt listing/.draft-menu
test "$(ls listing | paste -sd ' ')" = "recipes shopping-list.txt"
test "$(ls -a listing | paste -sd ' ')" = ". .. .draft-menu recipes shopping-list.txt"
touch a/config/first b/config/second
( cd a && test "$(ls config)" = first )
( cd b && test "$(ls config)" = second )
printf '%s\n' sample > env.txt
chmod 640 env.txt
mv env.txt .env
test "$(stat -c %A .env)" = -rw-r-----
test "$(cat .env)" = sample

printf '%s\n' omelet > recipes/desserts/tiramisu.txt
ls -l recipes
ls -ld recipes
echo 'Ingredients: coffee' > recipes/desserts/tiramisu.txt
test "$(cat recipes/desserts/tiramisu.txt)" = 'Ingredients: coffee'
if ( cd recipes/desserts/tiramisu.txt ) 2> error.txt; then exit 1; fi
grep -F 'Not a directory' error.txt
cd recipes/desserts
if cat recipes/appetizers/bruschetta.txt 2> error.txt; then exit 1; fi
grep -F 'No such file or directory' error.txt
cd ../..

printf '%s\n' 'This is my first note.' 'I wrote it in the terminal!' > notes.txt
cat notes.txt
seq 30 > long-file.txt
cp long-file.txt log-file.txt
test "$(head long-file.txt | wc -l)" = 10
test "$(head -n 5 long-file.txt | wc -l)" = 5
test "$(tail log-file.txt | wc -l)" = 10
test "$(tail -n 20 log-file.txt | wc -l)" = 20
test "$(head -n 20 log-file.txt | wc -l)" = 20
test "$(head -n 2 long-file.txt | wc -l)" = 2
test "$(tail -n 2 log-file.txt | wc -l)" = 2
test "$(head -n 1 long-file.txt)" = 1
test "$(tail -n 1 log-file.txt)" = 30

mkdir -p a b src Desktop private
touch a/sauce.txt b/sauce.txt README.md
test "$(realpath -ms a/sauce.txt)" != "$(realpath -ms b/sauce.txt)"
( cd src && cat ../README.md )
# Pure pathname examples. -ms resolves components lexically without checking their existence.
test "$(realpath -ms /home/yourname/Documents/report.txt)" = /home/yourname/Documents/report.txt
test "$(realpath -ms /tmp/Documents/report.txt)" = /tmp/Documents/report.txt
test "$(realpath -ms /home/user/projects/app/src/../README.md)" = /home/user/projects/app/README.md
test "$(realpath -ms /home/you/Documents)" = /home/you/Documents
test "$(realpath -ms /home/...)" = /home/...

chmod 644 notes.txt
test "$(stat -c %A notes.txt)" = -rw-r--r--
chmod 600 notes.txt
test "$(stat -c %A notes.txt)" = -rw-------
chmod 755 Desktop script.sh
test "$(stat -c %A Desktop)" = drwxr-xr-x
test "$(stat -c %A script.sh)" = -rwxr-xr-x
chmod 700 private
test "$(stat -c %A private)" = drwx------
touch recipes/bread.txt
chmod 000 recipes/bread.txt
if cat recipes/bread.txt 2> error.txt; then exit 1; fi
grep -F 'Permission denied' error.txt
chmod 600 recipes/bread.txt
printf '%s\n' 'All isolated example assertions passed.'
```

All assertions passed. The deliberately failing commands printed
`Not a directory`, `No such file or directory`, and `Permission denied`
respectively. The permissions questions about Amina and Sam are hypothetical
applications of the ordinary mode-bit rules.
