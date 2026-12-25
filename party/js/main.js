import {
  PLAYERS,
  NAME_OPTIONS,
  BOT_AVATARS,
  PROFILE_KEYS,
  TEAM_ORDER,
  TEAMS,
  getNameOption,
  getTeamMembers,
  loadSave,
  saveState,
  rankPlayers,
} from "./config.js";
import { SoundFX } from "./audio.js";
import { InputManager } from "./controls.js";
import { StageEngine, ARENA_W, ARENA_H } from "./engine.js";
import { GAMES, CATEGORIES, getGameById } from "./games/index.js";

const MEDALS = ["🥇", "🥈", "🥉", "4th"];
const PROFILE_AVATARS = { Zayn: "🦊", Zahra: "🦋", Daddy: "🦁", Human: "🎮", Bots: "🤖" };

// Persistent state
const save = loadSave();
const sound = new SoundFX(save.muted);

// DOM elements
const lobbyView = document.getElementById("lobbyView");
const stageView = document.getElementById("stageView");
const modeFfaBtn = document.getElementById("modeFfaBtn");
const modeTeamsBtn = document.getElementById("modeTeamsBtn");
const slotsHint = document.getElementById("slotsHint");
const playersGrid = document.getElementById("playersGrid");
const teamBar = document.getElementById("teamBar");
const teamMatchup = document.getElementById("teamMatchup");
const teamWarning = document.getElementById("teamWarning");
const teamSplitBtn = document.getElementById("teamSplitBtn");
const teamSwapBtn = document.getElementById("teamSwapBtn");

const categoryBar = document.getElementById("categoryBar");
const surpriseBtn = document.getElementById("surpriseBtn");
const gamesGrid = document.getElementById("gamesGrid");
const trophyList = document.getElementById("trophyList");
const resetStatsBtn = document.getElementById("resetStatsBtn");

const lobbyFlipBtn = document.getElementById("lobbyFlipBtn");
const lobbySoundBtn = document.getElementById("lobbySoundBtn");
const stageFlipBtn = document.getElementById("stageFlipBtn");
const stageSoundBtn = document.getElementById("stageSoundBtn");
const stageBackBtn = document.getElementById("stageBackBtn");
const stagePauseBtn = document.getElementById("stagePauseBtn");
const stageGameName = document.getElementById("stageGameName");
const stageTeamBadge = document.getElementById("stageTeamBadge");
const stageCupBadge = document.getElementById("stageCupBadge");

const startCup4Btn = document.getElementById("startCup4Btn");
const startCup8Btn = document.getElementById("startCup8Btn");
const diffBtns = Array.from(document.querySelectorAll(".seg-btn[data-diff]"));

const introOverlay = document.getElementById("introOverlay");
const introIcon = document.getElementById("introIcon");
const introTitle = document.getElementById("introTitle");
const introRule = document.getElementById("introRule");
const introPlayers = document.getElementById("introPlayers");
const countdownNum = document.getElementById("countdownNum");

const pauseOverlay = document.getElementById("pauseOverlay");
const resumeBtn = document.getElementById("resumeBtn");
const restartRoundBtn = document.getElementById("restartRoundBtn");
const quitToLobbyBtn = document.getElementById("quitToLobbyBtn");

const resultOverlay = document.getElementById("resultOverlay");
const resultTitle = document.getElementById("resultTitle");
const resultSubtitle = document.getElementById("resultSubtitle");
const resultList = document.getElementById("resultList");
const resultActions = document.getElementById("resultActions");

const gameCanvas = document.getElementById("gameCanvas");
const padsLayer = document.getElementById("padsLayer");

const controls = new InputManager(padsLayer, sound);
const engine = new StageEngine(gameCanvas);

// Runtime state
let mode = "LOBBY"; // LOBBY | INTRO | PLAYING | PAUSED | RESULT | FINALE
let activeCategory = "all";
let activePlayers = [];
let currentGameMeta = null;
let currentGameInstance = null;
let cup = null;
let countdownTimer = 0;
let lastCountShown = -1;

// Helpers
function resolvePlayerProfile(p, idx) {
  const isBot = save.slots[idx] === "bot";
  const teamId = save.teamMode ? save.teams[idx] : null;
  const teamMeta = teamId ? TEAMS[teamId] : null;
  if (isBot) {
    return {
      ...p,
      isBot: true,
      displayName: "Bot",
      profileKey: "Bots",
      avatar: BOT_AVATARS[idx % BOT_AVATARS.length],
      team: teamId,
      teamMeta,
    };
  }
  const opt = getNameOption(save.names[idx]);
  return {
    ...p,
    isBot: false,
    displayName: opt.name,
    profileKey: opt.name,
    avatar: opt.avatar,
    team: teamId,
    teamMeta,
  };
}

function getActivePlayersFromSlots() {
  return PLAYERS.filter((_, i) => save.slots[i] !== "off").map((p) => resolvePlayerProfile(p, p.id));
}

