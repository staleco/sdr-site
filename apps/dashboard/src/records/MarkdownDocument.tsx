import { Button } from "@staleco/sdr-components";
import { type ReactNode, useMemo, useState } from "react";
import styles from "./RecordDetail.module.css";

type KeyedText = { id: string; text: string };
type KeyedRow = { id: string; cells: KeyedText[] };

type Block =
  | { id: string; type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { id: string; type: "code"; lang: string; content: string }
  | { id: string; type: "table"; headers: KeyedText[]; rows: KeyedRow[] }
  | { id: string; type: "list"; ordered: boolean; items: KeyedText[] }
  | { id: string; type: "quote"; text: string }
  | { id: string; type: "paragraph"; text: string };

function stripFrontmatter(markdown: string): string {
  const normalized = markdown.replace(/\r\n?/g, "\n");
  if (!normalized.startsWith("---\n")) return normalized;
  const end = normalized.indexOf("\n---\n", 4);
  return end === -1 ? normalized : normalized.slice(end + 5).trimStart();
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableDivider(line: string): boolean {
  return /^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(line.trim());
}

function parseBlocks(source: string): Block[] {
  const lines = stripFrontmatter(source).split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const startLine = i;
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    const fence = /^```([^\s`]*)/.exec(trimmed);
    if (fence) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({
        id: `code-${startLine}`,
        type: "code",
        lang: fence[1] ?? "",
        content: codeLines.join("\n"),
      });
      continue;
    }

    const heading = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (heading?.[1] && heading[2]) {
      blocks.push({
        id: `h-${startLine}`,
        type: "heading",
        level: heading[1].length as 1 | 2 | 3 | 4,
        text: heading[2].trim(),
      });
      i += 1;
      continue;
    }

    if (trimmed.includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1] ?? "")) {
      const headers = parseTableRow(trimmed).map((text, col) => ({
        id: `th-${startLine}-${col}`,
        text,
      }));
      const rows: KeyedRow[] = [];
      i += 2;
      while (i < lines.length && (lines[i] ?? "").trim().includes("|")) {
        const rowLine = i;
        rows.push({
          id: `tr-${rowLine}`,
          cells: parseTableRow(lines[i] ?? "").map((text, col) => ({
            id: `td-${rowLine}-${col}`,
            text,
          })),
        });
        i += 1;
      }
      blocks.push({ id: `table-${startLine}`, type: "table", headers, rows });
      continue;
    }

    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const pattern = ordered ? /^\d+\.\s+/ : /^[-*]\s+/;
      const items: KeyedText[] = [];
      while (i < lines.length && pattern.test((lines[i] ?? "").trim())) {
        items.push({ id: `li-${i}`, text: (lines[i] ?? "").trim().replace(pattern, "") });
        i += 1;
      }
      blocks.push({ id: `list-${startLine}`, type: "list", ordered, items });
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quoteLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ id: `quote-${startLine}`, type: "quote", text: quoteLines.join(" ") });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const next = (lines[i] ?? "").trim();
      if (
        !next ||
        next.startsWith("```") ||
        /^#{1,4}\s+/.test(next) ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        next.startsWith(">")
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ id: `p-${startLine}`, type: "paragraph", text: paraLines.join(" ") });
  }

  return blocks;
}

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((token, index) => {
    const key = `${index}-${token.slice(0, 8)}`;
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return <code key={key}>{token.slice(1, -1)}</code>;
    }
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return <strong key={key}>{token.slice(2, -2)}</strong>;
    }
    return token;
  });
}

export function MarkdownDocument({ markdown }: { readonly markdown: string }) {
  const [rawMode, setRawMode] = useState(false);
  const blocks = useMemo(() => parseBlocks(markdown), [markdown]);

  return (
    <section className={styles.docSection} aria-label="SDR Markdown document">
      <div className={styles.docToolbar}>
        <span className={styles.sectionKicker}>
          {rawMode ? "RAW MARKDOWN SOURCE" : "FORMATTED DOCUMENT"}
        </span>
        <Button variant="outline" type="button" onClick={() => setRawMode(!rawMode)}>
          {rawMode ? "View formatted" : "View raw .md"}
        </Button>
      </div>

      {rawMode ? (
        <pre className={styles.rawMarkdown}>
          <code>{markdown}</code>
        </pre>
      ) : (
        <article className={styles.markdown}>
          {blocks.map((block) => {
            if (block.type === "heading") {
              if (block.level === 1) return <h2 key={block.id}>{renderInline(block.text)}</h2>;
              if (block.level === 2) return <h3 key={block.id}>{renderInline(block.text)}</h3>;
              return <h4 key={block.id}>{renderInline(block.text)}</h4>;
            }
            if (block.type === "code") {
              return (
                <pre key={block.id} className={styles.codeBlock}>
                  <code>{block.content}</code>
                </pre>
              );
            }
            if (block.type === "table") {
              return (
                <div key={block.id} className={styles.tableWrap}>
                  <table className={styles.mdTable}>
                    <thead>
                      <tr>
                        {block.headers.map((header) => (
                          <th key={header.id}>{renderInline(header.text)}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.rows.map((row) => (
                        <tr key={row.id}>
                          {row.cells.map((cell) => (
                            <td key={cell.id}>{renderInline(cell.text)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            }
            if (block.type === "list") {
              const ListTag = block.ordered ? "ol" : "ul";
              return (
                <ListTag key={block.id}>
                  {block.items.map((item) => (
                    <li key={item.id}>{renderInline(item.text)}</li>
                  ))}
                </ListTag>
              );
            }
            if (block.type === "quote") {
              return <blockquote key={block.id}>{renderInline(block.text)}</blockquote>;
            }
            return <p key={block.id}>{renderInline(block.text)}</p>;
          })}
        </article>
      )}
    </section>
  );
}
