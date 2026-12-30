const { useState, useEffect, useMemo } = React;
const html = htm.bind(React.createElement);
const G = window.Golf;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

function Line({ title, series, mark, labels }) {
  const all = series.flatMap((s) => s.data).concat(mark ?? []);
  const n = Math.max(0, ...series.map((s) => s.data.length));
  if (!n) return null;
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const x = (i, len) => 8 + (len > 1 ? (i / (len - 1)) * 284 : 142);
  const y = (v) => 108 - ((v - lo) / span) * 100;
  return html`<div class="card"><h3>${title}</h3>
    <svg viewBox="0 0 300 116">${mark !== undefined && html`<line x1="8" x2="292" y1=${y(mark)} y2=${y(mark)} stroke="currentColor" stroke-dasharray="3 4" />`}
    ${series.map((s, k) => html`<g key=${k} class=${"c" + (k % 6)}><polyline points=${s.data.map((v, i) => x(i, s.data.length) + "," + y(v)).join(" ")} />
      ${s.data.map((v, i) => html`<circle key=${i} cx=${x(i, s.data.length)} cy=${y(v)} r="2"><title>${s.name}, ${labels ? "card " + labels[i] : "point " + (i + 1)}: ${v.toFixed(2)}</title></circle>`)}</g>`)}</svg>
    <small>${series.map((s, k) => s.data.length ? html`<span key=${k} class=${"t" + (k % 6)}>${s.name}: ${s.data.at(-1).toFixed(2)} · </span>` : null)} range ${lo.toFixed(1)} to ${hi.toFixed(1)}</small></div>`;
}

function Bars({ title, labels, values }) {
  const max = Math.max(1, ...values);
  return html`<div class="card"><h3>${title}</h3><div class="bars">${values.map((v, i) => html`<div key=${i}><small>${v}</small><i style=${{ height: (v / max) * 90 + "px" }}></i><small>${labels[i]}</small></div>`)}</div></div>`;
}

function Net({ w, brain }) {
  const names = [...Array(8).keys()].map((i) => "Replace " + (i + 1)).concat([...Array(8).keys()].map((i) => "Flip " + (i + 1)), "Draw", "Discard drawn");
  const hy = (j) => 10 + j * 11.5, oy = (o) => 12 + o * 20, gy = (g) => 45 + g * 75;
  const edge = (key, x1, y1, x2, y2, v, max) => html`<line key=${key} x1=${x1} y1=${y1} x2=${x2} y2=${y2} class=${v > 0 ? "c0" : "c1"} style=${{ strokeWidth: (Math.abs(v) / max) * 3, opacity: Math.abs(v) / max }} />`;
  let start = 0;
  const groups = G.GROUPS.map(([name, size]) => {
    const links = [...Array(G.HID).keys()].map((j) => mean(w.slice(j * (G.IN + 1) + start, j * (G.IN + 1) + start + size)));
    start += size;
    return { name, links };
  });
  const gmax = Math.max(...groups.flatMap((g) => g.links.map(Math.abs)));
  const base = (G.IN + 1) * G.HID;
  const out = names.map((_, o) => w.slice(base + o * (G.HID + 1), base + o * (G.HID + 1) + G.HID));
  const omax = Math.max(...out.flat().map(Math.abs));
  return html`<svg viewBox="0 0 400 375">
    ${groups.map((g, i) => g.links.map((v, j) => edge(i + "-" + j, 90, gy(i), 190, hy(j), v, gmax)))}
    ${out.map((row, o) => (o < 8 || o > 15) && row.map((v, j) => edge("o" + o + j, 190, hy(j), 310, oy(o), v, omax)))}
    ${groups.map((g, i) => html`<text key=${i} x="86" y=${gy(i) + 4} text-anchor="end">${g.name}</text>`)}
    ${[...Array(G.HID).keys()].map((j) => { const a = brain ? brain.hidden[j] : 0; return html`<circle key=${j} cx="190" cy=${hy(j)} r="5" class=${a > 0 ? "c0" : "c1"} style=${{ fillOpacity: 0.1 + 0.9 * Math.abs(a) }}><title>${a.toFixed(2)}</title></circle>`; })}
    ${names.map((n, o) => { if (o >= 8 && o < 16) return null; const p = brain ? brain.probs[o] : 0; return html`<g key=${o}><circle cx="310" cy=${oy(o)} r="7" class="c0" style=${{ fillOpacity: 0.05 + 0.95 * p }} /><text x="322" y=${oy(o) + 4}>${n} ${p ? (100 * p).toFixed(0) + "%" : ""}</text></g>`; })}
  </svg>`;
}

