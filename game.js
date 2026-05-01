const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const TILE_SIZE = 26;
const COLS = 30;
const ROWS = 22;

let gameRunning = false;
let lives = 3;
let score = 0;
let level = 1;

const TILE_EMPTY = 0;
const TILE_BRICK = 1;
const TILE_STEEL = 2;
const TILE_WATER = 3;
const TILE_GRASS = 4;
const TILE_BASE = 5;

let map = [];

function initMap() {
    map = [];
    for (let r = 0; r < ROWS; r++) {
        const row = [];
        for (let c = 0; c < COLS; c++) {
            if (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) {
                row.push(TILE_STEEL);
            } else if (r === ROWS - 2 && c >= COLS / 2 - 2 && c <= COLS / 2 + 2) {
                row.push(TILE_BRICK);
            } else if (r === ROWS - 3 && (c === COLS / 2 - 2 || c === COLS / 2 + 2)) {
                row.push(TILE_BRICK);
            } else if (r === ROWS - 2 && c === Math.floor(COLS / 2)) {
                row.push(TILE_BASE);
            } else if (Math.random() < 0.15) {
                row.push(Math.random() < 0.7 ? TILE_BRICK : TILE_STEEL);
            } else if (Math.random() < 0.05) {
                row.push(TILE_WATER);
            } else if (Math.random() < 0.05) {
                row.push(TILE_GRASS);
            } else {
                row.push(TILE_EMPTY);
            }
        }
        map.push(row);
    }
    map[ROWS - 2][Math.floor(COLS / 2)] = TILE_BASE;
}

class Tank {
    constructor(x, y, color, isPlayer = false) {
        this.x = x;
        this.y = y;
        this.width = TILE_SIZE - 2;
        this.height = TILE_SIZE - 2;
        this.color = color;
        this.isPlayer = isPlayer;
        this.direction = 'up';
        this.speed = isPlayer ? 2 : 1;
        this.bullets = [];
        this.lastShot = 0;
        this.shootCooldown = isPlayer ? 300 : 1500;
        this.alive = true;
        this.moveTimer = 0;
    }

    draw() {
        if (!this.alive) return;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);

        ctx.fillStyle = '#333';
        let bx = this.x + this.width / 2 - 2;
        let by = this.y + this.height / 2 - 2;
        let bw = 4, bh = 4;

