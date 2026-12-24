// Tiny static server for the Playwright suite.
// Serves the repository root under /hsk4-chinese-lessons/ so local runs use the same
// paths as the GitHub Pages project site. Uses Node built-ins only and never writes files.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PREFIX = "/hsk4-chinese-lessons";
const PORT = Number(process.env.PORT) || 4173;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

const server = http.createServer((req, res) => {
  let pathname;
  try {
    // Decode before normalising so encoded ".." segments are caught as traversal.
    const rawPath = String(req.url || "/").split("?")[0].split("#")[0];
    pathname = decodeURIComponent(rawPath);
  } catch (e) {
    res.writeHead(400).end("Bad request");
    return;
  }
  if (pathname.includes("\0") || pathname.split("/").includes("..")) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  pathname = path.posix.normalize(pathname);
  if (pathname === "/" || pathname === PREFIX) {
    res.writeHead(302, { Location: PREFIX + "/" }).end();
    return;
  }
  if (!pathname.startsWith(PREFIX + "/")) {
    res.writeHead(404).end("Not found");
    return;
  }
  let rel = pathname.slice(PREFIX.length + 1);
  if (rel === "" || rel.endsWith("/")) rel += "index.html";
  const file = path.resolve(ROOT, rel);
  if (rel.split("/").includes("..") || (file !== ROOT && !file.startsWith(ROOT + path.sep))) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    fs.createReadStream(file).pipe(res);
  });
});

server.listen(PORT, "127.0.0.1");
