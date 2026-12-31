# Errors

How a failure is raised on the server, put into words and shown in the browser, and why each way
exists. Rules that belong to one topic stay in its doc, cited here.

A failure is one of three kinds, and everything below follows from which:

- **A refusal**: the request can't be done, for a reason the person can act on ("That slug is
  already in use", "Please sign in to continue"). It's said in words.
- **No answer**: the call got none from tRPC. The connection dropped, the time limit passed, or
  the server stopped the call before tRPC. It may or may not have been done.
- **A bug**: anything else. The person is told only that something went wrong; the details go to
  the log or the console.

An outcome the code expects isn't a failure: it's returned, not thrown, and the caller decides
what the person hears. The provider refusing an account change comes back as "refused", which
the call turns into a refusal; a stylesheet due a rebuild is a state the call answers with; a
theme's fault in a build becomes an error or a warning on that one piece (docs/themes.md, "Checks, and what a
platform update promises"); and the check before an install, which runs in the browser, answers
refused with every reason, already installed, or ready with its warnings (docs/themes.md,
"Installing a theme"). What the server refuses of the install itself is a refusal: the design saved
somewhere else since the check, a page from an older release, or a theme too large for one write. So are
the rules of which themes can be on: the themes page asks them what a change would make, and shows the
reason beside a control that can't be used, and the server refuses by them.

## On the server

- **A refusal goes out with its words and a code.** The API's core raises its own three errors,
  which know nothing of the web: `NotFoundError`, `ConflictError` (it clashes with what's
  stored: it already exists, or changed since) and `ValidationError` (`api/src/domain/errors.ts`).
  A step every call made with the platform's procedures runs turns them into tRPC's codes,
  keeping their words (`api/src/config/trpc.ts`). The sign-in checks refuse with tRPC's own
  error, as does a call with a refusal none of the three says. An input the call's check refuses
  goes out field by field, for the browser to word.
- **A site raises its refusals with the platform's errors:** the three, and tRPC's own, from the
  platform's entry, so a site needs no tRPC of its own (docs/sites.md, "Its calls").
- **A sign-in that can't be checked just now is a refusal, not a bug:** the call answers "Your
  sign-in couldn't be checked just now. Please try again." (docs/auth.md, "Re-checking with the
  provider").
- **Anything else is a bug:** it goes out as "Internal Server Error" and is logged as text: its
  name, message and location (`api/src/errorForLogs.ts`), as Cloudflare's logs keep an error's
  location, not its message. A database error is logged without its values (docs/database.md,
  "How we use it").
- **Addresses outside tRPC** (signing in, the stylesheet, the maintainers' docs, browsers' problem
  reports), and `/trpc`'s
  own checks before tRPC (a cross-site write, a body not sent as JSON or a form, a form too large), answer with a fixed
  status and a short message, and log the cause of a failure. What the problem reports' address
  refuses it doesn't log ("Reports of browser problems").

## In the browser

- **One place puts a failure into words** (`client/src/services/errors.ts`): a refusal in its
  own words, a refused input field by field, a bug on the server as "Something went wrong on our
  side. Please try again.", one in the browser as "Something went wrong. Please try again.", and
  no answer as "Couldn't get an answer from the server. Please try again." An answer from before
  tRPC counts as no answer.
- **One way shows it: a toast, once,** with the error in full in the console. A read through
  `useQuery` or a write through `useMutation` shows one when it fails
  (`client/src/config/queryClient.ts`), as does an error a component's code didn't catch, or a
  promise of ours that failed with nothing waiting on it (`client/src/start.ts`). An
  error already shown isn't shown again. A toast that can't be shown is logged, never one more toast,
  which would fail the same way, without end.
- **A write whose caller shows its own error is marked `showsOwnError`,** and gets no toast. A
  form shows the same words in place. The Data page checks an entry by the server's own rules before
  it's sent, and marks one refused until it's right, saying what's wrong as it's typed. The editor's Save asks about a save made elsewhere and
  shows anything else itself, once.
- **A failed page load shows twice, on purpose.** The page says what failed ("This page couldn't
  be loaded.") and stays; the toast says why, and goes. Letting reads be marked, as writes are,
  would save one toast for more code.
- **No answer** comes within 30 seconds at most (`client/src/trpc.ts`), or, for a picture being sent,
  30 seconds after the last of it moved. A read whose connection
  dropped is asked once more, a second later; nothing else is asked again, as a refusal or a bug
  would meet the same answer. A write made offline fails at once. A write with no answer may
  have been done, so what follows doesn't assume it wasn't: a list isn't reloaded, as the reload
  would get no answer either, and a new page keeps the name it was given.
- **Code that can't load after a release** offers a refresh, and never refreshes by itself
  (client/README.md, "New versions").
- **Code acts on a refusal's code only where the call refuses that way on purpose.** Any call
  refused for want of sign-in marks the person signed out (`client/src/trpc.ts`); a change of
  email that needs a recent sign-in asks them to sign in again; a save that meets a newer one
  asks whether to save over it; a stylesheet rebuild or a new site's setup that another admin's page
  has already stored says nothing.
- **The editor's tools speak of the author's own content in their own words,** in a toast: the
  code view's refusals (docs/editor.md, "The code view refuses what isn't the page's form"), a
  paste's losses (docs/editor.md, "A paste says what it lost") and the formatter's message on a
  code block's code, which it shows for any failure. A failure in the app's own work, such as
  writing the page's code for the code view, is a bug, shown as one.

## Reports of browser problems

- **A bug in the browser is reported for the site's logs,** beside the server's own
  (docs/hosting.md, "Problem reports"): only what someone must act on. A refusal is told, and the
  person can act on it; no answer is the network; a bug on the server is in its log already; code
  that can't load after a release comes with every deploy. So a place that catches an error it can't
  put right logs it through one function, which reports it only when it's a bug in the browser
  (`client/src/services/errors.ts`). An error of ours that nothing caught is reported as it reaches
  the page (`client/src/start.ts`). A drawing refused for a fault in code is reported though the
  admin is told, as editing can't put it right: one that broke, read what its address doesn't read
  first, holds content its blocks don't take (a block the site no longer has, or settings a new
  version doesn't take, which the editor can't open either) or marked its page other than once. Each
  is sent once a run, with the pages it's on, as one in a page frame is on all of them. The server
  logs those it finds as it checks a drawing: one holding what belongs in a page's head, left open
  at its end, or holding the comment that marks a drawing's end. A page too large isn't reported:
  the admin can shorten it. A page the editor can't open is reported too, which says no more than
  that. Two admins' tabs drawing at once can each report the same one. Also reported: the paste
  notice's and code view's checks failing or reading a paste differently.
- **The drawing realm sorts its own,** as only text crosses to the page: it sends back what a bug
  it met says, for the page to report (`client/src/drawing/realm.ts`).
- **What a report holds:** which problem, the error's message with its causes, its stack, the page's
  address and build stamp; added by the server, the browser, Sitefreq's version and the signed-in
  account's ID, never its email, and a mark that it's from a browser, which the site's Logs page
  reads, as the logs keep the fields logged but not always the text (docs/hosting.md, "Logs").
  Never the page or a paste itself, though a message may quote a few
  words of what it was handling. They go to the site's own Cloudflare account, beside the database
  that already holds anything a message might quote.
- **What stops a flood:** a browser sends each problem once a page load, and at most 10. The server
  takes only a report from the site's own pages, of a report's shape and at most 8 KB, takes the
  account from the sign-in, never the report, and counts them by address (docs/hosting.md,
  "Problem reports"). What it refuses it doesn't log.
- **A stack names the built files,** so it's read against the build its stamp names.
