import Link from "next/link";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import {
  readRetentionTarget,
  RETENTION_PRESETS,
  saveRetentionTarget,
  subscribeRetentionTarget,
  type RetentionTarget,
} from "@/lib/retention-target";
import { createProgress, dateKey, getStudyQueue, type StudyProgress } from "@/lib/study-engine";
import { reviewPlan, studyAction } from "@/lib/study-insights";
import { defaultPlan, dueWords, newWordsOn, reviewPriority, type PlanSettings, type QueueDeckOption } from "@/lib/study-planner";
import { saveStudyPlan } from "@/lib/study-progress";
import styles from "./study-plan.module.css";

type Props = { progress: StudyProgress; now: Date; deck?: QueueDeckOption };

export function PlanSettingsForm({ progress, owner, now, deck }: Props & { owner?: string }) {
  const plan = progress.studyPlan ?? defaultPlan;
  const [goal, setGoal] = useState(String(progress.dailyGoal));
  const [fresh, setFresh] = useState(String(plan.newLimit ?? ""));
  const [review, setReview] = useState(String(plan.reviewLimit ?? ""));
  const [order, setOrder] = useState(plan.order);
  const [strategy, setStrategy] = useState(plan.strategy);
  const currentRetention = useSyncExternalStore(
    subscribeRetentionTarget,
    readRetentionTarget,
    () => "standard" as RetentionTarget,
  );
  const [retention, setRetention] = useState<RetentionTarget>(currentRetention);
  const [syncedRetention, setSyncedRetention] = useState<RetentionTarget>(currentRetention);
  if (currentRetention !== syncedRetention) {
    setSyncedRetention(currentRetention);
    setRetention(currentRetention);
  }
  const selectedRetention = RETENTION_PRESETS.find((preset) => preset.id === retention) ?? RETENTION_PRESETS[1];
  const [error, setError] = useState("");
  const draft = { newLimit: fresh ? Number(fresh) : null, reviewLimit: review ? Number(review) : null, order, strategy };
  const { nextQueue: preview, href, pending } = studyAction(
    { ...progress, dailyGoal: Number(goal), studyPlan: { ...draft, updatedAt: now.toISOString() } },
    now, deck,
  );
  const previewTitle = href === "/study?mode=extra" ? "额外加练" : href === "/study?mode=review-all" ? "跨书复习" : "下一轮";
  const count = preview.filter(word => !progress.words[word.id]).length;

  function save(form: HTMLFormElement, restore = false) {
    try {
      saveStudyPlan(restore ? defaultPlan : draft, restore ? createProgress().dailyGoal : Number(goal), owner, restore);
      const nextRetention: RetentionTarget = restore ? "standard" : retention;
      saveRetentionTarget(nextRetention);
      setRetention(nextRetention);
      setError("");
      form.closest("details")?.removeAttribute("open");
    } catch (cause) { setError((cause as Error).message); }
  }

  return <details className={"goal-control " + styles.settings} onKeyDown={event => {
    if (event.key === "Escape") {
      event.currentTarget.open = false;
      event.currentTarget.querySelector("summary")?.focus();
    }
  }}>
    <summary aria-label={`学习计划 · 每日 ${progress.dailyGoal} 词`}><SlidersHorizontal size={15} />学习计划<span> · 每日 {progress.dailyGoal} 词</span></summary>
    <form aria-label="学习计划设置" onSubmit={event => { event.preventDefault(); save(event.currentTarget); }}>
      <label>每日目标<input type="number" min="1" max="100" required value={goal} onChange={event => setGoal(event.target.value)} /></label>
      <p>1–100 词。新词和复习都计入，同一词一天只算一次。</p>
      <label>每日新词上限<input inputMode="numeric" pattern="([0-9]{1,2}|100)" placeholder="不限" value={fresh} onChange={event => setFresh(event.target.value)} /></label>
      <p>0–100 词，留空不限。加练每次最多 5 个新词，也占用额度。单词点练不受限，首次作答计入用量。</p>
      <label>每轮复习量<input inputMode="numeric" pattern="([1-9][0-9]?|100)" placeholder="不限" value={review} onChange={event => setReview(event.target.value)} /></label>
      <p>1–100 词，留空不限。只限制每轮题数，今天可复习多轮。混合学习每轮最多出每日目标的题数。</p>
      <label>出题顺序<select value={order} onChange={event => setOrder(event.target.value as PlanSettings["order"])}>
        <option value="review-first">复习优先</option><option value="new-first">新词优先</option>
      </select></label>
      <label>复习排序<select value={strategy} onChange={event => setStrategy(event.target.value as PlanSettings["strategy"])}>
        <option value="due">到期先后</option><option value="priority">重点优先</option>
      </select></label>
      <p>{strategy === "priority" ? "只排已到期的词。按逾期分钟排序，错题加 60 分，练过不超过 2 次再加 15 分。排期不变。" : "沿用原顺序，先练最早到期的词。"}</p>
      <label>目标记忆率<select value={retention} onChange={event => setRetention(event.target.value as RetentionTarget)}>
        {RETENTION_PRESETS.map(preset => (
          <option key={preset.id} value={preset.id}>{preset.label}</option>
        ))}
      </select></label>
      <p>{selectedRetention.hint}</p>
      <output aria-live="polite">{pending ? "正在核对词书…" : preview.length ? previewTitle + " · 复习 " + (preview.length - count) + " 词，新学 " + count + " 词" : "当前词书暂无计划内题目"}</output>
      {error && <p role="alert">{error}</p>}
      <div>
        <button type="button" className="button button-soft" onClick={event => save(event.currentTarget.form!, true)}>恢复默认</button>
        <button type="submit" className="button button-primary">保存目标</button>
      </div>
    </form>
  </details>;
}

