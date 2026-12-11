import { useRef, useState } from "react";
import { DELETE_PASSWORD } from "../api";

export default function VideoCard({ video, index, accent, onRename, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(video.title);
  const [useIframe, setUseIframe] = useState(false);
  const inputRef = useRef(null);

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

  return (
    <article
      className="video-card"
      style={{ "--accent": accent, animationDelay: `${Math.min(index, 12) * 45}ms` }}
    >
      <div className="preview">
        {video.image && !useIframe ? (
          <img
            className="custom-image"
            src={video.image}
            alt={video.title}
            onClick={() => window.open(video.url, "_blank")}
            onError={() => setUseIframe(true)}
            loading="lazy"
          />
        ) : (
          <iframe
            src={video.url}
            title={video.title}
            allowFullScreen
            loading="lazy"
          />
        )}
        <span className="preview-glow" aria-hidden="true" />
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
            title="Double-click to rename"
            onDoubleClick={() => setEditing(true)}
          >
            {video.title}
          </h3>
        )}

        <div className="actions">
          <a
            className="action-btn"
            href={video.url}
            target="_blank"
            rel="noreferrer"
            title="Open"
          >
            ▶️
          </a>
          <button
            type="button"
            className="action-btn"
            title="Rename"
            onClick={() => setEditing(true)}
          >
            ✏️
          </button>
          <button
            type="button"
            className="action-btn delete-btn"
            title="Delete"
            onClick={requestDelete}
          >
            🗑️
          </button>
        </div>
      </div>
    </article>
  );
}
