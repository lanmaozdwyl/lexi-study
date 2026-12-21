"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowRight, Check, Cloud, Download, LogOut, RefreshCw, ShieldCheck } from "lucide-react";
import { authenticate, changePassword, queueLocalImport, refreshAndSync, requestAccountExport, signOut, useAccountSync } from "@/lib/account-sync";
import { readLocalProgress, useStoredProgress } from "@/lib/study-progress";
import { OfflineBooks } from "./offline-books";
import { StudyCompanion } from "./study-companion";
import styles from "./account-export.module.css";
import passwordStyles from "./account-password.module.css";

export function AccountPage() {
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const [action, setAction] = useState<"signup" | "login">("signup");
  const [working, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const busy = working || exporting || changingPassword;
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [imported, setImported] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setError(""); setNotice(""); setPasswordError(""); setPasswordNotice("");
    try {
      await authenticate(action, {
        username: String(fields.get("username")), password: String(fields.get("password")),
        displayName: action === "signup" ? String(fields.get("displayName")) : undefined,
        inviteCode: action === "signup" && sync.inviteRequired ? String(fields.get("inviteCode") ?? "") : undefined,
        progress: action === "signup" && fields.get("import") ? readLocalProgress() : undefined,
      });
      form.reset();
      setNotice(action === "signup" ? "账号已创建，学习记录将自动同步。" : "登录成功，已读取账号学习记录。");
    } catch (error) { setError(error instanceof Error ? error.message : "操作未完成，请重试。"); }
    finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true); setError(""); setNotice(""); setPasswordError(""); setPasswordNotice("");
    try { await signOut(); setNotice("已退出账号，当前回到独立的本地体验空间。"); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }

  async function submitPasswordChange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !sync.account || sync.phase === "expired") return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const currentPassword = String(fields.get("currentPassword") ?? "");
    const newPassword = String(fields.get("newPassword") ?? "");
    const confirmPassword = String(fields.get("confirmPassword") ?? "");
    setError(""); setNotice(""); setPasswordError(""); setPasswordNotice("");
    if (!currentPassword) {
      setPasswordError("请输入当前密码。");
      return;
    }
    if (newPassword.length < 10 || newPassword.length > 128) {
      setPasswordError("新密码长度需为 10–128 位。");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("两次输入的新密码不一致。");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("新密码不能与当前密码相同。");
      return;
    }
    setChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      form.reset();
      setPasswordNotice("密码已更新，当前设备保持登录，其他设备需使用新密码重新登录。");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "密码修改未完成，请重试。");
    } finally {
      setChangingPassword(false);
    }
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

  return <div className="account-page reading-page">
    <header className="reading-heading account-heading">
      <h1>账号与同步</h1>
      <nav aria-label="账号设置">
        {sync.account && <>
          <a href="#export-title">数据副本</a>
          <a href="#password-title">修改密码</a>
        </>}
        <a href="#offline">离线管理<ArrowDown size={14} aria-hidden /></a>
      </nav>
    </header>
    <div className="account-grid">
      <section className="account-main">
        {sync.phase === "loading" ? <p role="status">正在检查登录状态…</p> : sync.account ? <>
          <div className="account-profile">
            <StudyCompanion mood="idle" size="lg" />
            <div>
              <h2>{sync.account.displayName}</h2>
              <p className="account-username">@{sync.account.username}</p>
            </div>
          </div>
          <div className="account-stats"><span><strong>{Object.keys(progress.words).length}</strong>学过的单词</span><span><strong>{progress.dailyGoal}</strong>每日目标</span><span><strong>{sync.pending}</strong>待同步记录</span></div>
          <div role="status" className={`sync-status ${sync.phase === "ready" && !sync.pending ? "synced" : ""}`}><Cloud size={18} /><div><strong>{sync.phase === "ready" && !sync.pending ? "记录已与服务器同步" : sync.phase === "syncing" ? "正在同步学习记录…" : sync.phase === "expired" ? "请重新登录以继续同步" : "等待恢复连接"}</strong><p>电脑与手机访问同一台服务器，登录相同账号即可接着学习。</p></div></div>
          {sync.phase === "expired" && <button type="button" className="button button-soft" onClick={() => { document.getElementById("reauth-form")?.scrollIntoView({ block: "start" }); }}>前往重新登录</button>}
          <div className="account-actions"><Link className="button button-primary" href="/study">继续学习<ArrowRight size={15} /></Link><button type="button" className="button button-quiet" disabled={busy} onClick={() => { void refreshAndSync(); }}><RefreshCw size={15} />立即同步</button><button type="button" className="button button-quiet" disabled={busy} onClick={logout}><LogOut size={15} />退出登录</button></div>
          <section className={styles.section} aria-labelledby="export-title">
            <h3 id="export-title" tabIndex={-1} className={styles.title}>保存学习数据副本</h3>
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
              <Link className="button button-quiet" href="/account#offline" prefetch={false}>管理离线副本<ArrowRight size={15} /></Link>
              <Link className="button button-quiet" href="/account/check-export" prefetch={false}>检查本地导出文件<ArrowRight size={15} /></Link>
              <Link className="button button-quiet" href="/wordbooks/import" prefetch={false}>导入自建 CSV 词表<ArrowRight size={15} /></Link>
            </div>
          </section>
          <section className={passwordStyles.section} aria-labelledby="password-title">
            <h3 id="password-title" tabIndex={-1} className={passwordStyles.title}>修改密码</h3>
            <p className={passwordStyles.description}>
              修改密码后其他设备需重新登录；当前暂不提供自助找回密码，如忘记密码请联系管理员通过服务端工具重置。
            </p>
            {sync.phase === "expired" && (
              <p className={passwordStyles.status} role="status">
                登录已过期，请先重新登录后再修改密码。
              </p>
            )}
            <form className={passwordStyles.form} onSubmit={submitPasswordChange}>
              <label className={passwordStyles.field}>
                当前密码
                <input
                  className={passwordStyles.input}
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  placeholder="输入当前正在使用的密码"
                  required
                  disabled={busy || sync.phase === "expired"}
                />
              </label>
              <label className={passwordStyles.field}>
                新密码
                <input
                  className={passwordStyles.input}
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="至少 10 位，且不能与当前密码相同"
                  minLength={10}
                  maxLength={128}
                  required
                  disabled={busy || sync.phase === "expired"}
                />
              </label>
              <label className={passwordStyles.field}>
                确认新密码
                <input
                  className={passwordStyles.input}
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="再次输入新密码"
                  minLength={10}
                  maxLength={128}
                  required
                  disabled={busy || sync.phase === "expired"}
                />
              </label>
              <div className={passwordStyles.actions}>
                <button
                  type="submit"
                  className={`button button-soft ${passwordStyles.submit}`}
                  disabled={busy || sync.phase === "expired"}
                >
                  {changingPassword ? "正在保存新密码…" : "保存新密码"}
                </button>
              </div>
            </form>
            {passwordError && <p className="auth-error" role="alert">{passwordError}</p>}
            {passwordNotice && <p className="auth-notice" role="status">{passwordNotice}</p>}
          </section>
          <div className="account-import"><h3>带入本地体验记录</h3><p>带入本机的学习记录，不重复累计次数。收藏和自评分开合并，各自以最近一次操作为准，包括取消收藏和清空自评。账号已有计划和拼写开关保留。拼写次数按词取较大值。本机记录会保留。</p><button type="button" className="button button-soft" disabled={busy || imported} onClick={() => {
            if (queueLocalImport(readLocalProgress())) { setImported(true); setNotice("本地记录已加入同步队列。"); }
          }}>{imported ? <><Check size={15} />已加入同步</> : "合并本地记录"}</button></div>
        </> : null}
        {sync.phase !== "loading" && (!sync.account || sync.phase === "expired") && <div id="reauth-form">
          <div className="auth-tabs" role="group" aria-label="账号操作">
            <button type="button" disabled={busy} aria-pressed={action === "signup"} onClick={() => { setAction("signup"); setError(""); }}>创建账号</button>
            <button type="button" disabled={busy} aria-pressed={action === "login"} onClick={() => { setAction("login"); setError(""); }}>已有账号</button>
          </div>
          <p className="account-lede">{action === "signup"
            ? "创建后可将进度同步到其他设备。"
            : "登录后会载入账号进度，本地体验记录会另行保留。"}</p>
          <form className="auth-form" onSubmit={submit} key={action}>
            {action === "signup" && <label>学习昵称<input name="displayName" autoComplete="nickname" placeholder="你希望怎样称呼自己" maxLength={24} required disabled={busy} /></label>}
            <label>用户名<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="3–24 位字母、数字或下划线" pattern="[A-Za-z0-9_]{3,24}" minLength={3} maxLength={24} required disabled={busy} /></label>
            <label>密码<input name="password" type="password" autoComplete={action === "signup" ? "new-password" : "current-password"} placeholder="至少 10 位，请使用独立密码" minLength={10} maxLength={128} required disabled={busy} /></label>
            {action === "signup" && sync.inviteRequired === true && <label>邀请码<input name="inviteCode" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="请输入邀请码" required disabled={busy} /></label>}
            {action === "signup" && <label className="auth-checkbox"><input name="import" type="checkbox" defaultChecked disabled={busy} /><span>一并保存本机学习记录、计划、生词本和拼写记录</span></label>}
            <button className="button button-primary" type="submit" disabled={busy}>{busy ? "正在处理…" : action === "signup" ? "创建账号并开始同步" : "登录并同步"}<ArrowRight size={15} /></button>
          </form>
        </div>}
        {error && <p className="auth-error" role="alert">{error}</p>}{notice && <p className="auth-notice" role="status">{notice}</p>}
      </section>
      <aside className="account-aside">
        <article>
          <h2>换设备后，接着学</h2>
          <p>登录后，已同步的学习进度、错题和复习计划可以在其他设备上继续使用。离线词书需要在新设备上重新准备。</p>
          <div className="account-steps">
            <span><i>1</i>原设备联网，确认显示“已同步”</span>
            <span><i>2</i>在新设备打开同一个词舟站点</span>
            <span><i>3</i>选择“已有账号”，登录同一账号</span>
          </div>
        </article>
        <article className="account-note">
          <ShieldCheck size={18} />
          <div>
            <strong>记录保存在词舟服务器上</strong>
            <p>密码经过加盐哈希处理，不会保存明文。断网时答题先暂存在当前浏览器，恢复连接后自动补传。已登录可在账号页在线修改密码；暂不提供自助找回密码，如需重置请联系管理员通过服务端工具处理。详见 <Link href="/privacy" prefetch={false}>隐私与数据说明</Link>。</p>
          </div>
        </article>
      </aside>
    </div>
    <OfflineBooks />
  </div>;
}
