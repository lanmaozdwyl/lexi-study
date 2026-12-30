import { Suspense } from "react";
import { ByokAiCoach } from "@/components/byok-ai-coach";

export const metadata = {
  title: "AI 私教（自带 Key） · 词舟",
};

export default function AiCoachPage() {
  return (
    <Suspense fallback={<div className="empty-state" role="status">正在载入 AI 私教…</div>}>
      <ByokAiCoach />
    </Suspense>
  );
}
