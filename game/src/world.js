// world.js — the farm the turkey runs through: four stages (Farmyard,
// Barnyard, Kitchen, Forest Gate), the scrolling parallax background, and
// everything in the turkey's path — fences, pumpkins, carving knives, ovens,
// hay bales to hide in, and corn to collect. All art is drawn in code.

export const GROUND_Y = 600;
export const WIN_DISTANCE_M = 1400;

/** The four stages, each with its own palette, hazards and banner text. */
export const STAGES = [
  {
    id: 'farmyard', name: 'THE FARMYARD', from: 0, to: 400,
    skyTop: '#f7b733', skyBottom: '#fde9b8', ground: '#b98a3e', grass: '#7fae4a',
    banner: 'THE FARMYARD — run, Giblet, run!',
  },
  {
    id: 'barnyard', name: 'THE BARNYARD', from: 400, to: 900,
    skyTop: '#e8873a', skyBottom: '#ffd9a0', ground: '#a87c33', grass: '#6f9c3f',
    banner: 'THE BARNYARD — knives in the air!',
  },
  {
    id: 'kitchen', name: 'THE KITCHEN', from: 900, to: 1400,
    skyTop: '#c96a2e', skyBottom: '#f7c873', ground: '#8a5a30', grass: '#5d8438',
    banner: 'THE KITCHEN — mind the oven!',
  },
  {
    id: 'forest', name: 'THE FOREST GATE', from: 1400, to: Infinity,
    skyTop: '#4a7a3f', skyBottom: '#b8d98a', ground: '#6f8f4a', grass: '#4e7a35',
    banner: 'THE FOREST GATE — freedom!',
  },
];

/** Which stage a distance in metres belongs to. */
export function stageAt(distanceM) {
  for (const stage of STAGES) {
    if (distanceM >= stage.from && distanceM < stage.to) return stage;
  }
  return STAGES[STAGES.length - 1];
}

/** Small seeded random generator (mulberry32) for deterministic scenes. */
export function makeSeededRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fresh world state at the start of a run. */
export function makeWorld() {
  return {
    distanceM: 0,
    scrollX: 0,          // total pixels scrolled (world coordinates)
    speed: 270,          // pixels per second, grows with distance
    obstacles: [],       // {kind, x, y, w, h, ...}
    corns: [],           // {x, y, golden, taken}
    hayBales: [],        // {x, w, used}
    spawnTimer: 0.9,
    cornTimer: 0.6,
    hayTimer: 5,
    nextId: 1,
    stage: STAGES[0],
    stageBannerTimer: 0,
    flameTimer: 0,
    nearMissIds: new Set(),
  };
}

/** Scroll speed for the current distance (escalating difficulty). */
export function speedForDistance(distanceM) {
  return Math.min(580, 270 + distanceM * 0.24);
}

/** Obstacle spawn interval: tighter as the run goes on. */
export function spawnIntervalForDistance(distanceM) {
  return Math.max(0.55, 1.35 - distanceM * 0.0006);
}

/** Pick a hazard kind for the current stage. */
function pickHazard(stageId, random) {
  if (stageId === 'farmyard') {
    return random() < 0.55 ? 'fence' : 'pumpkin';
  }
  if (stageId === 'barnyard') {
    const roll = random();
    if (roll < 0.3) return 'fence';
    if (roll < 0.6) return 'pumpkin';
    return 'knife';
  }
  // Kitchen: fences, knives and ovens.
  const roll = random();
  if (roll < 0.25) return 'fence';
  if (roll < 0.6) return 'knife';
  return 'oven';
}

