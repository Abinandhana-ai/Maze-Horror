const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const levelDisplay = document.getElementById("level");
const timerDisplay = document.getElementById("timer");
const scoreDisplay = document.getElementById("score");
const message = document.getElementById("message");

const mainMenu = document.getElementById("mainMenu");
const levelMenu = document.getElementById("levelMenu");
const howToPanel = document.getElementById("howToPanel");
const settingsPanel = document.getElementById("settingsPanel");
const gameScreen = document.getElementById("gameScreen");
const endPanel = document.getElementById("endPanel");
const endTitle = document.getElementById("endTitle");
const endText = document.getElementById("endText");
const levelButtons = document.getElementById("levelButtons");
const reducedEffects = document.getElementById("reducedEffects");

const playMenuButton = document.getElementById("playMenuButton");
const howToButton = document.getElementById("howToButton");
const settingsButton = document.getElementById("settingsButton");
const levelBackButton = document.getElementById("levelBackButton");
const howBackButton = document.getElementById("howBackButton");
const settingsBackButton = document.getElementById("settingsBackButton");
const pauseButton = document.getElementById("pauseButton");
const restartButton = document.getElementById("restartButton");
const menuButton = document.getElementById("menuButton");
const retryButton = document.getElementById("retryButton");
const nextLevelButton = document.getElementById("nextLevelButton");
const endMenuButton = document.getElementById("endMenuButton");

const TILE = 40;
const COLS = 20;
const ROWS = 12;

const levels = [
  [
    "####################",
    "#P.....#..........E#",
    "#.###..#.####.###..#",
    "#...#..#....#...#..#",
    "###.#.####..###.#..#",
    "#...#......M....#..#",
    "#.######.####.###..#",
    "#........#....#....#",
    "#.######.#.##.#.##.#",
    "#...........#......#",
    "#.#########...####.#",
    "####################"
  ],
  [
    "####################",
    "#P....#...........E#",
    "#.##..#.####.###.#..#",
    "#....##....#...#.#..#",
    "####....##.#.#.#.#..#",
    "#..........#.#...#..#",
    "#.##########.M####..#",
    "#...........#......#",
    "#.####.####.#.####..#",
    "#....#......#.......#",
    "#....####..........#",
    "####################"
  ]
];

let grid = [];
let player = { x: 1, y: 1 };
let monsters = [];
let mirrors = [];
let exit = { x: 18, y: 1 };

let level = 0;
let unlockedLevel = 0;
let selectedMirror = null;
let score = 0;
let elapsed = 0;
let running = false;
let paused = false;
let gameOver = false;
let levelWon = false;

let lastFrame = 0;
let monsterMoveTimer = 0;
let animationId = null;
let ambienceOscillator = null;
let ambienceGain = null;
let audioContext = null;

function ensureAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playTone(frequency, duration = 0.2, type = "sine", volume = 0.08, delay = 0) {
  if (!audioContext) return;

  const startAt = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.03);
}

function playVictorySound() {
  [523, 659, 784, 1047].forEach((frequency, index) => {
    playTone(frequency, 0.45, "triangle", 0.1, index * 0.15);
  });
}

function playGameOverSound() {
  [220, 165, 110, 73].forEach((frequency, index) => {
    playTone(frequency, 0.5, "sawtooth", 0.08, index * 0.22);
  });
}
function showCelebration() {
  const lightning = document.createElement("div");
  lightning.className = "lightning-celebration";

  for (let i = 0; i < 3; i++) {
    const bolt = document.createElement("div");
    bolt.className = "lightning-bolt";
    bolt.style.left = `${25 + i * 25}%`;
    bolt.style.animationDelay = `${i * 0.12}s`;
    lightning.appendChild(bolt);
  }

  document.body.appendChild(lightning);
  setTimeout(() => lightning.remove(), 1200);
}
function startHorrorAmbience() {
  if (!audioContext || ambienceOscillator) return;

  ambienceOscillator = audioContext.createOscillator();
  ambienceGain = audioContext.createGain();

  ambienceOscillator.type = "sine";
  ambienceOscillator.frequency.value = 55;
  ambienceGain.gain.value = 0.015;

  ambienceOscillator.connect(ambienceGain);
  ambienceGain.connect(audioContext.destination);
  ambienceOscillator.start();
}
function showOnly(panel) {
  [
    mainMenu,
    levelMenu,
    howToPanel,
    settingsPanel,
    gameScreen,
    endPanel
  ].forEach(item => item.classList.add("hidden"));

  panel.classList.remove("hidden");
}

