// main.js — the game loop, rules and HUD. One job: run the mission — fly, scan,
// harvest, survive the star, and bring the data home to Beacon station.

import { WORLD, SHIP, SCAN, HARVEST, FLARE, MESSAGES } from './config.js';
import { buildWorld, planetPosition, stationPosition, anomalyPosition, updateWorld, discoveriesTotal, discoveriesDone } from './world.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');
const audio = createAudio();
const input = createInput(canvas, minimap);

const $ = (id) => document.getElementById(id);
const hud = {
  fuel: $('hud-fuel'), fuelText: $('hud-fuel-text'),
  hull: $('hud-hull'), hullText: $('hud-hull-text'),
  ore: $('hud-ore'), data: $('hud-data'),
  credits: $('hud-credits'), clock: $('hud-clock'), objective: $('hud-objective'),
  log: $('discovery-log'), banner: $('banner'), hint: $('hint'),
  screenTitle: $('screen-title'), screenHowto: $('screen-howto'),
  screenEnd: $('screen-end'), endTitle: $('end-title'), endText: $('end-text'),
  endStats: $('end-stats'),
};

function freshShip(world) {
  const sp = stationPosition(world);
  return {
    x: sp.x + 90, y: sp.y + 40, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.maxFuel, hull: SHIP.maxHull, ore: 0, data: 0, credits: 0,
    thrusting: false, invulnUntil: 0, strandedTimer: 0,
  };
}

function newGame() {
  const world = buildWorld();
  return {
    world,
    ship: freshShip(world),
    phase: 'title', // title | playing | won | lost
    camera: { x: 0, y: 0 },
    waypoint: null,
    scanTarget: null,
    scanTargetPos: null,
    scanProgress: 0,
    logEntries: [],
    flareWarned: false,
    endReason: '',
    score: 0,
    visualTime: 0, // title-screen animation clock; the mission clock stays at 0 until launch
  };
}

let game = newGame();
let lastTime = performance.now();

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function logDiscovery(game, title, text) {
  game.logEntries.unshift({ time: game.world.time, title, text });
  if (game.logEntries.length > 8) game.logEntries.pop();
  const el = document.createElement('div');
  el.className = 'log-entry';
  el.innerHTML = `<b>[${fmtClock(game.world.time)}] ${title}</b><span>${text}</span>`;
  hud.log.prepend(el);
  while (hud.log.children.length > 8) hud.log.lastChild.remove();
  audio.discovery();
}

function nearestTarget(game) {
  const { world, ship } = game;
  let best = null, bestD = WORLD.scanRange;
  for (const p of world.planets) {
    if (p.scanned) continue;
    const pos = planetPosition(p);
    const d = Math.hypot(pos.x - ship.x, pos.y - ship.y) - p.size;
    if (d < bestD) { bestD = d; best = { kind: 'planet', ref: p, pos }; }
  }
  for (const a of world.anomalies) {
    if (a.scanned) continue;
    const pos = anomalyPosition(a, world.time);
    const d = Math.hypot(pos.x - ship.x, pos.y - ship.y) - a.size;
    if (d < bestD) { bestD = d; best = { kind: 'anomaly', ref: a, pos }; }
  }
  return best;
}

function nearestPlanetForHarvest(game) {
  const { world, ship } = game;
  for (const p of world.planets) {
    const pos = planetPosition(p);
    const d = Math.hypot(pos.x - ship.x, pos.y - ship.y) - p.size;
    if (d < WORLD.harvestRange) return { ref: p, pos };
  }
  return null;
}

function scoreOf(game) {
  const s = game.ship;
  // Whole units only, matching the floored numbers the HUD and end screen show.
  return Math.floor(s.data) * 100 + Math.floor(s.ore) * 5 + s.credits * 2
    + Math.max(0, Math.floor(s.hull))
    + Math.max(0, WORLD.missionParSeconds - Math.floor(game.world.time));
}

// Sell whole ore at Beacon: one rule shared by docking service and the win
// check, so both sell the same units for the same credits.
function sellOre(game) {
  const ship = game.ship;
  const sold = Math.floor(ship.ore);
  if (sold > 0) {
    ship.credits += sold * HARVEST.creditsPerOre;
    ship.ore -= sold;
  }
  return sold;
}

