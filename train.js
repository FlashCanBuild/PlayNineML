const fs = require("fs");
const G = require("./engine.js");

const [players = 4, lr = 0.003, seed = 7, mix = 0] = process.argv.slice(2).map(Number);
const name = `${mix ? "2-" + players : players}p, lr ${lr}, seed ${seed}`;
const file = `model-${players}p${mix ? "-mix" : ""}-lr${lr}-seed${seed}.json`;
const test = (w) => [2, 4, 6].map((n) => G.benchmark({ same: false, w }, n, 600));
const save = (model) => {
  fs.writeFileSync(file + ".tmp", JSON.stringify(model));
  fs.renameSync(file + ".tmp", file);
};

let model;
if (fs.existsSync(file)) model = JSON.parse(fs.readFileSync(file));
else {
  const { w } = G.imitate(seed, Math.round(6000 / players), 12, players, !!mix);
  model = { id: Date.now(), name, players, mix: !!mix, lr, seed, same: false, w, holes: 0, history: [{ bench: test(w), strokes: null }] };
  save(model);
}
const learner = G.createLearner(model.w, seed + model.holes);

let sum = 0;
for (let round = 1; ; round++) {
  sum += G.reinforce(learner, 400, players, lr, !!mix);
  if (round % 5 === 0) {
    model.w = [...learner.w];
    model.holes += 2000;
    model.history.push({ bench: test(model.w), strokes: sum / 5 });
    save(model);
    console.log(`${name}: ${model.holes} holes, ${(sum / 5).toFixed(2)} strokes, wins at 2/4/6: ${model.history.at(-1).bench.map((v) => v.toFixed(1)).join(" / ")}`);
    sum = 0;
  }
}
