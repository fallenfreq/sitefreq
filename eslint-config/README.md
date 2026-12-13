# @sitefreq/eslint-config

The lint settings for code built on the platform: the platform's own packages and a site use them,
and add their own. Strict TypeScript and Vue, the JSON and Markdown files beside the code, and
imports only through a package's exports and only of packages it lists.

```js
// eslint.config.js
import sitefreq from '@sitefreq/eslint-config'
import { defineConfig } from 'eslint/config'

export default defineConfig([...sitefreq])
```

The strict type rules (no casts, `any` or `!`) are on. Code that can't hold to them yet turns
off the ones it breaks in its own settings; `strictTypes` names them.
