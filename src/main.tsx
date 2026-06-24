import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import PrismtekApp from "./App";
import "./siteThemeSoftener.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Root container was not found.");
}

createRoot(container).render(
  <StrictMode>
    <PrismtekApp />
  </StrictMode>
);
