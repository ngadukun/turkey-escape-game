// render.js — everything drawn on top of the world: the HUD (score,
// distance, lives, farmer threat), the title screen, the pause screen and
// the two end screens (caught / escaped) with their restart buttons.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

/** Draw a chunky rounded panel. */
function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.fillStyle = fill || 'rgba(43, 26, 14, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 150, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** Draw one heart (full or empty) at x, y. */
function drawHeart(ctx, x, y, full, size) {
  const s = size || 15;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 15, s / 15);
  ctx.fillStyle = full ? '#e8452c' : 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.bezierCurveTo(-16, 0, -11, -12, 0, -5);
  ctx.bezierCurveTo(11, -12, 16, 0, 0, 12);
  ctx.fill();
  ctx.restore();
}

/**
 * The in-run HUD: score, distance, lives, stage name, and the farmer
 * threat meter. Always drawn during play (and frozen on the end screens).
 */
export function drawHud(ctx, hud) {
  // Top bar.
  panel(ctx, 16, 14, 430, 66, 'rgba(43, 26, 14, 0.78)');
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('SCORE', 34, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(hud.score), 34, 66);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('DISTANCE', 200, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${Math.floor(hud.distanceM)} m`, 200, 66);

  // Lives (hearts) top-right.
  panel(ctx, 1120, 14, 144, 66, 'rgba(43, 26, 14, 0.78)');
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('LIVES', 1138, 38);
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, 1152 + i * 34, 58, i < hud.lives, 15);
  }

  // Farmer threat meter: a red bar that fills as he closes in.
  const threat = hud.farmerThreat;
  panel(ctx, 460, 14, 380, 66, 'rgba(43, 26, 14, 0.78)');
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FARMER BRAM', 478, 38);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.roundRect(478, 48, 344, 16, 8);
  ctx.fill();
  const threatColor = threat > 0.66 ? '#e8452c' : threat > 0.33 ? '#f08c1e' : '#7fae4a';
  ctx.fillStyle = threatColor;
  ctx.beginPath();
  ctx.roundRect(478, 48, Math.max(8, 344 * threat), 16, 8);
  ctx.fill();
  if (threat > 0.66) {
    // Warning under the top bar, clear of every panel.
    ctx.save();
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 5;
    ctx.fillText('⚠ HE IS RIGHT BEHIND YOU!', 650, 118);
    ctx.restore();
  }

  // Stage banner (brief, after each stage change).
  if (hud.stageBanner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, hud.stageBannerTimer);
    ctx.fillStyle = '#fff3d0';
    ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 8;
    ctx.fillText(hud.stageBanner, 640, 150);
    ctx.restore();
  }

  // Floating score popups ("+50", "CLOSE! +25").
  for (const popup of hud.popups) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
    ctx.fillStyle = popup.color || '#ffd94a';
    ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 4;
    ctx.fillText(popup.text, popup.x, popup.y);
    ctx.restore();
  }

  // Bottom hint bar.
  ctx.fillStyle = 'rgba(43, 26, 14, 0.55)';
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPACE / ↑ jump   •   ↓ duck & hide in hay   •   ← → nudge   •   P pause   •   M mute', 640, 706);
}

/** A big clickable button; returns its rect for hit-testing. */
export function drawButton(ctx, cx, y, label, sublabel) {
  ctx.save();
  ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
  const w = Math.max(280, ctx.measureText(label).width + 64);
  const h = sublabel ? 66 : 56;
  const x = cx - w / 2;
  ctx.fillStyle = '#e8862a';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#fff3d0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff8e8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, y + (sublabel ? 22 : h / 2));
  if (sublabel) {
    ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffe9c0';
    ctx.fillText(sublabel, cx, y + 46);
  }
  ctx.restore();
  return { x, y, w, h };
}

/** The title screen: big logo, the turkey and the farmer, how to play. */
export function drawTitleScreen(ctx, nowMs) {
  // Warm autumn backdrop.
  const gradient = ctx.createLinearGradient(0, 0, 0, 720);
  gradient.addColorStop(0, '#f7b733');
  gradient.addColorStop(0.6, '#fde9b8');
  gradient.addColorStop(1, '#e8a34a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 720);

  // Falling leaves.
  ctx.fillStyle = 'rgba(200, 90, 20, 0.5)';
  for (let i = 0; i < 14; i++) {
    const lx = (i * 173 + nowMs * 0.03 * (1 + (i % 3) * 0.4)) % 1320 - 20;
    const ly = (i * 97 + nowMs * 0.05 * (1 + (i % 2) * 0.5)) % 760 - 20;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate((nowMs / 900 + i) % (Math.PI * 2));
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Title.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(120, 50, 0, 0.45)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#7a2d12';
  ctx.font = 'bold 84px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText("GIBLET'S", 640, 150);
  ctx.fillText('GREAT ESCAPE', 640, 238);
  ctx.restore();
  ctx.fillStyle = '#a83226';
  ctx.font = 'bold 28px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A turkey escape game — Thanksgiving is coming. Run!', 640, 286);

  // How to play panel.
  panel(ctx, 300, 330, 680, 178, 'rgba(43, 26, 14, 0.82)');
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOW TO PLAY', 330, 362);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('SPACE / W / ↑  — jump over fences, pumpkins and knives', 330, 392);
  ctx.fillText('↓ / S  — duck, and hide inside hay bales to lose the farmer', 330, 418);
  ctx.fillText('← → / A D  — nudge forwards or back  •  click or tap also works', 330, 444);
  ctx.fillStyle = '#ffd94a';
  ctx.fillText('Grab corn for points. Golden corn = a sprint burst.', 330, 470);
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Reach the forest gate at 1400 m before Farmer Bram grabs you!', 330, 494);

  // Start button (pulsing).
  const pulse = 1 + Math.sin(nowMs / 300) * 0.04;
  ctx.save();
  ctx.translate(640, 556);
  ctx.scale(pulse, pulse);
  ctx.translate(-640, -556);
  drawButton(ctx, 640, 528, '▶  START THE ESCAPE', 'or press ENTER');
  ctx.restore();

  ctx.fillStyle = 'rgba(90, 58, 23, 0.85)';
  ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('An original game — art, music and sounds drawn and played in code. No turkeys were harmed.', 640, 640);
  ctx.fillText('P pause  •  M mute  •  best played with keyboard + mouse', 640, 664);
}

/** The pause overlay. */
export function drawPauseScreen(ctx) {
  ctx.fillStyle = 'rgba(30, 18, 8, 0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#fff3d0';
  ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', 640, 330);
  ctx.font = '22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffd94a';
  ctx.fillText('Press P or click to keep running', 640, 380);
}

/** The end screen for both outcomes. Returns the restart button rect. */
export function drawEndScreen(ctx, end) {
  const escaped = end.outcome === 'escaped';
  ctx.fillStyle = escaped ? 'rgba(20, 60, 20, 0.55)' : 'rgba(60, 10, 5, 0.6)';
  ctx.fillRect(0, 0, 1280, 720);

  panel(ctx, 290, 120, 700, 400, escaped ? 'rgba(24, 70, 30, 0.92)' : 'rgba(70, 18, 10, 0.92)');
  ctx.textAlign = 'center';
  ctx.fillStyle = escaped ? '#b8e986' : '#ff9a7a';
  ctx.font = 'bold 72px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(escaped ? 'ESCAPED!' : 'CAUGHT!', 640, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px "Trebuchet MS", Verdana, sans-serif';
  if (escaped) {
    ctx.fillText('Giblet made it to the forest gate!', 640, 268);
    ctx.fillText('No Thanksgiving dinner this year — freedom tastes better.', 640, 300);
  } else {
    ctx.fillText('Farmer Bram got his turkey after all…', 640, 268);
    ctx.fillText('Thanksgiving dinner is back on the menu. So close!', 640, 300);
  }

  // Final stats.
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('FINAL SCORE', 500, 360);
  ctx.fillText('DISTANCE', 780, 360);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(String(end.score), 500, 410);
  ctx.fillText(`${Math.floor(end.distanceM)} m`, 780, 410);
  ctx.fillStyle = '#ffd94a';
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`Corn collected: ${end.corn}   •   Near misses: ${end.nearMisses}`, 640, 452);
  if (end.best) {
    ctx.fillStyle = '#b8e986';
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('★ NEW BEST SCORE! ★', 640, 486);
  }

  const button = drawButton(ctx, 640, 548, '↻  RUN AGAIN', 'or press ENTER / R');
  return button;
}

/** Small toast in the middle of the screen (e.g. "HIDDEN!"). */
export function drawToast(ctx, toast) {
  if (!toast || toast.life <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, toast.life / 0.5);
  ctx.fillStyle = '#fff3d0';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 6;
  ctx.fillText(toast.text, 640, 210);
  ctx.restore();
}
