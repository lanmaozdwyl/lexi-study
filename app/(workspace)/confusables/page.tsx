import { Suspense } from "react";
import { ConfusablePractice } from "@/components/confusable-practice";

export const metadata = { title: "易混词辨析 · 词舟" };

export default function ConfusablesPage() {
  return (
    <Suspense fallback={<p role="status">正在打开易混词辨析…</p>}>
      <ConfusablePractice />
    </Suspense>
  );
}
