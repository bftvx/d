import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  COLLECTIONS,
  LG_PASSWORD_HASH,
  addVideo,
  deleteVideo,
  displayTitle,
  fetchVideos,
  renameTitle,
} from "../api";
import CollectionNav from "../components/CollectionNav";
import LockScreen from "../components/LockScreen";
import VideoCard from "../components/VideoCard";
import {
  credentialFor,
  entryFor,
  entryTitle,
  hasSecretStore,
} from "../lgSecrets";
import { copyText, resolveLoginUrl } from "../lgLogin";

// The LG page: a list of websites. "Add a video" is "Add a website"; cards keep
// rename/delete. Clicking a card's play button calls `openSite`, which opens the
// site in a new tab and, when the build has a credential for that host (from
// the GitHub Actions secret LG_CREDENTIALS), copies the username/password to the
// clipboard instead of trying to type into a site we do not control.

function isUnnamed(video) {
  const title = String(video.title || "")
    .trim()
    .toLowerCase();
  return !title || title === "untitled";
}

// SHA-256 via Web Crypto (available on https and localhost). The LG password
// is stored only as this hash, in src/api.js.
async function sha256(value) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function checkLgPassword(value) {
  if (!LG_PASSWORD_HASH) return false;
  return (await sha256(value)) === LG_PASSWORD_HASH;
}

