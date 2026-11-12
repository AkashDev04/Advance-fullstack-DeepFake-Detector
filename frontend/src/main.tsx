import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Landing } from "./pages/Landing";
import { Analyzer } from "./pages/Analyzer";
import { Auth } from "./pages/Auth";
import { Evaluation } from "./pages/Evaluation";
import { NotFound } from "./pages/NotFound";
import { Admin } from "./pages/Admin";



import { BackdropLogo } from "./components/common/LogoMark";
import "./styles/global.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <BackdropLogo />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/app" element={<Analyzer />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/evaluation" element={<Evaluation />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
);
