import Link from "next/link";
import { BoatMark } from "./boat-mark";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { BentoShowcase } from "./landing/bento-showcase";
import { HeroSandbox } from "./landing/hero-sandbox";
import { StudyCompanion } from "./study-companion";
import { ThemeToggle } from "./theme-toggle";

export function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <Link className="brand" href="/">
          <BoatMark />
          <span className="brand-copy"><strong>词舟</strong><small>LEXI STUDY</small></span>
        </Link>
        <nav>
          <a href="#method">学习方式</a>
          <Link href="/wordbooks">分阶段词书</Link>
          <Link href="/tools">工具箱</Link>
        </nav>
        <div className="landing-header-actions">
          <ThemeToggle />
          <Link href="/app" className="button button-dark landing-login">进入学习<ArrowUpRight size={15} /></Link>
        </div>
      </header>
      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <span className="hero-label lexi-enter"><StudyCompanion mood="idle" size="md" />和小舟一起学英语</span>
            <h1 className="lexi-enter lexi-delay-1">让单词，<br /><em>在语境里留下来。</em></h1>
            <p className="lexi-enter lexi-delay-2">从一句英文里学会一个词。遇到生词随手查，学过的词按记忆情况安排复习。</p>
            <div className="hero-actions lexi-enter lexi-delay-3">
              <Link href="/study" prefetch={false} className="button button-primary button-large">直接开始学习<ArrowRight size={17} /></Link>
              <Link href="/vocab-test" className="hero-secondary">2 分钟测词汇量 <ArrowRight size={15} /></Link>
            </div>
          </div>
          <HeroSandbox />
          <div className="hero-decoration decor-a" aria-hidden="true">Aa</div><div className="hero-decoration decor-b" aria-hidden="true">思</div>
        </section>

        <section className="landing-method" id="method">
          <div className="landing-section-intro">
            <h2>选好词书，从例句开始。</h2>
            <p>八个阶段按难度分级，你可以跳过简单词，用阅读和听写巩固新词。</p>
          </div>
          <BentoShowcase />
          <nav className="landing-steps" aria-label="快捷入口">
            <Link href="/read" prefetch={false}>分级阅读 <ArrowUpRight size={16} /></Link>
            <Link href="/listen" prefetch={false}>听力练习 <ArrowUpRight size={16} /></Link>
            <Link href="/tools" prefetch={false}>查看全部工具 <ArrowUpRight size={16} /></Link>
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
          <BoatMark />
          <span className="brand-copy"><strong>词舟</strong><small>LEXI STUDY</small></span>
        </Link>
        <span>词舟英语词汇学习 · ECDICT、Tatoeba 与词舟编写的例句 · <Link href="/privacy" prefetch={false}>隐私与许可说明</Link></span>
        <span>© 2026 词舟</span>
      </footer>
    </div>
  );
}
