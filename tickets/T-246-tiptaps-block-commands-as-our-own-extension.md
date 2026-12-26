---
id: T-246
name: "TipTap's block commands as our own extension"
epic: 'Split: a release to install'
type: chore
state: unstarted
priority:
created: 2026-12-26
completed:
related: [T-160, T-245, T-248]
---

The editor's blocks keep their own settings through a patch of `@tiptap/core`
(`pnpm-workspace.yaml`, `patches/@tiptap__core@3.32.0.patch`), which a site installing Sitefreq never
gets: pnpm applies patches only from the installing project's root. The owner ruled out waiting for
TipTap (2026-12-24), so the patched commands become an extension of our own.

What the patch does:

- Enter (`splitBlock`, `splitListItem`) gives the new block what carries over wherever Enter is
  pressed.
- Changing a block's type (`setNode`, `toggleNode`, `clearNodes`, `toggleList` and its helpers) and
  the typing shortcuts (`textblockTypeInputRule`) keep the block's own id, class and style.
- `toggleList` also changes a list selected as a whole, leaves the lists inside it alone, and doesn't
  join neighbouring lists. The toolbar's list buttons rely on it
  (`client/src/editor/extensions/floatingToolbar/defaultItemsBlock.ts:67-72`).

How: TipTap merges extensions' `addCommands` in order and a later command of the same name wins, and
every caller reaches these commands by name (Enter, Backspace, `toggleNode` to `setNode`, `toggleList`
to `clearNodes`, ListItem's Enter), so all get ours. The input rule is a plain function that Heading
and CodeBlock import, so `SfHeading` and `client/src/editor/extensions/codeBlockExtension.ts` each get
their own rule through `addInputRules`. The extension goes in `client/src/editor/extensions/` and
into `client/src/config/editor/contentExtensions.ts`.

Tried on unpatched core in Chrome and WebKit: making a heading across two blocks kept their ids, typing
`## ` kept the block's id, and TipTap's own Enter and list Enter called ours.

Size: about 430 lines of TipTap's compiled code, so 450–550 lines of TypeScript. Most helpers are
exported (`getSplittedAttributes`, `defaultBlockAt`, `isList`, `findParentNode`, `getNodeType`,
`isNodeActive`, `callOrReturn`, `InputRule`); `ensureMarks`, `joinListBackwards` and the
list-conversion helpers come as copies.

The cost, accepted: a patch fails to apply on an upgrade, so it's noticed; a copy goes stale
silently. The extension's comment names the TipTap version it was taken from, TipTap is pinned
(T-248), and each TipTap upgrade diffs these commands against upstream. The checks that fail without
it: `client/e2e/editor.spec.ts:1357`, `:1429`, `:1466`, `:1503` and `:2897` (30 cases).

Then the patch comes out of `pnpm-workspace.yaml` and `patches/`. Evidence:
`~/cfp-stack-parked/t160-cut/t160-patches.md` and `~/cfp-stack-parked/t160-cut/patches-trial/`.
