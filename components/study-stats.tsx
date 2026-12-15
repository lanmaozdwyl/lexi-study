"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarClock, ChartNoAxesColumn, ChevronRight, RotateCcw } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { catalogBooks, catalogWords } from "@/lib/study-catalog";
import { getBookStats, getProgressStats, type StudyProgress } from "@/lib/study-engine";
import { reviewPlan, studyAction, studyHistory } from "@/lib/study-insights";
import { useStoredProgress } from "@/lib/study-progress";
import { SpellingRecords } from "./spelling-records";
import styles from "./study-stats.module.css";

export function StudyStats() {
  const sync = useAccountSync();
  const progress = useStoredProgress();
  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取学习记录…</div>;
  return <Report key={sync.account?.id ?? "guest"} progress={progress} />;
}

function Report({ progress }: { progress: StudyProgress }) {
  const [range, setRange] = useState<7 | 30>(7);
  const [selected, setSelected] = useState("");
  const [reviewDay, setReviewDay] = useState("");
  const now = new Date();
  const stats = getProgressStats(progress, now);
  const history = studyHistory(progress, range, now);
  const plan = reviewPlan(progress, now);
  const action = studyAction(progress, now);
  const currentDay = history.series.find(day => day.key === selected) ?? history.series[range - 1];
  const scheduled = plan.days.find(day => day.key === reviewDay) ?? plan.days.find(day => day.ids.length) ?? plan.days[0];
  const max = Math.max(1, ...history.series.map(day => day.ids.length));
  const visible = new Set(catalogWords(progress, false).map(word => word.id));
  const words = new Map(catalogWords(progress).map(word => [word.id, word]));
  const due = new Set(plan.due.map(word => word.id));
  const books = catalogBooks(progress).sort((a, b) => Number(b.id === progress.activeWordbook) - Number(a.id === progress.activeWordbook));
  const nextTime = plan.next && new Intl.DateTimeFormat("zh-CN", {
    month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(plan.next));

  function wordLinks(ids: string[]) {
    return <div className={styles.words}>{ids.map(id => {
      const word = words.get(id);
      if (!word) return null;
      return visible.has(id)
        ? <Link key={id} href={"/words/" + id} prefetch={false}>{word.word}<ArrowUpRight size={12} /></Link>
        : <span key={id}>{word.word} · 已归档</span>;
    })}</div>;
  }

  return (
    <div className={styles.report}>
      <section className="page-intro-row">
        <div>
          <span className="section-kicker">全部词书</span>
          <h1>学习统计</h1>
          <p className="page-lede">今天已练 {stats.dailyDone} / {progress.dailyGoal} 词，连续学习 {stats.streak} 天。</p>
          <nav className="stats-links" aria-label="学习记录快捷入口">
            <a href="#spelling">拼写记录与分组重练 ↓</a>
            <Link href="/reports">学习报告 · 每日回顾与两周对照 <ArrowUpRight size={14} /></Link>
            <Link href="/collection">查看已收藏的 {Array.from(visible).filter(id => progress.wordCollection?.[id]?.favorite?.value).length} 个词，筛选后练习 <ArrowUpRight size={14} /></Link>
          </nav>
        </div>
        <Link className="button button-primary" href={action.href}>{action.label}<ArrowRight size={16} /></Link>
      </section>

      <div className={styles.columns}>
        <section className={"panel " + styles.section} aria-labelledby="history-heading">
          <div className={styles.row}>
            <h2 id="history-heading"><ChartNoAxesColumn size={19} />学习记录</h2>
            <div className={styles.switcher} role="group" aria-label="统计周期">
              {([7, 30] as const).map(days => <button key={days} type="button" aria-pressed={days === range}
                onClick={() => { setRange(days); setSelected(""); }}>近 {days} 天</button>)}
            </div>
          </div>
          <div className={styles.figures}>
            <div>学习天数<strong>{history.activeDays}<small> 天</small></strong></div>
            <div>不同词条<strong>{history.distinct}<small> 个</small></strong></div>
            <div>累计正确率<strong>{history.accuracy === null ? "—" : history.accuracy + "%"}</strong></div>
          </div>
          <p className={styles.hint}>全部历史共答对 {history.correct} / {history.attempts} 次，含归档记录。每天重复练同一词条只计 1 词。</p>
          <div className={styles.chart} role="group" aria-label="选择日期查看当天练过的词" data-days={range}>
            {history.series.map(({ key, label, ids }, i) =>
              <button type="button" key={key} aria-pressed={key === currentDay.key}
                aria-label={key + " 练习 " + ids.length + " 词"} title={label + " · " + ids.length + " 词"}
                onClick={() => setSelected(key)}>
                <span className={styles.plot}>
                  <span style={{ height: (ids.length / max * 100) + "%" }} />
                  <b>{ids.length}</b>
                </span>
                <span className={styles.axis}>{i === range - 1 ? "今天" : label}</span>
              </button>
            )}
          </div>
          {range === 30 && <div className={styles.start}>{history.series[0].label}</div>}
          <div className={styles.day} aria-live="polite">
            <h3>{currentDay.label} · 练过 {currentDay.ids.length} 个词</h3>
            {currentDay.ids.length ? wordLinks(currentDay.ids) :
              <p className={styles.hint}>{history.activeDays ? "这一天没有练习记录。点选其他日期查看。" : "这段时间还没有记录。完成第一题后，就能在这里回看练过的词。"}</p>}
          </div>
        </section>

        <section className={"panel " + styles.section} aria-labelledby="plan-heading">
          <h2 id="plan-heading"><CalendarClock size={19} />复习日历</h2>
          <div className={styles.review}>
            <span>现在可复习</span>
            <strong>{plan.due.length} <small>词</small></strong>
            <p>{nextTime ? "下一批将于 " + nextTime + " 到期" : plan.due.length ? "所有已排期的词都已到期" : "学过的词会按答题情况安排复习"}</p>
            {plan.batch.length < plan.due.length && <p>本轮复习 {plan.batch.length} 词，剩下 {plan.due.length - plan.batch.length} 词可继续分轮复习。</p>}
            <Link className="button button-light" href={plan.due.length ? "/study?mode=review-all" : "/mistakes"}>
              <RotateCcw size={15} />{plan.due.length ? "跨词书复习" : "查看错题本"}
            </Link>
          </div>
          <h3>接下来 7 天</h3>
          <div className={styles.calendar} role="group" aria-label="未来到期日期">
            {plan.days.map((day, i) => <button key={day.key} type="button" aria-pressed={day.key === scheduled.key}
              onClick={() => setReviewDay(day.key)} aria-label={day.key + " 新到期 " + day.ids.length + " 词"}>
              {i === 0 ? "今天" : i === 1 ? "明天" : day.label}
              <strong>{day.ids.length}</strong>
            </button>)}
          </div>
          <div aria-live="polite">
            <p className={styles.hint}>{scheduled.label} {scheduled.ids.length ? "将有 " + scheduled.ids.length + " 词到期" : "暂无新增到期词"}，不含已经到期的词。</p>
            {wordLinks(scheduled.ids)}
          </div>
        </section>
      </div>

      <SpellingRecords progress={progress} />

      <section className={"panel " + styles.section} aria-labelledby="books-heading">
        <div className={styles.row}>
          <h2 id="books-heading">各词书进度</h2>
          <Link href="/wordbooks" className="text-link">管理词书<ArrowRight size={14} /></Link>
        </div>
        <p className={styles.hint}>下方只列在用词书。多本体验词书共用的词条，在跨词书复习中只出现一次。</p>
        {books.map(book => {
          const { learned, wordCount, percent } = getBookStats(progress, book.id);
          return <Link className={styles.book} key={book.id} href={"/wordbooks/" + book.id}>
            <strong>{book.name}{book.id === progress.activeWordbook && <small>当前</small>}</strong>
            <span>已学 {learned} / {wordCount}</span>
            <div className="progress-track"><span style={{ width: percent + "%" }} /></div>
            <span>到期 {book.wordIds.filter(id => due.has(id)).length} 词</span>
            <ChevronRight size={15} />
          </Link>;
        })}
      </section>
    </div>
  );
}
