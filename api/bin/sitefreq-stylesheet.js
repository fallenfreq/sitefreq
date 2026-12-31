#!/usr/bin/env -S node --no-warnings
// sitefreq-stylesheet, whose code is src/node/stylesheet.ts, built into dist/. A file of its own,
// as TypeScript's and Vite's commands are: pnpm links a command when it installs, before any
// build.
import '../dist/node/stylesheet.js'
