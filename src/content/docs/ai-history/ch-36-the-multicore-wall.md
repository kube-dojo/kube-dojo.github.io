---
title: "Chapter 36: The Multicore Wall"
description: "The three-decade race for single-thread clock speed hits a thermal limit, forcing a fundamental pivot to parallelism."
sidebar:
  order: 36
---

:::tip[In one paragraph]
For thirty years, software ran faster on new hardware for free, a promise powered by Dennard scaling. By 2004, Intel's single-core roadmap had broken, and software developers were being warned that future speedups would require concurrency. The Berkeley View report of 2006 gave the new regime its clearest architectural language.
:::

<details>
<summary><strong>Cast of characters</strong></summary>

| Name | Lifespan | Role |
|---|---|---|
| Robert N. Dennard | 1932–2024 | IBM engineer who laid down the transistor-scaling recipe in the early 1970s; its breakdown is the chapter's founding event. |
| Shekhar Borkar | — | Intel engineer who warned in a July/August 1999 *IEEE Micro* paper that continued technology scaling would push CPU power density past manageable limits. |
| Kunle Olukotun | — | Stanford architecture researcher who argued at ASPLOS 1996, eight years before Intel acted, that transistor budgets should be spent on multiple smaller cores. |
| Herb Sutter | — | Software architect at Microsoft and ISO C++ committee chair; author of the canonical software-industry account of the multicore pivot. |
| Ashlee Vance | — | *The Register* journalist who anchored the Tejas/Jayhawk cancellation in real time on May 7, 2004. |
| Krste Asanović and David A. Patterson | — | Lead authors of the December 2006 *View from Berkeley* report that formalized the post-2004 parallel-computing regime. |

</details>

```timeline
events:
  - date: 1970
    label: Dennard lays out a transistor scaling rule
    detail: By shrinking transistors while keeping their electric field constant, chip makers can double density each generation.
    when: 1970s
  - date: 1996
    label: A case for multiple cores on one chip
    detail: Olukotun and colleagues present the architectural alternative at ASPLOS.
  - date: 1999
    label: Borkar warns about power density
    detail: He writes in IEEE Micro that scaling frequency is pushing power density past manageable limits.
  - date: 2000
    label: Intel introduces NetBurst
    detail: Its deep pipeline is designed to let clock speed keep rising.
  - date: 2001
    label: Intel chips reach 2 GHz
  - date: 2001
    label: IBM ships the dual-core POWER4
  - date: 2003
    label: Intel clock-speed growth flattens
    detail: Sutter later points to this as the year the wall became visible.
  - date: 2004-01
    label: AnandTech reports on Tejas samples
    detail: The engineering samples reportedly run at 2.8 GHz and draw roughly 150 W.
  - date: 2004-05
    label: Intel cancels two single-core successors
    detail: The cancellations cover the planned successors to Pentium 4 and Xeon.
  - date: 2004-12
    label: Sutter warns software developers
    detail: He explains the implications for software as processors shift to multiple cores.
  - date: 2005
    label: Dual-core x86 reaches mainstream desktops
    detail: Intel ships Pentium D and AMD ships Athlon 64 X2.
  - date: 2005
    label: Sun ships the eight-core Niagara
  - date: 2006-12-18
    label: The Berkeley View report
    detail: It describes the new regime after straightforward frequency scaling.
```

<details>
<summary><strong>Plain-words glossary</strong></summary>

- **Dennard scaling** — The 1970s IBM recipe by which smaller transistors could become faster and more numerous without proportional power growth.
- **Power Wall** — The limit reached when a chip contains more transistors than it can afford to turn on at full speed without exceeding its heat and power budget. One of the three walls the Berkeley View report identified in 2006.
- **ILP Wall (Instruction-Level Parallelism Wall)** — The limit at which architects run out of independent instructions inside a single sequential program to execute simultaneously. More transistors can no longer improve single-thread speed because there is not enough hidden parallelism left to exploit.
- **Memory Wall** — The growing gap between how fast a processor can execute instructions and how fast it can fetch data from main memory. The Berkeley report noted a DRAM access could take ~200 clock cycles while a floating-point multiply took only four.
- **Brick Wall** — The Berkeley View 2006 term for the combined limits that ended the old strategy of faster single-core clocks.
- **Multicore** — A processor die that contains two or more independent execution cores. Where one fast core had previously delivered performance growth, multiple cores offered a way to use additional transistors without violating the power budget.
- **Concurrency revolution** — Herb Sutter's term for the software-industry consequence of multicore: programs that were not written to do more than one thing at a time would no longer automatically benefit from newer hardware.