function formatNum(v) {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickBalancedCup(count) {
  const catIds = ["action", "sports", "racing", "party", "skill"];
  const buckets = catIds.map((id) => shuffle(GAMES.filter((g) => g.category === id)));
  const picked = [];
  const used = new Set();
  let round = 0;
  while (picked.length < Math.min(count, GAMES.length) && round < 12) {
    for (const b of shuffle(buckets)) {
      if (picked.length >= count) break;
      const g = b.find((x) => !used.has(x.id));
      if (g) {
        used.add(g.id);
        picked.push(g);
      }
    }
    round += 1;
  }
  return shuffle(picked);
}

function applyToggleStates() {
  document.body.classList.toggle("tabletop-flip", save.tabletopFlip);
  lobbyFlipBtn.setAttribute("aria-pressed", String(save.tabletopFlip));
  stageFlipBtn.setAttribute("aria-pressed", String(save.tabletopFlip));

  sound.setMuted(save.muted);
  lobbySoundBtn.setAttribute("aria-pressed", String(save.muted));
  lobbySoundBtn.textContent = save.muted ? "🔇 Muted" : "🔊 Sound";
  stageSoundBtn.setAttribute("aria-pressed", String(save.muted));
  stageSoundBtn.textContent = save.muted ? "🔇" : "🔊";

  diffBtns.forEach((b) => {
    b.classList.toggle("active", b.dataset.diff === save.botDifficulty);
  });

  modeFfaBtn.classList.toggle("active", !save.teamMode);
  modeFfaBtn.setAttribute("aria-pressed", String(!save.teamMode));
  modeTeamsBtn.classList.toggle("active", save.teamMode);
  modeTeamsBtn.setAttribute("aria-pressed", String(save.teamMode));

  slotsHint.textContent = save.teamMode
    ? "Tap card: Human · Bot · Off · Tap 🦸/🦹 badge to switch team"
    : "Tap card: Human · Bot · Off · Tap name to change player";
}

function renderTeamBar() {
  if (!save.teamMode) {
    teamBar.classList.add("hidden");
    return;
  }
  teamBar.classList.remove("hidden");
  const currentActive = getActivePlayersFromSlots();
  const heroes = getTeamMembers(currentActive, "heroes");
  const villains = getTeamMembers(currentActive, "villains");
  const heroAvs = heroes.map((p) => p.avatar).join("") || "—";
  const vilAvs = villains.map((p) => p.avatar).join("") || "—";

  teamMatchup.innerHTML = `
    <span class="matchup-side heroes">🦸 Superheroes (${heroes.length}) ${heroAvs}</span>
    <span class="matchup-vs">VS</span>
    <span class="matchup-side villains">🦹 Villains (${villains.length}) ${vilAvs}</span>
    <span class="matchup-format">${heroes.length}v${villains.length}</span>
  `;

  const invalid = heroes.length === 0 || villains.length === 0;
  teamWarning.classList.toggle("hidden", !invalid);
}

function ensureValidTeamSetup() {
  if (!save.teamMode) return true;
  const currentActive = getActivePlayersFromSlots();
  const heroes = getTeamMembers(currentActive, "heroes");
  const villains = getTeamMembers(currentActive, "villains");
  if (heroes.length >= 1 && villains.length >= 1) return true;

  renderTeamBar();
  teamBar.classList.remove("shake");
  void teamBar.offsetWidth;
  teamBar.classList.add("shake");
  teamBar.scrollIntoView({ behavior: "smooth", block: "nearest" });
  return false;
}

function renderPlayerSlots() {
  playersGrid.innerHTML = "";
  const activeCount = save.slots.filter((s) => s !== "off").length;

  PLAYERS.forEach((p, idx) => {
    const state = save.slots[idx];
    const resolved = resolvePlayerProfile(p, idx);
    const card = document.createElement("div");
    card.id = `slot-${idx}`;
    card.className = "slot-btn";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.dataset.state = state;
    card.style.setProperty("--slot-color", p.color);
    card.style.setProperty("--slot-dark", p.dark);
    card.style.setProperty("--slot-soft", p.soft);

    const roleLabel = state === "human" ? "Human · Tap name" : state === "bot" ? "Bot AI" : "Off";
    const keyBadge = state === "human" ? p.keyLabel : state === "bot" ? "AI" : "—";
    const teamId = save.teams[idx];
    const teamMeta = TEAMS[teamId];

    card.innerHTML = `
      <div class="slot-top">
        <span class="slot-avatar">${state === "off" ? "💤" : resolved.avatar}</span>
        <span class="slot-meta">
          ${
            state === "human"
              ? `<button type="button" id="slot-name-${idx}" class="slot-name-btn" title="Change player name">${resolved.displayName} <span class="swap-ico">⇄</span></button>`
              : `<span class="slot-name">${state === "bot" ? `Bot · ${p.name}` : `${p.label} · ${p.name}`}</span>`
          }
          <span class="slot-role">${roleLabel}</span>
        </span>
        <span class="slot-key">${keyBadge}</span>
      </div>
      ${
        save.teamMode && state !== "off"
          ? `<button type="button" id="slot-team-${idx}" class="slot-team-btn" data-team="${teamId}" aria-label="Switch ${resolved.displayName} team, currently ${teamMeta.name}">${teamMeta.icon} ${teamMeta.name} <span aria-hidden="true">⇄</span></button>`
          : ""
      }
    `;

    const cycleRole = () => {
      sound.unlock();
      sound.click();
      const order = ["human", "bot", "off"];
      let next = order[(order.indexOf(save.slots[idx]) + 1) % order.length];
      if (next === "off" && activeCount <= 2) {
        next = "human";
      }
      save.slots[idx] = next;
      saveState(save);
      renderPlayerSlots();
      renderTeamBar();
    };

    card.addEventListener("click", cycleRole);
    card.addEventListener("keydown", (e) => {
      if (e.target === card && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        cycleRole();
      }
    });

    const nameBtn = card.querySelector(`#slot-name-${idx}`);
    if (nameBtn) {
      nameBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        sound.unlock();
        sound.click();
        const namesList = NAME_OPTIONS.map((o) => o.name);
        const curIdx = namesList.indexOf(save.names[idx]);
        save.names[idx] = namesList[(curIdx + 1) % namesList.length];
        saveState(save);
        renderPlayerSlots();
        renderTeamBar();
      });
    }

    const teamBtn = card.querySelector(`#slot-team-${idx}`);
    if (teamBtn) {
      teamBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        sound.unlock();
        sound.click();
        save.teams[idx] = save.teams[idx] === "heroes" ? "villains" : "heroes";
        saveState(save);
        renderPlayerSlots();
        renderTeamBar();
      });
    }

    playersGrid.appendChild(card);
  });
}

