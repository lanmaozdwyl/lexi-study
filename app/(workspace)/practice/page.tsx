import { Suspense } from "react";
import { FocusPractice } from "@/components/focus-practice/practice";

export const metadata = { title: "专项练习 · 词舟" };

export default function Page() {
  return <Suspense fallback={<p role="status">正在打开专项练习…</p>}><FocusPractice /></Suspense>;
}
