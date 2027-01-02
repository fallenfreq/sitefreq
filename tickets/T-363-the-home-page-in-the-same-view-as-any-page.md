---
id: T-363
name: 'The home page is shown by the same view as any page'
epic: Editor
type: bug
state: done
priority:
created: 2027-01-02
completed: 2027-01-02
related: []
---

An admin saw no Edit button on the home page, though every other made page has one. The home page is
the made page with the slug `home`, shown at `/`, but it had a view of its own (`HomeView`), and the button was
added only to the other pages' (`PagePreview`).

Now `/` and a page's own address use one view, and which page an address shows is worked out in one
place, for the view and its page frame alike (`pageSlugAt`). All that's the home page's own is "Nothing here
yet." on a site without one.

The view is in the app's main code, as the home page's was, so no page waits for a file of its own.

Found in review: opened from a page already seen, a page kept what the reader had done to the last one's
blocks (a code block scrolled sideways), as one page's blocks were turned into the next's. Each page is now
drawn afresh.
