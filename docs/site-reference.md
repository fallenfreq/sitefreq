# Site reference

Everything a site can import from the platform's client, `@sitefreq/client`, grouped by what it's
for. How a site is put together is in [sites.md](sites.md). Each entry is made from its code's own
comment, so it says what the editor shows on hover.

<!-- begin site reference -->

## Startup and settings

### `createSiteApp`

```ts
function createSiteApp(settings: SiteSettings = {}): App
```

Starts the platform with the site's settings and returns the Vue app for the site to mount.

### `SiteRoute`

A site's own page or redirect: a Vue Router route record, with one component (`component`) or a
`redirect`, and a `path` starting with `/`. No nested routes and no extra addresses: an old address
is a redirect.

### `SiteSettings`

What a site hands the platform at startup. Each is optional; a change needs a rebuild.

**Fields**

- `title` (`string`, optional): The browser tab's title, and the site's name. Pages don't set their
  own. Without it, "My site".
- `components` (`readonly ComponentData[]`, optional): The site's own page components, after the
  platform's. Without it, the platform's only.
- `routes` (`readonly SiteRoute[]`, optional): The site's own pages and redirects. Their addresses
  can't start with a first part the platform's pages use. Without it, the platform's only.
- `navigation` (`Component`, optional): The site's nav, in the header. SiteNav draws the account
  button; a nav of the site's own draws accountLinks its own way. Without it, a SiteNav with no
  links, only the brand and the account button.
- `brand` (`Component`, optional): The brand in the nav the platform draws when the site gives none.
  Without it, the title, linking home.
- `footer` (`Component`, optional): The site's footer. Without it, a BasicFooter with the title.

### `StartedSiteSettings`

The settings the site started with, the title filled in when it gave none. Fixed once the app
starts, as they come from the site's code, so not reactive.

### `useSiteSettings`

```ts
function useSiteSettings(): StartedSiteSettings
```

The site's settings, in a component's setup: the page frame's, or a site's own (its footer names the
site by the title).

## Page components

### `ComponentData`

A page component: a block page builders can add to a page in the editor.

**Fields**

- `uuid` (`` `${string}-${string}-${string}-${string}-${string}` ``, required): Its name in saved
  pages: a UUID, written as RFC 9562 does (lowercase), so it never clashes with TipTap's own block
  names or another component's; startup checks it. Make one with `crypto.randomUUID()`, and never
  change it.
- `alias` (`string`, required): Its tag in a page's HTML, with a hyphen (`site-card`).
- `component` (`Component`, required): The Vue component that draws it; its slot is where the
  block's content goes.
- `props` (`Record<string, PropSpec>`, required): Its settings, by name.
- `content` (`string`, required): What the block holds, as a TipTap content expression: 'block*'
  (text typed straight in goes into a paragraph) or 'inline*'.
