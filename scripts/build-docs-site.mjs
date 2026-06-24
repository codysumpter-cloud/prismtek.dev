import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(new URL("../index.html", import.meta.url)));
const docsDir = path.join(rootDir, "docs");
const outputDir = path.join(rootDir, "docs-static");

const docEntries = [
  { file: "RUNTIME_BOUNDARY.md", title: "Runtime Boundary" },
  { file: "CLOUDFARE_PAGES_DEPLOY.md", title: "Cloudflare Pages Deploy" },
  { file: "GITHUB_PAGES_DEPLOY.md", title: "GitHub Pages Deploy" }
];

fs.rmSync(outputDir, { recursive: true, force: true });
fs.mkdirSync(outputDir, { recursive: true });

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function renderPage(title, body) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 0; padding: 2rem; line-height: 1.5; background: #0d1117; color: #e6edf3; }
      main { max-width: 960px; margin: 0 auto; }
      a { color: #58a6ff; }
      pre { white-space: pre-wrap; background: #161b22; padding: 1rem; border-radius: 0.75rem; overflow: auto; }
      ul { padding-left: 1.25rem; }
      code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    </style>
  </head>
  <body>
    <main>${body}</main>
  </body>
</html>`;
}

const listHtml = docEntries
  .map((entry) => `<li><a href="./${entry.file.replace(/\\.md$/, ".html")}">${entry.title}</a></li>`)
  .join("");

fs.writeFileSync(
  path.join(outputDir, "index.html"),
  renderPage(
    "Prismtek Runtime Docs",
    `<h1>Prismtek runtime docs</h1><p>Static companion docs for GitHub Pages.</p><ul>${listHtml}</ul>`
  )
);

for (const entry of docEntries) {
  const source = path.join(docsDir, entry.file);
  if (!fs.existsSync(source)) {
    continue;
  }
  const raw = fs.readFileSync(source, "utf8");
  const html = renderPage(entry.title, `<h1>${entry.title}</h1><pre>${escapeHtml(raw)}</pre>`);
  fs.writeFileSync(path.join(outputDir, entry.file.replace(/\\.md$/, ".html")), html);
}

fs.writeFileSync(path.join(outputDir, ".nojekyll"), "");
console.log("docs-static built");
