import { useCallback, useEffect, useRef, useState } from "react";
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

export default function CollectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const collection = getCollection(id);

  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");

  // Lets a newer load cancel an older one, and keeps late responses from an
  // older collection out of the current one.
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
      if (requestId !== requestIdRef.current) return; // stale response
      setVideos(rows);
    } catch (err) {
      if (err?.name === "AbortError") return;
      if (requestId !== requestIdRef.current) return;
      console.error("LOAD ERROR:", err);
      setVideos([]);
      setLoadError("Could not load videos. Check your connection and retry.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [collection.id]);

  useEffect(() => {
    document.title = collection.title;
  }, [collection.title]);

  useEffect(() => {
    setQuery("");
    setVideos([]); // never show the previous collection's cards
    window.scrollTo({ top: 0 });
    load();
    return () => abortRef.current?.abort();
  }, [load]);

  async function handleAdd(payload) {
    setSubmitting(true);
    try {
      const added = await addVideo({ ...payload, collection: collection.id });
      // Put the new card at the top straight away. Previously this called load(),
      // which swapped the whole grid for skeletons; every existing card then
      // re-mounted and replayed its staggered entry animation, so the list looked
      // like it was shuffling. Existing cards now keep their place and only the
      // new one animates in. A refresh is no longer needed to "fix" the order.
      setVideos((prev) => [added, ...prev.filter((v) => v.url !== added.url)]);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRename(url, title) {
    const previous = videos;
    setVideos((prev) => prev.map((v) => (v.url === url ? { ...v, title } : v)));
    try {
      await renameTitle({ url, title, collection: collection.id });
    } catch (err) {
      console.error("RENAME ERROR:", err);
      setVideos(previous); // put the old title back
      alert("Could not rename that video.");
    }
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

  const filtered = query
    ? videos.filter((v) => v.title.toLowerCase().includes(query.toLowerCase()))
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
            <button
              type="button"
              className="btn-ghost"
              onClick={randomCollection}
            >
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
          {count === 0
            ? "Your personal video library awaits its first entry."
            : `${count} ${count === 1 ? "video" : "videos"} saved in this collection.`}
        </p>
      </div>
    </header>
  );
}
