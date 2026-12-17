import { WordbookDetail } from "@/components/wordbook-detail";
import { OFFICIAL_BOOKS, isOfficialBookId } from "@/lib/official-catalog";
import { notFound } from "next/navigation";

export function generateStaticParams() {
  return OFFICIAL_BOOKS.map((book) => ({ bookId: book.id }));
}

export default async function BookPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  if (!isOfficialBookId(bookId) && !/^custom-[a-f0-9]{64}$/.test(bookId)) notFound();
  return <WordbookDetail key={bookId} bookId={bookId} />;
}
