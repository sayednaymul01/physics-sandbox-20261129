// Tumbleworks tools — what the mouse does in the sandbox.
// One tool at a time: spawn a ball, box or plank; grab and throw; erase;
// or drop a bomb. The toolbar in ui.js picks the active tool.

import { makeBox, makeCircle } from './physics.js';
import { spawnBurst } from './render.js';

export const TOOLS = [
  { id: 'grab', label: 'Grab', key: '1', hint: 'Drag parts around, fling them' },
  { id: 'ball', label: 'Ball', key: '2', hint: 'Click to drop a bouncy ball' },
  { id: 'box', label: 'Box', key: '3', hint: 'Click to drop a steel box' },
  { id: 'plank', label: 'Plank', key: '4', hint: 'Click to drop a wooden plank' },
  { id: 'bomb', label: 'Bomb', key: '5', hint: 'Click to blast everything nearby' },
  { id: 'erase', label: 'Erase', key: '6', hint: 'Click a part to remove it' },
];

const BALL_COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#9b59b6', '#f39c12', '#1abc9c'];

export function makeToolHandler(world, particles, sound, onSpawn) {
  let activeTool = 'grab';
  let colorIndex = 0;
  let grabbed = null;

  function spawnAt(tool, x, y) {
    if (tool === 'ball') {
      const color = BALL_COLORS[colorIndex++ % BALL_COLORS.length];
      const b = makeCircle(x, y, 26, { material: 'rubber', color, restitution: 0.6 });
      world.add(b);
      spawnBurst(particles, x, y, 8, color, 140);
      sound.spawn();
      onSpawn();
      return b;
    }
    if (tool === 'box') {
      const b = makeBox(x, y, 60, 60, (Math.random() - 0.5) * 0.2, { material: 'steel' });
      world.add(b);
      spawnBurst(particles, x, y, 8, '#8fa3b8', 140);
      sound.spawn();
      onSpawn();
      return b;
    }
    if (tool === 'plank') {
      const b = makeBox(x, y, 140, 18, (Math.random() - 0.5) * 0.15, { material: 'wood' });
      world.add(b);
      spawnBurst(particles, x, y, 8, '#c98a4b', 140);
      sound.spawn();
      onSpawn();
      return b;
    }
    return null;
  }

  return {
    get activeTool() {
      return activeTool;
    },
    setTool(id) {
      activeTool = id;
      if (grabbed) {
        world.releaseMouse();
        grabbed = null;
      }
    },
    pointerDown(x, y) {
      if (activeTool === 'grab') {
        const body = world.bodyAt(x, y);
        if (body) {
          grabbed = body;
          world.grab(body, x, y);
          sound.click();
        }
        return;
      }
      if (activeTool === 'bomb') {
        world.blast(x, y, 260, 900);
        spawnBurst(particles, x, y, 26, '#ff9f43', 420);
        spawnBurst(particles, x, y, 14, '#f1c40f', 300);
        sound.boom();
        onSpawn();
        return;
      }
      if (activeTool === 'erase') {
        const body = world.bodyAt(x, y);
        if (body) {
          spawnBurst(particles, body.x, body.y, 10, '#95a5a6', 180);
          world.remove(body);
          sound.pop();
          onSpawn();
        }
        return;
      }
      spawnAt(activeTool, x, y);
    },
    pointerMove(x, y) {
      if (grabbed && world.mouse) {
        world.mouse.x = x;
        world.mouse.y = y;
      }
    },
    pointerUp() {
      if (grabbed) {
        // Fling: the spring already built velocity; release cleanly.
        world.releaseMouse();
        grabbed = null;
      }
    },
  };
}
