# Setting up a site

For site owners: making a site of your own on Sitefreq, with no code to write. Cloudflare's Deploy
button copies a new site into your GitHub and puts it up; the site then sets up its own sign-in and
makes you its admin.

## Before you start

You need three accounts, each free:

- **GitHub**, which keeps your site's files.
- **Cloudflare**, which runs your site.
- **Zitadel**, which signs people in to it: its cloud plan at [zitadel.com](https://zitadel.com),
  or one you run yourself.

## 1. Zitadel

1. Sign up at zitadel.com, then **Create Instance**. Its **Instance Administrator** is your own
   account: give it your own email. The instance's address, such as
   `https://example-abc123.zitadel.cloud`, is where you sign in to it from now on.
2. Sign in to your instance with that account. The name at the top left is your organisation:
   make everything below in it.
3. **Projects**, **Create New Project**: name it after your site, then **Continue**.
4. **Users**, **Service Accounts**, **New**: give it a **User Name** and a **Name** (your site's
   name again will do), leave **Access Token Type** as **Bearer**, then **Create**.
5. Open your project again and press the round **+** at the top right (**Add an Administrator**).
   In **Loginname**, type the service account's **User Name** and pick it, tick **Project Owner
   Global** and nothing else, then **Add**.
6. On the service account's page, **Personal Access Tokens**, **New**. Leave the expiration date
   blank, then **Add**. Copy the token and keep it somewhere until the Deploy button's form asks
   for it: Zitadel shows it only once.
7. **Users**, your own account: its email must say **Email verified**, or the site won't make you
   its admin. If it doesn't, press the pencil beside the email, tick **Email Verified**, then
   **Save**.

The service account is how your site looks after its own sign-in. Project Owner Global lets it
change that project and nothing else, so its token can't touch your own account. The site keeps
the token, as it needs it again when its address changes.

## 2. Cloudflare's Deploy button

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/fallenfreq/sitefreq/tree/starter)

Press it and sign in to Cloudflare. On its form, **Set up your application**:

1. **Git account**: your GitHub account (**New GitHub connection** the first time). Tick **Create
   private Git repository**, unless you want anyone to see your site's files.
2. **Project name**: your site's name. It's the start of your site's address.
3. Below it, each thing your site keeps has a **Select …** box: leave each on **+ Create new**.
   Under each is its name: the two **Name your KV namespace** boxes, **Name your D1 Database** and
   **Name your Queue**. The form fills them in from `sitefreq-site`, not the project name you
   typed, and the two KV namespaces can't share a name. Name each after your site, with your
   site's name in place of `mysite`: the namespace for
   "Where the pictures added to the site's pages are kept" `mysite-pictures`, the other
   `mysite-drawings`, the database `mysite` and the queue `mysite-deployments`.
4. **OIDC_ISSUER**: your Zitadel instance's address, with nothing after its domain,
   such as `https://example-abc123.zitadel.cloud`. **ZITADEL_SERVICE_TOKEN**: the token you kept.
   **ADMIN_EMAIL**: your own account's email, as Zitadel has it.
5. Turn **Enable Preview builds** off: a new site has no staging copy to build them for.
6. Leave everything else as it is, then **Deploy**.

Cloudflare makes your site's repository, then builds and puts up your site, which takes a minute or
two. The build's page shows it working. When it's finished, your site's Worker page (**Workers &
Pages**, your site) shows its address, and **Visit** at the top right opens it.

## 3. Your site

1. Your site says "Nothing here yet.": it has no pages yet.
2. Press the person icon at the top, then **Log in** in its menu, and sign in to Zitadel with
   your own account, the one whose email you typed. The first time, your site sets up its sign-in
   before you get there. You're its admin.
3. In your account menu at the top, **Admin**, then **Hosting**, and **Add** by **Key**. **Make
   the key on Cloudflare** opens Cloudflare's page for a new key, its name and permissions filled
   in: **Review token**, then **Create token**. Copy the key it shows, paste it in **Key**, then
   **Save**. Your site uses it for its logs and its email.

If something goes wrong, the page says what and how to put it right. A setting you typed on the
form is changed in Cloudflare: your site's Worker, **Settings**, **Runtime variables and secrets**,
the pencil on its row, and for a secret **Rotate**. Type the new value, then **Deploy**.

## Your own domain

Your site starts at an address of Cloudflare's, ending `workers.dev`. To use your own domain:

1. Put the domain on Cloudflare:
   [Add a site](https://developers.cloudflare.com/fundamentals/manage-domains/add-site/), which you
   finish at whoever you bought it from, by changing its nameservers.
2. Add it to your site's Worker as a
   [custom domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
   (the Worker's **Domains**). Cloudflare makes its DNS record and certificate.
3. Deploy again, which gives your site its new address: the Worker's **Deployments**, the newest
   one's **Build**, then **Retry build**.

## Updates

When a new version of Sitefreq comes out, GitHub's Dependabot opens a pull request in your site's
repository, checking once a day. Merging it (**Merge pull request**) puts the new version on your
site: Cloudflare builds and deploys it, as it did the first time. If that build fails, your site
stays as it was, and your site's **Logs** page shows the failed deployment. A newer version of a
theme your site uses is offered on its **Themes** page, for you to take when you choose.

Updating from your site's admin is planned. Renovate in place of Dependabot, and a staging copy
of your site to try an update on first, need someone who writes code:
[Updating Sitefreq](sites.md#updating-sitefreq).
