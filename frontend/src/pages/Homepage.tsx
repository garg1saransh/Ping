import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getToken } from "../utils/api";

const Homepage = () => {
  const navigate = useNavigate();

  useEffect(() => {
    if (getToken()) navigate("/Chat");
  }, [navigate]);

  return (
    <div className="min-h-screen relative overflow-hidden bg-[var(--wa-bg)] text-white">
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-r from-[#7c3aed] via-[#e879f9] to-[#c026ff] shadow-[0_0_40px_rgba(232,121,249,0.35)]" />
      <div className="absolute -top-10 right-10 h-56 w-56 rounded-full bg-[#e879f9]/20 blur-3xl anim-float" />
      <div
        className="absolute top-40 -left-10 h-48 w-48 rounded-full bg-[#7c3aed]/25 blur-3xl anim-float"
        style={{ animationDelay: "1.2s" }}
      />
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-xl glass-panel rounded-2xl p-8 md:p-10 anim-fade-up">
          <div className="flex items-center gap-3 mb-8 anim-fade-up anim-delay-1">
            <div className="h-12 w-12 rounded-full wa-accent-btn wa-glow-ring flex items-center justify-center text-2xl font-bold">
              P
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Ping</h1>
              <p className="text-sm text-[var(--wa-muted)]">Realtime messaging</p>
            </div>
          </div>
          <p className="text-[var(--wa-muted)] mb-8 leading-relaxed anim-fade-up anim-delay-2">
            Chat in realtime with online status, typing indicators, unread
            counts, and read receipts.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 anim-fade-up anim-delay-3">
            <button
              className="flex-1 wa-accent-btn font-semibold py-3 rounded-lg"
              onClick={() => navigate("/login")}
            >
              Login
            </button>
            <button
              className="flex-1 bg-[var(--wa-panel-2)] border border-[var(--wa-border)] py-3 rounded-lg hover:bg-[#2d1b4e]"
              onClick={() => navigate("/Signup")}
            >
              Create account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Homepage;