function renderCategories() {
  categoryBar.innerHTML = "";
  CATEGORIES.forEach((cat) => {
    const count = cat.id === "all" ? GAMES.length : GAMES.filter((g) => g.category === cat.id).length;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = `cat-${cat.id}`;
    btn.className = `cat-btn ${activeCategory === cat.id ? "active" : ""}`;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(activeCategory === cat.id));
    btn.textContent = `${cat.label} (${count})`;
    btn.addEventListener("click", () => {
      sound.unlock();
      sound.click();
      activeCategory = cat.id;
      renderCategories();
      renderGamesGrid();
    });
    categoryBar.appendChild(btn);
  });
}

function renderGamesGrid() {
  gamesGrid.innerHTML = "";
  const list = activeCategory === "all" ? GAMES : GAMES.filter((g) => g.category === activeCategory);
  list.forEach((g) => {
    const card = document.createElement("button");
    card.type = "button";
    card.id = `game-card-${g.id}`;
    card.className = "mini-card";
    card.style.setProperty("--card-accent", g.accent);
    card.innerHTML = `
      <div class="mini-card-top">
        <div class="mini-icon">${g.iconSvg}</div>
        <div class="mini-card-head">
          <h3>${g.name}</h3>
          <span class="mini-play-chip">${g.category || "party"}</span>
        </div>
      </div>
      <p class="mini-tagline">${g.tagline}</p>
      <div class="mini-hint">
        <span>${g.controlHint}</span>
        <span class="play-arrow">▶</span>
      </div>
    `;
    card.addEventListener("click", () => {
      sound.unlock();
      sound.click();
      startQuickMatch(g.id);
    });
    gamesGrid.appendChild(card);
  });
}

function renderTrophies() {
  trophyList.innerHTML = "";
  PROFILE_KEYS.forEach((key) => {
    const item = document.createElement("div");
    item.className = "trophy-item";
    item.innerHTML = `
      <span>${PROFILE_AVATARS[key] || "⭐"} ${key}:</span>
      <span>🏆 ${save.profileCups[key] || 0}</span>
      <span>·</span>
      <span>⭐ ${save.profileWins[key] || 0}</span>
    `;
    trophyList.appendChild(item);
  });

  const hasTeamHistory =
    (save.teamWins?.heroes || 0) +
      (save.teamWins?.villains || 0) +
      (save.teamCups?.heroes || 0) +
      (save.teamCups?.villains || 0) >
    0;
  if (save.teamMode || hasTeamHistory) {
    TEAM_ORDER.forEach((teamId) => {
      const tm = TEAMS[teamId];
      const item = document.createElement("div");
      item.className = `trophy-item ${teamId === "heroes" ? "hero-trophy" : "villain-trophy"}`;
      item.innerHTML = `
        <span>${tm.icon} ${tm.shortName}:</span>
        <span>🏆 ${save.teamCups?.[teamId] || 0}</span>
        <span>·</span>
        <span>⭐ ${save.teamWins?.[teamId] || 0}</span>
      `;
      trophyList.appendChild(item);
    });
  }
}

function showView(viewName) {
  const inStage = viewName === "stage";
  lobbyView.classList.toggle("hidden", inStage);
  stageView.classList.toggle("hidden", !inStage);
  document.body.classList.toggle("in-stage", inStage);
}

function hideAllOverlays() {
  introOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  resultOverlay.classList.add("hidden");
}

