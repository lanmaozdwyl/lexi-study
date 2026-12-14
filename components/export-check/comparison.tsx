import { useId } from "react";
import { Columns2 } from "lucide-react";
import { formatTimeDifference, type compareExports } from "@/lib/export-compare";
import styles from "./export-check.module.css";

type Result = NonNullable<ReturnType<typeof compareExports>>;

export function Comparison({ result }: { result: Result }) {
  const title = useId();
  const { exportedAt, counts, fields } = result;
  return <section className={styles.result} aria-labelledby={title} aria-live="polite">
    <h2 id={title}><Columns2 size={18} aria-hidden />两份文件对照</h2>
    <dl className={styles.times}>
      <div><dt>左侧导出时间（UTC）</dt><dd><Timestamp value={exportedAt.left} /></dd></div>
      <div><dt>右侧导出时间（UTC）</dt><dd><Timestamp value={exportedAt.right} /></dd></div>
    </dl>
    <p className={styles.interval}>导出时差（右减左） <strong>{formatTimeDifference(exportedAt.differenceMs)}</strong></p>
    <table className={styles.comparison} aria-label="导出数据对照">
      <thead>
        <tr><th scope="col">项目</th><th scope="col">左侧</th><th scope="col">右侧</th><th scope="col">右减左</th></tr>
      </thead>
      <tbody>
        {counts.map(({ label, left, right, difference }) => <tr key={label}>
          <th scope="row">{label}</th>
          <td>{left}</td><td>{right}</td>
          <td>{difference > 0 ? "+" : ""}{difference}</td>
        </tr>)}
      </tbody>
    </table>
    <table className={styles.comparison} aria-label="可选字段对照">
      <thead>
        <tr><th scope="col">可选字段</th><th scope="col">左侧</th><th scope="col">右侧</th><th scope="col">对照</th></tr>
      </thead>
      <tbody>
        {fields.map(({ label, left, right, difference }) => <tr key={label}>
          <th scope="row">{label}</th><td>{left}</td><td>{right}</td><td>{difference}</td>
        </tr>)}
      </tbody>
    </table>
    <p className={styles.hint}>导出时差只反映文件生成时间的间隔。即使进度没变，导出时间也可能不同。修订号大小不能说明哪份文件更完整。</p>
    <p className={styles.hint}>历史和待巩固词数包含归档记录。待巩固指上次答错的词，学习天数只统计有词条的日期。旧版文件可能未提供可选字段。</p>
  </section>;
}

function Timestamp({ value }: { value: string }) {
  const [date, time] = value.slice(0, -1).split("T");
  return <time dateTime={value}>{date} <span>{time}</span></time>;
}
