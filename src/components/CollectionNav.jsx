import { NavLink } from "react-router-dom";
import { COLLECTIONS } from "../api";

export default function CollectionNav({ current }) {
  const currentMeta = COLLECTIONS.find((c) => c.id === current);

  return (
    <nav className="collection-nav" aria-label="Collections">
      {COLLECTIONS.map((c) => {
        const isActive = c.id === currentMeta?.id;
        return (
          <NavLink
            key={c.id}
            to={`/collection/${encodeURIComponent(c.id)}`}
            className={"nav-pill" + (isActive ? " active" : "")}
            style={{ "--accent": c.accent }}
          >
            <span className="pill-emoji">{c.emoji}</span>
            <span>{c.short}</span>
            {c.locked && <span className="pill-lock">🔒</span>}
          </NavLink>
        );
      })}
    </nav>
  );
}
