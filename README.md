# Ordnance

An artillery simulator: serve the gun by hand and fire it at a proving ground. The physics is checked against historical data, and targets take damage according to it. It starts with the British QF 6-pounder anti-tank gun.

Everything is procedural (no model, texture or audio files) and runs in the browser.

- [PLAN.md](PLAN.md): the design and execution plan
- [docs/strategy.md](docs/strategy.md): how the build is organised: phases, agents, tests, try-outs
- [data/research.md](data/research.md): the research worksheet behind the simulator's data
- [docs/tasks.md](docs/tasks.md): the task list, phase by phase
- `npm test`: the fast checks, under 30 seconds
- [docs/conventions.md](docs/conventions.md), [docs/physics.md](docs/physics.md), [docs/engine.md](docs/engine.md): the reference for building it
- [CLAUDE.md](CLAUDE.md): instructions Claude Code loads in every session
- [canyon/](canyon/): Canyon Run, the procedural canyon demo whose engine and graphics Ordnance builds on
