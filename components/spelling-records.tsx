import { useState } from "react";
import { PenLine } from "lucide-react";
import { catalogWords } from "@/lib/study-catalog";
import { spellingTotals, type SpellingOutcome } from "@/lib/spelling-progress";
import type { StudyProgress } from "@/lib/study-engine";
import { RecallPractice } from "./recall-practice";
import { SpellingSwitch } from "./spelling-switch";
import styles from "./spelling-records.module.css";

const labels: Record<SpellingOutcome, string> = {
  correct: "首次拼对", wrong: "首次拼错", corrected: "提示后拼对", shown: "直接揭晓", shownAfterWrong: "拼错后揭晓",
};

export function SpellingRecords({ progress }: { progress: StudyProgress }) {
  const [practice, setPractice] = useState<string[]>([]);
  const spelling = progress.spelling;
  const totals = spellingTotals(spelling);
  const words = new Map(catalogWords(progress).map(word => [word.id, word]));
  const visible = new Set(catalogWords(progress, false).map(word => word.id));
  const entries = Object.entries(spelling?.words ?? {}).sort(([, a], [, b]) => b.lastAt.localeCompare(a.lastAt));
  const missed = entries.filter(([id, item]) => visible.has(id) && item.lastOutcome !== "correct").map(([id]) => id);
  const active = practice.flatMap(id => visible.has(id) && words.has(id) ? [words.get(id)!] : []);

  if (active.length) return <RecallPractice key={active.map(word => word.id).join("/")} words={active} initialRetry onExit={() => setPractice([])} />;

  return <section id="spelling" className={"panel " + styles.report} aria-labelledby="spelling-heading">
    <div className={styles.heading}>
      <h2 id="spelling-heading"><PenLine size={18} />拼写记录</h2>
      <SpellingSwitch />
    </div>
    {entries.length ? <>
      <div className={styles.figures}>
        <div>累计首答正确率<strong>{totals.accuracy === null ? "—" : totals.accuracy + "%"}</strong></div>
        <div>首次拼对 / 拼错<strong>{totals.first.correct} / {totals.first.wrong}</strong></div>
        <div>提示后拼对<strong>{totals.first.corrected}</strong></div>
        <div>主动揭晓<strong>{totals.revealed}</strong></div>
        <div>重练首答拼对 / 总题<strong>{totals.retry.correct} / {totals.retries}</strong></div>
      </div>
      <p>首答正确率按首次提交拼写的题目计算，含已归档历史。直接揭晓不计入分母，提示后纠正和重练单独统计。</p>
      {missed.length > 0 && <button className="button button-soft" type="button" onClick={() => setPractice(missed)}>重练未独立拼对的 {missed.length} 个词</button>}
      <details>
        <summary>查看逐词结果 · {entries.length} 词</summary>
        <ul>{entries.map(([id, item]) => <li key={id}>
          <div><b>{words.get(id)?.word}</b>{!visible.has(id) && " · 已归档"}<span>{item.lastRetry && "重练 · "}{labels[item.lastOutcome]}</span></div>
          <p>首答对 {item.first.correct} · 错 {item.first.wrong} · 纠正 {item.first.corrected} · 揭晓 {item.first.shown + item.first.shownAfterWrong}</p>
          <p>重练对 {item.retry.correct} · 错 {item.retry.wrong} · 纠正 {item.retry.corrected} · 揭晓 {item.retry.shown + item.retry.shownAfterWrong}</p>
        </li>)}</ul>
      </details>
    </> : <p>还没有拼写记录。完成一轮选择题后，在结果页进入「语境填空自测」，开启记录即可累计。</p>}
  </section>;
}
