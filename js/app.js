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

const STORAGE_KEY = "botc_single_laptop_v1";

// Visual icons for roles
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
let draftNames = ["Alice", "Ben", "Chloe", "David", "Elena", "Finn"];
let selectedEditionId = "tb";
let nightQueue = state ? getNightQueue(state) : [];
let nightIndex = 0;
let nightStep = "CURTAIN"; // "CURTAIN" (name only) | "ACTIVE" (role + table)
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

function mountRoundTable(container, seatList, { title, hint, highlightId = null, onSwap = null }) {
  const count = seatList.length;
  const radiusPct = 39;

  container.innerHTML = `
    <div class="table-stage" id="tableStage">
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
        return `
          <div class="seat-node ${isDead ? "dead" : ""} ${isYou ? "is-you" : ""} ${onSwap ? "" : "readonly"}" data-index="${i}" style="left:${left}%; top:${top}%;">
            <div class="seat-avatar">
              ${isDead ? "👻" : initials(p.name)}
              <span class="seat-number">${i + 1}</span>
            </div>
            <div class="seat-label" title="${p.name}">${isYou ? "★ " : ""}${p.name}</div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  if (!onSwap || count < 2) return;

  const stage = container.querySelector("#tableStage");
  const nodes = Array.from(stage.querySelectorAll(".seat-node"));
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

/* =========================================================
   SETUP SCREEN
   ========================================================= */
function renderSetup() {
  phaseBadge.textContent = "Setup";
  app.innerHTML = `
    <div class="card">
      <h2>New Game Setup</h2>
      <p class="player-meta">Choose an edition, set your player count, name each player, and drag avatars around the table to match where everyone is sitting.</p>

      <h3 style="margin:16px 0 10px;">1. Choose an Edition</h3>
      <div class="grid-2" style="margin-bottom:20px;">
        ${Object.values(EDITIONS).map(ed => `
          <button
            class="player-tile edition-card ${selectedEditionId === ed.id ? "selected" : ""}"
            data-edition="${ed.id}"
            style="text-align:left; cursor:pointer; background:var(--surface-2); color:var(--text);"
          >
            <div style="display:flex; justify-content:space-between; align-items:center; width:100%;">
              <span class="player-name">${ed.name}</span>
              <span class="role-tag ${ed.id === "tb" ? "good" : "evil"}">${ed.difficulty}</span>
            </div>
            <div class="player-meta">${ed.summary}</div>
          </button>
        `).join("")}
      </div>

      <h3 style="margin-bottom:10px;">2. Players & Seating</h3>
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

      <div class="btn-row" style="justify-content:center;">
        <button id="startBtn" class="btn btn-primary btn-lg">Start ${EDITIONS[selectedEditionId].name}</button>
      </div>
    </div>
  `;

  document.querySelectorAll(".edition-card").forEach((btn) => {
    btn.onclick = () => {
      selectedEditionId = btn.dataset.edition;
      renderSetup();
    };
  });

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
    nightQueue = getNightQueue(state);
    nightIndex = 0;
    nightStep = "CURTAIN";
    save();
    render();
  };
}

