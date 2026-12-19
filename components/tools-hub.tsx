"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  AudioLines,
  Bookmark,
  Bot,
  CalendarDays,
  Columns2,
  Compass,
  FileText,
  Headphones,
  Languages,
  Upload,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useAccountSync } from "@/lib/account-sync";
import { useStudyDeckSettings } from "@/lib/use-study-deck";
import { reviewExclusions } from "@/lib/study-planner";
import { useStoredProgress } from "@/lib/study-progress";
import styles from "./tools-hub.module.css";

type ToolEntry = {
  href: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  tone: "mint" | "sand" | "lavender" | "blue";
  badge?: number;
  aiOnly?: boolean;
};

type ToolSection = {
  id: string;
  title: string;
  items: ToolEntry[];
};

export function ToolsHub() {
  const sync = useAccountSync();
  const progress = useStoredProgress();
  const settings = useStudyDeckSettings();
  const excluded = reviewExclusions(progress, { settings });
  const mistakes = Object.entries(progress.words).filter(([id, w]) => w.mistaken && !excluded.has(id)).length;
  const savedCount = Object.values(progress.wordCollection ?? {}).filter((c) => c.favorite?.value).length;

  const sections: ToolSection[] = [
    {
      id: "context",
      title: "阅读与练习",
      items: [
        {
          href: "/read",
          label: "沉浸阅读",
          desc: "读分级短文，点词查义或练习填空",
          icon: FileText,
          tone: "mint",
        },
        {
          href: "/listen",
          label: "磨耳朵电台",
          desc: "单词连播、盲听和逐句听写",
          icon: AudioLines,
          tone: "blue",
        },
        {
          href: "/confusables",
          label: "易混词辨析",
          desc: "在句子中区分近义词和形近词",
          icon: Columns2,
          tone: "lavender",
        },
        {
          href: "/practice?scope=all",
          label: "多种题型专项",
          desc: "组合听音、填空与拼写题",
          icon: Headphones,
          tone: "sand",
        },
      ],
    },
    {
      id: "review",
      title: "复习与测评",
      items: [
        {
          href: "/vocab-test",
          label: "2 分钟测词汇量",
          desc: "找出薄弱词，选择适合的词书",
          icon: Compass,
          tone: "mint",
        },
        {
          href: "/collection",
          label: "生词本与默写导出",
          desc: "查看笔记，导出词单或打印默写纸",
          icon: Bookmark,
          tone: "sand",
          badge: savedCount > 0 ? savedCount : undefined,
        },
        {
          href: "/mistakes",
          label: "错题复习",
          desc: "重练错词，回看原句和笔记",
          icon: AlertCircle,
          tone: "lavender",
          badge: mistakes > 0 ? mistakes : undefined,
        },
        {
          href: "/reports",
          label: "每周学习报告",
          desc: "查看本周进度，与上周对比",
          icon: CalendarDays,
          tone: "blue",
        },
      ],
    },
    {
      id: "ai",
      title: "私教与管理",
      items: [
        {
          href: "/ai-coach",
          label: "AI 私教",
          desc: "使用个人 API Key 练习造句和翻译",
          icon: Bot,
          tone: "mint",
        },
        {
          href: "/ai-practice",
          label: "AI 翻译",
          desc: "翻译句子，获取修改建议",
          icon: Languages,
          tone: "lavender",
          aiOnly: true,
        },
        {
          href: "/wordbooks/import",
          label: "导入自建词书",
          desc: "上传词表或从文章中提取单词",
          icon: Upload,
          tone: "sand",
        },
        {
          href: "/account",
          label: "账号同步与离线管理",
          desc: "同步进度、导出备份或管理离线词书",
          icon: UserRound,
          tone: "blue",
        },
      ],
    },
  ];

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <h1>工具箱</h1>
      </header>

      <div className={styles.sections}>
        {sections.map((section, sIdx) => {
          const items = section.items.filter((item) => !(item.aiOnly && sync.aiHidden));
          return (
            <section
              key={section.id}
              className={styles.section}
              aria-labelledby={`tools-${section.id}`}
            >
              <div className={styles.sectionHead}>
                <h2 id={`tools-${section.id}`}>{section.title}</h2>
              </div>
              <div className={styles.grid}>
                {items.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-label={item.label}
                      prefetch={false}
                      className={styles.card}
                      style={{ animationDelay: `${(sIdx * 4 + idx) * 32}ms` }}
                    >
                      <span className={`${styles.iconBox} ${styles[`tone_${item.tone}`]}`} aria-hidden="true">
                        <Icon size={18} strokeWidth={2} />
                      </span>
                      <span className={styles.copy}>
                        <span className={styles.titleRow}>
                          <strong>{item.label}</strong>
                          {item.badge !== undefined && (
                            <span className={styles.badge}>{item.badge}</span>
                          )}
                        </span>
                        <small>{item.desc}</small>
                      </span>
                      <ArrowUpRight size={16} className={styles.arrow} aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
