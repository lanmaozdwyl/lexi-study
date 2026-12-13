import { Suspense } from "react";
import { AiPractice } from "@/components/ai-practice";
import { AppShell } from "@/components/app-shell";

export default function AiPracticePage() {
  return <AppShell><Suspense fallback={<p role="status">正在载入翻译练习…</p>}><AiPractice /></Suspense></AppShell>;
}
