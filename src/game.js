const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  lap: document.getElementById("lap"),
  lapTotal: document.getElementById("lapTotal"),
  timer: document.getElementById("timer"),
  status: document.getElementById("status"),
  startButton: document.getElementById("startButton"),
  restartButton: document.getElementById("restartButton"),
};

const keys = new Set();
window.addEventListener("keydown", (event) => keys.add(event.key.toLowerCase()));
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

const TRACK = {
  centerX: canvas.width / 2,
  centerY: canvas.height / 2,
  outerRadiusX: 380,
  outerRadiusY: 220,
  innerRadiusX: 210,
  innerRadiusY: 110,
};

const LAPS_TOTAL = 3;
ui.lapTotal.textContent = LAPS_TOTAL;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const normalizeAngle = (angle) => {
  const twoPi = Math.PI * 2;
  let result = angle % twoPi;
  if (result < 0) result += twoPi;
  return result;
};

const trackDistance = (x, y, radiusX, radiusY) =>
  (x - TRACK.centerX) ** 2 / radiusX ** 2 + (y - TRACK.centerY) ** 2 / radiusY ** 2;

const onTrack = (x, y) => {
  const outer = trackDistance(x, y, TRACK.outerRadiusX, TRACK.outerRadiusY);
  const inner = trackDistance(x, y, TRACK.innerRadiusX, TRACK.innerRadiusY);
  return outer <= 1 && inner >= 1;
};

class Car {
  constructor({ x, y, color, accent }) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.heading = -Math.PI / 2;
    this.speed = 0;
    this.color = color;
    this.accent = accent;
    this.trail = [];
    this.radius = 16;
  }

  updateTrail() {
    this.trail.push({ x: this.x, y: this.y, heading: this.heading, life: 1 });
    if (this.trail.length > 20) this.trail.shift();
    this.trail.forEach((segment) => {
      segment.life -= 0.05;
    });
  }

  drawTrail() {
    this.trail.forEach((segment, index) => {
      if (segment.life <= 0) return;
      const alpha = segment.life * 0.4;
      ctx.save();
      ctx.translate(segment.x, segment.y);
      ctx.rotate(segment.heading);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.accent;
      ctx.fillRect(-18, -9, 36, 18);
      ctx.restore();
    });
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.heading);

    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = this.color;
    ctx.fillRect(-18, -10, 36, 20);

    ctx.shadowBlur = 0;
    ctx.fillStyle = this.accent;
    ctx.fillRect(-10, -8, 20, 16);

    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillRect(-12, -6, 8, 12);
    ctx.fillRect(4, -6, 8, 12);

    ctx.fillStyle = "#0b0e1a";
    ctx.fillRect(-16, -12, 6, 4);
    ctx.fillRect(10, -12, 6, 4);
    ctx.fillRect(-16, 8, 6, 4);
    ctx.fillRect(10, 8, 6, 4);

    ctx.restore();
  }
}

const player = new Car({
  x: TRACK.centerX + 260,
  y: TRACK.centerY + 120,
  color: "#5b7cff",
  accent: "#c3d0ff",
});

const opponent = new Car({
  x: TRACK.centerX + 220,
  y: TRACK.centerY + 160,
  color: "#ff7a59",
  accent: "#ffd2c1",
});

let gameState = "ready";
let lastTime = 0;
let elapsedTime = 0;
let playerLap = 0;
let previousAngle = normalizeAngle(Math.atan2(player.y - TRACK.centerY, player.x - TRACK.centerX));
let accumulatedAngle = 0;

const resetGame = () => {
  player.x = TRACK.centerX + 260;
  player.y = TRACK.centerY + 120;
  player.vx = 0;
  player.vy = 0;
  player.speed = 0;
  player.heading = -Math.PI / 2;
  player.trail = [];

  opponent.x = TRACK.centerX + 220;
  opponent.y = TRACK.centerY + 160;
  opponent.vx = 0;
  opponent.vy = 0;
  opponent.speed = 0;
  opponent.heading = -Math.PI / 2;
  opponent.trail = [];

  elapsedTime = 0;
  playerLap = 0;
  previousAngle = normalizeAngle(Math.atan2(player.y - TRACK.centerY, player.x - TRACK.centerX));
  accumulatedAngle = 0;
  ui.lap.textContent = playerLap;
  ui.timer.textContent = "0.00";
  ui.status.textContent = "Ready";
  ui.restartButton.disabled = true;
  ui.startButton.disabled = false;
  gameState = "ready";
};

