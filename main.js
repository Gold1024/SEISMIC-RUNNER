import { audioManager } from './audio.js';

// --- CONFIG ---
const CONFIG = {
    gravity: 0.9,
    jumpVelocity: -18,
    baseSpeed: 8,
    maxSpeed: 16,
    spawnIntervalStart: 1500, // ms
    spawnIntervalMin: 650,    // ms
    speedIncreaseEvery: 5000, // ms
    scorePerFrame: 0.5,
    groundHeight: 90, // px from bottom
    playerScale: 0.9, // scale for sprite drawing
    hitboxShrink: 0.7,
    runFrameMs: 120 // time between mascot frames
};

// --- STATE ---
let canvas, ctx;
let running = false;
let lastTime = 0;
let elapsedSinceSpawn = 0;
let elapsedForSpeed = 0;
let speed = CONFIG.baseSpeed;
let score = 0;
let difficulty = 'easy';
let bgOffset = 0;
let time = 0;
// Add sky birds (eagles)
const skyBirds = [];
let maxSpeedCurrent = CONFIG.maxSpeed;
// Add collectibles (desert scarabs)
const collectibles = [];
let collectSpawnInterval = 2600;
let elapsedSinceCollectSpawn = 0;

const player = {
    x: 90,
    y: 0, // set after resize
    w: 60,
    h: 90,
    vy: 0,
    onGround: true,
    frameIndex: 0,
    frameTimer: 0
};

const obstacles = [];
let spawnInterval = CONFIG.spawnIntervalStart;

// Particles (dust)
const particles = [];

// Assets
const images = {
    runner: null,
    mountain: null
};
let assetsLoaded = false;
let textures = {};

// --- INIT ---
function init() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');

    onResize();
    window.addEventListener('resize', onResize);

    // create procedural textures
    createTextures();

    // Load images
    const runnerImg = new Image();
    const mountainImg = new Image();

    runnerImg.onload = checkAssetsLoaded;
    mountainImg.onload = checkAssetsLoaded;

    runnerImg.src = '/1.png'; // runner sprite (use sprite strip with 3 frames)
    mountainImg.src = './mountain_obstacle.png';

    images.runner = runnerImg;
    images.mountain = mountainImg;

    // Controls
    document.getElementById('start-button').addEventListener('click', startGame);
    document.getElementById('restart-button').addEventListener('click', startGame);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);

    // Difficulty buttons (start + restart)
    const easyBtn = document.getElementById('easy-button');
    const hardBtn = document.getElementById('hard-button');
    const easyBtnRestart = document.getElementById('easy-button-restart');
    const hardBtnRestart = document.getElementById('hard-button-restart');

    const applyDifficulty = (mode) => {
        difficulty = mode;
        // Update classes
        [easyBtn, easyBtnRestart].forEach(b => b && b.classList.toggle('active', mode === 'easy'));
        [hardBtn, hardBtnRestart].forEach(b => b && b.classList.toggle('active', mode === 'hard'));
    };

    if (easyBtn && hardBtn) {
        easyBtn.addEventListener('click', () => applyDifficulty('easy'));
        hardBtn.addEventListener('click', () => applyDifficulty('hard'));
        // default
        applyDifficulty('easy');
    }
    if (easyBtnRestart && hardBtnRestart) {
        easyBtnRestart.addEventListener('click', () => applyDifficulty('easy'));
        hardBtnRestart.addEventListener('click', () => applyDifficulty('hard'));
    }

    // Initialize sky birds
    initBirds();

    // First draw
    draw(0);
}

