// Core game configuration for Turbo Horizon: car classes, paints, 5 tracks, AI roster, quality presets, and persistence.

export const SAVE_KEY = 'turbo-horizon-v1';

export const PAINTS = [
  { id: 'cyan', name: 'Electric Cyan', hex: '#00e5ff', accent: '#7cffff', dark: '#043848' },
  { id: 'orange', name: 'Sunset Blaze', hex: '#ff6b1a', accent: '#ffd066', dark: '#4a1804' },
  { id: 'red', name: 'Ruby Velocity', hex: '#ff2442', accent: '#ff8ea1', dark: '#4c0512' },
  { id: 'magenta', name: 'Royal Nova', hex: '#ff49c8', accent: '#ffd0f5', dark: '#42093a' },
  { id: 'emerald', name: 'Emerald Surge', hex: '#14e87e', accent: '#9affcc', dark: '#053b22' },
  { id: 'gold', name: 'Solar Gold', hex: '#ffc824', accent: '#fff2a6', dark: '#4a3304' },
];

export const CAR_CLASSES = [
  {
    id: 'tuner',
    name: 'Drift Viper',
    category: 'Street Tuner',
    tagline: 'Balanced street legend with razor-sharp drift control',
    stats: { topSpeed: 82, acceleration: 86, drift: 94, handling: 90 },
    physics: {
      maxSpeed: 68,
      nitroSpeed: 93,
      accel: 40,
      brake: 52,
      steerRate: 2.35,
      grip: 9.8,
      driftGrip: 3.1,
      driftTurnBoost: 1.38,
      offroadGrip: 0.78,
      suspensionTravel: 0.16,
      mass: 1.0,
      enginePitchBase: 76,
      engineWave: 'sawtooth',
    },
  },
  {
    id: 'muscle',
    name: 'Thunder V8',
    category: 'Muscle Car',
    tagline: 'Raw supercharged torque and heavy power-slide swagger',
    stats: { topSpeed: 88, acceleration: 92, drift: 88, handling: 76 },
    physics: {
      maxSpeed: 71,
      nitroSpeed: 96,
      accel: 45,
      brake: 48,
      steerRate: 2.05,
      grip: 8.8,
      driftGrip: 2.55,
      driftTurnBoost: 1.46,
      offroadGrip: 0.74,
      suspensionTravel: 0.19,
      mass: 1.28,
      enginePitchBase: 52,
      engineWave: 'sawtooth',
    },
  },
  {
    id: 'buggy',
    name: 'Dune Runner',
    category: 'Off-Road Rally',
    tagline: 'Long-travel suspension that devours jumps and shortcuts',
    stats: { topSpeed: 78, acceleration: 90, drift: 85, handling: 92 },
    physics: {
      maxSpeed: 66,
      nitroSpeed: 91,
      accel: 44,
      brake: 54,
      steerRate: 2.48,
      grip: 10.2,
      driftGrip: 3.3,
      driftTurnBoost: 1.32,
      offroadGrip: 0.98,
      suspensionTravel: 0.34,
      mass: 1.12,
      enginePitchBase: 64,
      engineWave: 'triangle',
    },
  },
  {
    id: 'hypercar',
    name: 'Apex Valkyrie',
    category: 'Hypercar',
    tagline: 'Active-aero rocket built for blistering top-end grip',
    stats: { topSpeed: 98, acceleration: 94, drift: 80, handling: 95 },
    physics: {
      maxSpeed: 76,
      nitroSpeed: 104,
      accel: 47,
      brake: 58,
      steerRate: 2.42,
      grip: 11.8,
      driftGrip: 3.7,
      driftTurnBoost: 1.25,
      offroadGrip: 0.7,
      suspensionTravel: 0.12,
      mass: 0.94,
      enginePitchBase: 98,
      engineWave: 'sawtooth',
    },
  },
];

