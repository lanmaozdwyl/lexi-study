import { useId, useState } from "react";
import { BookOpen, ChevronDown, Columns2 } from "lucide-react";
import type { CatalogOwner } from "@/lib/study-catalog";
import { findImportOverlap, type FilePreview } from "@/lib/import-overlap";
import styles from "./comparison.module.css";

type Props = {
  preview: FilePreview;
  catalog: CatalogOwner;
  onCheckOwner: () => boolean;
};

export function ImportComparison({ preview, catalog, onCheckOwner }: Props) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  // Derive from the current catalog, including renames or archives from another tab.
  const matches = expanded ? findImportOverlap(preview, catalog) : null;

  return <div className={styles.panel}>
    <button type="button" className={styles.toggle} aria-expanded={expanded}
      aria-controls={id} onClick={() => { if (onCheckOwner()) setExpanded(open => !open); }}>
      <Columns2 size={18} aria-hidden="true" />
      {expanded ? "收起同形词对照" : "查看已有同形词"}
      <ChevronDown size={18} aria-hidden="true" />
    </button>
    <div id={id} hidden={!expanded}>
      {matches && <div className={styles.content}>
        <p role="status" className={styles.count}>
          {matches.rowCount
            ? <>文件 <b>{matches.rowCount}</b> 行 · 已有 <b>{matches.entryCount}</b> 个同形词条</>
            : "在用词书中未找到同形词"}
        </p>
        <p>只在本机比对在用词书。忽略大小写和首尾空白，连续空白算一个空格。连字符和撇号按原样比较。</p>
        {matches.rowCount > 0 && <>
          <p>同形词可能有不同含义，仍可导入。跨书共用的词条只算一次。不同词条各自计分，整本内容相同则沿用原书和进度。</p>
          <div className={styles.list} role="region" aria-label="同形词与来源词书" tabIndex={0}>
            {matches.groups.map(({ rows, entries }) => <article key={rows[0].line}>
              {rows.map(row => <div className={styles.incoming} key={row.line}>
                <small>文件第 {row.line} 行</small>
                <div><strong lang="en">{row.word}</strong> {row.meaning}</div>
              </div>)}
              {entries.map(entry => <div className={styles.existing} key={entry.id}>
                <div><small>已有</small> <strong lang="en">{entry.word}</strong> {entry.meaning}</div>
                <div className={styles.source}>
                  <BookOpen size={14} aria-hidden="true" />
                  <span>{entry.books.join(" · ")}</span>
                </div>
              </div>)}
            </article>)}
          </div>
        </>}
      </div>}
    </div>
  </div>;
}
