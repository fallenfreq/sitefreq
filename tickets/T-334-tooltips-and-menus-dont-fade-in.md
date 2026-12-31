---
id: T-334
name: Tooltips and menus don't fade in
epic: Theme and classes
type: bug
state: done
priority:
created: 2026-12-30
completed: 2026-12-30
related: [T-016, T-330]
---

## What happens

In Chrome, a tooltip (an HTML popover the app opens from code) shows at once when it opens: the
theme's fade-in never runs. It fades out as it closes. Since T-016 (Sitefreq 0.7.0). A menu
opened by a person pressing its button was never affected: the browser lets Vue write its classes
between `beforetoggle` and showing it. One the app opens from code is, as a tooltip.

The browser works out a popover's look inside `showPopover()` itself, after `beforetoggle`. The
popover takes `sf-is-entering` through its template, which Vue writes a moment later (about 3 ms),
so it is first drawn without the class, fully shown. The class then arriving starts a fade _out_,
and taking it off a frame later cancels that. Proved on a bare popover: the class added within
`beforetoggle` fades it in; added a microtask later, it doesn't.

The coming-and-going check didn't catch it: it reads which classes the menu wore, not what it drew.

## What should happen

A popover, however it's opened, is first drawn wearing `sf-is-entering`, so the theme's transition runs as it comes
off: under Root, a tooltip or menu fades in over 0.2 s.

## How to see it

Chrome, Root theme: hover a tooltip (Log in on the test site's home page). Its opacity is 1 in its
first frame, with a transition already running.
