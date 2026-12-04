# DEC VT100 and ncurses documentation domains

Issue #4154 covers two primary manuals cited by Zero to Terminal. The source receipt tool rejected both URLs because their domains were missing from the allowlist.

- `vt100.net` enters the `upstream` tier for archived primary documentation. Paul Williams identifies his HTML edition as a proofread reproduction of Digital Equipment Corporation's June 1981 third edition, `EK-VT100-UG-003`, and notes that transcription errors may remain. Chapter 1 retains the original operator information and identifies the VT100 as a keyboard and video display that communicates with a computer. Attribute the manual to Digital and the transcription to Williams. [Edition and provenance](https://vt100.net/docs/vt100-ug/), [Chapter 1](https://vt100.net/docs/vt100-ug/chapter1.html).
- `invisible-island.net` enters the `upstream` tier because ncurses maintainer Thomas E. Dickey publishes the project's documentation there. The ncurses manual index links directly to `clear(1)`. The manual describes how `clear` consults `terminfo` for screen and scrollback capabilities. [ncurses project](https://invisible-island.net/ncurses/), [Manual index](https://invisible-island.net/ncurses/man/), [`clear(1)`](https://invisible-island.net/ncurses/man/clear.1.html).

The allowlist admits URLs across both domains. For these citations, reviewers verify that the page is a reproduction of a Digital manual or a manual published by the ncurses maintainer. They then check the claim against that manual, accounting for its edition and the scope of the documented behavior.
