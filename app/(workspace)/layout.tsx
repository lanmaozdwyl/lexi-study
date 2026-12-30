import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<main className="empty-state" role="status">正在打开学习空间…</main>}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
