// The site's own tables' migrations (server/schemas), in migrations/. The platform's are its own
// (Sitefreq's docs/database.md, "Migrations"); both are gathered before wrangler applies them.
import { defineConfig } from 'drizzle-kit'

export default defineConfig({
	dialect: 'sqlite',
	schema: './server/schemas/*.ts',
	out: './migrations',
})
