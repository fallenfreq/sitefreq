#!/usr/bin/env -S node --no-warnings
// sitefreq-check-themes, whose code is src/node/checkThemes.ts, built into dist/. A file of its own,
// as TypeScript's and Vite's commands are: pnpm links a command when it installs, before any
// build.
import '../dist/node/checkThemes.js'
