import Link from "next/link";
import { ArrowRight, ArrowUpRight, CircleCheck, Sparkles } from "lucide-react";
import { BentoShowcase } from "./landing/bento-showcase";
import { HeroSandbox } from "./landing/hero-sandbox";
import { ThemeToggle } from "./theme-toggle";

export function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Link className="brand" href="/">
          <span className="brand-mark"><Sparkles size={19} strokeWidth={2.4} /></span>
          <span className="brand-copy"><strong>词舟</strong><small>LEXI STUDY</small></span>
        </Link>
        <nav>
          <a href="#method">学习方式</a>
          <Link href="/wordbooks">分阶段词书</Link>
          <Link href="/vocab-test">词汇量测试</Link>
          <Link href="/read">沉浸阅读</Link>
          <Link href="/app">学习工作台</Link>
        </nav>
        <div className="landing-header-actions">
          <ThemeToggle />
          <Link href="/app" className="button button-dark landing-login">进入学习<ArrowUpRight size={15} /></Link>
        </div>
      </header>
      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <span className="hero-label lexi-enter"><span />为长期记忆而设计</span>
            <h1 className="lexi-enter lexi-delay-1">让单词，<br /><em>在语境里留下来。</em></h1>
            <p className="lexi-enter lexi-delay-2">内置 4.3 万+ 英汉总词库与八大阶段千词词书，支持中英双语智能检索、句内点词即查、2 分钟词汇量定级，以及基于遗忘曲线的自适应复习。</p>
            <div className="hero-actions lexi-enter lexi-delay-3">
              <Link href="/study" className="button button-primary button-large">直接开始学习<ArrowRight size={17} /></Link>
              <Link href="/vocab-test" className="hero-secondary">2 分钟测词汇量 <ArrowRight size={15} /></Link>
            </div>
            <div className="hero-proof lexi-enter lexi-delay-3">
              <span><CircleCheck size={15} />八大阶段千词词库</span>
              <span><CircleCheck size={15} />句内点词即查</span>
              <span><CircleCheck size={15} />自适应间隔复习</span>
            </div>
          </div>
          <HeroSandbox />
          <div className="hero-decoration decor-a" aria-hidden="true">Aa</div><div className="hero-decoration decor-b" aria-hidden="true">思</div>
        </section>

        <section className="landing-proof-strip"><span>先查懂、再记住</span><i /><span>八大阶段千词大库</span><i /><span>在合适的时候再遇见</span></section>

        <section className="landing-method" id="method">
          <div className="landing-section-intro">
            <span className="section-kicker">核心能力</span>
            <h2>像词典一样顺手，比刷词表更科学。</h2>
            <p>把查词、定级、语境记忆与自适应复习连成一个流畅闭环。</p>
          </div>
          <BentoShowcase />
          <nav className="landing-steps" aria-label="快捷入口">
            <Link href="/vocab-test" prefetch={false}>2 分钟测词汇量 <ArrowUpRight size={16} /></Link>
            <Link href="/wordbooks" prefetch={false}>浏览八大阶段词书 <ArrowUpRight size={16} /></Link>
            <Link href="/stats#review" prefetch={false}>查看掌握度与到期明细 <ArrowUpRight size={16} /></Link>
          </nav>
          <nav className="landing-tools" aria-label="更多练习与记录">
            <Link href="/read">分级短文沉浸阅读 <ArrowUpRight size={15} /></Link>
            <Link href="/collection">生词本筛词练习 <ArrowUpRight size={15} /></Link>
            <Link href="/mistakes" prefetch={false}>错题巩固复习 <ArrowUpRight size={15} /></Link>
            <Link href="/account#offline">账号同步与离线管理 <ArrowUpRight size={15} /></Link>
          </nav>
        </section>

        <section className="landing-cta" id="features">
          <div className="cta-orb" />
          <div>
            <span className="section-kicker">免登录即可开始</span>
            <h2>打开浏览器，随时积累你的核心词汇。</h2>
            <p>中考 1,601 词到 GRE 7,504 词任选，4.3 万词总词库随查随练。</p>
          </div>
          <Link href="/wordbooks" className="button button-light button-large">挑选阶段词书<ArrowRight size={17} /></Link>
        </section>
      </main>
      <footer className="landing-footer">
        <Link className="brand" href="/">
          <span className="brand-mark"><Sparkles size={17} /></span>
          <span className="brand-copy"><strong>词舟</strong><small>LEXI STUDY</small></span>
        </Link>
        <span>词舟英语词汇学习 · 基于开源 ECDICT (MIT) 与 Tatoeba (CC0) · <Link href="/privacy" prefetch={false}>隐私与许可说明</Link></span>
        <span>© 2026 词舟</span>
      </footer>
    </div>
  );
}
