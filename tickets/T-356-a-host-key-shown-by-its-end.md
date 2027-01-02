---
id: T-356
name: A host key shown by its end, and no brands on the Email page
epic: Small clean-ups
type: feature
state: done
priority:
created: 2027-01-02
completed: 2027-01-02
related: [T-342, T-351]
---

## Who it's for and the problem

A site's admin. The Hosting page showed a key set in the host's settings as a plain "Set in the
hosting's settings" and the setting's name: it read as a note, not a configured secret. The Email
page named Zoho and Gmail, which have no integration of their own (Zoho because Somefreq uses it).

## Decided (owner, 2027-01-02)

- The key shows by its last four characters after dots (`••••c119`), as Cloudflare's own list of
  keys does, whether pasted or set in the host's settings. The server sends only those four; the
  whole key never reaches the browser.
- A key set in the host's settings says where: "Set in Cloudflare's settings as
  CLOUDFLARE_RUNTIME_TOKEN, and changed there".
- The Email page names no mail service: "With your own mail account", or "With Cloudflare or your
  own mail account" when Cloudflare's email is offered (a real integration).
