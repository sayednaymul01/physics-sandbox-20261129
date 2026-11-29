// Tumbleworks scenes — the preset builds a player starts from, plus the
// goal: a golden orb that scores when it rolls into the ring.
// Every scene is built from the same bodies the player can spawn, so the
// player can rebuild, break and improve any of them.

import { makeBox, makeCircle, makeRng } from './physics.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const FLOOR_Y = WORLD_HEIGHT - 36;

function floorSlab(world) {
  const slab = makeBox(WORLD_WIDTH / 2, WORLD_HEIGHT - 18, WORLD_WIDTH, 36, 0, {
    static: true, material: 'steel', color: '#5d7288',
  });
  world.add(slab);
}

function leftWall(world) {
  world.add(makeBox(-20, WORLD_HEIGHT / 2, 40, WORLD_HEIGHT, 0, { static: true, material: 'steel' }));
}

function rightWall(world) {
  world.add(makeBox(WORLD_WIDTH + 20, WORLD_HEIGHT / 2, 40, WORLD_HEIGHT, 0, { static: true, material: 'steel' }));
}

function makeOrb(world, x, y) {
  const orb = makeCircle(x, y, 24, {
    material: 'orb', color: '#ffd640', restitution: 0.55, friction: 0.3, density: 0.8,
  });
  world.add(orb);
  return orb;
}

function makeGoal(x, y, r = 52) {
  return { x, y, r };
}

const BALL_COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#9b59b6', '#f39c12', '#1abc9c'];

export function buildTower(world) {
  floorSlab(world);
  leftWall(world);
  rightWall(world);
  const cx = 640;
  // A wooden tower, five storeys: blocks rest exactly on the plank below
  // (44 block + 18 plank = 62 per storey), so it stands until it is hit.
  const topY = { value: 0 };
  for (let level = 0; level < 5; level++) {
    const y = FLOOR_Y - 18 - level * 62;
    if (level % 2 === 0) {
      world.add(makeBox(cx - 62, y, 56, 44, 0, { material: 'wood' }));
      world.add(makeBox(cx + 62, y, 56, 44, 0, { material: 'wood' }));
      world.add(makeBox(cx, y - 31, 200, 18, 0, { material: 'wood' }));
    } else {
      world.add(makeBox(cx - 78, y, 44, 44, 0, { material: 'steel' }));
      world.add(makeBox(cx + 78, y, 44, 44, 0, { material: 'steel' }));
      world.add(makeBox(cx, y - 31, 220, 18, 0, { material: 'wood' }));
    }
    topY.value = y - 40;
  }
  // A wrecking ball on a chain of boxes, and a few loose balls to throw.
  const ball = makeCircle(300, 220, 42, {
    material: 'rubber', color: '#2c3a49', restitution: 0.2, density: 3.2,
  });
  world.add(ball);
  for (let i = 0; i < 3; i++) {
    world.add(makeCircle(180 + i * 70, FLOOR_Y - 26, 26, {
      material: 'rubber', color: BALL_COLORS[i], restitution: 0.6,
    }));
  }
  const orb = makeOrb(world, cx, topY.value - 24);
  return { goal: makeGoal(1060, 180), orb, hint: 'Knock the golden orb into the ring — or just topple the tower.' };
}

export function buildBridge(world) {
  floorSlab(world);
  leftWall(world);
  rightWall(world);
  // Two cliffs with a gap; a plank bridge spans it.
  world.add(makeBox(190, FLOOR_Y - 60, 380, 120, 0, { static: true, material: 'steel' }));
  world.add(makeBox(1090, FLOOR_Y - 60, 380, 120, 0, { static: true, material: 'steel' }));
  // Ten planks spanning the whole gap, ends resting on both cliffs.
  for (let i = 0; i < 10; i++) {
    world.add(makeBox(390 + i * 60, FLOOR_Y - 129, 56, 14, (i % 2 === 0 ? 0.02 : -0.02), { material: 'wood' }));
  }
  // A ball waits on the left cliff; the orb sits on the right.
  world.add(makeCircle(190, FLOOR_Y - 150, 30, {
    material: 'rubber', color: '#3498db', restitution: 0.55,
  }));
  const orb = makeOrb(world, 1090, FLOOR_Y - 170);
  return { goal: makeGoal(1090, FLOOR_Y - 300), orb, hint: 'Roll the orb up into the ring — the bridge may not hold.' };
}

export function buildDomino(world) {
  floorSlab(world);
  leftWall(world);
  rightWall(world);
  // A domino run curving across the floor, ending under the goal ring.
  const rng = makeRng(7);
  for (let i = 0; i < 12; i++) {
    const x = 180 + i * 62;
    const tilt = i === 0 ? -0.35 : 0;
    world.add(makeBox(x, FLOOR_Y - 42, 16, 84, tilt, {
      material: 'wood', color: i % 2 ? '#c98a4b' : '#8e44ad', restitution: 0.15,
    }));
  }
  // A steel ramp and a pusher ball to start the run.
  world.add(makeBox(120, FLOOR_Y - 90, 120, 16, 0.5, { static: true, material: 'steel' }));
  world.add(makeCircle(120, FLOOR_Y - 170, 28, {
    material: 'rubber', color: '#e74c3c', restitution: 0.5,
  }));
  const orb = makeOrb(world, 180 + 11 * 62 + 90, FLOOR_Y - 24);
  return { goal: makeGoal(180 + 11 * 62, 170), orb, hint: 'Tip the first domino and watch the run carry the orb up.' };
}

export function buildOrbit(world) {
  // Zero gravity: parts float, and the player flings them around.
  floorSlab(world);
  leftWall(world);
  rightWall(world);
  world.gravityX = 0;
  world.gravityY = 0;
  const rng = makeRng(99);
  for (let i = 0; i < 9; i++) {
    const x = 200 + rng() * 880;
    const y = 140 + rng() * 420;
    if (i % 3 === 0) {
      const b = makeCircle(x, y, 20 + rng() * 18, {
        material: 'rubber', color: BALL_COLORS[i % BALL_COLORS.length], restitution: 0.7,
      });
      b.vx = (rng() - 0.5) * 120;
      b.vy = (rng() - 0.5) * 120;
      world.add(b);
    } else {
      const b = makeBox(x, y, 50 + rng() * 60, 16 + rng() * 14, rng() * Math.PI, { material: 'wood' });
      b.vx = (rng() - 0.5) * 100;
      b.vy = (rng() - 0.5) * 100;
      b.angVel = (rng() - 0.5) * 1.5;
      world.add(b);
    }
  }
  const orb = makeOrb(world, 640, 360);
  return { goal: makeGoal(1130, 120), orb, hint: 'Zero gravity — fling the orb into the ring. Gravity returns with the slider.' };
}

export const SCENES = {
  tower: { name: 'Tower Topple', build: buildTower },
  bridge: { name: 'Bridge Test', build: buildBridge },
  domino: { name: 'Domino Run', build: buildDomino },
  orbit: { name: 'Zero-G Orbit', build: buildOrbit },
};

export function orbInGoal(orb, goal) {
  if (!orb || !goal) return false;
  const dx = orb.x - goal.x;
  const dy = orb.y - goal.y;
  return dx * dx + dy * dy < (goal.r - orb.radius) * (goal.r - orb.radius);
}
