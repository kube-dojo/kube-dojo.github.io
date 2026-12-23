"""Official exam facts on the certification hub pages (kube-dojo #4775).

Defect class: a hub states a domain name, weight, pass mark, validity, question
count or prerequisite that differs from the official exam page, so a reader
books and studies on wrong facts.

The expected values were read on 2026-12-23 from the Linux Foundation exam pages,
FAQs and exam instructions. When an exam changes, read its official page and
change the hub and this table together.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import NamedTuple

import pytest

HUBS = Path(__file__).resolve().parents[1] / "src" / "content" / "docs" / "k8s"


class Exam(NamedTuple):
    weights: dict[str, int]
    pass_mark: int
    questions: str
    years: int = 2


OFFICIAL = {
    "cba": Exam(
        {
            "Backstage Development Workflow": 24,
            "Backstage Infrastructure": 22,
            "Backstage Catalog": 22,
            "Customizing Backstage": 32,
        },
        pass_mark=75,
        questions="60",
    ),
    "cca": Exam(
        {
            "Architecture": 20,
            "Network Policy": 18,
            "Service Mesh": 16,
            "Network Observability": 10,
            "Installation and Configuration": 10,
            "Cluster Mesh": 10,
            "eBPF": 10,
            "BGP and External Networking": 6,
        },
        pass_mark=75,
        questions="60",
    ),
    "cks": Exam(
        {
            "Cluster Setup": 15,
            "Cluster Hardening": 15,
            "System Hardening": 10,
            "Minimize Microservice Vulnerabilities": 20,
            "Supply Chain Security": 20,
            "Monitoring, Logging and Runtime Security": 20,
        },
        pass_mark=67,
        questions="15-20",
    ),
    "cnpe": Exam(
        {
            "GitOps and Continuous Delivery": 25,
            "Platform APIs and Self-Service Capabilities": 25,
            "Observability and Operations": 20,
            "Platform Architecture and Infrastructure": 15,
            "Security and Policy Enforcement": 15,
        },
        pass_mark=64,
        questions="15-20",
    ),
    "otca": Exam(
        {
            "Fundamentals of Observability": 18,
            "The OpenTelemetry API and SDK": 46,
            "The OpenTelemetry Collector": 26,
            "Maintaining and Debugging Observability Pipelines": 10,
        },
        pass_mark=75,
        questions="60",
    ),
    "lfcs": Exam(
        {
            "Operations Deployment": 25,
            "Networking": 25,
            "Storage": 20,
            "Essential Commands": 20,
            "Users and Groups": 10,
        },
        pass_mark=67,
        questions="17-20",
    ),
    "ica": Exam(
        {
            "Installation, Upgrade & Configuration": 20,
            "Traffic Management": 35,
            "Securing Workloads": 25,
            "Troubleshooting": 20,
        },
        pass_mark=68,
        questions="15-20",
    ),
}


def _hub(name: str) -> str:
    return (HUBS / name / "index.md").read_text(encoding="utf-8")


def _cells(line: str) -> list[str]:
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


def _rows(text: str, label: str) -> list[str]:
    """Return the second cell of every table row whose first cell is the label."""
    tables = [_cells(line) for line in text.splitlines() if "|" in line]
    return [row[1] for row in tables if row[0].strip("*").lower() == label]


def _weights(text: str) -> dict[str, int]:
    """Read the first table that has a Weight column."""
    lines = text.splitlines()
    for number, line in enumerate(lines):
        if not line.startswith("|") or "Weight" not in _cells(line):
            continue
        weight = _cells(line).index("Weight")
        found: dict[str, int] = {}
        for row in lines[number + 2 :]:
            if not row.startswith("|"):
                break
            cells = _cells(row)
            if re.fullmatch(r"\d+%", cells[weight]):
                assert cells[weight - 1] not in found, f"repeated domain: {row}"
                found[cells[weight - 1]] = int(cells[weight][:-1])
        return found
    return {}


@pytest.mark.parametrize("hub", sorted(OFFICIAL))
def test_hub_states_the_official_domains_and_weights(hub: str) -> None:
    text, expected = _hub(hub), OFFICIAL[hub].weights
    assert sum(expected.values()) == 100
    assert _weights(text) == expected
    headings = re.findall(r"(?m)^## Domain \d+: (.+) \((\d+)%\)$", text)
    if headings:
        assert {name: int(weight) for name, weight in headings} == expected


@pytest.mark.parametrize("hub", sorted(OFFICIAL))
def test_hub_never_states_another_pass_mark_validity_or_question_count(
    hub: str,
) -> None:
    text, exam = _hub(hub), OFFICIAL[hub]
    marks = re.findall(r"(?i)passing score[*: |]*([^\s|]+)", text)
    validity = re.findall(r"(?i)valid for (\d+) years", text)
    validity += [row.split(" years")[0] for row in _rows(text, "validity")]
    kind = r"(?:performance-based |multiple-choice )?(?:tasks|questions)"
    counts = re.findall(rf"(~?\d+(?:-\d+)?) {kind}\b", text)
    counts += [row.split(" ")[0] for row in _rows(text, "questions")]
    assert set(marks) == {f"{exam.pass_mark}%"}
    assert set(validity) == {str(exam.years)}
    assert set(counts) == {exam.questions}


def test_cks_hub_asks_for_a_passed_cka_not_an_active_one() -> None:
    text = _hub("cks")
    overview = text.split("## About CKS")[1].split("| Aspect |")[0].strip()
    assert overview.endswith("You must have passed the CKA before you attempt it.")
    assert overview.count("CKA") == 1
    assert _rows(text, "prerequisite") == ["CKA passed before you attempt the CKS"]
