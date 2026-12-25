---
description: Rules for Ukrainian translation of KubeDojo modules
paths:
  - "src/content/docs/uk/**/*.md"
---

# Ukrainian Translation Rules

## File Convention
- Directory-based: translations live in `src/content/docs/uk/` mirroring the English structure
- English: `src/content/docs/k8s/cka/part1/module-1.1-foo.md`
- Ukrainian: `src/content/docs/uk/k8s/cka/part1/module-1.1-foo.md`
- Starlight i18n with `defaultLocale: 'root'`, Ukrainian at `/uk/` URLs

## Frontmatter
- Must include `title:` in Ukrainian
- Copy `slug:` and `sidebar.order` from English version
- Starlight falls back to English for untranslated pages automatically

## What to Translate
- All prose, explanations, section headers, table headers
- Quiz questions and answers

## What to Keep in English
- All code blocks byte for byte: YAML, commands, output and diagrams
- Tool names: kubectl, Helm, ArgoCD, Terraform, etc.
- Comments inside code blocks

## Words
- `docs/content-upgrade/uk-words.md` is the word list and wins over older pages
- Kubernetes object names stay in English (Pod, Deployment, Service); where the idea is meant and not
  the object, the Ukrainian word may stand (сервіс, простір імен)

## Quality Checks
- No Russicisms (ы, ё, ъ, э)
- Links: use same relative paths as English (Starlight resolves locale automatically); an absolute link
  to a page of this site starts with `/uk/`
- `scripts/quality/check_uk_page.py <page>` compares the page with its English page and must print OK