        if (this.direction === 'up') {
            bx = this.x + this.width / 2 - 2;
            by = this.y;
            bh = this.height / 2;
        } else if (this.direction === 'down') {
            bx = this.x + this.width / 2 - 2;
            by = this.y + this.height / 2;
            bh = this.height / 2;
        } else if (this.direction === 'left') {
            bx = this.x;
            by = this.y + this.height / 2 - 2;
            bw = this.width / 2;
        } else if (this.direction === 'right') {
            bx = this.x + this.width / 2;
            by = this.y + this.height / 2 - 2;
            bw = this.width / 2;
        }
        ctx.fillRect(bx, by, bw, bh);
    }

    move(dx, dy) {
        if (!this.alive) return;
        let newX = this.x + dx * this.speed;
        let newY = this.y + dy * this.speed;

        if (dx > 0) this.direction = 'right';
        if (dx < 0) this.direction = 'left';
        if (dy > 0) this.direction = 'down';
        if (dy < 0) this.direction = 'up';

        if (!this.checkCollision(newX, newY)) {
            this.x = newX;
            this.y = newY;
        }
    }

    checkCollision(x, y) {
        const points = [
            [x, y],
            [x + this.width - 1, y],
            [x, y + this.height - 1],
            [x + this.width - 1, y + this.height - 1]
        ];
        for (const [px, py] of points) {
            const c = Math.floor(px / TILE_SIZE);
            const r = Math.floor(py / TILE_SIZE);
            if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
            const tile = map[r][c];
            if (tile === TILE_BRICK || tile === TILE_STEEL || tile === TILE_WATER) return true;
        }
        return false;
    }

    shoot() {
        if (!this.alive) return;
        const now = Date.now();
        if (now - this.lastShot < this.shootCooldown) return;
        this.lastShot = now;

        let bx = this.x + this.width / 2 - 2;
        let by = this.y + this.height / 2 - 2;
        let vx = 0, vy = 0;

        if (this.direction === 'up') { vy = -4; by = this.y - 4; }
        else if (this.direction === 'down') { vy = 4; by = this.y + this.height; }
        else if (this.direction === 'left') { vx = -4; bx = this.x - 4; }
        else if (this.direction === 'right') { vx = 4; bx = this.x + this.width; }

        this.bullets.push({ x: bx, y: by, vx, vy, width: 4, height: 4, owner: this });
    }

    updateBullets() {
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const b = this.bullets[i];
            b.x += b.vx;
            b.y += b.vy;

            if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) {
                this.bullets.splice(i, 1);
                continue;
            }

            const c = Math.floor(b.x / TILE_SIZE);
            const r = Math.floor(b.y / TILE_SIZE);
            if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
                const tile = map[r][c];
                if (tile === TILE_BRICK) {
                    map[r][c] = TILE_EMPTY;
                    this.bullets.splice(i, 1);
                    continue;
                } else if (tile === TILE_STEEL) {
                    this.bullets.splice(i, 1);
                    continue;
                } else if (tile === TILE_BASE) {
                    gameOver(false);
                    return;
                }
            }

            ctx.fillStyle = '#fff';
            ctx.fillRect(b.x, b.y, b.width, b.height);
        }
    }

    aiUpdate() {
        if (!this.alive) return;
        this.moveTimer++;
        if (this.moveTimer > 60) {
            this.moveTimer = 0;
            const dirs = ['up', 'down', 'left', 'right'];
            this.direction = dirs[Math.floor(Math.random() * dirs.length)];
        }

        let dx = 0, dy = 0;
        if (this.direction === 'up') dy = -1;
        else if (this.direction === 'down') dy = 1;
        else if (this.direction === 'left') dx = -1;
        else if (this.direction === 'right') dx = 1;

        let newX = this.x + dx * this.speed;
        let newY = this.y + dy * this.speed;
        if (this.checkCollision(newX, newY)) {
            const dirs = ['up', 'down', 'left', 'right'];
            this.direction = dirs[Math.floor(Math.random() * dirs.length)];
        } else {
            this.x = newX;
            this.y = newY;
        }

        if (Math.random() < 0.02) this.shoot();
    }
}

let player;
let enemies = [];
const keys = {};

function spawnEnemies() {
    enemies = [];
    const count = 3 + level;
    for (let i = 0; i < count; i++) {
        const ex = Math.random() < 0.5 ? TILE_SIZE * 2 : canvas.width - TILE_SIZE * 4;
        const ey = TILE_SIZE * 2 + Math.floor(Math.random() * 4) * TILE_SIZE;
        enemies.push(new Tank(ex, ey, '#c0392b'));
    }
}

function drawMap() {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const x = c * TILE_SIZE;
            const y = r * TILE_SIZE;
            const tile = map[r][c];

            if (tile === TILE_BRICK) {
                ctx.fillStyle = '#d35400';
                ctx.fillRect(x, y, TILE_SIZE - 1, TILE_SIZE - 1);
            } else if (tile === TILE_STEEL) {
                ctx.fillStyle = '#7f8c8d';
                ctx.fillRect(x, y, TILE_SIZE - 1, TILE_SIZE - 1);
                ctx.strokeStyle = '#95a5a6';
                ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 5, TILE_SIZE - 5);
            } else if (tile === TILE_WATER) {
                ctx.fillStyle = '#2980b9';
                ctx.fillRect(x, y, TILE_SIZE - 1, TILE_SIZE - 1);
            } else if (tile === TILE_GRASS) {
                ctx.fillStyle = '#27ae60';
                ctx.fillRect(x, y, TILE_SIZE - 1, TILE_SIZE - 1);
            } else if (tile === TILE_BASE) {
                ctx.fillStyle = '#f39c12';
                ctx.fillRect(x, y, TILE_SIZE - 1, TILE_SIZE - 1);
                ctx.fillStyle = '#fff';
                ctx.font = '14px Arial';
                ctx.fillText('基', x + 4, y + 18);
            }
        }
    }
}

