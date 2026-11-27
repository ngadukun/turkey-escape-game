// main.js — Giblet's Great Escape: the game loop, the state machine
// (title → playing → paused → caught / escaped), keyboard + mouse input,
// collisions, scoring and the HUD wiring. It pulls the world, the turkey,
// the farmer, the sounds and the particles together.

import {
  makeWorld, updateWorld, drawBackground, drawWorldObjects,
  stageAt, obstacleHitBox, boxesOverlap, hayBaleAt, makeSeededRandom,
  WIN_DISTANCE_M, GROUND_Y,
} from './world.js';
import {
  makeTurkey, updateTurkey, turkeyJump, turkeyDuck, turkeyHitBox,
  turkeyIsInvulnerable, drawTurkey, drawGobbleBubble,
} from './turkey.js';
import {
  makeFarmer, updateFarmer, farmerSurge, farmerFallBehind, farmerThreat,
  drawFarmer,
} from './farmer.js';
import {
  makeParticles, burstFeathers, puffDust, sparkleCorn, emberRise,
  updateParticles, drawParticles,
} from './particles.js';
import {
  makeSoundBoard, unlockAudio, toggleMute,
  playGobble, playFlap, playPickup, playGoldenCorn, playAlarm,
  playSizzle, playThud, playClick, playWinJingle, playCaughtSting,
} from './audio.js';
import {
  drawHud, drawTitleScreen, drawPauseScreen, drawEndScreen, drawButton,
  drawToast, CANVAS_W, CANVAS_H,
} from './render.js';
import {
  readShotParams, stagePlayScene, stageKitchenScene, stageEndScene,
} from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Best score, kept on this machine only.
function loadBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('giblet-best') || '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(score) {
  try {
    window.localStorage.setItem('giblet-best', String(score));
  } catch {
    // Storage unavailable (file:// in some browsers): best score just resets.
  }
}

/** Fresh full game state. */
function makeGameState() {
  return {
    mode: 'title',           // 'title' | 'playing' | 'paused' | 'end'
    world: makeWorld(),
    turkey: makeTurkey(),
    farmer: makeFarmer(),
    particles: makeParticles(),
    sounds: makeSoundBoard(),
    score: 0,
    lives: 3,
    cornCollected: 0,
    nearMisses: 0,
    popups: [],              // floating "+50" texts
    toast: null,             // centre-screen message with a life timer
    end: null,               // {outcome, score, distanceM, corn, nearMisses, best}
    best: loadBest(),
    keys: {},
    lastTime: 0,
    dustTimer: 0,
    alarmOn: false,
    shot: null,              // staged screenshot scene, if any
    stagedScore: null,       // score shown in a staged screenshot scene
    startButton: null,       // rect of the title start button
    restartButton: null,     // rect of the end-screen restart button
    gobbleTimer: 0,
  };
}

const game = makeGameState();
// Exposed for the screenshot/play-test driver: window.__game.mode etc.
window.__game = game;

// ---------------------------------------------------------------------------
// Starting and ending a run
// ---------------------------------------------------------------------------

/** Start a fresh run from the title or the end screen. */
function startRun() {
  const best = game.best;
  const fresh = makeGameState();
  fresh.best = best;
  fresh.mode = 'playing';
  Object.assign(game, fresh);
  window.__game = game;
  playGobble(game.sounds);
  showToast('RUN, GIBLET, RUN!');
}

/** End the run: 'caught' (farmer or no lives left) or 'escaped' (forest). */
function endRun(outcome) {
  game.mode = 'end';
  const newBest = game.score > game.best;
  if (newBest) {
    game.best = game.score;
    saveBest(game.score);
  }
  game.end = {
    outcome,
    score: game.score,
    distanceM: game.world.distanceM,
    corn: game.cornCollected,
    nearMisses: game.nearMisses,
    best: newBest,
  };
  if (outcome === 'escaped') playWinJingle(game.sounds);
  else playCaughtSting(game.sounds);
}

/** Show a centre-screen toast for a couple of seconds. */
function showToast(text) {
  game.toast = { text, life: 1.8 };
}

/** Add a floating score popup above the turkey. */
function addPopup(text, x, y, color) {
  game.popups.push({ text, x, y, life: 1.1, maxLife: 1.1, color: color || '#ffd94a' });
}

// ---------------------------------------------------------------------------
// Collisions, pickups and near misses
// ---------------------------------------------------------------------------

