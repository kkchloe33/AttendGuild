import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

const style = document.createElement("style");
style.textContent = `
  ::-webkit-scrollbar{width:2px!important;height:2px!important}
  ::-webkit-scrollbar-track{background:transparent!important}
  ::-webkit-scrollbar-thumb{background:hsl(240 4% 42% / 0.25)!important;border-radius:9999px!important}
  ::-webkit-scrollbar-thumb:hover{background:hsl(240 4% 42% / 0.4)!important}
  ::-webkit-scrollbar-button{display:none!important;width:0!important;height:0!important}
  ::-webkit-scrollbar-corner{background:transparent!important}
`;
document.head.appendChild(style);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
