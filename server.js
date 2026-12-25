const fs = require("fs");
const http = require("http");
const path = require("path");

const models = () =>
  fs.readdirSync(__dirname)
    .filter((f) => f.startsWith("model-") && f.endsWith(".json"))
    .map((f) => JSON.parse(fs.readFileSync(path.join(__dirname, f))));

http
  .createServer((request, response) => {
    try {
      const data = request.url === "/models";
      const body = data ? JSON.stringify(models()) : fs.readFileSync(path.join(__dirname, "play-nine-lab.html"));
      response.writeHead(200, { "Content-Type": data ? "application/json" : "text/html; charset=utf-8", "Cache-Control": "no-store" });
      response.end(body);
    } catch (error) {
      response.writeHead(500);
      response.end(error.message);
    }
  })
  .listen(8000, "127.0.0.1", () => console.log("Open http://localhost:8000"));
