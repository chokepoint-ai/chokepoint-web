import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "out");
const firebasePath = path.join(root, "firebase.json");

const hashes = new Set();
const stack = [outDir];
while (stack.length > 0) {
  const dir = stack.pop();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      stack.push(full);
    } else if (entry.name.endsWith(".html")) {
      const html = fs.readFileSync(full, "utf8");
      for (const m of html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
        if (m[1]) {
          hashes.add(
            `'sha256-${crypto.createHash("sha256").update(m[1], "utf8").digest("base64")}'`
          );
        }
      }
    }
  }
}

const cfg = JSON.parse(fs.readFileSync(firebasePath, "utf8"));
const globalHeaders = cfg.hosting.headers.find((h) => h.source === "**");
const cspHeader = globalHeaders.headers.find((h) => h.key === "Content-Security-Policy");
const scriptSrc = `script-src 'self' ${[...hashes].join(" ")} https://apis.google.com https://www.gstatic.com`;
cspHeader.value = cspHeader.value.replace(/script-src[^;]+/, scriptSrc);
fs.writeFileSync(firebasePath, JSON.stringify(cfg, null, 2) + "\n", "utf8");
console.log(`Synced ${hashes.size} inline script hashes into firebase.json`);
