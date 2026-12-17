// LG (websites) credentials.
//
// NOTHING secret lives in this file or in the repo. The GitHub Pages workflow
// writes a generated module to `src/lgSecrets.generated.js` before `vite build`
// from the repository's Actions secrets:
//
//   LG_CREDENTIALS  JSON, either one object or an array of them:
//       { "url": "https://example.com", "user": "me", "pass": "hunter2" }
//       { "url": "https://other.com", "username": "x", "password": "y" }
//       (also accepted: "login"/"email" for the user, "pwd" for the password)
//   LG_SITES        optional, a link with no credentials:
//       { "url": "https://example.com/", "title": "Example" }
//
// A credential is matched to a website by the host of `url` (or by the
// credential object's own `host`, `title` or `name` when the sheet entry is
// only a path). Everything is injected at build time, so the bundle the
// browser downloads already contains the values — it is protected only by the
// LG lock screen and by whatever protects the Pages site (private repo/Pages
// or a password gate). Nothing here is stronger than that.

// `import.meta.glob` (not a bare dynamic import) so a build with no generated
// module still resolves: the glob simply matches nothing and returns {}. A
// literal `import("./lgSecrets.generated.js")` makes Rollup fail the build when
// the file is absent, which is the normal case without the secrets set.
const modules = import.meta.glob("./lgSecrets.generated.js", {
  eager: true,
  import: "default",
});
const generated = modules["./lgSecrets.generated.js"] || null;

export function hasSecretStore() {
  return generated !== null;
}

// Normalise one credential/object to { url, title, host, username, password }.
// Unknown fields are ignored, so the same JSON works for credentials and for
// credential-less LG_SITES entries.
function normalizeEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const url = String(entry.url || entry.site || "").trim();
  const username = String(
    entry.user ?? entry.username ?? entry.login ?? entry.email ?? "",
  ).trim();
  const password = String(entry.pass ?? entry.password ?? entry.pwd ?? "");
  if (!url && !username && !password) return null;
  const title = String(entry.title || entry.name || entry.slug || "").trim();
  return {
    url,
    title,
    host: String(entry.host || hostOf(url)).toLowerCase(),
    username,
    password,
    // What kind of object this was: a credential, or a plain link (LG_SITES,
    // or an LG_CREDENTIALS row with no login). Such an entry titles a card but
    // never turns the card into a "Login" card.
    credential: !!(username || password),
  };
}

function list(value) {
  if (!value) return [];
  const arr = Array.isArray(value) ? value : [value];
  return arr.map(normalizeEntry).filter(Boolean);
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// The credentials and plain links known to the build, combined.
export function lgEntries() {
  if (!generated) return [];
  return [...list(generated.credentials), ...list(generated.sites)];
}

// The title (or host) of an entry, for a row that has no title of its own.
export function entryTitle(entry) {
  if (!entry) return "";
  return entry.title || entry.host || siteName(entry.url);
}

// An entry with no host and no title is the built-in one: LG_CREDENTIALS was a
// single {user, pass} object. It then applies to every LG site that has no
// entry of its own. (An entry with only a title is targeted by that title.)
function isGlobal(entry) {
  return !entry.host && !entry.title;
}

// Does an entry belong to a website row? Matching is deliberately lenient: a
// site's row may be a deep link (thisvid.com/embed/123) while the entry is the
// bare host, or the row may be a bare host while the entry names a path.
function matches(entry, video) {
  if (isGlobal(entry)) return true;
  const url = String(video.url || "");
  const host = hostOf(url);

  // 1. Host, when the entry names one (from its `host` or its own URL).
  if (entry.host) {
    // A bare `host` ("example.com") also matches www and subdomains.
    if (host && (host === entry.host || host.endsWith("." + entry.host)))
      return true;
  }

  // 2. Entry url compared whole, ignoring a trailing slash.
  if (entry.url && stripSlash(url) === stripSlash(entry.url)) return true;

  // 3. Entry title somewhere in the row's title.
  if (entry.title) {
    const wanted = entry.title.toLowerCase();
    const title = String(video.title || "").toLowerCase();
    if (title && title.includes(wanted)) return true;
  }

  // 4. A row whose "URL" is only a path ("/login") has nothing else to match
  //    by: the entry's path is the same path. (A slug row is covered by 2/3.)
  if (entry.url && !entry.host) {
    if (pathOf(url) === pathOf(entry.url)) return true;
  }
  return false;
}

function pathOf(url) {
  try {
    return (new URL(url).pathname || "/").replace(/\/+$/, "") || "/";
  } catch {
    return stripSlash(url);
  }
}

function stripSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

// The entry (credential or plain link) that belongs to a website row, or null.
// A targeted entry is more specific than the global one.
export function entryFor(video) {
  if (!video || !video.url) return null;
  const entries = lgEntries().filter((e) => !isGlobal(e));
  return entries.find((e) => matches(e, video)) || null;
}

// The credential for a website row, or null when it has none. An entry that
// matched but is a plain link (LG_SITES) does not count as a credential.
export function credentialFor(video) {
  const entry = entryFor(video);
  if (entry) return entry.credential ? entry : null;
  const global = lgEntries().find(
    (e) => isGlobal(e) && (e.username || e.password),
  );
  return global || null;
}

// A readable site name derived from a URL. Re-exported by name so the LG page
// does not need to know the whole `api.js` surface.
export function siteName(url) {
  let host = hostOf(url);
  if (!host) return String(url || "");
  return host.charAt(0).toUpperCase() + host.slice(1);
}
