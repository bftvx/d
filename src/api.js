import { useState } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import CollectionPage from "./pages/CollectionPage";
import LockScreen from "./components/LockScreen";

// Re-mounts CollectionPage whenever the collection changes, so no state
// (videos, search, form input, scroll position) leaks between collections.
function CollectionRoute() {
  const { id } = useParams();
  return <CollectionPage key={id} />;
}

export default function App() {
  // The whole site sits behind one lock. Unlocking once (for the session)
  // opens every collection.
  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem("unlocked") === "yes",
  );

  if (!unlocked) {
    return (
      <LockScreen
        title="This site is locked"
        onUnlock={() => {
          sessionStorage.setItem("unlocked", "yes");
          setUnlocked(true);
        }}
      />
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/collection/Asian" replace />} />
      <Route path="/collection/:id" element={<CollectionRoute />} />
      <Route path="*" element={<Navigate to="/collection/Asian" replace />} />
    </Routes>
  );
}
