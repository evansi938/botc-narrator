import { EDITIONS } from "../data/roles.js";
import {
  createGame,
  getEditionRoles,
  getNightQueue,
  getStartingInfo,
  resolveFortuneTeller,
  resolveImpKill,
  executePlayer,
  checkEndConditions
} from "./engine.js";
import { generateNarration } from "./ai.js";

const STORAGE_KEY = "botc_single_laptop_v4";

const ROLE_ICONS = {
  washerwoman: "🧺", librarian: "📚", investigator: "🔍", chef: "👨‍🍳",
  empath: "💞", fortuneteller: "🔮", undertaker: "⚰️", monk: "🛡️",
  ravenkeeper: "🐦‍⬛", virgin: "👑", slayer: "🏹", soldier: "⚔️", mayor: "🏛️",
  butler: "🤵", drunk: "🍺", recluse: "🏚️", saint: "😇",
  poisoner: "☠️", spy: "👁️", scarletwoman: "💃", baron: "🎩", imp: "😈",
  clockmaker: "🕰️", dreamer: "💭", snakecharmer: "🐍", mathematician: "📐",
  flowergirl: "🌸", towncrier: "📣", oracle: "🌙", savant: "🧠",
  seamstress: "🧵", philosopher: "🦉", artist: "🎨", juggler: "🤹", sage: "📜",
  mutant: "🧬", sweetheart: "💌", barber: "💈", klutz: "🤦",
  eviltwin: "🎭", witch: "🧹", cerenovus: "🌀", pithag: "🧪",
  fanggu: "🧛", vigormortis: "🪦", nodashii: "☣️", vortox: "🌪️",
  grandmother: "👵", sailor: "⚓", chambermaid: "🛎️", exorcist: "✝️",
  innkeeper: "🍺", gambler: "🎲", gossip: "🗣️", courtier: "🍷",
  professor: "🎓", minstrel: "🎸", tealady: "🍵", pacifist: "🕊️", fool: "🃏",
  tinker: "🔧", moonchild: "🌒", goon: "🥊", lunatic: "😵‍💫",
  godfather: "🕶️", devilsadvocate: "⚖️", assassin: "🗡️", mastermind: "♟️",
  zombuul: "🧟", pukka: "🐍", shabaloth: "👹", po: "👻"
};

let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
let setupStep = "EDITION"; // "EDITION" | "PLAYERS"
let draftNames = ["Alice", "Ben", "Chloe", "David", "Elena", "Finn"];
let selectedEditionId = "tb";

let nightQueue = [];
let nightIndex = 0;
let nightStep = "CURTAIN"; // "CURTAIN" | "ACTIVE"
let pickedIds = [];
let actionResultText = "";

let lastNarration = "";
let timerSeconds = 120;
let timerInterval = null;
let timerRunning = false;

const app = document.getElementById("app");
const phaseBadge = document.getElementById("phaseBadge");

