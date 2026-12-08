import Link from "next/link";
import Showcase from "@/components/Showcase";
import { getUser } from "@/lib/auth.mjs";

export const dynamic = "force-dynamic";

export default function Home() {
  const user = getUser();
  return (
    <div className="wrap">
      <nav className="site-nav">
        <span className="brandmark"><span className="logo-dot">✦</span>Roadmap Canvas</span>
        <Link className="btn ghost" href={user ? "/boards" : "/login"}>{user ? "Your boards" : "Sign in"}</Link>
      </nav>
      <header>
        <div className="eyebrow">
          Where <span className="chips"><span style={{ background: "#BF5549" }}>P</span><span style={{ background: "#1B7C97" }}>L</span><span style={{ background: "#B95E04" }}>A</span></span> and{" "}
          <span className="chips"><span style={{ background: "var(--agent)", color: "var(--agent-ink)" }}>✦</span></span> plan, decide and ship together.
        </div>
        <h1>Roadmap Canvas</h1>
        <p className="sub">Ask the AI teammate for a first draft, then shape it with your team on the same board.</p>
        <Link className="btn primary" href={user ? "/boards" : "/login"}>Start a board</Link>
      </header>
      <Showcase />
    </div>
  );
}
