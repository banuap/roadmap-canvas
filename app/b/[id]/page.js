import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/auth.mjs";
import { boardMembers, getBoard, joinBoard, listItems, listWork } from "@/lib/db.mjs";
import BoardApp from "@/components/board/BoardApp";

export const dynamic = "force-dynamic";

export default function BoardPage({ params }) {
  const user = getUser();
  if (!user) redirect(`/login?next=/b/${params.id}`);
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const board = getBoard(params.id);
  if (!board) notFound();
  joinBoard(board.id, user.id); // anyone signed in with the link joins as an editor
  return (
    <BoardApp
      board={{ id: board.id, title: board.title, owner: board.owner }}
      initialItems={listItems(board.id)}
      initialWork={listWork(board.id)}
      me={{ id: user.id, name: user.name, color: user.color }}
      members={boardMembers(board.id)}
    />
  );
}
