const fs = require("node:fs");
const path = require("node:path");

const distDir = path.resolve(__dirname, "..", "dist");
const indexPath = path.join(distDir, "index.html");
const fallbackPath = path.join(distDir, "404.html");

if (!fs.existsSync(indexPath)) {
  throw new Error("dist/index.html was not found. Run vite build before copying the SPA fallback.");
}

fs.copyFileSync(indexPath, fallbackPath);
console.log("SPA fallback copied to dist/404.html");
