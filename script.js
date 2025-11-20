const ROWS = 20;
const COLS = 40;
const gridElement = document.getElementById("grid");
const algorithmSelect = document.getElementById("algorithmSelect");
const modeSelect = document.getElementById("modeSelect");
const btnRun = document.getElementById("btnRun");
const btnClearPath = document.getElementById("btnClearPath");
const btnClearWalls = document.getElementById("btnClearWalls");

const statVisited = document.getElementById("statVisited");
const statPathLength = document.getElementById("statPathLength");
const statTime = document.getElementById("statTime");

let grid = [];
let isMouseDown = false;
let startNode = null;
let endNode = null;

// ---------------- Grid & Nodes ----------------

function createGrid() {
  gridElement.innerHTML = "";
  grid = [];

  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const node = createNode(r, c);
      row.push(node);
      gridElement.appendChild(node.element);
    }
    grid.push(row);
  }

  // default start / end
  setStart(grid[10][5]);
  setEnd(grid[10][COLS - 6]);
}

function createNode(row, col) {
  const element = document.createElement("div");
  element.classList.add("cell");
  element.dataset.row = row;
  element.dataset.col = col;

  const node = {
    row,
    col,
    isWall: false,
    isStart: false,
    isEnd: false,
    distance: Infinity, // for Dijkstra
    g: Infinity,        // for A*
    h: 0,
    f: Infinity,
    previous: null,
    element
  };

  element.addEventListener("mousedown", (e) => {
    isMouseDown = true;
    handleCellClick(node);
  });

  element.addEventListener("mouseenter", (e) => {
    if (isMouseDown && modeSelect.value === "wall") {
      toggleWall(node);
    }
  });

  element.addEventListener("mouseup", () => {
    isMouseDown = false;
  });

  element.addEventListener("click", () => {
    handleCellClick(node);
  });

  return node;
}

document.addEventListener("mouseup", () => {
  isMouseDown = false;
});

function handleCellClick(node) {
  const mode = modeSelect.value;
  if (mode === "wall") {
    toggleWall(node);
  } else if (mode === "start") {
    setStart(node);
  } else if (mode === "end") {
    setEnd(node);
  }
}

function resetClasses(node) {
  node.element.classList.remove("wall", "visited", "path", "start", "end");
}

function setStart(node) {
  if (startNode) {
    startNode.isStart = false;
    startNode.element.classList.remove("start");
  }
  node.isStart = true;
  node.isWall = false;
  startNode = node;
  resetClasses(node);
  node.element.classList.add("start");
}

function setEnd(node) {
  if (endNode) {
    endNode.isEnd = false;
    endNode.element.classList.remove("end");
  }
  node.isEnd = true;
  node.isWall = false;
  endNode = node;
  resetClasses(node);
  node.element.classList.add("end");
}

function toggleWall(node) {
  if (node.isStart || node.isEnd) return;
  node.isWall = !node.isWall;
  node.element.classList.toggle("wall", node.isWall);
}

function clearPathVisualization() {
  for (let row of grid) {
    for (let node of row) {
      node.element.classList.remove("visited", "path");
      node.distance = Infinity;
      node.g = Infinity;
      node.h = 0;
      node.f = Infinity;
      node.previous = null;
    }
  }
  updateStats(0, 0, 0);
}

function clearWalls() {
  for (let row of grid) {
    for (let node of row) {
      if (!node.isStart && !node.isEnd) {
        node.isWall = false;
        node.element.classList.remove("wall", "visited", "path");
      } else {
        node.element.classList.remove("visited", "path");
      }
      node.distance = Infinity;
      node.g = Infinity;
      node.h = 0;
      node.f = Infinity;
      node.previous = null;
    }
  }
  updateStats(0, 0, 0);
}

// ---------------- Utility ----------------

function getNeighbors(node) {
  const { row, col } = node;
  const neighbors = [];
  if (row > 0) neighbors.push(grid[row - 1][col]);
  if (row < ROWS - 1) neighbors.push(grid[row + 1][col]);
  if (col > 0) neighbors.push(grid[row][col - 1]);
  if (col < COLS - 1) neighbors.push(grid[row][col + 1]);
  return neighbors;
}

