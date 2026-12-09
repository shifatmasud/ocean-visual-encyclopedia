// Pre-renders the page into dist/index.html so the HTML itself carries the full
// semantic structure (main / section[data-subsystem|data-stage] / article[data-card-id])
// for crawlers and agents that do not run JavaScript. The client hydrates it in place.
import { build } from "vite";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const ssrDir = join(root, ".ssr");

await build({
  root,
  logLevel: "warn",
  build: {
    ssr: join(root, "src", "entry-server.tsx"),
    outDir: ssrDir,
    emptyOutDir: true,
    minify: false,
    rollupOptions: { output: { entryFileNames: "entry-server.js" } },
  },
});

const { render } = await import(pathToFileURL(join(ssrDir, "entry-server.js")).href);
const markup = render();

const indexPath = join(root, "dist", "index.html");
const html = readFileSync(indexPath, "utf8");
const marker = '<div id="root"></div>';
if (!html.includes(marker)) {
  throw new Error("prerender: root mount point not found in dist/index.html");
}
const out = html.replace(marker, `<div id="root">${markup}</div>`);
writeFileSync(indexPath, out);
rmSync(ssrDir, { recursive: true, force: true });
console.log(`[prerender] dist/index.html now carries ${markup.length.toLocaleString()} characters of static markup`);
