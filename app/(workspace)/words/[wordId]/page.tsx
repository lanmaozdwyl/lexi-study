import { WordDetail } from "@/components/word-audio/word-detail";
import { isOfficialWordId } from "@/lib/official-catalog";
import { notFound } from "next/navigation";

export const metadata = { title: "单词详情 · 词舟" };

export default async function WordPage({ params }: PageProps<"/words/[wordId]">) {
  const { wordId } = await params;
  if (!isOfficialWordId(wordId) && !/^custom-[a-f0-9]{64}-w\d+$/.test(wordId)) notFound();
  return <WordDetail wordId={wordId} />;
}
