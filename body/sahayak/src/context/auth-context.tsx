import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

export interface CitizenUser {
  userType: "citizen";
  citizenId: number;
  name: string;
  aadhaarLast4: string;
  preferredLanguage: string;
}

export interface OperatorUser {
  userType: "operator";
  operatorId: number;
  username: string;
  displayName: string;
  role: string;
}

export type AuthUser = CitizenUser | OperatorUser;

export const LANGUAGES = [
  { code: "en", label: "English",   native: "English"    },
  { code: "hi", label: "Hindi",     native: "हिंदी"       },
  { code: "mr", label: "Marathi",   native: "मराठी"       },
  { code: "ta", label: "Tamil",     native: "தமிழ்"       },
  { code: "te", label: "Telugu",    native: "తెలుగు"      },
  { code: "bn", label: "Bengali",   native: "বাংলা"       },
  { code: "gu", label: "Gujarati",  native: "ગુજરાતી"     },
  { code: "kn", label: "Kannada",   native: "ಕನ್ನಡ"       },
  { code: "ml", label: "Malayalam", native: "മലയാളം"      },
];

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  language: string;
  theme: "light" | "dark";
  isLoading: boolean;
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  setLanguage: (lang: string) => void;
  setTheme: (theme: "light" | "dark") => void;
  authFetch: (url: string, options?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = "govassistops_token";
const LANG_KEY  = "govassistops_language";
const THEME_KEY = "govassistops_theme";

// Build-time env var — empty string means relative URLs (local dev / Replit proxy).
// For Firebase → Render deployments set VITE_API_BASE_URL=https://your-service.onrender.com
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user,     setUser]     = useState<AuthUser | null>(null);
  const [token,    setToken]    = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [language, setLanguageState] = useState<string>(() => localStorage.getItem(LANG_KEY) ?? "en");
  const [theme,    setThemeState]    = useState<"light" | "dark">(() => (localStorage.getItem(THEME_KEY) as "light" | "dark") ?? "light");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const html = document.documentElement;
    if (theme === "dark") html.classList.add("dark");
    else html.classList.remove("dark");
  }, [theme]);

  // Restore session on mount
  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    if (!storedToken) { setIsLoading(false); return; }
    fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${storedToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setUser(data);
          setToken(storedToken);
          if (data.userType === "citizen" && data.preferredLanguage) {
            setLanguageState(data.preferredLanguage);
          }
        } else {
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
        }
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback((newToken: string, newUser: AuthUser) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    if (newUser.userType === "citizen" && newUser.preferredLanguage) {
      setLanguageState(newUser.preferredLanguage);
      localStorage.setItem(LANG_KEY, newUser.preferredLanguage);
    }
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem("govassistops_chat_session");
    setToken(null);
    setUser(null);
  }, [token]);

  const setLanguage = useCallback((lang: string) => {
    setLanguageState(lang);
    localStorage.setItem(LANG_KEY, lang);
    if (token && user?.userType === "citizen") {
      fetch(`${API_BASE}/api/auth/citizen/language`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ language: lang }),
      }).catch(() => {});
    }
  }, [token, user]);

  const setTheme = useCallback((t: "light" | "dark") => {
    setThemeState(t);
    localStorage.setItem(THEME_KEY, t);
  }, []);

  const authFetch = useCallback((url: string, options: RequestInit = {}) => {
    return fetch(`${API_BASE}${url}`, {
      ...options,
      headers: {
        ...(options.headers ?? {}),
        Authorization: token ? `Bearer ${token}` : "",
        "Content-Type": "application/json",
      },
    });
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, language, theme, isLoading, login, logout, setLanguage, setTheme, authFetch }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
