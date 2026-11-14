import http from "http";
import fs from "fs";
import path from "path";

const root = path.join(process.cwd(), "public");

http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split("?")[0]));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end("not found"); return;
    }
    res.writeHead(200, { "Content-Type": "image/jpeg" });
    fs.createReadStream(file).pipe(res);
}).listen(8098, "127.0.0.1", () => console.log("publicidade em 8098"));
