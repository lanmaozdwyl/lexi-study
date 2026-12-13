import { AppShell } from "@/components/app-shell";
import { WordbookDetail } from "@/components/wordbook-detail";
import { demoWordbooks } from "@/lib/study-data";
import { notFound } from "next/navigation";

export function generateStaticParams() { return demoWordbooks.filter((book) => book.wordIds.length).map((book) => ({ bookId: book.id })); }

export default async function BookPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  if (!demoWordbooks.some((book) => book.id === bookId && book.wordIds.length) && !/^custom-[a-f0-9]{64}$/.test(bookId)) notFound();
  return <AppShell><WordbookDetail key={bookId} bookId={bookId} /></AppShell>;
}
