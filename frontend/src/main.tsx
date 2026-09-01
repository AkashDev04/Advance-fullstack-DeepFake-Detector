import React from "react";
import ReactDOM from "react-dom/client";

function App() {
  return (
    <div style={{ fontFamily: "system-ui", padding: "3rem", color: "#eee", background: "#05070c", minHeight: "100vh" }}>
      <h1>DeepFake Forensics</h1>
      <p>Frontend scaffold is live. Landing page and app UI arrive in Modules 4-5.</p>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