</details>

For nearly thirty years, the relationship between a software developer and a microprocessor was defined by a simple, implicit promise: if the developer wrote a single-threaded program today, it would run faster on the hardware of tomorrow without the developer needing to change a single line of code. This "free performance lunch," as it would later be called, was powered by a predictable and highly successful cycle of semiconductor engineering. Every eighteen to twenty-four months, a new generation of transistors would arrive that were roughly 30% smaller, 40% faster, and consumed proportionally less power. The recipe, known as Dennard scaling, had been laid down by IBM’s Robert N. Dennard in the early 1970s: shrink transistor dimensions by about 30% per generation, keep the electric field constant, double density, and gain speed while lowering voltage. For decades that combination made higher operating frequency seem like the natural output of better manufacturing. In the marketing of the late 1990s and early 2000s, the resulting single number—the gigahertz (GHz)—became the primary measure of a computer’s worth and the main axis of competition.

In this era, the "Gigahertz Religion" dominated the industry. When Intel introduced its NetBurst microarchitecture in 2000 with the Pentium 4, the design was a physical manifestation of this faith. NetBurst was built around an exceptionally deep execution pipeline, so that operating frequencies could keep climbing higher than previous mainstream designs could sustain. By breaking instructions into smaller, simpler stages, Intel could pump the clock faster, even if the work done per clock cycle was sometimes less than that of its competitors. The marketing was exceptionally effective; consumers and technical buyers alike learned to read CPU performance off the GHz number printed on the box. In August 2001, Intel reached the landmark 2 GHz milestone. By late 2004, speeds had reached 3.4 GHz, and Intel was still publicly associated with a Pentium 4 line that seemed to be moving toward 4 GHz and beyond.

The infrastructure underneath that marketing number was changing quickly. The Pentium 4 arrived at 180 nanometers, moved through 130 nanometers, and by Prescott reached the 90-nanometer generation. Each shrink was supposed to give Intel more transistors, more speed, and enough voltage reduction to keep power under control. But the deeper pipeline also made the design more dependent on the very frequency gains that were becoming harder to obtain. Borkar and Chien’s later retrospective would summarize the architectural reversal bluntly: the industry went from the Pentium 4’s deep pipeline back toward a non-deep-pipeline style after the pivot. That reversal was not a matter of taste. It was the physical cost of sustaining the GHz strategy.

Yet, behind this public confidence, the physical foundations of the frequency race were beginning to fracture. As early as 1999, Shekhar Borkar, an Intel engineer, published a warning in the journal *IEEE Micro* titled "Design Challenges of Technology Scaling." Seven years later, the Berkeley report would cite Intel representatives including Borkar and Gelsinger as warning that traditional approaches to maximizing performance by maximizing clock speed had been pushed to their limit. The underlying problem was not mysterious: as transistors shrank and their numbers grew, power density rose. Heat was not spread across a bigger board; it was concentrated into a few square centimeters of silicon. Even if each device was small, the total population on the die was growing so fast that the chip package, heat sink, and desktop chassis were becoming part of the performance equation.

Borkar’s was not the only dissenting voice. Three years earlier, in 1996, an architecture research group at Stanford University led by Kunle Olukotun had presented a paper at the ASPLOS conference titled "The Case for a Single-Chip Multiprocessor." The title alone captures the alternative architecture clearly enough: instead of spending every new transistor generation on one larger, more aggressive core, designers could put multiple processors on the same die. That idea did not require the industry to wait for the 2004 crisis to imagine a different future. It was already visible in academic architecture work, and it would later be strengthened by server processors that adopted multicore designs before the desktop market did. At the time, however, it was far removed from the mainstream x86 market, where the single-threaded race was still delivering visible performance gains to every buyer who replaced an old PC with a new one.

