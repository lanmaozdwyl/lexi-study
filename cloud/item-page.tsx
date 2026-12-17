"use client";
import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { WordbookEditor } from "@/components/wordbook-editor";
import { WordbookDetail } from "@/components/wordbook-detail";
import { WordDetail } from "@/components/word-audio/word-detail";
import { StudyRoom } from "@/components/study-room";

// The Pages Worker serves this HTML for identifiers created after the static build.
// Read the original path only after hydration, never write the identifier into the shell.
const subscribe = () => () => {};
export default function ItemPage() {
  const pathname = usePathname();
  const path = useSyncExternalStore(subscribe, () => pathname, () => "");
  if (!path) return <p role="status">正在打开学习内容…</p>;
  const [,area,id,action] = path.split("/");
  if (area === "words" && id === "listen") return <WordDetail key={path} listenBookId={action} />;
  if (area === "words") return <WordDetail key={path} wordId={id} />;
  if (area === "study") return <StudyRoom key={path} initialWordId={id} />;
  if (area === "wordbooks") return action === "edit" ? <WordbookEditor key={path} bookId={id} /> : <WordbookDetail key={path} bookId={id} />;
  return <p>请从我的词书中打开学习内容。</p>;
}
