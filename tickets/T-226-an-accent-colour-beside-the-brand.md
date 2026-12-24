---
id: T-226
name: 'An accent colour beside the brand'
epic: 'Theme and classes'
type: feature
state: started
priority:
created: 2026-12-23
completed:
related: [T-192, T-223, T-225, T-230]
---

**Who it's for and the problem.** The spec has one brand colour (`--sf-primary`, its ink and the
text on it), and Root uses it for two jobs: identity (the "primary" variant, a site's logo) and
interaction (links, current, selected and parent items, the targeted line, checkboxes, the switch
when on, the default tint, featured things). In Root they are the same colour, so it never showed.
Lilac (T-192) needs them apart: its brand is deep purple, and the logo looks best in it, while what
a person acts on wants a livelier colour; with one token, a coloured logo and lime-or-violet links
can't both be right. Other systems keep them apart: Primer's accent (links, selected, focus),
Apple's accent or tint colour for controls, Radix Themes' accent colour, Atlassian's brand tokens
kept for brand moments with links and selected their own.

**What it should do (owner, 2026-12-23).** An accent colour in the spec, beside the brand: what
interaction and picking-out are drawn in. The brand stays identity. A theme that doesn't set the
accent gets its brand, so Root and Dark look as they do now.

## Plan (draft 2, 2026-12-23, after review 1)

**Names (approved by the owner, 2026-12-24).** `--sf-accent` (the accent as a fill), `--sf-accent_ink` (its lines
and marks) and `--sf-fg_on_accent` (text on its solid fill), as the colour roles' are named. Not a
colour role: no `sf-variant-accent`, as no author picks "interaction"; it is a colour with a use of
its own, as the text colour is; featured is drawn in it, as the nearest thing to its variant. No
shades (`--sf-accent-1` to `-9`): whether colours need ranges at all is T-225's.

1. **Spec.** The three tokens in the spec's token list, with meanings of their own (intent, not
   look), and their utility classes as every semantic colour has. Their defaults are the spec's,
   not Root's: the accent, its ink and its text default to the brand's (`--sf-primary`,
   `--sf-primary_ink`, `--sf-fg_on_primary`), as every new token comes with a default, worked out
   again wherever a theme starts. So any theme that doesn't set the accent gets its brand, and a
   child that changes only the brand moves the accent with it. colour.md says the brand is identity
   and the accent interaction, and, as for the colour roles, that a theme setting the accent sets
   its text and ink too (an accent alone keeps the brand's text: white on lime is 1.28:1). Its
   "Fill and ink" examples that are Root's own uses (the code editor's focus edge, a switch's knob,
   a tick box) come off the spec page. The glossary gains the accent. A minor release of the spec and
   the platform (`pnpm release minor`, 2.1.0); the theme schema made again; Root's and Lilac's
   `engines` raised to 2.1.0 by hand, as they read the new names.
2. **Root.** Its rules for interaction and picking-out read the accent: links, current, selected,
   parent items, the targeted line, checkboxes and radios (`accent-color`), the switch when on, the
   drag handle, focus inside the code editor, the default colour of a tint and of a colour's text
   ("else the brand's" becomes the accent's), and featured. The "primary" variant and a blockquote's
   border stay the brand. Root sets no accent: the spec's defaults give its brand, so Root and Dark
   look as now. Root's docs change with it; its version is raised. The switch's knob when on: open,
   below.
3. **Somefreq.** The logo stays the brand's ink: the brand's fill can be vivid for the main thing to
   do while its ink, the brand's marks on the page, is what reads on the page. No logo colour of its
   own; a logo on a brand-filled band takes the text on the brand, the logo component's job. The map's "you are here" dot is the accent, as it marks where a person is.
4. **Lilac (T-192).** The brand's fill violet, for the main thing to do; its ink deep purple, so the
   logo is dark. The accent is tried as lime (its text olive, lime mixed with deep purple; its ink
   deep purple, as lime is 1.3:1 on lilac) and as violet, switched in the trial for the owner to
   pick. Lilac's own pressed rule reads the accent (Root's pressed stays its wash), so its
   `second-color` part and its featured rules go.