function checkBulletHits() {
    const allBullets = [];
    player.bullets.forEach(b => allBullets.push({ ...b, source: 'player' }));
    enemies.forEach(e => e.bullets.forEach(b => allBullets.push({ ...b, source: 'enemy', owner: e })));

    for (const b of allBullets) {
        if (b.source === 'player') {
            for (const enemy of enemies) {
                if (enemy.alive &&
                    b.x < enemy.x + enemy.width &&
                    b.x + b.width > enemy.x &&
                    b.y < enemy.y + enemy.height &&
                    b.y + b.height > enemy.y) {
                    enemy.alive = false;
                    score += 100;
                    document.getElementById('score').textContent = score;
                    const idx = player.bullets.findIndex(pb => pb === b);
                    if (idx !== -1) player.bullets.splice(idx, 1);
                }
            }
        } else {
            if (player.alive &&
                b.x < player.x + player.width &&
                b.x + b.width > player.x &&
                b.y < player.y + player.height &&
                b.y + b.height > player.y) {
                player.alive = false;
                lives--;
                document.getElementById('lives').textContent = lives;
                if (lives <= 0) {
                    gameOver(false);
                    return;
                } else {
                    setTimeout(() => {
                        if (gameRunning) {
                            player = new Tank(canvas.width / 2 - TILE_SIZE, canvas.height - TILE_SIZE * 3, '#3498db', true);
                        }
                    }, 1000);
                }
                const e = b.owner;
                if (e) {
                    const idx = e.bullets.findIndex(eb => eb === b);
                    if (idx !== -1) e.bullets.splice(idx, 1);
                }
            }
        }
    }
}

function gameOver(won) {
    gameRunning = false;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = won ? '#2ecc71' : '#e74c3c';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(won ? '胜利!' : '游戏结束', canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = '#fff';
    ctx.font = '24px Arial';
    ctx.fillText('最终分数: ' + score, canvas.width / 2, canvas.height / 2 + 50);
    document.getElementById('restartBtn').style.display = 'inline-block';
    document.getElementById('startBtn').style.display = 'none';
}

function nextLevel() {
    level++;
    document.getElementById('level').textContent = level;
    initMap();
    player = new Tank(canvas.width / 2 - TILE_SIZE, canvas.height - TILE_SIZE * 3, '#3498db', true);
    spawnEnemies();
}

function gameLoop() {
    if (!gameRunning) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawMap();

    if (keys['w'] || keys['arrowup']) player.move(0, -1);
    if (keys['s'] || keys['arrowdown']) player.move(0, 1);
    if (keys['a'] || keys['arrowleft']) player.move(-1, 0);
    if (keys['d'] || keys['arrowright']) player.move(1, 0);

    player.draw();
    player.updateBullets();

    let aliveEnemies = 0;
    for (const enemy of enemies) {
        if (enemy.alive) {
            enemy.aiUpdate();
            enemy.draw();
            enemy.updateBullets();
            aliveEnemies++;
        }
    }

    checkBulletHits();

    if (aliveEnemies === 0) {
        setTimeout(nextLevel, 1000);
        gameRunning = false;
        return;
    }

    requestAnimationFrame(gameLoop);
}

function startGame() {
    lives = 3;
    score = 0;
    level = 1;
    document.getElementById('lives').textContent = lives;
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = level;
    document.getElementById('startBtn').style.display = 'none';
    document.getElementById('restartBtn').style.display = 'none';

    initMap();
    player = new Tank(canvas.width / 2 - TILE_SIZE, canvas.height - TILE_SIZE * 3, '#3498db', true);
    spawnEnemies();
    gameRunning = true;
    gameLoop();
}

document.addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' || e.key.toLowerCase() === 'j') {
        if (gameRunning && player && player.alive) player.shoot();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
});

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);
