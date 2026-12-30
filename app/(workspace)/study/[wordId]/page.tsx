import { StudyRoom } from "@/components/study-room";
import { isOfficialWordId } from "@/lib/official-catalog";
import { notFound } from "next/navigation";

export default async function WordStudyPage({ params }: { params: Promise<{ wordId: string }> }) {
  const { wordId } = await params;
  if (!isOfficialWordId(wordId) && !/^custom-[a-f0-9]{64}-w\d+$/.test(wordId)) notFound();
  return <StudyRoom key={wordId} initialWordId={wordId} />;
}
