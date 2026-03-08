import { gsap } from "https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm";
import { createInitialState, queueDirection, stepGame, togglePause, GRID_SIZE, TICK_MS } from "./snake-logic.js";

const canvas = document.getElementById("board");
const boardShell = document.getElementById("boardShell");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const statusEl = document.getElementById("status");
const overlayEl = document.getElementById("overlay");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const dpadButtons = document.querySelectorAll(".dpad button[data-dir]");
const titleEl = document.getElementById("gameTitle");

const ctx = canvas.getContext("2d");
const cellSize = canvas.width / GRID_SIZE;

let state = createInitialState();
let timerId = null;
let rafId = null;
let particles = [];
let pulse = 0;

const bestKey = "neon-snake-best-score";
let bestScore = Number(localStorage.getItem(bestKey) || 0);
bestEl.textContent = String(bestScore);

const audio = createAudio();

function createAudio() {
  const AudioContextRef = window.AudioContext || window.webkitAudioContext;
  const ctxAudio = AudioContextRef ? new AudioContextRef() : null;

  function blip(freq, duration, type = "sine", volume = 0.05) {
    if (!ctxAudio) return;
    if (ctxAudio.state === "suspended") {
      ctxAudio.resume();
    }

    const oscillator = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = freq;
    gain.gain.value = volume;

    oscillator.connect(gain);
    gain.connect(ctxAudio.destination);

    const now = ctxAudio.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  return {
    eat: () => {
      blip(520, 0.08, "triangle", 0.06);
      setTimeout(() => blip(700, 0.08, "triangle", 0.05), 50);
    },
    die: () => {
      blip(180, 0.25, "sawtooth", 0.07);
      setTimeout(() => blip(120, 0.35, "square", 0.06), 80);
    },
    pause: () => blip(300, 0.08, "square", 0.04),
    resume: () => blip(420, 0.08, "triangle", 0.04)
  };
}

function setStatus(text, isOverlayVisible = false) {
  statusEl.textContent = text;
  overlayEl.textContent = text;
  overlayEl.classList.toggle("hidden", !isOverlayVisible);
}

function centerOf(cell) {
  return {
    x: cell.x * cellSize + cellSize / 2,
    y: cell.y * cellSize + cellSize / 2
  };
}

function spawnParticles(cell, count = 16) {
  const c = centerOf(cell);
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
    const speed = 0.9 + Math.random() * 2.4;
    particles.push({
      x: c.x,
      y: c.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 28 + Math.random() * 18,
      age: 0,
      size: 2 + Math.random() * 2.4
    });
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.age += 1;
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.98;
    p.vy *= 0.98;
    if (p.age >= p.life) {
      particles.splice(i, 1);
    }
  }
}

