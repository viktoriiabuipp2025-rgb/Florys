/* Підключає темну тему до всіх .html у папці проєкту (безпечно запускати повторно).
 * Запуск (у папці проєкту, де лежать index.html, catalog.html …):   node apply-dark-theme.js
 * Що робить із кожною сторінкою:
 *  1) у tailwind.config кольори (page, tint, line, dark, muted, primary, …) переводить на змінні CSS: rgb(var(--c-…) / <alpha-value>)
 *  2) підключає css/theme.css (після css/style.css) та js/theme.js (у <head>, до малювання сторінки). */
const fs = require("fs");
const path = require("path");

const KEYS = ["page", "tint", "line", "dark", "muted", "primary", "primary-hover", "warning", "danger", "input-border"];
const dir = process.argv[2] || ".";
let changed = 0;

for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".html"))) {
  const file = path.join(dir, name);
  let html = fs.readFileSync(file, "utf8");
  const before = html;

  // 1) кольори в tailwind.config
  const start = html.indexOf("tailwind.config");
  const end = start < 0 ? -1 : html.indexOf("fontFamily", start);
  if (start >= 0 && end > start) {
    let block = html.slice(start, end);
    for (const k of KEYS) {
      const re = new RegExp(`(["']?${k}["']?\\s*:\\s*)(["'])#[0-9a-fA-F]{6}\\2`);
      block = block.replace(re, (m, pre, q) => `${pre}${q}rgb(var(--c-${k}) / <alpha-value>)${q}`);
    }
    if (!/danger/.test(block)) {             // деякі сторінки не мали danger
      block = block.replace(/(["']?warning["']?\s*:\s*["'][^"']+["'])/, `$1, danger: 'rgb(var(--c-danger) / <alpha-value>)'`);
    }
    html = html.slice(0, start) + block + html.slice(end);
  }

  // 2) підключення theme.css і theme.js
  if (!html.includes("css/theme.css")) {
    html = /<link[^>]*css\/style\.css[^>]*>/.test(html)
      ? html.replace(/(<link[^>]*css\/style\.css[^>]*>)/, `$1\n    <link rel="stylesheet" href="css/theme.css" />`)
      : html.replace("</head>", `  <link rel="stylesheet" href="css/theme.css" />\n  </head>`);
  }
  if (!html.includes("js/theme.js")) {
    html = /<meta[^>]*name=["']viewport["'][^>]*>/.test(html)
      ? html.replace(/(<meta[^>]*name=["']viewport["'][^>]*>)/, `$1\n    <script src="js/theme.js"></script>`)
      : html.replace("<head>", `<head>\n    <script src="js/theme.js"></script>`);
  }

  if (html !== before) { fs.writeFileSync(file, html, "utf8"); changed++; console.log("оновлено:", name); }
  else console.log("без змін:", name);
}
console.log(`Готово. Змінено сторінок: ${changed}`);