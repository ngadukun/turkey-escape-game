// particles.js — feather bursts, dust puffs, corn sparkles and oven embers.
// Every effect is a small object with a position, velocity, life and a draw
// routine; the game loop steps them and drops them when their life runs out.

export const FEATHER_COLORS = ['#8b5a2b', '#a9713a', '#c98a3f', '#e8b04b', '#d95f2b'];

/** Make an empty particle list. */
export function makeParticles() {
  return [];
}

/** Push one particle onto the list. */
export function addParticle(list, x, y, vx, vy, life, size, color, kind) {
  list.push({ x, y, vx, vy, life, maxLife: life, size, color, kind: kind || 'dot' });
}

/** A burst of turkey feathers (used when the turkey is hit). */
export function burstFeathers(list, x, y, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 220;
    addParticle(
      list,
      x, y,
      Math.cos(angle) * speed, Math.sin(angle) * speed - 80,
      0.7 + Math.random() * 0.6,
      5 + Math.random() * 7,
      FEATHER_COLORS[i % FEATHER_COLORS.length],
      'feather',
    );
  }
}

/** A small dust puff at the turkey's feet (landing and running). */
export function puffDust(list, x, y, count) {
  for (let i = 0; i < count; i++) {
    addParticle(
      list,
      x + (Math.random() - 0.5) * 20, y - Math.random() * 6,
      -40 - Math.random() * 60, -20 - Math.random() * 50,
      0.4 + Math.random() * 0.3,
      4 + Math.random() * 6,
      'rgba(214, 186, 140, 0.8)',
      'dust',
    );
  }
}

/** Golden sparkles when corn is collected. */
export function sparkleCorn(list, x, y, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 140;
    addParticle(
      list,
      x, y,
      Math.cos(angle) * speed, Math.sin(angle) * speed,
      0.4 + Math.random() * 0.4,
      3 + Math.random() * 4,
      i % 2 === 0 ? '#ffd94a' : '#fff3b0',
      'spark',
    );
  }
}

/** Rising embers above an oven. */
export function emberRise(list, x, y) {
  addParticle(
    list,
    x + (Math.random() - 0.5) * 70, y,
    (Math.random() - 0.5) * 20, -50 - Math.random() * 60,
    0.6 + Math.random() * 0.5,
    2 + Math.random() * 3,
    Math.random() < 0.5 ? '#ff9a2a' : '#ff5a1f',
    'ember',
  );
}

/** Step every particle forward by dt seconds and remove the dead ones. */
export function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'feather') {
      p.vy += 420 * dt; // feathers flutter down
      p.vx *= 1 - 1.6 * dt;
    } else if (p.kind === 'dust') {
      p.vx *= 1 - 2.5 * dt;
      p.vy *= 1 - 2.5 * dt;
    } else if (p.kind === 'ember') {
      p.vx += (Math.random() - 0.5) * 30 * dt;
    }
  }
}

/** Draw every particle as a small shape, fading with its remaining life. */
export function drawParticles(ctx, list) {
  for (const p of list) {
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'feather') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 6);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 9);
      ctx.fillRect(-p.size, -1, p.size * 2, 2);
      ctx.fillRect(-1, -p.size, 2, p.size * 2);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
