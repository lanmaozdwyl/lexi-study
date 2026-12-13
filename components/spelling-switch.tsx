import { useState } from "react";
import { useAccountSync } from "@/lib/account-sync";
import { recordSpelling, useStoredProgress } from "@/lib/study-progress";
import styles from "./spelling-records.module.css";

export function SpellingSwitch({ disabled = false }: { disabled?: boolean }) {
  const enabled = useStoredProgress().spelling?.enabled ?? false;
  const sync = useAccountSync();
  const [error, setError] = useState(false);
  return <div className={styles.control}>
    <label>
      <input type="checkbox" role="switch" checked={enabled} disabled={disabled || sync.phase === "loading"}
        onChange={event => setError(!recordSpelling({ enabled: event.currentTarget.checked }, sync.account?.id))} />
      记录拼写结果
    </label>
    <div>{enabled ? (sync.account ? "结果随账号同步" : "保存在本机") : "关闭时只在本轮显示，保留已有历史"}。不保存输入原文，不影响选择题、每日目标或排期。</div>
    {error && <span role="alert">学习空间已变化，请刷新后重试。</span>}
  </div>;
}
