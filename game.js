import * as THREE from "./vendor/three.module.js";

const COLORS = {
  Yellow: 0xf6df0e,
  Cyan: 0x35e2f2,
  Pink: 0xff0080,
  Magenta: 0x8c13fb,
};
const COLOR_NAMES = ["Yellow", "Cyan", "Pink", "Magenta"];

const GRAVITY = 9.81 * 3;
const JUMP = 10;
const STEP = 0.02;
const BALL_RADIUS = 0.2;
const HIT_RADIUS = 0.14;
const RING_OUTER = 1.68;
const CHANGER_RADIUS = 0.18;
const RING_PLANE = 3.5;

const RING_PARTS = [
  {
    name: "Yellow",
    points: [[1.597, 0.528], [1.457, 0.838], [1.367, 0.978], [1.067, 1.298], [0.837, 1.448], [0.647, 1.538], [0.517, 1.588], [0.377, 1.638], [0.267, 1.648], [-0.003, 1.648], [-0.003, 1.268], [0.127, 1.258], [0.367, 1.198], [0.667, 1.058], [0.837, 0.948], [0.957, 0.828], [1.107, 0.598], [1.197, 0.408], [1.257, 0.128], [1.267, -0.002], [1.647, -0.002], [1.647, 0.258], [1.637, 0.328]],
  },
  {
    name: "Cyan",
    points: [[-0.833, 0.948], [-0.613, 1.098], [-0.403, 1.198], [-0.123, 1.258], [0.007, 1.268], [0.007, 1.648], [-0.273, 1.648], [-0.333, 1.638], [-0.513, 1.598], [-0.603, 1.568], [-0.883, 1.418], [-0.973, 1.358], [-1.053, 1.288], [-1.283, 1.058], [-1.353, 0.968], [-1.443, 0.838], [-1.553, 0.598], [-1.613, 0.448], [-1.643, 0.278], [-1.643, -0.002], [-1.263, -0.002], [-1.203, 0.368], [-1.043, 0.698], [-0.953, 0.828]],
  },
  {
    name: "Pink",
    points: [[-0.523, -1.142], [-0.823, -0.952], [-0.953, -0.822], [-1.103, -0.592], [-1.193, -0.402], [-1.253, -0.122], [-1.263, 0.008], [-1.643, 0.008], [-1.643, -0.252], [-1.633, -0.322], [-1.623, -0.362], [-1.583, -0.512], [-1.533, -0.642], [-1.443, -0.832], [-1.353, -0.972], [-1.283, -1.052], [-1.063, -1.282], [-0.883, -1.412], [-0.643, -1.532], [-0.513, -1.592], [-0.323, -1.632], [-0.263, -1.642], [0.007, -1.642], [0.007, -1.262], [-0.373, -1.202]],
  },
  {
    name: "Magenta",
    points: [[0.887, -1.412], [0.977, -1.362], [1.297, -1.062], [1.357, -0.962], [1.447, -0.832], [1.537, -0.642], [1.617, -0.452], [1.637, -0.322], [1.647, -0.262], [1.647, 0.008], [1.267, 0.008], [1.207, -0.362], [1.047, -0.692], [0.817, -0.952], [0.617, -1.092], [0.407, -1.192], [0.127, -1.252], [-0.003, -1.262], [-0.003, -1.642], [0.257, -1.642], [0.327, -1.632], [0.517, -1.582], [0.647, -1.532]],
  },
];

const canvas = document.getElementById("view");
const scoreEl = document.getElementById("score");
const hintEl = document.getElementById("hint");
const startEl = document.getElementById("start");
const overEl = document.getElementById("over");
const finalScoreEl = document.getElementById("finalScore");
const bestScoreEl = document.getElementById("bestScore");
const startBtn = document.getElementById("startBtn");
const retryBtn = document.getElementById("retryBtn");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x242424);

