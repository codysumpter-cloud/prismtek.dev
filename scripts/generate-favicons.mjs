import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { Resvg } from "@resvg/resvg-js";
import pngToIco from "png-to-ico";

const rootDir = process.cwd();
const publicDir = path.join(rootDir, "public");
const svgPath = path.join(publicDir, "favicon.svg");

const svg = await readFile(svgPath, "utf8");

const renderPng = async (size, outputName) => {
  const resvg = new Resvg(svg, {
    fitTo: {
      mode: "width",
      value: size,
    },
  });
  const pngData = resvg.render().asPng();
  await writeFile(path.join(publicDir, outputName), pngData);
  return path.join(publicDir, outputName);
};

const icon16 = await renderPng(16, "favicon-16x16.png");
const icon32 = await renderPng(32, "favicon-32x32.png");
await renderPng(180, "apple-touch-icon.png");
await renderPng(512, "android-chrome-512x512.png");
await renderPng(192, "android-chrome-192x192.png");

const faviconIco = await pngToIco([icon16, icon32]);
await writeFile(path.join(publicDir, "favicon.ico"), faviconIco);

const manifest = {
  name: "Prismtek",
  short_name: "Prismtek",
  description:
    "Prismtek is the home base for pixel-art games, creator tools, community systems, and BMO-powered mission control.",
  start_url: "/",
  display: "standalone",
  background_color: "#0f1023",
  theme_color: "#0f1023",
  icons: [
    {
      src: "/android-chrome-192x192.png",
      sizes: "192x192",
      type: "image/png",
    },
    {
      src: "/android-chrome-512x512.png",
      sizes: "512x512",
      type: "image/png",
    },
  ],
};

await writeFile(
  path.join(publicDir, "site.webmanifest"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);

console.log("Generated Prismtek favicon set.");
