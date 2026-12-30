"use client";

import Link from "next/link";
import { useEffect, useReducer, useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarClock, ChartNoAxesColumn, ChevronDown, RotateCcw } from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { bookMastery } from "@/lib/book-mastery";
import { useBookMembership } from "@/lib/use-book-membership";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { isOfficialBookId } from "@/lib/official-catalog";
import { dueBreakdown, nextReviewChange } from "@/lib/due-breakdown";
import { catalogWords } from "@/lib/study-catalog";
import { dateKey, getProgressStats, type StudyProgress } from "@/lib/study-engine";
import { reviewPlan, studyAction, studyHistory } from "@/lib/study-insights";
import { useStoredProgress } from "@/lib/study-progress";
import { BookMasteryList } from "./book-mastery/book-mastery-list";
import { DueGroup } from "./due-breakdown/due-group";
import { usePracticeOwner } from "./focus-practice/session";
import { MemoryHealthPanel } from "./memory-health-panel";
import { SpellingRecords } from "./spelling-records";
import { StudyHeatmap } from "./study-heatmap";
import styles from "./study-stats.module.css";

export function StudyStats() {
  const sync = useAccountSync();
  const owner = usePracticeOwner();
  const progress = useStoredProgress();
  if (sync.phase === "loading") return <div className="empty-state" role="status">正在读取学习记录…</div>;
  if (sync.phase === "expired" || owner !== (sync.account?.id ?? "guest")) return <>
    <section className="empty-state" role="status">
      <h1>学习空间已变化</h1>
      <p>请重新登录后查看学习统计和复习日历。</p>
      <Link href="/account" prefetch={false} className="button button-primary">前往账号与同步</Link>
    </section>
    <SpellingRecords progress={progress} />
  </>;
  return <Report key={owner} progress={progress} />;
}

