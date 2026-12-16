/**
 * 零外部依赖构建脚本：将 src/*.mjs 按依赖顺序打包为 DSH 标准客户端产物 lib/client.js
 * （格式严格遵循 window.__ModuleLoader__.load({ id, factory })）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(rootDir, "src");
const outPath = path.join(rootDir, "lib", "client.js");

const MODULE_ORDER = [
  "calendar.mjs",
  "themes.mjs",
  "settings.mjs",
  "physics.mjs",
  "renderer.mjs",
  "client-main.mjs",
];

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/^\s*export\s+(?=(?:const|let|var|function|class)\b)/gm, "");
}

const chunks = MODULE_ORDER.map((file) => {
  const full = path.join(srcDir, file);
  const raw = fs.readFileSync(full, "utf8");
  return `/* ── ${file} ── */\n${stripModuleSyntax(raw).trim()}`;
});

const bundle = `/**
 * dsh-seasonal-composer — 客户端产物（由 scripts/build.mjs 自动生成，请勿直接手改）
 * 兼容 DeepSeek Harness 0.2.x / 0.3.0-rc.1 / 0.3.x+
 */
window.__ModuleLoader__.load({
  id: "dsh-seasonal-composer",
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;

    var React = require("react");
    var ReactDOM = require("react-dom");

${chunks.join("\n\n").replace(/^/gm, "    ")}

    installStyles();
    var plugin = createSeasonalClient(React, ReactDOM);
    exports.apply = plugin.apply;
    exports.inject = plugin.inject;
    exports.__internals = plugin.__internals;

    return module.exports;
  },
});
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, bundle, "utf8");
console.log(`Built ${path.relative(rootDir, outPath)} (${Buffer.byteLength(bundle, "utf8")} bytes)`);