const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 40);
camera.position.set(0, 0, 10);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const ball = new THREE.Mesh(
  new THREE.CircleGeometry(BALL_RADIUS, 32),
  new THREE.MeshBasicMaterial({ color: COLORS.Yellow })
);
scene.add(ball);

const ringMaterial = new THREE.MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
});

const state = {
  mode: "start",
  score: 0,
  best: Number(localStorage.getItem("colorSwitchBest") || 0),
  color: "Yellow",
  vy: 0,
  y: -2.06,
  nextIndex: 0,
  obstacles: [],
  switchers: [],
};

let accumulator = 0;
let ringTexture = null;

const COURSE = [
  { kind: "ring", y: 2.33, speed: 100, scale: 1 },
  { kind: "changer", y: 5.7 },
  { kind: "ring", y: 9.13, speed: -160, scale: 1 },
  { kind: "changer", y: 12.3 },
  { kind: "ring", y: 16.33, speed: 150, scale: 1.44957 },
];

function makeRing(speed, scale) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(RING_PLANE, RING_PLANE), ringMaterial);
  group.add(mesh);
  group.scale.setScalar(scale);
  group.userData = {
    kind: "ring",
    speed: (speed * Math.PI) / 180,
    scale,
    passed: false,
  };
  return group;
}

function makeSwitcher() {
  const group = new THREE.Group();
  const slice = Math.PI / 2;
  COLOR_NAMES.forEach((name, index) => {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.2, 20, index * slice, slice),
      new THREE.MeshBasicMaterial({ color: COLORS[name], side: THREE.DoubleSide })
    );
    group.add(mesh);
  });
  group.userData = { kind: "changer", taken: false };
  return group;
}

function clearWorld() {
  for (const item of state.obstacles) scene.remove(item);
  for (const item of state.switchers) scene.remove(item);
  state.obstacles = [];
  state.switchers = [];
}

function spawnNext() {
  const item = COURSE[state.nextIndex % COURSE.length];
  const cycle = Math.floor(state.nextIndex / COURSE.length);
  const y = item.y + cycle * 18.2;
  state.nextIndex += 1;

  if (item.kind === "ring") {
    const ring = makeRing(item.speed, item.scale);
    ring.position.set(0, y, 0);
    scene.add(ring);
    state.obstacles.push(ring);
  } else {
    const changer = makeSwitcher();
    changer.position.set(0, y, 0.2);
    scene.add(changer);
    state.switchers.push(changer);
  }
}

function courseY(index) {
  const item = COURSE[index % COURSE.length];
  const cycle = Math.floor(index / COURSE.length);
  return item.y + cycle * 18.2;
}

function fillAhead() {
  while (state.nextIndex === 0 || courseY(state.nextIndex - 1) < state.y + 14) {
    spawnNext();
  }

  state.obstacles = state.obstacles.filter((ring) => {
    if (ring.position.y < state.y - 12) {
      scene.remove(ring);
      return false;
    }
    return true;
  });
  state.switchers = state.switchers.filter((changer) => {
    if (changer.position.y < state.y - 12) {
      scene.remove(changer);
      return false;
    }
    return true;
  });
}

function setColor(name) {
  state.color = name;
  ball.material.color.setHex(COLORS[name]);
}

function setRandomColor() {
  setColor(COLOR_NAMES[Math.floor(Math.random() * COLOR_NAMES.length)]);
}

function pointInPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const xi = points[i][0];
    const yi = points[i][1];
    const xj = points[j][0];
    const yj = points[j][1];
    const crosses = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

function circleHitsPolygon(x, y, radius, points) {
  if (pointInPolygon(x, y, points)) return true;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    if (distanceToSegment(x, y, points[j][0], points[j][1], points[i][0], points[i][1]) <= radius) {
      return true;
    }
  }
  return false;
}

