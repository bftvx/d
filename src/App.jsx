import { Navigate, Route, Routes, useParams } from "react-router-dom";
import CollectionPage from "./pages/CollectionPage";

// Re-mounts CollectionPage whenever the collection changes, so no state
// (videos, search, form input, scroll position) leaks between collections.
function CollectionRoute() {
  const { id } = useParams();
  return <CollectionPage key={id} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/collection/Asian" replace />} />
      <Route path="/collection/:id" element={<CollectionRoute />} />
      <Route path="*" element={<Navigate to="/collection/Asian" replace />} />
    </Routes>
  );
}