/** The turkey was hit by a hazard: lose a life, burst feathers, fall back. */
function hitTurkey(nowMs) {
  if (turkeyIsInvulnerable(game.turkey, nowMs)) return;
  game.lives -= 1;
  game.turkey.invulnerableUntil = nowMs + 1600;
  burstFeathers(game.particles, game.turkey.x, game.turkey.y - 40, 16);
  playThud(game.sounds);
  farmerSurge(game.farmer, 70);
  addPopup('OUCH!', game.turkey.x, game.turkey.y - 110, '#ff6a4a');
  if (game.lives <= 0) {
    endRun('caught');
  }
}

/** Check every obstacle against the turkey; returns true if the run ended. */
function checkObstacleCollisions(nowMs) {
  const box = turkeyHitBox(game.turkey);
  for (const obstacle of game.world.obstacles) {
    if (obstacle.passed) continue;
    const hit = obstacleHitBox(obstacle);
    if (boxesOverlap(box, hit)) {
      // In a staged screenshot scene the turkey is never hurt: the obstacle
      // just sails past so the scene stays intact for the camera.
      if (game.shot) {
        obstacle.passed = true;
        continue;
      }
      hitTurkey(nowMs);
      obstacle.passed = true; // one hit per obstacle
      if (game.mode === 'end') return true;
      continue;
    }
    // Near miss: it just sailed past the turkey without touching.
    if (!obstacle.passed && obstacle.x + obstacle.w < game.turkey.x - 30) {
      obstacle.passed = true;
      const verticalGap = Math.abs((hit.y + hit.h / 2) - (box.y + box.h / 2));
      if (verticalGap < 110) {
        game.nearMisses += 1;
        game.score += 25;
        addPopup('CLOSE! +25', game.turkey.x + 30, game.turkey.y - 120, '#b8e986');
      }
    }
  }
  return false;
}

/** Collect corn the turkey overlaps; golden corn gives a sprint burst. */
function checkCornPickups() {
  const box = turkeyHitBox(game.turkey);
  const pickupBox = { x: box.x - 14, y: box.y - 14, w: box.w + 28, h: box.h + 28 };
  for (const corn of game.world.corns) {
    if (corn.taken) continue;
    const cornBox = { x: corn.x - 12, y: corn.y - 20, w: 24, h: 40 };
    if (boxesOverlap(pickupBox, cornBox)) {
      corn.taken = true;
      game.cornCollected += 1;
      if (corn.golden) {
        game.score += 150;
        farmerFallBehind(game.farmer, 110);
        playGoldenCorn(game.sounds);
        addPopup('GOLDEN CORN! +150', corn.x, corn.y - 30, '#ffd94a');
        showToast('SPRINT BURST!');
      } else {
        game.score += 50;
        playPickup(game.sounds);
        addPopup('+50', corn.x, corn.y - 30, '#ffd94a');
      }
      sparkleCorn(game.particles, corn.x, corn.y, 10);
    }
  }
}

/** Hiding: ducking at a hay bale makes the turkey vanish into the hay. */
function updateHiding() {
  const bale = hayBaleAt(game.turkey.x, game.world);
  const wantsHide = game.turkey.ducking && bale && game.turkey.onGround;
  if (wantsHide && !game.turkey.hiding) {
    game.turkey.hiding = true;
    showToast('HIDDEN! The farmer lost you…');
    playGobble(game.sounds);
  } else if (!wantsHide && game.turkey.hiding) {
    game.turkey.hiding = false;
  }
  return bale;
}

// ---------------------------------------------------------------------------
// The update step
// ---------------------------------------------------------------------------

