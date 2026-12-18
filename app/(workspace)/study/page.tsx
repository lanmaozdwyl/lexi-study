import { Suspense } from "react";
import { StudyRoom } from "@/components/study-room";
import { studyRequest } from "@/lib/book-difference";

type Props = { searchParams: Promise<{ mode?: string; from?: string; to?: string }> };

export default function StudyPage({ searchParams }: Props) {
  return <Suspense fallback={<div className="empty-state" role="status">正在准备你的学习计划…</div>}><StudyContent searchParams={searchParams} /></Suspense>;
}

async function StudyContent({ searchParams }: Props) {
  const { mode, from, to } = await searchParams;
  const request = studyRequest(mode, from, to);
  return <StudyRoom key={request.mode} {...request} />;
}
