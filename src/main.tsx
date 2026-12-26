import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { isTauriRuntime } from "./platform";
import "./styles/widget.css";

if (isTauriRuntime()) {
  document.documentElement.classList.add("is-tauri");
}

const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
document.documentElement.dataset.theme = prefersDark ? "dark" : "light";
document.documentElement.style.colorScheme = prefersDark ? "dark" : "light";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root-Element fehlt.");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
