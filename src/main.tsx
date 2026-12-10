import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { App } from "./App";
import { RootBoundary } from "./features/shared/Recovery";

ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><RootBoundary><App /></RootBoundary></React.StrictMode>);

if ("serviceWorker" in navigator && location.protocol === "https:" && !/claude|anthropic/.test(location.hostname)) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => {}); });
}
