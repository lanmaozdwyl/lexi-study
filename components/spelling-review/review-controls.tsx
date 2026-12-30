import { ArrowRight, CheckCircle2 } from "lucide-react";
import { maxReviewSize, reviewGroups, reviewRound, type ReviewGroup, type spellingReview } from "@/lib/spelling-review";
import styles from "./review-controls.module.css";

export type ReviewFilters = { bookId: string; group: ReviewGroup; count: string };
type Props = {
  review: ReturnType<typeof spellingReview>;
  filters: ReviewFilters;
  onChange: (next: ReviewFilters) => void;
  onStart: (ids: string[]) => void;
};

export function SpellingReviewControls({ review, filters, onChange, onStart }: Props) {
  const { bookId, group, count } = filters;
  const { recorded, independent, groups, retryResults, books, missingBook } = review;
  const selected = reviewGroups.find(item => item.id === group)!;
  const available = groups[group].length;
  const round = reviewRound(groups[group], Number(count));
  const invalid = available > 0 && !round.length;

  function emptyMessage() {
    if (missingBook) return "所选词书已归档或不可用，请重新选择词书。";
    if (!review.history.length) return "还没有已保存的拼写结果。完成语境填空自测并开启记录后，可在这里按结果重练。";
    if (!recorded) return bookId ? "这本词书还没有拼写记录，可以换一本试试。" : "有记录的词都已归档，恢复词书后可以重练。";
    if (recorded === independent) return "这些词最近一次都独立拼对了，暂无需要重练的词。";
    return "这一组暂时没有可练的词。可以换一组或切换词书。";
  }

  return <section className={styles.panel} aria-labelledby="spelling-review-heading">
    <div className={styles.title}>
      <h3 id="spelling-review-heading">按最近拼写结果重练</h3>
      <select aria-label="按词书筛选" value={bookId} onChange={event => onChange({ ...filters, bookId: event.target.value })}>
        <option value="">全部在用词书</option>
        {missingBook && <option disabled value={bookId}>所选词书不可用</option>}
        {books.map(book => <option key={book.id} value={book.id}>{book.name}</option>)}
      </select>
    </div>
    <p>所选范围内，<strong>{recorded}</strong> 个词条有拼写记录，其中 <strong>{independent}</strong> 个最近一次独立拼对。每个词条只计一次，含重练结果。归档词仅保留历史。</p>
    <div className={styles.groups} role="group" aria-label="最近拼写结果">
      {reviewGroups.map(item => <button key={item.id} type="button" aria-pressed={group === item.id}
        onClick={() => onChange({ ...filters, group: item.id })}>
        <span>{item.label}{group === item.id && <CheckCircle2 size={15} aria-hidden />}</span>
        <strong>{groups[item.id].length} <small>/ {recorded} 词</small></strong>
      </button>)}
    </div>
    <div role="status">
      <p>{selected.hint}{available > 0 && <> 其中 {retryResults[group]} 个词的最近结果来自重练。</>}</p>
      {!available && <p className={styles.empty}>{emptyMessage()}</p>}
    </div>
    {available > 0 && <form className={styles.action} onSubmit={event => {
      event.preventDefault();
      if (round.length) onStart(round);
    }} noValidate>
      <label>本轮题量
        <input type="number" min="1" max={maxReviewSize} step="1" inputMode="numeric" required aria-invalid={invalid}
          aria-describedby="spelling-count" value={count} onChange={event => onChange({ ...filters, count: event.target.value })} />
      </label>
      <span id="spelling-count" role="status">
        {invalid ? "请输入 1–" + maxReviewSize + " 的整数" : <>可练 {available} 词，本轮 {round.length} 题 · 最近记录优先</>}
      </span>
      <button type="submit" className="button button-primary" disabled={!round.length}>
        开始分组重练<ArrowRight size={16} aria-hidden />
      </button>
    </form>}
  </section>;
}
