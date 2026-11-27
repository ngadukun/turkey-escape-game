// turkey.js — Giblet, the runaway turkey: physics (run, jump, duck, hide),
// collision shape, and the all-code drawing (feather fan, beak, wattle,
// flapping wing, running legs). No images: every pixel is canvas code.

export const TURKEY_WIDTH = 74;
export const TURKEY_HEIGHT = 86;
export const GRAVITY = 2300;
export const JUMP_SPEED = 820;
export const GROUND_Y = 600;

/** Fresh turkey state at the start of a run. */
export function makeTurkey() {
  return {
    x: 300,            // screen x (the world scrolls past)
    y: GROUND_Y,       // feet y
    vx: 0,
    vy: 0,
    onGround: true,
    ducking: false,
    hiding: false,     // ducked inside a hay bale
    runPhase: 0,       // leg animation clock
    wingFlap: 0,       // wing lift after a jump
    invulnerableUntil: 0, // timestamp (ms) until hits count again
    facing: 1,
  };
}

/** Try to jump; only from the ground and not while hiding. */
export function turkeyJump(turkey) {
  if (!turkey.onGround || turkey.hiding) return false;
  turkey.vy = -JUMP_SPEED;
  turkey.onGround = false;
  turkey.wingFlap = 1;
  turkey.ducking = false;
  return true;
}

/** Duck (or hide when a hay bale is right here). */
export function turkeyDuck(turkey, ducking) {
  if (!turkey.onGround) return;
  turkey.ducking = ducking;
}

/** Step the turkey's physics for dt seconds. */
export function updateTurkey(turkey, dt, scrollSpeed) {
  turkey.runPhase += dt * (turkey.onGround ? scrollSpeed / 26 : 6);
  if (turkey.wingFlap > 0) turkey.wingFlap = Math.max(0, turkey.wingFlap - dt * 3);
  if (!turkey.onGround) {
    turkey.vy += GRAVITY * dt;
    turkey.y += turkey.vy * dt;
    if (turkey.y >= GROUND_Y) {
      turkey.y = GROUND_Y;
      turkey.vy = 0;
      turkey.onGround = true;
      return true; // landed
    }
  }
  return false;
}

/** The turkey's hit box (smaller than the art, so near misses feel fair). */
export function turkeyHitBox(turkey) {
  if (turkey.ducking || turkey.hiding) {
    return { x: turkey.x - 30, y: turkey.y - 42, w: 60, h: 42 };
  }
  return { x: turkey.x - 26, y: turkey.y - 78, w: 52, h: 78 };
}

/** Is the turkey currently protected from hits? */
export function turkeyIsInvulnerable(turkey, nowMs) {
  return nowMs < turkey.invulnerableUntil;
}

/** Draw the turkey at its current pose. */
export function drawTurkey(ctx, turkey, nowMs) {
  const blink = turkeyIsInvulnerable(turkey, nowMs) && Math.floor(nowMs / 90) % 2 === 0;
  ctx.save();
  ctx.translate(turkey.x, turkey.y);
  if (blink) ctx.globalAlpha = 0.35;
  const legSwing = turkey.onGround ? Math.sin(turkey.runPhase) * 14 : 8;
  const crouch = turkey.ducking || turkey.hiding ? 0.72 : 1;

  // Tail feather fan (behind the body).
  ctx.save();
  ctx.scale(1, crouch);
  const featherColors = ['#7a4a21', '#a35d1e', '#c97b2a', '#d95f2b', '#e8b04b'];
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI / 2 + (i - 2) * 0.38;
    const fx = Math.cos(angle) * 34;
    const fy = -26 + Math.sin(angle) * 34;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillStyle = featherColors[i];
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 220, 150, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, -6, 5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Legs (two orange sticks, swinging while running).
  ctx.strokeStyle = '#e8862a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(-8 + legSwing, 0);
  ctx.moveTo(8, -14);
  ctx.lineTo(8 - legSwing, 0);
  ctx.stroke();

  // Body: plump brown ellipse.
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.ellipse(0, -38, 34, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a9713a';
  ctx.beginPath();
  ctx.ellipse(0, -32, 24, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wing, lifted while flapping.
  const wingLift = turkey.wingFlap * 26;
  ctx.fillStyle = '#6e451f';
  ctx.beginPath();
  ctx.ellipse(-6, -42 - wingLift, 20, 13, -0.5 - turkey.wingFlap * 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Neck and head.
  ctx.fillStyle = '#c98a3f';
  ctx.beginPath();
  ctx.ellipse(24, -62, 9, 16, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b04b';
  ctx.beginPath();
  ctx.arc(28, -76, 13, 0, Math.PI * 2);
  ctx.fill();

  // Beak (orange) and wattle (red).
  ctx.fillStyle = '#f08c1e';
  ctx.beginPath();
  ctx.moveTo(38, -80);
  ctx.lineTo(52, -74);
  ctx.lineTo(38, -70);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9382b';
  ctx.beginPath();
  ctx.ellipse(36, -64, 4, 8, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Eye: white with a black pupil, looking ahead (to the right).
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(31, -80, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1c1c';
  ctx.beginPath();
  ctx.arc(33, -80, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // A little red head crest.
  ctx.fillStyle = '#d9382b';
  ctx.beginPath();
  ctx.ellipse(26, -88, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** Draw a small "gobble!" speech bubble above the turkey. */
export function drawGobbleBubble(ctx, x, y, text) {
  ctx.save();
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = 'rgba(255, 253, 245, 0.95)';
  ctx.strokeStyle = '#8b5a2b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 34, w, 30, 10);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 5);
  ctx.lineTo(x + 4, y - 5);
  ctx.lineTo(x - 2, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3a17';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 19);
  ctx.restore();
}
