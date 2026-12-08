import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth.mjs";
import { listBoards } from "@/lib/db.mjs";
import BoardsActions from "@/components/BoardsActions";

export const dynamic = "force-dynamic";

export default function Boards() {
  const user = getUser();
  if (!user) redirect("/login?next=/boards");
  const boards = listBoards(user.id);
  const fmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
  return (
    <div className="wrap">
      <nav className="site-nav">
        <Link href="/" className="brandmark"><span className="logo-dot">✦</span>Roadmap Canvas</Link>
        <BoardsActions mode="signout" name={user.name} />
      </nav>
      <div className="boards-head">
        <h2>Your boards</h2>
        <BoardsActions mode="create" />
      </div>
      {boards.length ? (
        <ul className="board-grid">
          {boards.map((b) => (
            <li key={b.id}>
              <Link href={`/b/${b.id}`} className="board-tile">
                <span className="tile-art" aria-hidden="true"><i /><i /><i /></span>
                <b>{b.title}</b>
                <small>{b.owner === user.id ? "Owned by you" : "Shared with you"} · Updated {fmt.format(new Date(b.updated_at))}</small>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty-boards">
          <b>No boards yet</b>
          <p>Create a board, then ask the AI teammate to draft a roadmap, a concept review, a technical design or a process map. To invite teammates, share the board's link.</p>
        </div>
      )}
    </div>
  );
}
