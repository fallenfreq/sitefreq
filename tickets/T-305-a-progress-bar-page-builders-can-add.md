---
id: T-305
name: 'A progress bar page builders can add'
epic: Component blocks
type: idea
state: done
priority:
created: 2026-12-28
completed: 2026-12-31
related: [T-003, T-302]
---

**A bar on a page that shows how much of something is done or used,** such as a fundraising target or
places left (the owner's idea, 2026-12-28). T-302 makes the component for uploads and picture storage.

To settle: its settings (a number, a most, a label), and how a page builder writes them. Once it's in
saved pages it can't be taken out.

## Agreed (owner, 2026-12-30)

- **The same component as the upload bar** (`SfProgressBar`), registered as the block `progress-bar`.
- **It gets `max`**, 100 unless given, so a total from saved data shows as it is: `value="{{raised}}" max="5000"`.
  The app's own bars pass none and stay as they were. A `max` of 0 or less is refused where settings are
  checked (`@exclusiveMinimum 0`): the editor marks it, and the bar uses 100.
- **`label` stays required**, as a bar is announced by it; one without it isn't shown to visitors (T-003).
- **It's announced as a progress bar**, as the upload bar is, not as a meter.
- **It has a width of its own, 10em, as the browser's `<progress>` has.** Without one, in a box as wide as what's in
  it (a Cover, a cluster), it was 2px wide (measured).
- **Accepted limit, as `<progress>` has it:** a bar is never narrower than 10em, so side-by-side columns too narrow for
  it are pushed wider (measured: three columns on a 390px phone run off its side). A layout collapses its columns on a
  phone for that.
