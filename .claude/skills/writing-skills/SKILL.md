---
name: writing-skills
description: Writes or changes a skill in .claude/skills/ - its name, description, and what goes in SKILL.md, references/, scripts/ and assets/. Use when making or editing a skill, or when a skill loaded at the wrong time or not at all.
when_to_use: Requests like "write a skill for this", "add that to the skill", "why didn't the skill load?".
---

- **Name it by what it does**, starting with a verb-ing as the others do (`writing-tickets`):
  lowercase letters, digits and hyphens, the same as its folder.
- **`description` says what it does, when to use it, and what it isn't for** when another skill is
  near it, naming that skill. Claude picks a skill from its name and description alone, so use
  the words people use; capitals and "ALWAYS" don't help. **`when_to_use` holds example
  requests.** Keep each to one line, with no `: ` (YAML refuses it).
- **`SKILL.md` holds what every request needs**: Claude reads it whole each time. What only some
  requests need goes in `references/`, with a line saying when to read it. Code goes in
  `scripts/`, so Claude reads the command, not the code; files it fills in go in `assets/`.
- **Split a skill when people ask for one of its jobs on its own.**
- **Each rule has one home**, a doc or one skill, and the rest point at it (`docs/README.md`,
  "Where things go"). A step several skills need, that no skill owns, becomes a skill.
- **To use another skill, name it or describe the step; never link to its file.** A skill never
  names the skills that use it.
- **`paths` hides a skill** until Claude reads or writes a matching file, so it suits only a skill
  that no request needs before then.
- **Start small, from what you've done.** When Claude gets something wrong, fix the skill. Test it
  in a fresh session with a request someone would type, changing one thing at a time.
