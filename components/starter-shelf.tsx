import Link from "next/link";
import { ArrowRight, Award, BookOpenCheck, BriefcaseBusiness, Coffee, Globe, GraduationCap, Leaf, Library, MessagesSquare, Microscope, Plane } from "lucide-react";
import { allStarterWordbooks, starterWordbooks } from "@/lib/starter-wordbooks";
import styles from "./starter.module.css";

const covers = {
  "daily-life": Coffee, "study-campus": GraduationCap, workplace: BriefcaseBusiness,
  travel: Plane, nature: Leaf, people: MessagesSquare, science: Microscope,
  cet4: BookOpenCheck, cet6: Award, kaoyan: Library, ielts: Globe,
};

export function StarterShelf({ compact = false }: { compact?: boolean }) {
  const books = compact ? starterWordbooks : allStarterWordbooks;
  return (
    <section className={compact ? styles.compact : styles.shelf} aria-label="精选词书试读">
      <div>
        <h2>精选词书</h2>
        {compact
          ? <Link className={styles.more} href="/wordbooks">全部 {allStarterWordbooks.length} 本<ArrowRight size={14} /></Link>
          : <p>{books.length} 本 · 每词两个语境<br />先试学，再加入词书</p>}
      </div>
      {books.map(({ slug, title, topics }) => {
        const Icon = covers[slug];
        return <Link href={"/wordbooks/starter/" + slug} key={slug} aria-label={"试学" + title}>
          <span className={styles.cover}><Icon size={21} /></span>
          <span><strong>{title}</strong><small>{!compact && topics + " · "}50 词</small></span>
          <ArrowRight size={15} />
        </Link>;
      })}
    </section>
  );
}
