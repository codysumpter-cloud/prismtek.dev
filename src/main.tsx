import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import RevampedApp from "./RevampedApp";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Root container was not found.");
}

createRoot(container).render(
  <StrictMode>
    <RevampedApp />
  </StrictMode>
);
