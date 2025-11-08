'use client';

import React, { useEffect, useRef, useState, MouseEvent } from 'react';
import { TonWalletConnect } from './TonWalletConnect';


type Vec2 = { x: number; y: number };

interface Player {
  pos: Vec2;
  vel: Vec2;
  w: number;
  h: number;
  dir: number; // -1 left, 1 right
  onGround: boolean;
  hp: number;
  maxHp: number;
  anim: string; // 'idle'|'run'|'attack'|'hit'
  animFrame: number;
  animTimer: number;
  combo: number;
}

interface Enemy {
  id: number;
  pos: Vec2;
  vel: Vec2;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  dir: number;
  anim: string;
  animFrame: number;
  alive: boolean;
}

interface Mission {
  id: number;
  title: string;
  goal: number;
  progress: number;
  reward: number;
  completed: boolean;
  kind: 'defeat' | 'time' | 'combo';
}

/* ---------------- Constants ---------------- */
const SAVE_KEY = 'chandehFighterSaveV2';
const world = { width: 320, height: 180 };
const PIXEL_SCALE = 3; // scale for pixel look

/* ---------------- Helper utils ---------------- */
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/* ---------------- Component ---------------- */
export default function Page(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const runningRef = useRef<boolean>(false);

  // Game state refs (mutable for loop)
  const playerRef = useRef<Player | null>(null);
  const enemiesRef = useRef<Enemy[]>([]);
  const inputsRef = useRef<Record<string, boolean>>({});
  const missionsRef = useRef<Mission[]>([]);
  const enemyIdRef = useRef<number>(1);

  // UI reactive state
  const [score, setScore] = useState<number>(0);
  const [mecoins, setMecoins] = useState<number>(0);
  const playStartRef = useRef<number | null>(null);
  const [playSecsAccum, setPlaySecsAccum] = useState<number>(0);
  const [missionsUi, setMissionsUi] = useState<Mission[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [dialog, setDialog] = useState<string>('');
  const [running, setRunning] = useState<boolean>(false);

    const [coins, setCoins] = useState(0);
const [gameTime, setGameTime] = useState(0);
const [playerHealth, setPlayerHealth] = useState(100);

  /* --------------- Init --------------- */
  useEffect(() => {
  

    // init player
    playerRef.current = {
      pos: { x: 40, y: world.height - 40 },
      vel: { x: 0, y: 0 },
      w: 14,
      h: 26,
      dir: 1,
      onGround: true,
      hp: 100,
      maxHp: 100,
      anim: 'idle',
      animFrame: 0,
      animTimer: 0,
      combo: 0,
    };

    // initial missions
    const initialMissions: Mission[] = [
      { id: 1, title: 'شکست ۵ دشمن', goal: 5, progress: 0, reward: 10, completed: false, kind: 'defeat' },
      { id: 2, title: 'بقا ۳۰ ثانیه', goal: 30, progress: 0, reward: 12, completed: false, kind: 'time' },
      { id: 3, title: 'کسب کامبو ۴', goal: 4, progress: 0, reward: 15, completed: false, kind: 'combo' },
    ];
    missionsRef.current = initialMissions;
    setMissionsUi([...initialMissions]);

    // load save
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      try {
        const data = JSON.parse(raw);
        if (typeof data.score === 'number') setScore(data.score);
        if (typeof data.mecoins === 'number') setMecoins(data.mecoins);
        if (typeof data.playSecsAccum === 'number') setPlaySecsAccum(data.playSecsAccum);
        if (Array.isArray(data.missions)) {
          missionsRef.current = data.missions;
          setMissionsUi([...missionsRef.current]);
        }
      } catch (e) {
        console.error(e);
      }
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------- Input --------------- */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      inputsRef.current[k] = true;
      if (!running) startGame();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      inputsRef.current[e.key.toLowerCase()] = false;
    };
    const onMouseDown = (e: MouseEvent) => {
      inputsRef.current['mouseclick'] = true;
      setTimeout(() => (inputsRef.current['mouseclick'] = false), 120);
      if (!running) startGame();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown as any);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown as any);
    };
  }, [running]);

  /* --------------- Game control --------------- */
  const startGame = () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    playStartRef.current = performance.now();
    lastTsRef.current = null;
    setGameTime(prev => prev + 0.016);
 
    rafRef.current = requestAnimationFrame(loop);
    addLog('بازی شروع شد ▶️');
  };
  const drawHUD = (ctx: CanvasRenderingContext2D) => {
  ctx.save();

  // پس‌زمینه نیمه‌شفاف برای گلس افکت
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(10, 10, 220, 90);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 220, 90);

  // متن‌ها
  ctx.fillStyle = '#FFD700';
  ctx.font = '16px Vazirmatn';
  ctx.fillText(`🕒 زمان بازی: ${Math.floor(gameTime)} ثانیه`, 20, 40);
  ctx.fillText(`💰 مک‌کوین: ${coins}`, 20, 65);
  ctx.fillText(`❤️ جان: ${playerHealth}`, 20, 90);

  ctx.restore();
};


  const stopGame = (reason?: string) => {
    if (!runningRef.current) return;
    runningRef.current = false;
    setRunning(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (playStartRef.current) {
      const dur = Math.floor((performance.now() - playStartRef.current) / 1000);
      setPlaySecsAccum((prev) => {
        const total = prev + dur;
        // update mecoins: 1 per 20s
        setMecoins(Math.floor(total / 20));
        return total;
      });
    }
    playStartRef.current = null;
    addLog(`بازی متوقف شد${reason ? ` — ${reason}` : ''}`);
    saveProgress();
  };

  const saveProgress = () => {
    const payload = {
      score,
      mecoins,
      playSecsAccum,
      missions: missionsRef.current,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    addLog('پیشرفت ذخیره شد ✅');
  };

  /* --------------- Game loop --------------- */
  const loop = (ts: number) => {
    if (!lastTsRef.current) lastTsRef.current = ts;
    const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
    lastTsRef.current = ts;

    // update logic
    updateGame(dt);

    // render
    render();

    if (runningRef.current) rafRef.current = requestAnimationFrame(loop);
  };

  /* --------------- Core logic --------------- */
  const updateGame = (dt: number) => {
    const player = playerRef.current!;
    // controls mapping
    const left = inputsRef.current['a'] || inputsRef.current['arrowleft'];
    const right = inputsRef.current['d'] || inputsRef.current['arrowright'];
    const jump = inputsRef.current['w'] || inputsRef.current[' '];
    const light = inputsRef.current['j'] || inputsRef.current['mouseclick'];
    const heavy = inputsRef.current['k'];

    // movement
    const speed = 70;
    if (left) {
      player.vel.x = -speed;
      player.dir = -1;
      setAnim(player, 'run');
    } else if (right) {
      player.vel.x = speed;
      player.dir = 1;
      setAnim(player, 'run');
    } else {
      player.vel.x = 0;
      if (player.anim !== 'attack' && player.anim !== 'hit') setAnim(player, 'idle');
    }

    // jump
    if (jump && player.onGround) {
      player.vel.y = -220;
      player.onGround = false;
    }

    // gravity
    player.vel.y += 600 * dt;
    // integrate
    player.pos.x += player.vel.x * dt;
    player.pos.y += player.vel.y * dt;

    // ground collision
    const groundY = world.height - 30;
    if (player.pos.y >= groundY) {
      player.pos.y = groundY;
      player.vel.y = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }

    // bounds
    player.pos.x = clamp(player.pos.x, 6, world.width - player.w - 6);

    // attacks
    if (light) {
      triggerAttack(player, 'light');
    }
    if (heavy) {
      triggerAttack(player, 'heavy');
    }

    // enemies AI
    enemiesRef.current.forEach((e) => {
      if (!e.alive) return;
      const dx = (player.pos.x + player.w / 2) - (e.pos.x + e.w / 2);
      e.dir = dx > 0 ? 1 : -1;
      const dist = Math.abs(dx);
      if (dist > 40) {
        // approach
        e.pos.x += ((dx > 0 ? 1 : -1) * (30 + Math.random() * 20)) * dt;
        setEnemyAnim(e, 'run');
      } else {
        // attack sometimes
        if (Math.random() < 0.01) {
          // light attack on player
          if (Math.abs(dx) < 22) {
            player.hp -= 6;
            setAnim(player, 'hit');
            addLog('ضربه خوردی!');
            if (player.hp <= 0) {
              player.hp = player.maxHp;
              setScore((s) => Math.max(0, s - 5));
              addLog('شکست خوردی 💀');
              stopGame('شکست');
            }
          }
        }
        setEnemyAnim(e, 'idle');
      }
      // clamp enemy
      e.pos.x = clamp(e.pos.x, 6, world.width - e.w - 6);
    });

    // remove dead
    enemiesRef.current = enemiesRef.current.filter((e) => e.alive);

    // spawn logic
    if (Math.random() < 0.015) spawnEnemy();

    // animations timers
    tickAnimations(dt);

    // missions: time
    missionsRef.current = missionsRef.current.map((m) => {
      if (m.completed) return m;
      if (m.kind === 'time') {
        const next = { ...m, progress: Math.min(m.goal, m.progress + dt) };
        if (next.progress >= next.goal) {
          next.completed = true;
          setMecoins((mc) => mc + next.reward);
          addLog(`ماموریت زمان کامل شد: ${next.title} (+${next.reward})`);
        }
        return next;
      }
      return m;
    });
    setMissionsUi([...missionsRef.current]);
  };

  /* --------------- Attacks & hits --------------- */
  const triggerAttack = (player: Player, type: 'light' | 'heavy') => {
    // set anim
    if (player.anim === 'attack' && player.animTimer > 0) return; // already attacking
    setAnim(player, 'attack');
    player.animTimer = type === 'light' ? 0.35 : 0.6;
    // damage box
    const range = type === 'light' ? 20 : 32;
    const dmg = type === 'light' ? 10 : 20;
    const hitX = player.pos.x + (player.dir === 1 ? player.w : -range);
    const hitY = player.pos.y + 8;
    const hits = hitEnemiesInBox(hitX, hitY, range, player.h - 8, dmg);
    if (hits > 0) {
      player.combo = Math.min(player.combo + hits, 10);
      incMission('defeat', hits);
      setScore((s) => s + hits * (type === 'heavy' ? 8 : 4));
      setMecoins((m) => m + hits * 1);
    } else {
      // small miss feedback
    }
  };

  const hitEnemiesInBox = (x: number, y: number, w: number, h: number, dmg: number) => {
    let defeats = 0;
    enemiesRef.current.forEach((e) => {
      if (!e.alive) return;
      const ex = e.pos.x, ey = e.pos.y;
      if (ex < x + w && ex + e.w > x && ey < y + h && ey + e.h > y) {
        e.hp -= dmg;
        setEnemyAnim(e, 'hit');
        if (e.hp <= 0) {
          e.alive = false;
          defeats++;
          addLog('دشمن نابود شد ⚔️');
        }
      }
    });
    return defeats;
  };

  /* --------------- Missions --------------- */
  const incMission = (kind: Mission['kind'], amount = 1) => {
    let changed = false;
    missionsRef.current = missionsRef.current.map((m) => {
      if (m.completed) return m;
      if (m.kind === kind) {
        const next = { ...m, progress: Math.min(m.goal, m.progress + amount) };
        if (next.progress >= next.goal) {
          next.completed = true;
          setMecoins((mc) => mc + next.reward);
          addLog(`ماموریت کامل شد: ${m.title} (+${m.reward})`);
        }
        changed = true;
        return next;
      }
      return m;
    });
    if (changed) setMissionsUi([...missionsRef.current]);
  };

  /* --------------- Spawn --------------- */
  const spawnEnemy = () => {
    const id = enemyIdRef.current++;
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side === -1 ? world.width - 30 : 10;
    const e: Enemy = {
      id,
      pos: { x, y: world.height - 36 },
      vel: { x: 0, y: 0 },
      w: 12,
      h: 22,
      hp: 20 + Math.floor(Math.random() * 20),
      maxHp: 30,
      dir: side === -1 ? -1 : 1,
      anim: 'idle',
      animFrame: 0,
      alive: true,
    };
    enemiesRef.current.push(e);
  };

  /* --------------- Anim frames tick --------------- */
  const tickAnimations = (dt: number) => {
    const p = playerRef.current!;
    if (p.animTimer > 0) {
      p.animTimer -= dt;
      if (p.animTimer <= 0 && p.anim === 'attack') {
        // return to idle
        p.anim = 'idle';
        p.animFrame = 0;
      }
    }
    // player anim frame advance
    p.animTimer = Math.max(0, p.animTimer - dt);
    p.animFrame += dt * (p.anim === 'run' ? 10 : p.anim === 'attack' ? 6 : 4);

    // clamp animFrame
    if (p.animFrame > 60) p.animFrame = 0;

    enemiesRef.current.forEach((e) => {
      e.animFrame += dt * (e.anim === 'run' ? 8 : 4);
    });
  };

  /* --------------- Set anim helpers --------------- */
  const setAnim = (p: Player, a: string) => {
    if (p.anim === 'hit' && a !== 'idle') return; // keep hit
    if (p.anim === a) return;
    p.anim = a;
    p.animFrame = 0;
    p.animTimer = a === 'attack' ? 0.4 : 0;
  };
  const setEnemyAnim = (e: Enemy, a: string) => {
    if (e.anim === a) return;
    e.anim = a;
    e.animFrame = 0;
  };

  /* --------------- Render (procedural pixel sprites) --------------- */
  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // set sizes
    canvas.width = world.width * PIXEL_SCALE;
    canvas.height = world.height * PIXEL_SCALE;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(PIXEL_SCALE, 0, 0, PIXEL_SCALE, 0, 0);

    // background northern vibes (gradient + fog)
    const g = ctx.createLinearGradient(0, 0, 0, world.height);
    g.addColorStop(0, '#083b2e');
    g.addColorStop(1, '#062f23');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, world.width, world.height);

    // layered mountains/trees
    drawParallax(ctx);

    // ground
    ctx.fillStyle = '#0b3b1f';
    ctx.fillRect(0, world.height - 30, world.width, 30);

    // draw player shadow
    const p = playerRef.current!;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(p.pos.x + 2, p.pos.y + p.h + 2, p.w - 2, 3);

    // draw player sprite
    drawPlayer(ctx, p);

    // draw enemies
    enemiesRef.current.forEach((e) => {
      if (!e.alive) return;
      drawEnemy(ctx, e);
    });

    // HUD
    drawHUD(ctx);
  };

  /* --------------- Procedural drawing helpers --------------- */
  const drawParallax = (ctx: CanvasRenderingContext2D) => {
    // far trees
    for (let i = 0; i < 6; i++) {
      const x = (i * 60 + (performance.now() / 300) % 60) % world.width;
      ctx.fillStyle = '#044d33';
      ctx.fillRect(x, world.height - 70 - ((i % 2) * 6), 10, 40);
      ctx.fillStyle = '#023b27';
      ctx.beginPath();
      ctx.moveTo(x - 8, world.height - 70);
      ctx.lineTo(x + 5, world.height - 110 - ((i % 2) * 8));
      ctx.lineTo(x + 18, world.height - 70);
      ctx.closePath();
      ctx.fill();
    }
    // fog
    ctx.fillStyle = 'rgba(6,20,10,0.12)';
    ctx.fillRect(0, world.height - 80, world.width, 28);
  };

  const drawPlayer = (ctx: CanvasRenderingContext2D, p: Player) => {
    // determine frame offset for anim
    const frame = Math.floor(p.animFrame) % 4;
    // body bob for run
    const bob = p.anim === 'run' ? Math.sin(p.animFrame * 0.9) * 2 : p.anim === 'attack' ? -2 : 0;
    const x = Math.floor(p.pos.x);
    const y = Math.floor(p.pos.y + bob);

    // torso (striped yellow)
    drawStripedRect(ctx, x, y, p.w, p.h, ['#FFD95A', '#E0A43B']);

    // head with face (eyes, mouth change with anim)
    const headX = x + 2;
    const headY = y - 10;
    const headW = 10;
    const headH = 10;
    ctx.fillStyle = '#ffd9b6';
    ctx.fillRect(headX, headY, headW, headH);
    // eyes
    const eyeOffsetY = p.anim === 'hit' ? 3 : p.anim === 'attack' ? 1 : 2;
    const eyeOpen = p.anim !== 'hit';
    ctx.fillStyle = '#000';
    if (eyeOpen) {
      ctx.fillRect(headX + 2, headY + eyeOffsetY, 2, 2);
      ctx.fillRect(headX + 6, headY + eyeOffsetY, 2, 2);
    } else {
      // squint lines
      ctx.fillRect(headX + 2, headY + eyeOffsetY + 1, 3, 1);
      ctx.fillRect(headX + 5, headY + eyeOffsetY + 1, 3, 1);
    }
    // mouth
    ctx.fillStyle = p.anim === 'idle' ? '#5b2' : p.anim === 'attack' ? '#b11' : '#333';
    if (p.anim === 'attack') {
      ctx.fillRect(headX + 4, headY + 6, 2, 2);
    } else if (p.anim === 'hit') {
      ctx.fillRect(headX + 3, headY + 6, 4, 1);
    } else {
      ctx.fillRect(headX + 3, headY + 7, 4, 1);
    }

    // arm (simple rectangle, shift when attack)
    ctx.fillStyle = '#D88C1A';
    const armOffsetX = p.anim === 'attack' ? (p.dir === 1 ? 8 : -6) : (p.dir === 1 ? 6 : -4);
    ctx.fillRect(x + armOffsetX, y + 6, 5, 3);

    // legs
    ctx.fillStyle = '#7b4f1a';
    ctx.fillRect(x + 2, y + p.h - 6, 4, 6);
    ctx.fillRect(x + p.w - 6, y + p.h - 6, 4, 6);

    // draw HP bar above head
    drawBar(ctx, x - 2, y - 14, p.w + 4, 4, p.hp / p.maxHp, '#ff7b7b', '#221111');
  };

  const drawEnemy = (ctx: CanvasRenderingContext2D, e: Enemy) => {
    const frame = Math.floor(e.animFrame) % 4;
    const bob = e.anim === 'run' ? Math.sin(e.animFrame * 0.9) * 1.2 : 0;
    const x = Math.floor(e.pos.x);
    const y = Math.floor(e.pos.y + bob);

    // body
    drawStripedRect(ctx, x, y, e.w, e.h, ['#FF6B6B', '#B23A3A']);
    // eye
    ctx.fillStyle = '#000';
    ctx.fillRect(x + (e.dir === 1 ? 6 : 2), y + 3, 2, 2);
    // hp bar
    drawBar(ctx, x - 2, y - 6, e.w + 4, 3, e.hp / e.maxHp, '#ffd1a9', '#552');
  };

  const drawStripedRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colors: string[]) => {
    for (let yy = 0; yy < h; yy++) {
      ctx.fillStyle = colors[Math.floor((yy / h) * colors.length)];
      ctx.fillRect(x, y + yy, w, 1);
    }
  };

  const drawBar = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pct: number, fg: string, bg: string) => {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fg;
    ctx.fillRect(x, y, Math.max(0, w * pct), h);
    ctx.strokeStyle = '#000';
    ctx.strokeRect(x + 0.2, y + 0.2, w - 0.4, h - 0.4);
  };

  /* --------------- UI & Dialogue --------------- */
  const addLog = (s: string) => {
    setLog((prev) => [s, ...prev].slice(0, 20));
  };

  const handleSendDialog = () => {
    if (!dialog.trim()) return;
    addLog(`تو: ${dialog}`);
    // NPC reply
    if (dialog.includes('سلام')) addLog('NPC: سلام رفیق! برو بزنشون!');
    else if (dialog.includes('راهنما')) addLog('NPC: با A/D حرکت کن، J و K حمله کن، کلیک = حمله');
    else addLog('NPC: چشم! باشه!');
    setDialog('');
  };

  /* --------------- Small UI actions --------------- */
  const handleReset = () => {
    if (!confirm('پاک کردن پیشرفت؟')) return;
    localStorage.removeItem(SAVE_KEY);
    setScore(0);
    setMecoins(0);
    setPlaySecsAccum(0);
    missionsRef.current.forEach((m) => {
      m.progress = 0; m.completed = false;
    });
    setMissionsUi([...missionsRef.current]);
    addLog('پیشرفت پاک شد 🧹');
  };

  /* --------------- Periodic UI updates --------------- */
  useEffect(() => {
    const id = setInterval(() => {
      setMissionsUi([...missionsRef.current]);
    }, 1000);
    
    return () => clearInterval(id);
  }, []);

  /* --------------- Render React UI --------------- */
  return (
    <div dir="rtl" className="min-h-screen bg-black text-yellow-200 font-vazirmatn p-6">
      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css"
      />
      <div className="max-w-6xl mx-auto flex gap-6">
        {/* Game area */}
        <div className="flex-1 bg-white/5 backdrop-blur-sm border border-yellow-400/10 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xl font-bold text-yellow-300">چنده فایتر — شمالی</div>
            <div className="flex items-center gap-3">
              <div className="text-sm">Mecoins: {mecoins}</div>
              <button onClick={() => { saveProgress(); addLog('ذخیره دستی شد'); }} className="text-xs px-2 py-1 bg-yellow-600/20 rounded glassy-button">ذخیره</button>
              <button onClick={() => { stopGame('دستی'); }} className="text-xs px-2 py-1 bg-red-600/20 rounded glassy-button">توقف</button>
              {/* دکمه اتصال کیف پول */}
              <TonWalletConnect className="glassy-button px-3 py-1 text-xs" />
            </div>
          </div>

          <div style={{ width: '100%', maxWidth: 960 }} className="mx-auto">
            <canvas
              ref={canvasRef}
              style={{
                width: world.width * PIXEL_SCALE,
                height: world.height * PIXEL_SCALE,
                imageRendering: 'pixelated',
                display: 'block',
                margin: '0 auto',
                borderRadius: 8,
                background: 'transparent',
                boxShadow: '0 10px 30px rgba(0,0,0,0.6)',
              }}
            />
          </div>

          <div className="mt-3 text-sm text-yellow-100/70">کلیدها: A/D حرکت — W یا Space پرش — J سبک — K سنگین — کلیک = حمله</div>
        </div>

        {/* Sidebar */}
        <div className="w-80 flex-shrink-0 flex flex-col gap-3">
          <div className="bg-white/5 p-3 rounded-xl border border-yellow-400/10">
            <div className="flex items-center justify-between mb-2">
              <div className="font-bold text-yellow-300">ماموریت‌ها</div>
              <div className="text-xs text-yellow-100">پاداش</div>
            </div>
            {missionsUi.map((m) => (
              <div key={m.id} className="mb-2">
                <div className="flex justify-between text-xs">
                  <div>{m.title}</div>
                  <div>{m.completed ? '✅' : `${Math.floor(m.progress)}/${m.goal}`}</div>
                </div>
                <div className="w-full h-2 bg-yellow-900/20 rounded mt-1">
                  <div style={{ width: `${Math.min(100, (m.progress / m.goal) * 100)}%` }} className="h-2 bg-yellow-400 rounded" />
                </div>
              </div>
            ))}
            <div className="mt-2 text-xs text-yellow-200">امتیاز: {score}</div>
          </div>

          <div className="bg-white/5 p-3 rounded-xl border border-yellow-400/10">
            <div className="font-bold text-yellow-300 mb-2">دیالوگ</div>
            <textarea value={dialog} onChange={(e) => setDialog(e.target.value)} placeholder="مثلاً: راهنما" className="w-full h-20 p-2 text-black rounded" />
            <div className="flex gap-2 mt-2">
              <button onClick={handleSendDialog} className="flex-1 bg-yellow-500 text-black py-2 rounded">ارسال</button>
              <button onClick={() => setDialog('')} className="flex-1 bg-yellow-700/40 text-black py-2 rounded">پاک</button>
            </div>
          </div>

          <div className="bg-white/5 p-3 rounded-xl border border-yellow-400/10 text-xs text-yellow-200">
            <div className="font-bold mb-1">لاگ</div>
            <div style={{ maxHeight: 200, overflow: 'auto' }}>{log.map((l, i) => <div key={i} className="mb-1">• {l}</div>)}</div>
            <div className="mt-2 flex gap-2">
              <button onClick={() => addLog('لاگ تستی')} className="flex-1 bg-yellow-600 py-1 rounded text-black text-xs">تست</button>
              <button onClick={handleReset} className="flex-1 bg-red-600 py-1 rounded text-black text-xs">ریست</button>
            </div>
          </div>

          <div className="bg-white/5 p-3 rounded-xl border border-yellow-400/10 text-xs text-yellow-200">
            <div className="font-bold mb-1">تبدیل زمان به مک‌کوین</div>
            <div>هر ۲۰ ثانیه = ۱ مک‌کوین</div>
            <div className="mt-2">کل زمان ذخیره شده: {Math.floor(playSecsAccum)}s</div>
          </div>
        </div>
      </div>
    </div>
  );
}
