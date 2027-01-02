# Docs

Each piece of information has one home, chosen by who needs it and when. Anywhere else names
that home, or is generated from it where a copy must exist.

## The docs

| File                                           | What it is                                                      |
| ---------------------------------------------- | --------------------------------------------------------------- |
| `README.md`                                    | The project: what it is, setting it up, the commands            |
| `CONTRIBUTING.md`                              | How we work: commits and tickets                                |
| Each package's `README.md`                     | What the package is                                             |
| `docs/database.md`                             | How the API uses Drizzle and D1                                 |
| `docs/auth.md`                                 | Signing in: sessions held by our server                         |
| `docs/hosting.md`                              | What runs a site in Cloudflare, and the settings                |
| `docs/sites.md`                                | Building a site on the platform: its package, build, settings   |
| `docs/setting-up-a-site.md`                    | The owner's guide: a new site by Cloudflare's Deploy button     |
| `docs/errors.md`                               | Failures: how they're raised, worded and shown                  |
| `docs/themes.md`                               | Themes on the platform: their rules, managing them, the checks  |
| `docs/site-reference.md`                       | What a site can import from the platform (made from the code)   |
| `docs/design-system/README.md`                 | The sf/sl design system: the spec, and a page per topic (below) |
| `docs/design-system/maintainers/references.md` | Outside work the design system draws on                         |
| `tickets/README.md`                            | The open work, a file per ticket (`pnpm tickets`)               |
| `docs/editor.md`                               | How the editor's screens and tools behave                       |
| `docs/glossary.md`                             | The docs' words, each defined once (made from its data)         |
| `CLAUDE.md`                                    | What Claude needs in every session                              |

## Where things go

| Kind                                                          | Home                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What the project is, setting it up, the commands, the layout  | The root `README.md`                                                                                                                                                                                                                                                                                            |
| What a package is, its layout, its checks                     | The package's `README.md`                                                                                                                                                                                                                                                                                       |
| How we work: commit messages, writing and closing tickets     | `CONTRIBUTING.md`; the `committing-changes`, `writing-tickets` and `updating-tickets` skills give Claude's part                                                                                                                                                                                                 |
| How something works, its rules and why, its decisions         | Its doc, `docs/<topic>.md`                                                                                                                                                                                                                                                                                      |
| How to do something people do too (apply a migration on live) | Its doc; a skill that does it follows the doc                                                                                                                                                                                                                                                                   |
| What a setting means                                          | Its topic's doc (signing in's: `docs/auth.md`, "Settings"); the files that set it cite that. A site's settings, which its code gives at startup, are what a caller needs to know (below)                                                                                                                        |
| What a word the docs use means                                | `design-system/glossary.ts` (the spec's words) and `shared/glossary.ts` (the platform's), from which `docs/glossary.md` is made (`pnpm docs:lists`); see "The glossary", below                                                                                                                                  |
| A class's or token's meaning, a validator rule's description  | `design-system/vocabulary.ts`, `design-system/tokens.ts` and `design-system/validatorRules.ts`; the design system pages' class, token and rule lists are made from them, their name lists from `design-system/layouts.ts`, and the Reference's Every class and Every token from those lists (`pnpm docs:lists`) |
| A plan, its progress, what it finds                           | `docs/plans/<topic>.md` while it runs (below)                                                                                                                                                                                                                                                                   |
| Open work                                                     | A plan, a ticket (`tickets/README.md`) or its doc's known issues; not a TODO comment                                                                                                                                                                                                                            |
| Why code is as it is                                          | A `//` comment at the code; a reason that spans files is in its doc, which the comment cites                                                                                                                                                                                                                    |
| What a caller needs to know                                   | A `/** */` comment on what it calls, which editors show; for what a site can import, `docs/site-reference.md` is made from them (`pnpm docs:lists`)                                                                                                                                                             |
| History: what something was, which change made it so          | The commit message                                                                                                                                                                                                                                                                                              |
| A procedure only Claude runs                                  | A small skill in `.claude/skills/`; a bigger one names a skill for each stage                                                                                                                                                                                                                                   |
| What Claude reads before touching some files                  | A path rule in `.claude/rules/`, a few lines naming the doc                                                                                                                                                                                                                                                     |
| A file Claude must not read, such as the secrets              | A deny rule in `.claude/settings.json`: it blocks the Read tool and shell commands that name the file                                                                                                                                                                                                           |
| What Claude needs in every session                            | `CLAUDE.md`: the rules for every task and which commands Claude runs when; it cites the READMEs for the rest                                                                                                                                                                                                    |
| What one person's Claude has learnt about working with them   | Claude's memory, outside the repo; anything about the project goes in the repo                                                                                                                                                                                                                                  |
| Help for content authors                                      | The editor; the rules their pages follow are the design system's pages for `content` (below)                                                                                                                                                                                                                    |
| Guides for theme and component authors                        | The page for its topic, starting with who it's for: `docs/design-system/components/README.md`, "Writing a component block"                                                                                                                                                                                      |
| Guides for site owners                                        | `docs/setting-up-a-site.md`, in the words on the screens                                                                                                                                                                                                                                                        |