function destroyCurrentGame() {
  if (currentGameInstance) {
    currentGameInstance.destroy?.();
    currentGameInstance = null;
  }
  controls.setEnabled(false);
  controls.reset();
  engine.clearFx();
}

function createApiForGame() {
  return {
    players: activePlayers,
    teamMode: save.teamMode,
    teams: TEAMS,
    botDifficulty: save.botDifficulty,
    sound,
    particles: engine.particles,
    shake: (mag, dur) => engine.addShake(mag, dur),
    hitStop: (dur) => engine.hitStop(dur),
    floatText: engine.floatText,
    controls,
    finish: (entries, teamSummary = null) => handleRoundFinish(entries, teamSummary),
  };
}

function startQuickMatch(gameId) {
  const meta = getGameById(gameId);
  if (!meta) return;
  if (!ensureValidTeamSetup()) return;
  activePlayers = getActivePlayersFromSlots();
  if (activePlayers.length < 2) return;
  cup = null;
  launchRound(meta);
}

function startCup(count) {
  if (!ensureValidTeamSetup()) return;
  activePlayers = getActivePlayersFromSlots();
  if (activePlayers.length < 2) return;
  const queue = pickBalancedCup(count);
  const totals = {};
  const wins = {};
  activePlayers.forEach((p) => {
    totals[p.id] = 0;
    wins[p.id] = 0;
  });
  cup = {
    queue,
    roundIdx: 0,
    totals,
    wins,
    teamMode: save.teamMode,
    teamWins: { heroes: 0, villains: 0 },
    teamPoints: { heroes: 0, villains: 0 },
  };
  launchRound(cup.queue[0]);
}

function updateStageTeamBadge() {
  if (!save.teamMode) {
    stageTeamBadge.classList.add("hidden");
    return;
  }
  stageTeamBadge.textContent = cup?.teamMode
    ? `🦸 ${cup.teamWins.heroes}–${cup.teamWins.villains} 🦹`
    : "🦸 vs 🦹";
  stageTeamBadge.classList.remove("hidden");
}

function launchRound(meta) {
  destroyCurrentGame();
  currentGameMeta = meta;
  stageGameName.textContent = meta.name;

  updateStageTeamBadge();

  if (cup) {
    stageCupBadge.textContent = `Round ${cup.roundIdx + 1}/${cup.queue.length}`;
    stageCupBadge.classList.remove("hidden");
  } else {
    stageCupBadge.classList.add("hidden");
  }

  controls.configurePads(activePlayers, meta.padLabel || "TAP");

  currentGameInstance = meta.create(createApiForGame());
  currentGameInstance.init();

  showView("stage");
  hideAllOverlays();

  introIcon.innerHTML = meta.iconSvg;
  introIcon.style.background = meta.accent;
  introTitle.textContent = meta.name;
  introRule.textContent = meta.controlHint;

  if (save.teamMode) {
    const heroes = getTeamMembers(activePlayers, "heroes");
    const villains = getTeamMembers(activePlayers, "villains");
    const renderChips = (list) =>
      list
        .map(
          (p) =>
            `<span class="intro-chip" style="background:${p.soft};border-color:${p.color};color:${p.dark}">${p.avatar} ${p.displayName} ${p.isBot ? "(AI)" : `(${p.keyLabel})`}</span>`
        )
        .join("");
    introPlayers.innerHTML = `
      <div class="intro-teams-vs">
        <div class="intro-team-box heroes">
          <div class="intro-team-title">🦸 Superheroes</div>
          <div class="intro-team-members">${renderChips(heroes)}</div>
        </div>
        <div class="intro-vs-circle">VS</div>
        <div class="intro-team-box villains">
          <div class="intro-team-title">🦹 Villains</div>
          <div class="intro-team-members">${renderChips(villains)}</div>
        </div>
      </div>
    `;
  } else {
    introPlayers.innerHTML = activePlayers
      .map(
        (p) =>
          `<span class="intro-chip" style="background:${p.soft};border-color:${p.color};color:${p.dark}">${p.avatar} ${p.displayName} ${p.isBot ? "(AI)" : `(${p.keyLabel})`}</span>`
      )
      .join("");
  }
  introOverlay.classList.remove("hidden");

  mode = "INTRO";
  countdownTimer = 2.6;
  lastCountShown = -1;

  engine.onRender = (ctx) => {
    currentGameInstance?.render(ctx);
  };
  engine.start(onTick);
}

function onTick(dt) {
  if (mode === "INTRO") {
    countdownTimer -= dt;
    const step = countdownTimer > 1.75 ? 3 : countdownTimer > 0.9 ? 2 : countdownTimer > 0.15 ? 1 : 0;
    if (step !== lastCountShown) {
      lastCountShown = step;
      countdownNum.textContent = step > 0 ? String(step) : "GO!";
      countdownNum.style.animation = "none";
      void countdownNum.offsetWidth;
      countdownNum.style.animation = "";
      sound.countdown(step === 0);
    }
    if (countdownTimer <= 0) {
      introOverlay.classList.add("hidden");
      mode = "PLAYING";
      controls.setEnabled(true);
    }
    return;
  }

  if (mode === "PLAYING" && currentGameInstance) {
    controls.tick(dt);
    const snapshot = {};
    activePlayers.forEach((p) => {
      snapshot[p.id] = controls.getSnapshot(p.id);
    });
    currentGameInstance.update(dt, snapshot);
    controls.endFrame();
  }
}

