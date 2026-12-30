(function () {
const LIST = [
  ["method", "Training method", "reinforce", ["reinforce", "evolve"], "reinforce learns from each decision. evolve mutates a population and keeps the winners."],
  ["imitate", "Imitate first", true, null, "Start by copying the hand-built bot. Off means random weights."],
  ["imitationHoles", "Imitation decisions budget", 6000, [100, 20000], "Divided by players to get holes copied. Try 3000 to 10000."],
  ["epochs", "Imitation passes", 12, [1, 40], "Times through the copied data. Try 8 to 16."],
  ["maxRounds", "Stop after rounds", 0, [0, 100000], "Rounds or generations before stopping. 0 runs until you stop it."],
  ["roundHoles", "Holes per round", 400, [50, 5000], "Self-play gathered before each update. Try 200 to 1000."],
  ["saveEvery", "Rounds per save", 5, [1, 100], "How often to test and save. Try 5 to 20."],
  ["benchHoles", "Test holes", 600, [100, 10000], "More gives a less noisy win rate but runs slower. Try 600 to 2400."],
  ["optimizer", "Optimizer", "adam", ["adam", "rmsprop", "momentum", "sgd"], "adam adapts step size and keeps momentum. rmsprop only adapts. momentum and sgd do not adapt, so they usually need a larger learning rate."],
  ["momentum", "Momentum", 0.9, [0, 0.999], "How much past direction carries over (adam, momentum). Try 0.8 to 0.95."],
  ["beta2", "Step size memory", 0.999, [0.8, 0.9999], "Used by adam and rmsprop. Try 0.99 to 0.999."],
  ["halfLife", "Learning rate half-life", 0, [0, 10000000], "Holes until the learning rate halves. 0 is off. Try 100000 to 500000."],
  ["decay", "Weight decay", 0.01, [0, 1], "Pulls weights toward zero. Try 0 to 0.1."],
  ["passes", "Passes per round", 3, [1, 10], "Times each batch of self-play is reused. Try 2 to 4."],
  ["batch", "Batch size", 256, [16, 4096], "Decisions per weight update. Try 128 to 1024."],
  ["clip", "Clip range", 0.2, [0.01, 1], "Limits how far one round changes behavior. Try 0.1 to 0.3."],
  ["entropy", "Exploration bonus", 0.01, [0, 0.2], "Rewards trying other moves. Try 0.003 to 0.03."],
  ["valueLr", "Value learning rate", 0.0005, [0, 0.01], "Speed of the score predictor. Try 0.0001 to 0.001."],
  ["pastShare", "Past-self games", 0, [0, 0.9], "Share of training holes played against older copies of this model. 0 is off. Try 0.2 to 0.5."],
  ["snapshotEvery", "Holes between copies", 50000, [2000, 10000000], "How often a copy is kept as a future opponent. Try 20000 to 100000."],
  ["poolSize", "Copies kept", 10, [1, 50], "The oldest is dropped when full. Try 5 to 20."],
  ["botShare", "Hand-bot games", 0, [0, 0.9], "Share of training holes played against the hand-built bot. 0 keeps the model independent. Try 0.2 to 0.4."],
  ["extraInputs", "Extra inputs", false, null, "Adds 23 inputs: which columns the card would match, whether this is your final turn, and the next player's visible cards. Applies to new models."],
  ["reward", "Reward", "margin", ["margin", "win"], "margin rewards scoring lower than opponents by as much as possible. win rewards only having the lowest score on a hole."],
  ["population", "Evolution: bots", 40, [12, 400], "Bots per generation. Try 40 to 100."],
  ["games", "Evolution: rounds", 10, [1, 200], "Games per bot each generation. Try 10 to 40."],
  ["mutation", "Evolution: mutation rate", 0.1, [0.001, 1], "Share of weights changed in a child. Try 0.02 to 0.2."],
  ["teach", "Evolution: hand-bot weight", 0.5, [0, 1], "0 ranks bots only against each other, 1 only against the hand-built bot."],
];
const DEFAULTS = Object.fromEntries(LIST.map((o) => [o[0], o[2]]));
function clean(raw = {}) {
  return Object.fromEntries(LIST.map(([key, , base, range]) => {
    const v = raw[key] ?? base;
    if (typeof base === "boolean") return [key, !!v];
    if (typeof base === "string") return [key, range.includes(v) ? v : base];
    const n = Number.isFinite(Number(v)) ? Math.min(range[1], Math.max(range[0], Number(v))) : base;
    return [key, Number.isInteger(base) && !key.endsWith("Share") ? Math.round(n) : n];
  }));
}
const api = { LIST, DEFAULTS, clean };
if (typeof module !== "undefined") module.exports = api;
else window.Options = api;
})();
