"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function BoardsActions({ mode, name }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (mode === "signout") {
    return (
      <span className="nav-user">
        {name && <span>{name}</span>}
        <button className="btn ghost" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.push("/"); router.refresh(); }}>Sign out</button>
      </span>
    );
  }
  return (
    <span>
      <button className="btn primary" disabled={busy} onClick={async () => {
        setBusy(true); setErr("");
        const res = await fetch("/api/boards", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) { setErr("Couldn't create the board. Try again."); setBusy(false); return; }
        router.push(`/b/${json.id}`);
      }}>{busy ? "Creating…" : "New board"}</button>
      {err && <span className="err"> {err}</span>}
    </span>
  );
}