function showMainMenu() {
  stopGameLoop();
  running = false;
  paused = false;
  showOnly(mainMenu);
}

function showLevelMenu() {
  renderLevelButtons();
  showOnly(levelMenu);
}

function renderLevelButtons() {
  levelButtons.innerHTML = "";

  levels.forEach((_, index) => {
    const button = document.createElement("button");
    const unlocked = index <= unlockedLevel;

    button.textContent = unlocked
      ? `LEVEL ${index + 1}`
      : `LEVEL ${index + 1} 🔒`;

    button.disabled = !unlocked;

    if (unlocked) {
      button.addEventListener("click", () => startLevel(index, true));
    }

    levelButtons.appendChild(button);
  });
}

function loadLevel(index) {
  grid = levels[index].map(row => row.split(""));
  monsters = [];
  selectedMirror = null;

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cell = grid[y][x];

      if (cell === "P") {
        player = { x, y };
        grid[y][x] = ".";
      } else if (cell === "M") {
        monsters.push({ x, y });
        grid[y][x] = ".";
      } else if (cell === "E") {
        exit = { x, y };
        grid[y][x] = ".";
      }
    }
  }

  mirrors = index === 0
    ? [
        { x: 4, y: 1, direction: 0 },
        { x: 10, y: 3, direction: 1 },
        { x: 14, y: 7, direction: 0 }
      ]
    : [
        { x: 3, y: 1, direction: 1 },
        { x: 9, y: 3, direction: 0 },
        { x: 15, y: 7, direction: 1 },
        { x: 12, y: 9, direction: 0 }
      ];

  levelDisplay.textContent = `Level: ${index + 1}`;
  draw();
}

function startLevel(index, resetScore = false) {
  level = index;

  if (resetScore) {
    score = 0;
    ensureAudio();
    startHorrorAmbience();
    elapsed = 0;
  }

  running = true;
  paused = false;
  gameOver = false;
  levelWon = false;
  monsterMoveTimer = 0;

  pauseButton.textContent = "PAUSE";
  message.textContent = "Find the exit. Avoid the devil.";

  loadLevel(level);
  updateHud();
  showOnly(gameScreen);

  stopGameLoop();
  lastFrame = performance.now();
  animationId = requestAnimationFrame(gameLoop);
}

function stopGameLoop() {
  if (animationId !== null) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

function restartLevel() {
  startLevel(level, false);
}

function togglePause() {
  if (!running || gameOver) return;

  paused = !paused;
  pauseButton.textContent = paused ? "RESUME" : "PAUSE";
  message.textContent = paused
    ? "Game paused."
    : "Keep moving. Find the exit.";

  if (paused) {
    stopGameLoop();
  } else {
    lastFrame = performance.now();
    animationId = requestAnimationFrame(gameLoop);
  }

  draw();
}

function gameLoop(timestamp) {
  if (!running || paused || gameOver) return;

  const delta = Math.min((timestamp - lastFrame) / 1000, 0.1);
  lastFrame = timestamp;
  elapsed += delta;
  monsterMoveTimer += delta;

  if (monsterMoveTimer >= 0.75) {
    monsterMoveTimer = 0;
    moveMonsters();
  }

  updateHud();
  draw();

  if (running && !paused && !gameOver) {
    animationId = requestAnimationFrame(gameLoop);
  }
}

function updateHud() {
  const minutes = Math.floor(elapsed / 60).toString().padStart(2, "0");
  const seconds = Math.floor(elapsed % 60).toString().padStart(2, "0");

  timerDisplay.textContent = `Time: ${minutes}:${seconds}`;
  scoreDisplay.textContent = `Score: ${score}`;
}

function isWall(x, y) {
  return (
    x < 0 ||
    y < 0 ||
    x >= COLS ||
    y >= ROWS ||
    !grid[y] ||
    grid[y][x] === "#"
  );
}

function movePlayer(dx, dy) {
  if (!running || paused || gameOver) return;

  const nextX = player.x + dx;
  const nextY = player.y + dy;

  if (isWall(nextX, nextY)) return;
    const onMirror = mirrors.some(
     mirror => mirror.x === nextX && mirror.y === nextY
  );

if (onMirror) return;
  player.x = nextX;
  player.y = nextY;
  score += 10;

  checkGameState();
  draw();
  updateHud();
}

function moveMonsters() {
  monsters.forEach(monster => {
    const dx = player.x - monster.x;
    const dy = player.y - monster.y;
    const options = [];

    if (Math.abs(dx) >= Math.abs(dy)) {
      options.push({ x: Math.sign(dx), y: 0 });
      options.push({ x: 0, y: Math.sign(dy) });
    } else {
      options.push({ x: 0, y: Math.sign(dy) });
      options.push({ x: Math.sign(dx), y: 0 });
    }

    options.push(
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 }
    );

    for (const move of options) {
      const nx = monster.x + move.x;
      const ny = monster.y + move.y;

      if (!isWall(nx, ny)) {
        monster.x = nx;
        monster.y = ny;
        break;
      }
    }
  });

  checkGameState();
}
function playerOnBeam() {
  const directions = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 }
  ];

  for (const mirror of mirrors) {
    const direction = directions[mirror.direction];
    let x = mirror.x;
    let y = mirror.y;

    for (let step = 0; step < 3; step++) {
      x += direction.x;
      y += direction.y;

      if (isWall(x, y)) break;

      if (player.x === x && player.y === y) {
        return true;
      }
    }
  }

  return false;
}
function checkGameState() {
  for (const monster of monsters) {
    if (monster.x === player.x && monster.y === player.y) {
      endGame(false);
      return;
    }
  }
    if (playerOnBeam()) {
    endGame(false);
    return;
  }

  if (player.x === exit.x && player.y === exit.y) {
    score += 100;
    unlockedLevel = Math.max(unlockedLevel, level + 1);
    endGame(true);
  }
}

