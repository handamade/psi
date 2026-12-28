/* global setTimeout, URL */
// D235: Psi's built site and a stand-in for the lab, on two local addresses, to try the crossing
// between them. Two ports of localhost are two origins of one site, as psi.kurkin.de and
// lab.kurkin.de are.
//
// Usage, from the root, after `pnpm build`: pnpm try:crossing
//   --slow     each file starts after 0.8 s and comes at 100 KB a second
//   --without  the stand-in does not know its half
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";

const here = import.meta.dirname;
const dist = join(here, "../dist");
const PSI = Number(process.env.PSI_PORT ?? 5435);
const LAB = Number(process.env.LAB_PORT ?? 5436);
const slow = process.argv.includes("--slow");
const without = process.argv.includes("--without");

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".md": "text/markdown", ".txt": "text/plain", ".xml": "application/xml" };
const TEXT = new Set([".html", ".js"]);

/** The real addresses in the built files, as the local ones. */
const local = (text) => text.replaceAll("https://lab.kurkin.de/", `http://localhost:${LAB}/`).replaceAll('href="https://psi.kurkin.de/"', `href="http://localhost:${PSI}/"`);

async function send(res, status, type, body) {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  if (slow) await wait(800);
  const zipped = gzipSync(body);
  res.writeHead(status, { "content-type": /text|javascript|json|svg|xml/.test(type) ? `${type}; charset=utf-8` : type, "content-encoding": "gzip", "cache-control": "public, max-age=0, must-revalidate" });
  if (!slow) return res.end(zipped);
  for (let at = 0; at < zipped.length; at += 10_000) {
    res.write(zipped.subarray(at, at + 10_000));
    await wait(100);
  }
  res.end();
}

function psi(req, res) {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://localhost").pathname));
  let file = join(dist, path);
  if (file.startsWith(dist) && existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  const found = file.startsWith(dist) && existsSync(file);
  if (!found) file = join(dist, "404.html");
  const ext = extname(file);
  const body = TEXT.has(ext) ? local(readFileSync(file, "utf8")) : readFileSync(file);
  return send(res, found ? 200 : 404, TYPES[ext] ?? "application/octet-stream", body);
}

function lab(req, res) {
  if (new URL(req.url, "http://localhost").pathname !== "/") return send(res, 404, "text/plain", "Not found");
  const page = local(readFileSync(join(here, "lab.html"), "utf8"));
  return send(res, 200, "text/html", without ? page.replace(/<script>[\s\S]*?<\/script>/g, "") : page);
}

if (!existsSync(join(dist, "index.html"))) {
  console.error("There is no built site yet. Run `pnpm build` first.");
  process.exit(1);
}
createServer(psi).listen(PSI, () => console.log(`Psi:                   http://localhost:${PSI}/`));
createServer(lab).listen(LAB, () => console.log(`The lab's stand-in:    http://localhost:${LAB}/\nStop both with Ctrl+C.`));
