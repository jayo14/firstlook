# Deploy FirstLook

The web app runs on Vercel. The API, the worker and the scheduler run together in **one** container on Pxxl.

```text
browser ── Vercel (apps/web) ── /api ──> Pxxl (apps/api: API + worker + scheduler)
                                           ├── PostgreSQL
                                           ├── Redis
                                           └── volume at /data (photos)
```

You do not create a separate worker service. `apps/api/start.sh` starts all three processes, and the container restarts if
one of them stops.

## Before you start

- The repository on GitHub.
- A Pxxl account on **Plus** or higher. Free has no databases or volumes.
- A [Resend](https://resend.com) account with your domain verified. Without it, nobody can sign in.
- A domain you own, written here as `yourdomain.com`. Both sides need it. Do not use
  `firstlook.app` unless you bought it: on 2027-01-01 it showed a parked page.
- One secret that both sides share:

  ```sh
  openssl rand -hex 32
  ```

## 1. Databases on Pxxl

Create both in **Europe West** if you can choose, to match the Vercel region in `apps/web/vercel.json`.

1. A **PostgreSQL 16** database. Turn on daily backups.
2. A **Redis** database.

## 2. API on Pxxl

Create a project from the GitHub repository:

| Setting | Value |
| --- | --- |
| Base (working) directory | `apps/api` |
| Region | Europe West |
| Port | `8000` |
| Pre-deploy command | `alembic upgrade head` |
| Health check | HTTP, path `/health/ready`, status `200` |
| Watch paths | `apps/api/**` |
| Memory | 1 GB at least, 2 GB is safer. Reading a new area can use 400 MB by itself |
| Volume | mount path `/data` |

Pxxl finds the `Dockerfile` by itself. Leave the build and start commands empty.

Add these variables. For the two databases, type `${{` in the value field and pick the database's `DATABASE_PRIVATE_URL`.

| Variable | Value |
| --- | --- |
| `ENVIRONMENT` | `production` |
| `DATABASE_URL` | reference to PostgreSQL |
| `REDIS_URL` | reference to Redis |
| `WEB_ORIGIN` | `https://yourdomain.com` |
| `PROXY_SECRET` | the shared secret |
| `KEY_ENCRYPTION_KEYS` | the output of `echo "1:$(openssl rand -base64 32)"` |
| `EMAIL_BACKEND` | `resend` |
| `RESEND_API_KEY` | your Resend key |
| `EMAIL_FROM` | `FirstLook <login@yourdomain.com>` |

Deploy, then open `https://<your-pxxl-address>/health/ready`. It should answer `{"status":"ok"}`.

The API needs to reach the internet. The lead finder uses these addresses, and it also opens the websites of the
businesses it finds, to see whether they load:

- `stac.overturemaps.org` and `overturemaps-us-west-2.s3.us-west-2.amazonaws.com` for the businesses
- `nominatim.openstreetmap.org` for area names
- the AI providers listed in `apps/api/app/services/ai/registry.py`

If a production setting is missing or unsafe, the API stops at startup and names it in the deploy log.

## 3. Web on Vercel

Import the same repository:

| Setting | Value |
| --- | --- |
| Root directory | `apps/web` |
| Framework | Next.js (found automatically) |

| Variable | Value |
| --- | --- |
| `API_URL` | `https://<your-pxxl-address>` |
| `API_PROXY_SECRET` | the same shared secret |
| `SITE_URL` | `https://yourdomain.com` |

Deploy, then add your domain. `SITE_URL` here and `WEB_ORIGIN` on Pxxl must be the address in the browser, exactly.

## 4. Check it

1. Open the site and sign in. The email should arrive within a minute.
2. Open **Find leads** and search an area. The first search takes up to a minute. This proves the API can reach the
   open data.
3. Add a lead, upload a photo and wait for it to appear. This proves the worker runs.
4. Publish a preview and open its link on a phone.
5. Press **Open WhatsApp** on a phone.
6. Redeploy the API and check that the photo is still there. This proves the volume is attached.

## Good to know

- **Preview deployments on Vercel** show pages, but sign-in is refused there. The API accepts one origin only.
- **Each API deploy has a few seconds of downtime**, because a Pxxl volume belongs to one running container at a time.
- **Moving photos to a bucket** removes that pause and allows more than one container. Set `STORAGE_BACKEND=s3` and the `S3_`
  variables from `apps/api/.env.example`, remove the volume, and copy its `photos/` folder into the bucket. Pxxl Storage
  needs the Pro plan. Cloudflare R2 works too.
- **PostgreSQL superuser logins** skip row-level security. The migrations create a limited role and the API switches to it, so
  either kind of login is safe.
- **Keep a copy of `KEY_ENCRYPTION_KEYS`** in a password manager, away from the database backups. Without it, saved AI keys
  cannot be opened and everyone has to add theirs again.
- **To change `KEY_ENCRYPTION_KEYS`**, put the new one beside the old one, as in `2:<new>,1:<old>`. Each saved key moves to
  the new one the next time it is used, so keep the old one for as long as people may come back.
- **To change the shared secret**, update both sides, redeploy both, and expect errors between the two deploys.

## After a deploy: search engines

`SITE_URL` decides every canonical address, the sitemap, `robots.txt`, `llms.txt` and the structured data, so set it
before anything else here.

1. Open `/robots.txt`, `/sitemap.xml` and `/llms.txt`, and check that they show your own domain.
2. Add the domain in [Google Search Console](https://search.google.com/search-console) and submit `/sitemap.xml`.
3. Do the same in [Bing Webmaster Tools](https://www.bing.com/webmasters), which other search engines also read.
4. Test the home page and one guide in the [Rich Results Test](https://search.google.com/test/rich-results).
5. Run [PageSpeed Insights](https://pagespeed.web.dev) on both. Real visitor data appears there after some weeks.

When the words on a public page change, change its `updated` date in `apps/web/src/lib/site.ts` too. To keep the site
out of AI training, change `ALLOW_AI_TRAINING` in `apps/web/src/app/robots.txt/route.ts`.
