import { useEffect } from "react";
import { BrowserRouter } from "react-router-dom";
import { SyncChip } from "../features/sync/SyncChip";
import { startSync } from "../services/sync";
import { ErrorBoundary } from "./ErrorBoundary";
import { AppRoutes } from "./router";

export function App() {
  useEffect(() => startSync(), []);
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SyncChip />
        <AppRoutes />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
