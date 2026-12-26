import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { isTauriRuntime } from "./platform";
import "./styles/widget.css";

if (isTauriRuntime()) {
  document.documentElement.classList.add("is-tauri");
}

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root-Element fehlt.");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
