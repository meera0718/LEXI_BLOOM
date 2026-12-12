import React from "react";
import ReactDOM from "react-dom/client";
import "@connect/styles/extension.css";
import { OptionsApp } from "@connect/options/OptionsApp";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <OptionsApp />
  </React.StrictMode>
);