function getActiveById(id) {
  return activePlayers.find((p) => p.id === id) || PLAYERS[id];
}

function rankTeamRound(entries, pointsByPlayer, teamSummary) {
  const heroes = getTeamMembers(activePlayers, "heroes");
  const villains = getTeamMembers(activePlayers, "villains");
  const equalSizes = heroes.length === villains.length;

  const teamResults = TEAM_ORDER.map((teamId) => {
    const members = teamId === "heroes" ? heroes : villains;
    if (teamSummary && teamSummary[teamId]) {
      return {
        teamId,
        members,
        score: Number(teamSummary[teamId].score) || 0,
        tiebreak: Number(teamSummary[teamId].tiebreak) || 0,
        statText: teamSummary[teamId].statText || String(teamSummary[teamId].score ?? 0),
      };
    }

    const memberEntries = members.map((m) => entries.find((e) => e.id === m.id) || { id: m.id, score: 0, tiebreak: 0 });
    const count = Math.max(1, memberEntries.length);

    if (currentGameMeta?.teamScoring === "placement") {
      const sumPts = memberEntries.reduce((acc, e) => acc + (pointsByPlayer[e.id] || 0), 0);
      const avgPts = sumPts / count;
      const avgRaw = memberEntries.reduce((acc, e) => acc + (Number(e.score) || 0), 0) / count;
      return {
        teamId,
        members,
        score: avgPts,
        tiebreak: avgRaw,
        statText: equalSizes ? `${sumPts} ★` : `${formatNum(avgPts)} ★ avg`,
      };
    }

    const sumScore = memberEntries.reduce((acc, e) => acc + (Number(e.score) || 0), 0);
    const avgScore = sumScore / count;
    const avgTie = memberEntries.reduce((acc, e) => acc + (Number(e.tiebreak) || 0), 0) / count;
    return {
      teamId,
      members,
      score: avgScore,
      tiebreak: avgTie,
      statText: equalSizes ? `${formatNum(sumScore)} pts` : `${formatNum(avgScore)} avg (${formatNum(sumScore)} total)`,
    };
  });

  teamResults.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.tiebreak - a.tiebreak;
  });

  const isTie =
    Math.abs(teamResults[0].score - teamResults[1].score) < 1e-6 &&
    Math.abs(teamResults[0].tiebreak - teamResults[1].tiebreak) < 1e-6;

  return teamResults.map((tr, idx) => ({
    ...tr,
    rank: isTie ? 1 : idx + 1,
    points: isTie ? 1 : idx === 0 ? 3 : 0,
  }));
}

function handleRoundFinish(entries, teamSummary = null) {
  if (mode !== "PLAYING") return;
  mode = "RESULT";
  controls.setEnabled(false);
  controls.reset();

  const { placements, pointsByPlayer } = rankPlayers(entries);
  let teamStandings = null;

  if (save.teamMode) {
    teamStandings = rankTeamRound(entries, pointsByPlayer, teamSummary);
    const winners = teamStandings.filter((t) => t.rank === 1);
    if (winners.length === 1) {
      const winTeam = winners[0];
      save.teamWins[winTeam.teamId] = (save.teamWins[winTeam.teamId] || 0) + 1;
      const seenProfiles = new Set();
      winTeam.members.forEach((m) => {
        const pk = m.profileKey || "Human";
        if (!seenProfiles.has(pk)) {
          seenProfiles.add(pk);
          save.profileWins[pk] = (save.profileWins[pk] || 0) + 1;
        }
      });
      if (cup?.teamMode) {
        cup.teamWins[winTeam.teamId] = (cup.teamWins[winTeam.teamId] || 0) + 1;
      }
    }
    if (cup?.teamMode) {
      teamStandings.forEach((ts) => {
        cup.teamPoints[ts.teamId] = (cup.teamPoints[ts.teamId] || 0) + ts.points;
      });
      updateStageTeamBadge();
    }
    placements.forEach((pl) => {
      if (cup) {
        cup.totals[pl.id] = (cup.totals[pl.id] || 0) + pointsByPlayer[pl.id];
      }
    });
  } else {
    placements.forEach((pl) => {
      const ap = getActiveById(pl.id);
      if (pl.rank === 1) {
        const pk = ap.profileKey || "Human";
        save.profileWins[pk] = (save.profileWins[pk] || 0) + 1;
        if (cup) cup.wins[pl.id] = (cup.wins[pl.id] || 0) + 1;
      }
      if (cup) {
        cup.totals[pl.id] = (cup.totals[pl.id] || 0) + pointsByPlayer[pl.id];
      }
    });
  }

  saveState(save);
  renderTrophies();

  engine.particles.confetti(ARENA_W / 2, ARENA_H * 0.25, 55);
  sound.winFanfare();

  showRoundResultOverlay(placements, teamStandings);
}