For a few more years, the industry momentum carried the frequency race forward, but the technical reality was already visible in the trend lines to anyone looking closely. Around the beginning of 2003, the rate of clock-speed growth began to visibly and sharply flatten. After reaching 2 GHz in August 2001, Intel’s mainstream clock numbers had moved only to roughly 3.4 GHz by the time Sutter wrote in late 2004 and early 2005, a significant deviation from the prior exponential climb. The "free lunch" was not just slowing down; it was hitting a wall that physics was no longer willing to negotiate with.

## The Quiet Cancellation

The end of the frequency era did not arrive with a dramatic public failure or a theatrical presentation, but with a quiet confirmation late on a Friday evening. On May 7, 2004, Intel confirmed to journalists at *The Register* and other outlets that it was cancelling its next-generation "Tejas" Pentium 4 processor and its "Jayhawk" Xeon server counterpart.

The cancellation was a massive structural shock to the industry. These chips were the intended successors to the 90-nanometer "Prescott" line and were scheduled for release in the second quarter of 2005. Built on that same 90nm manufacturing process, they represented Intel’s primary vehicle for extending the Pentium 4 architecture after Prescott. The on-record explanation, however, was not a confession that the heat budget had failed. Intel framed the move as a strategic pivot away from single-core economics. An unnamed Intel spokesman told Ashlee Vance at *The Register* that "single core chips just don't do it for the company anymore," and announced: "We are accelerating our dual-core schedule for 2005." This move pulled the company's mainstream dual-core plans forward by twelve to eighteen months ahead of their previous schedules.

The distinction matters. Intel did not publicly say, that night, that Tejas had been cancelled because it was too hot to ship. But the technical evidence already made the strategic language difficult to separate from thermal reality. Four months earlier, in January 2004, trade reporting from *AnandTech* had described leaked engineering samples of Tejas that had been shipped to ten "friends of Intel." Those samples were running at 2.8 GHz and reportedly consuming approximately 150 watts of power, about 50% more than Prescott at the same clock speed. That figure was not a shipping specification for the final product, but it was an ugly sign. A chip drawing that much power below the line’s hoped-for frequency targets was not going to rescue a GHz-centered roadmap without forcing the rest of the machine to become a cooling apparatus.

The common shorthand that Intel "cancelled its 4 GHz chip" therefore needs care. Tejas itself does not appear in the surviving contemporary accounts as a 4 GHz shipping part. The narrower story is more revealing: Tejas was the next Pentium 4 successor on the 90nm roadmap, its early samples were already power-hungry at 2.8 GHz, and Intel separately delayed and then abandoned the 4 GHz Pentium 4 line target later in 2004. The cancellation and the 4 GHz retreat were part of the same collapsing frequency story, but they were not the same fact.

The server side of the announcement made the same pivot visible in a second market. Jayhawk, the Xeon counterpart to Tejas, was also gone. Intel still had Nocona and Potomac on the near-term server roadmap, but the long-term direction had changed: dual-core server parts would replace the cancelled single-core successor rather than wait for the older schedule. That is why the cancellation mattered more than one failed chip. It was a synchronized retreat from the assumption that the next high-end desktop and server parts would win primarily by extending the frequency curve.

The cancellation of Tejas marked the moment the industry’s largest player admitted, through its roadmap rather than through a technical mea culpa, that the old scaling recipe was broken. The 90-nanometer process generation, which was supposed to enable the next leap in frequency, instead brought leakage into the center of the performance discussion. A transistor is not a perfect switch. As threshold voltage falls, the device leaks current even when it is nominally off, and that leakage rises sharply as the threshold is pushed lower. Dennard-style scaling had depended on voltage falling along with dimensions. Once voltage could no longer fall cleanly without leakage growing, the old bargain changed: transistors could still become smaller and more numerous, but they no longer arrived with a proportional reduction in usable power.

Intel's decision to "accelerate" its dual-core roadmap was a pragmatic necessity born of this thermal reality. If a single core could no longer be made faster within an acceptable power envelope, the remaining path to higher total throughput was to put more cores beside it. This was the transition from a world of faster processors to a world of more processors. The dual-core future, which had been at least twelve to eighteen months farther out on the previous roadmap, was suddenly a 2005 obligation.

