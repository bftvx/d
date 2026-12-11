import { useRef, useState } from "react";

// Drag & drop image picker with preview and remove button.
export default function ImageDropZone({ file, preview, onChange, onRemove }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function pick(fileList) {
    const f = fileList && fileList[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      alert("Please select an image file.");
      return;
    }
    onChange(f);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files);
  }

  return (
    <div
      className={"drop-zone" + (dragging ? " dragging" : "") + (preview ? " has-image" : "")}
      onClick={() => {
        if (!preview) inputRef.current?.click();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setDragging(false);
      }}
      onDrop={handleDrop}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
      }}
    >
      {preview ? (
        <div className="image-preview">
          <img src={preview} alt="Selected preview" />
          <button
            type="button"
            className="remove-image"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label="Remove image"
          >
            ×
          </button>
        </div>
      ) : (
        <div className="drop-content">
          <span className="drop-emoji">🖼️</span>
          <strong>Drag &amp; drop an image here</strong>
          <span>or click to select</span>
          <small>Image is optional</small>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        value={file ? "" : ""}
        onChange={(e) => {
          pick(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
