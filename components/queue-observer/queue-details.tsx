import { ChevronDown, ListChecks } from "lucide-react";
import styles from "../offline-books.module.css";

type Props = {
  expanded: boolean;
  toggle: () => void;
  rows: { label: string; count: number }[] | null;
  waiting: boolean;
};

export function QueueDetails({ expanded, toggle, rows, waiting }: Props) {
  const total = rows?.reduce((sum, row) => sum + row.count, 0);
  return <div className={styles.check}>
    <button type="button" className={styles.toggle} aria-expanded={expanded} aria-controls="queue-details" onClick={toggle}>
      <ListChecks size={18} aria-hidden />待同步明细<ChevronDown size={18} aria-hidden />
    </button>
    <div id="queue-details" hidden={!expanded}>
      {expanded && <>
        <div role="status" aria-atomic="true">
          <strong>{!rows ? "本机待同步数量未知" : total
            ? `本机待同步 ${total} 条 · ${rows.length} 类操作` : "本机待同步 0 条"}</strong>
          {rows && rows.length > 0 && <dl className={styles.signals}>
            {rows.map(({ label, count }) => <div key={label}><dt>{label}</dt><dd>{count} 条</dd></div>)}
          </dl>}
        </div>
        {!rows && <p>{waiting ? "同步结果尚未确认。请保持页面打开，等待连接恢复或同步完成。"
          : "请保留本页，检查登录和存储权限，勿清除站点数据。"}</p>}
        {!!total && <p>同一个词的不同操作会分开计数。请保持页面打开，联网后会自动尝试补传。</p>}
        <p>浏览器显示在线，只表示网络可能可用。即使本机队列为空，也不能确认服务器已收到全部记录。</p>
        <p>网络稳定后，请到“账号与同步”核对原账号和同步结果。</p>
      </>}
    </div>
  </div>;
}