function endGame(game, won, reason) {
  game.phase = won ? 'won' : 'lost';
  game.endReason = reason;
  game.score = scoreOf(game);
  audio.setThrust(false);
  if (won) audio.victory(); else audio.alarm();
  hud.endTitle.textContent = won ? '任务完成 · MISSION COMPLETE' : '任务失败 · MISSION FAILED';
  hud.endTitle.className = won ? 'win' : 'lose';
  hud.endText.textContent = reason;
  hud.endStats.innerHTML =
    `数据 Data <b>${game.ship.data}</b> · 矿石 Ore <b>${game.ship.ore}</b> · 信用点 Credits <b>${game.ship.credits}</b><br>` +
    `发现 Discoveries <b>${discoveriesDone(game.world)} / ${discoveriesTotal(game.world)}</b> · 用时 Time <b>${fmtClock(game.world.time)}</b><br>` +
    `最终得分 Score <b>${game.score}</b>`;
  hud.screenEnd.classList.remove('hidden');
  hud.screenTitle.classList.add('hidden');
}

function tryWinCheck(game) {
  const { world, ship } = game;
  if (discoveriesDone(world) < discoveriesTotal(world)) return;
  const sp = stationPosition(world);
  const d = Math.hypot(sp.x - ship.x, sp.y - ship.y);
  // Same arrival range as the docking service: the win only fires once the
  // player is close enough to have been serviced.
  if (d < WORLD.stationDockRange) {
    const oreSold = sellOre(game);
    const soldText = oreSold > 0 ? `，${oreSold} 单位矿石已在灯塔站出售` : '';
    endGame(game, true, `全部 ${discoveriesTotal(world)} 处目标勘测完毕${soldText}，数据安全送达。Kestrel 星系的星图从此有了你的名字。`);
  }
}

