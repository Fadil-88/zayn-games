export const ARENA_W = 1200;
export const ARENA_H = 720;

export const NAME_OPTIONS = [
  { name: "Zayn", avatar: "🦊" },
  { name: "Zahra", avatar: "🦋" },
  { name: "Daddy", avatar: "🦁" },
  { name: "Human", avatar: "🎮" },
];

export const BOT_AVATARS = ["🤖", "🛸", "🦖", "🐸"];

export const PROFILE_KEYS = ["Zayn", "Zahra", "Daddy", "Human", "Bots"];

export function getNameOption(name) {
  return NAME_OPTIONS.find((opt) => opt.name === name) || NAME_OPTIONS[3];
}

export const PLAYERS = [
  {
    id: 0,
    name: "Red",
    label: "P1",
    color: "#ef4444",
    dark: "#b91c1c",
    soft: "#fee2e2",
    avatar: "🦊",
    corner: "pad-bottom-left",
    isTop: false,
    keyCode: "KeyQ",
    keyLabel: "Q",
  },
  {
    id: 1,
    name: "Green",
    label: "P2",
    color: "#10b981",
    dark: "#047857",
    soft: "#d1fae5",
    avatar: "🦋",
    corner: "pad-bottom-right",
    isTop: false,
    keyCode: "KeyP",
    keyLabel: "P",
  },
  {
    id: 2,
    name: "Gold",
    label: "P3",
    color: "#f59e0b",
    dark: "#b45309",
    soft: "#fef3c7",
    avatar: "🦁",
    corner: "pad-top-left",
    isTop: true,
    keyCode: "KeyZ",
    keyLabel: "Z",
  },
  {
    id: 3,
    name: "Blue",
    label: "P4",
    color: "#2563eb",
    dark: "#1d4ed8",
    soft: "#dbeafe",
    avatar: "🎮",
    corner: "pad-top-right",
    isTop: true,
    keyCode: "KeyM",
    keyLabel: "M",
  },
];

export const TEAM_ORDER = ["heroes", "villains"];

export const TEAMS = {
  heroes: {
    id: "heroes",
    name: "Superheroes",
    shortName: "Heroes",
    icon: "🦸",
    color: "#0284c7",
    bright: "#38bdf8",
    dark: "#075985",
    soft: "#e0f2fe",
    accent: "#facc15",
  },
  villains: {
    id: "villains",
    name: "Villains",
    shortName: "Villains",
    icon: "🦹",
    color: "#9333ea",
    bright: "#c084fc",
    dark: "#581c87",
    soft: "#f3e8ff",
    accent: "#f43f5e",
  },
};

export function isSameTeam(a, b) {
  return Boolean(a && b && a.team && b.team && a.team === b.team);
}

export function countAliveTeams(entities) {
  const alive = new Set();
  for (const e of entities) {
    if (e && e.alive && e.team) alive.add(e.team);
  }
  return alive;
}

export function getTeamMembers(players, teamId) {
  return players.filter((p) => p && p.team === teamId);
}

export const CUP_POINTS = [3, 2, 1, 0];

const SAVE_KEY = "zayn-party-v3";
const LEGACY_V2_KEY = "zayn-party-v2";
const LEGACY_V1_KEY = "zayn-party-v1";

function emptyProfileMap() {
  return { Zayn: 0, Zahra: 0, Daddy: 0, Human: 0, Bots: 0 };
}

function emptyTeamMap() {
  return { heroes: 0, villains: 0 };
}

export const DEFAULT_SAVE = () => ({
  profileWins: emptyProfileMap(),
  profileCups: emptyProfileMap(),
  teamWins: emptyTeamMap(),
  teamCups: emptyTeamMap(),
  muted: false,
  tabletopFlip: false,
  botDifficulty: "normal",
  slots: ["human", "human", "bot", "bot"],
  names: ["Zayn", "Zahra", "Daddy", "Human"],
  teamMode: false,
  teams: ["heroes", "heroes", "villains", "villains"],
});

