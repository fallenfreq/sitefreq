---
id: T-142
name: 'Pages readable offline'
epic: Ideas, not decided
type: idea
state: unstarted
priority:
created: 2026-12-05
completed:
related: []
---

**Pages readable offline** (later). A service worker, as `vite-plugin-pwa`
sets one up, keeping the site's code and the server's answers for public pages (the network
first, the last copy offline), never signed-in data. A first version, keeping only the code,
with a new-version toast, is parked: the plugin's prompt mode, as its
auto-update mode deletes the old version's files under open tabs; as the plugin does, its
Refresh reloads every open tab, losing unsaved edits in them. Installing as an app needs only a
manifest and icons (192 and 512 px), no service worker.
