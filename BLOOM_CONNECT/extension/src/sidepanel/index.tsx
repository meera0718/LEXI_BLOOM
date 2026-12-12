import React from "react";
import ReactDOM from "react-dom/client";
import "@connect/styles/extension.css";
import { SidePanelApp } from "@connect/sidepanel/SidePanelApp";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <SidePanelApp />
  </React.StrictMode>
);
