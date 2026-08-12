import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, setToken } from "../utils/api";

const Signup = () => {
  const [Name, setName] = useState("");
  const [Username, setUsername] = useState("");
  const [Email, setEmail] = useState("");
  const [Password, setPassword] = useState("");
  const [Terms, setTerms] = useState(false);
  const [Warning, setWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSignup = async () => {
    if (!Name || !Username || !Email || !Password || !Terms) {
      setWarning("Please fill all fields and accept the terms");
      return;
    }
    setLoading(true);
    setWarning(null);
    try {
      const res = await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: Name,
          username: Username,
          email: Email,
          password: Password,
        }),
      });
      const data = await res.json();
      if (data.Status === false) {
        setWarning(data.error || "Signup failed");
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
      <div className="absolute top-28 left-10 h-40 w-40 rounded-full bg-[#7c3aed]/20 blur-3xl anim-float" />
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md glass-panel rounded-2xl p-8 anim-fade-up">
          <h1 className="text-2xl font-semibold mb-1 anim-fade-up anim-delay-1">Create your account</h1>
          <p className="text-sm text-[var(--wa-muted)] mb-6">
            Already a member?{" "}
            <button className="text-[var(--wa-green)]" onClick={() => navigate("/login")}>
              Sign in
            </button>
          </p>
          {Warning && (
            <p className="mb-4 text-sm text-red-400 bg-red-400/10 rounded-lg px-3 py-2">
              {Warning}
            </p>
          )}
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-[var(--wa-muted)] mb-1 block">Name</label>
                <input
                  className="wa-input w-full rounded-lg px-3 py-3"
                  placeholder="John Doe"
                  value={Name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm text-[var(--wa-muted)] mb-1 block">Username</label>
                <input
                  className="wa-input w-full rounded-lg px-3 py-3"
                  placeholder="johndoe"
                  value={Username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="text-sm text-[var(--wa-muted)] mb-1 block">Email</label>
              <input
                className="wa-input w-full rounded-lg px-3 py-3"
                placeholder="you@email.com"
                value={Email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm text-[var(--wa-muted)] mb-1 block">Password</label>
              <input
                type="password"
                className="wa-input w-full rounded-lg px-3 py-3"
                placeholder="6+ characters"
                value={Password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <label className="flex items-start gap-2 text-sm text-[var(--wa-muted)]">
              <input
                type="checkbox"
                className="mt-1"
                checked={Terms}
                onChange={(e) => setTerms(e.target.checked)}
              />
              I agree to the Terms of Service and Privacy Policy.
            </label>
            <button
              className="mt-1 wa-accent-btn font-semibold py-3 rounded-lg disabled:opacity-60"
              onClick={handleSignup}
              disabled={loading}
            >
              {loading ? "Creating…" : "Create account"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Signup;