function updatePlaying(game, dt, ctl) {
  const { world, ship } = game;
  updateWorld(world, dt);

  // Steering: manual turn, or autopilot toward a clicked waypoint.
  // Manual steering or braking cancels the waypoint: the player is in charge.
  if (game.waypoint && (ctl.turnLeft || ctl.turnRight || ctl.brake)) game.waypoint = null;
  let autoThrust = false;
  if (game.waypoint) {
    const dx = game.waypoint.x - ship.x, dy = game.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
    if (dist < 30) {
      game.waypoint = null; // arrived
    } else {
      // Only thrust once roughly facing the target; brake on approach so the
      // ship settles at the waypoint instead of overshooting it.
      autoThrust = Math.abs(diff) < 0.6;
      const speedNow = Math.hypot(ship.vx, ship.vy);
      if (dist < 150 && speedNow > 50) {
        const cut = Math.min(speedNow - 50, SHIP.brakeAccel * dt);
        ship.vx -= (ship.vx / speedNow) * cut;
        ship.vy -= (ship.vy / speedNow) * cut;
      }
    }
  } else {
    if (ctl.turnLeft) ship.angle -= SHIP.turnRate * dt;
    if (ctl.turnRight) ship.angle += SHIP.turnRate * dt;
  }

  const thrusting = (ctl.thrust || autoThrust) && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnPerSecond * dt);
  }
  if (ctl.brake) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 0) {
      const cut = Math.min(sp, SHIP.brakeAccel * dt);
      ship.vx -= (ship.vx / sp) * cut;
      ship.vy -= (ship.vy / sp) * cut;
    }
  }
  const dragF = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragF; ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  audio.setThrust(thrusting);

  // Out of fuel and adrift: a stranded clock starts ticking.
  if (ship.fuel <= 0 && speed < 12) {
    ship.strandedTimer += dt;
    if (ship.strandedTimer > 8) {
      endGame(game, false, '燃料耗尽，萤火号在深空中漂流。应急转换器需要矿石——下次记得留一点燃料回家。');
      return;
    }
  } else ship.strandedTimer = 0;

  // Emergency ore -> fuel conversion.
  if (ctl.convert) {
    if (ship.ore >= SHIP.oreToFuelRate && ship.fuel < SHIP.maxFuel) {
      ship.ore -= SHIP.oreToFuelRate;
      ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + SHIP.oreToFuelGain);
      logDiscovery(game, '应急转换', `消耗 ${SHIP.oreToFuelRate} 矿石，合成 ${SHIP.oreToFuelGain} 燃料。`);
    } else {
      hud.banner.textContent = ship.ore < SHIP.oreToFuelRate ? '矿石不足，无法转换燃料（需要 15 矿石）。' : '燃料已满。';
      hud.banner.classList.remove('hidden');
      setTimeout(() => hud.banner.classList.add('hidden'), 2200);
    }
  }

  // Star heat: too close burns the hull.
  const starD = Math.hypot(ship.x, ship.y);
  if (starD < WORLD.starHeatRadius && world.time > ship.invulnUntil) {
    ship.hull -= 25 * dt;
    if (Math.random() < dt * 2) audio.alarm();
  }
  if (ship.hull <= 0) { endGame(game, false, '船体被恒星高温烧毁。Kestrel 的光芒很美，也很致命。'); return; }

  // Asteroid collisions.
  if (world.time > ship.invulnUntil) {
    for (const a of world.asteroids) {
      const d = Math.hypot(a.x - ship.x, a.y - ship.y);
      if (d < a.r + WORLD.shipRadius) {
        ship.hull -= 12;
        ship.invulnUntil = world.time + 1.2;
        ship.vx = -ship.vx * 0.6; ship.vy = -ship.vy * 0.6;
        audio.thud();
        hud.banner.textContent = '撞上小行星！船体 -12。';
        hud.banner.classList.remove('hidden');
        setTimeout(() => hud.banner.classList.add('hidden'), 1800);
        break;
      }
    }
  }
  if (ship.hull <= 0) { endGame(game, false, '船体在小行星带中解体。碎石比星图更难预测。'); return; }

  // Solar flare ring damage.
  const f = world.flare;
  if (f.active && world.time >= f.warnUntil) {
    if (Math.abs(starD - f.ringRadius) < 26 && world.time > ship.invulnUntil) {
      ship.hull -= FLARE.damage;
      ship.invulnUntil = world.time + 1.5;
      audio.alarm();
      hud.banner.textContent = '太阳耀斑扫过！船体 -18。';
      hud.banner.classList.remove('hidden');
      setTimeout(() => hud.banner.classList.add('hidden'), 1800);
    }
  }
  if (ship.hull <= 0) { endGame(game, false, '太阳耀斑撕碎了船体。预警响起时，记得远离冲击环。'); return; }
  if (f.active && world.time < f.warnUntil && !game.flareWarned) {
    game.flareWarned = true;
    audio.alarm();
    hud.banner.textContent = '⚠ 太阳耀斑预警：冲击环 3 秒后扩散，远离恒星！';
    hud.banner.classList.remove('hidden');
    setTimeout(() => { hud.banner.classList.add('hidden'); game.flareWarned = false; }, 3200);
  }

  // Scanning: hold E near an unscanned planet or anomaly.
  const target = nearestTarget(game);
  if (ctl.scan && target) {
    // Switching targets restarts the scan: progress never carries over.
    if (game.scanTarget !== target.ref) {
      game.scanTarget = target.ref;
      game.scanProgress = 0;
    }
    game.scanTargetPos = target.pos;
    game.scanProgress += dt / SCAN.holdSeconds;
    if (Math.random() < dt * 6) audio.scanTick();
    if (game.scanProgress >= 1) {
      target.ref.scanned = true;
      const gain = target.kind === 'planet' ? SCAN.dataPerPlanet : SCAN.dataPerAnomaly;
      ship.data += gain;
      logDiscovery(game, `发现：${target.ref.name}`, `${target.ref.blurb}（数据 +${gain}）`);
      game.scanTarget = null;
      game.scanProgress = 0;
    }
  } else if (!game.frozen) {
    game.scanTarget = null;
    game.scanProgress = 0;
  }

  // Harvesting: hold F slow and close to a planet. Each planet's yield is
  // capped, so parking on one world can never farm the score without bound.
  const hp = nearestPlanetForHarvest(game);
  if (ctl.harvest && hp && speed < HARVEST.maxHarvestSpeed) {
    const p = hp.ref;
    const cap = p.yields === 'ore' ? HARVEST.oreCapPerPlanet
      : p.yields === 'data' ? HARVEST.dataCapPerPlanet : Infinity;
    const remaining = cap - p.harvested;
    if (remaining > 0) {
      if (p.yields === 'ore') {
        const gain = Math.min(HARVEST.orePerSecond * dt, remaining);
        ship.ore += gain;
        p.harvested += gain;
        if (Math.random() < dt * 4) audio.harvest();
      } else if (p.yields === 'fuel') {
        ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + HARVEST.fuelPerSecond * dt);
        if (Math.random() < dt * 4) audio.harvest();
      } else {
        const gain = Math.min(1.5 * dt, remaining);
        ship.data += gain;
        p.harvested += gain;
        if (Math.random() < dt * 4) audio.harvest();
      }
    }
  }

  // Docking at Beacon: refuel, repair, sell ore.
  const sp = stationPosition(world);
  const dockD = Math.hypot(sp.x - ship.x, sp.y - ship.y);
  if (dockD < WORLD.stationDockRange) {
    const sold = sellOre(game);
    if (sold > 0) {
      logDiscovery(game, '灯塔站补给', `出售 ${sold} 矿石，获得 ${sold * HARVEST.creditsPerOre} 信用点；燃料与船体已补满。`);
      audio.dock();
    } else if (ship.fuel < SHIP.maxFuel - 1 || ship.hull < SHIP.maxHull - 1) {
      audio.dock();
    }
    ship.fuel = SHIP.maxFuel;
    ship.hull = SHIP.maxHull;
  }

  // Mouse click: set an autopilot waypoint (screen -> world).
  const click = input.consumeClick();
  if (click) {
    if (click.source === 'minimap') {
      // Invert drawMinimap's mapping: px = 75 + (x / R) * 71, R = systemRadius.
      // getBoundingClientRect is the border box; the canvas content box is
      // inset by the 1px border, so subtract it before scaling.
      const rect = minimap.getBoundingClientRect();
      const borderX = (rect.width - minimap.clientWidth) / 2;
      const borderY = (rect.height - minimap.clientHeight) / 2;
      const mx = (click.x - rect.left - borderX) * (minimap.width / minimap.clientWidth);
      const my = (click.y - rect.top - borderY) * (minimap.height / minimap.clientHeight);
      game.waypoint = {
        x: (mx - minimap.width / 2) * WORLD.systemRadius / (minimap.width / 2 - 4),
        y: (my - minimap.height / 2) * WORLD.systemRadius / (minimap.height / 2 - 4),
      };
    } else {
      const rect = canvas.getBoundingClientRect();
      const sx = click.x - rect.left, sy = click.y - rect.top;
      game.waypoint = {
        x: game.camera.x + (sx - canvas.width / 2),
        y: game.camera.y + (sy - canvas.height / 2),
      };
    }
  }
  if (ctl.cancel) game.waypoint = null;
  if (ctl.mute) {
    const muted = audio.toggleMute();
    hud.banner.textContent = muted ? '音效已静音（M 恢复）。' : '音效已开启。';
    hud.banner.classList.remove('hidden');
    setTimeout(() => hud.banner.classList.add('hidden'), 1500);
  }

  tryWinCheck(game);
}