/** Spawn one obstacle just off the right edge of the screen. */
export function spawnObstacle(world, random) {
  const stage = stageAt(world.distanceM);
  const kind = pickHazard(stage.id, random);
  const x = 1280 + 80;
  const obstacle = { id: world.nextId++, kind, x, passed: false };
  if (kind === 'fence') {
    obstacle.y = GROUND_Y - 64;
    obstacle.w = 26;
    obstacle.h = 64;
  } else if (kind === 'pumpkin') {
    obstacle.y = GROUND_Y - 52;
    obstacle.w = 52;
    obstacle.h = 52;
    obstacle.spin = 0;
  } else if (kind === 'knife') {
    // A spinning carving knife floating at jump height or at head height.
    obstacle.floating = random() < 0.5;
    obstacle.y = obstacle.floating ? GROUND_Y - 150 : GROUND_Y - 96;
    obstacle.w = 74;
    obstacle.h = 22;
    obstacle.spin = random() * Math.PI * 2;
  } else {
    // Oven: a brick box with a flame jet that fires in bursts.
    obstacle.y = GROUND_Y - 110;
    obstacle.w = 110;
    obstacle.h = 110;
    obstacle.flame = 0;       // 0..1 flame strength
    obstacle.flamePhase = random() * 2;
  }
  world.obstacles.push(obstacle);
  return obstacle;
}

/** Spawn a row of corn (sometimes one golden sprint corn). */
export function spawnCorn(world, random) {
  const golden = random() < 0.14;
  const baseY = GROUND_Y - 90 - random() * 120;
  const count = 3 + Math.floor(random() * 3);
  for (let i = 0; i < count; i++) {
    world.corns.push({
      x: 1280 + 60 + i * 46,
      y: baseY + Math.sin(i * 0.9) * 24,
      golden: golden && i === 1,
      taken: false,
      bob: random() * Math.PI * 2,
    });
  }
}

/** Spawn a hay bale the turkey can hide in. */
export function spawnHayBale(world) {
  world.hayBales.push({ x: 1280 + 60, w: 96, used: false });
}

/** Move the world: scroll, spawn, and drop things that left the screen. */
export function updateWorld(world, dt, random) {
  world.distanceM += (world.speed * dt) / 28; // ~28 px per metre
  world.scrollX += world.speed * dt;
  world.speed = speedForDistance(world.distanceM);

  const stage = stageAt(world.distanceM);
  if (stage !== world.stage) {
    world.stage = stage;
    world.stageBannerTimer = 2.6;
  }
  if (world.stageBannerTimer > 0) world.stageBannerTimer -= dt;

  world.spawnTimer -= dt;
  if (world.spawnTimer <= 0) {
    spawnObstacle(world, random);
    world.spawnTimer = spawnIntervalForDistance(world.distanceM) * (0.8 + random() * 0.5);
  }
  world.cornTimer -= dt;
  if (world.cornTimer <= 0) {
    spawnCorn(world, random);
    world.cornTimer = 1.6 + random() * 1.8;
  }
  world.hayTimer -= dt;
  if (world.hayTimer <= 0) {
    spawnHayBale(world);
    world.hayTimer = 7 + random() * 5;
  }

  // Ovens fire their flame jets in bursts.
  world.flameTimer += dt;
  for (const obstacle of world.obstacles) {
    obstacle.x -= world.speed * dt;
    if (obstacle.kind === 'pumpkin') obstacle.spin += dt * 7;
    if (obstacle.kind === 'knife') obstacle.spin += dt * 9;
    if (obstacle.kind === 'oven') {
      obstacle.flamePhase += dt;
      const cycle = (Math.sin(obstacle.flamePhase * 1.4) + 1) / 2;
      obstacle.flame = cycle > 0.62 ? (cycle - 0.62) / 0.38 : 0;
    }
  }
  for (const corn of world.corns) {
    corn.x -= world.speed * dt;
    corn.bob += dt * 4;
  }
  for (const bale of world.hayBales) bale.x -= world.speed * dt;

  world.obstacles = world.obstacles.filter((o) => o.x + o.w > -140);
  world.corns = world.corns.filter((c) => c.x > -60 && !c.taken);
  world.hayBales = world.hayBales.filter((b) => b.x + b.w > -120);
}