**Plans** run their course: when one is done, what it found that's still open goes to its doc's
known issues, its lasting facts to their homes, and the plan is deleted. Git keeps it.

### The design system's docs

Each paragraph is one kind, and the kind has one home. A page in `docs/design-system/`,
`docs/editor.md` and `docs/themes.md` says its kind and its readers in its front matter: `kind:`,
and `for:`, a list of `theme`, `component`, `content` (the rules a page's HTML follows, for page
builders who set classes in the Attributes panel or read the code view, and those who write a
page's HTML) and
`maintainers` (who build the generator, the editor and the validator). `pnpm test` refuses a page
without them, and counts what doesn't belong on it (`test/themeDocs.mjs`). `for:` also decides
who the site shows a page to: everyone if an author is among its readers, else only admins.

The pages are shaped as Vue's docs are: a Guide in one reading order (the Introduction,
Essentials, Components, Themes, Changing the vocabulary), each page one subject named in its
readers' words, with Previous and Next; and a Reference made from the data. The Introduction's
contents list every page in that order, and say what each author reads and skips. An Essentials
page about a value holds what a page builder uses first, and last a section "For theme and
component authors" with how it's written in CSS. A new page goes in its section and the
contents; a rule said on two pages is written on its subject's page, and the other cites it.

| Kind (`kind:`) | Test                                                                                                       | Home                                                                |
| -------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Spec (`spec`)  | Would any theme, component or page have to follow it, on any platform, whichever root theme is underneath? | `docs/design-system/`                                               |
| Why            | Explains a rule                                                                                            | A note under the rule, with no names or dates                       |
| Example        | Shows a rule as an author writes it, in a code file                                                        | A fenced `html` or `css` block under the rule                       |
| Guide          | Steps or a recipe for theme, component or content authors                                                  | The page for its topic, starting with who it's for                  |
| Root theme     | True because our root theme is underneath: its values and looks, and the rules for a theme built on it     | `docs/design-system/themes/root-theme/` (`kind: root-theme`)        |
| App (`app`)    | True of Sitefreq, not of every platform using the spec: its screens and tools, and how it holds a theme    | `docs/editor.md`; `docs/themes.md` for themes                       |
| How it's built | Which file or function does it; how the generator or validator works inside                                | `docs/design-system/maintainers/how-its-built.md` (`kind: built`)   |
| Open work      | Not done: a follow-up, a possible fix, "not yet covered", "(later)"                                        | A ticket (`tickets/README.md`, `kind: open-work`)                   |
| References     | Outside work the system draws on or could learn from                                                       | `docs/design-system/maintainers/references.md` (`kind: references`) |
| History        | What it was, who decided it and when                                                                       | The commit message                                                  |

The app's fixed CSS is sent whatever the root theme, and some `--sfx-` parts are split by who
relies on them: those the app's own code reads from the root theme are spec (`--sfx-line-width`,
`--sfx-line-gap`, `--sfx-ring-alpha`), and so is the one the fixed CSS gives a theme
(`--sfx-gap-beside`); those the fixed CSS keeps to itself are how it's built; the rest are our root
theme's own. A part the theme editor comes to use joins the spec then, as
every theme must work with the editor.

An example is written as a component's file writes it, for every reader; a page's HTML is
narrower (docs/design-system/essentials/page-format.md, "A page's HTML and a component's file").
On a spec page it uses names and values no theme owns, and keeps the docs' own rules. No rule
must have one. `pnpm test` holds each to the spec (`test/docExamples.test.mjs`): an `html`
example to the validator's rules, failing one that breaks any, and one that shows what not to do
is fenced `html incorrect`, as ESLint marks its rule docs' examples, and must break one; a `css`
example must parse and name only the spec's custom properties, classes and cascade layers.

