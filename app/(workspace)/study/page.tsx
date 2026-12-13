import { Suspense } from "react";
import { StudyRoom } from "@/components/study-room";
import type { StudyMode } from "@/lib/study-engine";

type Props = { searchParams: Promise<{ mode?: string }> };

export default function StudyPage({ searchParams }: Props) {
  return <Suspense fallback={<div className="empty-state" role="status">正在准备你的学习计划…</div>}><StudyContent searchParams={searchParams} /></Suspense>;
}

async function StudyContent({ searchParams }: Props) {
  const { mode: requestedMode } = await searchParams;
  const mode: StudyMode = requestedMode === "review" || requestedMode === "mistakes" ||
    requestedMode === "review-all" || requestedMode === "extra" ? requestedMode : "learn";
  return <StudyRoom key={mode} mode={mode} />;
}
