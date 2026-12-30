// The platform's types as a site meets them, checked with the site's type check (T-251): what a
// site hands the platform is refused when it's wrong, and what the platform hands back isn't
// `any`. A site's own code shows neither: a shipped type that goes loose quietly becomes `any`
// with library type files skipped, a site's standard. The accepted limits are T-251's.
import {
	addKeybinding,
	enumAttr,
	trpc,
	useSiteData,
	type ComponentData,
	type NavItem,
	type SiteSettings,
} from '@sitefreq/client'
import { startSite } from '@sitefreq/client/start'
import { expectTypeOf } from 'expect-type'
import { trpc as siteTrpc } from './trpc'

// What a site hands the platform.

// @ts-expect-error The nav is a block of a page frame's, not a setting.
export const navigation: SiteSettings = { navigation: 42 }
// @ts-expect-error The title is saved data, not a setting.
export const title: SiteSettings = { title: 'Test site' }
// @ts-expect-error A route has a path.
export const routes: SiteSettings = { routes: [{ component: {} }] }
export const component: ComponentData = {
	uuid: '3d8f2b6a-7c1e-4f5a-9b2d-8e6c4a1f0b73',
	alias: 'test-note',
	component: {},
	props: {},
	// @ts-expect-error A component's content is ProseMirror's content expression.
	content: 1,
}
// @ts-expect-error The default is of the choices' type.
enumAttr(1, ['plain', 'loud'] as const)
// @ts-expect-error A site's settings.
startSite('Test site')
// @ts-expect-error The keys are written out.
addKeybinding(['Ctrl', 'S'], () => undefined)

// What the platform hands back.

expectTypeOf(startSite).returns.not.toBeAny()
expectTypeOf(enumAttr).returns.not.toBeAny()
expectTypeOf(useSiteData).returns.not.toBeAny()
// The main menu goes to SiteNav as it is.
expectTypeOf(useSiteData().mainMenu).toExtend<readonly NavItem[]>()
expectTypeOf(useSiteData().mainMenu).items.not.toBeAny()
expectTypeOf(trpc).not.toBeAny()
expectTypeOf<Awaited<ReturnType<typeof trpc.session.get.query>>>().not.toBeAny()
// The site's call helper names its own calls and the platform's, typed from its server's list.
expectTypeOf<Awaited<ReturnType<typeof siteTrpc.testSite.notes.list.query>>>().not.toBeAny()
expectTypeOf<Awaited<ReturnType<typeof siteTrpc.session.get.query>>>().not.toBeAny()
