---
name: write-skill
description: Write or change a skill in .claude/skills/. Use whenever one is made or edited.
---

- **The description says when to use it.** It's all Claude sees until the skill is used.
- **`SKILL.md` holds what's needed every time**, in as few lines as do. Start small and add a line
  when a need shows up, not before.
- **Point at the doc that holds a rule; don't copy it** (`docs/README.md`, "Where things go"). A
  skill gives Claude's part.
- **Longer detail goes in `references/`**, and `SKILL.md` says when to read each file.
- **Code a skill runs goes in `scripts/`**, files it fills in (templates) in `assets/`.