function appendResultActions() {
  resultActions.innerHTML = "";
  if (cup) {
    const isLast = cup.roundIdx >= cup.queue.length - 1;
    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.id = "resultNextBtn";
    nextBtn.className = "cta-btn cup-grand";
    nextBtn.textContent = isLast ? "🏆 See Cup Champion" : "Next Game ▶";
    nextBtn.addEventListener("click", () => {
      sound.click();
      if (isLast) showCupFinale();
      else {
        cup.roundIdx += 1;
        launchRound(cup.queue[cup.roundIdx]);
      }
    });
    resultActions.appendChild(nextBtn);
  } else {
    const rematchBtn = document.createElement("button");
    rematchBtn.type = "button";
    rematchBtn.id = "resultRematchBtn";
    rematchBtn.className = "cta-btn";
    rematchBtn.textContent = "↻ Play Again";
    rematchBtn.addEventListener("click", () => {
      sound.click();
      launchRound(currentGameMeta);
    });
    resultActions.appendChild(rematchBtn);
  }

  const lobbyBtn = document.createElement("button");
  lobbyBtn.type = "button";
  lobbyBtn.id = "resultLobbyBtn";
  lobbyBtn.className = "cta-btn secondary";
  lobbyBtn.textContent = "← Lobby";
  lobbyBtn.addEventListener("click", () => {
    sound.click();
    returnToLobby();
  });
  resultActions.appendChild(lobbyBtn);
}

function renderTeamPodiumCards(teamStandings, placements, showCupStats = false) {
  resultList.innerHTML = "";
  teamStandings.forEach((ts) => {
    const tm = TEAMS[ts.teamId];
    const card = document.createElement("div");
    card.className = `team-podium-card ${ts.teamId} ${ts.rank === 1 ? "winner" : ""}`;
    const memberPills = ts.members
      .map((m) => {
        const pl = placements.find((x) => x.id === m.id);
        const stat = showCupStats ? `${cup.totals[m.id] || 0}★` : pl?.statText || "";
        return `<span class="team-member-pill" style="border-color:${m.color}">${m.avatar} ${m.displayName}${stat ? ` · ${stat}` : ""}</span>`;
      })
      .join("");
    const cupNote =
      cup?.teamMode && !showCupStats
        ? ` · Cup: ${cup.teamPoints[ts.teamId]} pts (+${ts.points})`
        : "";
    card.innerHTML = `
      <div class="team-podium-head">
        <span class="podium-medal">${ts.rank === 1 ? "🏆" : "🥈"}</span>
        <div class="team-podium-title">${tm.icon} ${tm.name}</div>
        <span class="team-podium-score">${ts.statText}${cupNote}</span>
      </div>
      <div class="team-podium-members">${memberPills}</div>
    `;
    resultList.appendChild(card);
  });
}

function showRoundResultOverlay(placements, teamStandings = null) {
  if (save.teamMode && teamStandings) {
    const winners = teamStandings.filter((t) => t.rank === 1);
    if (winners.length === 1) {
      const tm = TEAMS[winners[0].teamId];
      resultTitle.textContent = `${tm.icon} ${tm.name} Win!`;
    } else {
      resultTitle.textContent = "🦸 Heroes & 🦹 Villains Tied!";
    }
    resultSubtitle.textContent = cup
      ? `${currentGameMeta.name} · Team Cup Round ${cup.roundIdx + 1} of ${cup.queue.length}`
      : `${currentGameMeta.name} · Team Match Complete`;
    renderTeamPodiumCards(teamStandings, placements, false);
  } else {
    const winners = placements.filter((pl) => pl.rank === 1).map((pl) => getActiveById(pl.id));
    resultTitle.textContent =
      winners.length === 1
        ? `${winners[0].avatar} ${winners[0].displayName || winners[0].name} Wins!`
        : "Tie for 1st!";
    resultSubtitle.textContent = cup
      ? `${currentGameMeta.name} · Cup Round ${cup.roundIdx + 1} of ${cup.queue.length}`
      : `${currentGameMeta.name} · Quick Match Complete`;

    resultList.innerHTML = "";
    placements.forEach((pl) => {
      const p = getActiveById(pl.id);
      const row = document.createElement("div");
      row.className = `podium-row ${pl.rank === 1 ? "winner" : ""}`;
      row.innerHTML = `
        <span class="podium-medal">${MEDALS[pl.rank - 1] ?? `${pl.rank}th`}</span>
        <span class="podium-avatar" style="background:${p.color}">${p.avatar}</span>
        <div>
          <div class="podium-name">${p.displayName || p.name} <small style="color:var(--ink-muted);font-weight:700">(${p.label})</small></div>
          <div class="podium-stat">${pl.statText}</div>
        </div>
        <span class="podium-pts">${cup ? `+${pl.points} pts` : ""}</span>
        ${cup ? `<span class="podium-stat">Total: ${cup.totals[p.id]}</span>` : "<span></span>"}
      `;
      resultList.appendChild(row);
    });
  }

  appendResultActions();
  resultOverlay.classList.remove("hidden");
}

