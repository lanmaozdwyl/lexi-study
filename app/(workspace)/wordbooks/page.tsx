import { Suspense } from "react";
import { LinkedWordbookLibrary, WordbookLibrary } from "@/components/wordbook-library";

export default function WordbooksPage() {
  return <Suspense fallback={<WordbookLibrary />}><LinkedWordbookLibrary /></Suspense>;
}