function drawParticles() {
  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    const alpha = Math.max(0, 1 - p.age / p.life);
    const radius = Math.max(0.1, p.size * alpha);
    ctx.fillStyle = `rgba(255, 143, 181, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrid() {
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, "rgba(12, 22, 55, 0.95)");
  gradient.addColorStop(1, "rgba(7, 14, 37, 0.95)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--grid").trim();
  ctx.lineWidth = 1;
  for (let i = 0; i <= GRID_SIZE; i += 1) {
    const p = i * cellSize;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, canvas.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(canvas.width, p);
    ctx.stroke();
  }
}

function drawSnake() {
  const snakeColor = getComputedStyle(document.documentElement).getPropertyValue("--snake-main").trim();
  const headColor = getComputedStyle(document.documentElement).getPropertyValue("--snake-head").trim();
  const coreColor = getComputedStyle(document.documentElement).getPropertyValue("--snake-core").trim();
  const radius = cellSize * (0.39 + pulse * 0.03);

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = snakeColor;
  ctx.lineWidth = radius * 1.45;
  ctx.shadowColor = "rgba(84, 255, 214, 0.6)";
  ctx.shadowBlur = 14;

  for (let i = 0; i < state.snake.length - 1; i += 1) {
    const current = state.snake[i];
    const next = state.snake[i + 1];
    const dx = Math.abs(current.x - next.x);
    const dy = Math.abs(current.y - next.y);

    if (dx <= 1 && dy <= 1) {
      const a = centerOf(current);
      const b = centerOf(next);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  for (let i = state.snake.length - 1; i >= 0; i -= 1) {
    const c = centerOf(state.snake[i]);
    const segmentColor = i === 0 ? headColor : snakeColor;
    const segmentRadius = i === 0 ? radius * 1.05 : radius;

    ctx.fillStyle = segmentColor;
    ctx.beginPath();
    ctx.arc(c.x, c.y, segmentRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = coreColor;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(c.x, c.y, segmentRadius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const head = centerOf(state.snake[0]);
  const eyeOffset = radius * 0.34;
  const eyeRadius = Math.max(1.5, radius * 0.13);
  ctx.fillStyle = "#09142f";
  ctx.shadowBlur = 0;

  if (state.direction === "up" || state.direction === "down") {
    const yEye = state.direction === "up" ? head.y - eyeOffset : head.y + eyeOffset;
    ctx.beginPath();
    ctx.arc(head.x - eyeOffset, yEye, eyeRadius, 0, Math.PI * 2);
    ctx.arc(head.x + eyeOffset, yEye, eyeRadius, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const xEye = state.direction === "left" ? head.x - eyeOffset : head.x + eyeOffset;
    ctx.beginPath();
    ctx.arc(xEye, head.y - eyeOffset, eyeRadius, 0, Math.PI * 2);
    ctx.arc(xEye, head.y + eyeOffset, eyeRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFood() {
  const foodColor = getComputedStyle(document.documentElement).getPropertyValue("--food-main").trim();
  const coreColor = getComputedStyle(document.documentElement).getPropertyValue("--food-core").trim();
  const c = centerOf(state.food);
  const wobble = Math.sin(performance.now() * 0.009) * 0.12 + 1;
  const radius = cellSize * 0.3 * wobble;

  ctx.shadowColor = "rgba(255, 77, 139, 0.75)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = foodColor;
  ctx.beginPath();
  ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = coreColor;
  ctx.globalAlpha = 0.68;
  ctx.beginPath();
  ctx.arc(c.x - radius * 0.25, c.y - radius * 0.28, radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function updateHud() {
  scoreEl.textContent = String(state.score);
  if (state.score > bestScore) {
    bestScore = state.score;
    localStorage.setItem(bestKey, String(bestScore));
    bestEl.textContent = String(bestScore);
  }

  if (state.gameOver) {
    setStatus("Game Over", true);
  } else if (state.paused) {
    setStatus("Paused", true);
  } else {
    setStatus("Running", false);
  }
}

function renderFrame() {
  pulse = Math.max(0, pulse * 0.92);
  updateParticles();

  drawGrid();
  drawFood();
  drawSnake();
  drawParticles();

  updateHud();
  rafId = requestAnimationFrame(renderFrame);
}

function kickScoreAnimation() {
  gsap.fromTo(
    scoreEl,
    { scale: 1.4, color: "#ffffff" },
    { scale: 1, color: "#f2f7ff", duration: 0.35, ease: "back.out(3)" }
  );
}

function shakeBoard() {
  gsap.timeline()
    .to(boardShell, { x: -7, duration: 0.05 })
    .to(boardShell, { x: 7, duration: 0.05 })
    .to(boardShell, { x: -5, duration: 0.045 })
    .to(boardShell, { x: 5, duration: 0.045 })
    .to(boardShell, { x: 0, duration: 0.06 });
}

function gameTick() {
  const prevFood = state.food;
  const nextState = stepGame(state);
  const gained = nextState.score > state.score;
  const ended = !state.gameOver && nextState.gameOver;

  state = nextState;

  if (gained) {
    pulse = 1;
    spawnParticles(prevFood, 18);
    audio.eat();
    kickScoreAnimation();
  }

  if (ended) {
    audio.die();
    shakeBoard();
  }
}

function startLoop() {
  stopLoop();
  timerId = window.setInterval(gameTick, TICK_MS);
}

function stopLoop() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function restartGame() {
  state = createInitialState();
  particles = [];
  pulse = 0;
  pauseBtn.textContent = "Pause";
  startLoop();
}

function directionFromKey(key) {
  const normalized = key.toLowerCase();
  if (normalized === "arrowup" || normalized === "w") return "up";
  if (normalized === "arrowdown" || normalized === "s") return "down";
  if (normalized === "arrowleft" || normalized === "a") return "left";
  if (normalized === "arrowright" || normalized === "d") return "right";
  return null;
}

function bindPressFeedback(button) {
  button.addEventListener("pointerdown", () => {
    gsap.fromTo(button, { scale: 1 }, { scale: 0.93, duration: 0.08, yoyo: true, repeat: 1 });
  });
}

document.addEventListener("keydown", (event) => {
  const direction = directionFromKey(event.key);
  if (direction) {
    event.preventDefault();
    state = queueDirection(state, direction);
    return;
  }

  if (event.code === "Space") {
    event.preventDefault();
    state = togglePause(state);
    pauseBtn.textContent = state.paused ? "Resume" : "Pause";
    if (state.paused) {
      audio.pause();
    } else {
      audio.resume();
    }
  }

  if (event.key === "Enter" && state.gameOver) {
    restartGame();
  }
});

pauseBtn.addEventListener("click", () => {
  state = togglePause(state);
  pauseBtn.textContent = state.paused ? "Resume" : "Pause";
  if (state.paused) {
    audio.pause();
  } else {
    audio.resume();
  }
});

restartBtn.addEventListener("click", () => {
  restartGame();
});

dpadButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const direction = button.dataset.dir;
    state = queueDirection(state, direction);
  });
});

[pauseBtn, restartBtn, ...dpadButtons].forEach(bindPressFeedback);

gsap.to(titleEl, {
  textShadow: "0 0 24px rgba(74,255,210,0.95)",
  repeat: -1,
  yoyo: true,
  duration: 1.8,
  ease: "sine.inOut"
});

gsap.to(".bg-layer", {
  scale: 1.08,
  repeat: -1,
  yoyo: true,
  duration: 6,
  ease: "sine.inOut"
});

updateHud();
startLoop();
if (rafId === null) {
  renderFrame();
}

window.addEventListener("beforeunload", () => {
  stopLoop();
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
  }
});
