---
id: T-170
name: 'Secrets a site owner sets without code'
epic: 'Ideas, not decided'
type: idea
state: unstarted
priority:
created: 2026-12-13
completed:
related: [T-163, T-166, T-167]
---

The owner's idea (2026-12-13): a component, or a site's own code, can need a secret to run (the
map demo's Google Maps key), and today the only way to give one is the host's own settings, which
a site owner who doesn't write code won't use (root README, "Who it's for"). They would type it
into the component's settings page, or one integrations page listing them all, and the secret
must travel and be stored securely. Cloudflare's Secrets Store would tie the platform to one host.

How others do it:

|                           | Where the key is typed     | Where it's stored                                                                                |
| ------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------ |
| WordPress plugins         | The plugin's settings page | The database, often as plain text; Google's Site Kit encrypts it with a key from `wp-config.php` |
| Laravel, Rails            | Code or an admin page      | Encrypted in the database with one app key the host holds                                        |
| Payload, Strapi, Directus | Host settings              | Host settings: for developers, as Sitefreq's are today                                           |

Claude's suggestion: the Laravel and Rails shape. The page sends the secret over the site's own
connection, the server encrypts it into the database, and the host holds one secret, the key,
which setting up a site (T-163) sets once. Any host can hold one secret, and Web Crypto runs on
all of them. It fits T-166's design unchanged: a call reads its settings from its tRPC context,
never from the host directly, so the context can fill from this store too.

Open with it: a component with server code runs in the same server as everything else and could
read other owners' secrets, so which components are trusted is a store question (T-167).