function hitRing(ring) {
  const scale = ring.userData.scale;
  const dx = -ring.position.x;
  const dy = state.y - ring.position.y;
  const rot = ring.rotation.z;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const lx = (dx * cos + dy * sin) / scale;
  const ly = (-dx * sin + dy * cos) / scale;
  const radius = HIT_RADIUS / scale;

  for (const part of RING_PARTS) {
    if (circleHitsPolygon(lx, ly, radius, part.points) && part.name !== state.color) {
      return true;
    }
  }
  return false;
}

function checkHits() {
  for (const ring of state.obstacles) {
    if (hitRing(ring)) return true;
    const top = ring.position.y + RING_OUTER * ring.userData.scale;
    if (!ring.userData.passed && state.y > top) {
      ring.userData.passed = true;
      state.score += 1;
      scoreEl.textContent = String(state.score);
    }
  }

  for (const changer of state.switchers) {
    if (changer.userData.taken) continue;
    const dist = Math.hypot(changer.position.x, state.y - changer.position.y);
    if (dist < CHANGER_RADIUS + HIT_RADIUS) {
      changer.userData.taken = true;
      scene.remove(changer);
      setRandomColor();
    }
  }

  return false;
}

function showStart() {
  state.mode = "start";
  startEl.classList.remove("hidden");
  overEl.classList.add("hidden");
  hintEl.classList.add("hidden");
  scoreEl.classList.add("hidden");
}

function startGame() {
  clearWorld();
  state.mode = "play";
  state.score = 0;
  state.vy = JUMP;
  state.y = -2.06;
  state.nextIndex = 0;
  accumulator = 0;
  scoreEl.textContent = "0";
  setRandomColor();
  ball.position.set(0, state.y, 0.3);
  camera.position.set(0, 0, 10);
  fillAhead();
  startEl.classList.add("hidden");
  overEl.classList.add("hidden");
  hintEl.classList.remove("hidden");
  scoreEl.classList.remove("hidden");
}

function endGame() {
  state.mode = "over";
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem("colorSwitchBest", String(state.best));
  }
  finalScoreEl.textContent = String(state.score);
  bestScoreEl.textContent = String(state.best);
  overEl.classList.remove("hidden");
  hintEl.classList.add("hidden");
}

function jump() {
  if (state.mode === "start" || state.mode === "over") {
    startGame();
    return;
  }
  if (state.mode === "play") state.vy = JUMP;
}

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const halfH = 5;
  const halfW = halfH * (width / height);
  camera.left = -halfW;
  camera.right = halfW;
  camera.top = halfH;
  camera.bottom = -halfH;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function update() {
  if (state.mode === "start") {
    ball.position.set(0, -2.06 + Math.sin(performance.now() / 420) * 0.06, 0.3);
    camera.position.set(0, 0, 10);
    return;
  }

  if (state.mode !== "play") return;

  state.vy -= GRAVITY * STEP;
  state.y += state.vy * STEP;
  ball.position.set(0, state.y, 0.3);

  for (const ring of state.obstacles) {
    ring.rotation.z += ring.userData.speed * STEP;
  }

  fillAhead();

  if (checkHits()) {
    endGame();
    return;
  }

  if (state.y < camera.position.y - 5 - BALL_RADIUS) {
    endGame();
    return;
  }

  if (state.y > camera.position.y) {
    camera.position.y = state.y;
  }
}

const clock = new THREE.Clock();

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (state.mode === "play") {
    accumulator += dt;
    while (accumulator >= STEP) {
      update();
      accumulator -= STEP;
      if (state.mode !== "play") break;
    }
  } else {
    update();
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  if (event.repeat) return;
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    jump();
  }
});
canvas.addEventListener("pointerdown", jump);
startBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  startGame();
});
retryBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  startGame();
});

new THREE.TextureLoader().load("./assets/ring.png", (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  ringTexture = texture;
  ringMaterial.map = texture;
  ringMaterial.needsUpdate = true;
});

resize();
showStart();
setColor("Yellow");
frame();
