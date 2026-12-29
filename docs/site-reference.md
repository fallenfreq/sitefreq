# Site reference

Everything a site can import from the platform's client, `@sitefreq/client`, by kind: interfaces,
types, values, functions, then components. What each is for, and how a site is put together, is in
[sites.md](sites.md). Each entry is made from its code's own comment, so it says what the editor
shows on hover.

<!-- begin site reference -->

## Interfaces

### ComponentData

A page component: a block page builders can add to a page in the editor.

#### Properties

##### alias

```ts
alias: string
```

Its tag in a page's HTML, with a hyphen (`site-card`).

##### atom?

```ts
atom?: boolean;
```

Edited as one piece, with nothing inside it to edit (TipTap's atom). Without it, false.

##### component

```ts
component: Component
```

The Vue component that draws it; its slot is where the block's content goes.

##### content

```ts
content: string
```

What the block holds, as a TipTap content expression: 'block*' (text typed straight in goes
into a paragraph) or 'inline*'.

##### contentAs?

```ts
contentAs?: "div" | "span" | "p";
```

The element its content sits in. Without it, a `div`.

##### contenteditable?

```ts
contenteditable?: boolean;
```

Whether its content can be typed into in the editor. Without it, true.

##### props

```ts
props: Record<string, PropSpec>
```

Its settings, by name.

##### uuid

```ts
uuid: `${string}-${string}-${string}-${string}-${string}`
```

Its name in saved pages: a UUID, written as RFC 9562 does (lowercase), so it never clashes
with TipTap's own block names or another component's; startup checks it. Make one with
`crypto.randomUUID()`, and never change it.

---

### NavItem

A top-level SiteNav entry: a NavLink, or a group of them that opens as a dropdown. Groups go
one level deep: a site's main nav stays short, and deeper structure belongs to the section
itself.

#### Extends

- [`NavLink`](#navlink)

#### Properties

##### action?

```ts
action?: () => void;
```

What it does when chosen: a command.

###### Returns

`void`

###### Inherited from

[`NavLink`](#navlink).[`action`](#action-1)

##### alwaysShown?

```ts
alwaysShown?: boolean;
```

Stays in the bar at every width instead of moving into the narrow menu.

##### children?

```ts
children?: NavLink[];
```

The group's links: with them, it's a group.

##### icon?

```ts
icon?: string | Component;
```

A Material Symbols name, or a component that draws the icon itself (e.g. one that shows
whether you're signed in). Wrap a component in `markRaw`. For sight only: a screen reader
hears the title alone, so what the icon shows, such as a basket's count, goes in the title
too. A component is hidden by passing it `aria-hidden`, so it needs a single root element,
with Vue's fallthrough attributes left on, as they are by default.

###### Inherited from

[`NavLink`](#navlink).[`icon`](#icon-1)

##### iconOnly?

```ts
iconOnly?: boolean;
```

Shows only the icon in the bar.

##### title

```ts
title: string
```

Its words. Always required: an icon-only item uses them as its name and tooltip.

###### Inherited from

[`NavLink`](#navlink).[`title`](#title-1)

##### to?

```ts
to?: string;
```

The address it goes to, a page's (`/about`) or another site's: a link.

###### Inherited from

[`NavLink`](#navlink).[`to`](#to-1)

---

### NavLink

A link or command in SiteNav. Give it exactly one of `to` or `action`.

#### Extended by

- [`NavItem`](#navitem)

#### Properties

##### action?

```ts
action?: () => void;
```

What it does when chosen: a command.

###### Returns

`void`

##### icon?

```ts
icon?: string | Component;
```

A Material Symbols name, or a component that draws the icon itself (e.g. one that shows
whether you're signed in). Wrap a component in `markRaw`. For sight only: a screen reader
hears the title alone, so what the icon shows, such as a basket's count, goes in the title
too. A component is hidden by passing it `aria-hidden`, so it needs a single root element,
with Vue's fallthrough attributes left on, as they are by default.

##### title

```ts
title: string
```

Its words. Always required: an icon-only item uses them as its name and tooltip.

##### to?

```ts
to?: string;
```

The address it goes to, a page's (`/about`) or another site's: a link.

---

### PropSpec

One setting of a page component, which a page builder sets in the Attributes panel. `enumAttr`
makes one with a fixed list of choices.

#### Properties

##### default

```ts
default: unknown;
```

Its value until the page builder sets one.

##### options?

```ts
options?: readonly unknown[];
```

The values it takes, which the Attributes panel offers as choices.

##### validate?

```ts
validate?: (value) => void;
```

Throws for a value it doesn't take, so the editor refuses a block holding one.

###### Parameters

###### value

`unknown`

###### Returns

`void`

---

### SiteData

The site's saved data, which an admin changes on the Data page: each entry's value, by its id.

#### Properties

##### mainMenu

```ts
mainMenu: {
  children?: {
     icon?: string;
     title: string;
     to: string;
  }[];
  icon?: string;
  title: string;
  to?: string;
}[];
```

The main menu's links and groups, in order, as SiteNav takes them.

###### children?

```ts
children?: {
  icon?: string;
  title: string;
  to: string;
}[];
```

###### icon?

```ts
icon?: string;
```

###### title

```ts
title: string
```

###### to?

```ts
to?: string;
```

##### siteTitle

```ts
siteTitle: string
```

The site's title.

---

### SiteSettings

What a site hands the platform at startup. Each is optional; a change needs a rebuild.

#### Properties

##### brand?

```ts
brand?: Component;
```

The brand in the nav the platform draws when the site gives none. Without it, the site's title,
linking home.

##### components?

```ts
components?: readonly ComponentData[];
```

The site's own page components, after the platform's. Without it, the platform's only.

##### footer?

```ts
footer?: Component;
```

The site's footer. Without it, a BasicFooter with the title.

##### navigation?

```ts
navigation?: Component;
```

The site's nav, in the header. SiteNav draws the account button; a nav of the site's own draws
accountLinks its own way. Without it, a SiteNav with the main menu (useSiteData), the brand, the
account button and the dark mode switch.

##### routes?

```ts
routes?: readonly SiteRoute[];
```

The site's own pages and redirects. Their addresses can't start with a first part the
platform's pages use, nor one the server answers itself (`/trpc`, `/auth`…). One wins over a
made page at the same address. The site's build reads them in Node (docs/sites.md, "Its
settings"). Without it, the platform's only.

## Type Aliases

### PlatformKeybinding

```ts
type PlatformKeybinding =
	| 'Save'
	| 'Undo'
	| 'Redo'
	| 'Select all'
	| 'Bold'
	| 'Italic'
	| 'Underline'
	| 'Strikethrough'
	| 'Inline code'
	| 'Paragraph'
	| 'Heading 1'
	| 'Heading 2'
	| 'Heading 3'
	| 'Quote'
	| 'Code block'
	| 'Numbered list'
	| 'Bullet list'
	| 'Task list'
	| 'Line break'
```

One of the platform's keybindings, by name. They're the editor's: its formatting, on Cmd on a
Mac and Ctrl elsewhere, and Save, on either.

---

### SiteRoute

```ts
type SiteRoute = (RouteRecordSingleView | RouteRecordRedirect) & {
	alias?: never
	children?: never
	path: `/${string}`
}
```

A site's own page or redirect: a Vue Router route record, with one component (`component`) or a
`redirect`.

#### Type Declaration

##### alias?

```ts
alias?: never;
```

None: an old address is a redirect.

##### children?

```ts
children?: never;
```

None: no nested routes.

##### path

```ts
path: `/${string}`
```

Its address, starting with `/`.

## Variables

### accountLinks

```ts
const accountLinks: ComputedRef<NavLink[]>
```

The account links someone sees, following sign-in, as a computed list of NavLinks: "Log in";
or Account, Admin for an admin, and Sign out. SiteNav draws them in its account button, and a
site's own nav can draw them its own way. They decide only what shows: the router and the
server still refuse a protected address visited directly.

---

### signedIn

```ts
const signedIn: ComputedRef<boolean>
```

Whether you're signed in, as a computed ref: false until the server has said
(`whenSignInKnown`), and when your session ends.

---

### trpc

```ts
const trpc: TRPCClient<AppRouter>
```

The platform's calls, from the browser: `trpc.session.get.query()`. A site making its own calls
too uses `createSiteTrpcClient`.

---

### useDarkModeStore

```ts
const useDarkModeStore: StoreDefinition<
	'darkMode',
	Pick<
		{
			dark: ComputedRef<string | undefined>
			isAvailable: ComputedRef<boolean>
			isDarkMode: WritableComputedRef<boolean, boolean>
			isSwitchShown: ComputedRef<boolean>
			light: ComputedRef<string | undefined>
			ownDark: ComputedRef<string | undefined>
			ownLight: ComputedRef<string | undefined>
			start: () => void
			pickOwn(mode, themeClass): void
		},
		never
	>,
	Pick<
		{
			dark: ComputedRef<string | undefined>
			isAvailable: ComputedRef<boolean>
			isDarkMode: WritableComputedRef<boolean, boolean>
			isSwitchShown: ComputedRef<boolean>
			light: ComputedRef<string | undefined>
			ownDark: ComputedRef<string | undefined>
			ownLight: ComputedRef<string | undefined>
			start: () => void
			pickOwn(mode, themeClass): void
		},
		'dark' | 'light' | 'isDarkMode' | 'ownLight' | 'ownDark' | 'isAvailable' | 'isSwitchShown'
	>,
	Pick<
		{
			dark: ComputedRef<string | undefined>
			isAvailable: ComputedRef<boolean>
			isDarkMode: WritableComputedRef<boolean, boolean>
			isSwitchShown: ComputedRef<boolean>
			light: ComputedRef<string | undefined>
			ownDark: ComputedRef<string | undefined>
			ownLight: ComputedRef<string | undefined>
			start: () => void
			pickOwn(mode, themeClass): void
		},
		'pickOwn' | 'start'
	>
>
```

Whether the page is light or dark, as a Pinia store: `isDarkMode` reads it and, set, changes it,
as DarkModeSwitch does, and the browser remembers it. Until then it's as the device asks. It
changes between the site's light and dark themes, which an admin picks on the themes page, or the
person's own (`pickOwn`); with no dark one the page is light whatever was asked for, so
what follows the store needs no check of its own.

---

### usePageThemesStore

```ts
const usePageThemesStore: StoreDefinition<
	'pageThemes',
	Pick<
		{
			dark: ComputedRef<string | undefined>
			drawn: ShallowRef<
				| {
						dark: string | undefined
						isPreview: boolean
						light: string | undefined
						on: readonly string[]
				  }
				| undefined,
				| {
						dark: string | undefined
						isPreview: boolean
						light: string | undefined
						on: readonly string[]
				  }
				| undefined
			>
			isThemeOn: (themeClass) => boolean
		},
		'drawn'
	>,
	Pick<
		{
			dark: ComputedRef<string | undefined>
			drawn: ShallowRef<
				| {
						dark: string | undefined
						isPreview: boolean
						light: string | undefined
						on: readonly string[]
				  }
				| undefined,
				| {
						dark: string | undefined
						isPreview: boolean
						light: string | undefined
						on: readonly string[]
				  }
				| undefined
			>
			isThemeOn: (themeClass) => boolean
		},
		'dark'
	>,
	Pick<
		{
			dark: ComputedRef<string | undefined>
			drawn: ShallowRef<
				| {
						dark: string | undefined
						isPreview: boolean
						light: string | undefined
						on: readonly string[]
				  }
				| undefined,
				| {
						dark: string | undefined
						isPreview: boolean
						light: string | undefined
						on: readonly string[]
				  }
				| undefined
			>
			isThemeOn: (themeClass) => boolean
		},
		'isThemeOn'
	>
>
```

Which themes are on in the page as it's drawn, an admin's unpublished changes included, as a Pinia
store. For what relies on a theme: `isThemeOn('theme-dark')`, by the theme's class. It holds
nothing else about themes than which are on, and which two of them are the light and the dark one.

## Functions

### addKeybinding()

```ts
function addKeybinding(keys, run, options?): void
```

A keybinding for the whole app, added at startup: `addKeybinding('Ctrl+Shift+K', go)`.

The keys are Ctrl or Cmd, with Shift or Alt if wanted, then a letter or digit as printed on the
key, a symbol the keyboard types without Shift or Alt (`Ctrl+/`), or another key by the browser's
name for it (`Ctrl+ArrowUp`; `event.key`). Ctrl and Cmd are different keys: for both, add both.
Startup refuses keys without either, Shift with a symbol, and the same keys twice.

It wins over the platform's keybinding on the same keys, and the browser's. While the site is
being developed, a message says when it takes over one of the platform's.

#### Parameters

##### keys

`string`

The keys, as `Ctrl+Shift+K`.

##### run

() => `void`

What they do.

##### options?

What it replaces.

###### replacesPlatformKeybinding?

[`PlatformKeybinding`](#platformkeybinding)

The platform's keybinding it's meant to replace, such
as `Save`, so the message isn't shown.

#### Returns

`void`

---

### createSiteTrpcClient()

```ts
function createSiteTrpcClient<SiteCalls>(): TRPCClient<JoinedCalls<SiteCalls>>
```

A site's way to make its own calls, and the platform's, from the browser: the site's server
joins them (`createSiteServer`'s `calls`), and this names them the same way, from their type:
`createSiteTrpcClient<typeof testSiteCalls>()`.

#### Type Parameters

##### SiteCalls

`SiteCalls` _extends_ `AnyRouter`

#### Returns

`TRPCClient`\<`JoinedCalls`\<`SiteCalls`\>\>

---

### enumAttr()

```ts
function enumAttr<T>(defaultValue, options): PropSpec
```

A page component's setting with a fixed list of choices: `enumAttr('start', ['start', 'end'])`.
The Attributes panel offers them, and the editor refuses any other value.

#### Type Parameters

##### T

`T`

#### Parameters

##### defaultValue

`T`

##### options

readonly `T`[]

#### Returns

[`PropSpec`](#propspec)

---

### hasRole()

```ts
function hasRole(role): boolean
```

Whether you're signed in with a role (`admin`). It reads what the server has said, so in a
computed or a template it follows sign-in as `signedIn` does.

#### Parameters

##### role

`string`

#### Returns

`boolean`

---

### notify()

```ts
function notify(options): () => void
```

Shows a message that goes by itself. The same message again, while it's on screen, counts on
that toast and starts its time again. Returns what closes it, for a message that stops being
true.

#### Parameters

##### options

The message.

###### action?

\{
`label`: `string`;
`onClick`: () => `void`;
\}

A button that does what the message offers: its words (`label`) and what
it does (`onClick`).

###### action.label

`string`

###### action.onClick

() => `void`

###### duration?

`number` = `...`

How long it shows, in ms; 0 keeps it until closed. Without it, 10 s for
an error, else 5 s.

###### message

`string`

Its words.

###### variant?

`"danger"` \| `"warning"` \| `"success"` \| `"info"`

What kind of message it is: `danger` (an error), `warning`, `success` or
`info`.

#### Returns

() => `void`

---

### showConfirm()

```ts
function showConfirm(message, options?): Promise<boolean>
```

Ask a yes/no question, e.g. before deleting. The OK button is marked as danger. Resolves true
for OK, false when cancelled.

#### Parameters

##### message

`string`

The question.

##### options?

How to ask.

###### okText?

`string` = `'OK'`

The OK button's words (`Delete`).

#### Returns

`Promise`\<`boolean`\>

---

### showPrompt()

```ts
function showPrompt(message, transform?): Promise<string | null>
```

Ask for text. Resolves null when cancelled.

#### Parameters

##### message

`string`

The question.

##### transform?

(`value`) => `string`

Rewrites the text as it's typed (`(value) => value.toLowerCase()`).

#### Returns

`Promise`\<`string` \| `null`\>

---

### signIn()

```ts
function signIn(returnTo, options?): void
```

Leaves the page to sign in, then comes back.

#### Parameters

##### returnTo

`string`

The address to come back to.

##### options?

How to sign in.

###### recent?

`boolean` = `false`

You prove who you are again unless you did in the last few minutes
(before a sensitive change).

#### Returns

`void`

---

### signOut()

```ts
function signOut(): void
```

Signs out here and at the provider, then home. A form, so it's a page load our server answers.

#### Returns

`void`

---

### useSiteData()

```ts
function useSiteData(): Readonly<SiteData>
```

The site's saved data, which an admin changes on the Data page (docs/sites.md, "Its saved data"),
in a component's setup. It follows changes, so read it where it's used: `siteData.siteTitle` in a
template or a computed.

#### Returns

`Readonly`\<[`SiteData`](#sitedata)\>

---

### whenSignInKnown()

```ts
function whenSignInKnown(): Promise<boolean>
```

Settles once the server has said whether you're signed in: one question, asked at startup,
and again by the next page that needs it if that one failed. Never rejects; false if there was
no answer, which isn't the same as signed out (a page that needs sign-in mustn't send you round
to sign in again and again).

#### Returns

`Promise`\<`boolean`\>

## Components

An optional prop's type is shown without `undefined`. Whether it also takes `undefined` passed on purpose (`:size="undefined"`) isn't shown, as Vue's component tool doesn't report it: the component's own declaration says, and the type check refuses it where it can't.

### BasicFooter

A plain footer: the site's copyright line, then what the site puts in it.

**Props**

- `title` (`string`, required): The site's name, in the copyright line: `useSiteData().siteTitle`.

**Slots**

- `default`: Links and switches, in a row under the copyright line.

---

### DarkModeSwitch

A switch between the site's light and dark themes, for a site's nav or footer. An admin picks the
two on the themes page, and the browser remembers which was chosen. On a site with no dark theme
visitors see no switch, and an admin one that can't be pressed, which says why. A right click on
it opens a list where anyone picks a light and a dark theme of their own, which their browser
remembers.

---

### SfButton

The button, which the theme draws. Other attributes, listeners and classes go to the button
itself. Its type is "button" unless it says otherwise, so it never submits a form by accident.

**Props**

- `loudness` (`1 | 2 | 3`, optional): How much attention it asks for, from 1 (the least) to 3 (the most, a screen's main action).
  No loudness means the theme's plain button.
- `variant` (`"featured" | "primary" | "danger" | "warning" | "success" | "info" | "alt-1"`, optional): Its role, which the theme shows: danger for one that destroys something, and so on.
- `size` (`"2xs" | "xs" | "sm" | "md" | "lg" | "xl"`, optional): Its size. No size means the theme's normal button size.
- `current` (`boolean`, optional, default `false`): Marks it as the current one of a set (the block you're in, the open tab, the selected type);
  screen readers hear it as current. Something that's on is `pressed`.
- `pressed` (`boolean`, optional): Makes it a toggle: true is on, false is off, and screen readers hear which. It shows on like
  `current`. Leave it out for a button that isn't a toggle.
- `loading` (`boolean`, optional, default `false`): Waiting on its action: shows as busy and can't be pressed again, and screen readers hear
  "Loading". The click (mouse, touch, Enter, Space, a form submitting) is stopped before any
  handler runs; handlers on other events (mousedown, keydown) are yours to guard. It stays
  focusable while busy, even with `disabled` set, as a disabled button drops focus.
- `disabled` (`boolean`, optional, default `false`): Can't be pressed.
- `type` (`"button" | "submit" | "reset"`, optional, default `"button"`): What it does in a form: "submit" submits the form it sits in. HTML's own default is "submit";
  this one's is "button".

**Slots**

- `default`: Its words, and an icon if it has one.

---

### SfChip

A chip: a small button standing for something a person entered, picked or can act on.

**Props**

- `size` (`"2xs" | "xs" | "sm" | "md" | "lg" | "xl"`, optional): Its size, from the tightest to the largest. No size means the theme's normal chip size.
- `current` (`boolean`, optional): Marks it as the one that's on right now, of a set.
- `pressed` (`boolean`, optional): Makes it a toggle (a filter that's on or off); screen readers hear which. Shows on like
  `current`. Leave it out for a chip that isn't a toggle.
- `selected` (`boolean`, optional): Marks it as the option a setting is set to, out of several.
- `hover` (`boolean`, optional, default `true`): Shows when the pointer is over it. False for a chip that does nothing when pressed.
- `disabled` (`boolean`, optional): Can't be pressed; drops `hover`, like SfButton.

**Slots**

- `default`: Its words.

---

### SfIconButton

A button showing only an icon, with a tooltip that is also its name for screen readers. It
takes SfButton's props too (`loudness`, `disabled`…), which go to the button.

**Props**

- `icon` (`"check" | "edit" | "settings" | "plus" | "arrow-left" | "three-dot" | "drag-handle" | "x" | "spinner" | "trash" | "eye" | "eye-off" | "chevron-down"`, required): The icon it shows.
- `tooltip` (`string`, required): What it does, in a few words: its tooltip, and its name for screen readers.
- `size` (`"2xs" | "xs" | "sm" | "md" | "lg" | "xl"`, optional, default `"xs"`): Its size, as SfButton's.

---

### SfPageShell

A page's frame: its title with its actions in a row, which wraps when they don't fit, then the
page. With no title, header or actions, the row is left out. It's the page's inset, its side
margins, unless it sits in a side nav, which gives them: there it's one side of the page, not
the page, and stacks its parts without margins of its own.

**Props**

- `title` (`string`, optional): The page's title, as its heading.

**Slots**

- `header`: In place of the title, for a page that needs more than words (an avatar).
- `actions`: Buttons for the page, at the row's end.
- `default`: The page.

---

### SfPopover

A box that opens over everything, below what opens it and lined up with its edge, else wherever
it fits, and never taller than the screen: past that, what's in it scrolls, with the theme's
fade where there's more. A button of the site's own opens it, given the `trigger` slot's props;
Esc and a click outside close it (the browser's own popover). Given an `anchor` instead, it's
placed against that element and only `open` opens and closes it, for a box its owner opens and
closes, such as suggestions under a field. Classes given to it go to the box (a size); never a
display class (`sl-stack`), which would show it closed: put the layout inside it.

**Props**

- `anchor` (`{ name: string; element: () => Element | null; }`, optional): What it's placed against, with no trigger of its own: the `anchor-name` the site's CSS
  gives that element, and the element itself, which browsers without anchor positioning
  place it by. Both must be the same element.
- `align` (`"start" | "end"`, optional, default `"start"`): Which edge of the trigger (or the anchor) it lines up with.
- `closeOnClick` (`boolean`, optional, default `false`): Closes when a link or button in it is pressed, for a menu of actions.
- `maxHeight` (`string`, optional): A CSS length it's never taller than; the screen still wins where it's shorter.
- `open` (`boolean`, optional, default `false`): Whether it's open (`v-model:open`): told of every open and close (the trigger, Esc, a click
  outside) before the box paints, and setting it opens or closes the box.

**Slots**

- `trigger`: The button that opens it, given the slot's props (`v-bind`). Not shown with an `anchor`.
- `default`: What it holds.

**Events**

- `update:open`

---

### SiteNav

A site's main nav. Its items go in as data: links, commands and groups, which open as a
dropdown. When the nav is narrow, every item but the always-shown ones moves into a menu, where
groups expand in place. Filter the list (signed in or not) before passing it. The account button
comes after the items, always: a main nav is where people look for sign-in.

**Props**

- `items` (`NavItem[]`, required): Its links, commands and groups, in order.
- `label` (`string`, optional, default `"Main"`): The name screen readers announce for the nav.

**Slots**

- `brand`: The site's name or logo, at the start.
- `end`: Anything after the links and the account button, such as a DarkModeSwitch.

---

### StackableSheet

A panel that slides in over the page: up from the bottom on a narrow screen, in from the right
on a wide one, with a close button at its top. The page behind it stays usable. The page using
it decides when it shows (`open`) and closes it on `close`, which Escape on the sheet sends too.

**Props**

- `mobileHeight` (`string`, required): Its height on a narrow screen, as a CSS length (`85%`).
- `desktopWidth` (`string`, required): Its width on a wide screen, as a CSS length (`50%`).
- `open` (`boolean`, required): Whether it shows.
- `label` (`string`, optional): The sheet's name, e.g. the title of what it shows: a small line in the top row, and what
  screen readers announce.

**Slots**

- `default`: What it shows, scrolling inside it.

**Events**

- `close`

<!-- end site reference -->
