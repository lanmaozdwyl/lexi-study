import { WordbookEditor } from "@/components/wordbook-editor";
import { notFound } from "next/navigation";

export default async function EditBookPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  if (!/^custom-[a-f0-9]{64}$/.test(bookId)) notFound();
  return <WordbookEditor key={bookId} bookId={bookId} />;
}
