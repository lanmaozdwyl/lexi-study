import type { exampleFor } from "@/lib/second-example";
import styles from "./starter.module.css";

export function ExampleTranslation({ example }: { example: NonNullable<ReturnType<typeof exampleFor>> }) {
  if (!example.translation) return null;
  return <details className={styles.translation}>
    <summary>查看译文与出处</summary>
    <p>{example.translation}</p>
    {example.tatoebaId
      ? <a href={"https://tatoeba.org/en/sentences/show/" + example.tatoebaId} target="_blank" rel="noreferrer">
          Tatoeba #{example.tatoebaId} · CC0 ↗
        </a>
      : <small>词舟原创例句</small>}
  </details>;
}
