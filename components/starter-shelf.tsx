import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Coffee, GraduationCap } from "lucide-react";
import { starterWordbooks } from "@/lib/starter-wordbooks";
import styles from "./starter.module.css";

export function StarterShelf({ compact = false }: { compact?: boolean }) {
  return (
    <section className={compact ? styles.compact : styles.shelf} aria-label="原创词书试读">
      <div><h2>原创词书</h2><p>先试学，再加入词书</p></div>
      {starterWordbooks.map(({ slug, title, topics }) => (
        <Link href={"/wordbooks/starter/" + slug} key={slug} aria-label={"试学" + title}>
          <span className={styles.cover}>{slug === "daily-life" ? <Coffee size={21} /> : slug === "workplace" ? <BriefcaseBusiness size={21} /> : <GraduationCap size={23} />}</span>
          <span><strong>{title}</strong><small>{!compact && topics + " · "}50 词</small></span>
          <ArrowRight size={15} />
        </Link>
      ))}
    </section>
  );
}
