import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, CircleCheck, RotateCcw, Sparkles } from "lucide-react";

export function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Link className="brand" href="/">
          <span className="brand-mark"><Sparkles size={19} strokeWidth={2.4} /></span>
          <span className="brand-copy"><strong>词舟</strong><small>LEXI STUDY</small></span>
        </Link>
        <nav><a href="#method">学习方式</a><Link href="/wordbooks">挑选词书</Link><Link href="/app">学习工作台</Link></nav>
        <Link href="/app" className="button button-dark landing-login">进入学习<ArrowUpRight size={15} /></Link>
      </header>
      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <span className="hero-label"><span />为长期记忆而设计</span>
            <h1>让单词，<br /><em>在语境里留下来。</em></h1>
            <p>先在真实句子里理解，再主动回忆、及时纠错。把每一次练习，变成下一次更牢靠的记忆。</p>
            <div className="hero-actions"><Link href="/app" className="button button-primary button-large">开始体验<ArrowRight size={17} /></Link><a href="#method" className="hero-secondary">看看如何学习 <ArrowRight size={15} /></a></div>
            <div className="hero-proof"><span><CircleCheck size={15} />语境猜词</span><span><CircleCheck size={15} />错题复习</span><span><CircleCheck size={15} />间隔提取</span></div>
          </div>
          <div className="hero-visual">
            <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
            <div className="hero-card-top"><span className="tiny-spark"><Sparkles size={14} /></span><span>今日语境小课</span><span className="hero-card-dots">···</span></div>
            <div className="hero-word">
              <span className="hero-word-label">结合句子，推断词义</span>
              <strong>resilient</strong>
              <span className="hero-phonetic">/rɪˈzɪliənt/ <i>adjective</i></span>
            </div>
            <div className="hero-sentence">After a difficult year, the community proved to be remarkably <mark>resilient</mark>.</div>
            <div className="hero-options"><div><span>A</span>容易改变的</div><div className="option-correct"><span>B</span>有韧性的，能恢复的<Check size={15} /></div></div>
            <div className="hero-card-footer"><span><span className="status-dot" />已理解语境线索</span><span>01 / 04</span></div>
            <div className="floating-note"><span className="floating-check"><Check size={14} /></span><span><strong>记忆正在形成</strong><small>复习时机已安排</small></span></div>
          </div>
          <div className="hero-decoration decor-a">Aa</div><div className="hero-decoration decor-b">思</div>
        </section>
        <section className="landing-proof-strip"><span>不是多刷几遍</span><i /><span>而是更会回忆</span><i /><span>在合适的时候再遇见</span></section>
        <section className="landing-method" id="method">
          <div className="landing-section-intro"><span className="section-kicker">学习流程</span><h2>从看懂，到真正会用。</h2><p>好的练习不只是重复答案，而是让大脑主动找到它。</p></div>
          <div className="method-grid">
            <article className="method-card"><span className="method-number">01</span><div className="method-icon method-icon-green"><Sparkles size={19} /></div><h3>先读语境</h3><p>把目标词放进自然句子里，先用上下文建立含义，而不是先背一行翻译。</p></article>
            <article className="method-card"><span className="method-number">02</span><div className="method-icon method-icon-blue"><ArrowRight size={19} /></div><h3>主动回忆</h3><p>用语境选择练习，把词从记忆里提取出来；每题都有解释，帮你找到句子中的线索。</p></article>
            <article className="method-card"><span className="method-number">03</span><div className="method-icon method-icon-orange"><RotateCcw size={19} /></div><h3>针对错题复习</h3><p>按词书和熟悉程度筛选错题，先做不计分练习。正式巩固答对后，单词就会移出错题本。</p></article>
          </div>
          <nav className="landing-steps" aria-label="选词与复习">
            <Link href="/wordbooks/import" prefetch={false}>导入前对照同形词 <ArrowUpRight size={16} /></Link>
            <Link href="/mistakes" prefetch={false}>筛选错题 <ArrowUpRight size={16} /></Link>
            <Link href="/stats#review" prefetch={false}>查看掌握度与到期明细 <ArrowUpRight size={16} /></Link>
          </nav>
          <nav className="landing-tools" aria-label="更多练习与记录">
            <Link href="/collection">筛选生词练习 <ArrowUpRight size={15} /></Link>
            <Link href="/reports">对照两周词条 <ArrowUpRight size={15} /></Link>
            <Link href="/wordbooks#offline">查看待同步明细 <ArrowUpRight size={15} /></Link>
          </nav>
        </section>
        <section className="landing-cta" id="features"><div className="cta-orb" /><div><span className="section-kicker">从一小组开始</span><h2>每天十分钟，慢慢积累自己的词汇。</h2><p>从日常出行、四六级到考研雅思，11 本精选词书任选。每本 50 词，无需注册就能试学。</p></div><Link href="/wordbooks" className="button button-light button-large">挑选词书<ArrowRight size={17} /></Link></section>
      </main>
      <footer className="landing-footer"><Link className="brand" href="/"><span className="brand-mark"><Sparkles size={17} /></span><span className="brand-copy"><strong>词舟</strong><small>LEXI STUDY</small></span></Link><span>一份持续打磨中的学习产品原型 · <Link href="/privacy" prefetch={false}>隐私与数据说明</Link></span><span>© 2026 词舟</span></footer>
    </div>
  );
}
