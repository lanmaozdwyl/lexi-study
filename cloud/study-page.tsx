"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { StudyRoom } from "@/components/study-room";
import { studyRequest } from "@/lib/book-difference";

function QueryRoom() {
  const params = useSearchParams();
  const request = studyRequest(params.get("mode"), params.get("from"), params.get("to"));
  return <StudyRoom key={request.mode} {...request} />;
}
export default function Page() {
  return <Suspense fallback={<p role="status">正在准备你的学习计划…</p>}><QueryRoom /></Suspense>;
}
