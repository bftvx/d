# Apps Script backend

Source of truth for the Google Apps Script web app that backs this site.
Edit here, then push with `clasp` — no need to open the spreadsheet.

## Endpoints

`Code.js` is the whole backend:

| Request                                             | Does                                                      |
| --------------------------------------------------- | --------------------------------------------------------- |
| `GET ?collection=Indian`                            | Returns `[[url, title, created, collection, image], ...]`, newest first |
| `POST {url, title, collection, imageData?}`         | Adds a row (+ uploads image to Drive)                     |
| `POST {action:"delete", url, collection}`           | Deletes the row and trashes its image                     |
| `POST {action:"rename", url, title, collection}`    | Renames                                                   |
| `POST {action:"image", url, collection, imageData}` | Replaces the image                                        |

Sheet `Videos`, columns: `URL | Title | Created | Collection | Image`.

### Ordering

`GET` sorts by the `Created` timestamp, newest first, and never by the row's
position in the sheet. Sorting in the backend matters: `appendRow` does not
guarantee the new row lands on the last line (an unapplied filter or a manual
edit can put it in the middle), so returning rows in sheet order made a freshly
added video appear out of place. Equal timestamps fall back to sheet order, so
the list is deterministic across repeated loads.

## One-time setup

1. **Set the spreadsheet ID.** The script is _bound_ to the spreadsheet, but
   `getActiveSpreadsheet()` returns `null` inside a web app, so the code reads
   it from Script Properties instead. Apps Script editor -> gear (Project
   Settings) -> **Script Properties** -> add:

   | Property         | Value                                                      |
   | ---------------- | ---------------------------------------------------------- |
   | `SPREADSHEET_ID` | the ID from the spreadsheet URL, between `/d/` and `/edit` |

   Script Properties survive every `clasp push`, unlike a value hard-coded in
   `Code.js`.

2. **Log in and link this folder** (run from `l\d`):

   ```powershell
   clasp login
   .\clasp-sync.ps1 -SetDeploymentId <deployment id>
   ```

   The deployment ID is the `AKfycb...` part of the URL in `src/api.js`.
   Remembering it keeps the `/exec` URL stable.

3. **First push:**

   ```powershell
   .\clasp-sync.ps1
   ```

   Approve the permission prompt in the Apps Script editor once.

## Day to day

```powershell
.\clasp-sync.ps1                     # push + redeploy
.\clasp-sync.ps1 -Message "why"      # with a description
```

`clasp push` only updates the saved project — it does **not** update the live
web app. `clasp deploy --deploymentId <id>` publishes a new version to the
_same_ URL, which is why `clasp-sync.ps1` always passes the ID. Deploying
without it creates a new URL and your site would keep calling the old code.

## Testing

The logic runs locally against mocks:

```powershell
node qa-appscript.mjs
```

## Reverting

Every change is a commit:

```powershell
git log apps-script/
git checkout <sha> -- apps-script/Code.js
.\clasp-sync.ps1
```