function save() {
  if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function initials(name) {
  const parts = (name || "?").trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function resolvePairCheck(player, idA, idB) {
  const ROLES = getEditionRoles(state);
  const a = state.players.find(p => p.id === idA);
  const b = state.players.find(p => p.id === idB);
  const role = player.perceivedRole;
  const impaired = player.trueRole === "drunk" || player.isPoisoned;

  const targetType =
    role === "washerwoman" ? "townsfolk" :
    role === "librarian" ? "outsider" :
    "minion";

  const matches = [a, b].filter(p => ROLES[p.trueRole]?.type === targetType);

  if (!impaired) {
    if (matches.length > 0) {
      const chosen = pick(matches);
      return `One of <strong>${a.name}</strong> or <strong>${b.name}</strong> is the <strong>${ROLES[chosen.trueRole].name}</strong>.`;
    }
    return `Neither <strong>${a.name}</strong> nor <strong>${b.name}</strong> is a ${targetType}.`;
  }

  const pool = Object.keys(ROLES).filter(k => ROLES[k].type === targetType);
  if (matches.length === 0) {
    const fakeRole = pick(pool);
    return `One of <strong>${a.name}</strong> or <strong>${b.name}</strong> is the <strong>${ROLES[fakeRole].name}</strong>.`;
  }
  const notInPair = pool.filter(k => !matches.some(m => m.trueRole === k));
  const fakeRole = notInPair.length ? pick(notInPair) : pick(pool);
  return Math.random() < 0.5
    ? `Neither <strong>${a.name}</strong> nor <strong>${b.name}</strong> is a ${targetType}.`
    : `One of <strong>${a.name}</strong> or <strong>${b.name}</strong> is the <strong>${ROLES[fakeRole].name}</strong>.`;
}

function buildNightQueue() {
  if (state.phase === "NIGHT_1") {
    return [...state.players];
  }
  return getNightQueue(state);
}

if (state) {
  nightQueue = buildNightQueue();
}

function renderBluffsBox(title = "Cover Roles (Not In Play)") {
  const ROLES = getEditionRoles(state);
  const bluffs = state.demonBluffs || [];
  if (!bluffs.length) return "";
  return `
    <div class="action-callout">
      <div class="action-callout-title">${title}</div>
      <p>These Good roles are <strong>not in play</strong>. Use them as cover stories so you don't accidentally double-claim a real Townsfolk or Outsider:</p>
      <div class="bluff-list">
        ${bluffs.map(k => `<span class="bluff-chip">${ROLE_ICONS[k] || "🎭"} ${ROLES[k]?.name || k}</span>`).join("")}
      </div>
    </div>
  `;
}

function mountRoundTable(container, seatList, {
  title,
  hint,
  highlightId = null,
  picked = [],
  showGrimoire = false,
  onSwap = null,
  onSelect = null
}) {
  const count = seatList.length;
  const radiusPct = showGrimoire ? 41 : 39;
  const ROLES = state ? getEditionRoles(state) : null;

  container.innerHTML = `
    <div class="table-stage" id="tableStage" style="${showGrimoire ? "width:min(100%, 540px);" : ""}">
      <div class="table-ring"></div>
      <div class="round-table">
        <div class="table-title">${title}</div>
        <div class="table-hint">${hint}</div>
      </div>
      ${seatList.map((p, i) => {
        const angle = (i / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
        const left = 50 + radiusPct * Math.cos(angle);
        const top = 50 + radiusPct * Math.sin(angle);
        const isDead = p.isAlive === false;
        const isYou = highlightId !== null && p.id === highlightId;
        const isPicked = picked.includes(p.id);
        const modeClass = onSelect ? "selectable" : (onSwap ? "" : "readonly");

        let grimoireHtml = "";
        if (showGrimoire && ROLES && p.trueRole) {
          const rInfo = ROLES[p.trueRole];
          const rIcon = ROLE_ICONS[p.trueRole] || "";
          const effects = [];
          if (p.isPoisoned) effects.push(`<span class="effect-pill poisoned">Poisoned</span>`);
          if (p.trueRole === "drunk") effects.push(`<span class="effect-pill drunk">Drunk</span>`);
          if (p.isProtected) effects.push(`<span class="effect-pill protected">Protected</span>`);
          if (p.isRedHerring) effects.push(`<span class="effect-pill herring">Red Herring</span>`);

          grimoireHtml = `
            <div class="grimoire-role ${rInfo.team}" title="${rInfo.name}">
              ${rIcon} ${rInfo.name}
            </div>
            ${effects.length ? `<div class="grimoire-effects">${effects.join("")}</div>` : ""}
          `;
        }

        return `
          <div class="seat-node ${isDead ? "dead" : ""} ${isYou ? "is-you" : ""} ${isPicked ? "picked" : ""} ${showGrimoire ? "grimoire-seat" : ""} ${modeClass}" data-index="${i}" data-id="${p.id}" style="left:${left}%; top:${top}%;">
            <div class="seat-avatar">
              ${isDead ? "👻" : initials(p.name)}
              <span class="seat-number">${i + 1}</span>
            </div>
            <div class="seat-label" title="${p.name}">${isYou ? "★ " : ""}${p.name}</div>
            ${grimoireHtml}
          </div>
        `;
      }).join("")}
    </div>
  `;

  const stage = container.querySelector("#tableStage");
  const nodes = Array.from(stage.querySelectorAll(".seat-node"));

  if (onSelect) {
    nodes.forEach((node) => {
      node.addEventListener("click", () => {
        onSelect(Number(node.dataset.id));
      });
    });
    return;
  }

  if (!onSwap || count < 2) return;

  let draggingNode = null;
  let dragIndex = -1;
  let dropTargetIndex = -1;

  nodes.forEach((node) => {
    node.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      draggingNode = node;
      dragIndex = Number(node.dataset.index);
      node.classList.add("dragging");
      node.setPointerCapture(e.pointerId);
    });

    node.addEventListener("pointermove", (e) => {
      if (!draggingNode || draggingNode !== node) return;
      const rect = stage.getBoundingClientRect();
      node.style.left = `${Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100))}%`;
      node.style.top = `${Math.max(4, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100))}%`;

      let closestIdx = -1;
      let closestDist = 90;
      nodes.forEach((other, idx) => {
        other.classList.remove("drop-target");
        if (idx === dragIndex) return;
        const oRect = other.getBoundingClientRect();
        const dist = Math.hypot(e.clientX - (oRect.left + oRect.width / 2), e.clientY - (oRect.top + oRect.height / 2));
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      });
      dropTargetIndex = closestIdx;
      if (dropTargetIndex !== -1) nodes[dropTargetIndex].classList.add("drop-target");
    });

    const endDrag = () => {
      if (!draggingNode || draggingNode !== node) return;
      node.classList.remove("dragging");
      nodes.forEach(n => n.classList.remove("drop-target"));
      const from = dragIndex;
      const to = dropTargetIndex;
      draggingNode = null;
      dragIndex = -1;
      dropTargetIndex = -1;

      if (to !== -1 && to !== from) {
        onSwap(from, to);
      } else {
        const angle = (from / count) * Math.PI * 2 - Math.PI / 2;
        node.style.left = `${50 + radiusPct * Math.cos(angle)}%`;
        node.style.top = `${50 + radiusPct * Math.sin(angle)}%`;
      }
    };
    node.addEventListener("pointerup", endDrag);
    node.addEventListener("pointercancel", endDrag);
  });
}

