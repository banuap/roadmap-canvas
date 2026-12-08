"use client";
import { useState } from "react";
import Link from "next/link";

export default function Login() {
  const [mode, setMode] = useState("login"); // login | signup
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { setError(json.error || "Something went wrong. Try again."); setBusy(false); return; }
    let next = new URLSearchParams(window.location.search).get("next") || "/boards";
    if (!next.startsWith("/") || next.startsWith("//")) next = "/boards";
    window.location.href = next;
  }

  const signup = mode === "signup";
  return (
    <main className="auth">
      <Link href="/" className="brandmark"><span className="logo-dot">✦</span>Roadmap Canvas</Link>
      <div className="auth-card">
        <form onSubmit={submit}>
          <h2>{signup ? "Create your account" : "Sign in"}</h2>
          <p>{signup ? "Accounts live on this server. Teammates create their own to join your boards." : "Welcome back."}</p>
          {signup && (<><label htmlFor="name">Your name</label>
            <input id="name" required autoComplete="name" value={form.name} onChange={set("name")} placeholder="Banu Parasuraman" /></>)}
          <label htmlFor="email">Email</label>
          <input id="email" type="email" required autoComplete="email" value={form.email} onChange={set("email")} placeholder="you@company.com" />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" required minLength={signup ? 8 : 1} autoComplete={signup ? "new-password" : "current-password"} value={form.password} onChange={set("password")} />
          {error && <p className="err" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>{busy ? "One moment…" : signup ? "Create account" : "Sign in"}</button>
          <button type="button" className="btn ghost" onClick={() => { setMode(signup ? "login" : "signup"); setError(""); }}>
            {signup ? "I already have an account" : "Create an account"}
          </button>
        </form>
      </div>
    </main>
  );
}
