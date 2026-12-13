import { Suspense } from "react";
import { AiPractice } from "@/components/ai-practice";

export default function AiPracticePage() {
  return <Suspense fallback={<p role="status">正在载入翻译练习…</p>}><AiPractice /></Suspense>;
}