/** Hit box of an obstacle (a little forgiving, for fair near misses). */
export function obstacleHitBox(obstacle) {
  if (obstacle.kind === 'fence') {
    return { x: obstacle.x - 4, y: obstacle.y + 6, w: obstacle.w + 8, h: obstacle.h - 6 };
  }
  if (obstacle.kind === 'pumpkin') {
    return { x: obstacle.x - 2, y: obstacle.y + 8, w: obstacle.w + 4, h: obstacle.h - 8 };
  }
  if (obstacle.kind === 'knife') {
    return { x: obstacle.x + 4, y: obstacle.y + 2, w: obstacle.w - 8, h: obstacle.h - 4 };
  }
  // Oven: the box itself plus its flame jet when it is firing.
  const flameH = obstacle.flame > 0 ? 90 * obstacle.flame : 0;
  return {
    x: obstacle.x + 6, y: obstacle.y - flameH, w: obstacle.w - 12,
    h: obstacle.h + flameH,
  };
}

/** Do two boxes overlap? */
export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Is the turkey standing at a hay bale it can hide in? */
export function hayBaleAt(turkeyX, world) {
  for (const bale of world.hayBales) {
    if (turkeyX > bale.x - 10 && turkeyX < bale.x + bale.w + 10) return bale;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Drawing: the parallax background and every world object, all in code.
// ---------------------------------------------------------------------------

/** Draw the sky, sun, clouds, distant barn/trees and the ground. */
export function drawBackground(ctx, world, nowMs) {
  const stage = world.stage;
  const gradient = ctx.createLinearGradient(0, 0, 0, 720);
  gradient.addColorStop(0, stage.skyTop);
  gradient.addColorStop(0.75, stage.skyBottom);
  gradient.addColorStop(1, '#f7e3b0');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 720);

  // Sun with a warm glow.
  const sunX = 1080;
  const sunY = 110;
  ctx.fillStyle = 'rgba(255, 236, 170, 0.55)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 70, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 48, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds (two layers, different parallax).
  drawClouds(ctx, world.scrollX, nowMs);

  // Distant hills.
  ctx.fillStyle = stage.grass;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  const hillOffset = (world.scrollX * 0.15) % 640;
  for (let x = -640; x <= 1280; x += 320) {
    ctx.quadraticCurveTo(x + 160 - hillOffset, 440, x + 320 - hillOffset, 520);
  }
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();

  // The big red barn in the farmyard/barnyard, the kitchen in the kitchen
  // stage, pine trees in the forest stage.
  if (stage.id === 'kitchen') drawKitchenHouse(ctx, world.scrollX);
  else if (stage.id === 'forest') drawPineTrees(ctx, world.scrollX);
  else drawBarn(ctx, world.scrollX);

  // Ground: dirt with a grassy top strip and fence posts scrolling by.
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, GROUND_Y, 1280, 120);
  ctx.fillStyle = stage.grass;
  ctx.fillRect(0, GROUND_Y, 1280, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let x = -((world.scrollX * 1) % 90); x < 1280; x += 90) {
    ctx.fillRect(x, GROUND_Y + 22, 26, 8);
    ctx.fillRect(x + 34, GROUND_Y + 60, 30, 8);
  }
  // Fence posts whipping past.
  ctx.fillStyle = '#7a5a2e';
  const postOffset = world.scrollX % 170;
  for (let x = -postOffset; x < 1280; x += 170) {
    ctx.fillRect(x, GROUND_Y - 26, 8, 26);
  }
  ctx.fillStyle = '#8a6a3b';
  ctx.fillRect(0, GROUND_Y - 22, 1280, 5);
}

