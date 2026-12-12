// Optional local server: node server.js, then open http://localhost:8765
const http = require("http");
const fs = require("fs");
const path = require("path");

const FILES = {
  "/": ["index.html", "text/html"],
  "/index.html": ["index.html", "text/html"],
  "/styles.css": ["styles.css", "text/css"],
  "/app.js": ["app.js", "text/javascript"],
};

http.createServer((req, res) => {
  const entry = FILES[req.url.split("?")[0]];
  if (!entry) return res.writeHead(404).end("Not found");
  res.writeHead(200, { "Content-Type": `${entry[1]}; charset=utf-8` });
  fs.createReadStream(path.join(__dirname, entry[0])).pipe(res);
}).listen(8765, "127.0.0.1", () => console.log("http://localhost:8765"));
