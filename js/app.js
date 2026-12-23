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

const PEER_PREFIX = "botc-tb-";
const app = document.getElementById("app");
const phaseBadge = document.getElementById("phaseBadge");

let roleMode = null; // "HOST" | "PLAYER"
let peer = null;
let roomCode = "";
let selectedEditionId = "tb";

// HOST state
let lobbyPlayers = [];
let connections = new Map();
let state = null;
let nightQueue = [];
let nightIndex = 0;
let lastNarration = "";
let timerSeconds = 120;
let timerInterval = null;
let timerRunning = false;

// PLAYER state
let hostConn = null;
let myName = "";
let myView = { type: "WAITING", message: "Waiting for host to start..." };

function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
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

function mountRoundTable(container, seatList, { title, hint, onSwap }) {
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
        return `
          <div class="seat-node ${isDead ? "dead" : ""}" data-index="${i}" style="left:${left}%; top:${top}%;">
            <div class="seat-avatar">
              ${isDead ? "👻" : initials(p.name)}
              <span class="seat-number">${i + 1}</span>
            </div>
            <div class="seat-label" title="${p.name}">${p.name}</div>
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

function renderMenu() {
  phaseBadge.textContent = "Menu";
  app.innerHTML = `
    <div class="card" style="text-align:center; padding:38px 24px;">
      <h2>Blood on the Clocktower</h2>
      <p class="player-meta" style="max-width:480px; margin:0 auto 24px;">
        Put the <strong>Host TV Display</strong> on your laptop connected to the TV, pick an edition, and have each player join from their own phone.
      </p>
      <div class="btn-row" style="justify-content:center;">
        <button id="hostBtn" class="btn btn-primary">Host TV / Laptop</button>
        <button id="joinBtn" class="btn btn-gold">Join on Phone</button>
      </div>
    </div>
  `;
  document.getElementById("hostBtn").onclick = startHost;
  document.getElementById("joinBtn").onclick = renderJoinForm;
}

function startHost() {
  roleMode = "HOST";
  roomCode = randomCode();
  lobbyPlayers = [];
  connections.clear();
  peer = new Peer(PEER_PREFIX + roomCode);

  peer.on("open", () => renderHostLobby());
  peer.on("connection", (conn) => {
    conn.on("data", (msg) => handleHostMessage(conn, msg));
    conn.on("close", () => {
      connections.delete(conn.peer);
      if (!state) {
        lobbyPlayers = lobbyPlayers.filter(p => p.peerId !== conn.peer);
        renderHostLobby();
      }
    });
  });
  peer.on("error", (err) => {
    console.error(err);
    alert("Connection error: " + err.type + ". Try clicking Reset.");
  });
}

function handleHostMessage(conn, msg) {
  if (msg.type === "JOIN") {
    if (state) {
      conn.send({ type: "ERROR", message: "Game already in progress." });
      return;
    }
    connections.set(conn.peer, conn);
    if (!lobbyPlayers.find(p => p.peerId === conn.peer)) {
      lobbyPlayers.push({ peerId: conn.peer, name: msg.name.trim().slice(0, 18) || "Player" });
    }
    conn.send({ type: "JOINED", roomCode, name: msg.name });
    renderHostLobby();
  }

  if (msg.type === "NIGHT_ACTION" && state) {
    processNightAction(msg.playerId, msg.payload);
  }
}

function sendToPlayer(peerId, payload) {
  const conn = connections.get(peerId);
  if (conn && conn.open) conn.send(payload);
}

function broadcast(payload) {
  connections.forEach((conn) => {
    if (conn.open) conn.send(payload);
  });
}

function renderHostLobby() {
  phaseBadge.textContent = `Room ${roomCode}`;
  app.innerHTML = `
    <div class="card">
      <div class="room-banner">
        <div>
          <div class="player-meta">Have players open this site on their phones & enter code:</div>
          <div class="room-code">${roomCode}</div>
        </div>
        <div class="player-meta"><span class="status-dot"></span>${lobbyPlayers.length} joined (need 5–15)</div>
      </div>

      <h3 style="margin-bottom:10px;">Choose an Edition</h3>
      <div class="grid-2" style="margin-bottom:16px;">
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

      <div id="lobbyTableMount"></div>

      <div class="btn-row" style="justify-content:center;">
        <button id="startGameBtn" class="btn btn-primary" ${lobbyPlayers.length < 5 ? "disabled" : ""}>
          Start ${EDITIONS[selectedEditionId].name} (${lobbyPlayers.length} Players)
        </button>
      </div>
    </div>
  `;

  document.querySelectorAll(".edition-card").forEach((btn) => {
    btn.onclick = () => {
      selectedEditionId = btn.dataset.edition;
      renderHostLobby();
    };
  });

  mountRoundTable(
    document.getElementById("lobbyTableMount"),
    lobbyPlayers.map(p => ({ name: p.name, isAlive: true })),
    {
      title: "Waiting Room",
      hint: lobbyPlayers.length >= 2 ? "Drag any avatar to rearrange seats" : "Waiting for players to join...",
      onSwap: (a, b) => {
        [lobbyPlayers[a], lobbyPlayers[b]] = [lobbyPlayers[b], lobbyPlayers[a]];
        renderHostLobby();
      }
    }
  );

  const startBtn = document.getElementById("startGameBtn");
  if (startBtn) {
    startBtn.onclick = () => {
      if (lobbyPlayers.length < 5) return;
      const mode = localStorage.getItem("botc_mode") || "CODED";
      state = createGame(lobbyPlayers.map(p => p.name), mode, selectedEditionId);
      state.players.forEach((p, idx) => {
        p.peerId = lobbyPlayers[idx].peerId;
      });
      nightQueue = getNightQueue(state);
      nightIndex = 0;
      lastNarration = `${state.editionName} begins. Night falls over the town—keep your eyes on your own phone.`;
      pushNextNightTurn();
      renderHostTV();
    };
  }
}

function pushNextNightTurn() {
  if (nightIndex >= nightQueue.length) {
    state.phase = "DAY";
    state.dayNumber += 1;
    state.executedTodayId = null;
    broadcast({ type: "PHASE", view: { type: "DAY", dayNumber: state.dayNumber } });
    renderHostTV();
    return;
  }

  const ROLES = getEditionRoles(state);
  const active = nightQueue[nightIndex];
  const roleInfo = ROLES[active.perceivedRole];

  state.players.forEach((p) => {
    if (p.id === active.id) {
      let infoText = null;
      if (["washerwoman", "librarian", "investigator", "chef", "empath", "undertaker", "spy"].includes(p.perceivedRole)) {
        infoText = getStartingInfo(state, p);
      }
      sendToPlayer(p.peerId, {
        type: "PHASE",
        view: {
          type: "NIGHT_ACTION",
          playerId: p.id,
          roleName: roleInfo.name,
          roleType: roleInfo.type,
          roleTeam: roleInfo.team,
          roleDesc: roleInfo.desc,
          perceivedRole: p.perceivedRole,
          infoText,
          options: state.players.map(x => ({ id: x.id, name: x.name, isAlive: x.isAlive }))
        }
      });
    } else {
      sendToPlayer(p.peerId, {
        type: "PHASE",
        view: { type: "SLEEP", message: "Night phase in progress. Keep your screen private." }
      });
    }
  });
}

async function processNightAction(playerId, payload) {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return;

  if (player.perceivedRole === "poisoner" && payload.targetId != null) {
    state.players.forEach(p => (p.isPoisoned = false));
    state.players.find(p => p.id === payload.targetId).isPoisoned = true;
  } else if (player.perceivedRole === "monk" && payload.targetId != null) {
    state.players.forEach(p => (p.isProtected = false));
    state.players.find(p => p.id === payload.targetId).isProtected = true;
  } else if (player.perceivedRole === "butler" && payload.targetId != null) {
    player.butlerMasterId = payload.targetId;
  } else if (player.perceivedRole === "fortuneteller" && payload.ftA != null && payload.ftB != null) {
    const a = state.players.find(p => p.id === payload.ftA);
    const b = state.players.find(p => p.id === payload.ftB);
    const res = resolveFortuneTeller(player, a, b);
    sendToPlayer(player.peerId, { type: "FT_RESULT", result: res });
    if (!payload.done) return;
  } else if (player.perceivedRole === "imp" && payload.targetId != null) {
    const msg = resolveImpKill(state, payload.targetId);
    lastNarration = (await generateNarration(state, msg)) || msg;
  }

  nightIndex++;
  if (checkEndConditions(state)) {
    broadcastGameOver();
    renderHostTV();
  } else {
    pushNextNightTurn();
    renderHostTV();
  }
}

function broadcastGameOver() {
  const ROLES = getEditionRoles(state);
  state.players.forEach((p) => {
    sendToPlayer(p.peerId, {
      type: "PHASE",
      view: {
        type: "GAME_OVER",
        winner: state.winner,
        trueRole: ROLES[p.trueRole].name
      }
    });
  });
}

function renderHostTV() {
  const ROLES = getEditionRoles(state);
  if (state.winner) {
    phaseBadge.textContent = `${state.winner} Wins`;
    app.innerHTML = `
      <div class="card">
        <h2 style="text-align:center;">Game Over — ${state.winner} Wins!</h2>
        <div class="town-grid">
          ${state.players.map(p => `
            <div class="player-tile ${p.isAlive ? "" : "dead"}">
              <div class="player-name">${p.isAlive ? p.name : "👻 " + p.name}</div>
              <span class="role-tag ${p.team}">${ROLES[p.trueRole].name}</span>
              <div class="player-meta">${p.trueRole === "drunk" ? `(Thought: ${ROLES[p.perceivedRole].name})` : ""}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    return;
  }

  const isNight = state.phase !== "DAY";
  phaseBadge.textContent = isNight ? `Night ${state.dayNumber || 1}` : `Day ${state.dayNumber}`;
  const alive = state.players.filter(p => p.isAlive);

  app.innerHTML = `
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <h2 style="margin:0;">${state.editionName} — ${isNight ? `Night ${state.dayNumber || 1}` : `Day ${state.dayNumber}`}</h2>
        <span class="badge">${alive.length} Alive / ${state.players.length - alive.length} Dead</span>
      </div>
      ${lastNarration ? `<div class="narrator-box">${lastNarration}</div>` : ""}

      <div id="tvTableMount"></div>

      <div class="timer-bar">
        <span class="player-meta">Voting Timer</span>
        <span id="timerDisplay" class="timer-display ${timerSeconds <= 15 ? "urgent" : ""}">${formatTime(timerSeconds)}</span>
        <button id="timerToggleBtn" class="btn btn-gold">${timerRunning ? "Pause" : "Start Timer"}</button>
        <button id="timerResetBtn" class="btn btn-ghost">Reset (2:00)</button>
      </div>

      ${!isNight ? `
        <div class="grid-2" style="margin-top:16px;">
          <div class="field" style="margin-bottom:0;">
            <label>Execute a player today:</label>
            <select id="execTarget">
              <option value="">— No execution —</option>
              ${alive.map(p => `<option value="${p.id}">${p.name}</option>`).join("")}
            </select>
          </div>
          <div class="btn-row" style="align-items:flex-end; margin-top:0;">
            <button id="execBtn" class="btn btn-primary">Execute & Start Night</button>
          </div>
        </div>
      ` : `<p class="player-meta" style="text-align:center; margin-top:14px;">Waiting on players' private phone decisions...</p>`}
    </div>
  `;

  mountRoundTable(document.getElementById("tvTableMount"), state.players, {
    title: isNight ? "Night" : `Day ${state.dayNumber}`,
    hint: "Drag to swap seats",
    onSwap: (a, b) => {
      [state.players[a], state.players[b]] = [state.players[b], state.players[a]];
      state.players.forEach((p, i) => (p.seat = i));
      renderHostTV();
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
    renderHostTV();
  };

  document.getElementById("timerResetBtn").onclick = () => {
    clearInterval(timerInterval);
    timerRunning = false;
    timerSeconds = 120;
    renderHostTV();
  };

  const execBtn = document.getElementById("execBtn");
  if (execBtn) {
    execBtn.onclick = async () => {
      const val = document.getElementById("execTarget").value;
      if (val !== "") {
        executePlayer(state, Number(val));
        const p = state.players.find(x => x.id === Number(val));
        lastNarration = (await generateNarration(state, `${p.name} was executed.`)) || `${p.name} was executed.`;
      } else {
        lastNarration = (await generateNarration(state, "The town chose not to execute anyone.")) || "No one was executed today.";
      }
      if (state.winner) {
        broadcastGameOver();
      } else {
        state.phase = "NIGHT_OTHER";
        state.players.forEach(p => (p.isProtected = false));
        nightQueue = getNightQueue(state);
        nightIndex = 0;
        pushNextNightTurn();
      }
      renderHostTV();
    };
  }
}

function renderJoinForm() {
  phaseBadge.textContent = "Join";
  app.innerHTML = `
    <div class="card phone-card">
      <h2>Join Game</h2>
      <div class="field">
        <label for="codeInput">4-Letter Room Code (from TV)</label>
        <input id="codeInput" type="text" maxlength="4" placeholder="ABCD" style="text-transform:uppercase; letter-spacing:0.15em; font-weight:700;" />
      </div>
      <div class="field">
        <label for="nameInput">Your Name</label>
        <input id="nameInput" type="text" maxlength="18" placeholder="Your name" />
      </div>
      <div class="btn-row">
        <button id="connectBtn" class="btn btn-primary" style="width:100%;">Connect to Table</button>
      </div>
    </div>
  `;

  document.getElementById("connectBtn").onclick = () => {
    const code = document.getElementById("codeInput").value.trim().toUpperCase();
    myName = document.getElementById("nameInput").value.trim();
    if (code.length !== 4 || !myName) {
      alert("Enter the 4-letter room code and your name.");
      return;
    }
    roleMode = "PLAYER";
    peer = new Peer();
    peer.on("open", () => {
      hostConn = peer.connect(PEER_PREFIX + code);
      hostConn.on("open", () => {
        hostConn.send({ type: "JOIN", name: myName });
      });
      hostConn.on("data", (msg) => {
        if (msg.type === "JOINED") {
          myView = { type: "WAITING", message: `Joined room ${code} as ${myName}. Look at the TV to see your seat.` };
          renderPhoneView();
        } else if (msg.type === "PHASE") {
          myView = msg.view;
          renderPhoneView();
        } else if (msg.type === "FT_RESULT") {
          const box = document.getElementById("ftResultBox");
          if (box) box.innerHTML = `<div class="narrator-box">${msg.result}</div>`;
        } else if (msg.type === "ERROR") {
          alert(msg.message);
        }
      });
    });
  };
}

function renderPhoneView() {
  phaseBadge.textContent = myName || "Phone";

  if (myView.type === "WAITING" || myView.type === "SLEEP") {
    app.innerHTML = `
      <div class="card phone-card curtain">
        <h2>${myView.type === "SLEEP" ? "Eyes Closed / Wait" : "Connected"}</h2>
        <p class="player-meta">${myView.message}</p>
      </div>
    `;
    return;
  }

  if (myView.type === "DAY") {
    app.innerHTML = `
      <div class="card phone-card" style="text-align:center;">
        <h2>Day ${myView.dayNumber}</h2>
        <p class="player-meta">Watch the TV for the seating chart, ghost markers, and voting timer.</p>
      </div>
    `;
    return;
  }

  if (myView.type === "GAME_OVER") {
    app.innerHTML = `
      <div class="card phone-card" style="text-align:center;">
        <h2>Game Over — ${myView.winner} Wins!</h2>
        <p class="player-meta">Your true role was: <strong>${myView.trueRole}</strong></p>
      </div>
    `;
    return;
  }

  const v = myView;
  const others = v.options.filter(o => o.id !== v.playerId);
  let controls = "";

  if (v.infoText) {
    controls = `<div class="narrator-box">${v.infoText}</div>`;
  } else if (v.perceivedRole === "poisoner") {
    controls = `<div class="field"><label>Poison tonight & tomorrow:</label><select id="phoneTarget">${others.map(o => `<option value="${o.id}">${o.name}</option>`).join("")}</select></div>`;
  } else if (v.perceivedRole === "monk") {
    controls = `<div class="field"><label>Protect tonight:</label><select id="phoneTarget">${others.filter(o => o.isAlive).map(o => `<option value="${o.id}">${o.name}</option>`).join("")}</select></div>`;
  } else if (v.perceivedRole === "imp") {
    controls = `<div class="field"><label>Kill tonight:</label><select id="phoneTarget">${v.options.filter(o => o.isAlive).map(o => `<option value="${o.id}">${o.name}</option>`).join("")}</select></div>`;
  } else if (v.perceivedRole === "butler") {
    controls = `<div class="field"><label>Choose master for tomorrow:</label><select id="phoneTarget">${others.filter(o => o.isAlive).map(o => `<option value="${o.id}">${o.name}</option>`).join("")}</select></div>`;
  } else if (v.perceivedRole === "fortuneteller") {
    controls = `
      <div class="field"><label>Player 1:</label><select id="ftA">${v.options.map(o => `<option value="${o.id}">${o.name}</option>`).join("")}</select></div>
      <div class="field"><label>Player 2:</label><select id="ftB">${v.options.map((o, i) => `<option value="${o.id}" ${i === 1 ? "selected" : ""}>${o.name}</option>`).join("")}</select></div>
      <div id="ftResultBox"></div>
      <button id="ftCheckBtn" class="btn btn-gold" style="width:100%;">Check Fortune</button>`;
  }

  app.innerHTML = `
    <div class="card phone-card">
      <span class="role-tag ${v.roleTeam}">${v.roleType}</span>
      <h2 style="margin-top:8px;">${v.roleName}</h2>
      <p class="player-meta">${v.roleDesc}</p>
      ${controls}
      <div class="btn-row">
        <button id="phoneDoneBtn" class="btn btn-primary" style="width:100%;">Submit & Sleep</button>
      </div>
    </div>
  `;

  if (v.perceivedRole === "fortuneteller") {
    document.getElementById("ftCheckBtn").onclick = () => {
      hostConn.send({
        type: "NIGHT_ACTION",
        playerId: v.playerId,
        payload: {
          ftA: Number(document.getElementById("ftA").value),
          ftB: Number(document.getElementById("ftB").value),
          done: false
        }
      });
    };
  }

  document.getElementById("phoneDoneBtn").onclick = () => {
    const sel = document.getElementById("phoneTarget");
    const payload = sel ? { targetId: Number(sel.value) } : { done: true };
    if (v.perceivedRole === "fortuneteller") {
      payload.ftA = Number(document.getElementById("ftA").value);
      payload.ftB = Number(document.getElementById("ftB").value);
      payload.done = true;
    }
    hostConn.send({ type: "NIGHT_ACTION", playerId: v.playerId, payload });
    myView = { type: "SLEEP", message: "Decision sent. Keep your phone screen down." };
    renderPhoneView();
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
  modal.classList.add("hidden");
};
document.getElementById("resetBtn").onclick = () => {
  if (confirm("Reset and return to main menu?")) {
    clearInterval(timerInterval);
    if (peer) peer.destroy();
    state = null;
    lobbyPlayers = [];
    renderMenu();
  }
};

renderMenu();