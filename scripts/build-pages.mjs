// Keep the normal Node/SQLite build intact. Build only the public tree in a disposable copy.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { routes } from "../cloud/routes.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const preview = process.argv.includes("--preview");
const guest = process.argv.includes("--guest");
if (preview && guest) throw Error("访客发布包和本地演练包请分开构建。");
const guestFlag = guest ? "1" : "0";
const contact = process.env.LEXI_SUPPORT_CONTACT?.trim();
if (!preview && (!contact || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) || /example\.(com|org|net)|\.invalid$|placeholder/i.test(contact))) {
  throw Error("发布前需要设置真实、可公开的 LEXI_SUPPORT_CONTACT。仅本地演练可使用 --preview。");
}
const stage = mkdtempSync(join(root, ".pages-build-"));
const at = (...parts) => join(stage, ...parts);
const put = (path, value) => writeFileSync(at(path), value);
const workspace = "app/(workspace)";
try {
  const omit = new Set([
    "app/api",
    "public/study-v1",
    workspace + "/wordbooks/[bookId]/edit",
    workspace + "/words/listen",
    workspace + "/words/[wordId]",
    workspace + "/study/[wordId]",
  ]);
  for (const name of ["app", "components", "lib", "content", "public", "tsconfig.json", "package.json"]) {
    cpSync(join(root, name), at(name), { recursive: true, filter: p => !omit.has(p.slice(root.length)) });
  }
  const prepare = spawnSync(process.execPath,
    ["--experimental-default-type=module", "--experimental-strip-types", join(root, "scripts/prepare-study.mts"), at("public"), ...(guest ? ["--guest"] : [])],
    { cwd: root, stdio: "inherit" });
  if (prepare.status !== 0) throw prepare.error ?? Error("学习资料生成失败。");
  mkdirSync(at(workspace, "cloud-item"));
  if (guest) cpSync(join(root, "cloud/guest-offline.js"), at("public/offline-study.js"));
  cpSync(join(root, "cloud/item-page.tsx"), at(workspace, "cloud-item/page.tsx"));
  cpSync(join(root, "cloud/study-page.tsx"), at(workspace, "study/page.tsx"));
  const starter = workspace + "/wordbooks/starter/[slug]/page.tsx";
  put(starter, readFileSync(at(starter), "utf8").replace('"use cache";', ""));
  put("app/manifest.ts", readFileSync(at("app/manifest.ts"), "utf8") + '\nexport const dynamic = "force-static";\n');
  put("next.config.mjs", "export default " + JSON.stringify({
    output: "export", turbopack: { root: resolve(root), rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  }));
  const result = spawnSync(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "build"], {
    cwd: stage, stdio: "inherit", env: {
      PATH: process.env.PATH, HOME: process.env.HOME, NEXT_TELEMETRY_DISABLED: "1",
      NODE_ENV: "production", LEXI_CLOUD_PAGES: "1", LEXI_SUPPORT_CONTACT: contact || "",
      NEXT_PUBLIC_LEXI_GUEST_PREVIEW: guestFlag,
    },
  });
  if (result.status !== 0) throw result.error ?? Error("静态构建失败。");
  const out = at("out");
  for (const file of ["index.html", "study.html", "app.html", "tools.html", "account.html", "vocab-test.html", "read.html", "listen.html", "confusables.html", "ai-coach.html", "cloud-item.html", "sw.js", "manifest.webmanifest", "privacy.html"]) {
    if (!existsSync(join(out, file))) throw Error("缺失静态文件 " + file);
  }
  if (existsSync(join(out, "api"))) throw Error("静态输出中不应包含 API。");
  // Pages normalises .html URLs. The service worker requires a redirect-free offline request.
  renameSync(join(out, "offline.html"), join(out, "offline-shell.html"));
  put("out/_routes.json", JSON.stringify(routes));
  // Only hash-named JS and CSS may stay fresh across deployments. HTML,
  // wordbooks and the offline bootstrap must still revalidate on updates.
  put("out/_headers", `/*
  Strict-Transport-Security: max-age=31536000
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
/_next/static/chunks/*
  Cache-Control: public, max-age=31536000, immutable
/dict/*
  Cache-Control: public, max-age=3600
/catalog/*
  Cache-Control: public, max-age=3600
/study-v1/*
  Cache-Control: public, max-age=0, must-revalidate
/sw.js
  Cache-Control: no-cache
`);
  await build({ entryPoints: [join(root, guest ? "cloud/guest-worker.ts" : "cloud/worker.ts")], bundle: true, format: "esm", platform: "browser",
    target: "es2022", minify: true, outfile: join(out, "_worker.js") });
  const dest = join(root, "build", preview ? "pages-preview" : guest ? "pages-guest" : "pages");
  mkdirSync(join(root, "build"), { recursive: true });
  if (existsSync(dest)) {
    if (!existsSync(join(dest, "_routes.json"))) throw Error("拒绝覆盖未知目录 " + basename(dest));
    rmSync(dest, { recursive: true });
  }
  renameSync(out, dest);
  console.log("Cloudflare Pages " + (preview ? "本地演练" : guest ? "访客发布包" : "发布包") + "生成于 " + dest);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
