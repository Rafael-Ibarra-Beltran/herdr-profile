---
name: herdr-core
description: Run and coordinate terminals and sub-agents inside Herdr with `hc` (herdr-core). Use when $HC_TERMINAL_ID is set and the task benefits from parallel helper agents, long-running commands or servers in persistent terminals, or reading/sending to another terminal.
---

# herdr-core (`hc`)

You are inside Herdr when `$HC_TERMINAL_ID` is set. Before the first `hc` call in a session, run `hc --skill` and follow that manual: it matches the installed version, so it wins over anything below.

Rules worth keeping in mind:
- Start helper agents in the background with a name, folder and exact scope:
  `hc run --bg --name <n> --cwd <dir> claude "<task>. Do not start agents. Report with hc send $HC_TERMINAL_ID when done or stuck."`
- Helpers that will write or edit code must run on the same model as this session: pass `--model <current model>` to `claude`. Cheaper models (e.g. Haiku) only for read-only work: searching, reading, reviewing.
- Wait with `hc wait <t>` or `hc wait --children all`; never sleep or poll.
- Don't let helpers start more agents unless that is their assigned task.
- Never run `hc server stop` or `hc server restart` unless the user asks.
- Arranging the Herdr window (layouts, tabs, panes) is `herdr-app --skill`, not `hc`.
