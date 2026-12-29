import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";

export function GuestAccount() {
  return <div className="account-page reading-page">
    <header className="reading-heading account-heading">
      <h1>访客学习</h1>
      <Link href="/reports">查看学习报告<ArrowRight size={14} aria-hidden /></Link>
    </header>
    <div className="account-grid">
      <section className="account-main">
        <h2>进度只保存在当前浏览器</h2>
        <p className="account-lede">下次用同一台设备、同一个浏览器打开这个网址，就能接着学。换设备或换网址时，学习记录不会跟着转移。</p>
        <div className="account-actions">
          <Link className="button button-primary" href="/study">继续学习<ArrowRight size={16} aria-hidden /></Link>
          <Link className="button button-soft" href="/wordbooks">我的词书</Link>
        </div>
      </section>
      <aside className="account-aside">
        <article id="offline">
          <h2>保留学习记录</h2>
          <p>请使用普通浏览窗口并允许网站存储数据。清除站点数据或关闭全部隐私窗口后，记录可能会丢失。</p>
          <p>访客版不提供账号登录、跨设备同步和离线词书下载。开始新练习时请保持联网。</p>
        </article>
        <div className="account-note"><ShieldCheck size={18} aria-hidden /><Link href="/privacy" prefetch={false}>隐私与数据说明</Link></div>
      </aside>
    </div>
  </div>;
}