function endGame(won) {
  gameOver = true;
  running = false;
  levelWon = won;
  if (won) {
  playVictorySound();
  showCelebration();
} else {
  playGameOverSound();
}
  stopGameLoop();

  if (won) {
  endTitle.textContent = `LEVEL ${level + 1} COMPLETED`;
  endText.innerHTML = `<span class="congrats">CONGRATULATIONS!!</span><br><br><span class="score-text">Score: ${score}</span>`;
  nextLevelButton.classList.toggle("hidden", level >= levels.length - 1);
} else {
  endTitle.textContent = "GAME OVER!";
  endText.innerHTML = `<span class="congrats">The devil caught you.!</span><br><br><span class="score-text">Score: ${score}</span>`;
  nextLevelButton.classList.add("hidden");
}

  showOnly(endPanel);
}

function drawBeam(mirror) {
  const directions = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 }
  ];

  const direction = directions[mirror.direction];
  let x = mirror.x;
  let y = mirror.y;

  ctx.save();
  ctx.strokeStyle = "rgba(255, 225, 130, 0.65)";
  ctx.lineWidth = 3;

  if (!reducedEffects.checked) {
    ctx.shadowColor = "#ffe082";
    ctx.shadowBlur = 12;
  }

  ctx.beginPath();
  ctx.moveTo(x * TILE + TILE / 2, y * TILE + TILE / 2);

  for (let step = 0; step < 3; step++) {
    x += direction.x;
    y += direction.y;

    if (isWall(x, y)) break;

    ctx.lineTo(x * TILE + TILE / 2, y * TILE + TILE / 2);
  }

  ctx.stroke();
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = x * TILE;
      const py = y * TILE;

      if (grid[y][x] === "#") {
        ctx.fillStyle = "#202530";
        ctx.fillRect(px, py, TILE, TILE);

        ctx.strokeStyle = "#343b49";
        ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
      } else {
        ctx.fillStyle = "#090c12";
        ctx.fillRect(px, py, TILE, TILE);

        ctx.strokeStyle = "rgba(120, 130, 150, 0.08)";
        ctx.strokeRect(px, py, TILE, TILE);
      }
    }
  }

  mirrors.forEach(drawBeam);

  ctx.save();
  ctx.fillStyle = "#3df2b3";

  if (!reducedEffects.checked) {
    ctx.shadowColor = "#3df2b3";
    ctx.shadowBlur = 18;
  }

  ctx.fillRect(exit.x * TILE + 10, exit.y * TILE + 10, 20, 20);
  ctx.restore();

  mirrors.forEach((mirror, index) => {
    const cx = mirror.x * TILE + TILE / 2;
    const cy = mirror.y * TILE + TILE / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(mirror.direction * Math.PI / 2);

    ctx.fillStyle = index === selectedMirror ? "#36566a" : "#172d3a";
    ctx.fillRect(-15, -15, 30, 30);

    ctx.strokeStyle = "#83eaff";
    ctx.lineWidth = 4;

    if (!reducedEffects.checked) {
      ctx.shadowColor = "#38dfff";
      ctx.shadowBlur = 14;
    }

    ctx.beginPath();
    ctx.moveTo(-11, 11);
    ctx.lineTo(11, -11);
    ctx.stroke();
    ctx.restore();
  });

  monsters.forEach(monster => {
    const cx = monster.x * TILE + TILE / 2;
    const cy = monster.y * TILE + TILE / 2;

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "30px serif";

    if (!reducedEffects.checked) {
      ctx.shadowColor = "#ff1744";
      ctx.shadowBlur = 18;
    }

    ctx.fillText("👹", cx, cy);
    ctx.restore();
  });

  const playerX = player.x * TILE + TILE / 2;
  const playerY = player.y * TILE + TILE / 2;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "27px serif";

  if (!reducedEffects.checked) {
    ctx.shadowColor = "#b9e7ff";
    ctx.shadowBlur = 12;
  }

  ctx.fillText("👼", playerX, playerY);
  ctx.restore();

  if (paused) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", canvas.width / 2, canvas.height / 2);
  }
}

