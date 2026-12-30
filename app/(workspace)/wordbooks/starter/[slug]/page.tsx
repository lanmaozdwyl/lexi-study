import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { migrateLegacyBookId, officialBookMeta } from "@/lib/official-catalog";

export const metadata = { title: "词书已升级 · 词舟" };

const SLUGS = ["daily-life", "study-campus", "workplace", "travel", "nature", "people", "science", "cet4", "cet6", "kaoyan", "ielts"] as const;

export function generateStaticParams() {
  return SLUGS.map((slug) => ({ slug }));
}

export default async function LegacyStarterRedirect({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const targetId = slug === "kaoyan" ? "official-ky" : ["cet4", "cet6", "ielts"].includes(slug) ? migrateLegacyBookId(slug) : "";
  const target = targetId ? officialBookMeta(targetId) : undefined;
  return (
    <section className="empty-state">
      <h1>精选词书已升级为分阶段千词大词书</h1>
      <p>原来的 50 词体验小册已经下线，我们按中学筑基、大学四六级、考研与雅思托福重组了数千词官方词库。</p>
      <div className="finish-actions">
        {target && (
          <Link href={`/wordbooks/${target.id}`} className="button button-primary">
            前往《{target.name}》（{target.wordCount.toLocaleString("zh-CN")} 词）<ArrowRight size={15} />
          </Link>
        )}
        <Link href="/wordbooks" className={target ? "button button-soft" : "button button-primary"}>
          浏览全部阶段词书 <ArrowRight size={15} />
        </Link>
      </div>
    </section>
  );
}
