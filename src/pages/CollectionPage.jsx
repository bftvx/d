import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  COLLECTIONS,
  addVideo,
  deleteVideo,
  fetchVideos,
  getCollection,
  renameTitle,
} from "../api";
import CollectionNav from "../components/CollectionNav";
import AddVideoForm from "../components/AddVideoForm";
import VideoCard from "../components/VideoCard";
import LockScreen from "../components/LockScreen";

export default function CollectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const collection = getCollection(id);

  // The original site locked only the Asian collection (session-wide).
  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem("unlocked") === "yes"
  );

  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");

  const isLocked = collection.locked && !unlocked;

  const load = useCallback(async () => {
    if (isLocked) return;
    setLoading(true);
    setLoadError("");
    try {
      const rows = await fetchVideos(collection.id);
      setVideos(rows);
    } catch (err) {
      console.error("LOAD ERROR:", err);
      setLoadError("Could not load videos. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, [collection.id, isLocked]);

  useEffect(() => {
    document.title = collection.title;
  }, [collection.title]);

  useEffect(() => {
    setQuery("");
    load();
  }, [load]);

  function unlock() {
    sessionStorage.setItem("unlocked", "yes");
    setUnlocked(true);
  }

  async function handleAdd(payload) {
    setSubmitting(true);
    try {
      await addVideo({ ...payload, collection: collection.id });
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRename(url, title) {
    setVideos((prev) =>
      prev.map((v) => (v.url === url ? { ...v, title } : v))
    );
    await renameTitle({ url, title, collection: collection.id });
    load();
  }

  async function handleDelete(url) {
    setVideos((prev) => prev.filter((v) => v.url !== url));
    try {
      await deleteVideo({ url, collection: collection.id });
    } finally {
      load();
    }
  }

  function randomCollection() {
    const others = COLLECTIONS.filter((c) => c.id !== collection.id);
    const pick = others[Math.floor(Math.random() * others.length)];
    navigate(`/collection/${encodeURIComponent(pick.id)}`);
  }

  if (isLocked) {
    return (
      <div className="page" style={{ "--accent": collection.accent }}>
        <Hero collection={collection} count={null} />
        <LockScreen collection={collection} onUnlock={unlock} />
      </div>
    );
  }

  const filtered = query
    ? videos.filter((v) =>
        v.title.toLowerCase().includes(query.toLowerCase())
      )
    : videos;

  return (
    <div className="page" style={{ "--accent": collection.accent }}>
      <Hero collection={collection} count={videos.length} />

      <CollectionNav current={collection.id} />

      <AddVideoForm
        collection={collection}
        submitting={submitting}
        onSubmit={handleAdd}
      />

      <section className="gallery">
        <div className="gallery-head">
          <h2>
            {filtered.length} {filtered.length === 1 ? "video" : "videos"}
          </h2>
          <div className="gallery-tools">
            <input
              className="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="🔍 Search titles…"
            />
            <button type="button" className="btn-ghost" onClick={load}>
              ⟳ Refresh
            </button>
            <button type="button" className="btn-ghost" onClick={randomCollection}>
              🎲 Surprise me
            </button>
          </div>
        </div>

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
            <span>{query ? "🔍" : "🎬"}</span>
            <p>
              {query
                ? `No videos match "${query}".`
                : "Nothing here yet — add your first video above!"}
            </p>
          </div>
        ) : (
          <div className="video-grid">
            {filtered.map((video, i) => (
              <VideoCard
                key={video.url}
                index={i}
                video={video}
                accent={collection.accent}
                onRename={handleRename}
                onDelete={handleDelete}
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

function Hero({ collection, count }) {
  return (
    <header className="hero">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-content">
        <span className="hero-badge">{collection.emoji} Collection</span>
        <h1>{collection.title}</h1>
        <p className="hero-sub">
          {count === null
            ? "Enter the password to reveal this collection."
            : count === 0
            ? "Your personal video library awaits its first entry."
            : `${count} ${count === 1 ? "video" : "videos"} saved in this collection.`}
        </p>
      </div>
    </header>
  );
}