function Report({ progress }: { progress: StudyProgress }) {
  const [range, setRange] = useState<7 | 30>(7);
  const [selected, setSelected] = useState("");
  const [reviewDay, setReviewDay] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [, refresh] = useReducer(count => count + 1, 0);
  const now = new Date();
  const membership = useBookMembership(true);
  const deck = {
    settings: useStudyDeckSettings(),
    membership: membership.index,
    membershipPending: !membership.index && !membership.error,
  };
  const stats = getProgressStats(progress, now, deck);
  const history = studyHistory(progress, range, now);
  const plan = reviewPlan(progress, now, deck);
  const { current, later } = dueBreakdown(plan);
  const changeAt = nextReviewChange(now, plan.next);

  // On a direct visit the calendar mounts after account hydration.
  useEffect(() => {
    if (window.location.hash === "#review") document.getElementById("review")?.scrollIntoView();
  }, []);

  // The shared 30-second clock can miss a due instant or a short focus change.
  useEffect(() => {
    const timer = window.setTimeout(refresh, Math.max(0, changeAt - Date.now()));
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  });

  const nextRound = studyAction(progress, now, deck);
  const action = nextRound.href === "/stats" ? { href: "#review", label: "查看复习日历" } : nextRound;
  const currentDay = history.series.find(day => day.key === selected) ?? history.series[range - 1];
  const scheduled = plan.days.find(day => day.key === reviewDay) ?? plan.days.find(day => day.ids.length) ?? plan.days[0];
  const max = Math.max(1, ...history.series.map(day => day.ids.length));
  const words = new Map(catalogWords(progress, false).map(word => [word.id, word]));
  const known = new Set(catalogWords(progress).map(word => word.id));
  const due = new Set([...current, ...later]);
  const mastery = bookMastery(progress, now, membership.index, deck.settings)
    .filter(book => membership.index || !isOfficialBookId(book.id) || (membership.error && book.total > 0));
  const nextTime = plan.next && new Intl.DateTimeFormat("zh-CN", {
    month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(plan.next));

  function wordLinks(ids: string[]) {
    return <div className={styles.words}>{ids.map((id, index) => {
      const word = words.get(id);
      return word
        ? <Link key={id} href={"/words/" + id} prefetch={false}>{word.word}<ArrowUpRight size={12} /></Link>
        : <span key={id}>历史词条 {index + 1} · {known.has(id) ? "已归档" : "暂不可用"}</span>;
    })}</div>;
  }

  return (
    <div className={`reading-page ${styles.report}`}>
      <header className={`reading-heading ${styles.head}`}>
        <div className={styles.titleLine}>
          <h1>学习统计</h1>
          <Link href="/reports" aria-label="学习报告 · 每日回顾与两周对照">
            学习报告<ArrowUpRight size={16} aria-hidden />
          </Link>
        </div>
        <p>今天已练 <strong>{stats.dailyDone} / {progress.dailyGoal}</strong> 词，连续学习 <strong>{stats.streak}</strong> 天。</p>
        <Link className="button button-primary" href={action.href}>
          {nextRound.queue.length > 0 && stats.dailyDone > 0 ? "继续学习" : action.label}
          <ArrowRight size={16} />
        </Link>
      </header>
      <nav className={styles.index} aria-label="学习记录快捷入口">
        <a href="#review" aria-label="复习日历与到期明细">复习日历{due.size > 0 && <b>{due.size}</b>}</a>
        <a href="#memory" aria-label="记忆健康度与遗忘曲线">记忆曲线</a>
        <a href="#spelling" aria-label="拼写记录与分组重练">拼写记录</a>
        <Link href="/collection" aria-label={`生词本，查看已收藏的 ${Array.from(words.keys()).filter(id => progress.wordCollection?.[id]?.favorite?.value).length} 个词，筛选后练习`}>
          生词本<ArrowUpRight size={14} aria-hidden />
        </Link>
      </nav>

      <div className={styles.columns}>
        <section className={"panel " + styles.section} aria-labelledby="history-heading">
          <div className={styles.row}>
            <h2 id="history-heading"><ChartNoAxesColumn size={19} />学习记录</h2>
            <div className={styles.range} role="group" aria-label="统计周期">
              {([7, 30] as const).map(days => <button key={days} type="button" aria-pressed={days === range}
                onClick={() => { setRange(days); setSelected(""); }}>近 {days} 天</button>)}
            </div>
          </div>
          <div className={styles.figures}>
            <div>学习天数<strong>{history.activeDays}<small> 天</small></strong></div>
            <div>不同词条<strong>{history.distinct}<small> 个</small></strong></div>
            <div>累计正确率<strong>{history.accuracy === null ? "—" : history.accuracy + "%"}</strong></div>
          </div>
          {history.attempts > 0 && <p className={styles.hint}>全部历史共答对 {history.correct} / {history.attempts} 次，含归档记录。每天重复练同一词条只计 1 词。</p>}
          <div className={styles.historyPlot} data-empty={!history.activeDays || undefined} role="group" aria-label="选择日期查看当天练过的词" data-days={range}>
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

        <section id="review" className={"panel " + styles.section} aria-labelledby="plan-heading">
          <h2 id="plan-heading"><CalendarClock size={19} />复习日历</h2>
          <div className={styles.dueSummary}>
            <div className={styles.review}>
              <span>现在可复习</span>
              <strong>{due.size} <small>词</small></strong>
              <p>{nextTime ? "下次新增到期词 · " + nextTime : due.size ? "所有已排期的词都已到期" : "学过的词会按答题情况安排复习"}</p>
              <Link className={due.size ? "button button-primary" : "button button-soft"} href={due.size ? "/study?mode=review-all" : "/mistakes"}>
                <RotateCcw size={15} />{due.size ? "跨词书复习" : "查看错题本"}
              </Link>
            </div>
            <button type="button" className={styles.dueToggle} aria-expanded={expanded} aria-controls="due-details"
              onClick={() => setExpanded(!expanded)}>
              <span>{expanded ? "收起" : "查看"}到期明细</span>
              <span>本轮 {current.length} · 后续 {later.length}</span>
              <ChevronDown size={16} />
            </button>
            <div id="due-details" hidden={!expanded} className={styles.details}>
              {expanded && <>
                <p>统计截至本机 <time dateTime={now.toISOString()}>{dateKey(now)} {now.toTimeString().slice(0, 8)}</time></p>
                <p>{progress.studyPlan?.strategy === "priority" ? "重点优先" : "按到期时间排序"} · {progress.studyPlan?.reviewLimit
                  ? "每轮最多 " + progress.studyPlan.reviewLimit + " 词" : "每轮不限词数"}</p>
                <DueGroup title="本轮优先" ids={current} words={words} />
                <DueGroup title="后续批次" ids={later} words={words} />
                <p>{later.length ? "后续词也已到期，完成本轮后可继续复习。"
                  : current.length ? "本轮已包含全部到期词。" : "暂无到期词。可在下方查看未来 7 天的安排。"}</p>
              </>}
            </div>
          </div>
          <h3>接下来 7 天</h3>
          <div className={styles.dates} role="group" aria-label="未来到期日期">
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

      <MemoryHealthPanel progress={progress} now={now} words={words} deck={deck} action={action} />

      <StudyHeatmap progress={progress} now={now} />

      <SpellingRecords progress={progress} />

      <section className={"panel " + styles.section} aria-labelledby="books-heading">
        <div className={styles.row}>
          <h2 id="books-heading">各词书进度</h2>
          <Link href="/wordbooks" className="text-link">管理词书<ArrowRight size={14} /></Link>
        </div>
        <p className={styles.hint}>进度按每本书保留的词计算。自动精简的已学词仍按期复习，跨书只出一次。手动移出的词暂停练习，历史记录保留。</p>
        {!membership.index && (membership.error
          ? <div role="status">部分词书的进度暂时无法显示。 <button type="button" className="button button-quiet" onClick={membership.retry}>重新加载跨书进度</button></div>
          : <p role="status">正在核对各词书进度…</p>)}
        <BookMasteryList key={dateKey(now)} books={mastery} words={words} />
      </section>
    </div>
  );
}
