import { Suspense } from "react";
import { ListenPlayer } from "@/components/listen-player";

export const metadata = { title: "磨耳朵 · 词舟" };

export default function ListenPage() {
  return (
    <Suspense fallback={<p role="status">正在打开磨耳朵播放器…</p>}>
      <ListenPlayer />
    </Suspense>
  );
}
