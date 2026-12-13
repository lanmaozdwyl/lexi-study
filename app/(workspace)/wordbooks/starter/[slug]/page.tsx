import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { notFound } from "next/navigation";
import { StarterReader } from "@/components/starter-reader";
import { starterWordbooks } from "@/lib/starter-wordbooks";
import { starterPreview } from "@/lib/starter-preview";

async function publishedBook(file: string) {
  "use cache";
  const csv = await readFile(join(process.cwd(), "public", "wordbooks", file), "utf8");
  return starterPreview(file, csv);
}

export function generateStaticParams() {
  return starterWordbooks.map(({ slug }) => ({ slug }));
}

export default async function StarterPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const starter = starterWordbooks.find(item => item.slug === slug);
  if (!starter) notFound();
  return <StarterReader preview={await publishedBook(starter.file)} />;
}