function updateHud(game) {
  const s = game.ship;
  // Numbers live in an overlay span, not inside the shrinking fill, so they
  // stay readable even at 0.
  hud.fuelText.textContent = `${Math.floor(s.fuel)} / ${SHIP.maxFuel}`;
  hud.fuel.style.width = `${s.fuel}%`;
  hud.hullText.textContent = `${Math.floor(s.hull)} / ${SHIP.maxHull}`;
  hud.hull.style.width = `${s.hull}%`;
  hud.ore.textContent = String(Math.floor(s.ore));
  hud.data.textContent = String(Math.floor(s.data));
  hud.credits.textContent = String(s.credits);
  hud.clock.textContent = fmtClock(game.world.time);
  const done = discoveriesDone(game.world), total = discoveriesTotal(game.world);
  hud.objective.textContent = done >= total
    ? `9 / 9 完成！返回灯塔站结算。`
    : `目标：勘测 ${done} / ${total} · 回灯塔站补给`;
  hud.fuel.parentElement.parentElement.classList.toggle('low', s.fuel < 25);
  hud.hull.parentElement.parentElement.classList.toggle('low', s.hull < 30);
  const t = nearestTarget(game);
  const hp = nearestPlanetForHarvest(game);
  const speed = Math.hypot(s.vx, s.vy);
  let hint = '';
  if (game.phase === 'playing') {
    const parts = [];
    if (t) parts.push(`按住 E 扫描「${t.ref.name}」`);
    if (hp) {
      if (speed < HARVEST.maxHarvestSpeed) {
        parts.push(`按住 F 在「${hp.ref.name}」采集（${hp.ref.yields === 'fuel' ? '补充燃料' : hp.ref.yields === 'ore' ? '采矿' : '采样数据'}）`);
      } else {
        parts.push(`速度 ${Math.floor(speed)} 过快，减速到 ${HARVEST.maxHarvestSpeed} 以下才能在「${hp.ref.name}」采集`);
      }
    }
    hint = parts.length ? parts.join(' · ') : 'W 推进 · A/D 转向 · S 制动 · 点击星图自动导航 · E 扫描 · F 采集 · H 矿石换燃料';
  }
  hud.hint.textContent = hint;
}

