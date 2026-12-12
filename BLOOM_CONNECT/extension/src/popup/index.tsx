import React from "react";
import ReactDOM from "react-dom/client";
import "@connect/styles/extension.css";
import { PopupApp } from "@connect/popup/PopupApp";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PopupApp />
  </React.StrictMode>
);
