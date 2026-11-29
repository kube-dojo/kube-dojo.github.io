---
title: "Дисципліна Chaos Engineering"
sidebar:
  order: 1
  label: "Chaos Engineering"
en_commit: 47bf257c3ec7632099185c630faf64d73e48caea
---
**Проактивне впровадження відмов для побудови стійких систем.**

Chaos Engineering — це не про "створення хаосу", а про "виявлення хаосу", який вже існує у ваших складних системах. Замість того, щоб чекати збою в 3 годині ночі, ви проводите контрольовані експерименти, щоб зрозуміти, як ваша інфраструктура та додатки реагують на стрес.

---

## Модулі

| # | Модуль | Час | Що ви вивчите |
|---|--------|------|-------------------|
| 1.1 | [Принципи хаос-інженерії](module-1.1-chaos-principles/) | 2 год | Сталий стан, гіпотези, радіус ураження, планування експерименту |
| 1.2 | [Хаос у Kubernetes](/uk/platform/disciplines/reliability-security/chaos-engineering/module-1.2-chaos-mesh/) | 2.5 год | Видалення подів, відмови вузлів, API стрес, затримки мережі |
| 1.3 | [Інструменти: Chaos Mesh та Litmus](/uk/k8s/cks/part0-environment/module-0.3-security-tools/) | 3 год | Встановлення, Custom Resources для хаосу, автоматизація експериментів |
| 1.4 | Обсервабельність під час хаосу | 2.5 год | Dashboarding під час атаки, виявлення дрейфу SLO, Game Days |
| 1.5 | [Корпоративний хаос та Game Days](/uk/platform/disciplines/reliability-security/chaos-engineering/module-1.5-automating-chaos/) | 2 год | Організація командних навчань, психологічна безпека, RCA |

**Загальний час**: ~12 годин

---

## Передумови

- [Надійність інженерних систем](../../../foundations/reliability-engineering/) — теорія відмов
- [Дисципліна SRE](../../core-platform/sre/) — розуміння SLO та бюджетів помилок
- Базові знання Kubernetes (Pods, Nodes, Services)

## Що далі

Після Chaos Engineering переходьте до **[DevSecOps](../devsecops/)** — щоб забезпечити безпеку та відповідність ваших систем навіть під час збоїв.
