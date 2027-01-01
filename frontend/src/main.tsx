import './i18n';
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { router } from "./router";
import { SessionTerminatedModal } from "./features/auth";
import "highlight.js/styles/github-dark-dimmed.min.css";
import "./index.css";

// Automatically reload with fresh bundle when a new build changes chunk hashes
window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  window.location.reload();
});

window.addEventListener("error", (event) => {
  if (event?.message && event.message.includes("Failed to fetch dynamically imported module")) {
    window.location.reload();
  }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <RouterProvider router={router} />
      <SessionTerminatedModal />
      <Toaster position="bottom-right" richColors closeButton duration={3500} />
    </ErrorBoundary>
  </StrictMode>
);