function createTextures() {
    // sand texture - improved with layered details
    const sand = document.createElement('canvas');
    sand.width = 512; sand.height = 256;
    const sctx = sand.getContext('2d');
    // base gradient with more complexity
    const g = sctx.createLinearGradient(0,0,0,sand.height);
    g.addColorStop(0,'#f5e6c8'); g.addColorStop(0.4,'#f0dcb0'); g.addColorStop(1,'#d4c4a0');
    sctx.fillStyle = g; sctx.fillRect(0,0,sand.width,sand.height);
    // large grains
    for (let i=0;i<1200;i++){
        sctx.fillStyle = `rgba(180,150,100,${0.04+Math.random()*0.12})`;
        sctx.fillRect(Math.random()*sand.width, Math.random()*sand.height, 1+Math.random()*3, 1+Math.random()*2.5);
    }
    // medium details
    for (let i=0;i<800;i++){
        sctx.fillStyle = `rgba(120,90,60,${Math.random()*0.08})`;
        sctx.fillRect(Math.random()*sand.width, Math.random()*sand.height, 0.5+Math.random()*1.5, 0.5+Math.random()*1.2);
    }
    // fine dust
    for (let i=0;i<1500;i++){
        sctx.fillStyle = `rgba(220,200,170,${Math.random()*0.06})`;
        sctx.fillRect(Math.random()*sand.width, Math.random()*sand.height, 0.3+Math.random()*0.8, 0.3+Math.random()*0.6);
    }
    textures.sand = ctx.createPattern(sand,'repeat');

    // rock texture - more complex with cracks and shadows
    const rock = document.createElement('canvas');
    rock.width = 256; rock.height = 256;
    const rctx = rock.getContext('2d');
    const rg = rctx.createLinearGradient(0,0,rock.width,rock.height);
    rg.addColorStop(0,'#b89968'); rg.addColorStop(0.5,'#a88b62'); rg.addColorStop(1,'#8f7550');
    rctx.fillStyle = rg; rctx.fillRect(0,0,rock.width,rock.height);
    // base texture variation
    for (let i=0;i<400;i++){
        rctx.fillStyle = `rgba(0,0,0,${Math.random()*0.1})`;
        rctx.fillRect(Math.random()*rock.width, Math.random()*rock.height, 2+Math.random()*5, 2+Math.random()*4);
    }
    // cracks and ridges
    rctx.strokeStyle = 'rgba(0,0,0,0.12)'; rctx.lineWidth = 1.5;
    for (let i=0;i<80;i++){
        const x1 = Math.random()*rock.width, y1 = Math.random()*rock.height;
        const x2 = x1 + (Math.random()-0.5)*60, y2 = y1 + (Math.random()-0.5)*60;
        rctx.beginPath(); rctx.moveTo(x1, y1); rctx.lineTo(x2, y2); rctx.stroke();
    }
    // fine details
    for (let i=0;i<600;i++){
        rctx.fillStyle = `rgba(100,80,60,${Math.random()*0.08})`;
        rctx.fillRect(Math.random()*rock.width, Math.random()*rock.height, 0.5+Math.random()*2, 0.5+Math.random()*2);
    }
    // highlights
    rctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i=0;i<300;i++){
        rctx.fillRect(Math.random()*rock.width, Math.random()*rock.height, 1+Math.random()*2.5, 1+Math.random()*1.5);
    }
    textures.rock = ctx.createPattern(rock,'repeat');

    // cactus texture - more detailed with ridges and color variation
    const cactus = document.createElement('canvas');
    cactus.width = 128; cactus.height = 256;
    const cctx = cactus.getContext('2d');
    const cg = cctx.createLinearGradient(0,0,cactus.width,cactus.height);
    cg.addColorStop(0,'#6b8f3f'); cg.addColorStop(1,'#4f6a28');
    cctx.fillStyle = cg; cctx.fillRect(0,0,cactus.width,cactus.height);
    // horizontal ridges and shading
    for (let y=0;y<cactus.height;y+=5){
        cctx.fillStyle = `rgba(0,0,0,${Math.random()*0.04})`;
        cctx.fillRect(0,y,cactus.width,1);
    }
    // vertical ridges (main definition)
    cctx.strokeStyle = 'rgba(0,0,0,0.1)'; cctx.lineWidth = 2;
    for (let x=8;x<cactus.width;x+=12){
        cctx.beginPath(); cctx.moveTo(x,2); cctx.lineTo(x+Math.sin(x)*1.5,cactus.height-2); cctx.stroke();
    }
    // highlight ridges
    cctx.strokeStyle = 'rgba(255,255,255,0.06)'; cctx.lineWidth = 1;
    for (let x=12;x<cactus.width;x+=16){
        cctx.beginPath(); cctx.moveTo(x,4); cctx.lineTo(x+Math.sin(x)*0.8,cactus.height-4); cctx.stroke();
    }
    // spots and detail
    for (let i=0;i<250;i++){
        cctx.fillStyle = `rgba(0,0,0,${0.03+Math.random()*0.06})`;
        cctx.fillRect(Math.random()*cactus.width, Math.random()*cactus.height, 0.5+Math.random()*2, 0.5+Math.random()*1.5);
    }
    textures.cactus = ctx.createPattern(cactus,'repeat');

    // orb/collectible texture - richer glow and shine
    const orb = document.createElement('canvas');
    orb.width = 128; orb.height = 128;
    const octx = orb.getContext('2d');
    // outer glow
    const og = octx.createRadialGradient(64,64,8,64,64,68);
    og.addColorStop(0,'rgba(255,240,160,0.8)'); og.addColorStop(0.5,'rgba(255,200,80,0.4)'); og.addColorStop(1,'rgba(255,160,40,0)');
    octx.fillStyle = og; octx.fillRect(0,0,orb.width,orb.height);
    // mid glow
    const mg = octx.createRadialGradient(64,64,12,64,64,50);
    mg.addColorStop(0,'rgba(255,230,120,0.6)'); mg.addColorStop(1,'rgba(255,200,80,0)');
    octx.fillStyle = mg; octx.fillRect(0,0,orb.width,orb.height);
    // inner core
    octx.fillStyle = 'rgba(255,245,180,0.9)';
    octx.beginPath(); octx.arc(64,64,24,0,Math.PI*2); octx.fill();
    // highlight streaks
    octx.fillStyle = 'rgba(255,255,200,0.4)';
    octx.beginPath(); octx.ellipse(50,45,18,12,Math.PI*0.25,0,Math.PI*2); octx.fill();
    textures.orb = ctx.createPattern(orb,'repeat');
}

