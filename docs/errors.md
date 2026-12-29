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
- **Anything else is a bug:** it goes out as "Internal Server Error" and is logged in full. A
  database error is logged without its values (docs/database.md, "How we use it").
- **Addresses outside tRPC** (signing in, the stylesheet, the maintainers' docs), and `/trpc`'s
  own checks before tRPC (a cross-site write, a body not sent as JSON or a form, a form too large), answer with a fixed
  status and a short message, and log the cause of a failure.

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
  error already shown isn't shown again.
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

## Known issues

- Problems in the browser never reach us: an error shows its message and goes to the console.
  The server's logs are kept in Cloudflare (docs/hosting.md, "The Worker"). A way for the browser
  to report its problems, kept somewhere (an error tracker, or Cloudflare's own logs: which fits
  isn't checked), would cover crashes, failed saves, and a paste the paste notice's check read
  differently from the editor, so said nothing. Such a report would leave out what was written:
  a paste can be someone's private writing.
