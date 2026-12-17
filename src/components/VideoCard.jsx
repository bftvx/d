import { useEffect, useMemo, useRef, useState } from "react";
import {
  DELETE_PASSWORD,
  IMAGE_REFERRER_POLICY,
  displayTitle,
  imageSources,
  metaLabel,
} from "../api";

// Small inline icons. Emoji (▶️ ✏️ 🗑️) render as mismatched, coloured boxes on
// different platforms; these stay crisp and inherit `currentColor`.
const IconPlay = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);

const IconPencil = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
  </svg>
);

const IconTrash = () => (
  <svg
    viewBox="0 0 24 24"
    width="14"
    height="14"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6l-1 14H6L5 6" />
  </svg>
);

// A key, for a website card that carries a saved credential.
const IconKey = () => (
  <svg
    viewBox="0 0 24 24"
    width="13"
    height="13"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="7.5" cy="15.5" r="4.5" />
    <path d="M10.7 12.3 21 2" />
    <path d="m16 7 3 3" />
  </svg>
);

// Favicon of a site's host. Loading it may fail silently (many sites block
// cross-origin image requests or do not serve /favicon.ico), in which case
// the placeholder stays; it is never an error worth surfacing.
function faviconUrl(url) {
  try {
    const host = new URL(url).hostname;
    return host ? `https://${host}/favicon.ico` : "";
  } catch {
    return "";
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return String(url || "");
  }
}

// A video card. If the video has a thumbnail it is shown; otherwise the video
// itself is embedded and plays right here on the page, as it did before.
export default function VideoCard({
  video,
  index,
  accent,
  onRename,
  onDelete,
  onOpen,
  hasCredential = false,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(video.title);
  // A website card (the LG page) never embeds the site in an iframe: the play
  // button opens it in a new tab instead. Its image is the row's thumbnail if
  // it has one, else the site's favicon.
  const isLink = !!video.isLink;
  // Candidate URLs for this video's still, most reliable first. Some stored
  // formats fail while others for the same file succeed, so we walk the list.
  const sources = useMemo(() => {
    const list = imageSources(video.image);
    if (!isLink) return list;
    const fav = faviconUrl(video.url);
    return fav ? [...list, fav] : list;
  }, [video.image, video.url, isLink]);
  const [attempt, setAttempt] = useState(0);

  // "loading" -> "ready" | "failed" (failed = no thumbnail, fall back to player)
  const [imageState, setImageState] = useState(
    sources.length ? "loading" : "failed",
  );
  const inputRef = useRef(null);

  const title = displayTitle(video);
  const meta = metaLabel(video);

  // A website card (LG) hands the click to its page, which opens the site and
  // carries the credential. A video card opens in a new tab as before.
  function open() {
    if (onOpen) onOpen(video);
    else if (isLink) window.open(video.url, "_blank", "noopener,noreferrer");
    else window.open(video.url, "_blank");
  }

  // A new image on the same card (e.g. after a reload) starts from the top of
  // the candidate list again.
  useEffect(() => {
    setAttempt(0);
    setImageState(sources.length ? "loading" : "failed");
  }, [sources]);

  function handleImageError() {
    // Try the next URL form before giving up and embedding the player.
    if (attempt + 1 < sources.length) setAttempt(attempt + 1);
    else setImageState("failed");
  }

  function commit() {
    setEditing(false);
    const next = draft.trim() || "Untitled";
    if (next !== video.title) onRename(video.url, next);
    else setDraft(video.title);
  }

  function requestDelete() {
    const pw = prompt("Delete password:");
    if (pw === null) return;
    if (pw !== DELETE_PASSWORD) {
      alert("Wrong password");
      return;
    }
    onDelete(video.url);
  }

  const showImage = imageState !== "failed";

  return (
    <article
      className="video-card"
      style={{
        "--accent": accent,
        animationDelay: `${Math.min(index, 12) * 45}ms`,
      }}
    >
      <div className="preview">
        {showImage ? (
          <img
            className={
              "custom-image" + (imageState === "ready" ? " loaded" : "")
            }
            src={sources[attempt]}
            alt={title}
            loading="lazy"
            decoding="async"
            referrerPolicy={IMAGE_REFERRER_POLICY}
            onClick={open}
            onLoad={() => setImageState("ready")}
            onError={handleImageError}
          />
        ) : isLink ? (
          // Website without a usable image: a clickable placeholder, never an
          // iframe (many sites refuse to be framed and would show an error).
          <button
            type="button"
            className="link-placeholder"
            onClick={open}
            aria-label={`Open ${title}`}
          >
            <span className="link-placeholder-globe" aria-hidden="true">
              🌐
            </span>
            <span className="link-placeholder-host">{hostOf(video.url)}</span>
          </button>
        ) : (
          <iframe
            src={video.url}
            title={title}
            allowFullScreen
            loading="lazy"
          />
        )}

        {showImage && (
          <>
            <span className="preview-scrim" aria-hidden="true" />
            <span className="play-badge" aria-hidden="true">
              <IconPlay />
            </span>
          </>
        )}
        {index === 0 && <span className="new-ribbon">New</span>}
      </div>

      <div className="card-body">
        {editing ? (
          <input
            ref={inputRef}
            className="title-edit"
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") {
                setDraft(video.title);
                setEditing(false);
              }
            }}
          />
        ) : (
          <h3
            className="title"
            title={title}
            onDoubleClick={() => setEditing(true)}
          >
            {title}
          </h3>
        )}

        <div className="card-meta">
          <span className="meta-site">{meta}</span>
          {hasCredential && (
            <span className="cred-badge" title="Saved credential">
              <IconKey /> Login
            </span>
          )}
        </div>

        <div className="actions">
          {onOpen ? (
            <button
              type="button"
              className="action-btn"
              title={hasCredential ? "Open (copies login)" : "Open"}
              onClick={open}
            >
              <IconPlay />
            </button>
          ) : (
            <a
              className="action-btn"
              href={video.url}
              target="_blank"
              rel="noreferrer"
              title="Open"
            >
              <IconPlay />
            </a>
          )}
          <button
            type="button"
            className="action-btn"
            title="Rename"
            onClick={() => setEditing(true)}
          >
            <IconPencil />
          </button>
          <button
            type="button"
            className="action-btn delete-btn"
            title="Delete"
            onClick={requestDelete}
          >
            <IconTrash />
          </button>
        </div>
      </div>
    </article>
  );
}
