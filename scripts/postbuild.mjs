import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(new URL("../index.html", import.meta.url)));
const distDir = path.join(rootDir, "dist");

const copies = [
  ["memory-wall-react", "memory-wall-react"],
  ["wp-content/uploads/2026/03", "wp-content/uploads/2026/03"],
  ["wp-content/uploads/pixel-games/templates", "wp-content/uploads/pixel-games/templates"]
];

const spaRoutes = [
  "arcade-games",
  "pixel-studio",
  "mission-control-web",
  "community-center",
  "memory-wall",
  "prism-creatures",
  "my-account",
  "school-safe",
  "student-safety",
  "projects",
  "downloads",
  "links",
  "contact-me",
  "build-log",
  "prism-agent",
  "pixel-arcade"
];

function ensureDir(target) {
  fs.mkdirSync(target, { recursive: true });
}

for (const [from, to] of copies) {
  const sourcePath = path.join(rootDir, from);
  const targetPath = path.join(distDir, to);
  if (!fs.existsSync(sourcePath)) {
    continue;
  }

  ensureDir(path.dirname(targetPath));
  fs.cpSync(sourcePath, targetPath, { recursive: true, force: true });
}

const indexPath = path.join(distDir, "index.html");
const notFoundPath = path.join(distDir, "404.html");
if (fs.existsSync(indexPath)) {
  fs.copyFileSync(indexPath, notFoundPath);

  for (const route of spaRoutes) {
    const routeIndexPath = path.join(distDir, route, "index.html");
    ensureDir(path.dirname(routeIndexPath));
    fs.copyFileSync(indexPath, routeIndexPath);
  }
}
