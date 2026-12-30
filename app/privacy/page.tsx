import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Cookie, Database, Download, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import styles from "./privacy.module.css";
import { guestPreview } from "@/lib/guest-preview";

export const metadata: Metadata = {
  title: "隐私与数据说明 · 词舟",
  description: guestPreview ? "访客版学习记录的保存范围和清除方式。" : "词舟关于账号与学习数据、会话 Cookie 与本地缓存、数据导出校验、密码修改与 AI 请求边界的公开说明。",
};

export default function PrivacyPage() {
  const pages = process.env.LEXI_CLOUD_PAGES === "1";
  const supportContact = process.env.LEXI_SUPPORT_CONTACT?.trim();

  if (guestPreview) return <div className={styles.page}>
    <main className={styles.main}>
      <section className={styles.hero}>
        <span className="section-kicker">词舟 · 访客版</span>
        <h1>隐私与数据说明</h1>
        <p className={styles.lede}>学习进度、收藏、导入的词书和偏好保存在当前浏览器。本站不提供账号注册、云端同步或账号备份恢复。清除本站数据会删除本机记录，其他使用同一浏览器的人可能看到这些记录。</p>
        <p className={styles.lede}>打开页面和查词时，浏览器会向网站请求页面、脚本和词典资源。若主动使用自带密钥的 AI 私教，浏览器会把请求发给你选择的模型服务。请勿在共享设备上保存密钥。</p>
        {supportContact && <p className={styles.lede}>联系管理员　{supportContact}</p>}
        <div className={styles.heroActions}>
          <Link className="button button-primary" href="/app">回到学习工作台<ArrowRight size={16} aria-hidden /></Link>
          <Link className="button button-soft" href="/wordbooks/credits.txt" prefetch={false}>词书来源与许可</Link>
        </div>
      </section>
    </main>
  </div>;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={`brand ${styles.brandLink}`} href="/" prefetch={false}>
          <span className="brand-mark"><Sparkles size={19} strokeWidth={2.4} /></span>
          <span className="brand-copy">
            <strong>词舟</strong>
            <small>LEXI STUDY</small>
          </span>
        </Link>
        <nav className={styles.nav} aria-label="公开页面导航">
          <Link className={styles.navLink} href="/" prefetch={false}>首页介绍</Link>
          <Link className={styles.navLink} href="/app" prefetch={false}>学习工作台</Link>
          <Link className={styles.navLink} href="/account" prefetch={false}>账号与同步</Link>
        </nav>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <span className="section-kicker">公开说明 · 隐私与数据边界</span>
          <h1>数据存在哪里，我们就如实说明到哪里。</h1>
          <p className={styles.lede}>
            本页说明词舟在服务端与本地浏览器中保存哪些数据、如何使用会话 Cookie 与离线缓存、怎样导出和核对个人备份，以及密码修改与 AI 翻译的边界。所有说明均基于系统实际实现，不做无法核验的安全承诺。
          </p>
          <div className={styles.heroActions}>
            <Link className={`button button-primary ${styles.actionButton}`} href="/app" prefetch={false}>
              前往学习工作台 <ArrowRight size={16} />
            </Link>
            <Link className={`button button-quiet ${styles.actionButton}`} href="/account" prefetch={false}>
              前往账号与同步 <ArrowRight size={16} />
            </Link>
            <Link className={`button button-quiet ${styles.actionButton}`} href="/" prefetch={false}>
              <ArrowLeft size={16} />返回首页介绍
            </Link>
          </div>
        </section>

        <div className={styles.sections}>
          <section className={styles.card} id="account-data" aria-labelledby="section-account-data">
            <div className={styles.cardHeader}>
              <span className={styles.iconBox}><Database size={19} /></span>
              <div className={styles.cardMeta}>
                <span className={styles.number}>01</span>
                <h2 id="section-account-data">账号与学习数据</h2>
              </div>
            </div>
            <ul className={styles.list}>
              <li>
                <strong>服务端保存内容</strong>：注册及同步时仅保存用户名、显示昵称、加盐 <code className={styles.code}>{pages ? "SHA-256 + bcrypt" : "scrypt"}</code> 密码哈希（每次使用独立随机盐），以及你的答题进度、错题记录与复习排期、每日目标与学习计划、生词本收藏与自评、已记录的拼写结果计数和自定义词书（含已归档词书）。
              </li>
              <li>
                <strong>不保存的内容</strong>：服务端不保存明文密码，也不保存拼写练习时的键盘输入原文或未提交草稿（仅保存拼写结果次数与最近记录时间）。未登录状态下以游客身份试学的记录仅留在当前浏览器本地，不会自动上传。
              </li>
              <li>
                <strong>使用提醒</strong>：{pages ? "词舟使用 Cloudflare Pages 提供页面和接口，账号与学习记录保存在词舟独立的 Supabase PostgreSQL 数据库（新加坡）。安全限流使用网络地址的摘要。" : "服务端数据保存在部署实例的本地 SQLite 数据库中。"}请为词舟设置独立密码，避免在未确认 HTTPS 加密或公开试用环境下复用其他重要网站密码。
              </li>
            </ul>
          </section>

          <section className={styles.card} id="cookies-cache" aria-labelledby="section-cookies-cache">
            <div className={styles.cardHeader}>
              <span className={styles.iconBox}><Cookie size={19} /></span>
              <div className={styles.cardMeta}>
                <span className={styles.number}>02</span>
                <h2 id="section-cookies-cache">会话 Cookie 与本地浏览器缓存</h2>
              </div>
            </div>
            <ul className={styles.list}>
              <li>
                <strong>HttpOnly 会话 Cookie</strong>：登录后服务端签发 <code className={styles.code}>HttpOnly</code>、<code className={styles.code}>SameSite=Lax</code> 会话 Cookie（默认名为 <code className={styles.code}>{pages ? "__Host-lexi_session" : "lexi_session"}</code>，HTTPS 源下附带 <code className={styles.code}>Secure</code>），仅用于识别当前登录会话，网页脚本无法读取；服务端仅保存令牌的 SHA-256 哈希，最长保留 30 天，退出登录后即删除对应会话。
              </li>
              <li>
                <strong>本地待同步与离线缓存</strong>：为支持断网答题与恢复后补传，浏览器 <code className={styles.code}>localStorage</code> 会存放以 <code className={styles.code}>lexi-pending-v1:</code> 为前缀的待同步暂存记录（服务端确认接收后逐条移除）、当前账号进度缓存及离线归属标记，以及你在“账号与同步 → 离线学习”主动准备的离线词书副本（每次最多缓存 100 词，未准备则不会写入，可随时逐本移除）。
              </li>
              <li>
                <strong>公开静态外壳缓存</strong>：生产环境注册的 Service Worker（<code className={styles.code}>/sw.js</code>）仅缓存离线页壳和图标资源，不缓存 HTML 页面、<code className={styles.code}>/api/*</code> 响应或个人进度。
              </li>
              <li>
                <strong>共享设备注意</strong>：在公共电脑或他人设备上使用后，请确认待同步记录已清零并在账号页点击“退出登录”；退出会失效服务端会话并解除离线访问授权，若需彻底清理本机残留缓存与离线副本，请一并清理浏览器站点数据。
              </li>
            </ul>
          </section>

          <section className={styles.card} id="export-check" aria-labelledby="section-export-check">
            <div className={styles.cardHeader}>
              <span className={styles.iconBox}><Download size={19} /></span>
              <div className={styles.cardMeta}>
                <span className={styles.number}>03</span>
                <h2 id="section-export-check">个人数据导出与备份核对</h2>
              </div>
            </div>
            <ul className={styles.list}>
              <li>
                <strong>导出完整 JSON 备份</strong>：已登录用户可在 <code className={styles.code}>/account</code> 账号页导出完整学习数据 JSON（导出前会检查登录状态并要求本机待同步记录清零），包含学习进度、计划、生词本、已记录拼写结果及自定义词书，不包含密码哈希或会话令牌。
              </li>
              <li>
                <strong>本机只读校验与对照</strong>：可在 <code className={styles.code}>/account/check-export</code> 页面核对导出的 JSON 文件结构，或对照同一账号两次导出的记录数量。文件仅在当前浏览器内存中读取与校验，<strong>不会主动上传至服务器，也不会写回或覆盖现有账号进度</strong>。
              </li>
            </ul>
          </section>

          <section className={styles.card} id="password-reset" aria-labelledby="section-password-reset">
            <div className={styles.cardHeader}>
              <span className={styles.iconBox}><KeyRound size={19} /></span>
              <div className={styles.cardMeta}>
                <span className={styles.number}>04</span>
                <h2 id="section-password-reset">修改密码与无法自助找回说明</h2>
              </div>
            </div>
            <ul className={styles.list}>
              <li>
                <strong>在线修改密码</strong>：已登录用户可在账号页（<code className={styles.code}>/account</code>）在线修改密码。修改成功后，服务端会更新加盐密码哈希并<strong>立即使其他设备上的已登录会话失效</strong>。
              </li>
              <li>
                <strong>暂不提供自助找回密码</strong>：当前版本不采集手机号或验证邮箱，不提供短信、邮件验证码或第三方找回流程。若忘记密码且没有已登录设备可用，需要联系管理员在服务端协助核实并重置。
              </li>
            </ul>
            <div className={styles.callout}>
              <strong>{supportContact ? "管理员联系方式" : "管理员联系说明"}</strong>
              {supportContact ? (
                <>
                  <p>{supportContact}</p>
                  <p className={styles.calloutHint}>仅用于协助核实密码重置或站点问题反馈；联系时请勿发送密码原文或会话 Cookie。</p>
                </>
              ) : (
                <p>
                  当前站点尚未配置公开联系邮箱或方式（部署方可通过环境变量 <code className={styles.code}>LEXI_SUPPORT_CONTACT</code> 设置公开联系说明）。如需协助重置密码，请通过部署或分享本服务的渠道联系管理员。
                </p>
              )}
            </div>
          </section>

          <section className={styles.card} id="ai-boundary" aria-labelledby="section-ai-boundary">
            <div className={styles.cardHeader}>
              <span className={styles.iconBox}><ShieldCheck size={19} /></span>
              <div className={styles.cardMeta}>
                <span className={styles.number}>05</span>
                <h2 id="section-ai-boundary">开源词库许可、内容生成与请求边界</h2>
              </div>
            </div>
            <ul className={styles.list}>
              <li>
                <strong>词库与语料来源</strong>　总词库和阶段词书基于 MIT 许可的开源项目 <strong>ECDICT</strong> 编排。词舟为部分词条另写了学习释义、搭配和双语例句。公开语料例句及部分中文译文来自 <strong>Tatoeba</strong>（CC0 1.0 与 CC BY 2.0 FR，详见<a className={`${styles.code} ${styles.inlineLink}`} href="/wordbooks/credits.txt" target="_blank" rel="noreferrer">语料与许可说明</a>）。词表、例句和干扰选项尚未全部经过人工校审。若发现释义或语料偏差，欢迎通过下方联系方式反馈。
              </li>
              <li>
                词汇检索、句内点词、词汇量自测、语境复习与拼写练习<strong>完全在当前浏览器与开源静态词库片区内完成，不向第三方词典接口或外部 AI 模型发送查询</strong>。单词发音默认采用设备本地语音合成（<code className={styles.code}>本机离线</code>），不产生外部网络请求；仅在你主动切换至 <code className={styles.code}>在线人声</code> 选项时，浏览器才会按需请求公开在线词典语音接口（<code className={styles.code}>dict.youdao.com</code>），失败时自动回退至本机语音；点击例句后的 Tatoeba 外部来源链接时，浏览器才会访问外部网站。
              </li>
              <li>
                <strong>AI 接口关闭说明</strong>：当前免费公测版已关闭在线 AI 翻译点评接口（服务端返回不可用状态），不会向外发送任何句子或作答文本。
              </li>
              <li>
                <strong>可选自带密钥 AI 私教（BYOK，<code className={styles.code}>/ai-coach</code>）</strong>：仅当你在 AI 私教页主动保存自己的 API Key 时，配置（<code className={styles.code}>lexi-byok-ai-v1</code>）才会留在当前浏览器本地或当前会话，请求仅在浏览器与你自选的模型接口之间直连，不经过词舟服务器代理或留存。
              </li>
            </ul>
          </section>
        </div>

        <section className={styles.returnCard} aria-label="快捷入口">
          <span className="section-kicker">继续学习或管理账号</span>
          <h2>清楚边界，安心回到学习里。</h2>
          <p>你可以返回首页介绍了解词舟的学习方式，进入学习工作台继续练习，或前往账号页管理同步与导出。</p>
          <div className={styles.returnActions}>
            <Link className={`button button-primary ${styles.actionButton}`} href="/app" prefetch={false}>
              前往学习工作台 <ArrowRight size={16} />
            </Link>
            <Link className={`button button-soft ${styles.actionButton}`} href="/account" prefetch={false}>
              前往账号与同步 <ArrowRight size={16} />
            </Link>
            <Link className={`button button-quiet ${styles.actionButton}`} href="/" prefetch={false}>
              <ArrowLeft size={16} />返回首页介绍
            </Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>词舟 · 公开隐私与数据说明</span>
        <span>基于实际代码行为编写 · 不作夸大安全承诺</span>
      </footer>
    </div>
  );
}
