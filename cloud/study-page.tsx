"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { StudyRoom } from "@/components/study-room";

function QueryRoom() {
  const value = useSearchParams().get("mode");
  const mode = value === "review" || value === "mistakes" || value === "review-all" || value === "extra" ? value : "learn";
  return <StudyRoom key={mode} mode={mode} />;
}
export default function Page() {
  return <Suspense fallback={<p role="status">正在准备你的学习计划…</p>}><QueryRoom /></Suspense>;
}
