// Tumbleworks rendering — everything the player sees is drawn here in code:
// the sky, the floor, each material, impact particles and the goal ring.
// No image files: the game ships no art assets at all.

export function makeParticles() {
  return [];
}

export function spawnBurst(particles, x, y, count, color, speed = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80,
      life: 0.5 + Math.random() * 0.4, age: 0, size: 2 + Math.random() * 3, color,
    });
  }
}

function drawWoodBox(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const hw = b.width / 2;
  const hh = b.height / 2;
  const grad = ctx.createLinearGradient(0, -hh, 0, hh);
  grad.addColorStop(0, '#d99a55');
  grad.addColorStop(1, '#a86a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, b.width, b.height);
  ctx.strokeStyle = '#7c4d1d';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw, -hh, b.width, b.height);
  // Grain lines and nail dots make the plank read as wood, not a flat slab.
  ctx.strokeStyle = 'rgba(124, 77, 29, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-hw + 4, -hh * 0.35);
  ctx.lineTo(hw - 4, -hh * 0.35);
  ctx.moveTo(-hw + 4, hh * 0.3);
  ctx.lineTo(hw - 4, hh * 0.3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(60, 35, 10, 0.55)';
  ctx.beginPath();
  ctx.arc(-hw + 7, 0, 2.2, 0, Math.PI * 2);
  ctx.arc(hw - 7, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSteelBox(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  const hw = b.width / 2;
  const hh = b.height / 2;
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, '#8fa3b8');
  grad.addColorStop(0.5, '#5d7288');
  grad.addColorStop(1, '#42566b');
  ctx.fillStyle = grad;
  ctx.fillRect(-hw, -hh, b.width, b.height);
  ctx.strokeStyle = '#2c3a49';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw, -hh, b.width, b.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-hw + 3, -hh + 3);
  ctx.lineTo(hw - 3, -hh + 3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(20,30,40,0.6)';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STEEL', 0, 0);
  ctx.restore();
}

function drawBall(ctx, b) {
  const grad = ctx.createRadialGradient(
    b.x - b.radius * 0.35, b.y - b.radius * 0.4, b.radius * 0.1,
    b.x, b.y, b.radius,
  );
  grad.addColorStop(0, '#ff8a7a');
  grad.addColorStop(0.55, b.color);
  grad.addColorStop(1, '#8f1d12');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // A seam that spins with the ball, so rolling reads as motion.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius * 0.62, b.angle, b.angle + Math.PI * 1.2);
  ctx.stroke();
}

function drawOrb(ctx, b, time) {
  const pulse = 1 + Math.sin(time * 4) * 0.08;
  const r = b.radius * pulse;
  const glow = ctx.createRadialGradient(b.x, b.y, r * 0.2, b.x, b.y, r * 2.2);
  glow.addColorStop(0, 'rgba(255, 214, 64, 0.55)');
  glow.addColorStop(1, 'rgba(255, 214, 64, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  const grad = ctx.createRadialGradient(
    b.x - r * 0.3, b.y - r * 0.35, r * 0.1, b.x, b.y, r,
  );
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(0.5, '#ffd640');
  grad.addColorStop(1, '#d99a00');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6400';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#8a6400';
  ctx.font = `bold ${Math.round(r * 0.9)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', b.x, b.y + 1);
}

export function drawBody(ctx, b, time) {
  if (b.material === 'orb') {
    drawOrb(ctx, b, time);
    return;
  }
  if (b.kind === 'circle') {
    drawBall(ctx, b);
    return;
  }
  if (b.material === 'steel') drawSteelBox(ctx, b);
  else drawWoodBox(ctx, b);
}

export function drawBackground(ctx, width, height, gravityY) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (gravityY >= 0) {
    sky.addColorStop(0, '#7ec8f7');
    sky.addColorStop(0.6, '#bfe6fb');
    sky.addColorStop(1, '#e8f6fd');
  } else {
    // Flipped gravity gets a dusk sky, so the flip reads at a glance.
    sky.addColorStop(0, '#2b3a67');
    sky.addColorStop(0.6, '#7a5a8c');
    sky.addColorStop(1, '#e8a56b');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Faint blueprint grid.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = 0; y <= height; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Soft hills on the horizon for depth.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, height - 90);
  ctx.quadraticCurveTo(width * 0.25, height - 150, width * 0.5, height - 95);
  ctx.quadraticCurveTo(width * 0.75, height - 55, width, height - 100);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // Ground strip.
  const ground = ctx.createLinearGradient(0, height - 36, 0, height);
  ground.addColorStop(0, '#8a6b46');
  ground.addColorStop(1, '#5f4526');
  ctx.fillStyle = ground;
  ctx.fillRect(0, height - 36, width, 36);
  ctx.fillStyle = '#6fae4e';
  ctx.fillRect(0, height - 36, width, 6);
}

export function drawGoalRing(ctx, goal, scoredFlash) {
  ctx.save();
  ctx.strokeStyle = scoredFlash > 0 ? '#ffe066' : '#ffd640';
  ctx.lineWidth = scoredFlash > 0 ? 8 : 5;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(goal.x, goal.y, goal.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 214, 64, 0.12)';
  ctx.beginPath();
  ctx.arc(goal.x, goal.y, goal.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6400';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL', goal.x, goal.y - goal.r - 14);
  ctx.restore();
}

export function drawParticles(ctx, particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      particles.splice(i, 1);
      continue;
    }
    p.vy += 500 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const alpha = 1 - p.age / p.life;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawGhost(ctx, tool, x, y) {
  if (!tool || tool === 'grab' || tool === 'erase' || tool === 'bomb') return;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (tool === 'ball') {
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tool === 'box') {
    ctx.strokeRect(x - 30, y - 30, 60, 60);
  } else if (tool === 'plank') {
    ctx.strokeRect(x - 70, y - 9, 140, 18);
  }
  ctx.setLineDash([]);
  ctx.restore();
}
