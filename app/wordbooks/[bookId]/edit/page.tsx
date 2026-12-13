import { AppShell } from "@/components/app-shell";
import { WordbookEditor } from "@/components/wordbook-editor";
import { notFound } from "next/navigation";
import { Suspense } from "react";

async function EditBook({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  if (!/^custom-[a-f0-9]{64}$/.test(bookId)) notFound();
  return <WordbookEditor key={bookId} bookId={bookId} />;
}

export default function EditBookPage({ params }: { params: Promise<{ bookId: string }> }) {
  return <Suspense fallback={<div className="empty-state" role="status">正在读取词书…</div>}><AppShell><EditBook params={params} /></AppShell></Suspense>;
}