function initBirds() {
    skyBirds.length = 0;
    const count = Math.max(4, Math.floor(window.innerWidth / 400));
    for (let i = 0; i < count; i++) {
        skyBirds.push({
            x: Math.random() * window.innerWidth,
            y: 40 + Math.random() * 140,
            speed: 0.6 + Math.random() * 0.8,
            flapPhase: Math.random() * Math.PI * 2,
            scale: 0.8 + Math.random() * 0.6
        });
    }
}

function checkAssetsLoaded() {
    if (images.runner.complete && images.mountain.complete) {
        assetsLoaded = true;
    }
}

function onResize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Ground line position
    const groundY = canvas.height - CONFIG.groundHeight;

    // Player baseline
    player.h = Math.floor(0.18 * canvas.height);
    player.w = Math.floor(player.h * 0.66);
    player.y = groundY - player.h;
}

// --- GAME CONTROL ---
function startGame() {
    if (!assetsLoaded) return; // wait for assets

    // Reset
    running = true;
    speed = (difficulty === 'easy') ? 7 : 12;
    maxSpeedCurrent = (difficulty === 'easy') ? CONFIG.maxSpeed : CONFIG.maxSpeed + 2;
    score = 0;
    obstacles.length = 0;
    spawnInterval = (difficulty === 'easy') ? 1600 : 950;
    elapsedSinceSpawn = 0;
    elapsedForSpeed = 0;
    lastTime = performance.now();
    player.vy = 0;
    player.onGround = true;
    player.frameIndex = 0;
    player.frameTimer = 0;

    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('game-over-screen').classList.add('hidden');
    updateScore();

    requestAnimationFrame(loop);
}

function gameOver() {
    running = false;
    audioManager.playSound('game_over', 0.7);
    document.getElementById('final-score').textContent = `Mode: ${difficulty.toUpperCase()} | Score: ${Math.floor(score)}`;
    document.getElementById('game-over-screen').classList.remove('hidden');
}

// --- INPUT ---
function onKey(e) {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        jump();
    }
}

function onPointer(e) {
    if (running && e.target.tagName !== 'BUTTON') {
        jump();
    }
}