function render() {
  if (!state) return renderSetup();

  phaseBadge.textContent =
    state.winner ? `${state.winner} Wins` :
    state.phase === "NIGHT_1" ? "Night 1" :
    state.phase === "DAY" ? `Day ${state.dayNumber}` :
    `Night ${state.dayNumber}`;

  if (state.winner) return renderGameOver();
  if (state.phase === "DAY") return renderDay();
  return renderNight();
}

function renderSetup() {
  phaseBadge.textContent = "Setup";

  if (setupStep === "EDITION") {
    app.innerHTML = `
      <div class="card">
        <div class="setup-step-bar">
          <span class="step-pill active">1. Choose Edition</span>
          <span class="step-pill">2. Players & Seating</span>
        </div>
        <h2>Choose a Blood on the Clocktower Edition</h2>
        <p class="player-meta" style="margin-bottom:18px;">Pick which script you want to play tonight, then arrange your players and seating chart.</p>

        <div class="grid-2" style="margin-bottom:22px;">
          ${Object.values(EDITIONS).map(ed => `
            <button
              class="player-tile edition-card ${selectedEditionId === ed.id ? "selected" : ""}"
              data-edition="${ed.id}"
              style="text-align:left; cursor:pointer; background:var(--surface-2); color:var(--text); padding:18px;"
            >
              <div style="display:flex; justify-content:space-between; align-items:center; width:100%; margin-bottom:6px;">
                <span class="player-name" style="font-size:1.15rem;">${ed.name}</span>
                <span class="role-tag ${ed.id === "tb" ? "good" : "evil"}">${ed.difficulty}</span>
              </div>
              <div class="player-meta" style="line-height:1.45;">${ed.summary}</div>
            </button>
          `).join("")}
        </div>

        <div class="btn-row" style="justify-content:flex-end;">
          <button id="nextToPlayersBtn" class="btn btn-primary btn-lg">
            Next: Set Up Players (${EDITIONS[selectedEditionId].name}) →
          </button>
        </div>
      </div>
    `;

    document.querySelectorAll(".edition-card").forEach((btn) => {
      btn.onclick = () => {
        selectedEditionId = btn.dataset.edition;
        renderSetup();
      };
    });

    document.getElementById("nextToPlayersBtn").onclick = () => {
      setupStep = "PLAYERS";
      renderSetup();
    };
    return;
  }

  app.innerHTML = `
    <div class="card">
      <div class="setup-step-bar">
        <span class="step-pill">1. ${EDITIONS[selectedEditionId].name}</span>
        <span class="step-pill active">2. Players & Seating</span>
      </div>
      <h2>Arrange Players & Seating Chart</h2>
      <p class="player-meta">Set your player count, name each seat, and drag avatars around the table to match where everyone is sitting.</p>

      <div class="count-control">
        <label for="playerCount" style="color:var(--muted); font-size:0.9rem;">Players</label>
        <input id="playerCount" type="range" min="5" max="15" value="${draftNames.length}" />
        <span id="countPill" class="count-pill">${draftNames.length} Players</span>
      </div>

      <div id="nameInputs" class="name-inputs-grid">
        ${draftNames.map((name, i) => `
          <div class="field" style="margin-bottom:0;">
            <label for="seat-${i}">Seat ${i + 1}</label>
            <input id="seat-${i}" type="text" data-seat="${i}" value="${name}" placeholder="Player ${i + 1}" />
          </div>
        `).join("")}
      </div>

      <div id="setupTableMount" style="margin-top:20px;"></div>

      <div class="btn-row" style="justify-content:space-between;">
        <button id="backToEditionBtn" class="btn btn-ghost">← Change Edition</button>
        <button id="startBtn" class="btn btn-primary btn-lg">Start ${EDITIONS[selectedEditionId].name}</button>
      </div>
    </div>
  `;

  const renderSetupTable = () => {
    const seats = draftNames.map((name, i) => ({ id: i, name: name.trim() || `Player ${i + 1}`, isAlive: true }));
    mountRoundTable(document.getElementById("setupTableMount"), seats, {
      title: "Seating Order",
      hint: "Drag any player onto another to swap seats",
      onSwap: (a, b) => {
        [draftNames[a], draftNames[b]] = [draftNames[b], draftNames[a]];
        renderSetup();
      }
    });
  };

  renderSetupTable();

  document.getElementById("backToEditionBtn").onclick = () => {
    setupStep = "EDITION";
    renderSetup();
  };

  document.getElementById("playerCount").oninput = (e) => {
    const target = Number(e.target.value);
    while (draftNames.length < target) draftNames.push(`Player ${draftNames.length + 1}`);
    if (draftNames.length > target) draftNames = draftNames.slice(0, target);
    document.getElementById("countPill").textContent = `${target} Players`;
    renderSetup();
  };

  document.querySelectorAll("#nameInputs input").forEach((inp) => {
    inp.oninput = (e) => {
      draftNames[Number(e.target.dataset.seat)] = e.target.value;
      renderSetupTable();
    };
  });

  document.getElementById("startBtn").onclick = () => {
    const cleaned = draftNames.map((n, i) => n.trim() || `Player ${i + 1}`);
    const mode = localStorage.getItem("botc_mode") || "CODED";
    state = createGame(cleaned, mode, selectedEditionId);
    nightQueue = buildNightQueue();
    nightIndex = 0;
    nightStep = "CURTAIN";
    pickedIds = [];
    actionResultText = "";
    save();
    render();
  };
}

