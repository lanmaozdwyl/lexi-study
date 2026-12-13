import { AppShell } from "@/components/app-shell";
import { StudyRoom } from "@/components/study-room";
import { demoWords } from "@/lib/study-data";
import { notFound } from "next/navigation";

export function generateStaticParams() {
  return demoWords.map((word) => ({ wordId: word.id }));
}

export default async function WordStudyPage({ params }: { params: Promise<{ wordId: string }> }) {
  const { wordId } = await params;
  if (!demoWords.some((word) => word.id === wordId) && !/^custom-[a-f0-9]{64}-w\d+$/.test(wordId)) notFound();
  return <AppShell><StudyRoom key={wordId} initialWordId={wordId} /></AppShell>;
}
