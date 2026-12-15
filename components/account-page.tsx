"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Cloud, Download, LogOut, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import { authenticate, queueLocalImport, refreshAndSync, requestAccountExport, signOut, useAccountSync } from "@/lib/account-sync";
import { readLocalProgress, useStoredProgress } from "@/lib/study-progress";
import styles from "./account-export.module.css";

export function AccountPage() {
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const [action, setAction] = useState<"signup" | "login">("signup");
  const [working, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const busy = working || exporting;
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [imported, setImported] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setError(""); setNotice("");
    try {
      await authenticate(action, {
        username: String(fields.get("username")), password: String(fields.get("password")),
        displayName: action === "signup" ? String(fields.get("displayName")) : undefined,
        progress: action === "signup" && fields.get("import") ? readLocalProgress() : undefined,
      });
      form.reset();
      setNotice(action === "signup" ? "账号已创建，学习记录将自动同步。" : "登录成功，已读取账号学习记录。");
    } catch (error) { setError(error instanceof Error ? error.message : "操作未完成，请重试。"); }
    finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true); setError(""); setNotice("");
    try { await signOut(); setNotice("已退出账号，当前回到独立的本地体验空间。"); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }

  async function exportLearningData() {
    if (busy || !sync.account) return;
    setExporting(true);
    setError("");
    setNotice("");
    try {
      const copy = await requestAccountExport(sync.account.id);
      const content = new Blob([JSON.stringify(copy, null, 2), "\n"], { type: "application/json;charset=utf-8" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(content);
      try {
        link.href = url;
        link.download = `lexi-study-export-${copy.exportedAt.replace(/[:.]/g, "-")}.json`;
        document.body.append(link);
        link.click();
        setNotice("已发起 JSON 下载，请在浏览器的下载列表中确认并妥善保管。");
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
    } catch (error) {
      setError(error instanceof Error && !(error instanceof DOMException)
        ? error.message : "无法保存文件。请检查浏览器下载权限后重试。");
    } finally {
      setExporting(false);
    }
  }

  return <div className="account-page">
    <section className="page-intro-row"><div><span className="section-kicker">你的学习空间</span><h1>账号与同步</h1><p className="page-lede">把每天的积累留在这里，换一台设备也能接着学。</p></div><span className="soft-chip"><ShieldCheck size={15} />独立账号 · 独立记录</span></section>
    <div className="account-grid">
      <section className="panel account-main">
        <div className="account-symbol"><UserRound size={25} /></div>
        {sync.phase === "loading" ? <p role="status">正在检查登录状态…</p> : sync.account ? <>
          <span className="section-kicker">已登录的学习空间</span><h2>{sync.account.displayName}</h2><p className="account-username">@{sync.account.username}</p>
          <div className="account-stats"><span><strong>{Object.keys(progress.words).length}</strong>学过的单词</span><span><strong>{progress.dailyGoal}</strong>每日目标</span><span><strong>{sync.pending}</strong>待同步记录</span></div>
          <div className={`sync-status ${sync.phase === "ready" && !sync.pending ? "synced" : ""}`}><Cloud size={18} /><div><strong>{sync.phase === "ready" && !sync.pending ? "记录已与服务器同步" : sync.phase === "syncing" ? "正在同步学习记录…" : sync.phase === "expired" ? "请重新登录以继续同步" : "等待恢复连接"}</strong><p>电脑与手机访问同一台服务器，登录相同账号即可接着学习。</p></div></div>
          {sync.phase === "expired" && <button type="button" className="button button-soft" onClick={() => { document.getElementById("reauth-form")?.scrollIntoView({ behavior: "smooth" }); }}>前往重新登录</button>}
          <div className="account-actions"><Link className="button button-primary" href="/study">继续学习<ArrowRight size={15} /></Link><button type="button" className="button button-quiet" disabled={busy} onClick={() => { void refreshAndSync(); }}><RefreshCw size={15} />立即同步</button><button type="button" className="button button-quiet" disabled={busy} onClick={logout}><LogOut size={15} />退出登录</button></div>
          <section className={styles.section} aria-labelledby="export-title">
            <h3 id="export-title" className={styles.title}>保存学习数据副本</h3>
            <p className={styles.description}>
              下载前会先同步本浏览器的记录。JSON 文件包含当前账号在服务器上保存的学习进度、学习计划、生词本、自评、已记录的拼写结果及自定义词书（含已归档词书）。不含拼写输入原文和未提交的草稿。
            </p>
            <p className={styles.description}>可在本机检查一份文件，或对照同一账号两次导出的记录数量。文件不会上传或写回账号。请妥善保管个人副本。</p>
            {(sync.phase !== "ready" || sync.pending > 0) && (
              <p className={styles.status} role="status">
                {sync.phase === "expired" ? "请重新登录原账号，完成同步后再导出。"
                  : sync.phase === "offline" ? "请恢复连接，点击“立即同步”后再导出。"
                  : sync.phase === "syncing" ? "正在同步记录，完成后即可导出。"
                  : `还有 ${sync.pending} 条待同步记录，点击导出后会先尝试同步。`}
              </p>
            )}
            <div className={styles.actions}>
              <button type="button" className="button button-soft" disabled={busy || sync.phase !== "ready"} onClick={exportLearningData}>
                <Download size={15} />{exporting ? "正在同步并准备下载…" : "导出学习数据"}
              </button>
              <Link className="button button-quiet" href="/wordbooks#offline" prefetch={false}>查看待同步明细<ArrowRight size={15} /></Link>
              <Link className="button button-quiet" href="/account/check-export" prefetch={false}>检查本地导出文件<ArrowRight size={15} /></Link>
            </div>
          </section>
          <div className="account-import"><h3>带入本地体验记录</h3><p>带入本机的学习记录，不重复累计次数。收藏和自评分开合并，各自以最近一次操作为准，包括取消收藏和清空自评。账号已有计划和拼写开关保留。拼写次数按词取较大值。本机记录会保留。</p><button type="button" className="button button-soft" disabled={busy || imported} onClick={() => {
            if (queueLocalImport(readLocalProgress())) { setImported(true); setNotice("本地记录已加入同步队列。"); }
          }}>{imported ? <><Check size={15} />已加入同步</> : "合并本地记录"}</button></div>
        </> : <><span className="section-kicker">从这里开始</span><h2>{action === "signup" ? "给积累一个家。" : "欢迎回来，接着学。"}</h2><p className="account-lede">{action === "signup" ? "创建账号，在这台服务器上保存你的学习记录。" : "登录后会载入账号进度，本地体验记录会另行保留。"}</p></>}
        {sync.phase !== "loading" && (!sync.account || sync.phase === "expired") && <div id="reauth-form">
          <div className="auth-tabs"><button type="button" aria-pressed={action === "signup"} onClick={() => { setAction("signup"); setError(""); }}>创建账号</button><button type="button" aria-pressed={action === "login"} onClick={() => { setAction("login"); setError(""); }}>已有账号</button></div>
          <form className="auth-form" onSubmit={submit} key={action}>
            {action === "signup" && <label>学习昵称<input name="displayName" autoComplete="nickname" placeholder="你希望怎样称呼自己" maxLength={24} required disabled={busy} /></label>}
            <label>用户名<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="3–24 位字母、数字或下划线" pattern="[A-Za-z0-9_]{3,24}" minLength={3} maxLength={24} required disabled={busy} /></label>
            <label>密码<input name="password" type="password" autoComplete={action === "signup" ? "new-password" : "current-password"} placeholder="至少 10 位，请使用独立密码" minLength={10} maxLength={128} required disabled={busy} /></label>
            {action === "signup" && <label className="auth-checkbox"><input name="import" type="checkbox" defaultChecked disabled={busy} /><span>一并保存本机学习记录、计划、生词本和拼写记录</span></label>}
            <button className="button button-primary" type="submit" disabled={busy}>{busy ? "正在处理…" : action === "signup" ? "创建账号并开始同步" : "登录并同步"}<ArrowRight size={15} /></button>
          </form>
        </div>}
        {error && <p className="auth-error" role="alert">{error}</p>}{notice && <p className="auth-notice" role="status">{notice}</p>}
      </section>
      <aside className="account-aside"><article className="panel"><Cloud size={23} /><h2>换个设备，继续积累。</h2><p>用手机打开这台 Mac mini 的网站地址，登录同一个账号，即可读取单词进度、错题和复习计划。</p><div className="account-steps"><span><i>1</i>电脑与手机连接同一 Wi-Fi</span><span><i>2</i>手机打开服务器的局域网地址</span><span><i>3</i>登录同一账号，继续学习</span></div></article><article className="account-note"><ShieldCheck size={18} /><div><strong>记录保存在你的网站服务器</strong><p>密码经过加盐哈希处理，不会保存明文。断网时答题先暂存在当前浏览器，恢复连接后自动补传。当前为内测账号系统，尚无找回密码功能。</p></div></article></aside>
    </div>
  </div>;
}
