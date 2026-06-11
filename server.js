import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(__dirname, "public");
const port = Number(process.env.PORT || 3000);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function resolvePath(urlPath) {
  const cleanPath = normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const filePath = cleanPath === "/" ? "/index.html" : cleanPath;
  return join(publicDir, filePath);
}

const server = createServer(async (req, res) => {
  try {
    const targetPath = resolvePath(req.url || "/");
    const body = await readFile(targetPath);
    const contentType = mimeTypes[extname(targetPath)] || "application/octet-stream";
    res.writeHead(200, {
      "content-type": contentType,
      "cache-control": "no-cache"
    });
    res.end(body);
  } catch (error) {
    if (error.code === "ENOENT") {
      const body = await readFile(join(publicDir, "index.html"));
      res.writeHead(200, { "content-type": mimeTypes[".html"] });
      res.end(body);
      return;
    }

    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("JackBlack server error");
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`JackBlack is running at http://localhost:${port}`);
});
