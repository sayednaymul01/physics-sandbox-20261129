// Tumbleworks physics — a small rigid-body engine written for this game.
// Circles and rotated boxes, gravity, impulse collisions with friction,
// a mouse spring for dragging, and radial blasts. No library: every line
// below is the game's own. Fixed timestep, deterministic for a given seed.

export const TAU = Math.PI * 2;

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Tiny seeded random so preset scenes and spawn jitter replay the same way.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function makeCircle(x, y, radius, options = {}) {
  const density = options.density ?? 1;
  const mass = Math.PI * radius * radius * density;
  return {
    kind: 'circle', x, y, vx: 0, vy: 0, angle: 0, angVel: 0,
    radius, mass, invMass: options.static ? 0 : 1 / mass,
    inertia: 0.5 * mass * radius * radius,
    invInertia: options.static ? 0 : 1 / (0.5 * mass * radius * radius),
    restitution: options.restitution ?? 0.35,
    friction: options.friction ?? 0.4,
    static: !!options.static,
    material: options.material ?? 'rubber',
    color: options.color ?? '#e74c3c',
    id: options.id ?? 0, born: options.born ?? 0,
  };
}

export function makeBox(x, y, width, height, angle = 0, options = {}) {
  const density = options.density ?? 1;
  const mass = width * height * density;
  return {
    kind: 'box', x, y, vx: 0, vy: 0, angle, angVel: 0,
    width, height, mass, invMass: options.static ? 0 : 1 / mass,
    inertia: (mass * (width * width + height * height)) / 12,
    invInertia: options.static ? 0 : 12 / (mass * (width * width + height * height)),
    restitution: options.restitution ?? 0.1,
    friction: options.friction ?? 0.6,
    static: !!options.static,
    material: options.material ?? 'wood',
    color: options.color ?? '#c98a4b',
    id: options.id ?? 0, born: options.born ?? 0,
  };
}

export function bodyCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.width / 2;
  const hh = body.height / 2;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([px, py]) => ({
    x: body.x + px * c - py * s,
    y: body.y + px * s + py * c,
  }));
}

export function bodyPointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { vx: body.vx - body.angVel * ry, vy: body.vy + body.angVel * rx };
}

// ---- collision tests: each returns {nx, ny, depth, px, py} or null ----

export function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const sum = a.radius + b.radius;
  if (distSq >= sum * sum || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return {
    nx: dx / dist, ny: dy / dist, depth: sum - dist,
    px: a.x + (dx / dist) * a.radius, py: a.y + (dy / dist) * a.radius,
  };
}

function closestPointOnBox(box, px, py) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = (px - box.x) * c - (py - box.y) * s;
  const ly = (px - box.x) * s + (py - box.y) * c;
  const qx = clamp(lx, -box.width / 2, box.width / 2);
  const qy = clamp(ly, -box.height / 2, box.height / 2);
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  return { x: box.x + qx * wc - qy * ws, y: box.y + qx * ws + qy * wc, inside: lx === qx && ly === qy };
}

