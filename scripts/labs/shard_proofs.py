#!/usr/bin/env python3
"""Print the lab proofs that one job runs (.github/workflows/lab-pilot.yml).

Every job calls this with the same list and its own number. The longest proof
goes first, always to the job with the least work so far, so the jobs end at
about the same time and every proof runs in exactly one job.
"""

from __future__ import annotations

import argparse
from pathlib import PurePath

# Seconds on the hosted runner: medians of five runs on main, 22-23 December
# 2026 (first: run 51490227261). They only balance the jobs: a proof that is
# missing here, or whose time has changed, still runs. Update them when one job
# regularly ends minutes after the others; short proofs need no entry.
SECONDS = {
    "ckne-3.3-mock-exam-checks": 628,
    "ckne-3.2-network-obs-audit": 582,
    "cka-1.7-kubeadm": 526,
    "ckne-1.2-kpr-coredns-endpoints-gw": 394,
    "ckne-2.3-cross-cluster-discovery": 377,
    "ckne-2.1-llm-traffic-routing": 324,
    "ckne-3.1-gateway-tls-authz": 312,
    "ckne-1.1-cni-ipam-multus": 196,
    "ckne-2.2-bgp-egress-gateway": 185,
    "onprem-8.2-hybrid-connectivity": 152,
    "cka-1.1-control-plane": 146,
    "kb-1.6-configmaps-secrets": 121,
    "ckne-0.1-exam-strategy-drill": 115,
    "linux-1.4-users-permissions": 109,
    "linux-3.1-tcp-ip-essentials": 108,
    "positive": 1,
}
OTHER = 40
PILOT = 95


def share(proofs: list[str], shards: int, pilot: bool = False) -> list[list[str]]:
    """Split PROOFS into SHARDS lists; with PILOT, the first job also runs the CKA 5.1 pilot."""
    jobs: list[list[str]] = [[] for _ in range(shards)]
    load = [0] * shards
    load[0] = PILOT if pilot else 0
    ordered = sorted(set(proofs), key=lambda name: (-SECONDS.get(PurePath(name).stem, OTHER), name))
    for done, proof in enumerate(ordered):
        # The last proofs go to the jobs that have none yet: a job without a proof fails.
        empty = [i for i in range(shards) if not jobs[i]]
        open_jobs = empty if len(ordered) - done <= len(empty) else range(shards)
        job = min(open_jobs, key=lambda i: (load[i], i))
        jobs[job].append(proof)
        load[job] += SECONDS.get(PurePath(proof).stem, OTHER)
    return jobs


def main() -> int:
    parser = argparse.ArgumentParser(description="Print the proofs of one lab job, one per line.")
    parser.add_argument("--shard", type=int, required=True, help="number of this job, from 1")
    parser.add_argument("--shards", type=int, required=True, help="number of jobs")
    parser.add_argument("--pilot", action="store_true", help="job 1 also runs the CKA 5.1 pilot")
    parser.add_argument("proofs", nargs="+", help="every proof file of the run, the same list in every job")
    args = parser.parse_args()
    if not 1 <= args.shard <= args.shards:
        parser.error(f"invalid shard {args.shard} of {args.shards}")
    own = share(args.proofs, args.shards, args.pilot)[args.shard - 1]
    if not own:
        parser.error(f"shard {args.shard} of {args.shards} has no proofs")
    print("\n".join(own))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
