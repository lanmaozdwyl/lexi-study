import { useState } from "react";
import { ChevronDown, RefreshCw, Smartphone } from "lucide-react";
import { browserCondition, deviceReadiness, type Readiness } from "@/lib/device-readiness";
import styles from "../offline-books.module.css";

type Props = Omit<Readiness, "browser"> & { recheck: () => void };

export function DeviceCheck({ recheck, ...signals }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { rows, advice } = deviceReadiness({ ...signals, browser: browserCondition() });

  return <div className={styles.check}>
    <button type="button" className={styles.toggle} aria-expanded={expanded} aria-controls="device-check"
      onClick={() => {
        if (!expanded) recheck();
        setExpanded(!expanded);
      }}>
      <Smartphone size={18} aria-hidden />检查这台设备<ChevronDown size={18} aria-hidden />
    </button>
    <div id="device-check" hidden={!expanded}>
      {expanded && <>
        <dl className={styles.signals}>
          {rows.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className={styles.next}>
          <strong role="status">{advice}</strong>
          <button type="button" onClick={recheck}><RefreshCw size={16} aria-hidden />重新检查</button>
        </div>
        <p>只检查本机。账号以最近一次确认结果为准，在线或待同步为零都不能证明服务器已收到记录。浏览器支持离线功能也不能保证断网重开成功。</p>
      </>}
    </div>
  </div>;
}
