"""Consistency checks for the Kubernetes 1.38 lesson impact map (#4776).

The map in ``docs/content-upgrade/k8s-1.38-impact-map.md`` drives the 1.38 page-upgrade cards.
Each check below targets one defect class:

* stale page reference: a row names a lesson page that does not exist (for example after a split
  or rename), so its card points at nothing;
* unsourced row: an affected-page row has no anchor that resolves to an entry of the pinned 1.38
  changelog, a heading of the 1.38 release blog or the Kubernetes releases page, or it cites a PR
  that is not the one on the cited changelog line, so the impact claim cannot be traced upstream;
* missed page: an English lesson still names a surface that 1.38 removed (feature gate, kubectl
  environment variable, API version or `kubectl explain` output), yet no row maps it, so no card
  upgrades it;
* wrong translation flag: the row's ``uk`` column disagrees with whether the Ukrainian counterpart
  exists, so the card under- or over-scopes the translation work.

The source checks run offline against an index taken from the pinned upstream files: the changelog
at kubernetes/kubernetes 5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086 (SHA-256 b91705b2...1aa0, lines
200-917, "Changelog since v1.37.0") and the release blog of 2026-12-16.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
MAP_PATH = ROOT / "docs" / "content-upgrade" / "k8s-1.38-impact-map.md"
DOCS = ROOT / "src" / "content" / "docs"

CHANGELOG_PIN = (
    "https://github.com/kubernetes/kubernetes/blob/5a0d3e2fd9a437f38c0243f8f8c0dc8c726d3086/"
    "CHANGELOG/CHANGELOG-1.38.md#L"
)
RELEASES_URL = "https://kubernetes.io/releases/"

# Every top-level bullet in lines 200-917 of the pinned changelog, as "line:PR" ("-" when the
# bullet names no kubernetes/kubernetes PR, as in the Dependencies lists).
_CHANGELOG_INDEX = """
206:142955 207:143796 208:143221 209:142118 210:144030 213:141345 219:140256 220:142768
229:141741 230:141789 231:143180 232:143439 233:143657 234:143357 240:141663 241:142873
242:143116 243:143201 244:143339 245:144662 246:141976 247:142410 248:142272 249:144304
253:144484 254:140447 258:140084 259:137568 260:143709 264:143235 265:142108 266:142467
267:139824 268:140665 269:139859 270:140674 271:138724 272:142760 273:142287 274:143715
275:139409 280:143280 281:142913 282:141959 283:137633 284:141021 285:143024 286:137023
287:139277 288:142196 289:143644 290:142216 291:142975 292:142693 293:143779 294:142854
295:143673 296:141305 297:142511 298:142509 299:142885 300:142046 301:143538 302:143734
303:143160 304:142846 305:143537 306:113883 307:142515 308:143011 309:142277 310:143534
311:143536 312:141260 313:143766 314:141705 315:139472 316:141644 317:143737 318:142541
319:141314 320:142830 321:141641 322:141375 323:142202 324:143114 325:136159 326:144295
327:140308 328:141014 329:143242 330:135486 331:141527 332:143287 333:142478 334:141860
335:140670 336:140520 337:142575 338:142406 339:144193 340:137133 341:137396 342:141023
343:142746 344:143158 356:142619 357:143088 358:140295 359:144150 360:142956 361:142702
362:142962 363:141207 364:143266 365:141946 366:141208 367:140862 368:139079 369:142093
372:142655 373:140010 374:142750 375:141861 376:139728 380:141969 381:143290 382:143751
383:142561 384:142695 385:142595 386:142350 387:139657 388:141831 389:141823 390:140058
391:143065 392:141557 393:143289 394:142037 395:142397 396:142401 397:142038 398:142368
399:144186 400:141616 401:143456 402:142789 403:139500 404:142529 405:143223 406:144232
407:143833 408:144041 409:143364 410:142116 411:141299 412:138454 413:139561 414:142938
415:140939 416:131862 417:141451 418:141895 419:143284 420:142226 421:141896 422:142639
423:143863 424:142218 425:143495 426:143510 427:143849 428:138219 429:143729 430:143463
431:143313 432:143760 433:143174 434:143828 435:140803 436:142327 437:142197 438:143990
439:142837 440:138182 441:142545 442:143575 443:143889 444:143899 445:143278 446:141800
447:141929 448:143595 449:140629 450:143775 451:141979 452:140109 453:144264 454:143325
455:141039 456:144020 457:143865 458:142500 459:143309 460:141807 465:144195 466:143188
467:142860 468:142897 469:144062 470:143876 471:143690 472:143478 473:143503 474:143999
475:142490 476:140536 477:141732 478:141536 479:142861 480:143511 481:142484 482:142719
483:143468 484:142686 485:139565 486:143604 487:140280 488:142434 489:141460 490:142176
491:142007 495:141656 496:140800 497:140233 501:143874 502:143028 503:144073 504:143850
505:143790 506:143991 507:143794 508:141589 509:144031 510:143827 511:144040 512:142571
513:141348 514:144137 515:140108 516:144791 517:141349 518:142443 519:141984 520:141930
521:142983 522:141898 523:144198 524:141169 525:143389 526:142684 527:142856 528:142190
529:141213 530:141057 531:143695 532:141509 533:142665 534:143858 535:143368 536:144792
537:142273 538:140317 539:142908 540:142527 541:142607 542:143815 543:141566 544:142583
545:141371 546:143340 547:141307 548:142950 549:140519 550:141253 551:141337 552:143628
553:143629 554:143675 555:142640 556:142338 557:142215 558:142213 559:142214 560:141534
561:141613 562:143698 563:142564 564:142436 565:141621 566:140230 567:142149 568:143277
569:143939 570:143385 571:143586 572:143864 573:144298 574:141459 575:143108 576:141937
577:140459 578:138510 579:141264 580:141817 581:144119 582:141108 583:144115 584:140798
585:141397 586:144273 587:143105 588:143077 589:143378 590:141981 591:140809 592:140904
593:141100 594:142035 595:143765 596:141864 597:143791 598:142777 599:141328 600:143557
601:140926 602:142823 603:144080 604:141340 605:141238 606:141385 607:144163 608:142289
609:141556 610:143261 611:141905 612:141255 613:142842 614:141938 615:143199 616:141648
617:141015 618:141618 619:142292 620:141426 621:140730 622:137534 623:140220 624:143755
625:144257 626:142429 627:140958 628:143823 629:143839 630:141106 631:141035 632:141099
633:141489 634:141577 635:144557 636:142623 637:139450 638:141736 639:142763 640:140691
641:142574 642:141699 643:143450 644:144105 645:144256 646:144090 647:144018 648:143073
649:143781 650:143558 651:144656 652:143207 653:143087 654:144074 655:141991 656:143147
657:143376 658:142184 659:142923 660:142088 661:142902 662:142922 663:143253 664:143288
665:143727 666:142761 667:142247 668:141487 669:143291 670:141342 671:142919 672:143365
673:142154 674:143314 675:141863 676:143103 677:141815 678:141980 679:143784 680:142131
681:144234 682:144091 683:143923 684:143413 685:142003 686:141110 687:140816 688:142591
689:141107 690:142650 691:141593 692:141304 693:141608 694:142192 695:141329 696:141276
697:142171 698:142170 699:140607 700:137264 701:141333 702:140874 703:140766 704:141261
705:139456 706:141041 707:141070 708:141181 709:142883 710:141958 711:140880 712:142340
713:139356 714:142013 715:141493 716:142664 717:143716 718:141742 719:143267 720:141597
721:141785 722:143998 723:141272 724:144270 725:141094 726:144027 727:144804 728:144693
729:143356 730:143187 731:143285 732:143111 736:141968 737:143624 738:142537 739:136029
740:142534 741:142697 742:143328 743:143919 744:143646 745:140888 746:142457 747:135870
748:142386 749:143481 750:143639 751:142458 752:142146 753:141161 754:141164 755:142700
756:143977 757:142791 758:142125 759:141182 760:143396 761:143335 762:141714 763:141744
764:143587 765:142134 766:135338 767:143337 768:143336 769:142018 770:141175 771:142964
772:142048 773:141740 774:142742 775:143286 776:143327 777:141462 778:141032 779:143641
780:141033 781:143358 786:- 787:- 788:- 789:- 790:- 791:- 792:- 793:- 794:- 795:- 796:-
797:- 798:- 799:- 802:- 803:- 804:- 805:- 806:- 807:- 808:- 809:- 810:- 811:- 812:- 813:-
814:- 815:- 816:- 817:- 818:- 819:- 820:- 821:- 822:- 823:- 824:- 825:- 826:- 827:- 828:-
829:- 830:- 831:- 832:- 833:- 834:- 835:- 836:- 837:- 838:- 839:- 840:- 841:- 842:- 843:-
844:- 845:- 846:- 847:- 848:- 849:- 850:- 851:- 852:- 853:- 854:- 855:- 856:- 857:- 858:-
859:- 860:- 861:- 862:- 863:- 864:- 865:- 866:- 867:- 868:- 869:- 870:- 871:- 872:- 873:-
874:- 875:- 876:- 877:- 878:- 879:- 880:- 881:- 882:- 883:- 884:- 885:- 886:- 887:- 888:-
889:- 892:- 893:- 894:- 895:- 896:- 897:- 898:- 899:- 900:- 901:- 902:- 903:- 904:- 905:-
906:- 907:- 908:- 909:- 910:- 911:- 912:- 913:- 914:-
"""
CHANGELOG_ENTRIES: dict[int, str] = {
    int(line): pr for line, pr in (item.split(":") for item in _CHANGELOG_INDEX.split())
}

# Section headings of the Kubernetes v1.38 release blog (2026-12-16).
BLOG_HEADINGS = frozenset(
    {
        "Stable: Pod-level resources and in-place Pod-level resize",
        "Stable: DRA partitionable devices",
        "Stable: WebSocket streaming in kubectl",
        "Beta: Workload-aware scheduling",
        "Alpha: Dynamic Pods",
        "Streaming list for informers",
        "Transition from SPDY to WebSockets",
        "kuberc is now Stable",
        "Pod-level resources and in-place resize",
        "DRA features graduating to Stable",
        "DRA: partitionable devices",
        "DRA: consumable capacity",
        "DRA: device binding conditions",
        "Support for TLS credentials in gRPC probes",
        "CRI List streaming",
        "Container Stop Signals",
        "Windows CPU and memory affinity",
        "API server write throughput improvements",
        "Per-container ulimits configuration",
        "API server authentication to admission webhooks",
        "Workload-aware scheduling for Deployments",
        "Named rules for Job pod failure policies",
        "EvictionRequest API",
        "Stable: IP/CIDR validation improvements",
        "Beta: HTTP/2 cleartext (h2c) container probes",
        "Beta: Workload-aware preemption now uses the GenericWorkload feature gate",
        "Alpha: Leader election recovery for controller managers",
        "Choose the key algorithm for kubelet certificates",
        "Graduations to Stable",
        "kubectl: WebSocket opt-out environment variables removed",
        "kubectl: name removed from kuberc credential plugin allowlist entries",
        "kubectl stops using the /openapi/v2 schema",
        "Removal of the metrics.k8s.io/v1alpha1 and apidiscovery.k8s.io/v2beta1 APIs",
        "Pod-level resources: swap behavior changes on LimitedSwap nodes",
        "Feature gates removed for long-stable features",
    }
)

# Surfaces that Kubernetes 1.38 removed (pinned changelog, "Changelog since v1.37.0").
REMOVED_SURFACES = re.compile(
    r"\b(?:"
    r"AllowOverwriteTerminationGracePeriodSeconds|AggregatedDiscoveryRemoveBetaType|"
    r"CRDValidationRatcheting|CustomResourceFieldSelectors|DynamicResourceAllocation|"
    r"ExecProbeTimeout|KubeletTracing|MatchLabelKeysInPodAffinity|NodeSwap|"
    r"PodGroupPreemptionPolicy|PodSchedulingReadiness|RecoverVolumeExpansionFailure|"
    r"RelaxedEnvironmentVariableValidation|SeparateTaintEvictionController|"
    r"ServiceAccountTokenPodNodeInfo|SupplementalGroupsPolicy|SystemdWatchdog|"
    r"WinDSR|WinOverlay|WindowsHostNetwork|"
    r"KUBECTL_REMOTE_COMMAND_WEBSOCKETS|KUBECTL_PORT_FORWARD_WEBSOCKETS|"
    r"plaintext-openapiv2"
    r")\b"
    r"|metrics\.k8s\.io/v1alpha1|apidiscovery\.k8s\.io/v2beta1"
)

ROW = re.compile(r"^\| (?P<id>M\d{2}) \| `(?P<page>[^`]+)` \| (?P<rest>.*)\|\s*$")
CL_CITATION = re.compile(re.escape(CHANGELOG_PIN) + r"(\d+)\)(?: PR (\d+))?")
BLOG_CITATION = re.compile(r'blog "([^"]+)"')


def affected_rows(text: str) -> list[dict[str, str]]:
    rows = []
    for line in text.splitlines():
        match = ROW.match(line)
        if match:
            cells = [cell.strip() for cell in match.group("rest").split(" | ")]
            rows.append(
                {
                    "id": match.group("id"),
                    "page": match.group("page"),
                    "source": cells[2],
                    "uk": cells[5],
                }
            )
    return rows


def missing_pages(text: str, docs: Path) -> list[str]:
    return [
        f"{row['id']} {row['page']}"
        for row in affected_rows(text)
        if not (docs / row["page"]).is_file()
    ]


def unsourced_rows(text: str) -> list[str]:
    bad = []
    for row in affected_rows(text):
        source = row["source"]
        anchors = 0
        for line, pr in CL_CITATION.findall(source):
            entry = CHANGELOG_ENTRIES.get(int(line))
            if entry is None:
                bad.append(f"{row['id']} L{line} is not a 1.38 changelog entry")
            elif pr and pr != entry:
                bad.append(f"{row['id']} L{line} cites PR {pr}, the entry has {entry}")
            else:
                anchors += 1
        for heading in BLOG_CITATION.findall(source):
            if heading in BLOG_HEADINGS:
                anchors += 1
            else:
                bad.append(f"{row['id']} unknown blog heading {heading!r}")
        if f"]({RELEASES_URL})" in source:
            anchors += 1
        if not anchors:
            bad.append(f"{row['id']} has no upstream anchor")
    return bad


def unmapped_removed_surface_pages(text: str, docs: Path) -> list[str]:
    mapped = {row["page"] for row in affected_rows(text)}
    hits = []
    for path in sorted(docs.rglob("*.md*")):
        rel = path.relative_to(docs).as_posix()
        if rel.startswith(("uk/", "k8s/releases/")) or rel in mapped:
            continue
        if REMOVED_SURFACES.search(path.read_text(encoding="utf-8")):
            hits.append(rel)
    return hits


def wrong_translation_flags(text: str, docs: Path) -> list[str]:
    bad = []
    for row in affected_rows(text):
        exists = (docs / "uk" / row["page"]).is_file()
        if row["uk"] != ("yes" if exists else "no"):
            bad.append(f"{row['id']} uk={row['uk']} exists={exists}")
    return bad


@pytest.fixture(scope="module")
def impact_map() -> str:
    return MAP_PATH.read_text(encoding="utf-8")


def test_map_has_affected_rows(impact_map):
    assert len(affected_rows(impact_map)) >= 1


def test_stale_page_reference_every_mapped_page_exists(impact_map):
    assert missing_pages(impact_map, DOCS) == []


def test_unsourced_row_every_row_resolves_to_an_upstream_138_source(impact_map):
    assert unsourced_rows(impact_map) == []


def test_missed_page_every_lesson_naming_a_removed_138_surface_is_mapped(impact_map):
    assert unmapped_removed_surface_pages(impact_map, DOCS) == []


def test_wrong_translation_flag_uk_column_matches_counterpart(impact_map):
    assert wrong_translation_flags(impact_map, DOCS) == []


def _fixture_docs(tmp_path: Path) -> Path:
    docs = tmp_path / "docs"
    (docs / "k8s").mkdir(parents=True)
    (docs / "k8s" / "mapped.md").write_text("The NodeSwap gate.\n", encoding="utf-8")
    (docs / "k8s" / "unmapped.md").write_text(
        "Set KUBECTL_PORT_FORWARD_WEBSOCKETS=false.\n", encoding="utf-8"
    )
    (docs / "k8s" / "clean.md").write_text(
        "No removed surface here.\n", encoding="utf-8"
    )
    return docs


def _fixture_row(page: str, source: str, uk: str = "no") -> str:
    return f"| M01 | `{page}` | 1 | change | {source} | action | C1 | {uk} | no |"


GOOD_CL = f"[CL L476]({CHANGELOG_PIN}476) PR 140536"


@pytest.mark.parametrize(
    "source",
    [
        "PR 140536",
        f"[CL L1500]({CHANGELOG_PIN}1500)",
        f"[CL L917]({CHANGELOG_PIN}917)",
        f"[CL L476]({CHANGELOG_PIN}476) PR 140537",
        'blog "No such section"',
    ],
    ids=[
        "no-anchor",
        "outside-section",
        "not-an-entry",
        "wrong-pr",
        "unknown-blog-heading",
    ],
)
def test_unsourced_row_check_rejects_unusable_citations(source):
    assert unsourced_rows(_fixture_row("k8s/mapped.md", source)) != []


@pytest.mark.parametrize(
    "source",
    [
        GOOD_CL,
        'blog "Streaming list for informers"',
        f"[Kubernetes releases]({RELEASES_URL})",
    ],
    ids=["changelog", "blog", "releases"],
)
def test_unsourced_row_check_accepts_each_anchor_kind(source):
    assert unsourced_rows(_fixture_row("k8s/mapped.md", source)) == []


def test_page_translation_and_census_checks_detect_their_defects(tmp_path):
    docs = _fixture_docs(tmp_path)
    assert missing_pages(_fixture_row("k8s/gone.md", GOOD_CL), docs) == [
        "M01 k8s/gone.md"
    ]
    assert unmapped_removed_surface_pages(
        _fixture_row("k8s/mapped.md", GOOD_CL), docs
    ) == ["k8s/unmapped.md"]
    assert (
        wrong_translation_flags(_fixture_row("k8s/mapped.md", GOOD_CL, uk="yes"), docs)
        != []
    )