function update(dt, nowMs) {
  const world = game.world;
  const turkey = game.turkey;

  if (game.mode !== 'playing') return;

  // Score ticks up with distance: 5 points a metre.
  const beforeM = Math.floor(world.distanceM);
  const random = Math.random;
  updateWorld(world, dt, random);
  const afterM = Math.floor(world.distanceM);
  if (afterM > beforeM) game.score += (afterM - beforeM) * 5;

  // Turkey movement: nudge left/right, jump, duck.
  if (game.keys.ArrowLeft || game.keys.KeyA) turkey.x = Math.max(120, turkey.x - 260 * dt);
  if (game.keys.ArrowRight || game.keys.KeyD) turkey.x = Math.min(560, turkey.x + 260 * dt);
  turkeyDuck(turkey, Boolean(game.keys.ArrowDown || game.keys.KeyS));
  const landed = updateTurkey(turkey, dt, world.speed);
  if (landed) puffDust(game.particles, turkey.x, GROUND_Y, 6);

  // Running dust.
  game.dustTimer -= dt;
  if (game.dustTimer <= 0 && turkey.onGround && !turkey.hiding) {
    puffDust(game.particles, turkey.x - 20, GROUND_Y, 1);
    game.dustTimer = 0.12;
  }

  // Hiding in hay bales.
  const bale = updateHiding();

  // The farmer chases; pressure grows with distance. In a staged screenshot
  // scene the gap is frozen so the scene stays put for the camera.
  const gapShrink = 9 + world.distanceM * 0.012;
  const chase = game.shot
    ? updateFarmer(game.farmer, turkey, dt, 0, nowMs)
    : updateFarmer(game.farmer, turkey, dt, gapShrink, nowMs);
  if (chase === 'caught') {
    endRun('caught');
    return;
  }

  // Farmer alarm when he gets close.
  const threat = farmerThreat(game.farmer);
  if (threat > 0.66 && !game.alarmOn) {
    game.alarmOn = true;
    playAlarm(game.sounds);
  } else if (threat <= 0.4) {
    game.alarmOn = false;
  }

  // Oven sizzle when a flame jet fires nearby.
  for (const obstacle of world.obstacles) {
    if (obstacle.kind === 'oven' && obstacle.flame > 0.7 && obstacle.x > 200 && obstacle.x < 700) {
      if (Math.random() < dt * 2) playSizzle(game.sounds);
      if (Math.random() < dt * 20) emberRise(game.particles, obstacle.x + 55, obstacle.y);
    }
  }

  checkCornPickups();
  if (checkObstacleCollisions(nowMs)) return;

  // Reached the forest gate: escaped!
  if (world.distanceM >= WIN_DISTANCE_M) {
    endRun('escaped');
    return;
  }

  // Popups and toasts age out.
  for (let i = game.popups.length - 1; i >= 0; i--) {
    const popup = game.popups[i];
    popup.life -= dt;
    popup.y -= 34 * dt;
    if (popup.life <= 0) game.popups.splice(i, 1);
  }
  if (game.toast) {
    game.toast.life -= dt;
    if (game.toast.life <= 0) game.toast = null;
  }

  // Occasional proud gobble.
  game.gobbleTimer -= dt;
  if (game.gobbleTimer <= 0) {
    game.gobbleTimer = 6 + Math.random() * 6;
  }

  updateParticles(game.particles, dt);
}

// ---------------------------------------------------------------------------
// The render step
// ---------------------------------------------------------------------------

function render(nowMs) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  if (game.mode === 'title') {
    drawTitleScreen(ctx, nowMs);
    // The start button drawn by the title screen (centred, y 528, ~364 wide).
    game.startButton = { x: 640 - 182, y: 528, w: 364, h: 66 };
    return;
  }

  const world = game.world;
  const turkey = game.turkey;

  drawBackground(ctx, world, nowMs);
  drawWorldObjects(ctx, world, nowMs);
  drawFarmer(ctx, game.farmer, turkey.x, GROUND_Y);

  // The turkey, hidden behind the hay bale when hiding.
  const bale = turkey.hiding ? hayBaleAt(turkey.x, world) : null;
  ctx.save();
  if (turkey.hiding) ctx.globalAlpha = 0.45;
  drawTurkey(ctx, turkey, nowMs);
  ctx.restore();
  if (bale) {
    // Draw the bale again over the turkey so he really looks hidden.
    ctx.save();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.roundRect(bale.x, GROUND_Y - 62, bale.w, 62, 12);
    ctx.fill();
    ctx.strokeStyle = '#b9832a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bale.x, GROUND_Y - 62, bale.w, 62, 12);
    ctx.stroke();
    ctx.restore();
  }

  drawParticles(ctx, game.particles);

  // Gobble bubble on a timer while running.
  if (game.mode === 'playing' && game.gobbleTimer > 0 && game.gobbleTimer < 1.2) {
    drawGobbleBubble(ctx, turkey.x + 60, turkey.y - 130, 'Gobble gobble!');
  }

  const hud = {
    score: game.score,
    distanceM: world.distanceM,
    lives: game.lives,
    stageName: stageAt(world.distanceM).name,
    farmerThreat: farmerThreat(game.farmer),
    stageBanner: world.stageBannerTimer > 0 ? world.stage.banner : null,
    stageBannerTimer: world.stageBannerTimer,
    popups: game.popups,
  };
  drawHud(ctx, hud);
  drawToast(ctx, game.toast);

  if (game.mode === 'paused') {
    drawPauseScreen(ctx);
  } else if (game.mode === 'end' && game.end) {
    game.restartButton = drawEndScreen(ctx, game.end);
  }
}