/** Soft clouds drifting across the sky. */
function drawClouds(ctx, scrollX, nowMs) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const clouds = [
    { x: 200, y: 90, s: 1, speed: 0.05 },
    { x: 620, y: 150, s: 0.7, speed: 0.08 },
    { x: 980, y: 70, s: 1.2, speed: 0.04 },
  ];
  for (const cloud of clouds) {
    let x = (cloud.x - scrollX * cloud.speed + nowMs * 0.004) % 1500;
    if (x < -160) x += 1500;
    const s = cloud.s;
    ctx.beginPath();
    ctx.ellipse(x, cloud.y, 56 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 34 * s, cloud.y + 8 * s, 34 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 36 * s, cloud.y + 8 * s, 36 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The big red barn with white trim, scrolling slowly in the distance. */
function drawBarn(ctx, scrollX) {
  const bx = 900 - ((scrollX * 0.25) % 1600);
  const by = 470;
  ctx.save();
  ctx.translate(bx, by);
  // Walls.
  ctx.fillStyle = '#a83226';
  ctx.fillRect(-110, -130, 220, 130);
  // Roof.
  ctx.fillStyle = '#7a241a';
  ctx.beginPath();
  ctx.moveTo(-126, -130);
  ctx.lineTo(0, -196);
  ctx.lineTo(126, -130);
  ctx.closePath();
  ctx.fill();
  // Door with a white X.
  ctx.fillStyle = '#f2ead8';
  ctx.fillRect(-34, -78, 68, 78);
  ctx.strokeStyle = '#a83226';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-34, -78);
  ctx.lineTo(34, 0);
  ctx.moveTo(34, -78);
  ctx.lineTo(-34, 0);
  ctx.stroke();
  // Hayloft window.
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath();
  ctx.arc(0, -150, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a241a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-16, -150);
  ctx.lineTo(16, -150);
  ctx.moveTo(0, -166);
  ctx.lineTo(0, -134);
  ctx.stroke();
  ctx.restore();
}

/** A farmhouse kitchen with a smoking chimney (kitchen stage backdrop). */
function drawKitchenHouse(ctx, scrollX) {
  const hx = 950 - ((scrollX * 0.25) % 1600);
  const hy = 480;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.fillStyle = '#c98d5f';
  ctx.fillRect(-120, -120, 240, 120);
  ctx.fillStyle = '#6e3b1f';
  ctx.beginPath();
  ctx.moveTo(-136, -120);
  ctx.lineTo(0, -186);
  ctx.lineTo(136, -120);
  ctx.closePath();
  ctx.fill();
  // Chimney with smoke puffs.
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(70, -190, 30, 74);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  const t = (Date.now() / 900) % 1;
  ctx.beginPath();
  ctx.arc(85, -210 - t * 40, 10 + t * 12, 0, Math.PI * 2);
  ctx.fill();
  // Windows glowing warm: dinner is cooking in there.
  ctx.fillStyle = '#ffd94a';
  ctx.fillRect(-96, -90, 44, 44);
  ctx.fillRect(52, -90, 44, 44);
  ctx.strokeStyle = '#6e3b1f';
  ctx.lineWidth = 4;
  ctx.strokeRect(-96, -90, 44, 44);
  ctx.strokeRect(52, -90, 44, 44);
  ctx.restore();
}

/** Pine trees for the forest gate (freedom ahead). */
function drawPineTrees(ctx, scrollX) {
  for (let i = 0; i < 7; i++) {
    const tx = ((i * 260 - scrollX * 0.3) % 1560 + 1560) % 1560 - 140;
    const th = 150 + (i % 3) * 30;
    ctx.fillStyle = '#3f6b2f';
    ctx.beginPath();
    ctx.moveTo(tx, 600 - th);
    ctx.lineTo(tx - 46, 600 - th + 120);
    ctx.lineTo(tx + 46, 600 - th + 120);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tx, 600 - th - 50);
    ctx.lineTo(tx - 34, 600 - th + 40);
    ctx.lineTo(tx + 34, 600 - th + 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6e4a26';
    ctx.fillRect(tx - 7, 600 - 34, 14, 34);
  }
}

/** Draw every obstacle, corn and hay bale in the world. */
export function drawWorldObjects(ctx, world, nowMs) {
  for (const bale of world.hayBales) drawHayBale(ctx, bale);
  for (const corn of world.corns) drawCorn(ctx, corn, nowMs);
  for (const obstacle of world.obstacles) {
    if (obstacle.kind === 'fence') drawFence(ctx, obstacle);
    else if (obstacle.kind === 'pumpkin') drawPumpkin(ctx, obstacle);
    else if (obstacle.kind === 'knife') drawKnife(ctx, obstacle, nowMs);
    else if (obstacle.kind === 'oven') drawOven(ctx, obstacle, nowMs);
  }
}

/** A golden hay bale — the turkey's hiding spot. */
function drawHayBale(ctx, bale) {
  const x = bale.x;
  ctx.save();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.roundRect(x, GROUND_Y - 62, bale.w, 62, 12);
  ctx.fill();
  ctx.strokeStyle = '#b9832a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, GROUND_Y - 62, bale.w, 62, 12);
  ctx.stroke();
  // Straw lines.
  ctx.strokeStyle = 'rgba(140, 100, 20, 0.6)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = GROUND_Y - 52 + i * 11;
    ctx.beginPath();
    ctx.moveTo(x + 8, y);
    ctx.lineTo(x + bale.w - 8, y + 4);
    ctx.stroke();
  }
  // A little "HIDE!" hint tag.
  ctx.fillStyle = '#5a3a17';
  ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HIDE!', x + bale.w / 2, GROUND_Y - 70);
  ctx.restore();
}

