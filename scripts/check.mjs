// GB Team · comprobación antes de publicar
// Revisa la sintaxis de todo el JavaScript de la web (scripts dentro de
// index.html y archivos .js propios) y que existan los archivos que cargan
// index.html y sw.js. Si algo falla, termina con error y no se publica.
// Uso: node scripts/check.mjs
import { readFileSync, writeFileSync, existsSync, mkdtempSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const tmp = mkdtempSync(join(tmpdir(), "gbcheck-"));

function syntax(label, code, module = false) {
  const f = join(tmp, label.replace(/[^\w.-]/g, "_") + (module ? ".mjs" : ".js"));
  writeFileSync(f, code);
  try { execFileSync(process.execPath, ["--check", f], { stdio: "pipe" }); }
  catch (e) { errors.push(`${label}: ${String(e.stderr || e.message).trim().split("\n").slice(0, 5).join("\n")}`); }
}

const html = readFileSync(join(root, "index.html"), "utf8");

// 1. scripts dentro de index.html
let n = 0;
for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
  n++;
  syntax(`index.html (script ${n})`, m[2], /type=["']module["']/.test(m[1]));
}

// 2. archivos locales que carga index.html (scripts y estilos)
for (const m of html.matchAll(/<(?:script[^>]*\bsrc|link[^>]*\bhref)=["']([^"':]+)["']/g)) {
  const path = m[1].replace(/^\.\//, "").split("?")[0];
  if (!existsSync(join(root, path))) errors.push(`index.html carga "${path}", que no existe`);
}

// 3. archivos .js propios
const jsFiles = ["sw.js", "config.js", ...(existsSync(join(root, "js")) ? readdirSync(join(root, "js")).filter((f) => f.endsWith(".js")).map((f) => `js/${f}`) : [])];
for (const f of jsFiles) if (existsSync(join(root, f))) syntax(f, readFileSync(join(root, f), "utf8"));

// 4. lo que guarda el service worker tiene que existir
const sw = readFileSync(join(root, "sw.js"), "utf8");
const shell = sw.match(/SHELL\s*=\s*\[([\s\S]*?)\]/);
if (shell) for (const m of shell[1].matchAll(/['"]\.\/([^'"]+)['"]/g)) {
  if (!existsSync(join(root, m[1]))) errors.push(`sw.js guarda "${m[1]}", que no existe`);
}

if (errors.length) {
  console.error("✗ La web tiene errores y no se publicará:\n\n" + errors.join("\n\n"));
  process.exit(1);
}
console.log(`✓ Todo bien: ${n} script(s) en index.html y ${jsFiles.length} archivo(s) .js revisados.`);
