import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, setToken } from "../utils/api";

const Login = () => {
  const [Email, setEmail] = useState("");
  const [Password, setPassword] = useState("");
  const [Warning, setWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handlelogin = async () => {
    if (!Email || !Password) {
      setWarning("Enter email and password");
      return;
    }
    setLoading(true);
    setWarning(null);
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: Email, password: Password }),
      });
      const data = await res.json();
      if (data.Status === false) {
        setWarning(data.error || "Login failed");
        return;
      }
      if (!data.token) {
        setWarning("No token received from server");
        return;
      }
      setToken(data.token);
      navigate("/Chat");
    } catch {
      setWarning("Cannot reach backend. Is the server running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--wa-bg)] text-white relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-r from-[#7c3aed] via-[#e879f9] to-[#c026ff] shadow-[0_0_40px_rgba(232,121,249,0.35)]" />
      <div className="absolute top-24 right-8 h-40 w-40 rounded-full bg-[#e879f9]/15 blur-3xl anim-float" />
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md glass-panel rounded-2xl p-8 anim-fade-up">
          <h1 className="text-2xl font-semibold mb-1 anim-fade-up anim-delay-1">Sign in to Ping</h1>
          <p className="text-sm text-[var(--wa-muted)] mb-6">
            New here?{" "}
            <button
              className="text-[var(--wa-green)]"
              onClick={() => navigate("/Signup")}
            >
              Create an account
            </button>
          </p>
          {Warning && (
            <p className="mb-4 text-sm text-red-400 bg-red-400/10 rounded-lg px-3 py-2">
              {Warning}
            </p>
          )}
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-sm text-[var(--wa-muted)] mb-1 block">Email</label>
              <input
                type="email"
                value={Email}
                className="wa-input w-full rounded-lg px-3 py-3"
                placeholder="you@email.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm text-[var(--wa-muted)] mb-1 block">Password</label>
              <input
                type="password"
                value={Password}
                className="wa-input w-full rounded-lg px-3 py-3"
                placeholder="••••••••"
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handlelogin()}
              />
            </div>
            <button
              className="mt-2 wa-accent-btn font-semibold py-3 rounded-lg disabled:opacity-60"
              onClick={handlelogin}
              disabled={loading}
            >
              {loading ? "Signing in…" : "Login"}
            </button>
            <p className="text-xs text-[var(--wa-muted)]">
              Demo: alice@test.com / password123
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
