import { useEffect, useMemo, useRef, useState } from "react";
import {
  DELETE_PASSWORD,
  IMAGE_REFERRER_POLICY,
  accentForUrl,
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

// A video URL rendered as a card. The thumbnail is the whole point of the card:
// a real still from the video is shown whenever one exists. The generated
// gradient is a last-resort fallback, used only when there is no image at all or
// every candidate URL fails, so a card is never an empty black rectangle.
export default function VideoCard({
  video,
  index,
  accent,
  onRename,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(video.title);
  // Candidate URLs for this video's still, most reliable first. Some stored
  // formats fail while others for the same file succeed, so we walk the list.
  const sources = useMemo(() => imageSources(video.image), [video.image]);
  const [attempt, setAttempt] = useState(0);

  // "loading" -> "ready" | "broken" (broken = every candidate failed)
  const [imageState, setImageState] = useState(
    sources.length ? "loading" : "none",
  );
  const inputRef = useRef(null);

  const title = displayTitle(video);
  const meta = metaLabel(video);
  const hue = accentForUrl(video.url);

  // A new image on the same card (e.g. after a reload) starts from the top of
  // the candidate list again.
  useEffect(() => {
    setAttempt(0);
    setImageState(sources.length ? "loading" : "none");
  }, [sources]);

  function handleImageError() {
    // Try the next URL form before giving up and showing the gradient.
    if (attempt + 1 < sources.length) setAttempt(attempt + 1);
    else setImageState("broken");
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

  const showImage = sources.length > 0 && imageState !== "broken";

  return (
    <article
      className="video-card"
      style={{
        "--accent": accent,
        "--card-hue": hue,
        animationDelay: `${Math.min(index, 12) * 45}ms`,
      }}
    >
      <a
        className="preview"
        href={video.url}
        target="_blank"
        rel="noreferrer"
        title={title}
      >
        {/* Fallback art only: it is what remains when this video has no usable
            still, so it must never cover a thumbnail that could load. */}
        <div
          className={"placeholder" + (imageState === "ready" ? " faded" : "")}
        />

        {showImage && (
          <img
            className={
              "custom-image" + (imageState === "ready" ? " loaded" : "")
            }
            src={sources[attempt]}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy={IMAGE_REFERRER_POLICY}
            onLoad={() => setImageState("ready")}
            onError={handleImageError}
          />
        )}

        <span className="preview-scrim" aria-hidden="true" />
        <span className="play-badge" aria-hidden="true">
          <IconPlay />
        </span>
        {index === 0 && <span className="new-ribbon">New</span>}
      </a>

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
        </div>

        <div className="actions">
          <a
            className="action-btn"
            href={video.url}
            target="_blank"
            rel="noreferrer"
            title="Open"
          >
            <IconPlay />
          </a>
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