**A clean page** keeps to these, and every change leaves it so:

- **Opens with what it covers**, and goes in an order a reader can follow.
- **One kind per paragraph**, in its home (the table above); a paragraph that mixes kinds is
  split and each part goes home. A part for one reader leads with that reader's name and holds
  only what's theirs.
- **No history**: no dates, `(owner, …)`, "used to" or "was".
- **No code names on a spec page**: which file does it is `how-its-built.md`'s or a code
  comment's.
- **Clear words**: where CSS or UI already has a name for a thing, the page uses it, defined once
  in the glossary ("The glossary", below); a word of our own only where none exists.
- **Stands alone**: no "above" or "below" leaning on text on another page; another page's section
  is cited ("Citing a doc", below). A public page cites only pages everyone can open (public pages
  and the glossary), as the site links nothing else for a public reader; a fact they need is said
  on the page.
- **True**: counts and lists match what they describe.
- **Nothing true dropped**: what leaves a page lands in its home, and what cites it follows.
- **The guard at 0**: every page's counts in `test/themeDocs.mjs` are 0.

## Citing a doc

Code and docs name a section as `(docs/auth.md, "Settings")`: the file's path from the repo's
root (its name alone, from its own folder or when no other file has it), then headings or bold
leads, each in quotes. A heading's closing parenthetical can be left out: "Zitadel" names
"Zitadel (the current provider)". `pnpm test` checks each citation in this form, so a doc moved
or a section renamed fails until what cites it follows. A folder's `README.md` is cited by its
path from the root: its name alone finds the root's. A ticket is cited by its ID, then its name
in quotes: `(T-127, "A loud Save again")`; `pnpm test` checks these too.

## The glossary

A word a reader might not know is defined once, in `design-system/glossary.ts` if it's the spec's
or CSS's, else in `shared/glossary.ts`, and `docs/glossary.md` is made from them by
`pnpm docs:lists`, so an entry is changed there; a meaning a class or token already has is shown
from its data, never retyped. A definition is for everyone who uses the docs:
a first sentence anyone can follow, then what someone working with it needs exactly, then the CSS
or UI name to look it up by.

A page links a word's first use in each section a reader can be sent to (a heading's, or a
paragraph with a bold lead, as citations land on both) to its entry, as a Markdown link:
`[container](glossary.md#container)`, by its path from the page. Once a section, not every use,
and the sentence reads clearly without the link. These, and a guide's links to what it uses in
`docs/site-reference.md` (``[`SiteNav`](site-reference.md#sitenav)``), are the docs' only
Markdown links; a section is cited as above, which code comments can do too. `pnpm test` checks every link between
the docs, its part after `#` included (remark-validate-links), and the docs' lint rule that each
section links the first use of a word the glossary marks as checked (`lint/glossaryLinks.mjs`).

## Decisions

- **No decision records** (2026-10-06). A topic's current decisions are in its doc; their history is
  in the commits.
- **No generated settings docs** (2026-10-06). Five schemas read the settings
  (`api/src/config/envs.ts` and the sign-in's), so none is the one source: a setting's meaning is in
  its topic's doc, which the files that set it cite.
- **No type-check skill** (2026-10-06). Git's commit hook type-checks what has changed,
  and `pnpm typecheck` is the one command.
- **A Claude Code hook checks a design system page as Claude edits it** (2026-12-04), changing
  the 2026-10-06 decision of none: the spec drifted while it was being written, which a check at
  commit time finds too late (`.claude/hooks/checkDocPage.mjs`).
- **Sharing a branch with other sessions is a rule in `CONTRIBUTING.md`**, and Claude's part is
  in the `committing-changes` skill (2026-12-12), changing the 2026-10-06 decision of a
  `CLAUDE.md` line: people share the branch too, and commits got a skill of their own.
- **`CLAUDE.md` doesn't say when to use a skill** (2026-12-12): each skill's `description` and
  `when_to_use` say it, and Claude sees them in every session. A skill whose text is edited must
  be loaded first, and its format is checked as it's written (`.claude/hooks/`), as a rule that
  must always hold is a hook's job, not a skill's.
