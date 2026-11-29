// Tumbleworks — the game itself: boot, loop, input, scoring.
// A 2D physics sandbox: build with balls, boxes and planks, flip gravity,
// blow things up, and roll the golden orb into the ring to score.

import { PhysicsWorld, clamp } from './physics.js';
import {
  drawBackground, drawBody, drawGoalRing, drawParticles, drawGhost,
  makeParticles, spawnBurst,
} from './render.js';
import { makeToolHandler } from './tools.js';
import { makeSoundBoard } from './audio.js';
import {
  buildToolbar, buildScenePicker, buildGravityControls,
  markActiveTool, updateHud, showToast,
} from './ui.js';
import { SCENES, WORLD_WIDTH, WORLD_HEIGHT, orbInGoal } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_WIDTH;
canvas.height = WORLD_HEIGHT;

const world = new PhysicsWorld(WORLD_WIDTH, WORLD_HEIGHT);
const particles = makeParticles();
const sound = makeSoundBoard();

const hud = {
  score: document.getElementById('hud-score'),
  objects: document.getElementById('hud-objects'),
  gravity: document.getElementById('hud-gravity'),
  scene: document.getElementById('hud-scene'),
  hint: document.getElementById('hud-hint'),
  paused: document.getElementById('hud-paused'),
  slowmo: document.getElementById('hud-slowmo'),
};
const toastEl = document.getElementById('toast');

const state = {
  score: 0,
  sceneId: 'tower',
  sceneName: SCENES.tower.name,
  hint: '',
  paused: false,
  slowMo: false,
  gravityPercent: 100,
  gravityFlipped: false,
  scoredFlash: 0,
  scoreCooldown: 0,
  spawnHistory: [],
};

let currentGoal = null;
let currentOrb = null;
let orbHome = null;

function loadScene(sceneId) {
  const scene = SCENES[sceneId];
  if (!scene) return;
  world.bodies = [];
  world.gravityX = 0;
  world.gravityY = 980;
  world.paused = false;
  world.timeScale = 1;
  particles.length = 0;
  state.sceneId = sceneId;
  state.sceneName = scene.name;
  state.score = 0;
  state.scoredFlash = 0;
  state.scoreCooldown = 0;
  state.spawnHistory = [];
  state.gravityPercent = 100;
  state.gravityFlipped = false;
  const built = scene.build(world);
  currentGoal = built.goal;
  currentOrb = built.orb;
  orbHome = { x: built.orb.x, y: built.orb.y };
  state.hint = built.hint;
  // A scene may set its own gravity (Zero-G Orbit): show what is actually on.
  state.gravityPercent = Math.round((Math.abs(world.gravityY) / 980) * 100);
  state.gravityFlipped = world.gravityY < 0;
  const gravity = document.querySelector('.gravity-label input');
  if (gravity) gravity.value = String(state.gravityPercent);
  const gravityValue = document.querySelector('.gravity-value');
  if (gravityValue) gravityValue.textContent = `${state.gravityPercent}%`;
  showToast(toastEl, `${scene.name} — ${built.hint}`);
}

function applyGravity() {
  const base = 980 * (state.gravityPercent / 100);
  world.gravityY = state.gravityFlipped ? -base : base;
  world.gravityX = 0;
}

function respawnOrb() {
  // Send the same golden ball back to its home spot, ready for another try.
  if (!currentOrb || !orbHome) return;
  const orb = currentOrb;
  orb.x = orbHome.x;
  orb.y = orbHome.y;
  orb.vx = 0;
  orb.vy = 0;
  orb.angVel = 0;
}

function checkGoal(dt) {
  if (state.scoreCooldown > 0) state.scoreCooldown -= dt;
  if (state.scoredFlash > 0) state.scoredFlash -= dt;
  if (!currentOrb || !currentGoal) return;
  if (state.scoreCooldown <= 0 && orbInGoal(currentOrb, currentGoal)) {
    state.score += 1;
    state.scoredFlash = 1.2;
    state.scoreCooldown = 2.0;
    sound.score();
    spawnBurst(particles, currentGoal.x, currentGoal.y, 30, '#ffd640', 380);
    showToast(toastEl, `★ Goal! Score ${state.score}`);
    window.setTimeout(() => {
      if (state.scoreCooldown > 0.5) return;
      respawnOrb();
    }, 1500);
  }
}

const tools = makeToolHandler(world, particles, sound, () => {
  const dynamic = world.bodies.filter((b) => !b.static);
  if (dynamic.length) state.spawnHistory.push(dynamic[dynamic.length - 1]);
});

