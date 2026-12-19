/**
 * Local preview server for dist/ (the same files Vercel serves).
 * Supports HTTP range requests so the film can seek. Run with `npm run dev`.
 */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const base = path.join(__dirname, "..", "dist");
const port = Number(process.env.PORT) || 4173;
const types = { ".html": "text/html; charset=utf-8", ".mp4": "video/mp4", ".txt": "text/plain", ".webm": "video/webm" };

http
  .createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0]);
    // Same clean URLs as Vercel: "/" -> index.html, "/centres" -> centres.html.
    let file = path.join(base, rel === "/" ? "index.html" : rel);
    if (!path.extname(file) && fs.existsSync(file + ".html")) file += ".html";
    if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const size = fs.statSync(file).size;
    const type = types[path.extname(file)] || "application/octet-stream";
    const range = req.headers.range;
    if (range) {
      const [a, b] = range.replace("bytes=", "").split("-");
      const start = Number(a);
      const end = b ? Number(b) : size - 1;
      res.writeHead(206, {
        "Content-Type": type,
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": end - start + 1,
      });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": size,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, "127.0.0.1", () => console.log("Kindlecare preview on http://localhost:" + port + "/"));