/** A corn cob (golden ones give a sprint burst). */
function drawCorn(ctx, corn, nowMs) {
  const bobY = Math.sin(corn.bob) * 5;
  const y = corn.y + bobY;
  ctx.save();
  ctx.translate(corn.x, y);
  if (corn.golden) {
    ctx.fillStyle = 'rgba(255, 217, 74, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(nowMs / 200) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cob.
  ctx.fillStyle = corn.golden ? '#ffd94a' : '#f2c531';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 130, 10, 0.5)';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(i * 5, 0, 2, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Husk leaves.
  ctx.fillStyle = '#5d9c3f';
  ctx.beginPath();
  ctx.moveTo(-8, 8);
  ctx.lineTo(-16, 24);
  ctx.lineTo(-2, 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(16, 24);
  ctx.lineTo(2, 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** A wooden fence to jump over. */
function drawFence(ctx, obstacle) {
  const x = obstacle.x;
  const y = obstacle.y;
  ctx.save();
  ctx.fillStyle = '#8a6a3b';
  ctx.fillRect(x - 6, y, 10, 64);
  ctx.fillRect(x + obstacle.w - 4, y, 10, 64);
  ctx.fillStyle = '#a5814a';
  ctx.fillRect(x - 10, y + 10, obstacle.w + 20, 9);
  ctx.fillRect(x - 10, y + 34, obstacle.w + 20, 9);
  ctx.fillStyle = '#c9a35f';
  ctx.fillRect(x - 10, y + 10, obstacle.w + 20, 3);
  ctx.restore();
}

/** A rolling pumpkin with a grumpy carved face. */
function drawPumpkin(ctx, obstacle) {
  const cx = obstacle.x + obstacle.w / 2;
  const cy = obstacle.y + obstacle.h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(obstacle.spin);
  ctx.fillStyle = '#e8862a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d96f16';
  ctx.beginPath();
  ctx.ellipse(-10, 0, 8, 22, 0, 0, Math.PI * 2);
  ctx.ellipse(10, 0, 8, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  // Carved grumpy face.
  ctx.fillStyle = '#3a1e05';
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(4, -4);
  ctx.lineTo(14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-10, 10);
  ctx.lineTo(10, 10);
  ctx.lineTo(6, 15);
  ctx.lineTo(-6, 15);
  ctx.closePath();
  ctx.fill();
  // Stem.
  ctx.fillStyle = '#4e7a35';
  ctx.fillRect(-3, -30, 6, 10);
  ctx.restore();
}

/** A spinning carving knife — the sharpest thing in the kitchen. */
function drawKnife(ctx, obstacle, nowMs) {
  const cx = obstacle.x + obstacle.w / 2;
  const cy = obstacle.y + obstacle.h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(obstacle.spin);
  // Blade.
  ctx.fillStyle = '#d7dde3';
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(14, -9);
  ctx.lineTo(34, 0);
  ctx.lineTo(14, 9);
  ctx.lineTo(-34, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-30, -4);
  ctx.lineTo(10, -6);
  ctx.lineTo(-30, 0);
  ctx.closePath();
  ctx.fill();
  // Handle.
  ctx.fillStyle = '#5a3a17';
  ctx.beginPath();
  ctx.roundRect(-52, -7, 20, 14, 5);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  ctx.fillRect(-36, -7, 4, 14);
  ctx.restore();
  // Glint.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const glint = (Math.sin(nowMs / 160) + 1) / 2;
  ctx.beginPath();
  ctx.arc(cx + 10 - glint * 20, cy - 8, 3, 0, Math.PI * 2);
  ctx.fill();
}

/** A brick oven with a flame jet that fires in bursts. */
function drawOven(ctx, obstacle, nowMs) {
  const x = obstacle.x;
  const y = obstacle.y;
  ctx.save();
  // Brick body.
  ctx.fillStyle = '#9c4a2f';
  ctx.beginPath();
  ctx.roundRect(x, y, obstacle.w, obstacle.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 20, 5, 0.5)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 12 + row * 26);
    ctx.lineTo(x + obstacle.w - 4, y + 12 + row * 26);
    ctx.stroke();
  }
  // Chimney.
  ctx.fillStyle = '#7a3520';
  ctx.fillRect(x + obstacle.w - 30, y - 26, 22, 26);
  // Oven door: a glowing mouth.
  ctx.fillStyle = '#3a1408';
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 34, obstacle.w - 28, 56, 10);
  ctx.fill();
  // Fire inside the mouth.
  const flicker = 0.7 + Math.sin(nowMs / 90) * 0.3;
  ctx.fillStyle = `rgba(255, ${Math.floor(120 + 60 * flicker)}, 20, ${0.75 * flicker})`;
  ctx.beginPath();
  ctx.ellipse(x + obstacle.w / 2, y + 66, 26, 16 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  // Flame jet bursting out of the top when it fires.
  if (obstacle.flame > 0) {
    const f = obstacle.flame;
    const flameH = 90 * f;
    const flameGradient = ctx.createLinearGradient(0, y, 0, y - flameH);
    flameGradient.addColorStop(0, 'rgba(255, 200, 40, 0.95)');
    flameGradient.addColorStop(0.6, 'rgba(255, 110, 20, 0.9)');
    flameGradient.addColorStop(1, 'rgba(255, 60, 10, 0)');
    ctx.fillStyle = flameGradient;
    ctx.beginPath();
    ctx.moveTo(x + 18, y);
    ctx.quadraticCurveTo(x + obstacle.w / 2 - 18, y - flameH * 0.7, x + obstacle.w / 2, y - flameH);
    ctx.quadraticCurveTo(x + obstacle.w / 2 + 18, y - flameH * 0.7, x + obstacle.w - 18, y);
    ctx.closePath();
    ctx.fill();
    // "HOT!" warning.
    ctx.fillStyle = '#fff3b0';
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOT!', x + obstacle.w / 2, y - flameH - 8);
  }
  // A roasting pan on top, for menace.
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(x + 8, y - 8, obstacle.w - 16, 8);
  ctx.restore();
}
