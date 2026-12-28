/// <reference types="vite/client" />

// The docs built into the site (plugins/docs.ts): each doc's path in docs/, its readers (front
// matter `for:`) and its source; and the names of the docs at the repo's root.
declare module 'virtual:public-docs' {
	export const publicDocs: readonly { file: string; readers: readonly string[]; source: string }[]
	export const rootDocs: readonly string[]
}

// The site's settings (its src/site.ts), which the platform's Vite plugin gives the drawing realm
// (build/sitefreq.ts).
declare module 'virtual:sitefreq/site' {
	export const site: import('./src/siteSettings').SiteSettings
}
