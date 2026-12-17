# d

Video collections (Asian, Indian, Japanese, Western, Others) plus **LG**, a list of websites that open in a new tab with a saved login.

## LG — websites with credentials from GitHub Actions secrets

The `LG` pill on the nav bar opens a page of website cards. Clicking a card's ▶ button opens the site in a new tab. When a credential exists for that host, a **login helper** panel appears: it copies the **username** to the clipboard on the click (one Ctrl+V into the first field), offers **Copy user** / **Copy pass** buttons, and the new tab is steered to the site's login page (`/login`, `/signin`, … — whichever answers 200).

Why not fully automatic: a web page cannot type into another site's login form or set its session cookie (cross-origin security). The helper is the closest a static site can get — two pastes instead of typing the password.

### Where the credentials live

Nothing secret is committed. The GitHub Pages workflow (`.github/workflows/deploy-pages.yml`) passes repository **Actions secrets** into the build:

1. Repo → Settings → Secrets and variables → Actions → **Repository secrets** (not Environment secrets — the `github-pages` environment is only on the deploy job) → **New repository secret**. The workflow's **Generate LG secrets** step prints a `LG_CREDENTIALS is not set` warning annotation and lists the hosts it found, so the run log tells you whether the secret reached the build.

   `LG_CREDENTIALS` — JSON, either one object or an array of them:

   ```json
   [
     { "url": "https://example.com/login", "user": "me", "pass": "hunter2" },
     {
       "host": "other.site",
       "title": "Other",
       "username": "x",
       "password": "y"
     }
   ]
   ```

   Accepted field names: `url`/`site`, `user`/`username`/`login`/`email`, `pass`/`password`/`pwd`, `title`/`name`, `host`.

   Matching a card to a credential: by the `host` of the card's URL (it also matches `www.`), by the credential's `title` appearing in the card's title, or — for a card whose URL is just a path like `/login` — by that path. A single `{ "user": "...", "pass": "..." }` object with no URL applies to every LG card that has no credential of its own.

   `LG_SITES` — optional, credential-less entries for the same list (same JSON shape, `url` and optional `title`).

2. The **Generate LG secrets** step writes `src/lgSecrets.generated.js` (git-ignored) before `vite build`; `npm run build` is plain `vite build` and does not re-run the script (that would erase the file in a step without the env). The built bundle therefore contains the values, protected only by the LG lock screen and by whatever protects the Pages site — a private repo's Pages, or the site password. Rotate the secret and re-run the workflow to change a password.

Locally, `npm run build` without the variables produces a build where LG cards are plain links. To test credentials locally without committing them:

```powershell
$env:LG_CREDENTIALS = '[{"url":"https://example.com","user":"me","pass":"hunter2"}]'
npm run secrets   # writes src/lgSecrets.generated.js
npm run build     # then npm run preview
Remove-Item Env:LG_CREDENTIALS
```

### LG page behaviour

- Adding: `Add a website` — URL + optional name (stored in the same sheet, `Collection = LG`).
- Cards: rename (double-click title), delete (delete password), search, refresh, **Surprise me** jumps to a random other collection.
- Lock: the LG page has its own password prompt, separate from the site-wide one, shown the first time LG is opened in a browser tab session. The password is **`1999`**. It is stored only as a SHA-256 hash (`LG_PASSWORD_HASH` in `src/api.js`); to change it:

  ```powershell
  node scripts/hash-password.mjs newpassword
  ```

  and paste the printed hash into `LG_PASSWORD_HASH`.

- Website cards never embed the site in an iframe: a row's thumbnail/image is used when present, else the site's favicon, else a globe tile with the host. A missing favicon is not an error.

## Local development

```powershell
cd l\d
npm install
npm run dev
```
