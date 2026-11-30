# octocat.guru

The landing page for the apps hosted on octocat.guru. It's a static [Astro](https://astro.build) site, deployed to GitHub Pages, that builds itself from details stored in each app's own repo.

## How it works

1. `apps.config.json` lists the apps: which repo to read and which URL to link to.
2. At build time, `scripts/fetch-apps.mjs` reads each app repo through the GitHub API, using a read-only token. That's how it can read private repos. For each app it takes:
   - `octocat.json` at the repo root, if there is one (see below), then
   - the repo's description, topics and homepage, then
   - the `fallback` block in `apps.config.json`.
3. Astro renders one card per app. Screenshots stored in private repos are copied into the built site, so visitors never need access to the repo.
4. A GitHub Action rebuilds and deploys the site on every push to `main`, every day at 5 AM Central, and on demand.

## Describing an app

Add an `octocat.json` file to the root of the app's repo. Every field is optional:

```json
{
  "$schema": "https://octocat.guru/octocat.schema.json",
  "name": "Simmer",
  "tagline": "One-line hook shown under the name.",
  "description": "Two or three sentences that sell the app.",
  "features": ["Import recipes from any link", "Cook step by step", "Shopping lists that skip your pantry"],
  "audience": "Home cooks who plan the week ahead",
  "image": "docs/screenshot.png",
  "icon": "🍲",
  "tags": ["cooking", "planner"],
  "cta": "Start cooking",
  "order": 2,
  "hidden": false
}
```

- `image` can be a path inside the repo (png, jpg, webp, gif, svg or avif) or an `https://` URL. A 16:9 screenshot looks best.
- `features` is a short checklist of what you can do (3 to 5 points works best). `audience` shows as "Built for …".
- `icon` is an emoji, shown when there's no image.
- `tags` default to the repo's topics.
- `order` sets the position (lower comes first). `hidden: true` leaves the app off the page.

The full schema is in [`public/octocat.schema.json`](public/octocat.schema.json). Changes show up after the next daily rebuild. To update right away, run the **Deploy to GitHub Pages** workflow by hand, or add [`docs/notify-landing.yml`](docs/notify-landing.yml) to the app repo.

## Adding or removing an app

Edit `apps.config.json`.

## One-time setup

1. **Squash merges only.** Settings → General → Pull Requests: tick only *Allow squash merging*, and turn on *Automatically delete head branches*.
2. **Read token for the app repos.** Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new):
   - Resource owner: `absmart`
   - Repository access: *Only select repositories* → the app repos
   - Permissions: *Contents* → Read-only (*Metadata* read-only is added automatically)

   Save it in this repo under Settings → Secrets and variables → Actions as `APPS_TOKEN`. Fine-grained tokens expire, so set a reminder to renew it.
3. **GitHub Pages.** Settings → Pages → Source: *GitHub Actions*.
4. **Custom domain.** Settings → Pages → Custom domain: `octocat.guru`. At your DNS provider, add `A` records for `octocat.guru` pointing to `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`. Optionally add a `www` `CNAME` record pointing to `absmart.github.io`. Once the DNS check passes, tick *Enforce HTTPS*. To stop anyone else claiming the domain, also [verify it](https://github.com/settings/pages) on your account.

5. **Contact address.** The privacy and terms pages at `/privacy` and `/terms` show a contact email. Add it under Settings → Secrets and variables → Actions → **Variables** as `CONTACT_EMAIL`. Until it's set, the pages point people to the app they use.

## Local development

```sh
npm install
GITHUB_TOKEN=<token> npm run dev   # with real data
npm run dev                         # fallback data only
```
