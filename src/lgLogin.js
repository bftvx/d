// Login deep-link helpers + clipboard copy for the LG (websites) page.
//
// A browser page on bftvx.github.io cannot sign in to boyfriendtv.in or any
// other site: cross-origin rules block touching the other site's login form,
// and its session cookie is the other site's to set. What CAN be done, and is
// what this page does, is make the manual login as short as possible:
//
//   1. Open the site's login page (not the home page).
//   2. Put the username on the clipboard so the first field is one Ctrl+V.
//   3. Show a small panel with Copy user / Copy pass buttons and a reminder of
//      what was copied — the password never has to be retyped from memory.

const LOGIN_PATHS = [
  "/login",
  "/signin",
  "/sign-in",
  "/account/login",
  "/auth/login",
];

// Try the first login path whose page actually exists (HTTP 200, not a 404
// page). Done with `fetch` + `no-cors` is not possible to read status, so use
// a plain fetch (boyfriendtv.in allows it; otherwise fall back to /login).
const loginUrlCache = new Map();

export async function resolveLoginUrl(siteUrl) {
  if (loginUrlCache.has(siteUrl)) return loginUrlCache.get(siteUrl);
  let base;
  try {
    base = new URL(siteUrl).origin;
  } catch {
    return siteUrl;
  }
  // If the row itself already points at a login page, leave it alone.
  if (/log-?in|sign-?in|auth/i.test(siteUrl)) {
    loginUrlCache.set(siteUrl, siteUrl);
    return siteUrl;
  }
  for (const path of LOGIN_PATHS) {
    const candidate = base + path;
    try {
      const res = await fetch(candidate, {
        method: "GET",
        mode: "cors",
        credentials: "omit",
      });
      if (res.ok) {
        loginUrlCache.set(siteUrl, candidate);
        return candidate;
      }
    } catch {
      // CORS-blocked or offline: cannot tell, try the next, then fall back.
    }
  }
  const fallback = base + "/login";
  loginUrlCache.set(siteUrl, fallback);
  return fallback;
}

// Clipboard copy that works on https and still works when the async Clipboard
// API is denied. `legacyCopy` briefly focuses a hidden textarea, so it must run
// inside the click's user activation (it does — called synchronously).
export function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  return legacyCopy(text);
}

function legacyCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.top = "-1000px";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(ta);
  }
  return ok;
}