function rotateSelectedMirror(amount) {
  if (!running || paused || gameOver || selectedMirror === null) return;

  const mirror = mirrors[selectedMirror];
  mirror.direction = (mirror.direction + amount + 4) % 4;
  score += 5;
  message.textContent = "Mirror rotated. Watch where the beam points!";
  updateHud();
  draw();
}

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  const controls = [
    "arrowup", "arrowdown", "arrowleft", "arrowright",
    "w", "a", "s", "d", "q", "e"
  ];

  if (controls.includes(key)) event.preventDefault();

  if (key === "arrowup" || key === "w") movePlayer(0, -1);
  if (key === "arrowdown" || key === "s") movePlayer(0, 1);
  if (key === "arrowleft" || key === "a") movePlayer(-1, 0);
  if (key === "arrowright" || key === "d") movePlayer(1, 0);
  if (key === "q") rotateSelectedMirror(-1);
  if (key === "e") rotateSelectedMirror(1);
});

function movePlayerToward(tileX, tileY) {
  if (!running || paused || gameOver || isWall(tileX, tileY)) return;

  const queue = [{ x: player.x, y: player.y, firstStep: null }];
  const visited = new Set([`${player.x},${player.y}`]);
  const directions = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 }
  ];

  while (queue.length) {
    const current = queue.shift();

    if (current.x === tileX && current.y === tileY) {
      if (current.firstStep) {
        movePlayer(
          current.firstStep.x - player.x,
          current.firstStep.y - player.y
        );
      }
      return;
    }

    for (const direction of directions) {
      const x = current.x + direction.x;
      const y = current.y + direction.y;
      const key = `${x},${y}`;

      if (!isWall(x, y) && !visited.has(key)) {
        visited.add(key);
        queue.push({
          x,
          y,
          firstStep: current.firstStep || { x, y }
        });
      }
    }
  }
}

canvas.addEventListener("click", event => {
  if (!running || paused || gameOver) return;

  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  const clickX = (event.clientX - rect.left) * scaleX;
  const clickY = (event.clientY - rect.top) * scaleY;

  const tileX = Math.floor(clickX / TILE);
  const tileY = Math.floor(clickY / TILE);

  const mirrorIndex = mirrors.findIndex(
    mirror => mirror.x === tileX && mirror.y === tileY
  );

  if (mirrorIndex !== -1) {
    selectedMirror = mirrorIndex;
    message.textContent = "Mirror selected. Press Q or E to rotate.";
    draw();
    return;
  }

  selectedMirror = null;
  movePlayerToward(tileX, tileY);
  draw();
});

playMenuButton.addEventListener("click", showLevelMenu);
howToButton.addEventListener("click", () => showOnly(howToPanel));
settingsButton.addEventListener("click", () => showOnly(settingsPanel));

levelBackButton.addEventListener("click", showMainMenu);
howBackButton.addEventListener("click", showMainMenu);
settingsBackButton.addEventListener("click", showMainMenu);

pauseButton.addEventListener("click", togglePause);
restartButton.addEventListener("click", restartLevel);
menuButton.addEventListener("click", showMainMenu);

retryButton.addEventListener("click", () => startLevel(level, false));
nextLevelButton.addEventListener("click", () => {
  if (level < levels.length - 1 && levelWon) {
    startLevel(level + 1, false);
  }
});
endMenuButton.addEventListener("click", showMainMenu);

loadLevel(0);
updateHud();
showMainMenu();