function Replay({ run }) {
  const [size, setSize] = useState(2);
  const [types, setTypes] = useState(["net", "hand", ...Array(10).fill("net")]);
  const [seed, setSeed] = useState(1);
  const [at, setAt] = useState(0);
  const [reveal, setReveal] = useState(false);
  const champ = useMemo(() => (run.best ? run.best : G.firstGeneration(1, G.mulberry32(1))[0]), [run.best]);
  const bots = types.slice(0, size).map((t) => (t === "net" ? champ : G.BENCH));
  const log = [];
  const final = G.playHole(seed, bots, log);
  const k = Math.min(at, log.length - 1);
  const s = log[k];
  const brain = s.brain && s.brain.at(-1);
  return html`<div>
    <div class="row"><label>Players <input type="number" min="2" max="12" value=${size} onChange=${(e) => { setSize(Math.max(2, Math.min(12, Number(e.target.value)))); setAt(0); }} /></label>
      ${bots.map((_, n) => html`<label key=${n}>${"ABCDEFGHIJKL"[n]} <select value=${types[n]} onChange=${(e) => { setTypes(types.map((t, i) => (i === n ? e.target.value : t))); setAt(0); }}><option value="net">Champion network</option><option value="hand">Hand-built bot</option></select></label>`)}
      <label>Deal seed <input type="number" value=${seed} onChange=${(e) => { setSeed(Number(e.target.value)); setAt(0); }} /></label></div>
    <div class="row"><button onClick=${() => setAt(Math.max(0, k - 1))}>Back</button><button onClick=${() => setAt(k + 1)}>Next</button><label><input type="checkbox" checked=${reveal} onChange=${(e) => setReveal(e.target.checked)} /> Show hidden cards</label><span>Step ${k + 1} of ${log.length}</span></div>
    <input class="wide" type="range" min="0" max=${log.length - 1} value=${k} onChange=${(e) => setAt(Number(e.target.value))} />
    <p class="card">${s.text}</p>
    <div class="grid">${s.players.map((p, n) => html`<div class=${"card" + (s.turn === n ? " active" : "")} key=${n}><h3>${"ABCDEFGHIJKL"[n]} · showing ${G.score(p.cards, p.up)}</h3>
      <div class="hand">${p.cards.map((c, i) => { const heat = s.turn === n && brain ? brain.probs[i] + brain.probs[i + 8] : 0; return html`<b key=${i} class=${p.up[i] ? "" : "down"} style=${{ background: "rgba(230,120,40," + heat + ")" }}>${p.up[i] || reveal ? c : "?"}</b>`; })}</div></div>`)}</div>
    <p>Deck: ${s.deck} · Discard (top first): ${[...s.discard].reverse().join(", ")}</p>
    <div class="card"><h3>Champion’s brain ${brain ? "while holding " + brain.card + " (heat on the cards shows where it wants to act)" : "(lights up on a network bot’s turn)"}</h3><${Net} w=${champ.w} brain=${brain} /></div>
    <p>Final: ${final.map((f, n) => "ABCDEFGHIJKL"[n] + " " + f).join(", ")}</p></div>`;
}

