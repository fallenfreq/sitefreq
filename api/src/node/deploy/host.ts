// What a host gives a site's deploy (index.ts): everything about the host itself, so another host is
// one more file beside cloudflare.ts, named in index.ts.

/** A host's side of a site's deploy, for the site in the folder it's run from. */
export interface DeployHost {
	/** The settings the site's own config names, which the deploy never gives. */
	readonly namedSettings: ReadonlySet<string>
	/** The host's own settings the deploy gives when the site's config doesn't name them. */
	readonly hostSettings: Readonly<Record<string, string>>
	/** The site's addresses as the host serves it, its own address first; read when asked. */
	addresses: () => Promise<string[]>
	/** Whether the site already has the secret; throws unless the host plainly says. */
	hasSecret: (name: string) => Promise<boolean>
	/** Applies the migrations gathered in the site's folder to live's database. */
	applyMigrations: () => void
	/** Puts up the code, with these settings and secrets; a secret left out is kept. */
	deploy: (
		settings: Readonly<Record<string, string>>,
		secrets: Readonly<Record<string, string>>,
	) => void
	/** What the host needs after the code is up: telling the site of its failed deployments. */
	afterDeploy: () => void
	/** Why this build isn't staging's, or undefined when it is (docs/hosting.md, "Staging"). */
	notStaging: () => string | undefined
	/** Staging's deploy, after the migrations are gathered. */
	deployStaging: () => void
}

/** What any step does when it can't go on: says why and stops the deploy. */
export function stop(message: string): never {
	console.error(message)
	process.exit(1)
}