## The Free Lunch Is Over

As the hardware industry scrambled to reorganize its factories and roadmaps, the software world was beginning to realize the magnitude of the change that had just occurred. In December 2004, Herb Sutter, a software architect at Microsoft and chair of the ISO C++ committee, posted the article that would appear in *Dr. Dobb's Journal* the following March as "The Free Lunch Is Over: A Fundamental Turn Toward Concurrency in Software." It became the definitive manifesto for the multicore era because it translated a hardware roadmap crisis into a programmer’s problem.

Sutter’s argument was directed at programmers who had grown accustomed to "free" performance gains. He began by describing the historical ladder that software had been climbing without having to think about it. First came raw clock speed. Second came execution optimization inside the processor: deeper pipelines, better branch prediction, out-of-order execution, and more functional units that could find useful work inside a single thread. Third came cache, which let processors avoid waiting on main memory as often. For most developers, these distinctions were invisible. The next machine simply made the old binary faster.

Then Sutter named the failures in the ladder. He identified three physical obstacles that had stopped the clock-speed race: heat ("too much of it and too hard to dissipate"), power consumption ("too high"), and current leakage. "CPU performance growth as we have known it hit a wall two years ago," he wrote, noting that Intel had reached 2 GHz in August 2001 but was only at roughly 3.4 GHz by late 2004. "Most people have only recently started to notice." This was not an argument that Moore’s Law had vanished. Transistor counts could continue to rise. The problem was that the additional transistors no longer converted automatically into faster single-thread execution.

His diagnosis for software developers was blunt and transformative: "Single-threaded programs are likely not to get much faster any more for now except for benefits from further cache size growth." That qualifying phrase mattered. Sutter was not claiming that every future processor would be identical, or that no single-threaded workload would ever improve. Larger caches could still help; compiler work and microarchitectural refinements still mattered. But the central habit of the PC era was gone. For thirty years, programmers could often improve their code by waiting for the next chip to arrive. Now, if a program was to run faster on next year’s hardware, it would have to be written to do more than one thing at a time.

The hard part was that ordinary software was not naturally written that way. A single-threaded program is a sequence: do this, then do that, then use the result to do the next thing. Concurrency asks the programmer to find work that can proceed at the same time, coordinate the pieces, and still preserve correctness. Bugs that were rare or impossible in sequential code—races, deadlocks, memory-ordering surprises—become central engineering risks. Sutter framed this shift as a "concurrency revolution," comparing its impact on the industry in scope and learning-curve cost to the transition from procedural to object-oriented programming.

The hardware choices he saw ahead were narrow. Hyperthreading could expose unused execution resources inside a core, but it was not the same as doubling the available compute. Cache growth could make some single-threaded programs faster, but cache could not restore the old frequency curve. Multicore was the one path that could keep total throughput rising by using the still-growing transistor budget without asking one core to burn ever more power. That was the software sting in the hardware pivot: the silicon industry could continue shipping more transistors, but programmers would have to supply the parallel work needed to use them.

That sting fell unevenly across software. Some workloads were already arranged as many independent tasks: a web server could handle multiple requests, a build system could compile separate files, a database engine could schedule concurrent queries. Other programs were dominated by serial dependencies, shared mutable state, or algorithms whose parallel form was not obvious. The multicore pivot did not merely ask programmers to add threads. It forced them to distinguish throughput from latency, to decide whether a user cared about one task finishing faster or many tasks finishing in parallel, and to make that distinction explicit in code.

The metaphor Sutter used to close his argument was a "buffet" that had changed its menu. For decades, the hardware industry had served a variety of performance gains to software. Starting today, he warned, "the buffet will only be serving that one entrée and that one dessert"—concurrency and parallelism. Code that was not concurrent was not suddenly useless, but it had lost its easiest growth path. It would no longer benefit from the relentless march of Moore's Law in the way it once had.

## The Mainstream Pivot

The transition Sutter predicted arrived commercially in 2005. For the first time, the mainstream x86 desktop market—the chips inside the vast majority of consumer and office computers—became a parallel computing market by default.