function drawMinimap(game) {
  const S = 150, R = WORLD.systemRadius;
  mctx.clearRect(0, 0, S, S);
  mctx.fillStyle = 'rgba(4,8,18,0.85)';
  mctx.fillRect(0, 0, S, S);
  const px = (x) => S / 2 + (x / R) * (S / 2 - 4);
  const py = (y) => S / 2 + (y / R) * (S / 2 - 4);
  mctx.fillStyle = '#ffb347';
  mctx.beginPath(); mctx.arc(px(0), py(0), 4, 0, Math.PI * 2); mctx.fill();
  for (const p of game.world.planets) {
    const pos = planetPosition(p);
    mctx.fillStyle = p.scanned ? '#7dffb0' : p.color;
    mctx.beginPath(); mctx.arc(px(pos.x), py(pos.y), p.scanned ? 4 : 3, 0, Math.PI * 2); mctx.fill();
  }
  for (const a of game.world.anomalies) {
    const pos = anomalyPosition(a, game.world.time);
    mctx.fillStyle = a.scanned ? '#7dffb0' : '#ffd678';
    mctx.fillRect(px(pos.x) - 2, py(pos.y) - 2, 4, 4);
  }
  const sp = stationPosition(game.world);
  mctx.strokeStyle = '#9fe8ff';
  mctx.strokeRect(px(sp.x) - 3, py(sp.y) - 3, 6, 6);
  if (game.waypoint) {
    mctx.strokeStyle = '#59d6ff';
    mctx.beginPath(); mctx.arc(px(game.waypoint.x), py(game.waypoint.y), 3, 0, Math.PI * 2); mctx.stroke();
  }
  mctx.fillStyle = '#ffffff';
  mctx.beginPath(); mctx.arc(px(game.ship.x), py(game.ship.y), 3, 0, Math.PI * 2); mctx.fill();
  mctx.strokeStyle = 'rgba(255,255,255,0.6)';
  mctx.strokeRect(0.5, 0.5, S - 1, S - 1);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const ctl = input.read();
  if (game.phase === 'title') {
    // Title screen: animate the backdrop on a separate visual clock. The
    // mission clock, flare schedule and station orbit stay frozen at 0 until
    // launch, so reading the rules costs no time bonus.
    game.visualTime += dt;
    input.consumeClick(); // clicks on the title screen navigate nowhere
    if (ctl.confirm) {
      audio.unlock();
      game.phase = 'playing';
      hud.screenTitle.classList.add('hidden');
    }
  } else if (game.phase === 'playing') {
    updatePlaying(game, dt, ctl);
  } else if (ctl.confirm) {
    // Won / lost: Enter restarts a fresh mission.
    game = newGame();
    hud.screenEnd.classList.add('hidden');
    hud.screenTitle.classList.remove('hidden');
    hud.log.innerHTML = '';
  } else {
    input.consumeClick(); // clicks on the end screen navigate nowhere
  }
  // Camera follows the ship smoothly (frozen for staged screenshots).
  if (!game.frozen) {
    game.camera.x += (game.ship.x - game.camera.x) * Math.min(1, dt * 4);
    game.camera.y += (game.ship.y - game.camera.y) * Math.min(1, dt * 4);
  }
  if (game.phase !== 'title') updateHud(game);
  render(ctx, { width: canvas.width, height: canvas.height }, game);
  drawMinimap(game);
  requestAnimationFrame(frame);
}

