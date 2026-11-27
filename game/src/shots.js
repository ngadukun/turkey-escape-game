// shots.js — deterministic scenes for the screenshots. The game reads the
// URL query (?shot=start|play|kitchen|end&seed=N) and sets up an exact,
// repeatable state: title screen, a mid-run farmyard scene, a kitchen scene
// with a firing oven, or the caught end screen. The screenshots are real
// renders of the game's own code, just staged through its public state.
//
// Shot names used by the screenshot script:
//   start   — the title screen
//   play    — a run in the farmyard, HUD on, farmer closing in
//   kitchen  — a run in the kitchen, oven flame firing, knife spinning
//   end     — the caught end screen with final score and restart button

/** Read the ?shot= and ?seed= query parameters, if any. */
export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') || '1', 10);
  if (!shot) return null;
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}

/**
 * Build a staged farmyard scene: turkey mid-run, corn ahead, a fence and a
 * pumpkin in the distance, the farmer closing in behind.
 */
export function stagePlayScene(world, turkey, farmer, random) {
  world.distanceM = 187;
  world.scrollX = 187 * 28;
  world.speed = 330;
  world.stage = worldStageFor(world.distanceM);
  turkey.x = 300;
  turkey.y = 600;
  turkey.onGround = true;
  turkey.runPhase = 2.1;
  farmer.gap = 118;
  farmer.grabReach = 0.7;
  // Corn row right in front of the turkey.
  world.corns = [
    { x: 520, y: 470, golden: false, taken: false, bob: 0.4 },
    { x: 566, y: 452, golden: false, taken: false, bob: 1.1 },
    { x: 612, y: 470, golden: true, taken: false, bob: 0.2 },
    { x: 658, y: 452, golden: false, taken: false, bob: 1.8 },
  ];
  // A fence to jump and a pumpkin rolling in.
  world.obstacles = [
    { id: 1, kind: 'fence', x: 830, y: 536, w: 26, h: 64, passed: false },
    { id: 2, kind: 'pumpkin', x: 1010, y: 548, w: 52, h: 52, spin: 0.8, passed: false },
  ];
  world.hayBales = [{ x: 1160, w: 96, used: false }];
  return { score: 1240, corn: 7, nearMisses: 2 };
}

/**
 * Build a staged kitchen scene: the turkey ducking under a spinning knife
 * while an oven's flame jet fires.
 */
export function stageKitchenScene(world, turkey, farmer, random) {
  world.distanceM = 1053;
  world.scrollX = 1053 * 28;
  world.speed = 470;
  world.stage = worldStageFor(world.distanceM);
  turkey.x = 300;
  turkey.y = 600;
  turkey.onGround = true;
  turkey.ducking = true;
  turkey.runPhase = 4.4;
  farmer.gap = 210;
  farmer.grabReach = 0.2;
  world.corns = [
    { x: 540, y: 430, golden: false, taken: false, bob: 0.9 },
    { x: 586, y: 412, golden: false, taken: false, bob: 0.1 },
  ];
  world.obstacles = [
    {
      id: 1, kind: 'knife', x: 700, y: 450, w: 74, h: 22,
      spin: 0.6, floating: true, passed: false,
    },
    {
      id: 2, kind: 'oven', x: 900, y: 490, w: 110, h: 110,
      flame: 0.85, flamePhase: 1.2, passed: false,
    },
    {
      id: 3, kind: 'knife', x: 1120, y: 504, w: 74, h: 22,
      spin: 2.4, floating: false, passed: false,
    },
  ];
  world.hayBales = [];
  return { score: 5870, corn: 19, nearMisses: 6 };
}

/**
 * Build the caught end screen state: the run is over, the farmer caught
 * the turkey at 612 m with a final score.
 */
export function stageEndScene() {
  return {
    outcome: 'caught',
    score: 3420,
    distanceM: 612,
    corn: 12,
    nearMisses: 4,
    best: true,
  };
}

/** Look up a stage for a distance without importing the whole world table. */
function worldStageFor(distanceM) {
  // Mirrors world.js STAGES; kept local so shots stay self-contained.
  const stages = [
    { id: 'farmyard', name: 'THE FARMYARD', from: 0, to: 400,
      skyTop: '#f7b733', skyBottom: '#fde9b8', ground: '#b98a3e', grass: '#7fae4a' },
    { id: 'barnyard', name: 'THE BARNYARD', from: 400, to: 900,
      skyTop: '#e8873a', skyBottom: '#ffd9a0', ground: '#a87c33', grass: '#6f9c3f' },
    { id: 'kitchen', name: 'THE KITCHEN', from: 900, to: 1400,
      skyTop: '#c96a2e', skyBottom: '#f7c873', ground: '#8a5a30', grass: '#5d8438' },
    { id: 'forest', name: 'THE FOREST GATE', from: 1400, to: Infinity,
      skyTop: '#4a7a3f', skyBottom: '#b8d98a', ground: '#6f8f4a', grass: '#4e7a35' },
  ];
  for (const stage of stages) {
    if (distanceM >= stage.from && distanceM < stage.to) return stage;
  }
  return stages[stages.length - 1];
}
