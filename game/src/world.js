// world.js — builds the Kestrel system: star, planets, station, anomalies,
// asteroid belt and the background starfield. One job: the map and its motion.

import { WORLD, PLANETS, ANOMALIES, STATION, FLARE } from './config.js';
import { makeRng, range } from './random.js';

export function buildWorld() {
  const rng = makeRng(WORLD.seed);
  const starfield = [];
  for (let i = 0; i < 520; i++) {
    starfield.push({
      x: range(rng, -WORLD.systemRadius, WORLD.systemRadius),
      y: range(rng, -WORLD.systemRadius, WORLD.systemRadius),
      r: range(rng, 0.6, 2.2),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.22,
    });
  }
  const planets = PLANETS.map((p, i) => ({
    ...p,
    angle: (i / PLANETS.length) * Math.PI * 2 + range(rng, -0.4, 0.4),
    scanned: false,
    harvested: 0,
  }));
  const anomalies = ANOMALIES.map((a) => ({
    ...a,
    driftAngle: range(rng, 0, Math.PI * 2),
    driftSpeed: range(rng, 0.008, 0.02),
    scanned: false,
  }));
  const asteroids = [];
  for (let i = 0; i < WORLD.asteroidCount; i++) {
    const a = range(rng, 0, Math.PI * 2);
    const r = range(rng, WORLD.asteroidBeltInner, WORLD.asteroidBeltOuter);
    asteroids.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      r: range(rng, 5, 15),
      spin: range(rng, -1.2, 1.2),
      rot: range(rng, 0, Math.PI * 2),
      orbitSpeed: range(rng, 0.008, 0.02) * (rng() < 0.5 ? 1 : -1),
      angle: a,
      radius: r,
    });
  }
  return {
    starfield,
    planets,
    anomalies,
    asteroids,
    station: { ...STATION, angle: 0.6, scanned: false },
    flare: { nextAt: FLARE.firstAtSeconds, warnUntil: 0, ringRadius: 0, active: false },
    time: 0,
  };
}

export function planetPosition(p) {
  return { x: Math.cos(p.angle) * p.orbit, y: Math.sin(p.angle) * p.orbit };
}

export function stationPosition(world) {
  const s = world.station;
  return { x: Math.cos(s.angle) * s.orbit, y: Math.sin(s.angle) * s.orbit };
}

export function anomalyPosition(a, time) {
  const wob = Math.sin(time * a.driftSpeed + a.driftAngle) * 40;
  return { x: a.x + wob, y: a.y + Math.cos(time * a.driftSpeed) * 40 };
}

export function updateWorld(world, dt) {
  world.time += dt;
  for (const p of world.planets) p.angle += p.speed * dt;
  world.station.angle += world.station.speed * dt;
  for (const a of world.asteroids) {
    a.angle += a.orbitSpeed * dt;
    a.rot += a.spin * dt;
    a.x = Math.cos(a.angle) * a.radius;
    a.y = Math.sin(a.angle) * a.radius;
  }
  // Solar flare schedule: warn, then an expanding damage ring from the star.
  const f = world.flare;
  if (!f.active && world.time >= f.nextAt) {
    f.active = true;
    f.warnUntil = world.time + FLARE.warnSeconds;
    f.ringRadius = 0;
  }
  if (f.active && world.time >= f.warnUntil) {
    f.ringRadius += FLARE.ringSpeed * dt;
    if (f.ringRadius > WORLD.systemRadius + 400) {
      f.active = false;
      f.nextAt = world.time + FLARE.everySeconds;
    }
  }
}

export function discoveriesTotal(world) {
  return world.planets.length + world.anomalies.length;
}

export function discoveriesDone(world) {
  const p = world.planets.filter((x) => x.scanned).length;
  const a = world.anomalies.filter((x) => x.scanned).length;
  return p + a;
}
