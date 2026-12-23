"""Official exam facts on the certification hub pages (kube-dojo #4775).

Defect class: a hub states a domain, weight, pass mark or validity that differs
from the official exam page, so a reader books and studies on wrong numbers.

The expected values were read on 2026-12-23 from the Linux Foundation exam pages
and FAQs. When an exam changes, read its official page and change the hub and
this table together.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

HUBS = Path(__file__).resolve().parents[1] / "src" / "content" / "docs" / "k8s"

# hub: (weights by domain name, pass mark in %, validity in years)
OFFICIAL: dict[str, tuple[dict[str, int], int, int]] = {
    "cba": (
        {
            "Backstage Development Workflow": 24,
            "Backstage Infrastructure": 22,
            "Backstage Catalog": 22,
            "Customizing Backstage": 32,
        },
        75,
        2,
    ),
    "cca": (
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
        75,
        2,
    ),
    "cks": (
        {
            "Cluster Setup": 15,
            "Cluster Hardening": 15,
            "System Hardening": 10,
            "Minimize Microservice Vulnerabilities": 20,
            "Supply Chain Security": 20,
            "Monitoring, Logging, Runtime Security": 20,
        },
        67,
        2,
    ),
    "cnpe": (
        {
            "GitOps & Continuous Delivery": 25,
            "Platform APIs & Self-Service": 25,
            "Observability & Operations": 20,
            "Platform Architecture": 15,
            "Security & Policy": 15,
        },
        64,
        2,
    ),
}


def _cells(line: str) -> list[str]:
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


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
                found[cells[weight - 1]] = int(cells[weight][:-1])
        return found
    return {}


@pytest.mark.parametrize("hub", sorted(OFFICIAL))
def test_hub_states_the_official_domains_and_weights(hub: str) -> None:
    text = (HUBS / hub / "index.md").read_text(encoding="utf-8")
    expected = OFFICIAL[hub][0]
    assert sum(expected.values()) == 100
    assert _weights(text) == expected


@pytest.mark.parametrize("hub", sorted(OFFICIAL))
def test_hub_never_states_another_pass_mark_or_validity(hub: str) -> None:
    text = (HUBS / hub / "index.md").read_text(encoding="utf-8")
    _, pass_mark, years = OFFICIAL[hub]
    marks = re.findall(r"(?i)passing score[*: |]*([^\s|]+)", text)
    validity = re.findall(r"(?i)(?:\*\*validity\*\* \| |valid for )(\d+) years", text)
    assert marks and set(marks) == {f"{pass_mark}%"}
    assert validity and set(validity) == {str(years)}
