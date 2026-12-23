import { EDITIONS, ROLE_COUNTS } from "../data/roles.js";

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function getEditionRoles(state) {
  return (EDITIONS[state.editionId] || EDITIONS.tb).roles;
}

export function createGame(names, mode = "CODED", editionId = "tb") {
  const edition = EDITIONS[editionId] || EDITIONS.tb;
  const ROLES = edition.roles;
  const count = names.length;
  const dist = ROLE_COUNTS[count] || ROLE_COUNTS[6];

  const townsfolkPool = shuffle(Object.keys(ROLES).filter(k => ROLES[k].type === "townsfolk"));
  const outsiderPool  = shuffle(Object.keys(ROLES).filter(k => ROLES[k].type === "outsider"));
  const minionPool    = shuffle(Object.keys(ROLES).filter(k => ROLES[k].type === "minion"));
  const demonPool     = shuffle(Object.keys(ROLES).filter(k => ROLES[k].type === "demon"));

  const chosenDemon = demonPool[0];
  const minions = minionPool.slice(0, dist.minions);
  let outsiderCount = dist.outsiders;
  let townsfolkCount = dist.townsfolk;

  if (minions.includes("baron")) {
    outsiderCount = Math.min(outsiderPool.length, outsiderCount + 2);
    townsfolkCount = Math.max(0, count - 1 - minions.length - outsiderCount);
  }

  const chosenTownsfolk = townsfolkPool.slice(0, townsfolkCount);
  const chosenOutsiders = outsiderPool.slice(0, outsiderCount);
  const spareTownsfolk  = townsfolkPool.slice(townsfolkCount);

  const bag = shuffle([...chosenTownsfolk, ...chosenOutsiders, ...minions, chosenDemon]);

  const players = names.map((name, idx) => {
    const trueRole = bag[idx];
    const perceivedRole = trueRole === "drunk" ? spareTownsfolk.pop() || chosenTownsfolk[0] : trueRole;
    return {
      id: idx,
      name: name.trim() || `Player ${idx + 1}`,
      seat: idx,
      trueRole,
      perceivedRole,
      team: ROLES[trueRole].team,
      isAlive: true,
      isPoisoned: false,
      isProtected: false,
      isRedHerring: false,
      hasUsedAbility: false,
      butlerMasterId: null,
      justBecameImp: false
    };
  });

  if (editionId === "tb") {
    const goodPlayers = players.filter(p => p.team === "good");
    if (goodPlayers.length) pick(goodPlayers).isRedHerring = true;
  }

  // Generate unused Good roles as bluffs/cover: enough for the Demon + every Minion (at least 3)
  const inPlayOrPerceived = new Set([
    ...players.map(p => p.trueRole),
    ...players.map(p => p.perceivedRole)
  ]);
  const unusedGoodRoles = shuffle(
    Object.keys(ROLES).filter(k => ROLES[k].team === "good" && !inPlayOrPerceived.has(k))
  );
  const bluffCount = Math.max(3, 1 + minions.length);
  const demonBluffs = unusedGoodRoles.slice(0, bluffCount);

  return {
    editionId,
    editionName: edition.name,
    phase: "NIGHT_1",
    dayNumber: 0,
    mode,
    players,
    demonBluffs,
    executedTodayId: null,
    nightDeathId: null,
    winner: null,
    log: [`Game started (${edition.name}) with ${count} players (${mode} narrator).`]
  };
}

export function getNightQueue(state) {
  const ROLES = getEditionRoles(state);
  const isN1 = state.phase === "NIGHT_1";
  const key = isN1 ? "n1" : "nOther";
  return state.players
    .filter(p => p.isAlive && ROLES[p.perceivedRole] && ROLES[p.perceivedRole][key] > 0)
    .sort((a, b) => ROLES[a.perceivedRole][key] - ROLES[b.perceivedRole][key]);
}