function showCupFinale() {
  mode = "FINALE";

  if (cup?.teamMode) {
    const teamStandings = TEAM_ORDER.map((teamId) => {
      const members = getTeamMembers(activePlayers, teamId);
      const memberCupPts = members.reduce((acc, m) => acc + (cup.totals[m.id] || 0), 0);
      return {
        teamId,
        members,
        score: cup.teamPoints[teamId] || 0,
        tiebreak: cup.teamWins[teamId] || 0,
        memberCupPts,
        statText: `${cup.teamPoints[teamId] || 0} pts · ${cup.teamWins[teamId] || 0} win${(cup.teamWins[teamId] || 0) === 1 ? "" : "s"}`,
      };
    });

    teamStandings.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.tiebreak !== a.tiebreak) return b.tiebreak - a.tiebreak;
      return b.memberCupPts - a.memberCupPts;
    });

    const isTie =
      teamStandings[0].score === teamStandings[1].score &&
      teamStandings[0].tiebreak === teamStandings[1].tiebreak &&
      teamStandings[0].memberCupPts === teamStandings[1].memberCupPts;

    teamStandings.forEach((ts, idx) => {
      ts.rank = isTie ? 1 : idx + 1;
    });

    teamStandings.forEach((ts) => {
      if (ts.rank === 1) {
        save.teamCups[ts.teamId] = (save.teamCups[ts.teamId] || 0) + 1;
        const seenProfiles = new Set();
        ts.members.forEach((m) => {
          const pk = m.profileKey || "Human";
          if (!seenProfiles.has(pk)) {
            seenProfiles.add(pk);
            save.profileCups[pk] = (save.profileCups[pk] || 0) + 1;
          }
        });
      }
    });
    saveState(save);
    renderTrophies();

    engine.particles.confetti(ARENA_W * 0.25, ARENA_H * 0.3, 50);
    engine.particles.confetti(ARENA_W * 0.75, ARENA_H * 0.3, 50);
    sound.winFanfare();

    const winners = teamStandings.filter((t) => t.rank === 1);
    resultTitle.textContent =
      winners.length === 1
        ? `🏆 ${TEAMS[winners[0].teamId].icon} ${TEAMS[winners[0].teamId].name} Win the Cup!`
        : "🏆 Co-Champions!";
    resultSubtitle.textContent = `${cup.queue.length}-Round Team Cup Final Standings`;
    renderTeamPodiumCards(teamStandings, [], true);
  } else {
    const cupEntries = activePlayers.map((p) => ({
      id: p.id,
      score: cup.totals[p.id],
      tiebreak: cup.wins[p.id],
      statText: `${cup.totals[p.id]} pts · ${cup.wins[p.id]} win${cup.wins[p.id] === 1 ? "" : "s"}`,
    }));
    const { placements } = rankPlayers(cupEntries);

    placements.forEach((pl) => {
      if (pl.rank === 1) {
        const pk = getActiveById(pl.id).profileKey || "Human";
        save.profileCups[pk] = (save.profileCups[pk] || 0) + 1;
      }
    });
    saveState(save);
    renderTrophies();

    engine.particles.confetti(ARENA_W * 0.25, ARENA_H * 0.3, 45);
    engine.particles.confetti(ARENA_W * 0.75, ARENA_H * 0.3, 45);
    sound.winFanfare();

    const champions = placements.filter((pl) => pl.rank === 1).map((pl) => getActiveById(pl.id));
    resultTitle.textContent =
      champions.length === 1
        ? `🏆 ${champions[0].avatar} ${champions[0].displayName} Wins the Cup!`
        : "🏆 Co-Champions!";
    resultSubtitle.textContent = `${cup.queue.length}-Round Cup Final Standings`;

    resultList.innerHTML = "";
    placements.forEach((pl) => {
      const p = getActiveById(pl.id);
      const row = document.createElement("div");
      row.className = `podium-row ${pl.rank === 1 ? "winner" : ""}`;
      row.innerHTML = `
        <span class="podium-medal">${MEDALS[pl.rank - 1] ?? `${pl.rank}th`}</span>
        <span class="podium-avatar" style="background:${p.color}">${p.avatar}</span>
        <div>
          <div class="podium-name">${p.displayName} <small style="color:var(--ink-muted);font-weight:700">(${p.label})</small></div>
          <div class="podium-stat">${pl.statText}</div>
        </div>
        <span class="podium-pts">${pl.score} pts</span>
        <span>${pl.rank === 1 ? "👑" : ""}</span>
      `;
      resultList.appendChild(row);
    });
  }

  resultActions.innerHTML = "";
  const newCupBtn = document.createElement("button");
  newCupBtn.type = "button";
  newCupBtn.className = "cta-btn cup-grand";
  newCupBtn.textContent = "🏆 New Cup";
  newCupBtn.addEventListener("click", () => {
    sound.click();
    startCup(cup.queue.length);
  });
  resultActions.appendChild(newCupBtn);

  const lobbyBtn = document.createElement("button");
  lobbyBtn.type = "button";
  lobbyBtn.className = "cta-btn secondary";
  lobbyBtn.textContent = "← Lobby";
  lobbyBtn.addEventListener("click", () => {
    sound.click();
    returnToLobby();
  });
  resultActions.appendChild(lobbyBtn);

  resultOverlay.classList.remove("hidden");
}