// ---------------------------------------------------------------------------
// The loop
// ---------------------------------------------------------------------------

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - (game.lastTime || nowMs)) / 1000 || 0);
  game.lastTime = nowMs;
  if (game.mode === 'playing') update(dt, nowMs);
  else updateParticles(game.particles, dt);
  render(nowMs);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// Input: keyboard + mouse
// ---------------------------------------------------------------------------

function pointInRect(x, y, rect) {
  return rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * CANVAS_W,
    y: ((event.clientY - rect.top) / rect.height) * CANVAS_H,
  };
}

function pressJump() {
  if (game.mode !== 'playing') return;
  if (turkeyJump(game.turkey)) playFlap(game.sounds);
}

window.addEventListener('keydown', (event) => {
  unlockAudio(game.sounds);
  const code = event.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
    event.preventDefault();
  }
  if (event.repeat) {
    game.keys[code] = true;
    return;
  }
  game.keys[code] = true;
  if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') pressJump();
  if (code === 'Enter') {
    if (game.mode === 'title' || game.mode === 'end') {
      playClick(game.sounds);
      startRun();
    }
  }
  if (code === 'KeyR' && game.mode === 'end') startRun();
  if (code === 'KeyP') {
    if (game.mode === 'playing') game.mode = 'paused';
    else if (game.mode === 'paused') game.mode = 'playing';
  }
  if (code === 'KeyM') toggleMute(game.sounds);
});

window.addEventListener('keyup', (event) => {
  game.keys[event.code] = false;
});

canvas.addEventListener('mousedown', (event) => {
  unlockAudio(game.sounds);
  const point = canvasPoint(event);
  if (game.mode === 'title') {
    if (pointInRect(point.x, point.y, game.startButton)) {
      playClick(game.sounds);
      startRun();
    }
    return;
  }
  if (game.mode === 'end') {
    if (pointInRect(point.x, point.y, game.restartButton)) {
      playClick(game.sounds);
      startRun();
    }
    return;
  }
  if (game.mode === 'paused') {
    game.mode = 'playing';
    return;
  }
  // Clicking the lower half ducks; anywhere else jumps.
  if (point.y > 480) {
    game.keys.ArrowDown = true;
    window.setTimeout(() => { game.keys.ArrowDown = false; }, 350);
  } else {
    pressJump();
  }
});

// Pause when the tab loses focus mid-run.
window.addEventListener('blur', () => {
  if (game.mode === 'playing') game.mode = 'paused';
});

// ---------------------------------------------------------------------------
// Screenshot staging (?shot=start|play|kitchen|end&seed=N)
// ---------------------------------------------------------------------------

function applyShotStaging() {
  const shot = readShotParams();
  if (!shot) return;
  game.shot = shot;
  const random = makeSeededRandom(shot.seed * 7919 + 13);
  if (shot.shot === 'start') {
    game.mode = 'title';
  } else if (shot.shot === 'play') {
    game.mode = 'playing';
    const staged = stagePlayScene(game.world, game.turkey, game.farmer, random);
    game.score = staged.score;
    game.cornCollected = staged.corn;
    game.nearMisses = staged.nearMisses;
    game.stagedScore = staged.score;
    game.farmer.gap = 118;
  } else if (shot.shot === 'kitchen') {
    game.mode = 'playing';
    const staged = stageKitchenScene(game.world, game.turkey, game.farmer, random);
    game.score = staged.score;
    game.cornCollected = staged.corn;
    game.nearMisses = staged.nearMisses;
    game.stagedScore = staged.score;
    game.farmer.gap = 210;
  } else if (shot.shot === 'end') {
    game.mode = 'end';
    game.end = stageEndScene();
    game.score = game.end.score;
    game.cornCollected = game.end.corn;
    game.nearMisses = game.end.nearMisses;
    // Keep the HUD behind the panel consistent with the final stats.
    game.world.distanceM = game.end.distanceM;
    game.world.stage = stageAt(game.end.distanceM);
    game.lives = 0;
  }
}

applyShotStaging();
requestAnimationFrame(frame);
