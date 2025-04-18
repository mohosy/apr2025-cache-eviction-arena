const capEl = document.getElementById("capacity");
const keyspaceEl = document.getElementById("keyspace");
const biasEl = document.getElementById("bias");
const lruEl = document.getElementById("lru");
const lfuEl = document.getElementById("lfu");
const fifoEl = document.getElementById("fifo");
const traceEl = document.getElementById("trace");
const canvas = document.getElementById("chart");
const ctx = canvas.getContext("2d");

let state;

function init() {
  state = {
    lru: { map: new Map(), hits: 0, req: 0 },
    lfu: { map: new Map(), freq: new Map(), hits: 0, req: 0 },
    fifo: { map: new Map(), order: [], hits: 0, req: 0 },
    history: []
  };
  traceEl.innerHTML = "";
  refreshUI();
}

function nextKey() {
  const keyspace = Number(keyspaceEl.value);
  const hotSize = Math.max(1, Math.floor(keyspace * 0.2));
  const bias = Number(biasEl.value) / 100;

  if (Math.random() < bias) return 1 + Math.floor(Math.random() * hotSize);
  return 1 + Math.floor(Math.random() * keyspace);
}

function runLRU(k, cap) {
  const s = state.lru;
  s.req += 1;
  if (s.map.has(k)) {
    s.hits += 1;
    const v = s.map.get(k);
    s.map.delete(k);
    s.map.set(k, v);
    return;
  }
  if (s.map.size >= cap) {
    const oldest = s.map.keys().next().value;
    s.map.delete(oldest);
  }
  s.map.set(k, true);
}

function runLFU(k, cap) {
  const s = state.lfu;
  s.req += 1;
  if (s.map.has(k)) {
    s.hits += 1;
    s.freq.set(k, (s.freq.get(k) || 0) + 1);
    return;
  }

  if (s.map.size >= cap) {
    let victim = null;
    let best = Infinity;
    s.map.forEach((_, key) => {
      const f = s.freq.get(key) || 0;
      if (f < best) {
        best = f;
        victim = key;
      }
    });
    s.map.delete(victim);
    s.freq.delete(victim);
  }

  s.map.set(k, true);
  s.freq.set(k, 1);
}

function runFIFO(k, cap) {
  const s = state.fifo;
  s.req += 1;
  if (s.map.has(k)) {
    s.hits += 1;
    return;
  }

  if (s.map.size >= cap) {
    const victim = s.order.shift();
    s.map.delete(victim);
  }

  s.map.set(k, true);
  s.order.push(k);
}

function run(n) {
  const cap = Number(capEl.value);
  for (let i = 0; i < n; i += 1) {
    const key = nextKey();
    runLRU(key, cap);
    runLFU(key, cap);
    runFIFO(key, cap);

    const lruRate = state.lru.hits / Math.max(state.lru.req, 1);
    const lfuRate = state.lfu.hits / Math.max(state.lfu.req, 1);
    const fifoRate = state.fifo.hits / Math.max(state.fifo.req, 1);
    state.history.push({ lruRate, lfuRate, fifoRate });
    if (state.history.length > 200) state.history.shift();

    const li = document.createElement("li");
    li.textContent = `key ${key} | LRU ${pct(lruRate)} | LFU ${pct(lfuRate)} | FIFO ${pct(fifoRate)}`;
    traceEl.prepend(li);
    if (traceEl.children.length > 25) traceEl.removeChild(traceEl.lastChild);
  }
  refreshUI();
}

function pct(v) {
  return `${(v * 100).toFixed(2)}%`;
}

function refreshUI() {
  lruEl.textContent = pct(state.lru.hits / Math.max(state.lru.req, 1));
  lfuEl.textContent = pct(state.lfu.hits / Math.max(state.lfu.req, 1));
  fifoEl.textContent = pct(state.fifo.hits / Math.max(state.fifo.req, 1));
  draw();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#151b0f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const pad = 26;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.strokeStyle = "#4b5534";
  ctx.strokeRect(pad, pad, w, h);

  if (!state.history.length) return;

  plot(state.history.map((x) => x.lruRate), "#8fd3ff");
  plot(state.history.map((x) => x.lfuRate), "#ffd184");
  plot(state.history.map((x) => x.fifoRate), "#a9f08f");

  function plot(series, color) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    series.forEach((v, i) => {
      const x = pad + (w * i) / Math.max(series.length - 1, 1);
      const y = pad + h * (1 - v);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

document.getElementById("run100").addEventListener("click", () => run(100));
document.getElementById("run1k").addEventListener("click", () => run(1000));
document.getElementById("reset").addEventListener("click", init);

init();