function togglePause() {
  if (mode === "PLAYING") {
    mode = "PAUSED";
    engine.setPaused(true);
    controls.setEnabled(false);
    pauseOverlay.classList.remove("hidden");
  } else if (mode === "PAUSED") {
    mode = "PLAYING";
    pauseOverlay.classList.add("hidden");
    engine.setPaused(false);
    controls.setEnabled(true);
  }
}

function returnToLobby() {
  destroyCurrentGame();
  engine.stop();
  engine.onRender = null;
  cup = null;
  currentGameMeta = null;
  mode = "LOBBY";
  hideAllOverlays();
  showView("lobby");
}

// Event bindings
const setTeamMode = (enabled) => {
  sound.unlock();
  sound.click();
  save.teamMode = Boolean(enabled);
  saveState(save);
  applyToggleStates();
  renderPlayerSlots();
  renderTeamBar();
  renderTrophies();
};

modeFfaBtn.addEventListener("click", () => setTeamMode(false));
modeTeamsBtn.addEventListener("click", () => setTeamMode(true));

teamSplitBtn.addEventListener("click", () => {
  sound.unlock();
  sound.click();
  const activeIdx = PLAYERS.map((p) => p.id).filter((i) => save.slots[i] !== "off");
  const hasHuman = activeIdx.some((i) => save.slots[i] === "human");
  const hasBot = activeIdx.some((i) => save.slots[i] === "bot");
  if (hasHuman && hasBot) {
    activeIdx.forEach((i) => {
      save.teams[i] = save.slots[i] === "human" ? "heroes" : "villains";
    });
  } else {
    const heroCut = Math.ceil(activeIdx.length / 2);
    activeIdx.forEach((i, k) => {
      save.teams[i] = k < heroCut ? "heroes" : "villains";
    });
  }
  saveState(save);
  renderPlayerSlots();
  renderTeamBar();
});

teamSwapBtn.addEventListener("click", () => {
  sound.unlock();
  sound.click();
  save.teams = save.teams.map((t) => (t === "heroes" ? "villains" : "heroes"));
  saveState(save);
  renderPlayerSlots();
  renderTeamBar();
});

const toggleFlip = () => {
  sound.unlock();
  sound.click();
  save.tabletopFlip = !save.tabletopFlip;
  saveState(save);
  applyToggleStates();
};

const toggleSound = () => {
  save.muted = !save.muted;
  if (!save.muted) sound.unlock();
  sound.click();
  saveState(save);
  applyToggleStates();
};

lobbyFlipBtn.addEventListener("click", toggleFlip);
stageFlipBtn.addEventListener("click", toggleFlip);
lobbySoundBtn.addEventListener("click", toggleSound);
stageSoundBtn.addEventListener("click", toggleSound);

diffBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    sound.unlock();
    sound.click();
    save.botDifficulty = btn.dataset.diff;
    saveState(save);
    applyToggleStates();
  });
});

startCup4Btn.addEventListener("click", () => {
  sound.unlock();
  sound.click();
  startCup(4);
});

startCup8Btn.addEventListener("click", () => {
  sound.unlock();
  sound.click();
  startCup(8);
});

surpriseBtn.addEventListener("click", () => {
  sound.unlock();
  sound.click();
  if (!ensureValidTeamSetup()) return;
  const pool = activeCategory === "all" ? GAMES : GAMES.filter((g) => g.category === activeCategory);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (pick) startQuickMatch(pick.id);
});

resetStatsBtn.addEventListener("click", () => {
  sound.unlock();
  sound.click();
  save.profileWins = { Zayn: 0, Zahra: 0, Daddy: 0, Human: 0, Bots: 0 };
  save.profileCups = { Zayn: 0, Zahra: 0, Daddy: 0, Human: 0, Bots: 0 };
  save.teamWins = { heroes: 0, villains: 0 };
  save.teamCups = { heroes: 0, villains: 0 };
  saveState(save);
  renderTrophies();
});

stageBackBtn.addEventListener("click", () => {
  sound.click();
  returnToLobby();
});

stagePauseBtn.addEventListener("click", () => {
  sound.click();
  togglePause();
});

resumeBtn.addEventListener("click", () => {
  sound.click();
  togglePause();
});

restartRoundBtn.addEventListener("click", () => {
  sound.click();
  if (currentGameMeta) launchRound(currentGameMeta);
});

quitToLobbyBtn.addEventListener("click", () => {
  sound.click();
  returnToLobby();
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape" && (mode === "PLAYING" || mode === "PAUSED")) {
    e.preventDefault();
    togglePause();
  }
});

// Boot
applyToggleStates();
renderPlayerSlots();
renderTeamBar();
renderCategories();
renderGamesGrid();
renderTrophies();
showView("lobby");