export const TRACKS = [
  {
    id: 'neon_city',
    name: 'Neon City',
    subtitle: 'Midnight Rain & Skyscrapers',
    badge: 'Wet Asphalt',
    laps: 3,
    accent: '#00e5ff',
    secondary: '#ff3bd4',
    skyTop: '#040618',
    skyHorizon: '#141a46',
    fogColor: '#0c102e',
    fogDensity: 0.0024,
    sunColor: '#99ccff',
    sunIntensity: 1.35,
    hemiSky: '#587cff',
    hemiGround: '#1a0a2e',
    hemiIntensity: 0.75,
    ambientType: 'rain',
    wetRoad: true,
    hasWater: false,
    gravity: 34,
    lut: { contrast: 1.14, saturation: 1.24, tint: [0.95, 1.0, 1.1], lift: [0.0, 0.0, 0.025], bloom: 0.36 },
  },
  {
    id: 'red_rock',
    name: 'Red Rock Canyons',
    subtitle: 'Sunlit Mesas & Cliff Bridges',
    badge: 'Canyon Dust',
    laps: 3,
    accent: '#ff8a2b',
    secondary: '#ffd25a',
    skyTop: '#245ea8',
    skyHorizon: '#f2a463',
    fogColor: '#d98a54',
    fogDensity: 0.0017,
    sunColor: '#ffe0a8',
    sunIntensity: 2.15,
    hemiSky: '#ffd9ad',
    hemiGround: '#6e2f19',
    hemiIntensity: 0.88,
    ambientType: 'dust',
    wetRoad: false,
    hasWater: false,
    gravity: 34,
    lut: { contrast: 1.12, saturation: 1.2, tint: [1.08, 1.0, 0.9], lift: [0.02, 0.006, -0.008], bloom: 0.22 },
  },
  {
    id: 'deep_space',
    name: 'Deep Space',
    subtitle: 'Mag-Lev Asteroid Nebula',
    badge: 'Zero-G Jumps',
    laps: 3,
    accent: '#a86bff',
    secondary: '#26f7ff',
    skyTop: '#03020d',
    skyHorizon: '#1a0c3c',
    fogColor: '#09061d',
    fogDensity: 0.0011,
    sunColor: '#d6c2ff',
    sunIntensity: 1.55,
    hemiSky: '#8c6eff',
    hemiGround: '#0d2638',
    hemiIntensity: 0.78,
    ambientType: 'stardust',
    wetRoad: false,
    hasWater: false,
    gravity: 25,
    lut: { contrast: 1.16, saturation: 1.28, tint: [1.02, 0.96, 1.12], lift: [0.012, 0.0, 0.03], bloom: 0.4 },
  },
  {
    id: 'tropical_beach',
    name: 'Tropical Beach',
    subtitle: 'Turquoise Coast & Boardwalk',
    badge: 'Ocean Waves',
    laps: 3,
    accent: '#1be4d2',
    secondary: '#ffbe3d',
    skyTop: '#1687d9',
    skyHorizon: '#99f0f5',
    fogColor: '#8adbe8',
    fogDensity: 0.0012,
    sunColor: '#fff4d6',
    sunIntensity: 2.2,
    hemiSky: '#b5f3ff',
    hemiGround: '#c49956',
    hemiIntensity: 0.95,
    ambientType: 'fireflies',
    wetRoad: false,
    hasWater: true,
    gravity: 34,
    lut: { contrast: 1.08, saturation: 1.2, tint: [1.01, 1.03, 0.98], lift: [0.0, 0.01, 0.01], bloom: 0.22 },
  },
  {
    id: 'alpine_pass',
    name: 'Alpine Mountain Pass',
    subtitle: 'Snow Switchbacks & Pine Peaks',
    badge: 'Alpine Mist',
    laps: 3,
    accent: '#6ed3ff',
    secondary: '#ff6e54',
    skyTop: '#244878',
    skyHorizon: '#c9e0f2',
    fogColor: '#b8d1e6',
    fogDensity: 0.0018,
    sunColor: '#eef6ff',
    sunIntensity: 1.9,
    hemiSky: '#d4ebff',
    hemiGround: '#4b5c6e',
    hemiIntensity: 0.88,
    ambientType: 'snow',
    wetRoad: false,
    hasWater: false,
    gravity: 34,
    lut: { contrast: 1.1, saturation: 1.12, tint: [0.96, 1.01, 1.07], lift: [0.004, 0.01, 0.02], bloom: 0.22 },
  },
];

