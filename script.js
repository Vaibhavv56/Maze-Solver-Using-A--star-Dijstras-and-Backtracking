let rows = 15;
let cols = 15;
let gridData = [];
let running = false;
let cancelFlag = false;
let isMouseDown = false;
let drawMode = null;
let dragging = null;
let mazeMode = "preset";
let speedMode = "medium";
let runHistory = {};
let distRows = {};
let startPos = [0, 0];
let endPos = [rows - 1, cols - 1];

const SPEED_DELAY = { slow: 220, medium: 110, fast: 45 };
const DEFAULT_MAZE = [
  [0,0,0,1,0,0,0,1,0,0,0,0,1,0,0],
  [1,1,0,1,0,1,0,1,0,1,1,0,1,0,0],
  [0,0,0,0,0,1,0,0,0,1,0,0,0,1,0],
  [0,1,1,1,0,1,1,1,0,1,0,1,0,1,0],
  [0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
  [1,1,0,1,1,1,0,1,1,1,0,1,1,1,0],
  [0,0,0,0,0,1,0,0,0,1,0,0,0,1,0],
  [0,1,1,1,0,1,0,1,0,1,1,1,0,1,0],
  [0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],
  [0,1,0,1,0,1,1,1,1,1,0,1,1,1,0],
  [0,1,0,0,0,0,0,0,0,1,0,0,0,0,0],
  [0,1,1,1,1,1,1,1,0,1,1,1,1,1,0],
  [0,0,0,0,0,0,0,1,0,0,0,0,0,1,0],
  [1,1,1,1,1,1,0,1,1,1,1,1,0,1,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const delay = () => SPEED_DELAY[speedMode];
const key = (r, c) => `${r},${c}`;
const setText = (id, v) => { document.getElementById(id).textContent = v; };
const log = (msg) => setText("log-line", msg);

function init() {
  document.getElementById("maze-mode").addEventListener("change", (e) => {
    mazeMode = e.target.value;
    if (mazeMode === "preset") resetToPreset();
    else {
      clearPath();
      log("Custom mode enabled. Click/drag to draw walls. Click on wall to erase.");
    }
  });
  document.addEventListener("mouseup", () => {
    isMouseDown = false;
    drawMode = null;
    dragging = null;
  });
  buildGrid(DEFAULT_MAZE);
  resetDistTable();
  setSpeed("medium");
}

function buildGrid(pattern) {
  const mazeEl = document.getElementById("maze");
  mazeEl.innerHTML = "";
  mazeEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  mazeEl.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  gridData = [];
  startPos = [0, 0];
  endPos = [rows - 1, cols - 1];

  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const el = document.createElement("div");
      el.className = "cell";
      const isStart = r === startPos[0] && c === startPos[1];
      const isEnd = r === endPos[0] && c === endPos[1];
      const isWall = !isStart && !isEnd && pattern[r][c] === 1;
      if (isStart) el.classList.add("start");
      else if (isEnd) el.classList.add("end");
      else if (isWall) el.classList.add("wall");
      const cell = { r, c, wall: isWall, el };
      el.addEventListener("mousedown", (e) => onCellDown(e, cell));
      el.addEventListener("mouseenter", () => onCellEnter(cell));
      mazeEl.appendChild(el);
      row.push(cell);
    }
    gridData.push(row);
  }
  clearPathOnly();
}

function resetToPreset() {
  mazeMode = "preset";
  document.getElementById("maze-mode").value = "preset";
  buildGrid(DEFAULT_MAZE);
  clearPath();
  log("Preset maze reloaded.");
}

function clearPathOnly() {
  for (const row of gridData) {
    for (const cell of row) {
      cell.el.classList.remove("visited", "path", "open");
    }
  }
}

function clearPath() {
  clearPathOnly();
  setText("stat-visited", "0");
  setText("stat-path", "0");
  setText("stat-time", "0ms");
  setText("status-badge", "IDLE");
  resetDistTable();
  runHistory = {};
  ["astar", "dijkstra", "backtrack"].forEach((a) => {
    setText(`cmp-v-${a}`, "—");
    setText(`cmp-p-${a}`, "—");
    setText(`cmp-t-${a}`, "—");
  });
}

function onCellDown(e, cell) {
  e.preventDefault();
  isMouseDown = true;
  if (cell.r === startPos[0] && cell.c === startPos[1]) { dragging = "start"; return; }
  if (cell.r === endPos[0] && cell.c === endPos[1]) { dragging = "end"; return; }
  if (mazeMode !== "custom") return;
  drawMode = cell.wall ? "erase" : "draw";
  applyWall(cell, drawMode);
}

function onCellEnter(cell) {
  if (!isMouseDown) return;
  if (dragging) {
    if (cell.wall) return;
    if (dragging === "start" && !(cell.r === endPos[0] && cell.c === endPos[1])) {
      gridData[startPos[0]][startPos[1]].el.classList.remove("start");
      startPos = [cell.r, cell.c];
      cell.el.classList.add("start");
    }
    if (dragging === "end" && !(cell.r === startPos[0] && cell.c === startPos[1])) {
      gridData[endPos[0]][endPos[1]].el.classList.remove("end");
      endPos = [cell.r, cell.c];
      cell.el.classList.add("end");
    }
    return;
  }
  if (mazeMode !== "custom" || !drawMode) return;
  applyWall(cell, drawMode);
}

function applyWall(cell, mode) {
  if ((cell.r === startPos[0] && cell.c === startPos[1]) || (cell.r === endPos[0] && cell.c === endPos[1])) return;
  cell.wall = mode === "draw";
  cell.el.classList.toggle("wall", cell.wall);
}

function setSpeed(mode) {
  speedMode = mode;
  document.querySelectorAll(".speed-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.speed === mode);
  });
}