Intel and AMD both brought dual-core desktop processors into the mainstream x86 line in 2005: Intel with the Pentium D, AMD with the Athlon 64 X2. The arrival of these chips fulfilled the broad promise Intel had made one year earlier when it cancelled Tejas and Jayhawk. While both manufacturers achieved the goal of putting two processing cores into a consumer-grade product, they represented different architectural philosophies and different levels of integration.

Contemporaneous analysis, including Sutter's own review in 2005, treated AMD's Athlon 64 X2 as the more architecturally integrated design. Its two cores shared support functions on the same piece of silicon, including the memory subsystem path that Sutter named. In contrast, Intel’s initial Pentium D was a more pragmatic and hurried response. As Sutter described it, Intel’s initial entry "basically just glues together two Xeons on a single die." That was not elegant, but it was a way to make the accelerated schedule real. Intel could put a dual-core desktop product in the market without waiting for a more comprehensive redesign of the kind that would define its later post-NetBurst recovery.

The contrast also exposed the awkwardness of the transition. A dual-core chip did not automatically make a single application twice as fast. If the operating system had two runnable tasks, the second core could help immediately. If a game, compiler, editor, or scientific program had been written as one long dependency chain, the second core mostly waited. The hardware had changed the default shape of the machine faster than most application software had changed its default shape. That mismatch is why the 2005 products were not simply a new generation of CPUs. They were a demand signal to the entire software stack.

Multicore was not a brand-new invention in 2005, a fact the Berkeley researchers and Sutter were careful to acknowledge. IBM had shipped its dual-core POWER4 processor for high-end servers as early as 2001, and Sun Microsystems was nearing the release of its eight-core "Niagara" processor. Even within the x86 world, multi-socket server systems had existed for years. But those were specialized, expensive products for the data center and the workstation. The 2005 x86 launches were a milestone because they brought parallelism into the ordinary desktop line. The commodity PC was becoming a small parallel computer.

This shift redefined the "commodity" computer. The single, fast scalar processor that had defined the PC era was no longer the sole center of the machine. In its place was an infrastructural condition that would persist for decades: a world where "scaling" no longer meant only doing things faster, but also doing more things at once. This was the mainstream pivot that made parallelism an unavoidable concern for ordinary software developers, not just those working on supercomputers.

## Naming the Wall

By late 2006, the industry's pivot was no longer a news story; it was an established regime. The academic world began to systematically codify this new reality, most notably in a December 2006 technical report from the University of California, Berkeley, titled "The Landscape of Parallel Computing Research: A View from Berkeley."

The report, authored by a group of leading researchers including David Patterson and Krste Asanović, did not mince words. "The recent switch to parallel microprocessors is a milestone in the history of computing," they wrote in the opening abstract. The authors argued that the industry had hit what they called the "Brick Wall," the combined result of three distinct physical and architectural limits: the Power Wall, the Memory Wall, and the ILP Wall.

Each part of that wall named a different exhausted escape route. The Power Wall meant that a chip could contain more transistors than it could afford to turn on at full speed. The Memory Wall meant that the processor could complete many operations in the time it took to fetch data from main memory; the Berkeley report used the striking comparison that a DRAM access could take about 200 clocks while a floating-point multiply might take only four. The ILP Wall meant that architects were running out of cheap ways to discover more parallelism inside one sequential instruction stream. These were not three metaphors for the same heat problem. Together they explained why the old uniprocessor strategy was failing from several directions at once.

The Berkeley report formalized the shift through a series of twelve "Conventional Wisdom" (CW) pairs, contrasting the old rules of the 1990s with the new rules of the post-Tejas world. These pairs became the intellectual skeleton of the new era. Pair #11 stated the central change: the old wisdom held that increasing clock frequency was the primary method of improving performance; the new wisdom held that increasing parallelism was now the primary method. Pair #9 addressed the end of the "free lunch," noting that while the old wisdom assumed uniprocessor performance doubled every eighteen months, the new wisdom was "Power Wall + Memory Wall + ILP Wall = Brick Wall." The report added a quantitative sting: by 2006, performance was a factor of three below the old doubling curve, and the doubling of uniprocessor performance might now take five years. Pair #1 highlighted the economic inversion: in the 1990s, power was effectively "free" while transistors were expensive; by 2006, power was the expensive constraint, and transistors were effectively "free" in the narrower sense that designers could put more devices on a die than they had power to use.