export function loadSave() {
  const base = DEFAULT_SAVE();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.profileWins && typeof parsed.profileWins === "object") {
        for (const k of PROFILE_KEYS) {
          base.profileWins[k] = Math.max(0, Number(parsed.profileWins[k]) || 0);
        }
      }
      if (parsed.profileCups && typeof parsed.profileCups === "object") {
        for (const k of PROFILE_KEYS) {
          base.profileCups[k] = Math.max(0, Number(parsed.profileCups[k]) || 0);
        }
      }
      if (parsed.teamWins && typeof parsed.teamWins === "object") {
        for (const k of TEAM_ORDER) {
          base.teamWins[k] = Math.max(0, Number(parsed.teamWins[k]) || 0);
        }
      }
      if (parsed.teamCups && typeof parsed.teamCups === "object") {
        for (const k of TEAM_ORDER) {
          base.teamCups[k] = Math.max(0, Number(parsed.teamCups[k]) || 0);
        }
      }
      if (typeof parsed.muted === "boolean") base.muted = parsed.muted;
      if (typeof parsed.tabletopFlip === "boolean") base.tabletopFlip = parsed.tabletopFlip;
      if (["easy", "normal", "pro"].includes(parsed.botDifficulty)) {
        base.botDifficulty = parsed.botDifficulty;
      }
      if (Array.isArray(parsed.slots) && parsed.slots.length === 4) {
        const cleaned = parsed.slots.map((s) => (["human", "bot", "off"].includes(s) ? s : "bot"));
        if (cleaned.filter((s) => s !== "off").length >= 2) {
          base.slots = cleaned;
        }
      }
      if (Array.isArray(parsed.names) && parsed.names.length === 4) {
        const validNames = new Set(NAME_OPTIONS.map((o) => o.name));
        base.names = parsed.names.map((n, i) => (validNames.has(n) ? n : DEFAULT_SAVE().names[i]));
      }
      if (typeof parsed.teamMode === "boolean") base.teamMode = parsed.teamMode;
      if (Array.isArray(parsed.teams) && parsed.teams.length === 4) {
        base.teams = parsed.teams.map((t, i) => (TEAM_ORDER.includes(t) ? t : DEFAULT_SAVE().teams[i]));
      }
      return base;
    }

    const legacyV2Raw = localStorage.getItem(LEGACY_V2_KEY);
    if (legacyV2Raw) {
      const parsed = JSON.parse(legacyV2Raw);
      if (parsed.profileWins && typeof parsed.profileWins === "object") {
        for (const k of PROFILE_KEYS) {
          base.profileWins[k] = Math.max(0, Number(parsed.profileWins[k]) || 0);
        }
      }
      if (parsed.profileCups && typeof parsed.profileCups === "object") {
        for (const k of PROFILE_KEYS) {
          base.profileCups[k] = Math.max(0, Number(parsed.profileCups[k]) || 0);
        }
      }
      if (typeof parsed.muted === "boolean") base.muted = parsed.muted;
      if (typeof parsed.tabletopFlip === "boolean") base.tabletopFlip = parsed.tabletopFlip;
      if (["easy", "normal", "pro"].includes(parsed.botDifficulty)) {
        base.botDifficulty = parsed.botDifficulty;
      }
      if (Array.isArray(parsed.slots) && parsed.slots.length === 4) {
        const cleaned = parsed.slots.map((s) => (["human", "bot", "off"].includes(s) ? s : "bot"));
        if (cleaned.filter((s) => s !== "off").length >= 2) {
          base.slots = cleaned;
        }
      }
      if (Array.isArray(parsed.names) && parsed.names.length === 4) {
        const validNames = new Set(NAME_OPTIONS.map((o) => o.name));
        base.names = parsed.names.map((n, i) => (validNames.has(n) ? n : DEFAULT_SAVE().names[i]));
      }
      // If Zahra was placed on slot 3 to get the old top-right Green button, move her to bottom-right Green (slot 1).
      if (base.slots[3] === "human" && base.names[3] === "Zahra") {
        [base.slots[1], base.slots[3]] = [base.slots[3], base.slots[1]];
        [base.names[1], base.names[3]] = [base.names[3], base.names[1]];
        if (base.names[3] === "Zahra") base.names[3] = "Human";
      }
      saveState(base);
      return base;
    }

    // Clean migration from v1 preferences if present
    const legacyV1Raw = localStorage.getItem(LEGACY_V1_KEY);
    if (legacyV1Raw) {
      const legacy = JSON.parse(legacyV1Raw);
      if (typeof legacy.muted === "boolean") base.muted = legacy.muted;
      if (typeof legacy.tabletopFlip === "boolean") base.tabletopFlip = legacy.tabletopFlip;
      if (["easy", "normal", "pro"].includes(legacy.botDifficulty)) {
        base.botDifficulty = legacy.botDifficulty;
      }
      if (Array.isArray(legacy.slots) && legacy.slots.length === 4) {
        const cleaned = legacy.slots.map((s) => (["human", "bot", "off"].includes(s) ? s : "bot"));
        if (cleaned.filter((s) => s !== "off").length >= 2) base.slots = cleaned;
      }
    }
  } catch {
    // Ignore storage errors and keep defaults.
  }
  return base;
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode failures.
  }
}

/**
 * Tie-aware ranking helper.
 * Each entry: { id, score, tiebreak?, statText? } (higher score / tiebreak wins).
 * Returns placements sorted best-first with 1-based rank and cup points.
 */
export function rankPlayers(entries) {
  const sorted = [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.tiebreak ?? 0) - (a.tiebreak ?? 0);
  });

  const placements = [];
  const pointsByPlayer = {};
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (
      j + 1 < sorted.length &&
      sorted[j + 1].score === sorted[i].score &&
      (sorted[j + 1].tiebreak ?? 0) === (sorted[i].tiebreak ?? 0)
    ) {
      j++;
    }
    let ptSum = 0;
    for (let k = i; k <= j; k++) ptSum += CUP_POINTS[k] ?? 0;
    const pts = Math.round(ptSum / (j - i + 1));
    const rank = i + 1;
    for (let k = i; k <= j; k++) {
      const item = sorted[k];
      placements.push({
        id: item.id,
        rank,
        score: item.score,
        tiebreak: item.tiebreak ?? 0,
        statText: item.statText ?? String(item.score),
        points: pts,
      });
      pointsByPlayer[item.id] = pts;
    }
    i = j + 1;
  }

  return { placements, pointsByPlayer };
}

export const DIFFICULTY_PARAMS = {
  easy: { reaction: 0.42, aimSpread: 0.36, errorRate: 0.32, dodgeRange: 95, skill: 0.45 },
  normal: { reaction: 0.25, aimSpread: 0.16, errorRate: 0.14, dodgeRange: 145, skill: 0.72 },
  pro: { reaction: 0.14, aimSpread: 0.055, errorRate: 0.04, dodgeRange: 205, skill: 0.94 },
};