function renderNight() {
  if (nightIndex >= nightQueue.length) {
    state.phase = "DAY";
    state.dayNumber += 1;
    state.executedTodayId = null;
    save();
    return renderDay();
  }

  const player = nightQueue[nightIndex];
  const nextPlayer = nightQueue[nightIndex + 1] || null;
  const ROLES = getEditionRoles(state);
  const roleInfo = ROLES[player.perceivedRole];
  const roleIcon = ROLE_ICONS[player.perceivedRole] || "❓";
  const isN1 = state.phase === "NIGHT_1";

  if (nightStep === "CURTAIN") {
    app.innerHTML = `
      <div class="curtain">
        <div class="curtain-eyebrow">${isN1 ? "Night 1" : `Night ${state.dayNumber}`}</div>
        <h2 class="curtain-name">${player.name}</h2>
        <p class="curtain-sub">
          Come up to the laptop. Before clicking reveal, verify that <strong>everyone else has their eyes closed</strong>.
        </p>
        <div class="btn-row" style="justify-content:center; margin-top:28px;">
          <button id="revealBtn" class="btn btn-gold btn-lg">I am ${player.name} — Reveal My Role</button>
        </div>
      </div>
    `;
    document.getElementById("revealBtn").onclick = () => {
      nightStep = "ACTIVE";
      pickedIds = [];
      actionResultText = "";
      renderNight();
    };
    return;
  }

  const role = player.perceivedRole;
  const isDemon = roleInfo.type === "demon";
  const isMinion = roleInfo.type === "minion";
  const impNightOne = role === "imp" && isN1;
  const isPairRole = ["washerwoman", "librarian", "investigator", "fortuneteller"].includes(role);
  const isSingleTargetRole = ["poisoner", "monk", "butler"].includes(role) || (role === "imp" && !isN1);
  const isAutoInfoRole = ["chef", "empath", "undertaker"].includes(role);

  let controlsHtml = "";
  let tableHint = `You are ★ ${player.name}`;
  let onSelectHandler = null;
  let promotedBanner = "";

  if (player.justBecameImp) {
    promotedBanner = `
      <div class="alert-banner">
        <strong>You are now the Imp!</strong> The previous Imp killed themselves, so you inherited the Imp role and <strong>lost your old Minion ability</strong>.
      </div>
    `;
  }

  if (impNightOne) {
    controlsHtml = `
      <div class="action-callout">
        <div class="action-callout-title">Night 1 — No Kill Tonight</div>
        <p>The Imp <strong>does not kill on the first night</strong>. Starting Night 2, you will pick a player each night to kill (if you ever pick yourself, a living Minion loses their ability and becomes the new Imp).</p>
      </div>
      ${renderBluffsBox("Evil Team Cover Roles (Bluffs)")}
    `;
  } else if (isPairRole) {
    tableHint = pickedIds.length < 2
      ? `Click ${2 - pickedIds.length} player(s) on the table`
      : "2 selected — click Check";

    onSelectHandler = (id) => {
      if (actionResultText) return;
      if (role !== "fortuneteller" && id === player.id) return;
      if (pickedIds.includes(id)) {
        pickedIds = pickedIds.filter(x => x !== id);
      } else if (pickedIds.length < 2) {
        pickedIds.push(id);
      } else {
        pickedIds = [pickedIds[1], id];
      }
      renderNight();
    };

    const pickedNames = pickedIds.map(id => state.players.find(p => p.id === id)?.name);
    controlsHtml = `
      <div class="action-callout">
        <div class="action-callout-title">Your Action — Pick 2 Players</div>
        <p>Click <strong>2 seats</strong> on the table map to the right, then press <strong>Check Selected Pair</strong>.</p>
      </div>
      <div class="field">
        <label>Selected:</label>
        <div class="player-meta" style="font-size:0.95rem; color:var(--text);">
          ${pickedNames.length ? pickedNames.join("  &  ") : "None selected yet"}
        </div>
      </div>
      ${actionResultText ? `<div class="narrator-box">${actionResultText}</div>` : `
        <button id="checkPairBtn" class="btn btn-gold" style="width:100%;" ${pickedIds.length < 2 ? "disabled" : ""}>
          Check Selected Pair
        </button>
      `}
    `;
  } else if (isSingleTargetRole) {
    tableHint = pickedIds.length === 1
      ? `Target: ${state.players.find(p => p.id === pickedIds[0])?.name}`
      : "Click 1 player on the table";

    onSelectHandler = (id) => {
      if (role !== "imp" && id === player.id) return;
      pickedIds = [id];
      renderNight();
    };

    const pickedName = pickedIds.length ? state.players.find(p => p.id === pickedIds[0])?.name : "None selected yet";
    const actionTitle =
      role === "poisoner" ? "Your Action — Choose Who to Poison" :
      role === "monk" ? "Your Action — Choose Who to Protect" :
      role === "imp" ? "Your Action — Choose Who to Kill" :
      "Your Action — Choose Your Master";

    const extraImpNote = role === "imp"
      ? " (If you choose <strong>yourself</strong>, you die and a living Minion loses their ability to become the new Imp.)"
      : "";

    controlsHtml = `
      <div class="action-callout">
        <div class="action-callout-title">${actionTitle}</div>
        <p>Click <strong>1 seat</strong> on the table map to the right.${extraImpNote}</p>
      </div>
      <div class="narrator-box" style="margin:6px 0;">
        Selected target: <strong>${pickedName}</strong>
      </div>
      ${(isN1 && isMinion) ? renderBluffsBox("Evil Team Cover Roles (Bluffs)") : ""}
    `;
  } else if (role === "spy") {
    tableHint = "Grimoire — Roles & Effects Visible";
    controlsHtml = `
      <div class="action-callout">
        <div class="action-callout-title">Your Grimoire View</div>
        <p>Every player's <strong>true role</strong> and active effects (<strong>Drunk</strong>, <strong>Poisoned</strong>, <strong>Protected</strong>, <strong>Red Herring</strong>) are shown directly under their seat on the table map.</p>
      </div>
      ${isN1 ? renderBluffsBox("Evil Team Cover Roles (Bluffs)") : ""}
    `;
  } else if (isAutoInfoRole) {
    controlsHtml = `
      <div class="action-callout">
        <div class="action-callout-title">Your Information Tonight</div>
        <p>${getStartingInfo(state, player)}</p>
      </div>
    `;
  } else {
    controlsHtml = `
      <div class="action-callout">
        <div class="action-callout-title">No Choice Needed Tonight</div>
        <p>Memorize your role and keep it secret. You're all set to pass the turn.</p>
      </div>
      ${(isN1 && (isDemon || isMinion)) ? renderBluffsBox("Evil Team Cover Roles (Bluffs)") : ""}
    `;
  }

  const nextPrompt = nextPlayer
    ? `Next: Tap <strong>${nextPlayer.name}</strong>, then go sit down &amp; close your eyes.`
    : `You are the last player! Click below, then go sit down &amp; wake the town.`;

  const needsActionBeforeDone =
    (isPairRole && !actionResultText) ||
    (isSingleTargetRole && pickedIds.length === 0);

  app.innerHTML = `
    <div class="split-layout">
      <div class="card">
        ${promotedBanner}
        <div class="role-hero ${roleInfo.team}">
          <div class="role-icon-circle">${roleIcon}</div>
          <div>
            <span class="role-tag ${roleInfo.team}">${roleInfo.type}</span>
            <h2 style="margin:6px 0 4px;">${roleInfo.name}</h2>
            <div class="player-meta">${player.name} — Seat ${player.seat + 1}</div>
          </div>
        </div>
        <p class="player-meta" style="font-size:0.95rem; line-height:1.5; margin-top:0;">${roleInfo.desc}</p>
        ${controlsHtml}
        <div class="narrator-box" style="margin-top:16px;">${nextPrompt}</div>
        <div class="btn-row">
          <button id="doneNightBtn" class="btn btn-primary btn-lg" style="width:100%;" ${needsActionBeforeDone ? "disabled" : ""}>
            ${nextPlayer ? `Hide Role & Call ${nextPlayer.name}` : "Finish Night & Start Day"}
          </button>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:4px;">${role === "spy" ? "Grimoire" : "Seating Chart"}</h3>
        <p class="player-meta" style="margin-top:0;">
          ${role === "spy" ? "Roles and status effects appear beneath each seat." : "Your seat is marked with ★. Click seats directly when choosing targets."}
        </p>
        <div id="nightTableMount"></div>
      </div>
    </div>
  `;

  mountRoundTable(document.getElementById("nightTableMount"), state.players, {
    title: role === "spy" ? "Grimoire" : "Table Map",
    hint: tableHint,
    highlightId: player.id,
    picked: pickedIds,
    showGrimoire: role === "spy",
    onSelect: onSelectHandler
  });

  const checkPairBtn = document.getElementById("checkPairBtn");
  if (checkPairBtn) {
    checkPairBtn.onclick = () => {
      if (pickedIds.length < 2) return;
      if (role === "fortuneteller") {
        const a = state.players.find(p => p.id === pickedIds[0]);
        const b = state.players.find(p => p.id === pickedIds[1]);
        actionResultText = resolveFortuneTeller(player, a, b);
      } else {
        actionResultText = resolvePairCheck(player, pickedIds[0], pickedIds[1]);
      }
      renderNight();
    };
  }

  document.getElementById("doneNightBtn").onclick = async () => {
    player.justBecameImp = false;
    if (isSingleTargetRole && pickedIds.length === 1) {
      const tid = pickedIds[0];
      if (role === "poisoner") {
        state.players.forEach(p => (p.isPoisoned = false));
        state.players.find(p => p.id === tid).isPoisoned = true;
      } else if (role === "monk") {
        state.players.forEach(p => (p.isProtected = false));
        state.players.find(p => p.id === tid).isProtected = true;
      } else if (role === "butler") {
        player.butlerMasterId = tid;
      } else if (role === "imp" && !isN1) {
        const prevImps = state.players.filter(p => p.trueRole === "imp").map(p => p.id);
        const msg = resolveImpKill(state, tid);
        state.players.forEach(p => {
          if (p.isAlive && p.trueRole === "imp" && !prevImps.includes(p.id)) {
            p.justBecameImp = true;
          }
        });
        lastNarration = (await generateNarration(state, msg)) || msg;
      }
    }
    nightIndex++;
    nightStep = "CURTAIN";
    pickedIds = [];
    actionResultText = "";
    checkEndConditions(state);
    save();
    render();
  };
}