const controller = {
  setTool(id) {
    tools.setTool(id);
    markActiveTool(document.getElementById('toolbar'), id);
    sound.click();
  },
  setScene(id) {
    loadScene(id);
    sound.click();
  },
  setGravityPercent(percent) {
    state.gravityPercent = percent;
    applyGravity();
  },
  flipGravity() {
    state.gravityFlipped = !state.gravityFlipped;
    applyGravity();
    sound.pop();
    showToast(toastEl, state.gravityFlipped ? 'Gravity flipped — up is down now!' : 'Gravity back to normal');
  },
  zeroGravity() {
    state.gravityPercent = 0;
    state.gravityFlipped = false;
    applyGravity();
    const slider = document.querySelector('.gravity-label input');
    if (slider) slider.value = '0';
    const value = document.querySelector('.gravity-value');
    if (value) value.textContent = '0%';
    sound.pop();
    showToast(toastEl, 'Zero gravity — fling things around');
  },
  togglePause() {
    state.paused = !state.paused;
    world.paused = state.paused;
    sound.click();
  },
  toggleSlowMo() {
    state.slowMo = !state.slowMo;
    world.timeScale = state.slowMo ? 0.25 : 1;
    sound.click();
  },
  undo() {
    const last = state.spawnHistory.pop();
    if (last) {
      world.remove(last);
      sound.pop();
    }
  },
  clear() {
    world.clearDynamic();
    state.spawnHistory = [];
    particles.length = 0;
    sound.pop();
    showToast(toastEl, 'Cleared — build something new');
  },
  toggleSound() {
    sound.setEnabled(!sound.isEnabled());
    showToast(toastEl, sound.isEnabled() ? 'Sound on' : 'Sound off');
  },
};

buildToolbar(document.getElementById('toolbar'), controller);
buildScenePicker(document.getElementById('scenes'), controller);
buildGravityControls(document.getElementById('gravity-panel'), controller);
markActiveTool(document.getElementById('toolbar'), 'grab');

// ---- pointer input: the canvas is 1280x720 inside, CSS may scale it ----
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
  };
}

let pointerDown = false;
let lastPointer = null;

canvas.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  sound.unlock();
  pointerDown = true;
  canvas.setPointerCapture(event.pointerId);
  const p = canvasPoint(event);
  lastPointer = p;
  tools.pointerDown(p.x, p.y);
});

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  lastPointer = p;
  tools.pointerMove(p.x, p.y);
});

canvas.addEventListener('pointerup', () => {
  pointerDown = false;
  tools.pointerUp();
});

canvas.addEventListener('pointerleave', () => {
  pointerDown = false;
  tools.pointerUp();
});

window.addEventListener('keydown', (event) => {
  if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
  const key = event.key.toLowerCase();
  const toolKeys = { 1: 'grab', 2: 'ball', 3: 'box', 4: 'plank', 5: 'bomb', 6: 'erase' };
  if (toolKeys[event.key]) {
    controller.setTool(toolKeys[event.key]);
  } else if (key === ' ') {
    event.preventDefault();
    controller.togglePause();
  } else if (key === 's') controller.toggleSlowMo();
  else if (key === 'z') controller.undo();
  else if (key === 'c') controller.clear();
  else if (key === 'f') controller.flipGravity();
  else if (key === 'g') controller.zeroGravity();
  else if (key === 'm') controller.toggleSound();
});

// ---- the loop: fixed 1/60 steps, frame time clamped so a slow tab stays fair ----
let lastTime = performance.now();
let accumulator = 0;
let time = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.05) dt = 0.05;
  if (dt < 0) dt = 0;
  time += dt;

  accumulator += dt;
  const step = 1 / 60;
  let guard = 0;
  while (accumulator >= step && guard < 5) {
    world.step(step);
    checkGoal(step);
    accumulator -= step;
    guard++;
  }
  if (guard === 5) accumulator = 0;

  // Impact sounds and sparks, drained once a frame.
  for (const hit of world.impacts) {
    if (hit.blast) {
      spawnBurst(particles, hit.x, hit.y, 12, '#ff9f43', 260);
    } else if (hit.strength > 0.45) {
      // Only hard hits spark: a settling tower should not snow particles.
      spawnBurst(particles, hit.x, hit.y, Math.round(2 + hit.strength * 3), '#d8dee6', 140);
      sound.thud(hit.strength);
    }
  }
  world.impacts.length = 0;

  drawBackground(ctx, WORLD_WIDTH, WORLD_HEIGHT, world.gravityY);
  if (currentGoal) drawGoalRing(ctx, currentGoal, state.scoredFlash);
  for (const body of world.bodies) drawBody(ctx, body, time);
  drawParticles(ctx, particles, dt);
  if (world.mouse && world.mouse.body) {
    ctx.strokeStyle = 'rgba(28, 39, 51, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(world.mouse.body.x, world.mouse.body.y);
    ctx.lineTo(world.mouse.x, world.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (lastPointer && !pointerDown) drawGhost(ctx, tools.activeTool, lastPointer.x, lastPointer.y);
  updateHud(hud, {
    score: state.score,
    objectCount: world.bodies.filter((b) => !b.static).length,
    gravityLabel: state.gravityPercent === 0 ? 'Zero-G' : `${state.gravityFlipped ? '−' : ''}${state.gravityPercent}%`,
    sceneName: state.sceneName,
    hint: state.hint,
    paused: state.paused,
    slowMo: state.slowMo,
  });
}

// ---- boot: ?scene=tower|bridge|domino|orbit picks the starting build ----
const params = new URLSearchParams(window.location.search);
const startScene = params.get('scene') || 'tower';
loadScene(SCENES[startScene] ? startScene : 'tower');
applyGravity();
requestAnimationFrame(frame);

// Exposed for the headless playtest: state a test can read without clicking.
window.__tumbleworks = { world, state, controller, loadScene };
