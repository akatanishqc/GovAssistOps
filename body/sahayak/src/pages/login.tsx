import React, { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ShieldCheck, User, Lock, CreditCard, Sun, Moon,
  AlertCircle, Eye, EyeOff, ShieldAlert, Cpu, Fingerprint,
} from "lucide-react";

type Tab = "citizen" | "operator";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

function formatAadhaar(raw: string): string {
  return raw.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

/* ── Particle data (fixed, no randomness) ─────────────────────────────────── */
const PARTICLES = [
  { x:  6, delay: 0.1, dur: 3.4, size: 3, drift:  10 },
  { x: 13, delay: 0.8, dur: 2.9, size: 2, drift:  -8 },
  { x: 21, delay: 0.3, dur: 3.7, size: 4, drift:  14 },
  { x: 29, delay: 1.2, dur: 2.6, size: 2, drift:  -6 },
  { x: 38, delay: 0.5, dur: 3.1, size: 3, drift:  12 },
  { x: 46, delay: 1.8, dur: 2.8, size: 2, drift:   8 },
  { x: 54, delay: 0.2, dur: 3.5, size: 3, drift: -12 },
  { x: 62, delay: 1.0, dur: 2.7, size: 4, drift:  16 },
  { x: 71, delay: 0.6, dur: 3.2, size: 2, drift:  -9 },
  { x: 79, delay: 1.5, dur: 3.0, size: 3, drift:  11 },
  { x: 87, delay: 0.4, dur: 2.9, size: 2, drift:  -7 },
  { x: 94, delay: 1.1, dur: 3.6, size: 3, drift:  13 },
  { x: 10, delay: 2.0, dur: 3.3, size: 2, drift: -10 },
  { x: 33, delay: 0.9, dur: 2.5, size: 3, drift:   9 },
  { x: 57, delay: 1.6, dur: 3.8, size: 2, drift: -14 },
  { x: 74, delay: 0.7, dur: 2.8, size: 4, drift:  15 },
  { x: 90, delay: 1.3, dur: 3.1, size: 2, drift:  -6 },
  { x:  3, delay: 1.7, dur: 2.6, size: 3, drift:   8 },
];

const RINGS = [0, 0.55, 1.1];

let splashShownThisSession = false;

/* ── Splash Screen ────────────────────────────────────────────────────────── */
function SplashScreen({ onDone }: { onDone: () => void }) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = setTimeout(() => setExiting(true), 2200);
    const doneTimer = setTimeout(() => { onDone(); }, 2800);
    return () => { clearTimeout(exitTimer); clearTimeout(doneTimer); };
  }, [onDone]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden select-none"
      style={{
        background: "radial-gradient(ellipse 80% 60% at 50% 40%, #1e3a5f 0%, #0c1a2e 55%, #060d1a 100%)",
        animation: exiting ? "splash-exit 0.6s ease-in-out forwards" : "none",
      }}
    >
      {/* Animated gradient layer */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background: "linear-gradient(135deg, #1e3a5f, #0d2137, #0a1628, #162f4a)",
          backgroundSize: "400% 400%",
          animation: "splash-bg-shift 6s ease infinite",
        }}
      />

      {/* Floating particles */}
      {PARTICLES.map((p, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-blue-300"
          style={{
            left: `${p.x}%`,
            bottom: "12%",
            width: p.size,
            height: p.size,
            "--pdrift": `${p.drift}px`,
            opacity: 0,
            animation: `splash-particle ${p.dur}s ease-in-out ${p.delay}s infinite`,
          } as React.CSSProperties}
        />
      ))}

      {/* Outer slow-spin ring (Ashoka Chakra vibe) */}
      <div
        className="absolute rounded-full"
        style={{
          width: 200,
          height: 200,
          border: "1px dashed rgba(147,197,253,0.25)",
          animation: "splash-spin 18s linear infinite",
        }}
      />
      <div
        className="absolute rounded-full"
        style={{
          width: 240,
          height: 240,
          border: "1px dashed rgba(147,197,253,0.12)",
          animation: "splash-spin-rev 24s linear infinite",
        }}
      />

      {/* Pulsing rings */}
      {RINGS.map((delay, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: 96,
            height: 96,
            border: "1.5px solid rgba(96,165,250,0.55)",
            animation: `splash-ring 2.4s ease-out ${delay}s infinite`,
          }}
        />
      ))}

      {/* Shield icon */}
      <div
        className="relative z-10 flex items-center justify-center rounded-3xl"
        style={{
          width: 88,
          height: 88,
          background: "linear-gradient(135deg, rgba(255,255,255,0.14) 0%, rgba(96,165,250,0.10) 100%)",
          border: "1.5px solid rgba(147,197,253,0.35)",
          backdropFilter: "blur(10px)",
          animation: "splash-glow 2.6s ease-in-out infinite",
        }}
      >
        <ShieldCheck className="h-10 w-10 text-white drop-shadow-lg" />

        {/* Corner dots */}
        {[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dy], i) => (
          <div
            key={i}
            className="absolute w-1.5 h-1.5 rounded-full bg-blue-300/60"
            style={{
              top: dy === -1 ? 8 : "auto",
              bottom: dy === 1 ? 8 : "auto",
              left: dx === -1 ? 8 : "auto",
              right: dx === 1 ? 8 : "auto",
            }}
          />
        ))}
      </div>

      {/* Title + tagline */}
      <div
        className="mt-8 text-center z-10 space-y-1.5"
        style={{ animation: "splash-appear 0.7s ease-out 0.3s both" }}
      >
        <h1
          className="text-3xl font-extrabold tracking-tight text-white"
          style={{ textShadow: "0 2px 16px rgba(96,165,250,0.5)" }}
        >
          GovAssistOps
        </h1>
        <p className="text-blue-200/75 text-sm font-medium tracking-wide">
          Securing India's Citizens
        </p>
      </div>

      {/* Security badges */}
      <div
        className="flex items-center gap-2 mt-5 z-10 flex-wrap justify-center px-8"
        style={{ animation: "splash-appear 0.7s ease-out 0.75s both" }}
      >
        {[
          { icon: Lock,        label: "256-bit Encrypted" },
          { icon: Fingerprint, label: "UIDAI Verified"    },
          { icon: Cpu,         label: "AI Triage"         },
        ].map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(147,197,253,0.2)",
              backdropFilter: "blur(8px)",
            }}
          >
            <Icon className="h-3 w-3 text-blue-300/80" />
            <span className="text-[11px] text-blue-200/70 font-medium">{label}</span>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div
        className="absolute z-10 overflow-hidden rounded-full"
        style={{
          bottom: 52,
          width: 180,
          height: 3,
          background: "rgba(255,255,255,0.08)",
          animation: "splash-appear 0.5s ease-out 0.1s both",
        }}
      >
        <div
          className="h-full w-full origin-left rounded-full"
          style={{
            background: "linear-gradient(90deg, #f97316 0%, #f9fafb 45%, #16a34a 100%)",
            animation: "splash-progress 2.1s cubic-bezier(0.4,0,0.2,1) 0.15s both",
          }}
        />
      </div>

      {/* Dept labels row */}
      <div
        className="absolute z-10 flex gap-4"
        style={{
          bottom: 22,
          animation: "splash-appear 0.6s ease-out 1.1s both",
        }}
      >
        {["CEA", "PDS", "UIDAI", "NREGA", "MoHFW"].map(code => (
          <span key={code} className="text-[10px] font-mono text-blue-300/35 tracking-widest">
            {code}
          </span>
        ))}
      </div>

      {/* India flag bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 flex">
        <div className="flex-1 bg-orange-500" />
        <div className="flex-1 bg-white/80" />
        <div className="flex-1 bg-green-600" />
      </div>
    </div>
  );
}

/* ── Login Page ───────────────────────────────────────────────────────────── */
export default function Login() {
  const [tab, setTab] = useState<Tab>("citizen");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login, theme, setTheme } = useAuth();
  const [, navigate] = useLocation();

  const [splashDone, setSplashDone] = useState(splashShownThisSession);
  const [citizenForm, setCitizenForm] = useState({ name: "", aadhaar: "" });
  const [operatorForm, setOperatorForm] = useState({ username: "", password: "" });

  const handleSplashDone = useCallback(() => {
    splashShownThisSession = true;
    setSplashDone(true);
  }, []);

  const handleCitizenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!citizenForm.name.trim()) { setError("Please enter your full name."); return; }
    if (citizenForm.aadhaar.length !== 12) { setError("Aadhaar must be exactly 12 digits."); return; }
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/auth/citizen/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: citizenForm.name.trim(), aadhaar: citizenForm.aadhaar }),
      });
      const data = await resp.json();
      if (!resp.ok) { setError(data.error ?? "Login failed. Please try again."); return; }
      login(data.token, data);
      navigate("/dashboard");
    } catch {
      setError("Connection failed. Please check your network.");
    } finally {
      setLoading(false);
    }
  };

  const handleOperatorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!operatorForm.username.trim() || !operatorForm.password.trim()) {
      setError("Please enter both username and password.");
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}/api/auth/operator/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: operatorForm.username.trim(), password: operatorForm.password }),
      });
      const data = await resp.json();
      if (!resp.ok) { setError(data.error ?? "Invalid credentials."); return; }
      login(data.token, data);
      navigate("/");
    } catch {
      setError("Connection failed. Please check your network.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!splashDone && <SplashScreen onDone={handleSplashDone} />}

      <div
        className="min-h-screen bg-background flex flex-col"
        style={{
          opacity: splashDone ? 1 : 0,
          transform: splashDone ? "translateY(0)" : "translateY(8px)",
          transition: "opacity 0.55s ease-out, transform 0.55s ease-out",
          pointerEvents: splashDone ? "auto" : "none",
        }}
      >
        {/* India flag stripe */}
        <div className="h-1 w-full flex shrink-0">
          <div className="flex-1 bg-orange-500" />
          <div className="flex-1 bg-white border-y border-border" />
          <div className="flex-1 bg-green-600" />
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-4 relative">
          {/* Theme toggle */}
          <div className="absolute top-5 right-4">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full border bg-background shadow-sm"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>

          {/* Branding */}
          <div className="mb-8 text-center select-none">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary rounded-2xl mb-4 shadow-lg ring-4 ring-primary/20">
              <ShieldCheck className="h-8 w-8 text-primary-foreground" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">GovAssistOps</h1>
            <p className="text-muted-foreground mt-1 text-sm">AI-powered Government Complaint System</p>
            <div className="flex items-center justify-center gap-1.5 mt-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs text-muted-foreground">System Online</span>
            </div>
          </div>

          {/* Tab switcher */}
          <div className="flex bg-muted rounded-xl p-1 mb-5 gap-1 w-full max-w-sm shadow-inner">
            {(["citizen", "operator"] as Tab[]).map((t) => (
              <button
                key={t}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-semibold transition-all duration-200 ${
                  tab === t
                    ? "bg-background shadow text-foreground ring-1 ring-border"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                onClick={() => { setTab(t); setError(""); }}
              >
                {t === "citizen" ? "Citizen" : "Operator"}
              </button>
            ))}
          </div>

          <Card className="w-full max-w-sm shadow-xl border">
            {tab === "citizen" ? (
              <form onSubmit={handleCitizenLogin}>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <div className="p-1.5 bg-primary/10 rounded-md">
                      <User className="h-4 w-4 text-primary" />
                    </div>
                    Citizen Login
                  </CardTitle>
                  <CardDescription>
                    Enter your name and Aadhaar number to file or track a complaint.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="citizen-name" className="text-sm font-medium">Full Name</Label>
                    <Input
                      id="citizen-name"
                      placeholder="e.g. Ramesh Kumar"
                      value={citizenForm.name}
                      onChange={(e) => setCitizenForm((f) => ({ ...f, name: e.target.value }))}
                      disabled={loading}
                      autoFocus
                      className="h-10"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aadhaar" className="text-sm font-medium flex items-center gap-1.5">
                      <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                      Aadhaar Number
                    </Label>
                    <Input
                      id="aadhaar"
                      placeholder="XXXX XXXX XXXX"
                      value={formatAadhaar(citizenForm.aadhaar)}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/\D/g, "").slice(0, 12);
                        setCitizenForm((f) => ({ ...f, aadhaar: raw }));
                      }}
                      disabled={loading}
                      inputMode="numeric"
                      className="h-10 font-mono tracking-widest text-base"
                    />
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] text-muted-foreground">
                        Encrypted &amp; never stored in plaintext.
                      </p>
                      <p className={`text-[11px] font-mono ${citizenForm.aadhaar.length === 12 ? "text-green-600" : "text-muted-foreground"}`}>
                        {citizenForm.aadhaar.length}/12
                      </p>
                    </div>
                  </div>
                  {error && (
                    <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2.5">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="pt-2">
                  <Button
                    type="submit"
                    className="w-full h-11 font-semibold text-base"
                    disabled={loading || citizenForm.aadhaar.length !== 12}
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                        Verifying...
                      </span>
                    ) : "Continue to Chat →"}
                  </Button>
                </CardFooter>
              </form>
            ) : (
              <form onSubmit={handleOperatorLogin}>
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <div className="p-1.5 bg-primary/10 rounded-md">
                      <Lock className="h-4 w-4 text-primary" />
                    </div>
                    Operator Login
                  </CardTitle>
                  <CardDescription>
                    Sign in with your credentials to access the operator dashboard.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="username" className="text-sm font-medium">Username</Label>
                    <Input
                      id="username"
                      placeholder="e.g. operator1"
                      value={operatorForm.username}
                      onChange={(e) => setOperatorForm((f) => ({ ...f, username: e.target.value }))}
                      disabled={loading}
                      autoFocus
                      className="h-10"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-sm font-medium">Password</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Your password"
                        value={operatorForm.password}
                        onChange={(e) => setOperatorForm((f) => ({ ...f, password: e.target.value }))}
                        disabled={loading}
                        className="h-10 pr-10"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => setShowPassword(!showPassword)}
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  {error && (
                    <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2.5">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}
                  <div className="text-[11px] text-muted-foreground bg-muted/60 border rounded-lg p-3 space-y-0.5">
                    <p className="font-semibold text-foreground/70 mb-1">Demo credentials</p>
                    <p>admin / Admin@123</p>
                    <p>operator1 / Operator@123</p>
                    <p>operator2 / Operator@123</p>
                  </div>
                </CardContent>
                <CardFooter className="pt-2">
                  <Button
                    type="submit"
                    className="w-full h-11 font-semibold text-base"
                    disabled={loading}
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                        Signing in...
                      </span>
                    ) : "Sign In to Dashboard →"}
                  </Button>
                </CardFooter>
              </form>
            )}
          </Card>

          <p className="mt-5 text-[11px] text-muted-foreground text-center max-w-xs leading-relaxed">
            Government of India · Official citizen helpline platform.
            <br />All data is encrypted and handled securely.
          </p>
        </div>
      </div>
    </>
  );
}