function isImpaired(p) {
  return p.trueRole === "drunk" || p.isPoisoned;
}

function registersEvil(p) {
  if (p.trueRole === "recluse") return Math.random() < 0.35;
  if (p.trueRole === "spy") return Math.random() < 0.65;
  return p.team === "evil";
}

export function getStartingInfo(state, player) {
  const ROLES = getEditionRoles(state);
  const others = state.players.filter(p => p.id !== player.id);
  const impaired = isImpaired(player);
  const role = player.perceivedRole;

  if (role === "washerwoman") {
    const tf = others.filter(p => ROLES[p.trueRole]?.type === "townsfolk");
    if (!impaired && tf.length) {
      const target = pick(tf);
      const decoy = pick(others.filter(p => p.id !== target.id));
      const pair = shuffle([target, decoy]);
      return `One of ${pair[0].name} or ${pair[1].name} is the ${ROLES[target.trueRole].name}.`;
    }
    const pair = shuffle(others).slice(0, 2);
    const fakeRole = pick(Object.keys(ROLES).filter(k => ROLES[k].type === "townsfolk"));
    return `One of ${pair[0].name} or ${pair[1].name} is the ${ROLES[fakeRole].name}.`;
  }

  if (role === "librarian") {
    const outs = others.filter(p => ROLES[p.trueRole]?.type === "outsider");
    if (!impaired && outs.length === 0) return "There are 0 Outsiders in play.";
    if (!impaired && outs.length) {
      const target = pick(outs);
      const decoy = pick(others.filter(p => p.id !== target.id));
      const pair = shuffle([target, decoy]);
      return `One of ${pair[0].name} or ${pair[1].name} is the ${ROLES[target.trueRole].name}.`;
    }
    const pair = shuffle(others).slice(0, 2);
    const fakeOut = pick(Object.keys(ROLES).filter(k => ROLES[k].type === "outsider"));
    return `One of ${pair[0].name} or ${pair[1].name} is the ${ROLES[fakeOut].name}.`;
  }

  if (role === "investigator") {
    const mins = others.filter(p => ROLES[p.trueRole]?.type === "minion");
    if (!impaired && mins.length) {
      const target = pick(mins);
      const decoy = pick(others.filter(p => p.id !== target.id));
      const pair = shuffle([target, decoy]);
      return `One of ${pair[0].name} or ${pair[1].name} is the ${ROLES[target.trueRole].name}.`;
    }
    const pair = shuffle(others).slice(0, 2);
    const fakeMin = pick(Object.keys(ROLES).filter(k => ROLES[k].type === "minion"));
    return `One of ${pair[0].name} or ${pair[1].name} is the ${ROLES[fakeMin].name}.`;
  }

  if (role === "chef") {
    const n = state.players.length;
    let pairs = 0;
    for (let i = 0; i < n; i++) {
      const a = state.players[i];
      const b = state.players[(i + 1) % n];
      if (registersEvil(a) && registersEvil(b)) pairs++;
    }
    if (impaired) pairs = (pairs + 1) % 3;
    return `There are ${pairs} pair(s) of evil players sitting adjacent to each other.`;
  }

  if (role === "empath") {
    const alive = state.players.filter(p => p.isAlive);
    const idx = alive.findIndex(p => p.id === player.id);
    if (alive.length < 3) return "Not enough living players to read neighbors.";
    const left = alive[(idx - 1 + alive.length) % alive.length];
    const right = alive[(idx + 1) % alive.length];
    let count = (registersEvil(left) ? 1 : 0) + (registersEvil(right) ? 1 : 0);
    if (impaired) {
      const options = [0, 1, 2].filter(x => x !== count);
      count = pick(options);
    }
    return `${count} of your 2 living neighbors (${left.name}, ${right.name}) are evil.`;
  }

  if (role === "undertaker") {
    if (state.executedTodayId === null) return "No one was executed yesterday.";
    const target = state.players.find(p => p.id === state.executedTodayId);
    if (!impaired) return `${target.name} was the ${ROLES[target.trueRole].name}.`;
    const fake = pick(Object.keys(ROLES).filter(k => k !== target.trueRole));
    return `${target.name} was the ${ROLES[fake].name}.`;
  }

  if (role === "spy") {
    return "Grimoire View:\n" + state.players
      .map(p => `${p.name}: ${ROLES[p.trueRole].name} (${p.isAlive ? "Alive" : "Dead"})`)
      .join(" | ");
  }

  return null;
}

