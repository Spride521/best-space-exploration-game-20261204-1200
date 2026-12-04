// render.js — draws the whole system on one canvas. One job: make Kestrel
// read as a place — glowing star, banded planets, belt, ship, scan beam.

import { WORLD } from './config.js';
import { planetPosition, stationPosition, anomalyPosition } from './world.js';

function drawPlanet(ctx, x, y, p, time) {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, p.size * 0.4, 0, 0, p.size * 2.1);
  glow.addColorStop(0, p.color + '44');
  glow.addColorStop(1, p.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, p.size * 2.1, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(-p.size * 0.35, -p.size * 0.35, p.size * 0.1, 0, 0, p.size);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
  // Surface bands / craters so each world reads differently.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(0, i * p.size * 0.4, p.size * 0.82, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  if (p.scanned) {
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(0, 0, p.size + 9, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Name label.
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.name, 0, p.size + 22);
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 12;
    const grad = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    grad.addColorStop(0, 'rgba(255,200,90,0.95)');
    grad.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(-12 - flick, 0); ctx.lineTo(-12, 5); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#7fa8e0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -9); ctx.lineTo(-5, 0); ctx.lineTo(-10, 9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#59d6ff';
  ctx.beginPath(); ctx.arc(4, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function render(ctx, view, game) {
  const { world, ship, camera } = game;
  const w = view.width, h = view.height;
  ctx.clearRect(0, 0, w, h);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(1, '#0a1024');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2 - camera.x, h / 2 - camera.y);
  // On the title screen the world clock is frozen at 0; animate twinkle,
  // drift and rotation on the separate visual clock instead.
  const t = game.phase === 'title' ? game.visualTime : world.time;

  // Starfield (parallax 0.4 so it feels deep).
  for (const s of world.starfield) {
    const a = 0.45 + 0.4 * Math.sin(t * 1.5 + s.tw);
    ctx.fillStyle = s.warm ? `rgba(255,220,170,${a})` : `rgba(220,230,255,${a})`;
    ctx.fillRect(s.x * 0.4 + camera.x * 0.6, s.y * 0.4 + camera.y * 0.6, s.r, s.r);
  }

  // Orbit guides.
  ctx.strokeStyle = 'rgba(140,170,255,0.10)';
  ctx.lineWidth = 1;
  for (const p of world.planets) {
    ctx.beginPath(); ctx.arc(0, 0, p.orbit, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, world.station.orbit, 0, Math.PI * 2); ctx.stroke();

  // The star.
  const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, WORLD.starRadius * 3);
  sg.addColorStop(0, 'rgba(255,214,120,0.85)');
  sg.addColorStop(0.25, 'rgba(255,160,60,0.35)');
  sg.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(0, 0, WORLD.starRadius * 3, 0, Math.PI * 2); ctx.fill();
  const core = ctx.createRadialGradient(-20, -20, 10, 0, 0, WORLD.starRadius);
  core.addColorStop(0, '#fff3c4');
  core.addColorStop(0.6, '#ffb347');
  core.addColorStop(1, '#e2583e');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(0, 0, WORLD.starRadius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Kestrel 恒星', 0, WORLD.starRadius + 24);

  // Solar flare ring.
  const f = world.flare;
  if (f.active && world.time >= f.warnUntil) {
    ctx.strokeStyle = 'rgba(255,90,40,0.75)';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, f.ringRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,180,80,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, f.ringRadius + 14, 0, Math.PI * 2); ctx.stroke();
  }

  // Asteroid belt.
  for (const a of world.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#8a7f74';
    ctx.strokeStyle = '#5a5148';
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.6);
    ctx.lineTo(-a.r * 0.3, -a.r);
    ctx.lineTo(a.r * 0.8, -a.r * 0.4);
    ctx.lineTo(a.r, a.r * 0.5);
    ctx.lineTo(a.r * 0.2, a.r);
    ctx.lineTo(-a.r * 0.7, a.r * 0.7);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Anomalies.
  for (const a of world.anomalies) {
    const pos = anomalyPosition(a, t);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    const pulse = 0.5 + 0.3 * Math.sin(t * 2 + a.driftAngle);
    ctx.strokeStyle = a.scanned ? '#7dffb0' : `rgba(255,214,120,${pulse})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(0, 0, a.size + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = a.color;
    ctx.beginPath(); ctx.arc(0, 0, a.size * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(a.scanned ? '✓ ' + a.name : '? ' + a.kind, 0, a.size + 24);
    ctx.restore();
  }

  // Planets.
  for (const p of world.planets) {
    const pos = planetPosition(p);
    drawPlanet(ctx, pos.x, pos.y, p, t);
  }

  // Home station.
  const sp = stationPosition(world);
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = '#9fe8ff';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, world.station.size, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, world.station.size * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.rotate(-t * 0.15);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('灯塔站 Beacon', 0, world.station.size + 22);
  ctx.restore();

  // Waypoint marker + autopilot line.
  if (game.waypoint) {
    ctx.strokeStyle = 'rgba(89,214,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(game.waypoint.x, game.waypoint.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(game.waypoint.x, game.waypoint.y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(game.waypoint.x, game.waypoint.y, 3, 0, Math.PI * 2); ctx.fillStyle = '#59d6ff'; ctx.fill();
  }

  // Scan beam while scanning.
  if (game.scanTarget) {
    const tp = game.scanTargetPos;
    const prog = game.scanProgress;
    ctx.strokeStyle = `rgba(125,255,176,${0.4 + 0.5 * prog})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(tp.x, tp.y); ctx.stroke();
    ctx.beginPath(); ctx.arc(tp.x, tp.y, 8 + prog * 26, 0, Math.PI * 2); ctx.stroke();
  }

  drawShip(ctx, ship, t);
  ctx.restore();

  // Vignette + flare warning banner space is DOM; canvas stays clean.
}