function manhattan(a, b) {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function updateStats(visited, pathLength, timeMs) {
  statVisited.textContent = visited;
  statPathLength.textContent = pathLength;
  statTime.textContent = timeMs;
}

// ---------------- Algorithms ----------------

// BFS
function bfs(start, end) {
  const visitedNodes = [];
  const queue = [];
  const visited = new Set();

  queue.push(start);
  visited.add(start.row + "," + start.col);

  while (queue.length > 0) {
    const node = queue.shift();
    if (node.isWall) continue;

    visitedNodes.push(node);
    if (node === end) break;

    for (const neighbor of getNeighbors(node)) {
      const key = neighbor.row + "," + neighbor.col;
      if (!visited.has(key) && !neighbor.isWall) {
        visited.add(key);
        neighbor.previous = node;
        queue.push(neighbor);
      }
    }
  }

  const path = reconstructPath(end);
  return { visitedNodes, path };
}

// DFS (iterative)
function dfs(start, end) {
  const visitedNodes = [];
  const stack = [];
  const visited = new Set();

  stack.push(start);

  while (stack.length > 0) {
    const node = stack.pop();
    const key = node.row + "," + node.col;
    if (visited.has(key) || node.isWall) continue;
    visited.add(key);

    visitedNodes.push(node);
    if (node === end) break;

    const neighbors = getNeighbors(node);
    // To behave more nicely, push in reverse
    for (let i = neighbors.length - 1; i >= 0; i--) {
      const neighbor = neighbors[i];
      const nKey = neighbor.row + "," + neighbor.col;
      if (!visited.has(nKey) && !neighbor.isWall) {
        neighbor.previous = node;
        stack.push(neighbor);
      }
    }
  }

  const path = reconstructPath(end);
  return { visitedNodes, path };
}

// Dijkstra
function dijkstra(start, end) {
  const visitedNodes = [];
  const pq = new MinHeap();

  start.distance = 0;
  pq.insert(start);

  while (!pq.isEmpty()) {
    const node = pq.extractMin();

    if (node.isWall) continue;
    if (node.distance === Infinity) break;

    visitedNodes.push(node);
    if (node === end) break;

    for (const neighbor of getNeighbors(node)) {
      if (neighbor.isWall) continue;
      const newDist = node.distance + 1; // uniform cost
      if (newDist < neighbor.distance) {
        neighbor.distance = newDist;
        neighbor.previous = node;
        pq.insert(neighbor);
      }
    }
  }

  const path = reconstructPath(end);
  return { visitedNodes, path };
}

// A* Search
function astar(start, end) {
  const visitedNodes = [];
  const openSet = new MinHeap();

  start.g = 0;
  start.h = manhattan(start, end);
  start.f = start.g + start.h;
  openSet.insert(start);

  const inOpenSet = new Set([start.row + "," + start.col]);

  while (!openSet.isEmpty()) {
    const node = openSet.extractMin();
    inOpenSet.delete(node.row + "," + node.col);

    if (node.isWall) continue;
    visitedNodes.push(node);
    if (node === end) break;

    for (const neighbor of getNeighbors(node)) {
      if (neighbor.isWall) continue;
      const tentativeG = node.g + 1;
      if (tentativeG < neighbor.g) {
        neighbor.previous = node;
        neighbor.g = tentativeG;
        neighbor.h = manhattan(neighbor, end);
        neighbor.f = neighbor.g + neighbor.h;

        const key = neighbor.row + "," + neighbor.col;
        if (!inOpenSet.has(key)) {
          openSet.insert(neighbor);
          inOpenSet.add(key);
        }
      }
    }
  }

  const path = reconstructPath(end);
  return { visitedNodes, path };
}

// Reconstruct shortest path from end node
function reconstructPath(end) {
  const path = [];
  let current = end;
  while (current !== null && current.previous !== null) {
    path.unshift(current);
    current = current.previous;
  }
  if (current && current.isStart) {
    path.unshift(current);
  }
  return path;
}

// ---------------- MinHeap (for Dijkstra & A*) ----------------

class MinHeap {
  constructor() {
    this.data = [];
  }

  isEmpty() {
    return this.data.length === 0;
  }

  insert(node) {
    this.data.push(node);
    this.bubbleUp(this.data.length - 1);
  }

  extractMin() {
    if (this.data.length === 0) return null;
    if (this.data.length === 1) return this.data.pop();

    const min = this.data[0];
    this.data[0] = this.data.pop();
    this.bubbleDown(0);
    return min;
  }

  bubbleUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.getKey(this.data[index]) < this.getKey(this.data[parent])) {
        [this.data[index], this.data[parent]] = [this.data[parent], this.data[index]];
        index = parent;
      } else {
        break;
      }
    }
  }

  bubbleDown(index) {
    const length = this.data.length;
    while (true) {
      const left = 2 * index + 1;
      const right = 2 * index + 2;
      let smallest = index;

      if (left < length && this.getKey(this.data[left]) < this.getKey(this.data[smallest])) {
        smallest = left;
      }
      if (right < length && this.getKey(this.data[right]) < this.getKey(this.data[smallest])) {
        smallest = right;
      }
      if (smallest !== index) {
        [this.data[index], this.data[smallest]] = [this.data[smallest], this.data[index]];
        index = smallest;
      } else {
        break;
      }
    }
  }

  // Decide which key to use: distance for Dijkstra, f for A*
  getKey(node) {
    if (Number.isFinite(node.f)) return node.f;
    return node.distance;
  }
}

// ---------------- Visualization ----------------

async function visualize() {
  if (!startNode || !endNode) {
    alert("Please set both start and end nodes.");
    return;
  }

  clearPathVisualization();

  const algo = algorithmSelect.value;
  const t0 = performance.now();

  let result;
  if (algo === "bfs") {
    result = bfs(startNode, endNode);
  } else if (algo === "dfs") {
    result = dfs(startNode, endNode);
  } else if (algo === "dijkstra") {
    result = dijkstra(startNode, endNode);
  } else if (algo === "astar") {
    result = astar(startNode, endNode);
  }

  const t1 = performance.now();
  const { visitedNodes, path } = result;

  // animate visited nodes
  for (const node of visitedNodes) {
    if (node.isStart || node.isEnd) continue;
    node.element.classList.add("visited");
    await sleep(10); // adjust speed
  }

  // animate shortest path
  for (const node of path) {
    if (node.isStart || node.isEnd) continue;
    node.element.classList.remove("visited");
    node.element.classList.add("path");
    await sleep(30);
  }

  updateStats(visitedNodes.length, path.length, Math.round(t1 - t0));
}

// ---------------- Event Listeners ----------------

btnRun.addEventListener("click", () => {
  visualize();
});

btnClearPath.addEventListener("click", () => {
  clearPathVisualization();
});

btnClearWalls.addEventListener("click", () => {
  clearWalls();
});

// ---------------- Init ----------------

createGrid();
