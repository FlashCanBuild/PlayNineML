const fs = require("fs");
const os = require("os");
const http = require("http");
const path = require("path");
const { spawn } = require("child_process");

const O = require("./options.js");
const PORT = 8000;
const running = new Map();
const fileFor = ({ players, lr, seed, mix }) => `model-${players}p${mix ? "-mix" : ""}-lr${lr}-seed${seed}.json`;
const files = () => fs.readdirSync(__dirname).filter((f) => f.startsWith("model-") && f.endsWith(".json"));
const read = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, file)));
const models = () => files().map((f) => ({ ...read(f), running: running.has(f) }));

function start({ players, lr, seed, mix, opts }) {
  const valid = Number.isInteger(players) && players >= 2 && players <= 12 && Number.isInteger(seed) && lr > 0 && lr <= 0.1;
  if (!valid) return 400;
  const settings = O.clean(opts);
  const custom = JSON.stringify(settings) !== JSON.stringify(O.DEFAULTS);
  const tag = custom ? "-c" + require("crypto").createHash("md5").update(JSON.stringify(settings)).digest("hex").slice(0, 6) : "";
  const file = fileFor({ players, lr, seed, mix }).replace(".json", tag + ".json");
  if (running.has(file)) return 409;
  if (running.size >= Math.max(1, os.cpus().length - 1)) return 429;
  const child = spawn(process.execPath, ["train.js", players, lr, seed, mix ? 1 : 0, JSON.stringify(settings), file].map(String), { cwd: __dirname, stdio: "inherit" });
  running.set(file, child);
  child.on("exit", () => running.delete(file));
  return 202;
}

function change(id, remove) {
  const file = files().find((f) => read(f).id === id);
  if (!file) return 404;
  running.get(file)?.kill();
  if (remove) {
    fs.unlinkSync(path.join(__dirname, file));
    fs.rmSync(path.join(__dirname, file.replace("model-", "state-")), { force: true });
  }
  return 200;
}

http
  .createServer((request, response) => {
    const reply = (status, body = "", type = "text/plain") => {
      response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
      response.end(body);
    };
    let text = "";
    request.on("data", (chunk) => (text = (text + chunk).slice(0, 1000)));
    request.on("end", () => {
      try {
        if (request.headers.host !== `localhost:${PORT}`) return reply(403);
        const { method, url } = request;
        if (method === "GET" && url === "/") return reply(200, fs.readFileSync(path.join(__dirname, "play-nine-lab.html")), "text/html; charset=utf-8");
        const json = (data) => reply(200, JSON.stringify(data), "application/json");
        if (method === "GET" && url === "/models") return json(models().map(({ id, holes, running }) => ({ id, holes, running })));
        if (method === "GET" && url.startsWith("/models/")) {
          const model = models().find((m) => `/models/${m.id}` === url);
          return model ? json(model) : reply(404);
        }
        if (request.headers["content-type"] !== "application/json") return reply(415);
        const body = JSON.parse(text);
        if (method === "POST" && url === "/models") return reply(start(body));
        if (method === "POST" && url === "/stop") return reply(change(body.id, false));
        if (method === "POST" && url === "/delete") return reply(change(body.id, true));
        reply(404);
      } catch (error) {
        reply(500, error.message);
      }
    });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`Open http://localhost:${PORT}`));

process.on("SIGINT", () => {
  running.forEach((child) => child.kill());
  process.exit();
});
