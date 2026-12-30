(function () {
function makeDeck() {
  const deck = [];
  for (let v = 0; v <= 12; v++) for (let c = 0; c < 8; c++) deck.push(v);
  return deck.concat([-5, -5, -5, -5]);
}
function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(deck, seed) {
  const random = mulberry32(seed);
  const r = [...deck];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
const partner = (i) => (i + 4) % 8;
const GENES = { hope: [0, 6], deny: [0, 6], end: [-5, 15], explore: [-2, 6], draw: [-1, 5] };
const where = (i) => (i < 4 ? "top" : "bottom") + " row, column " + ((i % 4) + 1);
const copies = (v) => (v === -5 ? 4 : 8);
function count(players, piles) {
  const left = {};
  for (let v = -5; v <= 12; v = v === -5 ? 0 : v + 1) left[v] = copies(v);
  piles.discard.forEach((c) => left[c]--);
  players.forEach((p) => p.cards.forEach((c, i) => p.up[i] && left[c]--));
  let n = 0, sum = 0;
  for (const v in left) { n += left[v]; sum += v * left[v]; }
  return { left, n, mean: n ? sum / n : 5.6 };
}
const estimate = (p, seen) => score(p.cards, p.up) + seen.mean * p.up.filter((u) => !u).length;
function potential(p, seen) {
  let total = 0;
  for (let i = 0; i < 4; i++) {
    const j = i + 4;
    if (p.up[i] === p.up[j]) continue;
    const v = p.cards[p.up[i] ? i : j];
    total += (Math.max(v, 0) * seen.left[v]) / (seen.n || 1);
  }
  return total;
}
function options(turn, players, card, bot, seen) {
  const p = players[turn];
  const next = players[(turn + 1) % players.length];
  const others = Math.min(...players.filter((_, i) => i !== turn).map((o) => estimate(o, seen)));
  const before = estimate(p, seen);
  const hopeBefore = potential(p, seen);
  return p.cards.map((old, slot) => {
    const q = { cards: [...p.cards], up: [...p.up] };
    q.cards[slot] = card;
    q.up[slot] = true;
    const after = estimate(q, seen);
    const gain = before - after;
    const hope = potential(q, seen) - hopeBefore;
    const gives = p.up[slot] && next.cards.some((c, i) => next.up[i] && c === old && !(next.up[(i + 4) % 8] && next.cards[(i + 4) % 8] === c));
    const end = q.up.every(Boolean) ? (others - after) / 10 : 0;
    const value = gain + bot.hope * hope - (gives ? bot.deny : 0) + bot.end * end + (p.up[slot] ? 0 : bot.explore);
    return { slot, value, label: "put " + card + " at " + where(slot) + " (strokes saved " + gain.toFixed(1) + ", match chance " + hope.toFixed(1) + (gives ? ", helps next player" : "") + ")" };
  }).sort((a, b) => b.value - a.value);
}
const matched = (p, i) => p.up[i] && p.up[(i + 4) % 8] && p.cards[i] === p.cards[(i + 4) % 8];
const GROUPS = [["Your cards", 120], ["Card in hand", 14], ["Next player", 15], ["Unseen counts", 14], ["Situation", 4]];
const IN = 167, HID = 32, OUT = 18;
const SIZE = (IN + 1) * HID + (HID + 1) * OUT;
const EXTRA = 23;
const STYLES = { rusher: { same: false, hope: 4, deny: 1, end: 10, explore: 6, draw: 4.5 }, patient: { same: false, hope: 5.4, deny: 2, end: 3, explore: -2, draw: 3 } };
const BENCH = { same: false, hope: 5.4, deny: 2, end: 3, explore: 1, draw: 4.5 };
const index = (v) => (v === -5 ? 0 : v + 1);
const oneHot = (v) => Array.from({ length: 14 }, (_, i) => +(v !== null && index(v) === i));
function encode(turn, players, card, phase, seen) {
  const p = players[turn];
  const next = players[(turn + 1) % players.length];
  const x = [];
  p.cards.forEach((c, i) => x.push(+!p.up[i], ...oneHot(p.up[i] ? c : null)));
  x.push(...oneHot(card));
  const wants = Array(14).fill(0);
  next.cards.forEach((c, i) => { if (next.up[i] && !matched(next, i)) wants[index(c)] += 0.5; });
  x.push(...wants, next.up.filter((u) => !u).length / 8);
  for (let v = -5; v <= 12; v = v === -5 ? 0 : v + 1) x.push(seen.left[v] / copies(v));
  const others = players.filter((_, i) => i !== turn).map((o) => estimate(o, seen));
  x.push(phase, estimate(p, seen) / 50, Math.min(...others) / 50, players.length / 6);
  p.cards.forEach((c, i) => x.push(+(p.up[(i + 4) % 8] && p.cards[(i + 4) % 8] === card && !(p.up[i] && c === card))));
  x.push(+players.some((o, i) => i !== turn && o.up.every(Boolean)));
  const shown = Array(14).fill(0);
  next.cards.forEach((c, i) => { if (next.up[i]) shown[index(c)] += 0.25; });
  x.push(...shown);
  return x;
}
function forward(w, x) {
  let k = 0;
  const on = [];
  for (let i = 0; i < IN; i++) if (x[i]) on.push(i);
  const hidden = [];
  for (let j = 0; j < HID; j++) {
    let sum = 0;
    for (const i of on) sum += w[k + i] * x[i];
    k += IN;
    if (w.length > SIZE) for (let i = 0; i < EXTRA; i++) sum += w[SIZE + j * EXTRA + i] * x[IN + i];
    hidden.push(Math.tanh(sum + w[k++]));
  }
  const out = [];
  for (let o = 0; o < OUT; o++) {
    let sum = 0;
    for (let j = 0; j < HID; j++) sum += w[k++] * hidden[j];
    out.push(sum + w[k++]);
  }
  return { hidden, out, on };
}
function think(w, x, legal) {
  const { hidden, out, on } = forward(w, x);
  const top = Math.max(...legal.map((a) => out[a]));
  const exp = legal.map((a) => Math.exp(out[a] - top));
  const total = exp.reduce((a, b) => a + b, 0);
  const probs = Array(OUT).fill(0);
  legal.forEach((a, i) => (probs[a] = exp[i] / total));
  return { hidden, probs, on, action: probs.indexOf(Math.max(...probs)) };
}
const ACTIONS = (a) => a < 8 ? "replace " + where(a) : a < 16 ? "flip " + where(a - 8) : a === 16 ? "draw from the deck" : "skip";
function takeTurn(turn, players, piles, bot, forced) {
  const p = players[turn];
  const down = p.up.map((u, i) => (u ? -1 : i)).filter((i) => i >= 0);
  const brain = [];
  const decide = (card, phase) => {
    const seen = count(players, phase ? { discard: [...piles.discard, card] } : piles);
    const legal = [0, 1, 2, 3, 4, 5, 6, 7];
    if (!phase) legal.push(16);
    else legal.push(17);
    if (!bot.w) {
      const best = options(turn, players, card, bot, seen)[0];
      let a = best.slot;
      if (!phase) a = best.value > bot.draw ? best.slot : 16;
      else if (best.value <= 0) a = 17;
      if (bot.record) bot.record.push({ x: encode(turn, players, card, phase, seen), legal, a });
      return a;
    }
    const x = encode(turn, players, card, phase, seen);
    const t = think(bot.w, x, legal);
    brain.push({ ...t, phase, card });
    if (bot.record) {
      let roll = bot.random();
      const a = legal.find((o) => (roll -= t.probs[o]) <= 0) ?? t.action;
      bot.record.push({ x, legal, a, p: t.probs[a], seat: turn });
      return a;
    }
    return t.action;
  };
  let card = piles.discard.at(-1);
  let action = forced ? 16 : decide(card, 0);
  let text;
  if (action !== 16) {
    piles.discard.pop();
    text = "took " + card + " from the discard pile";
  } else {
    text = "passed on the " + card + ", ";
    if (!piles.deck.length) {
      const top = piles.discard.pop();
      piles.deck = shuffle(piles.discard, piles.seed + ++piles.reshuffles);
      piles.discard = [top];
      text += "reshuffled, ";
    }
    card = piles.deck.pop();
    text += "drew " + card;
    action = forced && down.length ? down[0] : decide(card, 1);
  }
  if (action === 17) {
    piles.discard.push(card);
    return { text: text + ", discarded it and ended the turn", brain };
  }
  const old = p.cards[action];
  piles.discard.push(old);
  p.cards[action] = card;
  p.up[action] = true;
  return { text: text + " and chose to " + ACTIONS(action) + ", replacing " + old, brain };
}
function score(cards, up) {
  let total = 0;
  const pairs = {};
  for (let i = 0; i < 4; i++) {
    const a = !up || up[i] ? cards[i] : null;
    const b = !up || up[i + 4] ? cards[i + 4] : null;
    if (a !== null && a === b) {
      pairs[a] = (pairs[a] || 0) + 1;
      if (a === -5) total -= 10;
    } else total += (a || 0) + (b || 0);
  }
  for (const [v, n] of Object.entries(pairs)) {
    if (n > 1) total -= v === "-5" ? 10 : 5 * n;
  }
  return total;
}
function playHole(seed, bots, log) {
  const deck = shuffle(makeDeck(), seed);
  const players = bots.map((b) => {
    const up = Array(8).fill(false);
    up[0] = true;
    up[b.same ? 4 : 1] = true;
    return { cards: deck.splice(-8), up };
  });
  const piles = { deck, discard: [deck.pop()], seed, reshuffles: 0 };
  const snap = (text, turn, brain) => log && log.push({ text, turn, brain, players: structuredClone(players), discard: [...piles.discard], deck: piles.deck.length });
  snap("Deal and opening flips", -1);
  let turn = 0, turns = 0;
  let finalTurns = null;
  while (finalTurns !== 0) {
    const move = takeTurn(turn, players, piles, bots[turn], ++turns > 30 * players.length);
    let text = "Bot " + "ABCDEF"[turn] + " " + move.text;
    if (finalTurns !== null) finalTurns--;
    else if (!players[turn].up.includes(false)) {
      finalTurns = players.length - 1;
      text += ". All 8 are up, so everyone else gets one last turn";
    }
    snap(text, turn, move.brain);
    turn = (turn + 1) % players.length;
  }
  players.forEach((p) => p.up.fill(true));
  snap("Remaining cards are flipped and scored", -1);
  return players.map((p) => score(p.cards));
}
function runGeneration(...args) {
  const steps = generation(...args);
  let step;
  while (!(step = steps.next()).done);
  return step.value;
}
function* generation(pop, rounds, gen, seats, teach = 0) {
  const stats = pop.map(() => ({ diff: 0, total: 0, wins: 0, games: 0 }));
  const random = mulberry32(gen + 1);
  for (let h = 0; h < rounds; h++) {
    const order = shuffle(pop.map((_, i) => i), Math.floor(random() * 1e9));
    for (let t = 0; t < order.length; t += seats) {
      const table = Array.from({ length: seats }, (_, k) => order[(t + k) % order.length]);
      for (let r = 0; r < seats; r++) {
        const seated = table.map((_, k) => table[(k + r) % seats]);
        const scores = playHole(gen * 100000 + h * 100 + t, seated.map((i) => pop[i]));
        const best = Math.min(...scores);
        const sum = scores.reduce((a, b) => a + b, 0);
        seated.forEach((i, k) => {
          const s = stats[i];
          s.games++;
          s.total += scores[k];
          s.diff += scores[k] - (sum - scores[k]) / (seats - 1);
          if (scores[k] === best) s.wins += 1 / scores.filter((x) => x === best).length;
        });
      }
    }
    yield (h + 1) / rounds / (teach ? 2 : 1);
  }
  const ranked = pop.map((bot, i) => ({ ...bot, diff: stats[i].diff / stats[i].games, avg: stats[i].total / stats[i].games, win: stats[i].wins / stats[i].games, games: stats[i].games }));
  for (let i = 0; i < ranked.length; i++) {
    const bot = ranked[i];
    const taught = teach ? duel(bot, BENCH, seats, gen * 100000 + 50000, Math.max(1, Math.round(rounds / seats))).diff : 0;
    ranked[i] = { ...bot, fitness: (1 - teach) * bot.diff + teach * taught };
    if (teach) yield 0.5 + (i + 1) / ranked.length / 2;
  }
  return ranked.sort((a, b) => a.fitness - b.fitness);
}
const gauss = (random) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
function firstGeneration(size, random) {
  return Array.from({ length: size }, (_, i) => ({ id: i + 1, parent: null, same: random() < 0.5, w: Array.from({ length: SIZE }, () => gauss(random) * 0.5) }));
}
function imitate(seed, holes, epochs, seats = 2, mix = false) {
  const sizes = mulberry32(seed + 1);
  const data = [];
  const teacher = { ...BENCH, record: data };
  for (let h = 0; h < holes; h++) playHole(seed + 5000000 + h, Array(tableSize(seats, mix, sizes)).fill(teacher));
  const random = mulberry32(seed);
  const w = Array.from({ length: SIZE }, () => gauss(random) * 0.1);
  const test = data.splice(0, Math.floor(data.length / 10));
  const base = (IN + 1) * HID;
  for (let epoch = 0; epoch < epochs; epoch++) {
    const rate = 0.03 / (1 + epoch / 4);
    for (let n = data.length - 1; n >= 0; n--) {
      const m = Math.floor(random() * (n + 1));
      [data[n], data[m]] = [data[m], data[n]];
      const { x, legal, a } = data[n];
      const { hidden, probs } = think(w, x, legal);
      const blame = Array(HID).fill(0);
      for (const o of legal) {
        const error = probs[o] - (o === a ? 1 : 0);
        const start = base + o * (HID + 1);
        for (let j = 0; j < HID; j++) {
          blame[j] += error * w[start + j];
          w[start + j] -= rate * error * hidden[j];
        }
        w[start + HID] -= rate * error;
      }
      for (let j = 0; j < HID; j++) {
        const step = rate * blame[j] * (1 - hidden[j] * hidden[j]);
        const start = j * (IN + 1);
        for (let i = 0; i < IN; i++) if (x[i]) w[start + i] -= step * x[i];
        w[start + IN] -= step;
      }
    }
  }
  const accuracy = (100 * test.filter((d) => think(w, d.x, d.legal).action === d.a).length) / test.length;
  return { w, accuracy };
}
function seeded(w, size, random, sigma = 0.05) {
  return Array.from({ length: size }, (_, i) => ({ id: i + 1, parent: null, same: false, sigma, w: i ? w.map((v) => (random() < 0.1 ? v + gauss(random) * 0.05 : v)) : w }));
}
function breed(ranked, rate, random, nextId, sigma = 0.3) {
  const keep = ranked.slice(0, Math.ceil(ranked.length / 4)).map(({ id, parent, same, w, sigma: s = sigma }) => ({ id, parent, same, w, sigma: s }));
  const pick = () => keep[Math.floor(random() * keep.length)];
  const kids = Array.from({ length: ranked.length - keep.length }, (_, n) => {
    const mom = pick(), dad = pick();
    const own = Math.max(0.005, Math.min(0.3, mom.sigma * Math.exp(0.2 * gauss(random))));
    const w = mom.w.map((v, i) => {
      const node = i < (IN + 1) * HID ? Math.floor(i / (IN + 1)) : HID + Math.floor((i - (IN + 1) * HID) / (HID + 1));
      const gene = node % 2 ? dad.w[i] : v;
      return random() < rate ? gene + gauss(random) * own : gene;
    });
    return { id: nextId + n, parent: mom.id, sigma: own, same: random() < rate / 4 ? !mom.same : mom.same, w };
  });
  return keep.concat(kids);
}
function duel(bot, rival, seats, base, deals) {
  let wins = 0, diff = 0;
  for (let h = 0; h < deals; h++)
    for (let seat = 0; seat < seats; seat++) {
      const table = Array(seats).fill(rival);
      table[seat] = bot;
      const scores = playHole(base + h, table);
      const mine = scores[seat];
      const best = Math.min(...scores);
      if (mine === best) wins += 1 / scores.filter((s) => s === best).length;
      diff += mine - (scores.reduce((a, b) => a + b, 0) - mine) / (seats - 1);
    }
  return { win: (100 * wins) / (deals * seats), diff: diff / (deals * seats) };
}
const benchmark = (bot, seats = 2, holes = 1200, rival = BENCH) => duel(bot, rival, seats, 9000000, Math.floor(holes / seats)).win;
const tableSize = (seats, mix, random) => (mix ? 2 + Math.floor(random() * (seats - 1)) : seats);
function createLearner(w, seed = 7) {
  const zeros = (n) => Array(n).fill(0);
  return { w: [...w], value: zeros(IN + 1 + (w.length > SIZE ? EXTRA : 0)), m: zeros(w.length), v: zeros(w.length), steps: 0, holes: 0, random: mulberry32(seed) };
}
const predict = (value, x) => {
  let s = value[IN];
  for (let i = 0; i < IN; i++) s += value[i] * x[i];
  for (let i = IN + 1; i < value.length; i++) s += value[i] * x[i - 1];
  return s;
};
function reinforce(L, holes, seats, rate = 0.0005, mix = false, o = {}) {
  const { passes = 3, batch: size = 256, clip = 0.2, entropy: bonus = 0.01, valueLr = 0.0005, decay = 0, optimizer = "adam", momentum = 0.9, beta2 = 0.999, pastShare = 0, botShare = 0, reward: goal = "margin" } = o;
  const data = [];
  let total = 0;
  for (let h = 0; h < holes; h++) {
    const record = [];
    const bot = { same: false, w: L.w, record, random: L.random };
    const n = tableSize(seats, mix, L.random);
    const hand = botShare && L.random() < botShare ? BENCH : null;
    const past = hand || (L.pool?.length && L.random() < pastShare ? { same: false, w: L.pool[Math.floor(L.random() * L.pool.length)], record: [], random: L.random } : null);
    const bots = Array(n).fill(past || bot);
    if (past) bots[h % n] = bot;
    const scores = playHole(20000000 + L.holes++, bots);
    const sum = scores.reduce((a, b) => a + b, 0);
    total += sum / n;
    for (const d of record) {
      const low = Math.min(...scores);
      d.reward = goal === "win" ? (scores[d.seat] === low ? 1 / scores.filter((s) => s === low).length : 0) - 1 / n : ((sum - scores[d.seat]) / (n - 1) - scores[d.seat]) / 20;
      data.push(d);
    }
  }
  let mean = 0, square = 0;
  for (const d of data) {
    d.adv = d.reward - predict(L.value, d.x);
    mean += d.adv / data.length;
  }
  for (const d of data) square += (d.adv - mean) ** 2 / data.length;
  for (const d of data) d.adv = (d.adv - mean) / (Math.sqrt(square) + 1e-6);
  const base = (IN + 1) * HID;
  for (let epoch = 0; epoch < passes; epoch++) {
    for (let n = data.length - 1; n > 0; n--) {
      const k = Math.floor(L.random() * (n + 1));
      [data[n], data[k]] = [data[k], data[n]];
    }
    for (let from = 0; from < data.length; from += size) {
      const batch = data.slice(from, from + size);
      const grad = new Float64Array(L.w.length);
      for (const { x, legal, a, p, adv, reward } of batch) {
        const miss = reward - predict(L.value, x);
        for (let i = 0; i < IN; i++) if (x[i]) L.value[i] += valueLr * miss * x[i];
        L.value[IN] += valueLr * miss;
        for (let i = IN + 1; i < L.value.length; i++) L.value[i] += valueLr * miss * x[i - 1];
        const { hidden, probs, on } = think(L.w, x, legal);
        const ratio = probs[a] / p;
        const push = (adv > 0 ? ratio < 1 + clip : ratio > 1 - clip) ? adv * ratio : 0;
        const entropy = -legal.reduce((s, o) => s + probs[o] * Math.log(probs[o] + 1e-9), 0);
        const blame = Array(HID).fill(0);
        for (const o of legal) {
          const error = push * (probs[o] - (o === a ? 1 : 0)) + bonus * probs[o] * (Math.log(probs[o] + 1e-9) + entropy);
          const start = base + o * (HID + 1);
          for (let j = 0; j < HID; j++) {
            blame[j] += error * L.w[start + j];
            grad[start + j] += error * hidden[j];
          }
          grad[start + HID] += error;
        }
        for (let j = 0; j < HID; j++) {
          const d = blame[j] * (1 - hidden[j] * hidden[j]);
          const start = j * (IN + 1);
          for (const i of on) grad[start + i] += d * x[i];
          grad[start + IN] += d;
          if (L.w.length > SIZE) for (let i = 0; i < EXTRA; i++) grad[SIZE + j * EXTRA + i] += d * x[IN + i];
        }
      }
      L.steps++;
      const c1 = 1 - momentum ** L.steps, c2 = 1 - beta2 ** L.steps;
      for (let i = 0; i < L.w.length; i++) {
        const g = grad[i] / batch.length;
        L.m[i] = momentum * L.m[i] + (optimizer === "adam" ? 1 - momentum : 1) * g;
        L.v[i] = beta2 * L.v[i] + (1 - beta2) * g * g;
        const scale = Math.sqrt(L.v[i] / c2) + 1e-8;
        const step = { adam: L.m[i] / c1 / scale, rmsprop: g / scale, momentum: L.m[i], sgd: g }[optimizer];
        L.w[i] -= rate * (decay * L.w[i] + step);
      }
    }
  }
  return total / holes;
}
const api = { EXTRA, SIZE, STYLES, forward, generation, takeTurn, tableSize, createLearner, reinforce, GROUPS, IN, HID, BENCH, benchmark, duel, imitate, seeded, makeDeck, mulberry32, shuffle, score, playHole, runGeneration, firstGeneration, breed };
if (typeof module !== "undefined") module.exports = api;
else window.Golf = api;
})();
