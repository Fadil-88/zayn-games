import tanks from "./tanks.js";
import sumo from "./sumo.js";
import racers from "./racers.js";
import soccer from "./soccer.js";
import snake from "./snake.js";
import bumpers from "./bumpers.js";
import reflex from "./reflex.js";
import { ACTION_GAMES } from "./pack_action.js";
import { SPORTS_GAMES } from "./pack_sports.js";
import { RACING_GAMES } from "./pack_racing.js";
import { PARTY_GAMES } from "./pack_party.js";
import { SKILL_GAMES } from "./pack_skill.js";
import { TABLETOP_GAMES } from "./pack_tabletop.js";

export const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "action", label: "Action" },
  { id: "sports", label: "Sports" },
  { id: "racing", label: "Racing" },
  { id: "party", label: "Party" },
  { id: "skill", label: "Skill" },
];

export const GAMES = [
  tanks,
  sumo,
  racers,
  soccer,
  snake,
  bumpers,
  reflex,
  ...ACTION_GAMES,
  ...SPORTS_GAMES,
  ...RACING_GAMES,
  ...PARTY_GAMES,
  ...SKILL_GAMES,
  ...TABLETOP_GAMES,
];

export function getGameById(id) {
  return GAMES.find((g) => g.id === id) || null;
}
