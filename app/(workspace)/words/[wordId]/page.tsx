import { WordDetail } from "@/components/word-audio/word-detail";
import { demoWords } from "@/lib/study-data";

export const metadata = { title: "单词详情 · 词舟" };

export function generateStaticParams() {
  return demoWords.map(({ id }) => ({ wordId: id }));
}

export default async function WordPage({ params }: PageProps<"/words/[wordId]">) {
  const { wordId } = await params;
  return <WordDetail wordId={wordId} />;
}