export default function LinksPage() {
  const navigate = useNavigate();
  const collection = COLLECTIONS.find((c) => c.kind === "links");

  const [websites, setWebsites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [toast, setToast] = useState(null);
  // The login assistant for the card last opened: a small panel with the
  // username and Copy user / Copy pass buttons (the page cannot fill another
  // site's form, so this is the closest it gets).
  const [helper, setHelper] = useState(null);
  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem("lg-unlocked") === "yes",
  );

  const abortRef = useRef(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setLoadError("");
    try {
      const rows = await fetchVideos(collection.id, {
        signal: controller.signal,
      });
      if (requestId !== requestIdRef.current) return;
      setWebsites(rows);
    } catch (err) {
      if (err?.name === "AbortError") return;
      if (requestId !== requestIdRef.current) return;
      console.error("LOAD ERROR:", err);
      setWebsites([]);
      setLoadError("Could not load websites. Check your connection and retry.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [collection.id]);

  useEffect(() => {
    document.title = collection.title;
  }, [collection.title]);

  useEffect(() => {
    if (!unlocked) return;
    setQuery("");
    setWebsites([]);
    window.scrollTo({ top: 0 });
    load();
    return () => abortRef.current?.abort();
  }, [load, unlocked]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Credential per URL, computed once per list change.
  const credentials = useMemo(() => {
    const map = new Map();
    for (const v of websites) map.set(v.url, credentialFor(v));
    return map;
  }, [websites]);

  async function handleAdd(payload) {
    setSubmitting(true);
    try {
      const added = await addVideo({ ...payload, collection: collection.id });
      setWebsites((prev) => [
        added,
        ...prev.filter((v) => v.url !== added.url),
      ]);
      setFormOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRename(url, title) {
    const previous = websites;
    setWebsites((prev) =>
      prev.map((v) => (v.url === url ? { ...v, title } : v)),
    );
    try {
      await renameTitle({ url, title, collection: collection.id });
    } catch (err) {
      console.error("RENAME ERROR:", err);
      setWebsites(previous);
      alert("Could not rename that website.");
    }
  }

  async function handleDelete(url) {
    setWebsites((prev) => prev.filter((v) => v.url !== url));
    try {
      await deleteVideo({ url, collection: collection.id });
    } finally {
      load();
    }
  }

  function openSite(video) {
    const cred = credentials.get(video.url);
    // Open the site's login page when it is known (fetching a login-path probe
    // takes time, so the tab opens on the site URL first and is navigated to the
    // login page a moment later if one was found). The tab must open
    // synchronously inside the click or the popup blocker eats it.
    const win = window.open(video.url, "_blank", "noopener,noreferrer");
    if (!cred) return;

    if (cred.username) copyText(cred.username);
    const userCopied = !!cred.username;
    setHelper({
      id: Date.now(),
      url: video.url,
      title: cardTitle(video, cred) || displayTitle(video),
      user: cred.username || "",
      hasPass: !!cred.password,
      pass: cred.password || "",
      userCopied,
    });
    setToast(null);

    if (win) {
      resolveLoginUrl(video.url).then((loginUrl) => {
        if (loginUrl && loginUrl !== video.url) {
          try {
            win.location.replace(loginUrl);
          } catch {
            // Some browsers do not let a page navigate a noopener tab it
            // opened; the user still lands on the site and can click Log in.
          }
        }
      });
    }
  }

  function copyField(field) {
    const value = field === "user" ? helper.user : helper.pass;
    const copied = copyText(value);
    setHelper((h) => (h ? { ...h, copiedField: copied ? field : null } : h));
    setToast({
      id: Date.now(),
      ok: copied,
      text: copied
        ? `${field === "user" ? "Username" : "Password"} copied — paste it into the login tab.`
        : "Could not copy — select the value in the panel instead.",
    });
  }

  function randomCollection() {
    const others = COLLECTIONS.filter((c) => c.id !== collection.id);
    const pick = others[Math.floor(Math.random() * others.length)];
    navigate(`/collection/${encodeURIComponent(pick.id)}`);
  }

  if (!unlocked) {
    return (
      <LockScreen
        title="LG is locked"
        message="Enter the LG password to open the websites list."
        check={checkLgPassword}
        onUnlock={() => {
          sessionStorage.setItem("lg-unlocked", "yes");
          setUnlocked(true);
        }}
      />
    );
  }

  const filtered = query
    ? websites.filter((v) =>
        cardTitle(v, credentials.get(v.url))
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
    : websites;

  return (
    <div className="page" style={{ "--accent": collection.accent }}>
      <Hero collection={collection} count={websites.length} />

      <CollectionNav current={collection.id} />

      <section className="add-panel">
        <button
          type="button"
          className="add-toggle"
          onClick={() => setFormOpen((v) => !v)}
          aria-expanded={formOpen}
        >
          <span className="add-toggle-icon">{formOpen ? "✕" : "＋"}</span>
          <span>{formOpen ? "Close" : "Add a website"}</span>
        </button>
        {formOpen && (
          <AddSiteForm
            collection={collection}
            submitting={submitting}
            onSubmit={handleAdd}
          />
        )}
      </section>

      <section className="gallery">
        <div className="gallery-head">
          <h2>
            {filtered.length} {filtered.length === 1 ? "website" : "websites"}
          </h2>
          <div className="gallery-tools">
            <input
              className="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="🔍 Search websites…"
            />
            <button type="button" className="btn-ghost" onClick={load}>
              ⟳ Refresh
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={randomCollection}
            >
              🎲 Surprise me
            </button>
          </div>
        </div>

        {toast && (
          <div
            className={"lg-toast" + (toast.ok ? "" : " error")}
            role="status"
            key={toast.id}
          >
            <span>{toast.ok ? "🔑" : "⚠️"}</span>
            <span>{toast.text}</span>
          </div>
        )}

        {helper && (
          <div
            className="lg-login-helper"
            role="region"
            aria-label="Login helper"
          >
            <div className="lg-login-head">
              <span className="lg-login-title">🔑 Login to {helper.title}</span>
              <button
                type="button"
                className="lg-login-close"
                aria-label="Close login helper"
                onClick={() => setHelper(null)}
              >
                ✕
              </button>
            </div>
            <p className="lg-login-note">
              A browser page cannot sign in to another website for you. The
              login page was opened in a new tab — use the buttons to fill it.
            </p>
            <div className="lg-login-row">
              <span className="lg-login-label">Username</span>
              <code className="lg-login-value">{helper.user || "—"}</code>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => copyField("user")}
                disabled={!helper.user}
              >
                {helper.copiedField === "user" ? "✓ Copied" : "Copy user"}
              </button>
            </div>
            <div className="lg-login-row">
              <span className="lg-login-label">Password</span>
              <code className="lg-login-value">
                {helper.hasPass ? "••••••••" : "—"}
              </code>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => copyField("pass")}
                disabled={!helper.hasPass}
              >
                {helper.copiedField === "pass" ? "✓ Copied" : "Copy pass"}
              </button>
            </div>
            <p className="lg-login-steps">
              1. In the new tab, paste the <b>username</b> (Ctrl+V). 2. Click
              <b> Copy pass</b> here, paste it into the password field, and
              press Log in.
            </p>
          </div>
        )}

        {loading ? (
          <div className="video-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div className="video-card skeleton" key={i}>
                <div className="preview" />
                <div className="skeleton-line" />
                <div className="skeleton-line short" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="empty-state">
            <span>😕</span>
            <p>{loadError}</p>
            <button type="button" className="btn-primary" onClick={load}>
              Try again
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <span>{query ? "🔍" : "🌐"}</span>
            <p>
              {query
                ? `No websites match "${query}".`
                : "Nothing here yet — add your first website above!"}
            </p>
          </div>
        ) : (
          <div className="video-grid">
            {filtered.map((video, i) => (
              <VideoCard
                key={video.url}
                index={i}
                video={{
                  ...video,
                  // An unnamed row takes the credential's title, e.g. "Room";
                  // api.displayTitle otherwise falls back to the URL's name.
                  title:
                    cardTitle(video, credentials.get(video.url)) ||
                    displayTitle(video),
                  // Force the website layout: a favicon/thumbnail is used when
                  // the row has one, otherwise the browser tries the site's own
                  // favicon, and a failed image never embeds the site in an
                  // iframe the way a video card would.
                  isLink: true,
                }}
                accent={collection.accent}
                onRename={handleRename}
                onDelete={handleDelete}
                onOpen={openSite}
                hasCredential={!!credentials.get(video.url)}
              />
            ))}
          </div>
        )}
      </section>

      <footer className="footer">
        <span>Made with ⚡ in React</span>
        <span className="dot">•</span>
        <span>{collection.title}</span>
      </footer>
    </div>
  );
}

// Card title: the row's own title, else the credential's title, else the site
// host. `siteLabel` in api.js would turn a credential-only entry's URL into a
// name; keeping it to the host reads better for a plain website.
function cardTitle(video, cred) {
  if (!isUnnamed(video)) return video.title;
  const entry = entryFor(video);
  if (entry && entryTitle(entry)) return entryTitle(entry);
  if (cred && cred.title) return cred.title;
  return ""; // let api.displayTitle fall back to the URL
}

function Hero({ collection, count }) {
  return (
    <header className="hero">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-content">
        <span className="hero-badge">{collection.emoji} Collection</span>
        <h1>{collection.title}</h1>
        <p className="hero-sub">
          {count === 0
            ? "Your personal website list awaits its first entry."
            : `${count} ${count === 1 ? "website" : "websites"} saved in this collection.`}
        </p>
        {!hasSecretStore() && (
          <p className="hero-sub lg-warn">
            No LG credentials are set on this build — cards open as plain links.
          </p>
        )}
      </div>
    </header>
  );
}

function AddSiteForm({ collection, submitting, onSubmit }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!url.trim()) {
      setError("Paste a website URL first.");
      return;
    }
    try {
      await onSubmit({ url: url.trim(), title: title.trim() });
      setUrl("");
      setTitle("");
    } catch (err) {
      setError(String(err.message || err));
    }
  }

  return (
    <form className="add-form" onSubmit={submit}>
      <div className="fields">
        <label className="field">
          <span>Website URL</span>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            autoFocus
          />
        </label>
        <label className="field">
          <span>Name (optional)</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Website name"
          />
        </label>
      </div>
      {error && <p className="form-error">⚠️ {error}</p>}
      <button type="submit" className="btn-primary" disabled={submitting}>
        {submitting ? "⏳ Adding…" : `🚀 Add to ${collection.short}`}
      </button>
    </form>
  );
}