function jump() {
    if (!running) return;
    if (player.onGround) {
        player.vy = CONFIG.jumpVelocity;
        player.onGround = false;
        audioManager.playSound('jump', 0.5);
    }
}

// --- SPAWN ---
function spawnObstacle() {
    const groundY = canvas.height - CONFIG.groundHeight;

    // Weighted random types
    const types = (difficulty === 'easy')
        ? ['mountain', 'cactus', 'rock', 'tumbleweed', 'rock']
        : ['mountain', 'cactus', 'rock', 'tumbleweed', 'mountain', 'cactus'];
    const type = types[Math.floor(Math.random() * types.length)];

    if (type === 'mountain') {
        const base = (difficulty === 'easy') ? 0.32 : 0.46;
        const h = Math.max(26, Math.floor(player.h * (base + Math.random() * 0.08)));
        const ratio = (images.mountain.naturalWidth / images.mountain.naturalHeight) || 1;
        const w = Math.floor(h * ratio);
        obstacles.push({ type, x: canvas.width + 40, y: groundY - h, w, h });
        return;
    }

    if (type === 'cactus') {
        const h = Math.floor(player.h * (0.35 + Math.random() * 0.1));
        const w = Math.floor(h * 0.5);
        obstacles.push({ type, x: canvas.width + 40, y: groundY - h, w, h });
        return;
    }

    if (type === 'rock') {
        const h = Math.floor(player.h * (0.22 + Math.random() * 0.05));
        const w = Math.floor(h * 1.2);
        obstacles.push({ type, x: canvas.width + 40, y: groundY - h, w, h });
        return;
    }

    if (type === 'tumbleweed') {
        const r = Math.floor(player.h * (0.18 + Math.random() * 0.05));
        obstacles.push({ type, x: canvas.width + 40, y: groundY - r * 2, w: r * 2, h: r * 2, r, phase: Math.random() * Math.PI * 2 });
        return;
    }
}
// Add collectible spawn
function spawnCollectible() {
    const groundY = canvas.height - CONFIG.groundHeight;
    const size = Math.floor(player.h * (0.18 + Math.random() * 0.04));
    const y = groundY - size - (8 + Math.random() * 18);
    collectibles.push({
        x: canvas.width + 40,
        y,
        w: size,
        h: size,
        bobPhase: Math.random() * Math.PI * 2,
    });
}

// --- LOOP ---
function loop(now) {
    if (!running) return;

    const dt = Math.min(32, now - lastTime); // clamp for stability
    lastTime = now;

    update(dt);
    draw(dt);

    requestAnimationFrame(loop);
}

