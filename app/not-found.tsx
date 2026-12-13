import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

export default function NotFound() {
  return <main className="not-found-page"><section className="finish-card"><div className="finish-icon"><BookOpen size={26} /></div><span className="section-kicker">404 · 页面未找到</span><h1>这一页暂时找不到了。</h1><p>链接可能有误，或这个单词还没有收录。回到学习空间，继续今天的积累。</p><Link href="/app" className="button button-primary"><ArrowLeft size={15} />回到学习首页</Link></section></main>;
}
