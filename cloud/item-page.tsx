"use client";
import { useSyncExternalStore } from "react";
import { WordbookEditor } from "@/components/wordbook-editor";
import { WordbookDetail } from "@/components/wordbook-detail";
import { WordDetail } from "@/components/word-audio/word-detail";
import { StudyRoom } from "@/components/study-room";

// The Pages Worker serves this HTML for identifiers created after the static build.
// Read the original path only after hydration, never write the identifier into the shell.
const subscribe = () => () => {};
export default function ItemPage() {
  const path = useSyncExternalStore(subscribe, () => window.location.pathname, () => "");
  if (!path) return <p role="status">正在打开学习内容…</p>;
  const [,area,id,action] = path.split("/");
  if (area === "words" && id === "listen") return <WordDetail listenBookId={action} />;
  if (area === "words") return <WordDetail wordId={id} />;
  if (area === "study") return <StudyRoom initialWordId={id} />;
  if (area === "wordbooks") return action === "edit" ? <WordbookEditor bookId={id} /> : <WordbookDetail bookId={id} />;
  return <p>请从我的词书中打开学习内容。</p>;
}
