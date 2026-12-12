import { useEffect, useRef, useState } from "react";
import { DELETE_PASSWORD, accentForUrl, displayTitle, metaLabel } from "../api";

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

// A video URL rendered as a card. Third-party player pages almost never allow
// embedding (X-Frame-Options), so this never uses an iframe: it shows the saved
// thumbnail when there is one, and otherwise a designed placeholder built from
// the video's own URL. Clicking always opens the video in a new tab.
export default function VideoCard({
  video,
  index,
  accent,
  onRename,
  onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(video.title);
  // "loading" -> "ready" | "broken"
  const [imageState, setImageState] = useState(
    video.image ? "loading" : "none",
  );
  const inputRef = useRef(null);

  const title = displayTitle(video);
  const meta = metaLabel(video);
  const hue = accentForUrl(video.url);

  // A new image on the same card (e.g. after a reload) must reset the fade-in.
  useEffect(() => {
    setImageState(video.image ? "loading" : "none");
  }, [video.image]);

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

  const showImage = video.image && imageState !== "broken";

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
        {/* Placeholder is always mounted: it shows while the image loads and
            stays as the final artwork if the image never arrives. It is pure
            art, no text: the site name lives only in the meta line below. */}
        <div
          className={"placeholder" + (imageState === "ready" ? " faded" : "")}
        />

        {showImage && (
          <img
            className={
              "custom-image" + (imageState === "ready" ? " loaded" : "")
            }
            src={video.image}
            alt=""
            loading="lazy"
            onLoad={() => setImageState("ready")}
            onError={() => setImageState("broken")}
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