/* =========================================================
   NIGHT PHASE (Single Laptop — Name Curtain -> Role + Table)
   ========================================================= */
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

  // Step 1: TV / Privacy Curtain (ONLY shows the player's name)
  if (nightStep === "CURTAIN") {
    app.innerHTML = `
      <div class="curtain">
        <div class="curtain-eyebrow">${state.phase === "NIGHT_1" ? "Night 1" : `Night ${state.dayNumber}`}</div>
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
      renderNight();
    };
    return;
  }

  // Step 2: Role + Ability immediately shown alongside the live seating chart
  const others = state.players.filter(p => p.id !== player.id);
  let actionHtml = "";

  if (["washerwoman", "librarian", "investigator", "chef", "empath", "undertaker", "spy"].includes(player.perceivedRole)) {
    actionHtml = `<div class="narrator-box">${getStartingInfo(state, player)}</div>`;
  } else if (player.perceivedRole === "poisoner") {
    actionHtml = `
      <div class="field">
        <label>Choose a player to poison tonight & tomorrow:</label>
        <select id="actionTarget">${others.map(p => `<option value="${p.id}">${p.name} (Seat ${p.seat + 1})</option>`).join("")}</select>
      </div>`;
  } else if (player.perceivedRole === "monk") {
    actionHtml = `
      <div class="field">
        <label>Choose a player to protect from the Demon:</label>
        <select id="actionTarget">${others.filter(p => p.isAlive).map(p => `<option value="${p.id}">${p.name} (Seat ${p.seat + 1})</option>`).join("")}</select>
      </div>`;
  } else if (player.perceivedRole === "fortuneteller") {
    actionHtml = `
      <div class="grid-2">
        <div class="field"><label>First player:</label><select id="ftA">${state.players.map(p => `<option value="${p.id}">${p.name}</option>`).join("")}</select></div>
        <div class="field"><label>Second player:</label><select id="ftB">${state.players.map((p, i) => `<option value="${p.id}" ${i === 1 ? "selected" : ""}>${p.name}</option>`).join("")}</select></div>
      </div>
      <div id="ftResult"></div>
      <button id="ftCheckBtn" class="btn btn-gold" style="width:100%; margin-bottom:10px;">Check Fortune</button>`;
  } else if (player.perceivedRole === "imp") {
    actionHtml = `
      <div class="field">
        <label>Choose a player to kill tonight:</label>
        <select id="actionTarget">${state.players.filter(p => p.isAlive).map(p => `<option value="${p.id}">${p.name} (Seat ${p.seat + 1})</option>`).join("")}</select>
      </div>`;
  } else if (player.perceivedRole === "butler") {
    actionHtml = `
      <div class="field">
        <label>Choose your master for tomorrow:</label>
        <select id="actionTarget">${others.filter(p => p.isAlive).map(p => `<option value="${p.id}">${p.name} (Seat ${p.seat + 1})</option>`).join("")}</select>
      </div>`;
  }

  const nextPrompt = nextPlayer
    ? `Next: Tap <strong>${nextPlayer.name}</strong>, then go sit down &amp; close your eyes.`
    : `You are the last player! Click below, then go sit down &amp; wake the town.`;

  app.innerHTML = `
    <div class="split-layout">
      <div class="card">
        <div class="role-hero ${roleInfo.team}">
          <div class="role-icon-circle">${roleIcon}</div>
          <div>
            <span class="role-tag ${roleInfo.team}">${roleInfo.type}</span>
            <h2 style="margin:6px 0 4px;">${roleInfo.name}</h2>
            <div class="player-meta">${player.name} — Seat ${player.seat + 1}</div>
          </div>
        </div>
        <p class="player-meta" style="font-size:0.95rem; line-height:1.5;">${roleInfo.desc}</p>
        ${actionHtml}
        <div class="narrator-box" style="margin-top:16px;">${nextPrompt}</div>
        <div class="btn-row">
          <button id="doneNightBtn" class="btn btn-primary btn-lg" style="width:100%;">
            ${nextPlayer ? `Hide Role & Call ${nextPlayer.name}` : "Finish Night & Start Day"}
          </button>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:4px;">Seating Chart Reference</h3>
        <p class="player-meta" style="margin-top:0;">Your seat is highlighted with a gold star (★).</p>
        <div id="nightTableMount"></div>
      </div>
    </div>
  `;

  mountRoundTable(document.getElementById("nightTableMount"), state.players, {
    title: "Table Map",
    hint: `You are ★ ${player.name}`,
    highlightId: player.id
  });

  if (player.perceivedRole === "fortuneteller") {
    document.getElementById("ftCheckBtn").onclick = () => {
      const a = state.players.find(p => p.id === Number(document.getElementById("ftA").value));
      const b = state.players.find(p => p.id === Number(document.getElementById("ftB").value));
      document.getElementById("ftResult").innerHTML = `<div class="narrator-box">${resolveFortuneTeller(player, a, b)}</div>`;
    };
  }

  document.getElementById("doneNightBtn").onclick = async () => {
    const sel = document.getElementById("actionTarget");
    if (sel) {
      const tid = Number(sel.value);
      if (player.perceivedRole === "poisoner") {
        state.players.forEach(p => (p.isPoisoned = false));
        state.players.find(p => p.id === tid).isPoisoned = true;
      } else if (player.perceivedRole === "monk") {
        state.players.forEach(p => (p.isProtected = false));
        state.players.find(p => p.id === tid).isProtected = true;
      } else if (player.perceivedRole === "butler") {
        player.butlerMasterId = tid;
      } else if (player.perceivedRole === "imp") {
        const msg = resolveImpKill(state, tid);
        lastNarration = (await generateNarration(state, msg)) || msg;
      }
    }
    nightIndex++;
    nightStep = "CURTAIN";
    checkEndConditions(state);
    save();
    render();
  };
}

/* =========================================================
   DAY PHASE (Public TV View)
   ========================================================= */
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
      nightQueue = getNightQueue(state);
      nightIndex = 0;
      nightStep = "CURTAIN";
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
    localStorage.removeItem(STORAGE_KEY);
    render();
  };
}

// Settings & Reset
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
    localStorage.removeItem(STORAGE_KEY);
    render();
  }
};

render();