function renderDay() {
  const alive = state.players.filter(p => p.isAlive);
  app.innerHTML = `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <h2 style="margin:0;">${state.editionName} — Day ${state.dayNumber}</h2>
        <span class="badge">${alive.length} Alive / ${state.players.length - alive.length} Dead</span>
      </div>
      ${lastNarration ? `<div class="narrator-box">${lastNarration}</div>` : ""}

      <div id="dayTableMount"></div>

      <div class="timer-bar">
        <span class="player-meta">Voting Timer</span>
        <span id="timerDisplay" class="timer-display ${timerSeconds <= 15 ? "urgent" : ""}">${formatTime(timerSeconds)}</span>
        <button id="timerToggleBtn" class="btn btn-gold">${timerRunning ? "Pause" : "Start Timer"}</button>
        <button id="timerResetBtn" class="btn btn-ghost">Reset (2:00)</button>
      </div>

      <div class="grid-2" style="margin-top:16px;">
        <div class="field" style="margin-bottom:0;">
          <label>Execute a player today:</label>
          <select id="execTarget">
            <option value="">— No execution —</option>
            ${alive.map(p => `<option value="${p.id}">${p.name}</option>`).join("")}
          </select>
        </div>
        <div class="btn-row" style="align-items:flex-end; margin-top:0;">
          <button id="execBtn" class="btn btn-primary" style="width:100%;">Execute & Go to Night</button>
        </div>
      </div>
    </div>
  `;

  mountRoundTable(document.getElementById("dayTableMount"), state.players, {
    title: `Day ${state.dayNumber}`,
    hint: "Drag to swap seats if anyone moved",
    onSwap: (a, b) => {
      [state.players[a], state.players[b]] = [state.players[b], state.players[a]];
      state.players.forEach((p, i) => (p.seat = i));
      save();
      renderDay();
    }
  });

  document.getElementById("timerToggleBtn").onclick = () => {
    if (timerRunning) {
      clearInterval(timerInterval);
      timerRunning = false;
    } else {
      timerRunning = true;
      timerInterval = setInterval(() => {
        if (timerSeconds > 0) timerSeconds--;
        const disp = document.getElementById("timerDisplay");
        if (disp) {
          disp.textContent = formatTime(timerSeconds);
          disp.classList.toggle("urgent", timerSeconds <= 15);
        }
        if (timerSeconds === 0) {
          clearInterval(timerInterval);
          timerRunning = false;
        }
      }, 1000);
    }
    renderDay();
  };

  document.getElementById("timerResetBtn").onclick = () => {
    clearInterval(timerInterval);
    timerRunning = false;
    timerSeconds = 120;
    renderDay();
  };

  document.getElementById("execBtn").onclick = async () => {
    const val = document.getElementById("execTarget").value;
    if (val !== "") {
      executePlayer(state, Number(val));
      const p = state.players.find(x => x.id === Number(val));
      lastNarration = (await generateNarration(state, `${p.name} was executed.`)) || `${p.name} was executed.`;
    } else {
      lastNarration = (await generateNarration(state, "The town chose not to execute anyone.")) || "No one was executed today.";
    }
    if (!state.winner) {
      state.phase = "NIGHT_OTHER";
      state.players.forEach(p => (p.isProtected = false));
      nightQueue = buildNightQueue();
      nightIndex = 0;
      nightStep = "CURTAIN";
      pickedIds = [];
      actionResultText = "";
    }
    save();
    render();
  };
}