export function resolveFortuneTeller(player, targetA, targetB) {
  const detects = (t) => t.trueRole === "imp" || t.isRedHerring || (t.trueRole === "recluse" && Math.random() < 0.3);
  let yes = detects(targetA) || detects(targetB);
  if (isImpaired(player)) yes = !yes;
  return yes ? `YES — one of ${targetA.name} or ${targetB.name} registers as a Demon.` : `NO — neither registers as a Demon.`;
}

export function resolveImpKill(state, targetId) {
  const ROLES = getEditionRoles(state);
  const target = state.players.find(p => p.id === targetId);
  if (!target) return "No target selected.";
  if (target.isProtected || (target.trueRole === "soldier" && !isImpaired(target))) {
    state.nightDeathId = null;
    state.log.push(`Night ${state.dayNumber}: The Demon's attack was blocked.`);
    return "No one died in the night.";
  }

  if (target.trueRole === "imp") {
    target.isAlive = false;
    state.nightDeathId = target.id;
    const livingMinions = state.players.filter(p => p.isAlive && ROLES[p.trueRole]?.type === "minion");
    if (livingMinions.length) {
      const heir = pick(livingMinions);
      heir.trueRole = "imp";
      heir.perceivedRole = "imp";
      heir.justBecameImp = true;
      state.log.push(`Night ${state.dayNumber}: ${target.name} died; a Minion inherited the Imp.`);
      return `${target.name} was found dead at dawn.`;
    }
    state.winner = "Good";
    return `${target.name} (the Imp) died with no living Minions. Good wins!`;
  }

  target.isAlive = false;
  state.nightDeathId = target.id;
  state.log.push(`Night ${state.dayNumber}: ${target.name} died during the night.`);
  return `${target.name} was found dead at dawn.`;
}

export function executePlayer(state, targetId) {
  const ROLES = getEditionRoles(state);
  const target = state.players.find(p => p.id === targetId);
  if (!target) return;

  target.isAlive = false;
  state.executedTodayId = target.id;
  state.log.push(`Day ${state.dayNumber}: ${target.name} was executed.`);

  if (target.trueRole === "saint" && !isImpaired(target)) {
    state.winner = "Evil";
    state.log.push("The Saint was executed! Evil wins immediately.");
    return;
  }

  if (ROLES[target.trueRole]?.type === "demon") {
    const aliveCount = state.players.filter(p => p.isAlive).length;
    const sw = state.players.find(p => p.isAlive && p.trueRole === "scarletwoman");
    if (sw && aliveCount >= 4) {
      sw.trueRole = "imp";
      sw.perceivedRole = "imp";
      sw.justBecameImp = true;
      state.log.push("Scarlet Woman secretly became the new Imp.");
    } else {
      state.winner = "Good";
      state.log.push(`The ${ROLES[target.trueRole].name} was executed! Good wins!`);
      return;
    }
  }

  checkEndConditions(state);
}

export function checkEndConditions(state) {
  if (state.winner) return state.winner;
  const ROLES = getEditionRoles(state);
  const alive = state.players.filter(p => p.isAlive);
  const aliveDemon = alive.find(p => ROLES[p.trueRole]?.type === "demon");

  if (!aliveDemon) {
    state.winner = "Good";
  } else if (alive.length <= 2) {
    state.winner = "Evil";
  }
  return state.winner;
}