export function PlanSummary({ progress, now, deck }: Props) {
  const plan = progress.studyPlan ?? defaultPlan;
  const { queue, nextQueue: next, href, label, pending } = studyAction(progress, now, deck);
  if (pending) return <article className={"panel " + styles.summary} aria-label="下一轮计划">
    <p role="status">正在核对词书…</p>
  </article>;
  const calendar = reviewPlan(progress, now, deck);
  const due = getStudyQueue(progress, "review", now, deck);
  const across = href === "/study?mode=review-all";
  const today = newWordsOn(progress, dateKey(now));
  const fresh = next.filter(word => !progress.words[word.id]).length;
  const remaining = calendar.due.length - (next.length - fresh);
  const rows = [["本轮复习", next.length - fresh], [href === "/study?mode=extra" ? "加练新词" : "本轮新词", fresh]] as const;
  return <article className={"panel " + styles.summary} aria-label="下一轮计划">
    <div className="panel-heading compact">
      <div><span className="section-kicker">{across ? "全部词书" : "当前词书"} · {plan.order === "new-first" ? "新词优先" : "复习优先"}</span><h2>{across ? "跨书复习" : queue.length ? "下一轮计划" : next.length ? "额外加练" : "暂无新一轮"}</h2></div>
      <span className="plan-count">{next.length} <small>词</small></span>
    </div>
    <div className={styles.counts}>
      {(plan.order === "new-first" ? [...rows].reverse() : rows).map(([name, n]) => <span key={name}>{name} <b>{n}</b></span>)}
    </div>
    {next.length > 0 && <details>
      <summary>按出题顺序查看 {next.length} 个词</summary>
      <ol>{next.map(word => <li key={word.id}>{word.word} <small>{progress.words[word.id] ? "复习" : "新词"}</small></li>)}</ol>
    </details>}
    <dl className={styles.metaList}>
      <div className={styles.metaRow}>
        <dt>今日已新学</dt>
        <dd>{today} 词{plan.newLimit === null ? " · 不限量" : ` / 上限 ${plan.newLimit} 词`}</dd>
      </div>
      <div className={styles.metaRow}>
        <dt>每轮复习上限</dt>
        <dd>{plan.reviewLimit === null ? "不限量" : `${plan.reviewLimit} 词 · 可分多轮`}</dd>
      </div>
      <div className={styles.metaRow}>
        <dt>全部词书已到期</dt>{" "}
        <dd><b>{calendar.due.length}</b> 词，本轮未排入 {remaining} 词</dd>
      </div>
      <div className={styles.metaRow}>
        <dt>今天稍后到期</dt>
        <dd>{calendar.days[0].ids.length} 词</dd>
      </div>
    </dl>
    {calendar.due.length > 0 && <details>
      <summary>比较跨书复习顺序 · {plan.strategy === "priority" ? "重点优先" : "到期先后"}</summary>
      <p>只看已到期的词。重点分按逾期分钟计算，错题加 60 分，练过 1–2 次加 15 分。分数相同先练到期早的词。</p>
      {(["due", "priority"] as const).map(strategy =>
        <div key={strategy}>
          <strong>{strategy === "priority" ? "重点优先" : "到期先后"} · 本轮</strong>
          <ol>{dueWords(progress, now, true, strategy, deck).slice(0, calendar.batch.length).map(word => {
            const record = progress.words[word.id];
            const rank = reviewPriority(record, now);
            return <li key={word.id}>{word.word} <small>逾期 {Math.floor(rank.overdue)} 分钟{record.mistaken && " · 错题"} · 已练 {record.attempts} 次{strategy === "priority" && " · " + Math.floor(rank.score) + " 分"}</small></li>;
          })}</ol>
        </div>)}
    </details>}
    {due.length > 0 && <Link href="/study?mode=review" className="text-link">仅复习当前词书 · {due.length} 词</Link>}
    <Link href={href} className="plan-cta">
      {across ? "开始跨书复习" : queue.length ? "按计划开始" : next.length ? "开始额外加练" : label}<ArrowRight size={15} />
    </Link>
  </article>;
}