function renderGameOver() {
  const ROLES = getEditionRoles(state);
  app.innerHTML = `
    <div class="card">
      <h2 style="text-align:center;">Game Over — ${state.winner} Wins!</h2>
      <div class="town-grid">
        ${state.players.map(p => `
          <div class="player-tile ${p.isAlive ? "" : "dead"}">
            <div class="player-name">${ROLE_ICONS[p.trueRole] || ""} ${p.isAlive ? p.name : "👻 " + p.name}</div>
            <span class="role-tag ${p.team}">${ROLES[p.trueRole].name}</span>
            <div class="player-meta">${p.trueRole === "drunk" ? `(Thought: ${ROLES[p.perceivedRole].name})` : ""}</div>
          </div>
        `).join("")}
      </div>
      <div class="btn-row" style="justify-content:center; margin-top:20px;">
        <button id="playAgainBtn" class="btn btn-primary btn-lg">Play Again</button>
      </div>
    </div>
  `;
  document.getElementById("playAgainBtn").onclick = () => {
    state = null;
    setupStep = "EDITION";
    localStorage.removeItem(STORAGE_KEY);
    render();
  };
}

const modal = document.getElementById("settingsModal");
const modeSelect = document.getElementById("narratorMode");
const keyInput = document.getElementById("geminiApiKey");

document.getElementById("settingsBtn").onclick = () => {
  modeSelect.value = localStorage.getItem("botc_mode") || "CODED";
  keyInput.value = localStorage.getItem("botc_gemini_key") || "";
  modal.classList.remove("hidden");
};
document.getElementById("closeSettingsBtn").onclick = () => modal.classList.add("hidden");
document.getElementById("saveSettingsBtn").onclick = () => {
  localStorage.setItem("botc_mode", modeSelect.value);
  localStorage.setItem("botc_gemini_key", keyInput.value.trim());
  if (state) state.mode = modeSelect.value;
  save();
  modal.classList.add("hidden");
};
document.getElementById("resetBtn").onclick = () => {
  if (confirm("Reset current game?")) {
    clearInterval(timerInterval);
    state = null;
    setupStep = "EDITION";
    localStorage.removeItem(STORAGE_KEY);
    render();
  }
};

render();