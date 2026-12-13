import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { StudyRoom } from "@/components/study-room";
import type { StudyMode } from "@/lib/study-engine";

type Props = { searchParams: Promise<{ mode?: string }> };

export default function StudyPage({ searchParams }: Props) {
  return <AppShell><Suspense fallback={<div className="empty-state" role="status">正在准备你的学习计划…</div>}><StudyContent searchParams={searchParams} /></Suspense></AppShell>;
}

async function StudyContent({ searchParams }: Props) {
  const { mode: requestedMode } = await searchParams;
  const mode: StudyMode = requestedMode === "review" || requestedMode === "mistakes" ? requestedMode : "learn";
  return <StudyRoom key={mode} mode={mode} />;
}
