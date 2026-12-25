const fs = require("fs");
const G = require("./engine.js");

const [players = 4, lr = 0.003, seed = 7, mix = 0] = process.argv.slice(2).map(Number);
const file = `model-${players}p${mix ? "-mix" : ""}-seed${seed}.json`;
const start = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)).w : G.imitate(seed, Math.round(6000 / players), 12, players, !!mix).w;
const learner = G.createLearner(start, seed + Date.now());

for (let round = 1; ; round++) {
  const strokes = G.reinforce(learner, 400, players, lr, !!mix);
  if (round % 10 === 0) {
    fs.writeFileSync(file, JSON.stringify({ same: false, w: learner.w }));
    const win = G.benchmark({ same: false, w: learner.w }, players);
    console.log(`${file}: ${round * 400} holes, ${strokes.toFixed(2)} strokes, ${win.toFixed(1)}% wins`);
  }
}