const startGame = () => {
  if (gameState === "running") return;
  gameState = "running";
  ui.status.textContent = "Go!";
  ui.startButton.disabled = true;
  ui.restartButton.disabled = false;
  lastTime = performance.now();
  requestAnimationFrame(loop);
};

const finishGame = () => {
  gameState = "finished";
  ui.status.textContent = "Finished";
};

const applyTrackCollision = (car) => {
  const outer = trackDistance(car.x, car.y, TRACK.outerRadiusX, TRACK.outerRadiusY);
  const inner = trackDistance(car.x, car.y, TRACK.innerRadiusX, TRACK.innerRadiusY);

  if (outer > 1) {
    const angle = Math.atan2(car.y - TRACK.centerY, car.x - TRACK.centerX);
    car.x = TRACK.centerX + Math.cos(angle) * TRACK.outerRadiusX * 0.98;
    car.y = TRACK.centerY + Math.sin(angle) * TRACK.outerRadiusY * 0.98;
    car.speed *= 0.6;
  }

  if (inner < 1) {
    const angle = Math.atan2(car.y - TRACK.centerY, car.x - TRACK.centerX);
    car.x = TRACK.centerX + Math.cos(angle) * TRACK.innerRadiusX * 1.05;
    car.y = TRACK.centerY + Math.sin(angle) * TRACK.innerRadiusY * 1.05;
    car.speed *= 0.6;
  }
};

const handleCarCollision = (carA, carB) => {
  const dx = carB.x - carA.x;
  const dy = carB.y - carA.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = carA.radius + carB.radius;
  if (distance < minDistance) {
    const angle = Math.atan2(dy, dx);
    const overlap = minDistance - distance;
    carA.x -= Math.cos(angle) * overlap * 0.5;
    carA.y -= Math.sin(angle) * overlap * 0.5;
    carB.x += Math.cos(angle) * overlap * 0.5;
    carB.y += Math.sin(angle) * overlap * 0.5;
    carA.speed *= 0.85;
    carB.speed *= 0.85;
  }
};

const updatePlayer = (delta) => {
  const acceleration = 280;
  const maxSpeed = 280;
  const friction = 0.92;
  const turnSpeed = 2.6;

  let throttle = 0;
  if (keys.has("arrowup") || keys.has("w")) throttle += 1;
  if (keys.has("arrowdown") || keys.has("s")) throttle -= 1;

  if (keys.has("arrowleft") || keys.has("a")) {
    player.heading -= turnSpeed * delta * (player.speed / maxSpeed + 0.2);
  }
  if (keys.has("arrowright") || keys.has("d")) {
    player.heading += turnSpeed * delta * (player.speed / maxSpeed + 0.2);
  }

  player.speed += throttle * acceleration * delta;
  player.speed = clamp(player.speed, -120, maxSpeed);
  player.speed *= friction;

  player.vx = Math.cos(player.heading) * player.speed;
  player.vy = Math.sin(player.heading) * player.speed;
  player.x += player.vx * delta;
  player.y += player.vy * delta;

  applyTrackCollision(player);
  player.updateTrail();
};

const updateOpponent = (delta) => {
  const aiTargetAngle = normalizeAngle(elapsedTime * 0.6);
  const centerRadiusX = (TRACK.outerRadiusX + TRACK.innerRadiusX) / 2;
  const centerRadiusY = (TRACK.outerRadiusY + TRACK.innerRadiusY) / 2;
  const targetX = TRACK.centerX + Math.cos(aiTargetAngle) * centerRadiusX * 0.98;
  const targetY = TRACK.centerY + Math.sin(aiTargetAngle) * centerRadiusY * 0.98;

  const dx = targetX - opponent.x;
  const dy = targetY - opponent.y;
  const desiredHeading = Math.atan2(dy, dx);

  const headingDiff = Math.atan2(
    Math.sin(desiredHeading - opponent.heading),
    Math.cos(desiredHeading - opponent.heading)
  );
  opponent.heading += headingDiff * 0.08;

  const targetSpeed = 210 + Math.sin(elapsedTime * 0.9) * 20;
  opponent.speed += (targetSpeed - opponent.speed) * 0.06;

  opponent.vx = Math.cos(opponent.heading) * opponent.speed;
  opponent.vy = Math.sin(opponent.heading) * opponent.speed;
  opponent.x += opponent.vx * delta;
  opponent.y += opponent.vy * delta;

  applyTrackCollision(opponent);
  opponent.updateTrail();
};

