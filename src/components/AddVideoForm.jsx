import { useEffect, useState } from "react";
import ImageDropZone from "./ImageDropZone";

export default function AddVideoForm({ collection, submitting, onSubmit }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  // A half-typed URL or image must not follow the user into another collection.
  useEffect(() => {
    setUrl("");
    setTitle("");
    setFile(null);
    setPreview("");
    setError("");
  }, [collection.id]);

  function setImage(f) {
    setFile(f);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(f);
  }

  function removeImage() {
    setFile(null);
    setPreview("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!url.trim()) {
      setError("Paste a URL first.");
      return;
    }
    try {
      await onSubmit({ url: url.trim(), title: title.trim(), imageFile: file });
      setUrl("");
      setTitle("");
      removeImage();
    } catch (err) {
      setError(String(err.message || err));
    }
  }

  return (
    <section className={"add-panel" + (open ? " open" : "")}>
      <button
        type="button"
        className="add-toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="add-toggle-icon">{open ? "✕" : "＋"}</span>
        <span>{open ? "Close" : "Add a video"}</span>
      </button>

      {open && (
        <form className="add-form" onSubmit={handleSubmit}>
          <div className="fields">
            <label className="field">
              <span>Video URL</span>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Paste URL"
                autoFocus
              />
            </label>
            <label className="field">
              <span>Title</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Video title"
              />
            </label>
          </div>

          <ImageDropZone
            file={file}
            preview={preview}
            onChange={setImage}
            onRemove={removeImage}
          />

          {error && <p className="form-error">⚠️ {error}</p>}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "⏳ Adding…" : `🚀 Add to ${collection.short}`}
          </button>
        </form>
      )}
    </section>
  );
}