function setAlgoActive(algo) {
  ["astar", "dijkstra", "backtrack"].forEach((a) => {
    document.getElementById(`btn-${a}`).classList.toggle("active", a === algo);
  });
}

function setRunningState(flag) {
  running = flag;
  setText("status-badge", flag ? "RUNNING" : "IDLE");
}

function isWall(r, c) {
  return r < 0 || c < 0 || r >= rows || c >= cols || gridData[r][c].wall;
}

function neighbors(r, c) {
  return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([nr, nc]) => !isWall(nr, nc));
}

function resetDistTable() {
  const tbody = document.getElementById("dist-tbody");
  tbody.innerHTML = "";
  distRows = {};
}

function initDistTable() {
  resetDistTable();
  const tbody = document.getElementById("dist-tbody");
  const sample = [];
  sample.push(key(...startPos));
  for (let i = 0; i < rows * cols; i += Math.max(2, Math.floor((rows * cols) / 28))) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    if (!isWall(r, c)) sample.push(key(r, c));
  }
  sample.push(key(...endPos));
  [...new Set(sample)].forEach((k) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${k}</td><td id="dv-${k.replace(",", "-")}">∞</td><td id="via-${k.replace(",", "-")}">—</td><td id="st-${k.replace(",", "-")}">UNSEEN</td>`;
    tbody.appendChild(tr);
    distRows[k] = tr;
  });
  const sk = key(...startPos);
  if (document.getElementById(`dv-${sk.replace(",", "-")}`)) {
    setText(`dv-${sk.replace(",", "-")}`, "0");
    setText(`st-${sk.replace(",", "-")}`, "OPEN");
  }
}

function updateDist(k, dist, via, state) {
  const safe = k.replace(",", "-");
  const dEl = document.getElementById(`dv-${safe}`);
  const vEl = document.getElementById(`via-${safe}`);
  const sEl = document.getElementById(`st-${safe}`);
  if (dEl) dEl.textContent = dist;
  if (vEl) vEl.textContent = via || "—";
  if (sEl) sEl.textContent = state;
}

async function runAlgorithm(algo) {
  if (running) { cancelFlag = true; await sleep(100); }
  cancelFlag = false;
  clearPathOnly();
  initDistTable();
  setAlgoActive(algo);
  setAlgoBadge(algo);
  setRunningState(true);
  log(`Running ${algo.toUpperCase()}...`);

  const t0 = performance.now();
  let result = { visited: 0, pathLen: 0 };
  if (algo === "astar") result = await astar();
  if (algo === "dijkstra") result = await dijkstra();
  if (algo === "backtrack") result = await backtrackingDFS();
  const elapsed = (performance.now() - t0).toFixed(1);

  if (!cancelFlag) {
    setText("stat-visited", String(result.visited));
    setText("stat-path", result.pathLen > 0 ? String(result.pathLen) : "—");
    setText("stat-time", `${elapsed}ms`);
    setText("status-badge", result.pathLen > 0 ? "FOUND" : "NO PATH");
    runHistory[algo] = { visited: result.visited, pathLen: result.pathLen, time: elapsed };
    setText(`cmp-v-${algo}`, String(result.visited));
    setText(`cmp-p-${algo}`, result.pathLen > 0 ? String(result.pathLen) : "—");
    setText(`cmp-t-${algo}`, `${elapsed}ms`);
    log(result.pathLen > 0 ? "Path found successfully." : "No path found.");
  }
  setRunningState(false);
}

function setAlgoBadge(algo) {
  const map = { astar: "A* SEARCH", dijkstra: "DIJKSTRA", backtrack: "DFS" };
  setText("algo-badge", map[algo] || "NO ALGO");
}

async function tracePath(cameFrom, endKey) {
  const path = [];
  let cur = endKey;
  while (cur) {
    path.push(cur);
    cur = cameFrom[cur];
  }
  path.reverse();
  for (const k of path) {
    if (cancelFlag) return [];
    const [r, c] = k.split(",").map(Number);
    const cell = gridData[r][c];
    cell.el.classList.remove("visited", "open");
    cell.el.classList.add("path");
    updateDist(k, "•", cameFrom[k] || "START", "PATH");
    await sleep(Math.max(15, delay() * 0.55));
  }
  return path;
}

async function astar() {
  const [sr, sc] = startPos;
  const [er, ec] = endPos;
  const heuristic = (r, c) => Math.abs(r - er) + Math.abs(c - ec);
  const open = [{ r: sr, c: sc, g: 0, f: heuristic(sr, sc) }];
  const closed = new Set();
  const gScore = { [key(sr, sc)]: 0 };
  const cameFrom = {};
  let visited = 0;

  while (open.length && !cancelFlag) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift();
    const k = key(cur.r, cur.c);
    if (closed.has(k)) continue;
    closed.add(k);
    visited++;
    if (!(cur.r === sr && cur.c === sc) && !(cur.r === er && cur.c === ec)) {
      gridData[cur.r][cur.c].el.classList.remove("open");
      gridData[cur.r][cur.c].el.classList.add("visited");
    }
    updateDist(k, cur.g, cameFrom[k] || "START", "CLOSED");
    if (cur.r === er && cur.c === ec) {
      const path = await tracePath(cameFrom, k);
      return { visited, pathLen: path.length };
    }
    for (const [nr, nc] of neighbors(cur.r, cur.c)) {
      const nk = key(nr, nc);
      if (closed.has(nk)) continue;
      const ng = cur.g + 1;
      if (ng < (gScore[nk] ?? Infinity)) {
        gScore[nk] = ng;
        cameFrom[nk] = k;
        open.push({ r: nr, c: nc, g: ng, f: ng + heuristic(nr, nc) });
        if (!(nr === er && nc === ec)) gridData[nr][nc].el.classList.add("open");
        updateDist(nk, ng, k, "OPEN");
      }
    }
    await sleep(Math.max(10, delay() * 0.7));
  }
  return { visited, pathLen: 0 };
}

async function dijkstra() {
  const [sr, sc] = startPos;
  const [er, ec] = endPos;
  const pq = [{ r: sr, c: sc, d: 0 }];
  const dist = { [key(sr, sc)]: 0 };
  const vis = new Set();
  const cameFrom = {};
  let visited = 0;

  while (pq.length && !cancelFlag) {
    pq.sort((a, b) => a.d - b.d);
    const cur = pq.shift();
    const k = key(cur.r, cur.c);
    if (vis.has(k)) continue;
    vis.add(k);
    visited++;
    if (!(cur.r === sr && cur.c === sc) && !(cur.r === er && cur.c === ec)) {
      gridData[cur.r][cur.c].el.classList.remove("open");
      gridData[cur.r][cur.c].el.classList.add("visited");
    }
    updateDist(k, cur.d, cameFrom[k] || "START", "CLOSED");
    if (cur.r === er && cur.c === ec) {
      const path = await tracePath(cameFrom, k);
      return { visited, pathLen: path.length };
    }
    for (const [nr, nc] of neighbors(cur.r, cur.c)) {
      const nk = key(nr, nc);
      if (vis.has(nk)) continue;
      const nd = cur.d + 1;
      if (nd < (dist[nk] ?? Infinity)) {
        dist[nk] = nd;
        cameFrom[nk] = k;
        pq.push({ r: nr, c: nc, d: nd });
        if (!(nr === er && nc === ec)) gridData[nr][nc].el.classList.add("open");
        updateDist(nk, nd, k, "OPEN");
      }
    }
    await sleep(delay());
  }
  return { visited, pathLen: 0 };
}

async function backtrackingDFS() {
  const [sr, sc] = startPos;
  const [er, ec] = endPos;
  const vis = new Set();
  let visited = 0;
  let foundPath = null;

  async function dfs(r, c, path) {
    if (cancelFlag || foundPath) return;
    const k = key(r, c);
    if (vis.has(k)) return;
    vis.add(k);
    path.push(k);
    visited++;
    if (!(r === sr && c === sc) && !(r === er && c === ec)) gridData[r][c].el.classList.add("visited");
    updateDist(k, path.length - 1, path[path.length - 2] || "START", "CLOSED");
    if (r === er && c === ec) {
      foundPath = [...path];
      return;
    }
    await sleep(Math.max(20, delay() * 1.4));
    for (const [nr, nc] of neighbors(r, c)) {
      if (!vis.has(key(nr, nc))) await dfs(nr, nc, path);
      if (foundPath || cancelFlag) break;
    }
    if (!foundPath) {
      path.pop();
      if (!(r === sr && c === sc) && !(r === er && c === ec)) {
        gridData[r][c].el.classList.remove("visited");
        gridData[r][c].el.classList.add("open");
      }
    }
  }

  await dfs(sr, sc, []);
  if (foundPath) {
    for (const k of foundPath) {
      if (cancelFlag) break;
      const [r, c] = k.split(",").map(Number);
      gridData[r][c].el.classList.remove("visited", "open");
      gridData[r][c].el.classList.add("path");
      updateDist(k, "•", "TRACE", "PATH");
      await sleep(Math.max(15, delay() * 0.55));
    }
    return { visited, pathLen: foundPath.length };
  }
  return { visited, pathLen: 0 };
}

window.onload = init;