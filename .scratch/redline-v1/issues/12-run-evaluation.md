# 12: Run the evaluation and report against the brief's pass marks

**What to build:** Run the real model over the 20 evaluation agreements through the same analysis entry point the app uses, and report each test in the brief's "What good looks like" table with its pass mark and result. Include the count of flags a reader judges harmless (no pass mark). This costs money, so it runs only when started on purpose, never on every change.

**Blocked by:** 03, 04, 06, 07, 08, 11

**Status:** ready-for-agent

**Needs from the user:** go-ahead to spend on the run; a person to judge whether each flag reads its sentence correctly.

- [ ] The run is a separate command, excluded from the normal test suite
- [ ] Planted High clauses are checked in 3 runs each
- [ ] A results table covers every row of the brief's table with pass or fail
- [ ] Harmless-flag count is reported
- [ ] Failures are reported as they are, not adjusted
