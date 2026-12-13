import { WordDetail } from "@/components/word-audio/word-detail";

export const metadata = { title: "听音默写 · 词舟" };

export default async function ListeningPage({ params }: PageProps<"/words/listen/[bookId]">) {
  const { bookId } = await params;
  return <WordDetail listenBookId={bookId} />;
}
