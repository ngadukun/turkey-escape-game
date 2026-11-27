// farmer.js — Old Farmer Bram: the chaser. His AI is simple and readable:
// he runs after the turkey, closes the gap when the turkey stumbles, slows
// to a confused "search" when the turkey hides in a hay bale, and grabs the
// turkey when the gap closes. He is drawn in code: straw hat, beard,
// overalls and a pitchfork.

export const FARMER_WIDTH = 84;
export const FARMER_HEIGHT = 118;

/** Fresh farmer state at the start of a run. */
export function makeFarmer() {
  return {
    gap: 300,          // pixels behind the turkey; 0 means caught
    runPhase: 0,
    searching: false,  // paused, scratching his head, scanning the hay
    searchTimer: 0,
    grabReach: 0,      // lunge animation when he is about to grab
    shoutTimer: 0,     // "COME BACK HERE!" bubble timer
  };
}

/**
 * Step the farmer AI for dt seconds.
 * gapShrink: base pressure per second (grows with distance).
 * Returns 'caught' when the gap closes, otherwise 'chasing'.
 */
export function updateFarmer(farmer, turkey, dt, gapShrink, nowMs) {
  farmer.runPhase += dt * 11;
  if (farmer.shoutTimer > 0) farmer.shoutTimer -= dt;

  if (farmer.searching) {
    // He has lost the turkey: stand still, look around, then give up ground.
    farmer.searchTimer -= dt;
    farmer.gap += 90 * dt; // the turkey slips further away
    if (farmer.searchTimer <= 0) {
      farmer.searching = false;
      farmer.shoutTimer = 1.6;
    }
    return 'chasing';
  }

  if (turkey.hiding) {
    // The turkey ducked into a hay bale right in front of him: he stops and
    // searches the hay instead of running past.
    farmer.searching = true;
    farmer.searchTimer = 1.8;
    farmer.shoutTimer = 0;
    return 'chasing';
  }

  // Chase: the gap shrinks steadily, faster when the turkey is hurt or slow.
  farmer.gap -= gapShrink * dt;
  if (farmer.gap < 130) farmer.grabReach = Math.min(1, farmer.grabReach + dt * 4);
  else farmer.grabReach = Math.max(0, farmer.grabReach - dt * 3);

  if (farmer.gap <= 0) {
    farmer.gap = 0;
    return 'caught';
  }
  return 'chasing';
}

/** The turkey stumbled: the farmer surges forward by extra pixels. */
export function farmerSurge(farmer, pixels) {
  farmer.gap = Math.max(0, farmer.gap - pixels);
}

/** The turkey dashed away (golden corn): the farmer falls behind. */
export function farmerFallBehind(farmer, pixels) {
  farmer.gap = Math.min(520, farmer.gap + pixels);
}

/** How close the farmer is, 0 (far) to 1 (about to grab). */
export function farmerThreat(farmer) {
  return Math.max(0, Math.min(1, 1 - farmer.gap / 320));
}

/** Draw the farmer at his screen position (turkey.x - gap). */
export function drawFarmer(ctx, farmer, turkeyX, groundY) {
  const x = turkeyX - farmer.gap - 40;
  const y = groundY;
  const legSwing = Math.sin(farmer.runPhase) * 16;
  const lunge = farmer.grabReach * 26;
  const searching = farmer.searching;

  ctx.save();
  ctx.translate(x, y);

  // Shadow.
  ctx.fillStyle = 'rgba(60, 35, 10, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs: blue overalls, running hard (or planted while searching).
  ctx.strokeStyle = '#2f4d8f';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -46);
  ctx.lineTo(-10 + (searching ? 2 : legSwing), 0);
  ctx.moveTo(10, -46);
  ctx.lineTo(10 - (searching ? 2 : legSwing), 0);
  ctx.stroke();
  // Boots.
  ctx.fillStyle = '#5a3a17';
  ctx.fillRect(-16 + (searching ? 2 : legSwing) - 4, -6, 14, 7);
  ctx.fillRect(4 - (searching ? 2 : legSwing), -6, 14, 7);

  // Body: red shirt under blue overalls.
  ctx.fillStyle = '#b03a2e';
  ctx.beginPath();
  ctx.roundRect(-26, -96, 52, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#2f4d8f';
  ctx.beginPath();
  ctx.roundRect(-22, -86, 44, 44, 8);
  ctx.fill();
  // Overall straps.
  ctx.fillStyle = '#2f4d8f';
  ctx.fillRect(-18, -102, 8, 20);
  ctx.fillRect(10, -102, 8, 20);
  // Buttons.
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.arc(-14, -84, 3, 0, Math.PI * 2);
  ctx.arc(14, -84, 3, 0, Math.PI * 2);
  ctx.fill();

  // Pitchfork in his right hand, raised when lunging.
  const forkAngle = -0.5 - farmer.grabReach * 0.5;
  ctx.save();
  ctx.translate(26 + lunge, -70);
  ctx.rotate(forkAngle);
  ctx.strokeStyle = '#8a6a3b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.lineTo(0, -34);
  ctx.stroke();
  ctx.strokeStyle = '#c0c8d0';
  ctx.lineWidth = 3;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 8, -34);
    ctx.lineTo(i * 8, -48);
    ctx.stroke();
  }
  ctx.restore();

  // Left arm pumping (or scratching his head while searching).
  ctx.strokeStyle = '#b03a2e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  if (searching) {
    ctx.moveTo(-24, -84);
    ctx.lineTo(-38, -116);
    ctx.lineTo(-26, -122);
  } else {
    ctx.moveTo(-24, -84);
    ctx.lineTo(-40 - legSwing * 0.5, -58);
  }
  ctx.stroke();

  // Head: round face, big nose, white beard.
  ctx.fillStyle = '#f2c89a';
  ctx.beginPath();
  ctx.arc(0, -112, 20, 0, Math.PI * 2);
  ctx.fill();
  // Beard.
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath();
  ctx.ellipse(2, -98, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Nose.
  ctx.fillStyle = '#e8a878';
  ctx.beginPath();
  ctx.arc(18, -110, 5, 0, Math.PI * 2);
  ctx.fill();
  // Angry eyes (or puzzled while searching).
  ctx.fillStyle = '#1c1c1c';
  if (searching) {
    ctx.beginPath();
    ctx.arc(6, -118, 2.5, 0, Math.PI * 2);
    ctx.arc(15, -118, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Question mark above his head.
    ctx.fillStyle = '#5a3a17';
    ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', 0, -152);
  } else {
    ctx.save();
    ctx.translate(8, -118);
    ctx.rotate(0.35);
    ctx.fillRect(-4, -1.5, 8, 3);
    ctx.restore();
    ctx.save();
    ctx.translate(16, -118);
    ctx.rotate(0.35);
    ctx.fillRect(-4, -1.5, 8, 3);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(8, -114, 2.5, 0, Math.PI * 2);
    ctx.arc(16, -114, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Straw hat.
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(0, -126, 32, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -132, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b03a2e';
  ctx.fillRect(-20, -132, 40, 5);

  ctx.restore();

  // Shout bubble when he loses the turkey.
  if (farmer.shoutTimer > 0) {
    drawFarmerShout(ctx, x, y - 170, 'WHERE DID IT GO?!');
  }
}

/** A shout bubble above the farmer. */
export function drawFarmerShout(ctx, x, y, text) {
  ctx.save();
  ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = 'rgba(255, 245, 220, 0.95)';
  ctx.strokeStyle = '#b03a2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 30, w, 30, 10);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.lineTo(x + 8, y);
  ctx.lineTo(x, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a1f14';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 15);
  ctx.restore();
}
