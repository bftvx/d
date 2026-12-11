import { Navigate, Route, Routes } from "react-router-dom";
import CollectionPage from "./pages/CollectionPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/collection/Asian" replace />} />
      <Route path="/collection/:id" element={<CollectionPage />} />
      <Route path="*" element={<Navigate to="/collection/Asian" replace />} />
    </Routes>
  );
}
