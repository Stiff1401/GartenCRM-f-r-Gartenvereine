import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { Marked } from "marked";

// Ordner mit den Anleitungen (liegt im Projektroot, wird im Docker-Image mitkopiert).
const DOKU_DIR = path.join(process.cwd(), "doku");
const SLUG_PATTERN = /^[a-z0-9-]+$/;
const BASE = "/app/doku";

export function isValidDokuSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

export async function listDokuSlugs(): Promise<string[]> {
  const files = await readdir(DOKU_DIR);
  return files
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.slice(0, -3))
    .filter(isValidDokuSlug)
    .sort();
}

export async function readDokuIndex(): Promise<string | null> {
  try {
    return await readFile(path.join(DOKU_DIR, "README.md"), "utf8");
  } catch {
    return null;
  }
}

export async function readDokuMarkdown(slug: string): Promise<string | null> {
  if (!isValidDokuSlug(slug)) return null;
  try {
    return await readFile(path.join(DOKU_DIR, `${slug}.md`), "utf8");
  } catch {
    return null;
  }
}

// Relative Links auf andere .md-Dateien werden auf die Anleitungsseiten umgeschrieben.
const marked = new Marked({
  gfm: true,
  renderer: {
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const target = href ?? "";
      const match = /^(?:\.\/)?([a-z0-9-]+)\.md$/.exec(target);
      const resolved = match ? `${BASE}/${match[1]}` : target;
      const titleAttr = title ? ` title="${title}"` : "";
      const external = /^https?:\/\//.test(resolved);
      const rel = external ? ' target="_blank" rel="noopener noreferrer"' : "";
      return `<a href="${resolved}"${titleAttr}${rel}>${text}</a>`;
    },
  },
});

export function renderDokuMarkdown(markdown: string): string {
  return marked.parse(markdown, { async: false }) as string;
}

export function dokuTitle(markdown: string, fallback: string): string {
  const heading = markdown.split("\n").find((line) => line.startsWith("# "));
  return heading ? heading.slice(2).trim() : fallback;
}