- `atom` (`boolean`, optional): Edited as one piece, with nothing inside it to edit (TipTap's atom).
  Without it, false.
- `contenteditable` (`boolean`, optional): Whether its content can be typed into in the editor.
  Without it, true.
- `contentAs` (`'div' | 'span' | 'p'`, optional): The element its content sits in. Without it, a
  `div`.

### `enumAttr`

```ts
function enumAttr<T>(
	defaultValue: T,
	options: readonly T[],
): { default: T; options: readonly T[]; validate: (value: unknown) => void }
```

A page component's setting with a fixed list of choices: `enumAttr('start', ['start', 'end'])`. The
Attributes panel offers them, and the editor refuses any other value.

### `PropSpec`

One setting of a page component, which a page builder sets in the Attributes panel. `enumAttr` makes
one with a fixed list of choices.

**Fields**

- `default` (`unknown`, required): Its value until the page builder sets one.
- `options` (`readonly unknown[]`, optional): The values it takes, which the Attributes panel offers
  as choices.
- `validate` (`(value: unknown) => void`, optional): Throws for a value it doesn't take, so the
  editor refuses a block holding one.

## Nav and signing in

### `accountLinks`

The account links someone sees, following sign-in, as a computed list of NavLinks: "Log in"; or
Account, Admin for an admin, and Sign out. SiteNav draws them in its account button, and a site's
own nav can draw them its own way. They decide only what shows: the router and the server still
refuse a protected address visited directly.

### `hasRole`

```ts
function hasRole(role: string): boolean
```

Whether you're signed in with a role (`admin`). It reads what the server has said, so in a computed
or a template it follows sign-in as `signedIn` does.

### `NavItem`

A top-level SiteNav entry: a NavLink, or a group of them that opens as a dropdown. Groups go one
level deep: a site's main nav stays short, and deeper structure belongs to the section itself.

**Fields**

- `children` (`NavLink[]`, optional): The group's links: with them, it's a group.
- `alwaysShown` (`boolean`, optional): Stays in the bar at every width instead of moving into the
  narrow menu.
- `iconOnly` (`boolean`, optional): Shows only the icon in the bar.

And the fields of `NavLink`.

### `NavLink`

A link or command in SiteNav. Give it exactly one of `to` or `action`.

**Fields**

- `title` (`string`, required): Its words. Always required: an icon-only item uses them as its name
  and tooltip.
- `icon` (`string | Component`, optional): A Material Symbols name, or a component that draws the
  icon itself (e.g. one that shows whether you're signed in). Wrap a component in `markRaw`.
- `to` (`string`, optional): The address it goes to: a link.
- `action` (`() => void`, optional): What it does when chosen: a command.

### `signedIn`

Whether you're signed in, as a computed ref: false until the server has said (`whenSignInKnown`),
and when your session ends.

### `signIn`

```ts
function signIn(returnTo: string, { recent = false } = {}): void
```

Leaves the page to sign in, then comes back to `returnTo`. `recent`: you prove who you are again
unless you did in the last few minutes (before a sensitive change).

### `signOut`

```ts
function signOut(): void
```

Signs out here and at the provider, then home. A form, so it's a page load our server answers.

### `SiteNav`

A site's main nav. Its items go in as data: links, commands and groups, which open as a dropdown.
When the nav is narrow, every item but the always-shown ones moves into a menu, where groups expand
in place. Filter the list (signed in or not) before passing it. The account button comes after the
items, always: a main nav is where people look for sign-in.

**Props**

- `items` (`NavItem[]`, required): Its links, commands and groups, in order.
- `label` (`string`, optional, default `"Main"`): The name screen readers announce for the nav.

**Slots**

- `brand`: The site's name or logo, at the start.
- `end`: Anything after the links and the account button, such as a DarkModeSwitch.

### `whenSignInKnown`

```ts
function whenSignInKnown(): Promise<boolean>
```

Settles once the server has said whether you're signed in: one question, asked at startup, and again
by the next page that needs it if that one failed. Never rejects; false if there was no answer,
which isn't the same as signed out (a page that needs sign-in mustn't send you round to sign in
again and again).

## Parts to draw

### `BasicFooter`

A plain footer: the site's copyright line, then what the site puts in it.

**Props**

- `title` (`string`, required): The site's name, in the copyright line: `useSiteSettings().title`.

**Slots**

- `default`: Links and switches, in a row under the copyright line.

### `DarkModeSwitch`

A switch between the light and dark themes, for a site's nav or footer.

### `SfButton`

The button, which the theme draws. Other attributes, listeners and classes go to the button itself.
Its type is "button" unless it says otherwise, so it never submits a form by accident.

**Props**

- `loudness` (`1 | 2 | 3`, optional): How much attention it asks for, from 1 (the least) to 3 (the
  most, a screen's main action). No loudness means the theme's plain button.
- `variant` (`"featured" | "primary" | "danger" | "warning" | "success" | "info" | "alt-1"`,
  optional): Its role, which the theme shows: danger for one that destroys something, and so on.
- `size` (`"2xs" | "xs" | "sm" | "md" | "lg" | "xl"`, optional): Its size. No size means the theme's
  normal button size.
- `current` (`boolean`, optional, default `false`): Marks it as the current one of a set (the block
  you're in, the open tab, the selected type); screen readers hear it as current. Something that's
  on is `pressed`.
- `pressed` (`boolean`, optional): Makes it a toggle: true is on, false is off, and screen readers
  hear which. It shows on like `current`. Leave it out for a button that isn't a toggle.
- `loading` (`boolean`, optional, default `false`): Waiting on its action: shows as busy and can't
  be pressed again, and screen readers hear "Loading". The click (mouse, touch, Enter, Space, a form
  submitting) is stopped before any handler runs; handlers on other events (mousedown, keydown) are
  yours to guard. It stays focusable while busy, even with `disabled` set, as a disabled button
  drops focus.
- `disabled` (`boolean`, optional, default `false`): Can't be pressed.
- `type` (`"button" | "submit" | "reset"`, optional, default `"button"`): What it does in a form:
  "submit" submits the form it sits in. HTML's own default is "submit"; this one's is "button".

**Slots**

- `default`: Its words, and an icon if it has one.

### `SfChip`

A chip: a small button standing for something a person entered, picked or can act on.

**Props**

- `size` (`"2xs" | "xs" | "sm" | "md" | "lg" | "xl"`, optional): Its size, from the tightest to the
  largest. No size means the theme's normal chip size.
- `current` (`boolean`, optional): Marks it as the one that's on right now, of a set.
- `pressed` (`boolean`, optional): Makes it a toggle (a filter that's on or off); screen readers
  hear which. Shows on like `current`. Leave it out for a chip that isn't a toggle.
- `selected` (`boolean`, optional): Marks it as the option a setting is set to, out of several.
- `hover` (`boolean`, optional, default `true`): Shows when the pointer is over it. False for a chip
  that does nothing when pressed.
- `disabled` (`boolean`, optional): Can't be pressed; drops `hover`, like SfButton.

**Slots**

- `default`: Its words.

### `SfIconButton`

A button showing only an icon, with a tooltip that is also its name for screen readers. It takes
SfButton's props too (`loudness`, `disabled`…), which go to the button.

**Props**

- `icon`
  (`"check" | "edit" | "settings" | "plus" | "arrow-left" | "three-dot" | "drag-handle" | "x" | "spinner" | "trash" | "eye" | "eye-off" | "chevron-down"`,
  required): The icon it shows.
- `tooltip` (`string`, required): What it does, in a few words: its tooltip, and its name for screen
  readers.
- `size` (`"2xs" | "xs" | "sm" | "md" | "lg" | "xl"`, optional, default `"xs"`): Its size, as
  SfButton's.

### `SfPageShell`

A page's frame: its title with its actions in a row, which wraps when they don't fit, then the page.
With no title, header or actions, the row is left out.

**Props**

- `title` (`string`, optional): The page's title, as its heading.

**Slots**

- `header`: In place of the title, for a page that needs more than words (an avatar).
- `actions`: Buttons for the page, at the row's end.
- `default`: The page.

### `StackableSheet`

A panel that slides in over the page: up from the bottom on a narrow screen, in from the right on a
wide one, with a close button at its top. The page behind it stays usable. The page using it decides
when it shows (`open`) and closes it on `close`; Escape on the sheet closes it too.

**Props**

- `mobileHeight` (`string`, required): Its height on a narrow screen, as a CSS length (`85%`).
- `desktopWidth` (`string`, required): Its width on a wide screen, as a CSS length (`50%`).
- `open` (`boolean`, required): Whether it shows.
- `label` (`string`, optional): The sheet's name, e.g. the title of what it shows: a small line in
  the top row, and what screen readers announce.

**Slots**

- `default`: What it shows, scrolling inside it.

**Events**

- `close`

## Asking and telling

### `notify`

```ts
function notify({
	message,
	variant,
	duration = variant === 'danger' ? 10000 : 5000,
	action,
}: {
	message: string
	variant?: ToastVariant | undefined
	duration?: number
	action?: Toast['action']
}): () => void
```

Shows a message for `duration` ms (0 keeps it until closed): by default an error 10 s, else 5 s.
`variant` is what kind of message it is: `danger` (an error), `warning`, `success` or `info`.
`action` is a button that does what the message offers: `{ label, onClick }`, its words and what it
does. The same message again, while it's on screen, counts on that toast and starts its time again.
Returns what closes it, for a message that stops being true.

### `showConfirm`

```ts
function showConfirm(message: string, { okText = 'OK' } = {}): Promise<boolean>
```

Ask a yes/no question, e.g. before deleting. The OK button is marked as danger.

### `showPrompt`

```ts
function showPrompt(message: string, transform?: (value: string) => string): Promise<string | null>
```

Ask for text. Resolves null when cancelled.

## The API

### `createSiteTrpcClient`

```ts
function createSiteTrpcClient<SiteCalls extends AnyRouter>(): TRPCClient<JoinedCalls<SiteCalls>>
```

A site's way to make its own calls, and the platform's, from the browser: the site's server joins
them (`createSiteServer`'s `calls`), and this names them the same way, from their type:
`createSiteTrpcClient<typeof somefreqCalls>()`.

### `trpc`

The platform's calls, from the browser: `trpc.session.get.query()`. A site making its own calls too
uses `createSiteTrpcClient`.

## Keys and dark mode

### `addKeyCombo`

```ts
function addKeyCombo(keyCombo: string, func: () => void): void
```

A keyboard shortcut for the whole app, added once at startup: `addKeyCombo('Ctrl+Shift+K', go)`. The
combo is its modifiers in the order Cmd, Ctrl, Shift, Alt, each followed by `+`, then the key as the
browser names it (`event.key`: `K` with Shift held). A combo already added keeps its first function.

### `useDarkModeStore`

Which theme the page shows, light or dark, as a Pinia store: `isDarkMode` reads it and, set, changes
it, as DarkModeSwitch does. It starts from the device's setting.

<!-- end site reference -->
