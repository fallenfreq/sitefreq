---
id: T-180
name: 'One safe theme import'
epic: 'Split: safe setup and themes'
type: feature
state: unstarted
priority:
created: 2026-12-15
completed:
related: [T-159, T-163, T-177, T-179, T-181, T-185, T-190]
---

## Who it's for and the problem

The only way a theme gets into a database today is the reset seed, which replaces the whole
design. Installing a theme must add it whole or not at all, and never touch one already there.

## What it should do

The plan's "Complete-theme import: one transaction" (T-159), one import for the platform's
themes, a site's own and later downloads:

- An ID already installed is left as it is ("already installed"). A new one is checked whole
  (tokens, rules, its rules' classes on the vocabulary), then written as one batch: theme,
  tokens, rules and their classes (no order: T-185's fourth review, owner item 5). A failure leaves nothing. It arrives off, so
  its class may be one an installed theme already has (T-177).
- A theme's own selectors are checked as a site's are; the seed's looser path for its own rules
  is chosen by the caller, never by the file.
- After a lost answer, read by ID before trying again; a plain insert of the theme makes a second
  import of the same ID fail instead of writing into it.
- **Measure first:** today's Root is about 1,700 writes (1 theme, 111 tokens, 646 rules, 964
  rule classes; the plan counted 1,265). Check one batch of it on a throwaway live D1 database
  against Cloudflare's limits before building on it.
- It takes a database, so it can run from the site's server or from a command; who starts it for
  a site owner is stage 6 (T-163).
- Where a rule may set a property depends on whether its box holds blocks (T-185's Values,
  item 3): markers say it in the vocabulary; elements need the list made from the editor's node types,
  built here as T-185 says.
- A value that fits none of the theme file schema's forms (T-179) gives zod's bare "Invalid
  input". The message names the form meant, told by the key only it has (`unit`, `colorSpace`,
  `function`, `token`, `part`…), and gives that form's reason alone: "cqw isn't a unit a theme
  may use", as better-ajv-errors does for JSON Schema (owner, 2026-12-16).