const VALUES = [-5, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
function inputName(i) {
  if (i < 120) return "card " + (Math.floor(i / 15) + 1) + (i % 15 ? " is " + VALUES[(i % 15) - 1] : " hidden");
  if (i < 134) return "holding " + VALUES[i - 120];
  if (i < 148) return "next player shows " + VALUES[i - 134];
  if (i === 148) return "next player’s hidden cards";
  if (i < 163) return "unseen " + VALUES[i - 149] + "s";
  return ["deciding on a drawn card", "my score", "best opponent score", "player count"][i - 163];
}
const outputName = (o) => (o < 8 ? "replace card " + (o + 1) : o === 16 ? "draw" : o === 17 ? "discard drawn" : "unused");
function analyze(bot, seats) {
  const tally = VALUES.map(() => ({ take: [0, 0], keep: [0, 0], match: [0, 0] }));
  for (let h = 0; h < 600; h++) {
    const log = [];
    G.playHole(30000000 + h, Array(seats).fill(bot), log);
    for (let k = 1; k < log.length; k++) {
      const s = log[k];
      for (const d of s.brain || []) {
        const p = log[k - 1].players[s.turn];
        const match = p.cards.some((c, i) => p.up[i] && c === d.card && !(p.up[(i + 4) % 8] && p.cards[(i + 4) % 8] === c));
        const row = tally[VALUES.indexOf(d.card)];
        const cell = match ? row.match : d.phase ? row.keep : row.take;
        cell[0] += d.action < 8 ? 1 : 0;
        cell[1]++;
      }
    }
  }
  return tally;
}
function Strategy({ run, setRun, seats }) {
  const [tally, setTally] = useState(null);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  if (!run.best) return html`<div><p>Imitate or train first, or paste a saved model here.</p><textarea value=${text} onChange=${(e) => setText(e.target.value)}></textarea><button onClick=${() => load()}>Load model</button><p>${note}</p></div>`;
  const w = run.best.w;
  const pct = ([a, b]) => (b ? Math.round((100 * a) / b) + "% of " + b : "not seen");
  const neurons = [...Array(G.HID).keys()].map((j) => {
    const top = w.slice(j * (G.IN + 1), j * (G.IN + 1) + G.IN).map((v, i) => [v, i]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 3);
    const outs = [...Array(18).keys()].map((o) => [w[(G.IN + 1) * G.HID + o * (G.HID + 1) + j], o]).filter(([, o]) => o < 8 || o > 15).sort((a, b) => b[0] - a[0]);
    return { top, out: outs[0] };
  });
  function load() {
    try {
      const m = JSON.parse(text);
      if (m.w.length !== G.SIZE && m.w.length !== G.SIZE + G.HID * G.EXTRA) throw new Error();
      setRun({ pop: null, history: [], best: { id: "loaded", parent: null, same: !!m.same, w: m.w } });
      setNote("Model loaded.");
    } catch {
      setNote("That text is not a saved model.");
    }
  }
  const save = () => {
    const json = JSON.stringify({ same: run.best.same, w: w.map((v) => Number(v.toFixed(4))) });
    setText(json);
    navigator.clipboard?.writeText(json).then(() => setNote("Copied. Paste it into a text file to keep it."), () => setNote("Select the text below and copy it."));
  };
  return html`<div>
    <div class="row"><button onClick=${() => setTally(analyze(run.best, seats))}>Analyze behavior (600 holes, ${seats} players)</button></div>
    ${tally && html`<div class="scroll"><table><thead><tr><th>Card</th><th>Takes discard (no match)</th><th>Keeps draw (no match)</th><th>Uses it when it matches</th></tr></thead><tbody>${VALUES.map((v, i) => html`<tr key=${v}><td>${v}</td><td>${pct(tally[i].take)}</td><td>${pct(tally[i].keep)}</td><td>${pct(tally[i].match)}</td></tr>`)}</tbody></table></div>`}
    <h3>What each neuron listens to most</h3>
    ${neurons.map((n, j) => html`<div key=${j}><small>Neuron ${j + 1}: ${n.top.map(([v, i]) => inputName(i) + " (" + v.toFixed(2) + ")").join(", ")} → pushes most toward ${outputName(n.out[1])}</small></div>`)}
    <h3>Save or load</h3><div class="row"><button onClick=${save}>Export model</button><button onClick=${load}>Load model</button><span>${note}</span></div>
    <textarea value=${text} onChange=${(e) => setText(e.target.value)}></textarea></div>`;
}
function newHole(bots, seed, open) {
  const deck = G.shuffle(G.makeDeck(), seed);
  const players = bots.map((b, n) => {
    const up = Array(8).fill(false);
    (n ? [0, b.same ? 4 : 1] : open).forEach((i) => (up[i] = true));
    return { cards: deck.splice(-8), up };
  });
  return { players, piles: { deck, discard: [deck.pop()], seed, reshuffles: 0 }, held: null, final: null, turns: 0, over: false, log: [] };
}
function endTurn(g, turn, bots) {
  if (g.final !== null) g.final--;
  else if (!g.players[turn].up.includes(false)) g.final = bots.length - 1;
  return g.final === 0;
}
function finishHuman(g, bots) {
  let done = endTurn(g, 0, bots);
  for (let n = 1; n < bots.length && !done; n++) {
    const move = G.takeTurn(n, g.players, g.piles, bots[n], ++g.turns > 30 * bots.length);
    g.log.unshift("Bot " + n + " " + move.text);
    done = endTurn(g, n, bots);
  }
  if (done) {
    g.over = true;
    g.players.forEach((p) => p.up.fill(true));
  }
}
function Play({ run }) {
  const [seats, setSeats] = useState(2);
  const [open, setOpen] = useState([]);
  const [g, setG] = useState(null);
  const [totals, setTotals] = useState([]);
  const [hole, setHole] = useState(0);
  const bots = useMemo(() => Array(seats).fill(run.best || { ...G.BENCH }), [seats, run.best]);
  const change = (fn) => {
    const next = structuredClone(g);
    fn(next);
    if (next.over && !g.over) {
      setTotals(next.players.map((p, n) => (totals[n] || 0) + G.score(p.cards)));
      setHole(hole + 1);
    }
    setG(next);
  };
  const draw = () => change((x) => {
    if (!x.piles.deck.length) {
      const top = x.piles.discard.pop();
      x.piles.deck = G.shuffle(x.piles.discard, x.piles.seed + ++x.piles.reshuffles);
      x.piles.discard = [top];
    }
    x.held = { card: x.piles.deck.pop(), drawn: true };
  });
  const place = (i) => change((x) => {
    const p = x.players[0];
    x.log.unshift("You put " + x.held.card + " on card " + (i + 1) + ", replacing " + p.cards[i]);
    x.piles.discard.push(p.cards[i]);
    p.cards[i] = x.held.card;
    p.up[i] = true;
    x.held = null;
    finishHuman(x, bots);
  });
  const toss = () => change((x) => {
    x.log.unshift("You discarded the drawn " + x.held.card);
    x.piles.discard.push(x.held.card);
    x.held = null;
    finishHuman(x, bots);
  });
  const flipOpen = (i) => {
    const picked = [...open, i];
    if (picked.length < 2) return setOpen(picked);
    setG(newHole(bots, Math.floor(Math.random() * 1e9), picked));
    setOpen([]);
  };
  const reset = () => { setG(null); setOpen([]); setTotals([]); setHole(0); };
  return html`<div>
    <div class="row"><label>Players <input type="number" min="2" max="12" value=${seats} onChange=${(e) => { setSeats(Math.max(2, Math.min(12, Number(e.target.value)))); reset(); }} /></label><span>Opponents: ${run.best ? "your trained network" : "hand-built bot (train a model to face it)"}</span><button onClick=${reset}>New match</button></div>
    <p>Holes played: ${hole}. Totals: ${totals.map((t, n) => (n ? "Bot " + n : "You") + " " + t).join(", ") || "none yet"}</p>
    ${!g ? html`<div class="card"><h3>Pick two cards to flip (${open.length}/2)</h3><div class="hand">${[...Array(8).keys()].map((i) => html`<button key=${i} disabled=${open.includes(i)} onClick=${() => flipOpen(i)}>?</button>`)}</div></div>` : html`<div>
      <div class="row">${g.over ? html`<button onClick=${() => setG(null)}>Next hole</button>` : g.held ? html`<b>Holding ${g.held.card}: click a card to replace it</b><button onClick=${g.held.drawn ? toss : () => change((x) => { x.piles.discard.push(x.held.card); x.held = null; })}>${g.held.drawn ? "Discard it" : "Put it back"}</button>` : html`<button onClick=${() => change((x) => (x.held = { card: x.piles.discard.pop(), drawn: false }))}>Take discard (${g.piles.discard.at(-1)})</button><button onClick=${draw}>Draw from deck</button>`}${g.final !== null && !g.over && html`<b>Last turn!</b>`}</div>
      <div class="grid">${g.players.map((p, n) => html`<div class="card" key=${n}><h3>${n ? "Bot " + n : "You"} · ${g.over ? "scored" : "showing"} ${G.score(p.cards, p.up)}</h3><div class="hand">${p.cards.map((c, i) => html`<button key=${i} disabled=${n > 0 || !g.held} class=${p.up[i] ? "" : "down"} onClick=${() => place(i)}>${p.up[i] ? c : "?"}</button>`)}</div></div>`)}</div>
      ${g.log.slice(0, 12).map((l, i) => html`<div key=${i}><small>${l}</small></div>`)}</div>`}</div>`;
}

function wants(w, x, legal) {
  const hidden = [];
  for (let j = 0; j < G.HID; j++) {
    const start = j * (G.IN + 1);
    let sum = w[start + G.IN];
    for (let i = 0; i < G.IN; i++) if (x[i]) sum += w[start + i] * x[i];
    if (w.length > G.SIZE) for (let i = 0; i < G.EXTRA; i++) sum += w[G.SIZE + j * G.EXTRA + i] * x[G.IN + i];
    hidden.push(Math.tanh(sum));
  }
  const out = legal.map((o) => {
    const start = (G.IN + 1) * G.HID + o * (G.HID + 1);
    return hidden.reduce((s, h, j) => s + h * w[start + j], w[start + G.HID]);
  });
  const top = Math.max(...out);
  const exp = out.map((v) => Math.exp(v - top));
  return exp[legal.indexOf(0)] / exp.reduce((a, b) => a + b, 0);
}
function samples(w) {
  const record = [];
  const bot = { same: false, w, record, random: G.mulberry32(5) };
  for (let h = 0; record.length < 300 && h < 100; h++) G.playHole(40000000 + h, [bot, bot]);
  return record.filter((d) => d.x[163] === 1).slice(0, 100);
}
function Meaning({ w }) {
  const maps = useMemo(() => {
    const data = samples(w);
    return [0, 4].map((slot) => [null, ...VALUES].map((there) => VALUES.map((_, hand) => mean(data.map(({ x, legal }) => {
      const y = [...x];
      for (let i = 0; i < 15; i++) y[slot * 15 + i] = 0;
      if (there === null) y[slot * 15] = 1;
      else y[slot * 15 + 1 + VALUES.indexOf(there)] = 1;
      for (let i = 0; i < 14; i++) y[120 + i] = +(i === hand);
      return wants(w, y, legal);
    })))));
  }, [w]);
  const groups = [["Is a card hidden", (i) => i < 120 && i % 15 === 0], ["Your card values", (i) => i < 120 && i % 15 > 0], ["Card in hand", (i) => i >= 120 && i < 134], ["Next player", (i) => i >= 134 && i < 149], ["Card counts", (i) => i >= 149 && i < 163], ["Scores and table", (i) => i >= 163]];
  const strength = groups.map(([, test]) => {
    const columns = [...Array(G.IN).keys()].filter(test);
    return Math.round(100 * mean(columns.map((i) => mean([...Array(G.HID).keys()].map((j) => Math.abs(w[j * (G.IN + 1) + i]))))));
  });
  const titles = ["How much it wants to replace card 1, by what card 1 is", "How much it wants to put the card on top of its partner, by what the partner below is"];
  return html`<div>${maps.map((map, m) => {
    const max = Math.max(...map.flat(), 0.001);
    return html`<div class="card scroll" key=${m}><h3>${titles[m]}</h3><small>Columns: card in hand. Darker means a stronger want.</small>
      <table><thead><tr><th></th>${VALUES.map((v) => html`<th key=${v}>${v}</th>`)}</tr></thead>
      <tbody>${map.map((row, r) => html`<tr key=${r}><th>${r ? VALUES[r - 1] : "hidden"}</th>${row.map((p, c) => html`<td key=${c} title=${(100 * p).toFixed(1) + "%"} style=${{ background: "rgba(40,160,90," + p / max + ")" }}>${Math.round(100 * p)}</td>`)}</tr>`)}</tbody></table></div>`;
  })}
    <${Bars} title="Average weight strength per input, by topic (×100)" labels=${groups.map((g) => g[0])} values=${strength} /></div>`;
}
function Race({ models }) {
  const runs = models.map((m) => ({ name: m.name, points: m.history.map((h, i) => [h.holes ?? i * 2000, h.bench[0]]) }));
  const all = runs.flatMap((r) => r.points);
  if (!all.length) return null;
  const end = Math.max(2000, ...all.map((p) => p[0])), top = Math.max(55, ...all.map((p) => p[1]));
  const at = ([h, v]) => [10 + (h / end) * 580, 210 - (v / top) * 200];
  return html`<div><h3>Race: 2-player win rate by holes played</h3><svg viewBox="0 0 600 220" width="100%">
    <line x1="10" x2="590" y1=${at([0, 50])[1]} y2=${at([0, 50])[1]} stroke="gray" stroke-dasharray="4" />
    ${runs.map((r, k) => html`<g key=${k} fill=${"hsl(" + k * 67 + " 70% 55%)"} stroke=${"hsl(" + k * 67 + " 70% 55%)"}><polyline fill="none" stroke-width="2" points=${r.points.map((p) => at(p).join()).join(" ")} />${r.points.length > 0 && html`<circle cx=${at(r.points.at(-1))[0]} cy=${at(r.points.at(-1))[1]} r="4" />`}</g>`)}
  </svg><small>Dashed line is 50%. Right edge is ${end} holes. ${runs.map((r, k) => html`<span key=${k} style=${{ color: "hsl(" + k * 67 + " 70% 55%)", marginRight: 12 }}>${r.name}</span>`)}</small></div>`;
}
function Wall({ w }) {
  const stuck = useMemo(() => {
    const record = [], random = G.mulberry32(3);
    for (let h = 0; h < 20; h++) G.playHole(h, [{ w, record, random }, { w, record, random }]);
    const total = Array(G.HID).fill(0);
    record.forEach((d) => G.forward(w, d.x).hidden.forEach((v, j) => (total[j] += Math.abs(v) > 0.99 ? 100 / record.length : 0)));
    return total;
  }, [w]);
  return html`<div><h3>Neuron wall: how often each neuron is stuck</h3><div style=${{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 4 }}>${stuck.map((s, j) => html`<div key=${j} title=${"Neuron " + (j + 1)} style=${{ background: "rgba(230,120,40," + s / 100 + ")", border: "1px solid gray", textAlign: "center", padding: 6 }}>${s.toFixed(0)}%</div>`)}</div><small>Share of sampled decisions where the output is beyond ±0.99. Drag the snapshot slider to watch it change.</small></div>`;
}
function Brain({ snaps }) {
  const [at, setAt] = useState(null);
  const [diff, setDiff] = useState(false);
  const [cell, setCell] = useState([0, 0]);
  const canvas = React.useRef(null);
  const i = at === null ? snaps.length - 1 : Math.min(at, snaps.length - 1);
  const snap = snaps[i];
  const index = cell[1] * (G.IN + 1) + cell[0];
  useEffect(() => {
    if (!snap) return;
    const c = canvas.current.getContext("2d");
    if (!c) return;
    const values = snap.w.slice(0, (G.IN + 1) * G.HID).map((v, n) => (diff ? v - (i ? snaps[i - 1].w[n] : v) : v));
    const max = values.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
    c.clearRect(0, 0, 668, 256);
    values.forEach((v, n) => {
      c.fillStyle = (v > 0 ? "rgba(40,160,90," : "rgba(230,120,40,") + Math.sqrt(Math.abs(v) / max) + ")";
      c.fillRect((n % (G.IN + 1)) * 4, Math.floor(n / (G.IN + 1)) * 8, 4, 8);
    });
  }, [snap, diff]);
  if (!snap) return html`<p>Imitate, then train, and snapshots of the champion’s brain will collect here.</p>`;
  const pick = (e) => {
    const box = e.target.getBoundingClientRect();
    setCell([Math.min(G.IN, Math.floor(((e.clientX - box.left) / box.width) * (G.IN + 1))), Math.min(G.HID - 1, Math.floor(((e.clientY - box.top) / box.height) * G.HID))]);
  };
  const moved = snaps.map((s, n) => (n && s.holes > snaps[n - 1].holes ? (2000 * Math.sqrt(s.w.reduce((t, v, k) => t + (v - snaps[n - 1].w[k]) ** 2, 0))) / (s.holes - snaps[n - 1].holes) : 0));
  return html`<div>
    
    <label class="wide">${snap.label} (snapshot ${i + 1} of ${snaps.length})<input type="range" min="0" max=${snaps.length - 1} value=${i} onChange=${(e) => setAt(Number(e.target.value) === snaps.length - 1 ? null : Number(e.target.value))} /></label>
    <${Meaning} w=${snap.w} />
    <${Wall} w=${snap.w} />
    <details><summary>Raw weights</summary><div class="row"><label><input type="checkbox" checked=${diff} onChange=${(e) => setDiff(e.target.checked)} /> Show only what changed since the previous snapshot</label></div><p><small>Each row is a neuron, each column an input. Green is positive, orange negative, stronger color means bigger. Tap a cell to follow that weight.</small></p>
    <canvas ref=${canvas} class="wide" width="668" height="256" onClick=${pick}></canvas>
    <${Line} title=${"Neuron " + (cell[1] + 1) + " × " + (cell[0] === G.IN ? "bias" : inputName(cell[0]))} series=${[{ name: "Weight", data: snaps.map((s) => s.w[index]) }]} /></details>
    <${Line} title="How far the whole brain moved per 2,000 holes" series=${[{ name: "Change", data: moved }]} /></div>`;
}
const SIZES = [2, 4, 6];
const botOf = (m) => ({ id: m.id, same: false, w: m.w });
const test = (w) => SIZES.map((n) => G.benchmark({ same: false, w }, n, 600));
function stored() {
  try {
    const saved = JSON.parse(localStorage.getItem("models"));
    if (saved) return saved.map((m) => ({ ...m, snaps: [{ label: "Saved", w: m.w, holes: m.holes }] }));
    const old = JSON.parse(localStorage.getItem("champion"));
    return old ? [{ id: 1, name: "Old champion", players: 4, mix: false, lr: 0.003, seed: 7, w: old.w, holes: 0, chunks: 0, sum: 0, history: [], snaps: [{ label: "Saved", w: old.w, holes: 0 }] }] : [];
  } catch {
    return [];
  }
}
const LOCAL = location.hostname === "localhost";
const send = (url, body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
function Archive({ models, request }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState([]);
  const load = () => fetch("/archived").then((r) => r.json()).then(setList).catch(() => {});
  useEffect(() => {
    if (open) load();
  }, [open, models.length]);
  return html`<details onToggle=${(e) => setOpen(e.target.open)}><summary>Archived models</summary>
    ${list.length === 0 && html`<small>Nothing archived.</small>`}
    ${list.map((m) => html`<div class="row" key=${m.id}><span>${m.name} (${m.holes} holes)</span><button onClick=${async () => { await request("/restore", { id: m.id }); load(); }}>Restore</button></div>`)}
  </details>`;
}
function Models({ models, setModels, selected, setSelected }) {
  const [form, setForm] = useState({ players: 4, mix: false, lr: 0.00025, seed: 7, opts: window.Options.DEFAULTS });
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [tick, setTick] = useState(0);
  const [behavior, setBehavior] = useState(null);
  const update = (id, patch) => setModels((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const [note, setNote] = useState("");
  const request = async (url, body) => {
    try {
      const { status } = await send(url, body);
      setNote({ 200: "Done.", 202: "Trainer started. The model appears after imitation.", 409: "That model is already training.", 429: "All CPU cores are busy. Stop a model first." }[status] || "The server refused that (" + status + ").");
      return status < 300;
    } catch {
      setNote("Could not reach server.js.");
      return false;
    }
  };
  const add = () => {
    if (LOCAL) return request("/models", form);
    setBusy(true);
    setTimeout(() => {
      const { players, mix, seed, lr } = form;
      const { w } = G.imitate(seed, Math.round(6000 / players), 12, players, mix);
      const id = Date.now();
      const name = (mix ? "2-" + players : players) + "p, lr " + lr + ", seed " + seed;
      setModels((ms) => [...ms, { ...form, id, name, w, holes: 0, chunks: 0, sum: 0, history: [{ bench: test(w), strokes: null }], snaps: [{ label: "After imitation", w, holes: 0 }] }]);
      setSelected(id);
      setBusy(false);
    }, 50);
  };
  useEffect(() => {
    const local = models.filter((m) => !m.disk);
    if (!running || !local.length) return;
    const timer = setTimeout(() => {
      const m = local[tick % local.length];
      const learner = m.learner || G.createLearner(m.w, m.seed + m.holes);
      const strokes = G.reinforce(learner, 200, m.players, m.lr, m.mix);
      const patch = { learner, w: [...learner.w], holes: m.holes + 200, chunks: m.chunks + 1, sum: m.sum + strokes };
      if (patch.chunks === 10) {
        patch.history = [...m.history, { bench: test(patch.w), strokes: patch.sum / 10 }];
        patch.snaps = [...m.snaps.slice(-99), { label: patch.holes + " holes", w: patch.w, holes: patch.holes }];
        patch.chunks = 0;
        patch.sum = 0;
      }
      update(m.id, patch);
      setTick(tick + 1);
    }, 40);
    return () => clearTimeout(timer);
  }, [running, tick]);
  const number = (key, label, step) => html`<label>${label} <input type="number" step=${step} value=${form[key]} onChange=${(e) => setForm({ ...form, [key]: Number(e.target.value) })} /></label>`;
  const lines = (pick) => models.map((m) => ({ name: m.name, data: m.history.map(pick).filter((v) => v !== null) }));
  return html`<div>
    <div class="card"><h3>New model</h3><div class="row">${number("players", "Players", 1)}${number("lr", "Learning rate", 0.001)}${number("seed", "Seed", 1)}
      <label><input type="checkbox" checked=${form.mix} onChange=${(e) => setForm({ ...form, mix: e.target.checked })} /> Mix 2 to Players</label>
      <button disabled=${busy || models.length >= 6 || form.players < 2 || form.players > 12} onClick=${add}>${busy ? "Studying the teacher…" : "Add model"}</button></div></div>
    <p>${note}</p>
    <div class="row"><button disabled=${!models.length} onClick=${() => setRunning(!running)}>${running ? "Pause training" : "Train all"}</button><button onClick=${() => setBehavior(models.map((m) => ({ name: m.name, tally: analyze(botOf(m), m.players) })))} disabled=${!models.length || running}>Compare behavior</button></div>
    ${LOCAL && html`<details><summary>All training settings</summary><div class="grid">${window.Options.LIST.map(([key, label, base, range, help]) => {
      const set = (v) => setForm({ ...form, opts: { ...form.opts, [key]: v } });
      return html`<div key=${key}><label>${label} ${typeof base === "boolean" ? html`<input type="checkbox" checked=${form.opts[key]} onChange=${(e) => set(e.target.checked)} />` : typeof base === "string" ? html`<select value=${form.opts[key]} onChange=${(e) => set(e.target.value)}>${range.map((r) => html`<option key=${r}>${r}</option>`)}</select>` : html`<input type="number" step="any" min=${range[0]} max=${range[1]} value=${form.opts[key]} onChange=${(e) => set(e.target.value)} />`}</label><details><summary aria-label="Help">(?)</summary><small>${help}</small></details></div>`;
    })}</div></details>`}
    ${LOCAL && html`<${Archive} models=${models} request=${request} />`}
    <${Race} models=${models} />
    <div class="grid">${models.map((m, k) => html`<div key=${m.id} class=${"card" + (m.id === selected ? " active" : "")}>
      <h3 class=${"t" + k}>${m.name}</h3><div>${m.holes} self-play holes</div><progress class="wide" value=${m.chunks} max="10"></progress>
      <small>Latest win rate at ${SIZES.join(" / ")} players: ${m.history.length ? m.history.at(-1).bench.map((v) => v.toFixed(1) + "%").join(" / ") : "not tested yet"}</small>
      ${m.history.at(-1)?.styles && html`<small>2-player win rate against other styles: rusher ${m.history.at(-1).styles.rusher.toFixed(1)}%, patient ${m.history.at(-1).styles.patient.toFixed(1)}%</small>`}
      <div class="row"><button onClick=${() => setSelected(m.id)}>Inspect</button><button onClick=${async () => { if (m.disk && !(confirm("Delete this model file for good?") && (await request("/delete", { id: m.id })))) return; setModels((ms) => ms.filter((x) => x.id !== m.id)); setRunning(false); }}>Delete</button>
      ${m.disk && LOCAL && !m.running && html`<button onClick=${async () => { if (!(await request("/archive", { id: m.id }))) setModels((ms) => ms.filter((x) => x.id !== m.id)); }}>Archive</button>`}
      ${m.disk && LOCAL && html`<button onClick=${() => (m.running ? request("/stop", { id: m.id }) : request("/models", { players: m.players, lr: m.lr, seed: m.seed, mix: m.mix, opts: m.opts }))}>${m.running ? "Stop" : "Resume"}</button>`}</div></div>`)}</div>
    <div class="grid">${SIZES.map((n, i) => html`<${Line} key=${n} title=${"Win rate vs. hand-built bots, " + n + " players (%)"} mark=${100 / n} series=${lines((h) => h.bench[i])} />`)}
      <${Line} title="Self-play strokes per hole" series=${lines((h) => h.strokes)} />
      ${behavior && ["take", "keep", "match"].map((key) => html`<${Line} key=${key} labels=${VALUES} title=${{ take: "Takes the discard, no match (%)", keep: "Keeps a drawn card, no match (%)", match: "Uses a matching card (%)" }[key]} series=${behavior.map((b) => ({ name: b.name, data: b.tally.map((t) => (t[key][1] ? (100 * t[key][0]) / t[key][1] : 0)) }))} />`)}</div></div>`;
}
function App() {
  const [tab, setTab] = useState("Models");
  const [models, setModels] = useState(stored);
  const [selected, setSelected] = useState(() => models[0]?.id);
  const model = models.find((m) => m.id === selected) || models[0];
  const run = useMemo(() => ({ best: model ? botOf(model) : null }), [model?.id, model?.w]);
  const stamp = models.map((m) => m.id + ":" + m.history.length).join();
  useEffect(() => {
    try {
      localStorage.setItem("models", JSON.stringify(models.map(({ learner, snaps, ...m }) => m)));
    } catch {}
  }, [stamp]);
  const [every, setEvery] = useState(5);
  const known = React.useRef(new Map());
  useEffect(() => {
    if (location.hostname !== "localhost") return;
    const get = async (url) => (await fetch(url)).json();
    let busy = false;
    const sync = async () => {
      if (busy) return;
      busy = true;
      try {
        const list = await get("/models");
        const fresh = await Promise.all(list.filter((s) => known.current.get(s.id) !== s.holes).map((s) => get("/models/" + s.id)));
        fresh.forEach((f) => known.current.set(f.id, f.holes));
        [...known.current.keys()].filter((id) => !list.some((s) => s.id === id)).forEach((id) => known.current.delete(id));
        setModels((ms) => {
          const byId = new Map(ms.map((m) => [m.id, m]));
          fresh.forEach((f) => {
            const snaps = [...(byId.get(f.id)?.snaps || []).slice(-99), { label: f.holes + " holes", w: f.w, holes: f.holes }];
            byId.set(f.id, { ...f, disk: true, chunks: 0, sum: 0, snaps });
          });
          list.forEach(({ id, running }) => {
            const m = byId.get(id);
            if (m && m.running !== running) byId.set(id, { ...m, running });
          });
          const onDisk = new Set(list.map((s) => s.id));
          const next = [...byId.values()].filter((m) => !m.disk || onDisk.has(m.id));
          return next.length === ms.length && next.every((m, i) => m === ms[i]) ? ms : next;
        });
      } catch {}
      busy = false;
    };
    sync();
    const timer = setInterval(sync, every * 1000);
    return () => clearInterval(timer);
  }, [every]);
  const load = ({ best }) => {
    const id = Date.now();
    setModels((ms) => [...ms, { id, name: "Loaded " + (ms.length + 1), players: 4, mix: false, lr: 0.003, seed: 7, w: best.w, holes: 0, chunks: 0, sum: 0, history: [], snaps: [{ label: "Loaded", w: best.w, holes: 0 }] }]);
    setSelected(id);
  };
  return html`<main><h1>Play Nine Model Lab</h1>
    <div class="row">${["Models", "Watch it think", "Play", "Strategy", "Brain"].map((t) => html`<button key=${t} class=${tab === t ? "on" : ""} onClick=${() => setTab(t)}>${t}</button>`)}</div>
    ${LOCAL && html`<div class="row"><label>Check the server every <input type="number" min="1" value=${every} onChange=${(e) => setEvery(Math.max(1, Number(e.target.value) || 5))} /> seconds</label></div>`}
    ${tab !== "Models" && models.length > 0 && html`<div class="row"><label>Model <select value=${model.id} onChange=${(e) => setSelected(Number(e.target.value))}>${models.map((m) => html`<option key=${m.id} value=${m.id}>${m.name}</option>`)}</select></label></div>`}
    <div hidden=${tab !== "Models"}><${Models} models=${models} setModels=${setModels} selected=${model?.id} setSelected=${setSelected} /></div>
    ${tab === "Watch it think" && html`<${Replay} run=${run} />`}
    <div hidden=${tab !== "Play"}><${Play} run=${run} /></div>
    ${tab === "Strategy" && html`<${Strategy} key=${model?.id} run=${run} setRun=${load} seats=${model?.players || 4} />`}
    ${tab === "Brain" && html`<${Brain} key=${model?.id} snaps=${model?.snaps || []} />`}</main>`;
}
ReactDOM.createRoot(document.getElementById("root")).render(html`<${App} />`);