export function collideCircleBox(circle, box) {
  const closest = closestPointOnBox(box, circle.x, circle.y);
  let dx = circle.x - closest.x;
  let dy = circle.y - closest.y;
  let distSq = dx * dx + dy * dy;
  if (closest.inside) {
    // Centre inside the box: push out along the shallowest axis.
    const c = Math.cos(-box.angle);
    const s = Math.sin(-box.angle);
    const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
    const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
    const px = box.width / 2 - Math.abs(lx);
    const py = box.height / 2 - Math.abs(ly);
    if (px < py) {
      const sign = lx >= 0 ? 1 : -1;
      const wc = Math.cos(box.angle);
      const ws = Math.sin(box.angle);
      return { nx: sign * wc, ny: sign * ws, depth: px + circle.radius, px: circle.x, py: circle.y };
    }
    const sign = ly >= 0 ? 1 : -1;
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    return { nx: -sign * ws, ny: sign * wc, depth: py + circle.radius, px: circle.x, py: circle.y };
  }
  if (distSq >= circle.radius * circle.radius || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return {
    nx: dx / dist, ny: dy / dist, depth: circle.radius - dist,
    px: closest.x, py: closest.y,
  };
}

function projectCorners(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

export function collideBoxBox(a, b) {
  const ca = bodyCorners(a);
  const cb = bodyCorners(b);
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectCorners(ca, axis.x, axis.y);
    const pb = projectCorners(cb, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  // Face the axis from a toward b.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * bestAxis.x + dy * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contact point: midpoint of the deepest corner pair (good enough for a game).
  let px = (a.x + b.x) / 2;
  let py = (a.y + b.y) / 2;
  let deepest = Infinity;
  for (const p of [...ca, ...cb]) {
    const d = Math.abs((p.x - a.x) * bestAxis.x + (p.y - a.y) * bestAxis.y);
    if (d < deepest) {
      deepest = d;
      px = p.x;
      py = p.y;
    }
  }
  return { nx: bestAxis.x, ny: bestAxis.y, depth: bestDepth, px, py };
}

export function collideBodies(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return collideCircleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') {
    const hit = collideCircleBox(a, b);
    return hit ? { ...hit, nx: -hit.nx, ny: -hit.ny } : null;
  }
  if (a.kind === 'box' && b.kind === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

// ---- impulse resolution ----

function resolveContact(a, b, hit, impacts) {
  const { nx, ny, depth, px, py } = hit;
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const va = bodyPointVelocity(a, px, py);
  const vb = bodyPointVelocity(b, px, py);
  const rvx = vb.vx - va.vx;
  const rvy = vb.vy - va.vy;
  const vn = rvx * nx + rvy * ny;
  const invMassSum = a.invMass + b.invMass;
  if (invMassSum === 0) return;

  if (vn < 0) {
    const restitution = Math.min(a.restitution, b.restitution);
    const bounce = vn < -60 ? restitution : 0;
    const rnA = rax * ny - ray * nx;
    const rnB = rbx * ny - rby * nx;
    const denom = invMassSum + rnA * rnA * a.invInertia + rnB * rnB * b.invInertia;
    const jn = (-(1 + bounce) * vn) / denom;
    const ix = jn * nx;
    const iy = jn * ny;
    a.vx -= ix * a.invMass;
    a.vy -= iy * a.invMass;
    a.angVel -= (rax * iy - ray * ix) * a.invInertia;
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    b.angVel += (rbx * iy - rby * ix) * b.invInertia;
    if (impacts && -vn > 90) {
      impacts.push({ x: px, y: py, strength: Math.min(1, -vn / 700), nx, ny });
    }

    // Friction along the tangent.
    const tx = -ny;
    const ty = nx;
    const vt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = clamp((-vt / denom) * 0.9, -Math.abs(jn) * mu, Math.abs(jn) * mu);
    const fx = jt * tx;
    const fy = jt * ty;
    a.vx -= fx * a.invMass;
    a.vy -= fy * a.invMass;
    a.angVel -= (rax * fy - ray * fx) * a.invInertia;
    b.vx += fx * b.invMass;
    b.vy += fy * b.invMass;
    b.angVel += (rbx * fy - rby * fx) * b.invInertia;
  }

  // Positional correction (split by inverse mass).
  const correction = Math.max(depth - 0.5, 0) * 0.8;
  const cx = (nx * correction) / invMassSum;
  const cy = (ny * correction) / invMassSum;
  a.x -= cx * a.invMass;
  a.y -= cy * a.invMass;
  b.x += cx * b.invMass;
  b.y += cy * b.invMass;
}

// ---- the world ----

export class PhysicsWorld {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.bodies = [];
    this.gravityX = 0;
    this.gravityY = 980;
    this.timeScale = 1;
    this.paused = false;
    this.impacts = [];
    this.nextId = 1;
    this.mouse = null; // {x, y, body, strength}
  }

  add(body) {
    body.id = this.nextId++;
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
  }

  clearDynamic() {
    this.bodies = this.bodies.filter((b) => b.static);
  }

  bodyAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.static) continue;
      if (b.kind === 'circle') {
        const dx = x - b.x;
        const dy = y - b.y;
        if (dx * dx + dy * dy <= b.radius * b.radius) return b;
      } else {
        const closest = closestPointOnBox(b, x, y);
        if (closest.inside) return b;
      }
    }
    return null;
  }

  grab(body, x, y) {
    this.mouse = { x, y, body, strength: 0.35 };
  }

  releaseMouse() {
    this.mouse = null;
  }

  blast(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.static) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      if (dist > radius) continue;
      const falloff = 1 - dist / radius;
      const push = (power * falloff) / Math.max(1, b.mass / 1200);
      b.vx += (dx / dist) * push;
      b.vy += (dy / dist) * push - power * falloff * 0.25;
      b.angVel += (Math.random() - 0.5) * 6 * falloff;
    }
    this.impacts.push({ x, y, strength: 1, nx: 0, ny: -1, blast: true });
  }

  step(dt) {
    if (this.paused) return;
    const scaled = dt * this.timeScale;
    const sub = 2;
    const h = scaled / sub;
    for (let s = 0; s < sub; s++) this.substep(h);
  }

  substep(h) {
    for (const b of this.bodies) {
      if (b.static) continue;
      b.vy += this.gravityY * h;
      b.vx += this.gravityX * h;
      // Mild air drag keeps wild spins from running away.
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.angVel *= 0.995;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
    }

    // Mouse spring: pull the grabbed body toward the pointer.
    if (this.mouse && this.mouse.body) {
      const m = this.mouse;
      const b = m.body;
      const dx = m.x - b.x;
      const dy = m.y - b.y;
      b.vx += dx * m.strength * 8 * h * 60;
      b.vy += dy * m.strength * 8 * h * 60;
      b.vx *= 0.9;
      b.vy *= 0.9;
    }

    // Collisions, two relaxation passes for steadier stacks.
    for (let pass = 0; pass < 2; pass++) {
      const list = this.bodies;
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (a.static && b.static) continue;
          const hit = collideBodies(a, b);
          if (hit) resolveContact(a, b, hit, pass === 0 ? this.impacts : null);
        }
      }
    }

    // Bounds: floor, walls, ceiling.
    for (const b of this.bodies) {
      if (b.static) continue;
      const r = b.kind === 'circle' ? b.radius : Math.max(b.width, b.height) / 2;
      if (b.y + r > this.height) {
        b.y = this.height - r;
        if (b.vy > 0) b.vy = -b.vy * b.restitution;
        b.vx *= 0.995;
      }
      if (b.y - r < 0) {
        b.y = r;
        if (b.vy < 0) b.vy = -b.vy * b.restitution;
      }
      if (b.x - r < 0) {
        b.x = r;
        if (b.vx < 0) b.vx = -b.vx * b.restitution;
      }
      if (b.x + r > this.width) {
        b.x = this.width - r;
        if (b.vx > 0) b.vx = -b.vx * b.restitution;
      }
    }
  }
}
