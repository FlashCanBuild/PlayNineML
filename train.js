const fs = require("fs");
const G = require("./engine.js");
const O = require("./options.js");

const args = process.argv.slice(2);
const [players = 4, lr = 0.003, seed = 7, mix = 0] = args.slice(0, 4).map(Number);
const file = args[5] || `model-${players}p${mix ? "-mix" : ""}-lr${lr}-seed${seed}.json`;
const stateFile = file.replace("model-", "state-");
const write = (target, data) => {
  fs.writeFileSync(target + ".tmp", JSON.stringify(data));
  fs.renameSync(target + ".tmp", target);
};

let model = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;
const opts = O.clean(model ? model.opts || { decay: model.decay || 0 } : JSON.parse(args[4] || "{}"));
const test = (w) => [2, 4, 6].map((n) => G.benchmark({ same: false, w }, n, opts.benchHoles));
if (!model) {
  const holes = opts.imitate ? Math.round(opts.imitationHoles / players) : 0;
  let { w } = G.imitate(seed, holes, opts.epochs, players, !!mix);
  if (opts.extraInputs) w = [...w, ...Array(G.HID * G.EXTRA).fill(0)];
  const tag = file.match(/-c(\w{6})\.json$/);
  const name = `${mix ? "2-" + players : players}p, lr ${lr}, seed ${seed}${tag ? ", custom " + tag[1] : ""}`;
  model = { id: Date.now(), name, players, mix: !!mix, lr, seed, opts, same: false, w, holes: 0, rounds: 0, history: [{ bench: test(w), strokes: null, holes: 0 }] };
  write(file, model);
}
model.rounds ??= Math.round(model.holes / opts.roundHoles);

const saved = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile)) : {};
const state = saved.id === model.id ? saved : {};
const evolving = opts.method === "evolve";
const random = G.mulberry32(seed + model.holes);
let learner, pop;
if (evolving) {
  const size = Math.max(opts.population, players);
  pop = state.pop || (opts.imitate ? G.seeded(model.w, size, random) : G.firstGeneration(size, random));
} else {
  learner = G.createLearner(model.w, seed + model.holes);
  learner.holes = model.holes;
  if (state.m) Object.assign(learner, { value: state.value, m: state.m, v: state.v, steps: state.steps });
}

if (learner) learner.pool = state.pool || [];
let lastCopy = state.lastCopy ?? model.holes;

let sum = 0, count = 0;
while (!opts.maxRounds || model.rounds < opts.maxRounds) {
  model.rounds++;
  if (evolving) {
    const ranked = G.runGeneration(pop, opts.games, model.rounds, players, opts.teach);
    model.w = ranked[0].w;
    model.holes += opts.games * pop.length;
    sum += ranked[0].avg;
    pop = G.breed(ranked, opts.mutation, random, model.rounds * pop.length);
  } else {
    const rate = opts.halfLife ? lr * 0.5 ** (model.holes / opts.halfLife) : lr;
    if (opts.pastShare && model.holes - lastCopy >= opts.snapshotEvery) {
      learner.pool = [...learner.pool, [...learner.w]].slice(-opts.poolSize);
      lastCopy = model.holes;
    }
    sum += G.reinforce(learner, opts.roundHoles, players, rate, !!mix, opts);
    model.w = [...learner.w];
    model.holes = learner.holes;
  }
  count++;
  if (model.rounds % opts.saveEvery === 0 || model.rounds === opts.maxRounds) {
    const styles = Object.fromEntries(Object.entries(G.STYLES).map(([style, rival]) => [style, G.benchmark({ same: false, w: model.w }, 2, opts.benchHoles, rival)]));
    model.history.push({ styles, bench: test(model.w), strokes: sum / count, holes: model.holes });
    const { value, m, v, steps, pool } = learner || {};
    write(stateFile, { id: model.id, value, m, v, steps, pool, lastCopy, pop });
    write(file, model);
    console.log(`${model.name}: ${model.holes} holes, wins at 2/4/6: ${model.history.at(-1).bench.map((x) => x.toFixed(1)).join(" / ")}`);
    sum = count = 0;
  }
}