export const AI_ROSTER = [
  { name: 'Zahra', emoji: '🦋', carId: 'hypercar', paintId: 'magenta', baseSkill: 0.98, laneBias: -0.35, aggression: 0.65 },
  { name: 'Daddy', emoji: '🦁', carId: 'muscle', paintId: 'gold', baseSkill: 0.96, laneBias: 0.32, aggression: 0.8 },
  { name: 'Claude', emoji: '🤖', carId: 'tuner', paintId: 'cyan', baseSkill: 0.94, laneBias: -0.1, aggression: 0.55 },
  { name: 'Nova', emoji: '🚀', carId: 'hypercar', paintId: 'emerald', baseSkill: 0.91, laneBias: 0.42, aggression: 0.7 },
  { name: 'Blaze', emoji: '⚡', carId: 'buggy', paintId: 'orange', baseSkill: 0.89, laneBias: -0.45, aggression: 0.85 },
];

export const DIFFICULTIES = {
  Easy: { id: 'Easy', aiSpeed: 0.84, rubberBehind: 0.07, rubberAhead: 0.14, nitroRate: 0.35 },
  Medium: { id: 'Medium', aiSpeed: 0.95, rubberBehind: 0.09, rubberAhead: 0.09, nitroRate: 0.65 },
  Hard: { id: 'Hard', aiSpeed: 1.04, rubberBehind: 0.11, rubberAhead: 0.04, nitroRate: 0.95 },
};

export const QUALITY_PRESETS = {
  High: {
    dprCap: 1.85,
    shadows: true,
    shadowSize: 1024,
    postFX: true,
    bloom: true,
    dof: true,
    reflections: true,
    reflectScale: 0.5,
    foliageScale: 1.0,
    particleBudget: 1200,
    decalBudget: 260,
  },
  Medium: {
    dprCap: 1.35,
    shadows: true,
    shadowSize: 512,
    postFX: true,
    bloom: true,
    dof: false,
    reflections: true,
    reflectScale: 0.32,
    foliageScale: 0.62,
    particleBudget: 750,
    decalBudget: 160,
  },
  Low: {
    dprCap: 1.0,
    shadows: false,
    shadowSize: 256,
    postFX: false,
    bloom: false,
    dof: false,
    reflections: false,
    reflectScale: 0.25,
    foliageScale: 0.35,
    particleBudget: 350,
    decalBudget: 80,
  },
};

export function getCarClass(id) {
  return CAR_CLASSES.find((c) => c.id === id) || CAR_CLASSES[0];
}

export function getPaint(id) {
  return PAINTS.find((p) => p.id === id) || PAINTS[0];
}

export function getTrack(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}

export function loadSave() {
  const defaults = {
    carId: 'tuner',
    paintId: 'cyan',
    trackId: 'neon_city',
    difficulty: 'Easy',
    quality: 'High',
    userPickedQuality: false,
    controlMode: 'buttons', // 'buttons' | 'joystick' | 'tilt'
    autoAccel: true,
    mute: false,
    bestTimes: {},
    stars: {},
    wins: 0,
  };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    const merged = { ...defaults, ...raw };
    if (!CAR_CLASSES.some((c) => c.id === merged.carId)) merged.carId = defaults.carId;
    if (!PAINTS.some((p) => p.id === merged.paintId)) merged.paintId = defaults.paintId;
    if (!TRACKS.some((t) => t.id === merged.trackId)) merged.trackId = defaults.trackId;
    if (!DIFFICULTIES[merged.difficulty]) merged.difficulty = defaults.difficulty;
    if (!QUALITY_PRESETS[merged.quality]) merged.quality = defaults.quality;
    if (!['buttons', 'joystick', 'tilt'].includes(merged.controlMode)) merged.controlMode = 'buttons';
    return merged;
  } catch {
    return defaults;
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}