**The switch's knob when on (owner, 2026-12-23).** Filled with the accent's ink, its icon in the
page's colour: an ink reaches 3:1 on the page, so the page's colour reaches 3:1 on it, whatever the
theme (Root 4.5:1, up from 3.01:1 with the text on the brand's fill; Lilac 8.9:1). Root's knob icon
goes from dark to light: new behaviour.

**The owner's concern (2026-12-23), for the morning.** Will authors use the brand expecting it to
stand out, when a theme makes the accent what stands out most? Do component authors need to know,
or is a theme whose brand doesn't stand out a bad theme? Would a dark brand and a green accent
work? And there are probably many places using the brand that mean the accent.

Answer proposed (not agreed): a component author picks by meaning, never by "what stands out":
the main thing to do is `sf-variant-primary`, something promoted is `sf-variant-featured`, and
current, selected and links are states the theme draws in the accent; no variant or state class
means "accent". A page author does see it: the accent has colour classes (`sf-bg-accent` and the
rest) and the editor's colour picker offers it beside primary, as every semantic colour does, so
picking "accent" for a look moves with the theme like any colour. How loud each looks is the
theme's, and what a theme owes is that its loud primary stands apart from a plain loud button (a
theme whose brand fill is its text colour loses the main action). Lilac keeps a violet brand fill
for that, with a deep purple brand ink for the logo: a dark brand fill would be the plain button's
colour (the trial's `?brand=dark` shows it).

**Decided (2026-12-23, owner: "do what you think").** Lilac's accent is the brand's violet, its
ink the violet itself; lime is Lilac's own `pressed-color` part, a fill only. No Root change for a
colour's text. What follows is why.

**Was open: a light accent's text.** Root makes a colour's text by mixing its fill with the
text colour, so a light accent like lime gives links and current items about 4.0:1 on lilac
(needs 4.5:1); at a 25% mix it passes but reads grey, not lime. The trial's violet accent passes.
For a lime accent, either Root lets a theme give a colour's text its own value (a foundational
change), or links and current items take the accent's ink (deep purple, told apart by the underline
and the lime tint).

Measured on the theme states page (2026-12-23): lime's current, selected and parent items 4.16 to
4.4:1, the text a muddy mauve (`#5f464d`), not olive, and the lime tint barely shows on lilac;
pressed in lime reads well (11.4:1). Violet passes everywhere but Root's known faults (an avatar's
text when current or selected; a parent item's text on a loud fill). An olive made by darkening the
lime in its own hue (`#2b4c00`) reads 4.8:1 on lilac and 4.95:1 on a current tint, but a child
theme can't change Root's coloured-text formula today (docs/themes.md: a rule setting a formula
part is warned, a theme-wide value left out). A third way: accent violet, and lime kept for
pressed alone, as Lilac's own part.

**Decided (owner, 2026-12-24): the logo.** Somefreq's logo reads the brand's ink so it follows the
theme; that's how Somefreq makes its logo, not a rule, and another site colours its logo as it
likes. So the spec says nothing of the logo.

**The app's uses of the brand (checked 2026-12-23).** Right as they are, the main thing to do: the
prompt's Submit, the account's Save and Confirm, the map's Directions. Not the brand, for the owner
to judge, each a small app change of its own:

- The account icon's "signed in" (a state). Done (owner, 2026-12-24): its name and icon follow
  sign-in (Account and the account circle, or Log in and the person), coloured in the accent's ink
  while signed in, as the owner wants it coloured.
- The admin page's three links drawn as loud primary buttons (navigation, not the main action).
  Done (owner, 2026-12-24): plain loud buttons; the page's redesign is T-230.
- The pages list's tags at loudness 2 in primary (labels). Done (owner, 2026-12-24): plain tags;
  Root had never drawn a plain tag at loudness 2, so it now gives one a button's light wash
  (Root 2.134.0), and a plain chip and status too (owner, 2026-12-24).
- The block counter while dragging several blocks, loud primary (a count of what's picked).
  Done (owner, 2026-12-24): loud, in the accent's fill and its text, so it pops.

**Built (2026-12-23, branch t226-accent, not committed).** Plan points 1 to 4: the spec's three
tokens with their defaults, its brand-and-accent section and glossary entry, a minor release
(2.1.0) with its names migration; Root reads the accent for every use listed, the switch's knob
icon in the page's colour, Root 2.133.0; the map's dot; Lilac 0.2.0 with brand violet and ink deep
purple (logo dark), accent violet, lime for pressed alone, its `second-color` part and featured rules gone. The trial on
localhost:5174 switches `?accent=lime|violet` and `?brand=violet|dark`.

**Checks.** The spec's token lists and release checks; the targeted line's check reads the accent's
ink; the theme states page with Root, Dark and Lilac, Root and Dark unchanged.

**Accepted.** Content that names the brand for an interaction look keeps the brand.

**Not here.** Colour ranges (T-225); a logo colour of its own.
