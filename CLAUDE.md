# Sitefreq

Setting it up, developing, the commands and the checks: `README.md`. Hosting, deploying and the
settings: `docs/hosting.md`. Signing in's setup: `docs/auth.md`, "Zitadel". Schema changes:
`docs/database.md`, "Migrations". Every doc, and where each kind of information goes:
`docs/README.md`.

- One file at a time: reason → sign-off → edit. Simple, behaviour-neutral files may be batched
  with one review at the end.
- New vocabulary goes to the owner for approval first: classes, tokens, component names, props,
  services. Names, comments and docs are in plain user terms.
- Checks Claude runs: `pnpm typecheck`, `pnpm test` (which checks doc citations too) and, after a
  layout change, `pnpm test:ui`. Lint and build only when asked.
- The design system (`design-system/`) will one day be its own repo, so it's one package nothing
  reaches into: others use it only through its exports, and it imports nothing of the platform's.
  Lint refuses a relative path into another package and an import a package doesn't list.
- Never loosen validators or system limits without approval. Ask before undoing work.
- Commit only when asked.
- Production changes only with the owner's go-ahead: anything that writes to a live site
  (Somefreq's commands ending in `:live`, run from its repo) and a release (`pnpm release`), which
  publishes its packages to npm, which can't be taken back, and goes live on Somefreq by itself
  (`CONTRIBUTING.md`, "Publishing"). Finished work lands on `main` with `pnpm land`, which makes no
  release (`CONTRIBUTING.md`, "Pushing").
- Files are opened with the Read tool, not `cat` or `sed`: that's what loads a rule in
  `.claude/rules/` for the files it covers.
