// config.js — every tunable number and every named place in the Kestrel system.
// One job: hold the game's constants so balance lives in one file.

export const WORLD = {
  seed: 20261204,
  systemRadius: 2600,
  starRadius: 130,
  starHeatRadius: 260,
  asteroidBeltInner: 1350,
  asteroidBeltOuter: 1650,
  asteroidCount: 64,
  shipRadius: 12,
  scanRange: 240,
  harvestRange: 70,
  stationDockRange: 110,
  missionParSeconds: 300,
};

export const SHIP = {
  thrustAccel: 150,
  turnRate: 3.4,
  maxSpeed: 330,
  drag: 0.10,
  fuelBurnPerSecond: 5.5,
  brakeAccel: 90,
  maxFuel: 100,
  maxHull: 100,
  oreToFuelRate: 15, // ore spent per emergency conversion
  oreToFuelGain: 20,
};

export const SCAN = {
  holdSeconds: 1.2,
  dataPerPlanet: 10,
  dataPerAnomaly: 15,
};

export const HARVEST = {
  orePerSecond: 3,
  fuelPerSecond: 4, // gas giant scooping only
  creditsPerOre: 2,
  oreCapPerPlanet: 60, // most ore one planet ever yields (score farming cap)
  dataCapPerPlanet: 30, // most data one planet ever yields by sampling
  maxHarvestSpeed: 70, // must be slower than this to harvest
};

export const FLARE = {
  firstAtSeconds: 40,
  everySeconds: 48,
  warnSeconds: 3,
  ringSpeed: 420,
  damage: 18,
};

// Planets: orbit radius, size, colour, what it yields, and its discovery text.
export const PLANETS = [
  {
    id: 'pyra', name: '灼岩星 Pyra', kind: '熔岩行星', orbit: 420, size: 34,
    color: '#e2583e', dark: '#7a2415', speed: 0.021,
    yields: 'ore', blurb: '熔岩裂缝里嵌着高纯度金属矿脉，采矿无人机一次能带回满舱。',
  },
  {
    id: 'glacies', name: '霜原星 Glacies', kind: '冰封行星', orbit: 720, size: 30,
    color: '#9fd8ef', dark: '#3d6f8c', speed: -0.016,
    yields: 'data', blurb: '冰层下封存着远古大气样本，气候记录跨越十万年。',
  },
  {
    id: 'zephyr', name: '风暴巨行星 Zephyr', kind: '气态巨行星', orbit: 1080, size: 58,
    color: '#d9a05b', dark: '#8a5a24', speed: 0.011,
    yields: 'fuel', blurb: '云顶的氢氦风暴可以直接灌注燃料舱，免费而且管够。',
  },
  {
    id: 'dune', name: '赤沙星 Dune', kind: '沙漠行星', orbit: 1900, size: 36,
    color: '#d8b25c', dark: '#8a6a2a', speed: -0.009,
    yields: 'ore', blurb: '沙丘之下是整片的露天矿床，风蚀把矿石都翻到了地表。',
  },
  {
    id: 'tide', name: '潮汐星 Tide', kind: '海洋行星', orbit: 2200, size: 40,
    color: '#4fa8d8', dark: '#1d5a80', speed: 0.0075,
    yields: 'data', blurb: '浅海里漂浮着发光的微生物群落，疑似原始生命信号。',
  },
  {
    id: 'relic', name: '遗迹星 Relic', kind: '废墟行星', orbit: 2480, size: 28,
    color: '#b08fd8', dark: '#5a3d80', speed: -0.006,
    yields: 'data', blurb: '地表散落着非人类文明的建筑残件，铭文无法破译。',
  },
];

// Anomalies: fixed-ish drifters worth a scan, each with its own story.
export const ANOMALIES = [
  {
    id: 'wreck', name: '漂流残骸 The Wreck', kind: '失联货船', x: -900, y: 620, size: 22,
    color: '#c8c8d0', blurb: '一艘百年前的货船，货舱完好，航行日志停在最后一句求救信号。',
  },
  {
    id: 'monolith', name: '黑石碑 The Monolith', kind: '未知造物', x: 1050, y: -1250, size: 20,
    color: '#2a2a33', blurb: '一块完美的黑色长方体，表面温度恒定，扫描仪在它面前全部失灵。',
  },
  {
    id: 'comet', name: '冰彗星 The Comet', kind: '周期彗星', x: -1750, y: -900, size: 18,
    color: '#bfefff', blurb: '彗核里裹着太阳系形成初期的原始冰，彗尾拖出上千公里。',
  },
];

export const STATION = {
  name: '灯塔站 Beacon', orbit: 560, size: 30, speed: 0.018,
};

export const MESSAGES = {
  title: '星渊勘测',
  subtitle: 'STARLIGHT SURVEY · Kestrel 星系',
  goal: '勘测 6 颗行星与 3 处异象，带回数据，返回灯塔站。',
};
