import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// The source images travel through GitHub as base64 text (binary uploads through the
// repository API corrupt binaries), so every build decodes them into public/cards/*.webp.
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const from = join(root, "images-b64");
const to = join(root, "public", "cards");

mkdirSync(to, { recursive: true });

const { readdirSync } = await import("node:fs");
const files = readdirSync(from).filter((f) => f.endsWith(".webp.b64"));
let written = 0;
let skipped = 0;

for (const file of files) {
  const target = join(to, file.replace(/\.b64$/, ""));
  const source = join(from, file);
  if (existsSync(target) && statSync(target).mtimeMs >= statSync(source).mtimeMs) {
    skipped += 1;
    continue;
  }
  const data = readFileSync(source, "utf8").trim();
  writeFileSync(target, Buffer.from(data, "base64"));
  written += 1;
}

console.log(`[images] ${written} decoded, ${skipped} already current, ${files.length} total`);