That last inversion is the key to why multicore won the roadmap argument. If transistors were scarce, a designer spent them carefully on the most profitable single core possible. If power was scarce, a designer could not simply turn every possible transistor into higher frequency and wider speculation. Multiple simpler cores offered a way to spend silicon area without pushing one execution engine into a worse power-density corner. The trade was not free. It shifted complexity out of the single core and into cache coherence, operating-system scheduling, programming models, and application design. But it matched the new economics of silicon better than the old single-core race did.

Crucially, the Berkeley View explicitly cited the cancellation of Intel’s Tejas and the earlier 1999 warnings from Shekhar Borkar as the industrial evidence for its academic claims. That pairing closed the historical loop. The 1996 Stanford paper showed that a single-chip multiprocessor had been imaginable before the crisis. Borkar’s 1999 paper showed that at least one Intel engineer had already put the frequency-scaling warning in print. The Tejas cancellation showed that the warning had moved from technical literature into the production roadmap of the company most identified with the GHz race. The report was a recognition that the Multicore Wall was not a temporary hurdle but a fundamental regime change in how computers were built and understood.

The new normal was summarized again in 2011 by Shekhar Borkar and Andrew Chien in a retrospective for *Communications of the ACM* titled "The Future of Microprocessors." Reflecting on the decade after his initial IEEE warning, Borkar wrote with Chien that the "frequency of operations will increase slowly, with energy the key limiter of performance." The paper described the post-Dennard compromise in concrete design terms. A desktop part might fit tens of millions of logic transistors and megabytes of cache inside a 65-watt envelope, as the 45nm dual-core era had shown. But if architects simply kept adding cores and ran them all at the highest possible frequency, power consumption would again become prohibitive. The future was not merely "more cores" in a naive sense; it was parallelism constrained by energy, heterogeneity, and customization.

Borkar and Chien also gave the software side of the wall its retrospective confirmation: single-thread performance had "already leveled off, with only modest increases expected in the coming decades." That sentence hardened Sutter’s 2004 warning into architectural history. The old ladder had not resumed after a short interruption. Frequency growth had slowed; instruction-level parallelism had hit diminishing returns; cache growth still helped, but could not restore the world in which ordinary sequential software became dramatically faster simply because a new desktop arrived.

None of this was driven by neural networks. The workloads named in the Berkeley report belonged to the broad landscape of parallel computing: dense and sparse linear algebra, spectral methods, and other recurring patterns. That matters for the history of AI because it keeps causality in the right order. Multicore was not an answer to deep learning. It was the computing industry’s answer to a power and frequency crisis that arrived before the deep-learning compute boom.

This was the final state of the Multicore Wall. By 2006, the software industry had spent its first eighteen months adjusting to the fact that the old rules no longer applied. Developers were learning to think in parallel, not because it was inherently easier—it was, in fact, significantly harder—but because it was the only way to tap into the power of new hardware.

This cultural and technical shift created one of the preconditions for the next decade of AI compute scaling. When researchers later sought to train massive neural networks, they did not find a world still organized around one ever-faster scalar processor. They found an industry that had already been forced to build parallel software, parallel libraries, and operating systems that treated concurrency as ordinary. The software world had spent years learning to coordinate two, four, and eight cores. When the time came to coordinate thousands of cores on a GPU, the conceptual ground had already been cleared. The Multicore Wall did not cause the deep learning revolution, but it ensured that when that revolution arrived, it would find an industry that had already learned how to think in parallel.

:::note[Why this still matters today]
Every modern laptop, phone, and cloud server is a parallel computer by default — a direct consequence of the 2004 pivot. The Power Wall has not been repealed: chip designers still budget cores and frequency against a fixed thermal envelope, and the energy-per-operation constraint drives every cloud pricing model. Concurrent programming concepts — threads, locks, race conditions, task parallelism — entered the standard software curriculum because of the multicore transition. When the deep-learning era later demanded parallel hardware at massive scale, it found an industry that had already spent a decade building the compilers, runtimes, and mental models parallelism requires.
:::