function update(dt) {
    time += dt;
    // smooth background offset for parallax
    bgOffset += (speed * dt) / 16;

    // Player physics
    const wasOnGround = player.onGround;
    player.vy += CONFIG.gravity;
    player.y += player.vy;

    const groundY = canvas.height - CONFIG.groundHeight;
    if (player.y >= groundY - player.h) {
        player.y = groundY - player.h;
        if (!wasOnGround) spawnDust(); // landing burst
        player.vy = 0;
        player.onGround = true;
    } else {
        player.onGround = false;
    }

    // Run animation (cycle frames)
    player.frameTimer += dt;
    if (player.frameTimer >= CONFIG.runFrameMs) {
        player.frameTimer = 0;
        player.frameIndex = (player.frameIndex + 1) % 3;
    }

    // Obstacles movement
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];
        o.x -= speed;

        // Special motion for tumbleweed
        if (o.type === 'tumbleweed') {
            o.phase += dt * 0.005;
            o.y += Math.sin(o.phase) * 0.8;
        }

        // remove offscreen
        if (o.x + o.w < -50) {
            obstacles.splice(i, 1);
        }
    }

    // Update collectibles
    for (let i = collectibles.length - 1; i >= 0; i--) {
        const c = collectibles[i];
        c.x -= speed * 0.95;
        c.bobPhase += dt * 0.006;
        c.y += Math.sin(c.bobPhase) * 0.4;

        if (c.x + c.w < -50) {
            collectibles.splice(i, 1);
        }
    }

    // Update sky birds
    for (const b of skyBirds) {
        b.x -= b.speed * (1 + speed * 0.05);
        b.flapPhase += dt * 0.008;
        if (b.x < -60) {
            b.x = canvas.width + Math.random() * 120;
            b.y = 40 + Math.random() * 140;
            b.speed = 0.6 + Math.random() * 0.8;
            b.scale = 0.8 + Math.random() * 0.6;
        }
    }

    // Particles update
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        p.x += p.vx * (dt / 16);
        p.y += p.vy * (dt / 16);
        p.vy += 0.2; // slight gravity
        p.vx *= 0.98;
        if (p.life <= 0) particles.splice(i, 1);
    }

    // Collisions
    for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        const shrink = CONFIG.hitboxShrink;
        const pw = player.w * shrink, ph = player.h * shrink;
        const px = player.x + (player.w - pw) / 2, py = player.y + (player.h - ph) / 2;
        if (aabb(px, py, pw, ph, o.x, o.y, o.w, o.h)) {
            gameOver();
            return;
        }
    }

    // Collectible pickup
    for (let i = collectibles.length - 1; i >= 0; i--) {
        const c = collectibles[i];
        const shrink = CONFIG.hitboxShrink;
        const pw = player.w * shrink, ph = player.h * shrink;
        const px = player.x + (player.w - pw) / 2, py = player.y + (player.h - ph) / 2;
        if (aabb(px, py, pw, ph, c.x, c.y, c.w, c.h)) {
            score += 35; // desert bonus
            audioManager.playSound('collect_token', 0.6);
            collectibles.splice(i, 1);
        }
    }

    // Score
    score += CONFIG.scorePerFrame * (speed / CONFIG.baseSpeed);
    updateScore();

    // Spawning
    elapsedSinceSpawn += dt;
    if (elapsedSinceSpawn >= spawnInterval) {
        spawnObstacle();
        // In hard mode, sometimes spawn a second obstacle shortly after
        if (difficulty === 'hard' && Math.random() < 0.35) {
            setTimeout(() => spawnObstacle(), 150 + Math.random() * 150);
        }
        elapsedSinceSpawn = 0;
        spawnInterval = Math.max(
            (difficulty === 'easy') ? 1150 : 750,
            ((difficulty === 'easy') ? 1600 : 950) - (speed - CONFIG.baseSpeed) * 55
        );
    }

    // Collectible spawning (less frequent in hard mode)
    elapsedSinceCollectSpawn += dt;
    const targetInterval = (difficulty === 'easy') ? collectSpawnInterval : collectSpawnInterval + 800;
    if (elapsedSinceCollectSpawn >= targetInterval) {
        if (Math.random() < (difficulty === 'easy' ? 0.65 : 0.5)) {
            spawnCollectible();
        }
        elapsedSinceCollectSpawn = 0;
        collectSpawnInterval = Math.max(1600, collectSpawnInterval - 40); // slightly more frequent over time
    }

    // Speed ramp
    elapsedForSpeed += dt;
    if (elapsedForSpeed >= CONFIG.speedIncreaseEvery) {
        speed = Math.min(maxSpeedCurrent, speed + (difficulty === 'easy' ? 0.8 : 1.1));
        elapsedForSpeed = 0;
    }
}

function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw &&
           ax + aw > bx &&
           ay < by + bh &&
           ay + ah > by;
}

