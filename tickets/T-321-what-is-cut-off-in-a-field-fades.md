---
id: T-321
name: 'What is cut off in a field fades at the side with more'
epic: Editor
type: feature
state: started
priority:
created: 2026-12-29
completed:
related: [T-077, T-304, T-318, T-338]
---

## Who it's for and the problem

Whoever types in a field. The theme fades a scroll area at a side with more past it, where the app marks it
(`sf-is-overflow-*`): the admin lists, the popovers and the toolbars. Nothing marked a field: a code box or a text field
just cut its words off.

## What it does

- A code box fades at the top, the right and the bottom where there's more, and a text field at either side. The box's
  edge, fill and error line never fade.
- The cursor is kept 60px clear of a code box's fades as it's typed in.
- A text field that's switched off (a decoration's description) is dimmed, as the theme dims what's disabled: before, it
  looked like any other.

## Decisions (owner, 2026-12-30)

- Fields only: what scrolls on a page isn't marked (T-077 has its arrows).
- The theme's own fade, by the classes it already has.
- A text field is a box round its `<input>`, in one component, `SfTextField`.

## How

- **A code field** (`CodeField.vue`): the part typed in is the scroll area, both ways, in the frame that has the edge. The
  line numbers stick to its left as the code goes under them, so nothing fades there.
- **A text field** (`ui/SfTextField.vue`): the box wears `sf-field`, and the `<input>` in it is the scroll area. The Root
  theme has a rule for its hint text there.

## What was tried

- The classes on the field itself: the fade is a mask over all of it, so its edge and fill fade too.
- Only the words, as a gradient cut to the text: in Chrome a field's words stay drawn where they were once it scrolls.
- Marks on the code itself (T-304): it's content, so the editor, the paste notice and the cursor each had to allow for them.

## Limits

- A code box shows no scrollbar, as the app's other scroll areas don't: it scrolls by wheel, touch or keys (owner,
  2026-12-30).
- The Style box is short, so halfway down its fades leave about three of its lines at full strength.
- In Firefox the cursor of a long text field can be in the fade: the browser scrolls a field itself, and keeps the cursor
  only just in sight.
- The code view doesn't fade: its lines scroll inside its coloured box, which would fade too.
- A field for a number, and the page's name in the editor's top bar, are as they were: the name ends in "…".
- A theme that styles a field's hint text and isn't built on Root needs a rule for it in a text field's box too.
- In Safari, what scrolls on a page can't be reached with the Tab key, so a long line of code there needs a mouse or a touch.