const updateLapCounter = () => {
  const angle = normalizeAngle(Math.atan2(player.y - TRACK.centerY, player.x - TRACK.centerX));
  let delta = angle - previousAngle;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;

  if (Math.abs(player.speed) > 30 && onTrack(player.x, player.y)) {
    accumulatedAngle += delta;
  }

  if (accumulatedAngle >= Math.PI * 2) {
    playerLap += 1;
    accumulatedAngle = 0;
    ui.lap.textContent = playerLap;
    if (playerLap >= LAPS_TOTAL) finishGame();
  }

  previousAngle = angle;
};

const drawBackground = (time) => {
  const gradient = ctx.createRadialGradient(
    TRACK.centerX,
    TRACK.centerY,
    60,
    TRACK.centerX,
    TRACK.centerY,
    460
  );
  gradient.addColorStop(0, "#161b2d");
  gradient.addColorStop(1, "#0b0e1a");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = "#1e2744";
  for (let i = 0; i < 80; i += 1) {
    const x = (i * 120 + time * 10) % canvas.width;
    const y = (i * 53 + time * 5) % canvas.height;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
};

const drawTrack = () => {
  ctx.save();
  ctx.translate(TRACK.centerX, TRACK.centerY);

  ctx.fillStyle = "#222b42";
  ctx.beginPath();
  ctx.ellipse(0, 0, TRACK.outerRadiusX, TRACK.outerRadiusY, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#0b0e1a";
  ctx.beginPath();
  ctx.ellipse(0, 0, TRACK.innerRadiusX, TRACK.innerRadiusY, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = 6;
  ctx.setLineDash([22, 18]);
  ctx.beginPath();
  ctx.ellipse(0, 0, (TRACK.outerRadiusX + TRACK.innerRadiusX) / 2, (TRACK.outerRadiusY + TRACK.innerRadiusY) / 2, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -TRACK.outerRadiusY);
  ctx.lineTo(0, -TRACK.innerRadiusY);
  ctx.stroke();

  ctx.restore();
};

const drawEnvironment = () => {
  ctx.save();
  ctx.fillStyle = "rgba(60, 190, 255, 0.15)";
  ctx.beginPath();
  ctx.ellipse(TRACK.centerX - 220, TRACK.centerY + 150, 90, 40, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 122, 89, 0.2)";
  ctx.beginPath();
  ctx.ellipse(TRACK.centerX + 240, TRACK.centerY - 160, 70, 30, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const drawHUDOverlay = () => {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(20, 20, 220, 70);
  ctx.fillStyle = "#c3d0ff";
  ctx.font = "14px 'Segoe UI', sans-serif";
  ctx.fillText(`Speed: ${Math.abs(player.speed).toFixed(0)} km/h`, 32, 48);
  ctx.fillText(`Rivals: 1`, 32, 70);
  ctx.restore();
};

const loop = (timestamp) => {
  const delta = Math.min((timestamp - lastTime) / 1000, 0.033);
  lastTime = timestamp;

  if (gameState === "running") {
    elapsedTime += delta;
    ui.timer.textContent = elapsedTime.toFixed(2);

    updatePlayer(delta);
    updateOpponent(delta);
    handleCarCollision(player, opponent);
    updateLapCounter();
  }

  drawBackground(elapsedTime);
  drawEnvironment();
  drawTrack();
  opponent.drawTrail();
  player.drawTrail();
  opponent.draw();
  player.draw();
  drawHUDOverlay();

  if (gameState !== "finished") {
    requestAnimationFrame(loop);
  }
};

ui.startButton.addEventListener("click", startGame);
ui.restartButton.addEventListener("click", () => {
  resetGame();
  startGame();
});

resetGame();
requestAnimationFrame(loop);
