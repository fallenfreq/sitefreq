import type { SiteThemes } from '#/services/siteThemes'
import { isSameRelease, type ListedRelease } from '@sitefreq/api/enabledList'
import { platformReleases } from '@sitefreq/api/platformReleases'

// Apart from siteThemes.ts, which visitors download: this brings Root's and Dark's files.

/** A release that can be on: installed, or one this Sitefreq brings, which has no `id` until it's
 * installed. */
export interface KnownRelease extends ListedRelease {
	id: string | undefined
	author: string | null
}

/** Every release that can be on. */
export const knownReleases = ({ releases }: SiteThemes): KnownRelease[] => [
	...releases,
	...platformReleases
		.filter((release) => !releases.some((other) => isSameRelease(other, release)))
		.map((release) => ({ ...release, id: undefined })),
]
