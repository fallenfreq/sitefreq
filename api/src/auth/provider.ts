// The sign-in provider as the rest of the app sees it, in our terms (docs/auth.md, "The provider
// boundary"). Only its adapter knows which provider it is: another provider is another adapter
// meeting this contract, chosen in auth/index.ts.

import { z } from 'zod'

/** Who signed in. */
export interface SignedInUser extends CurrentUser {
	/** The provider's id for the user. */
	subject: string
	/** When the user last proved who they are at the provider, which may be before this sign-in. */
	authTime: Date | null
	/** The provider's own session, for being told when it ends (back-channel sign-out, later). */
	providerSessionId: string | null
}

/** What can change about a user while they're signed in. */
export interface CurrentUser {
	name: string | null
	email: string | null
	/** Our roles, such as `admin`. */
	roles: string[]
}

/** The provider's tokens. Only our server holds them. */
export interface ProviderTokens {
	accessToken: string
	accessTokenExpiresAt: Date
	refreshToken: string | null
	idToken: string | null
}

/** What finishing a sign-in checks. Kept with us meanwhile; only the provider reads it. */
export type SignInChecks = Readonly<Record<string, string>>

export interface SignInStart {
	/** Where to send the browser. */
	address: string
	/** Names this sign-in: it comes back as the callback's `state` parameter (OAuth 2.0). */
	state: string
	checks: SignInChecks
}

/** The provider no longer accepts the token: the session is over. */
export type Refused = 'refused'

export interface IdentityProvider {
	/**
	 * A sign-in that comes back to `callback`. With `maxAgeSeconds`, the user proves who they are
	 * again unless they did within that time.
	 */
	startSignIn: (callback: string, options?: { maxAgeSeconds?: number }) => Promise<SignInStart>
	/** Finishes sign-in at the address the provider sent the browser back to. */
	finishSignIn: (
		callback: URL,
		checks: SignInChecks,
	) => Promise<{ user: SignedInUser; tokens: ProviderTokens }>
	/** New tokens. Throws if the provider can't be reached. */
	refresh: (refreshToken: string) => Promise<ProviderTokens | Refused>
	/** The user as the provider knows them now. Throws if the provider can't be reached. */
	currentUser: (accessToken: string, subject: string) => Promise<CurrentUser | Refused>
	/** Ends a refresh token at the provider. */
	revoke: (refreshToken: string) => Promise<void>
	/** Where to send the browser to end its session at the provider, coming back to `returnTo`. */
	signOutAddress: (idToken: string | null, returnTo: string) => Promise<string>
}

/** The genders a profile can hold. */
export const gender = z.enum(['female', 'male', 'diverse'])
export type Gender = z.infer<typeof gender>

/** Your account at the provider. */
export interface AccountProfile {
	/** The provider's id for you. */
	userId: string
	username: string
	firstName: string
	lastName: string
	displayName: string
	nickname: string
	/** A language code such as `en`; empty when not set. */
	language: string
	gender: Gender | null
	email: string
	emailVerified: boolean
}

/** The profile's fields that changed; the others stay as they're saved. */
export type ProfileChanges = Partial<
	Pick<
		AccountProfile,
		'firstName' | 'lastName' | 'displayName' | 'nickname' | 'language' | 'gender'
	>
>

/** How the provider answered a change: done, or refused (it didn't accept the input). */
export type AccountChange = 'done' | 'refused'

/**
 * Your own account, changed through our server with your session's token. Made for one signed-in
 * user, so no method takes a user id (docs/auth.md, "Adding account features"). Each throws if the
 * provider can't be reached.
 */
export interface AccountProvider {
	profile: () => Promise<AccountProfile>
	updateProfile: (changes: ProfileChanges) => Promise<AccountChange>
	/** Changes the email at once and sends a code to the new address, to verify it. */
	changeEmail: (email: string) => Promise<AccountChange>
	resendEmailCode: () => Promise<AccountChange>
	verifyEmail: (code: string) => Promise<AccountChange>
}

/** Who an `AccountProvider` acts for. */
export interface AccountHolder {
	subject: string
	accessToken: string
}

/** What an adapter gives: signing in, and each signed-in user's own account. */
export interface Provider {
	identity: IdentityProvider
	account: (holder: AccountHolder) => AccountProvider
}

/**
 * Why setting sign-in up stopped, and its fix, in words for whoever pressed Sign in: the adapter's,
 * as they name its settings and its console. Never a setting's value.
 */
export class SetupProblem {
	constructor(readonly fix: string) {}
}

/**
 * Sign-in set up by the site itself, the first time someone presses Sign in (docs/auth.md,
 * "Settings"). `Settings` is what the adapter signs in with; `Stored` is kept sealed in the
 * database, those settings and what setup needs to carry on.
 */
export interface SignInSetup<Settings, Stored extends Settings> {
	/** The settings the host's own settings name, which win as a group; null when they name none. */
	fromHost: () => Settings | null
	/** What's stored, checked when it's read back. */
	stored: z.ZodType<Stored>
	/** Whether sign-in can go ahead with what's stored, for the site's addresses. */
	isReady: (stored: Stored, origins: readonly string[]) => boolean
	/**
	 * Carries setup on from what's stored, making only what's missing. `save` keeps a step's result
	 * at once, so a stop anywhere carries on next time. Throws when the provider can't be reached.
	 */
	run: (
		stored: Stored | null,
		origins: readonly string[],
		save: (stored: Stored) => Promise<void>,
	) => Promise<Stored | SetupProblem>
	/**
	 * After a sign-in with what setup made, before the session is made: the step that needs the
	 * person, such as giving the owner `admin`, from the provider's user info for them. `update`
	 * changes what's stored as it is then, not as it was read. Returns the roles it gave them, which
	 * the provider may not show for a moment. Throws when the provider can't be reached.
	 */
	signedIn: (
		stored: Stored,
		userInfo: Readonly<Record<string, unknown>>,
		update: (change: (stored: Stored) => Stored) => Promise<void>,
	) => Promise<readonly string[]>
}