// --- RENDER ---
function draw() {
    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Desert sky
    ctx.fillStyle = '#f2e9d0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Bigger, glowier sun near top
    drawSun(120, 100, 80);

    // Far clouds (parallax)
    drawClouds(0.15, 0.35);

    // Draw eagles (silhouette)
    drawBirds();

    // Ground sand - use sand texture pattern
    const groundY = canvas.height - CONFIG.groundHeight;
    if (textures.sand) {
        ctx.fillStyle = textures.sand;
    } else {
        ctx.fillStyle = '#e6d5a6';
    }
    ctx.fillRect(0, groundY, canvas.width, CONFIG.groundHeight);

    // Heat shimmer near horizon
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) {
        const y = groundY - 70 - i * 18;
        ctx.beginPath();
        for (let x = 0; x <= canvas.width; x += 8) {
            const yy = y + Math.sin((x + bgOffset * 0.4 + i * 100) * 0.02) * 2;
            ctx.lineTo(x, yy);
        }
        ctx.lineTo(canvas.width, y + 10);
        ctx.lineTo(0, y + 10);
        ctx.closePath();
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Subtle dune lines
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = '#d8c38d';
    for (let i = 0; i < 5; i++) {
        const y = groundY + 10 + i * 12;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= canvas.width; x += 24) {
            ctx.lineTo(x, y + Math.sin((x + i * 40 + bgOffset * 0.6) * 0.02) * 2);
        }
        ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Mid-ground dunes (parallax) use sand with darker overlay
    ctx.fillStyle = textures.sand || '#e0cfa0';
    ctx.beginPath();
    ctx.moveTo(0, groundY - 40);
    for (let x = 0; x <= canvas.width; x += 24) {
        ctx.lineTo(x, groundY - 40 + Math.sin((x + bgOffset * 0.5) * 0.02) * 6);
    }
    ctx.lineTo(canvas.width, groundY);
    ctx.lineTo(0, groundY);
    ctx.closePath();
    ctx.globalAlpha = 0.95;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Cacti silhouettes improved with gentle sway
    drawCacti(groundY);

    // Runner: use a front-facing frame, animate bob/lean (no spinning)
    if (images.runner && images.runner.complete) {
        const frameCount = 3;
        const sw = Math.floor(images.runner.naturalWidth / frameCount);
        const sh = images.runner.naturalHeight;
        const sx = sw * 0; // front-facing frame assumed at index 0
        const sy = 0;

        const pw = Math.floor(player.w * CONFIG.playerScale);
        const ph = Math.floor(player.h * CONFIG.playerScale);

        // Run cycle for bobbing and subtle lean/squash
        const cycle = (time * 0.012) % (Math.PI * 2);
        const bob = player.onGround ? Math.sin(cycle) * 4 : -3;
        const lean = player.onGround ? Math.sin(cycle) * 0.03 : 0; // slight
        const squash = player.onGround ? (1 + Math.sin(cycle) * 0.03) : 1;

        const px = player.x;
        const py = player.y + (player.h - ph) + bob;

        // Ground shadow for motion feel
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(px + pw * 0.5, groundY - 6, pw * 0.35, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Draw with stronger glow
        const pulse = 8 + Math.sin(time * 0.006) * 4;
        ctx.save();
        ctx.translate(px + pw / 2, py + ph / 2);
        ctx.rotate(lean);
        ctx.scale(1, squash);
        ctx.shadowColor = 'rgba(255,255,255,0.6)';
        ctx.shadowBlur = pulse;
        ctx.drawImage(images.runner, sx, sy, sw, sh, -pw / 2, -ph / 2, pw, ph);
        ctx.restore();
    } else {
        // Fallback rectangle
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(player.x, player.y, player.w, player.h);
    }

    // Draw obstacles
    for (const o of obstacles) {
        if (o.type === 'mountain') {
            if (images.mountain && images.mountain.complete) {
                ctx.drawImage(images.mountain, o.x, o.y, o.w, o.h);
            } else {
                ctx.fillStyle = '#8b6f4a';
                ctx.fillRect(o.x, o.y, o.w, o.h);
            }
        } else if (o.type === 'cactus') {
            ctx.save();
            ctx.translate(o.x, o.y);
            // use cactus texture if available
            if (textures.cactus) ctx.fillStyle = textures.cactus;
            else ctx.fillStyle = '#5c7f34';
            roundedRect(0, 0, o.w, o.h, Math.min(8, o.w * 0.2));
            // arms
            if (textures.cactus) ctx.fillStyle = textures.cactus;
            else ctx.fillStyle = '#5c7f34';
            roundedRect(-Math.floor(o.w * 0.35), Math.floor(o.h * 0.4), Math.floor(o.w * 0.35), Math.floor(o.w * 0.25), Math.floor(o.w * 0.15));
            roundedRect(o.w, Math.floor(o.h * 0.55), Math.floor(o.w * 0.35), Math.floor(o.w * 0.2), Math.floor(o.w * 0.15));
            ctx.restore();
        } else if (o.type === 'rock') {
            ctx.save();
            ctx.translate(o.x, o.y);
            // use rock texture
            ctx.fillStyle = textures.rock || '#c2aa78';
            roundedRect(0, Math.floor(o.h * 0.35), o.w, Math.floor(o.h * 0.65), Math.floor(o.h * 0.2));
            ctx.fillStyle = textures.rock || '#b69b68';
            roundedRect(Math.floor(o.w * 0.2), Math.floor(o.h * 0.15), Math.floor(o.w * 0.6), Math.floor(o.h * 0.5), Math.floor(o.h * 0.2));
            ctx.restore();
        } else if (o.type === 'tumbleweed') {
            const r = o.r || Math.floor(o.w / 2);
            ctx.save();
            ctx.translate(o.x + r, o.y + r);
            ctx.strokeStyle = '#a88752';
            ctx.lineWidth = 2;
            // circular intertwined lines
            for (let i = 0; i < 5; i++) {
                ctx.beginPath();
                for (let a = 0; a <= Math.PI * 2; a += 0.2) {
                    const rr = r - 2 + Math.sin(a * 3 + i) * 2;
                    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
                }
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    // Draw collectibles (golden scarabs)
    for (const c of collectibles) {
        ctx.save();
        ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
        const pulse = 0.8 + Math.sin(time * 0.006) * 0.2;
        // glow - use orb texture for richer look
        if (textures.orb) {
            ctx.globalAlpha = 0.45;
            ctx.fillStyle = textures.orb;
            ctx.beginPath();
            ctx.ellipse(0, 0, (c.w * 0.85) * pulse, (c.h * 0.85) * pulse, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        } else {
            ctx.globalAlpha = 0.35;
            ctx.fillStyle = 'rgba(255, 210, 80, 0.9)';
            ctx.beginPath();
            ctx.ellipse(0, 0, (c.w * 0.7) * pulse, (c.h * 0.7) * pulse, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        }

        // body
        ctx.fillStyle = '#f1c453';
        ctx.beginPath();
        ctx.ellipse(0, 0, c.w * 0.45, c.h * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();

        // head
        ctx.beginPath();
        ctx.ellipse(0, -c.h * 0.42, c.w * 0.28, c.h * 0.25, 0, 0, Math.PI * 2);
        ctx.fill();

        // wings (simple arcs)
        ctx.strokeStyle = '#d9a84a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-c.w * 0.3, -c.h * 0.05, c.w * 0.35, Math.PI * 0.2, Math.PI * 1.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(c.w * 0.3, -c.h * 0.05, c.w * 0.35, -Math.PI * 0.2, -Math.PI * 1.2);
        ctx.stroke();

        // legs
        ctx.strokeStyle = '#b88f3f';
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
            ctx.beginPath();
            ctx.moveTo(i * c.w * 0.18, c.h * 0.25);
            ctx.lineTo(i * c.w * 0.28, c.h * 0.4);
            ctx.stroke();
        }

        // highlight
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.ellipse(-c.w * 0.12, -c.h * 0.12, c.w * 0.12, c.h * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.restore();
    }

    // Dust particles
    for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.7;
        ctx.fillStyle = '#d6bf8a';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
}

// Add a sun with stronger glow and subtle rays
function drawSun(x, y, r) {
    const haloRot = (time * 0.001) % (Math.PI * 2);
    const g1 = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.9);
    g1.addColorStop(0, 'rgba(255,220,140,1)'); g1.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = g1; ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 210, 110, 0.35)'; ctx.lineWidth = 3; ctx.save(); ctx.translate(x, y); ctx.rotate(haloRot);
    for (let i = 0; i < 24; i++) { const a = (Math.PI * 2 * i) / 24; const r1 = r * 0.95, r2 = r * 1.5 + Math.sin(time*0.002+i)*2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a)*r1, Math.sin(a)*r1); ctx.lineTo(Math.cos(a)*r2, Math.sin(a)*r2); ctx.stroke();
    } ctx.restore();
}

function drawBirds() {
    ctx.save(); ctx.fillStyle = '#6b4f28'; ctx.strokeStyle = '#6b4f28'; ctx.lineWidth = 2;
    for (const b of skyBirds) {
        const flap = Math.sin(b.flapPhase) * 5; const bob = Math.sin(b.flapPhase * 0.6) * 2;
        ctx.save(); ctx.translate(b.x, b.y + bob); ctx.scale(b.scale, b.scale);
        ctx.beginPath(); ctx.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2); ctx.fill(); // body
        ctx.beginPath(); // wings (curvier)
        ctx.moveTo(-3, -1); ctx.quadraticCurveTo(-16, -8 + flap, -30, -3 + flap); 
        ctx.moveTo(3, -1);  ctx.quadraticCurveTo(16, -8 - flap, 30, -3 - flap); ctx.stroke();
        ctx.beginPath(); // tail
        ctx.moveTo(-2, 3); ctx.lineTo(0, 8); ctx.lineTo(2, 3); ctx.fill();
        ctx.restore();
    } ctx.restore();
}

// Helpers
function drawClouds(layerSpeed = 0.2, scale = 0.3) {
    const w = canvas.width, h = canvas.height;
    const spacing = 240;
    const offs = (bgOffset * layerSpeed) % spacing;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = -1; i < Math.ceil(w / spacing) + 1; i++) {
        const x = i * spacing - offs + 50;
        const y = 60 + (Math.sin((i + 10) * 1.7) + 1) * 20;
        drawCloud(x, y, scale);
    }
}

function drawCloud(x, y, s) {
    ctx.beginPath();
    ctx.arc(x, y, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 24 * s, y + 4 * s, 16 * s, 0, Math.PI * 2);
    ctx.arc(x - 18 * s, y + 6 * s, 14 * s, 0, Math.PI * 2);
    ctx.arc(x + 6 * s, y - 8 * s, 18 * s, 0, Math.PI * 2);
    ctx.fill();
}

function drawCacti(groundY) {
    const spacing = 220;
    const offset = bgOffset % spacing;
    for (let i = -1; i < Math.ceil(canvas.width / spacing) + 1; i++) {
        const cx = i * spacing - offset + 80;
        const seed = i * 123.45;
        const ch = 60 + Math.floor((Math.sin(seed) + 1) * 30);
        const cy = groundY - ch;
        const sway = Math.sin((time * 0.002) + i) * 2; // gentle sway
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = '#5c7f34';
        // trunk
        roundedRect(-5 + sway * 0.2, 0, 10, ch, 4);

        // left arm
        drawArm(-18 + sway * 0.4, ch * 0.45, -1, ch * 0.35);

        // right arm
        drawArm(18 + sway * 0.4, ch * 0.55, 1, ch * 0.3);

        // spines (subtle)
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#ffffff';
        for (let y = 6; y < ch; y += 10) {
            ctx.fillRect(6, y, 2, 2);
            ctx.fillRect(-8, y + 5, 2, 2);
        }
        ctx.globalAlpha = 1;

        // small rock
        ctx.fillStyle = '#c9b07b';
        roundedRect(-35, ch - 6, 22, 6, 3);
        ctx.restore();
    }
}

function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
}

function drawArm(x, y, dir, len) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#5c7f34';
    const w = 8;
    // vertical
    roundedRect(-w / 2, -len, w, len, 3);
    // horizontal
    roundedRect(dir > 0 ? 0 : -18, -len * 0.6, 18, w, 3);
    ctx.restore();
}

function spawnDust() {
    const count = 10;
    const groundY = canvas.height - CONFIG.groundHeight;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI - Math.PI / 2;
        const speed = 1 + Math.random() * 2;
        particles.push({
            x: player.x + player.w * 0.4,
            y: groundY - 4,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed * 0.5 - 1,
            r: 2 + Math.random() * 2,
            life: 400 + Math.random() * 300,
            maxLife: 700
        });
    }
}

// --- UI ---
function updateScore() {
    document.getElementById('score').textContent = `SCORE: ${Math.floor(score)}`;
}

// Start
init();