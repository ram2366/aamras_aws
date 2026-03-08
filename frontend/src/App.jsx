import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet, NavLink } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import Login from "./pages/Login";
import Assess from "./pages/Assess";
import History from "./pages/History";
import Results from "./pages/Results";
import DoctorDashboard from "./pages/DoctorDashboard";
import HealthDashboard from "./pages/HealthDashboard";
import api from "./api/client";

import Protocols from "./pages/Protocols";
import Help from "./pages/Help";
import logo from "./assets/janarogya-logo.png";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import { useTranslation } from "./i18n/translations";
import LanguageSelector from "./components/LanguageSelector";

const queryClient = new QueryClient();

function decodeToken(token) {
  try {
    return JSON.parse(atob(token.split(".")[1]));
  } catch {
    return null;
  }
}

function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <AppContent />
        </QueryClientProvider>
      </BrowserRouter>
    </LanguageProvider>
  );
}

function AppContent() {
  const [role, setRole] = useState(null);
  const [userName, setUserName] = useState("");
  const [ready, setReady] = useState(false);
  const { language } = useLanguage();
  const t = useTranslation(language);

  useEffect(() => {
    const token = localStorage.getItem("ja_token");

    if (token) {
      const payload = decodeToken(token);
      if (payload) {
        setRole(payload.role);
        setUserName(payload.name || "");
      }
    }
    setReady(true);
  }, []);

  async function logout() {
    try {
      await api.put('/auth/status', { status: 'offline' })
    } catch { }
    localStorage.removeItem("ja_token");
    localStorage.removeItem("ja_user");
    setRole(null);
    setUserName("");
    window.location.href = "/login";
  }

  if (!ready) return null;

  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {role === "asha" && (
        <Route element={<AshaLayout userName={userName} logout={logout} t={t} />}>
          <Route path="/" element={<Assess />} />
          <Route path="/history" element={<History />} />
          <Route path="/results" element={<Results />} />
          <Route path="/protocols" element={<Protocols />} />
          <Route path="/help" element={<Help />} />
        </Route>
      )}

      {role === "doctor" && (
        <Route path="/*" element={<DoctorDashboard onLogout={logout} />} />
      )}

      {role === "health_officer" && (
        <Route path="/*" element={<HealthDashboard onLogout={logout} />} />
      )}

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

function AshaLayout({ userName, logout, t }) {
  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <nav style={{
        background: 'white',
        borderBottom: '1px solid #e2e8f0',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
      }}>
        <div style={{
          maxWidth: '800px',
          margin: '0 auto',
          padding: '0 20px',
          height: '64px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <img src={logo} alt="JanArogya" style={{ height: '40px', width: 'auto' }} />
            </div>
            {/* <h1 style={{
              fontSize: '1.25rem',
              fontWeight: '800',
              color: '#111827',
              letterSpacing: '-0.5px'
            }}>{t.appName}</h1> */}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <LanguageSelector />
            <span style={{ fontSize: '0.875rem', fontWeight: '600', color: '#64748b' }}>
              {userName}
            </span>
            <button
              onClick={logout}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '0.875rem',
                fontWeight: '700',
                color: '#ef4444',
                cursor: 'pointer',
                padding: '4px 8px'
              }}
            >
              {t.logout}
            </button>
          </div>
        </div>
      </nav>

      <main style={{ flex: 1, width: '100%', display: 'flex', flexDirection: 'column', paddingBottom: '80px' }}>
        <Outlet />
      </main>

      <nav className="bottom-nav" style={{ boxShadow: '0 -4px 6px -1px rgba(0,0,0,0.05)', padding: '10px 0 16px' }}>
        <NavLink to="/" end style={({ isActive }) => ({
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
          color: isActive ? '#0d9488' : '#64748b', textDecoration: 'none', fontSize: '0.75rem', fontWeight: '600'
        })}>
          <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
          </svg>
          <span>{t.home}</span>
        </NavLink>
        <NavLink to="/history" style={({ isActive }) => ({
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
          color: isActive ? '#0d9488' : '#64748b', textDecoration: 'none', fontSize: '0.75rem', fontWeight: '600'
        })}>
          <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" />
          </svg>
          <span>{t.history}</span>
        </NavLink>
        <NavLink to="/protocols" style={({ isActive }) => ({
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
          color: isActive ? '#0d9488' : '#64748b', textDecoration: 'none', fontSize: '0.75rem', fontWeight: '600'
        })}>
          <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
          </svg>
          <span>{t.protocols}</span>
        </NavLink>
        <NavLink to="/help" style={({ isActive }) => ({
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
          color: isActive ? '#0d9488' : '#64748b', textDecoration: 'none', fontSize: '0.75rem', fontWeight: '600'
        })}>
          <svg className="icon-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <span>{t.help}</span>
        </NavLink>
      </nav>
    </div>
  );
}

export default App;