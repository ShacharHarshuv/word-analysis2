import { Navigate, Route, Routes } from "react-router-dom";

import { AppLayout } from "./layout/AppLayout.js";
import { CorpusSenseEstimatedCountDetailPage } from "./pages/CorpusSenseEstimatedCountDetailPage.js";
import { CorpusSenseEstimatedCountsPage } from "./pages/CorpusSenseEstimatedCountsPage.js";
import { DictionarySenseGeneratedExamplesPage } from "./pages/DictionarySenseGeneratedExamplesPage.js";
import { RawFrequenciesPage } from "./pages/RawFrequenciesPage.js";

export function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/corpus-sense-estimated-counts" replace />} />
        <Route
          path="/corpus-sense-estimated-counts"
          element={<CorpusSenseEstimatedCountsPage />}
        />
        <Route
          path="/dictionary-sense-generated-examples"
          element={<DictionarySenseGeneratedExamplesPage />}
        />
        <Route path="/raw-frequencies" element={<RawFrequenciesPage />} />
        <Route
          path="/corpus-sense-estimated-counts/:headword/:senseId"
          element={<CorpusSenseEstimatedCountDetailPage />}
        />
      </Route>
    </Routes>
  );
}
