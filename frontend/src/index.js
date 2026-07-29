import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/index.css";
import App from "@/App";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

const root = ReactDOM.createRoot(document.getElementById("root"));

// Global safety net: wavesurfer.js and similar libs can raise DOMException 'signal is aborted
// without reason' on rapid unmount which surfaces as an unhandled promise rejection and
// triggers CRA's red overlay. Suppress just AbortError so we don't hide real bugs.
window.addEventListener("unhandledrejection", (e) => {
  const r = e.reason;
  if (r && (r.name === "AbortError" || String(r).includes("AbortError") || String(r).includes("aborted"))) {
    e.preventDefault();
  }
});

root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
