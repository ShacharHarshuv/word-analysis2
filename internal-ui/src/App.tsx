import { Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "./layout/AppLayout.js";
import { CorpusSenseEstimatedCountsPage } from "./pages/CorpusSenseEstimatedCountsPage.js";

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/corpus-sense-estimated-counts" replace />} />
        <Route
          path="/corpus-sense-estimated-counts"
          element={<CorpusSenseEstimatedCountsPage />}
        />
      </Route>
    </Routes>
  );
}
