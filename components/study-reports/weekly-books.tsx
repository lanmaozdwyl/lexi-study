import { useId, useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import type { StudyProgress } from "@/lib/study-engine";
import type { reportHistory } from "@/lib/study-reports";
import { weeklyBooks } from "@/lib/weekly-books";
import { ReportWordList } from "./report-word-list";
import styles from "./report.module.css";

type Props = { progress: StudyProgress; history: ReturnType<typeof reportHistory> };

export function WeeklyBooks(props: Props) {
  const [open, setOpen] = useState(false);
  return <div className={styles.overlap}>
    <button type="button" className={styles.toggle} aria-expanded={open} aria-controls="weekly-books-panel"
      onClick={() => setOpen(!open)}>
      <BookOpen size={18} />按词书回看<ChevronDown size={17} />
    </button>
    <div id="weekly-books-panel" hidden={!open}>
      {open && <Breakdown {...props} />}
    </div>
  </div>;
}

function Breakdown({ progress, history }: Props) {
  const { week, undated } = history;
  const { total, hidden, books } = weeklyBooks(progress, history);
  return <section className={styles.comparison} aria-label="周报词书明细">
    <div className={styles.row}>
      <h3>全周共 {total} 个不同词条</h3>
      <span className={styles.status}><time>{week.start}</time> 至 <time>{week.through}</time></span>
    </div>
    {books.length > 0 && <p className={styles.caption}>
      按词条当前所在的词书分组，无法还原练习时选的书。共用词条会列在多本书中，全周只计一次。
    </p>}
    {(!total || hidden > 0 || undated > 0) && <p className={styles.notice}>
      {!total && "所选周没有带日期的选择题练习记录。"}
      {hidden > 0 && <>其中 {hidden} 个词条已归档或无法识别，只计入全周总数。</>}
      {undated > 0 && <>另有 {undated} 个词缺少练习日期，未计入周报。</>}
    </p>}
    {books.map(book => <Book key={book.id} book={book} />)}
  </section>;
}

function Book({ book }: { book: ReturnType<typeof weeklyBooks>["books"][number] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <section aria-label={book.name} className={styles.book}>
    <h4><button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <span>{book.name}</span><strong>{book.entries.length} 词</strong><ChevronDown size={16} />
    </button></h4>
    <div id={id} hidden={!open}>
      {open && <ReportWordList title={book.name} entries={book.entries} />}
    </div>
  </section>;
}
