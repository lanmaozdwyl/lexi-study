import Link from "next/link";
import { ArrowRight, ArrowUpRight, Bookmark, CalendarClock, CircleAlert, Compass, PenLine } from "lucide-react";
import type { currentStudyReport } from "@/lib/study-reports";
import { familiarityLabels } from "@/lib/word-collection";
import styles from "./report.module.css";

type Report = ReturnType<typeof currentStudyReport>;

export function ReviewAdvice({ report, signedIn }: { report: Report; signedIn: boolean }) {
  const { due, mistakes, favorites, visible, ratings, spelling, suggestion } = report;
  const { totals, enabled } = spelling;
  const rows = [
    { label: "到期复习", icon: CalendarClock, count: due, href: due ? "/study?mode=review-all" : "/stats" },
    { label: "待巩固", icon: CircleAlert, count: mistakes, href: "/mistakes" },
    { label: "已收藏", icon: Bookmark, count: favorites, href: "/collection" },
  ];
  const practice = [
    ["mistaken", "待巩固", mistakes], ["unknown", "不认识", ratings.unknown],
    ["unsure", "模糊", ratings.unsure], ["favorite", "已收藏", favorites],
  ] as const;
  return <aside className={styles.stack} aria-label="当前进度与建议">
    <section className={styles.advice} aria-labelledby="advice-title">
      <h2 id="advice-title" tabIndex={-1}><Compass size={18} />当前复习建议</h2>
      <h3>{suggestion.title}</h3>
      <p>{suggestion.reason}</p>
      <Link className="button button-primary" href={suggestion.href}>{suggestion.label}<ArrowRight size={16} /></Link>
    </section>
    <section className={"panel " + styles.panel} aria-labelledby="snapshot-title">
      <h2 id="snapshot-title">当前学习状态</h2>
      <p className={styles.caption}>{signedIn ? "当前账号" : "本机体验"} · 在用词书共 {visible} 个不同词条。切换回顾日期不改变当前状态和建议。</p>
      <div className={styles.links}>
        {rows.map(({ label, icon: Icon, count, href }) =>
          <Link href={href} key={label}><Icon size={17} />{label}<strong>{count} 词</strong><ArrowUpRight size={15} /></Link>
        )}
      </div>
      <h3>熟悉程度 · 当前自评</h3>
      <div className={styles.distribution} aria-hidden>
        {Object.entries(ratings).map(([key, value]) => <span key={key} style={{ flex: value }} />)}
      </div>
      <dl className={styles.ratings}>
        {(["known", "unsure", "unknown", "unmarked"] as const).map(rating =>
          <div key={rating}><dt>{familiarityLabels[rating]}</dt><dd>{ratings[rating]}</dd></div>
        )}
      </dl>
    </section>
    <section className={"panel " + styles.panel} aria-labelledby="practice-title">
      <h2 id="practice-title">专项练习</h2>
      <p className={styles.caption}>在生词本里可以按词书和熟悉程度筛选后练习。练习结果仅本轮可见，不改变周报和复习排期。</p>
      <div className={styles.links}>
        {practice.map(([scope, label, count]) => count > 0 &&
          <Link key={scope} href={"/practice?scope=" + scope}>{label}专项<strong>{count} 词</strong><ArrowUpRight size={15} /></Link>)}
        <Link href="/practice?scope=all">全部在用词条<ArrowRight size={15} /></Link>
      </div>
    </section>
    <section className={"panel " + styles.panel} aria-labelledby="spell-title">
      <div className={styles.row}>
        <h2 id="spell-title"><PenLine size={17} />累计拼写</h2>
        <span className={styles.status}>{enabled ? "记录已开启" : "记录已关闭"}</span>
      </div>
      {totals ? <>
        <dl className={styles.spelling}>
          <div><dt>首次拼对 / 首答</dt><dd>{totals.first.correct} / {totals.attempts}</dd></div>
          <div><dt>提示后拼对</dt><dd>{totals.first.corrected}</dd></div>
          <div><dt>主动揭晓</dt><dd>{totals.revealed}</dd></div>
          <div><dt>重练拼对 / 总题</dt><dd>{totals.retry.correct} / {totals.retries}</dd></div>
        </dl>
        <p className={styles.caption}>汇总开启记录时保存的语境填空结果，含归档词。直接揭晓不计入首答。重练按每个词最近一次的结果分组，不受回顾日期影响。</p>
      </> : <p className={styles.caption}>{enabled ? "尚无拼写记录。完成语境填空后可在这里回顾。" : "暂无已保存的拼写结果。可在拼写记录中开启，之后的语境填空会单独统计。"}</p>}
      <Link className={styles.back} href="/stats#spelling">查看拼写记录与分组重练 <ArrowRight size={14} /></Link>
    </section>
  </aside>;
}
