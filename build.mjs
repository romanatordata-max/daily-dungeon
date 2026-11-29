// Offline single-file build: esbuild bundles the TSX, Tailwind v4's compiler
// builds the CSS from class candidates found in src/, and both are inlined
// into dist/index.html. Equivalent output to `vite build` with singlefile.
import { build } from "esbuild";
import { compile } from "tailwindcss";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.dirname(new URL(import.meta.url).pathname);
const require = createRequire(import.meta.url);
const twDir = path.dirname(require.resolve("tailwindcss/package.json"));

// Each build gets an id; dist/version.json lets an open tab notice it is out of date.
const BUILD = Date.now().toString(36);

// 1. Bundle JS (CSS import stubbed; handled below).
const js = await build({
  entryPoints: [path.join(root, "src/main.tsx")],
  bundle: true,
  write: false,
  minify: true,
  format: "esm",
  target: "es2020",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"', __BUILD__: JSON.stringify(BUILD) },
  alias: { "@": path.join(root, "src") },
  loader: { ".css": "empty" },
  logLevel: "warning",
});
const jsText = js.outputFiles[0].text;

// 2. Compile Tailwind CSS from candidates scanned in source files.
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(tsx?|html)$/.test(e.name)) files.push(p);
  }
})(path.join(root, "src"));
const candidates = new Set();
for (const f of files) {
  for (const tok of fs.readFileSync(f, "utf8").split(/[\s"'`{}()<>,;=]+/)) {
    if (tok && tok.length < 120) candidates.add(tok);
  }
}
const cssIn = fs.readFileSync(path.join(root, "src/index.css"), "utf8");
const compiler = await compile(cssIn, {
  base: root,
  loadStylesheet: async (id, base) => {
    const name = id === "tailwindcss" ? "index.css" : id.replace(/^tailwindcss\//, "");
    const p = path.join(twDir, name);
    return { path: p, base: path.dirname(p), content: fs.readFileSync(p, "utf8") };
  },
});
const cssText = compiler.build([...candidates]);

// 3. Inline into the HTML shell.
let html = fs.readFileSync(path.join(root, "index.html"), "utf8");
html = html.replace(
  /<script type="module" src="\/src\/main.tsx"><\/script>/,
  () => `<script type="module">${jsText.replace(/<\/script/g, "<\\/script")}</script>`
);
html = html.replace("</head>", () => `<style>${cssText}</style>\n</head>`);
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/index.html"), html);
fs.writeFileSync(path.join(root, "dist/version.json"), JSON.stringify({ build: BUILD }));
// 4. Static files (link preview, home-screen icon) go alongside it.
const pub = path.join(root, "public");
if (fs.existsSync(pub)) for (const f of fs.readdirSync(pub)) fs.copyFileSync(path.join(pub, f), path.join(root, "dist", f));
console.log(`dist/index.html ${(html.length / 1024).toFixed(1)} KB (css ${(cssText.length / 1024).toFixed(1)} KB)`);