function resize() {
  const wrap = document.getElementById('stage');
  canvas.width = wrap.clientWidth;
  canvas.height = wrap.clientHeight;
}
window.addEventListener('resize', resize);
resize();

// Screenshot staging: ?shot=title|orbit|scan|victory builds a real game state
// through the same code paths, so screenshots are true renders of the game.
function stageShot(kind) {
  if (kind === 'title') return; // title screen is the default state
  game.phase = 'playing';
  hud.screenTitle.classList.add('hidden');
  const w = game.world, s = game.ship;
  if (kind === 'orbit') {
    w.planets[0].scanned = true; w.planets[2].scanned = true; w.anomalies[0].scanned = true;
    s.data = 35; s.ore = 42; s.credits = 28; s.fuel = 62;
    logDiscovery(game, '发现：灼岩星 Pyra', '熔岩裂缝里嵌着高纯度金属矿脉，采矿无人机一次能带回满舱。（数据 +10）');
    logDiscovery(game, '发现：风暴巨行星 Zephyr', '云顶的氢氦风暴可以直接灌注燃料舱，免费而且管够。（数据 +10）');
    logDiscovery(game, '发现：漂流残骸 The Wreck', '一艘百年前的货船，货舱完好，航行日志停在最后一句求救信号。（数据 +15）');
    const pos = planetPosition(w.planets[3]);
    s.x = pos.x - 260; s.y = pos.y - 160; s.angle = Math.atan2(pos.y - s.y, pos.x - s.x);
    game.camera.x = s.x; game.camera.y = s.y;
  } else if (kind === 'scan') {
    game.frozen = true;
    // Pyra is already discovered (log + data agree: +10, data 10); the
    // in-progress scan is Glacies, still unscanned.
    w.planets[0].scanned = true;
    const p = w.planets[1];
    const pos = planetPosition(p);
    s.x = pos.x - 190; s.y = pos.y - 60; s.angle = 0;
    game.scanTarget = p; game.scanTargetPos = pos; game.scanProgress = 0.62;
    game.camera.x = (s.x + pos.x) / 2; game.camera.y = (s.y + pos.y) / 2;
    s.data = 10; s.ore = 18;
    logDiscovery(game, '发现：灼岩星 Pyra', '熔岩裂缝里嵌着高纯度金属矿脉，采矿无人机一次能带回满舱。（数据 +10）');
  } else if (kind === 'harvest') {
    const p = w.planets[0];
    p.scanned = true; // the log says Pyra was discovered, so mark it scanned
    const pos = planetPosition(p);
    s.x = pos.x - p.size - 46; s.y = pos.y + 10; s.angle = 0; s.vx = 0; s.vy = 0;
    game.camera.x = (s.x + pos.x) / 2; game.camera.y = (s.y + pos.y) / 2;
    s.data = 10; s.ore = 6;
    logDiscovery(game, '发现：灼岩星 Pyra', '熔岩裂缝里嵌着高纯度金属矿脉，采矿无人机一次能带回满舱。（数据 +10）');
  } else if (kind === 'victory') {
    for (const p of w.planets) p.scanned = true;
    for (const a of w.anomalies) a.scanned = true;
    s.data = 105; s.ore = 0; s.credits = 96; s.fuel = 100; s.hull = 100;
    const sp = stationPosition(w);
    s.x = sp.x + 90; s.y = sp.y + 40;
    game.camera.x = s.x; game.camera.y = s.y;
    endGame(game, true, '全部 9 处目标勘测完毕，42 单位矿石已在灯塔站出售，数据安全送达。Kestrel 星系的星图从此有了你的名字。');
  }
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot);
  // Let one frame settle, then freeze motion for a crisp screenshot.
  requestAnimationFrame(() => { lastTime = performance.now(); });
}
// Audio unlocks on the first real gesture; before that the game stays silent
// (and creates no suspended AudioContext).
window.addEventListener('keydown', () => audio.unlock(), { once: true });
window.addEventListener('mousedown', () => audio.unlock(), { once: true });
// Read-only handle for automated play-testing (no gameplay effect).
window.__survey = { get state() { return game; } };
// One-shot confirm for the Launch / Fly Again buttons (see input.pressConfirm).
window.__confirmGame = () => input.pressConfirm();
requestAnimationFrame(frame);
