import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';

type GameState = 'ready' | 'running' | 'paused' | 'levelup' | 'gameover';
type EnemyType = 'chaser' | 'shooter' | 'tank' | 'boss';
type PickupType = 'xp' | 'heal' | 'shield' | 'energy';
type UpgradeId =
  | 'rapidFire'
  | 'bulletDamage'
  | 'moveSpeed'
  | 'maxHealth'
  | 'dashCooldown'
  | 'pierce'
  | 'shield'
  | 'crit';

interface Vec2 {
  x: number;
  y: number;
}

interface Player {
  x: number;
  y: number;
  radius: number;
  speed: number;
  hp: number;
  maxHp: number;
  facing: number;
  fireRate: number;
  bulletDamage: number;
  bulletSpeed: number;
  critChance: number;
  pierce: number;
  shieldCharges: number;
  dashCooldownMs: number;
  dashDistance: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  pierceLeft: number;
  crit: boolean;
}

interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  fireCooldown: number;
  color: string;
}

interface EnemyProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
}

interface Pickup {
  id: number;
  type: PickupType;
  x: number;
  y: number;
  radius: number;
  value: number;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  glow: string;
}

interface FloatingText {
  x: number;
  y: number;
  value: string;
  life: number;
  color: string;
}

interface UpgradeOption {
  id: UpgradeId;
  name: string;
  description: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="shell">
      <aside class="hud-panel">
        <div class="brand-row">
          <div>
            <p class="eyebrow">Angular Arena Shooter</p>
            <h1>STARFALL PROTOCOL</h1>
          </div>
          <button class="icon-btn" (click)="togglePause()" [disabled]="state() === 'ready' || state() === 'gameover'">
            {{ state() === 'paused' ? '▶' : '⏸' }}
          </button>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <span>Score</span>
            <strong>{{ score() }}</strong>
          </div>
          <div class="stat-card">
            <span>Wave</span>
            <strong>{{ wave() }}</strong>
          </div>
          <div class="stat-card">
            <span>Level</span>
            <strong>{{ level() }}</strong>
          </div>
          <div class="stat-card">
            <span>Best</span>
            <strong>{{ bestScore() }}</strong>
          </div>
        </div>

        <div class="meter-block">
          <div class="meter-label">
            <span>Hull</span>
            <span>{{ Math.max(0, player.hp).toFixed(0) }} / {{ player.maxHp }}</span>
          </div>
          <div class="meter"><div class="fill hp" [style.width.%]="(player.hp / player.maxHp) * 100"></div></div>
        </div>

        <div class="meter-block">
          <div class="meter-label">
            <span>XP</span>
            <span>{{ xp() }} / {{ xpToNext() }}</span>
          </div>
          <div class="meter"><div class="fill xp" [style.width.%]="(xp() / xpToNext()) * 100"></div></div>
        </div>

        <div class="meter-block compact">
          <div class="meter-label"><span>Dash Cooldown</span><span>{{ dashPercent() }}%</span></div>
          <div class="meter"><div class="fill dash" [style.width.%]="dashPercent()"></div></div>
        </div>

        <div class="abilities">
          <div class="ability-chip">Move: WASD / Arrows</div>
          <div class="ability-chip">Aim: Mouse</div>
          <div class="ability-chip">Fire: Hold Click</div>
          <div class="ability-chip">Dash: Space</div>
        </div>

        <section class="loadout">
          <h2>Loadout</h2>
          <ul>
            <li>Fire rate: {{ (1000 / player.fireRate).toFixed(1) }}/sec</li>
            <li>Damage: {{ player.bulletDamage.toFixed(1) }}</li>
            <li>Speed: {{ player.speed.toFixed(1) }}</li>
            <li>Pierce: {{ player.pierce }}</li>
            <li>Crit: {{ (player.critChance * 100).toFixed(0) }}%</li>
            <li>Shield charges: {{ player.shieldCharges }}</li>
          </ul>
        </section>

        <section class="log">
          <h2>Status</h2>
          <p>{{ statusMessage() }}</p>
        </section>
      </aside>

      <main class="arena-wrap">
        <canvas #gameCanvas width="1200" height="760"></canvas>

        <div class="overlay" *ngIf="state() === 'ready'">
          <div class="panel hero">
            <p class="eyebrow">Advanced Angular Build</p>
            <h2>Starfall Protocol</h2>
            <p>
              A full arena survival shooter with waves, ranged enemies, bosses, pickups, dashing,
              leveling, upgrade choices, particles, critical hits, and a scoreboard. Not bad for a framework people mostly use for forms.
            </p>
            <div class="cta-row">
              <button class="primary" (click)="startGame()">Start Run</button>
            </div>
          </div>
        </div>

        <div class="overlay" *ngIf="state() === 'paused'">
          <div class="panel">
            <h2>Paused</h2>
            <p>The galaxy politely waits while you collect yourself.</p>
            <button class="primary" (click)="togglePause()">Resume</button>
          </div>
        </div>

        <div class="overlay" *ngIf="state() === 'levelup'">
          <div class="panel upgrade-panel">
            <p class="eyebrow">Level Up</p>
            <h2>Choose an upgrade</h2>
            <div class="upgrade-grid">
              <button class="upgrade-card" *ngFor="let option of currentUpgradeOptions()" (click)="applyUpgrade(option.id)">
                <strong>{{ option.name }}</strong>
                <span>{{ option.description }}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="overlay" *ngIf="state() === 'gameover'">
          <div class="panel">
            <p class="eyebrow">Run Over</p>
            <h2>Score: {{ score() }}</h2>
            <p>You reached wave {{ wave() }} and level {{ level() }}.</p>
            <div class="cta-row">
              <button class="primary" (click)="startGame()">Play Again</button>
            </div>
          </div>
        </div>
      </main>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
        color: #eff7ff;
        background:
          radial-gradient(circle at 20% 20%, rgba(53, 84, 184, 0.28), transparent 28%),
          radial-gradient(circle at 80% 0%, rgba(42, 207, 255, 0.18), transparent 22%),
          linear-gradient(180deg, #07101f, #050814 65%, #02040b);
        font-family: Inter, system-ui, sans-serif;
      }

      .shell {
        min-height: 100vh;
        display: grid;
        grid-template-columns: 360px 1fr;
      }

      .hud-panel {
        border-right: 1px solid rgba(154, 182, 255, 0.14);
        background: rgba(6, 12, 26, 0.82);
        backdrop-filter: blur(18px);
        padding: 28px;
        display: flex;
        flex-direction: column;
        gap: 18px;
      }

      .brand-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
      }

      .eyebrow {
        margin: 0 0 6px;
        text-transform: uppercase;
        letter-spacing: 0.16em;
        font-size: 11px;
        color: #87b8ff;
      }

      h1, h2, p {
        margin: 0;
      }

      h1 {
        font-size: 28px;
        line-height: 1.05;
      }

      h2 {
        font-size: 22px;
      }

      .icon-btn,
      .primary,
      .upgrade-card {
        border: 0;
        cursor: pointer;
        transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
      }

      .icon-btn {
        width: 44px;
        height: 44px;
        border-radius: 14px;
        background: rgba(32, 54, 110, 0.92);
        color: white;
        font-size: 18px;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.24);
      }

      .icon-btn:disabled {
        cursor: not-allowed;
        opacity: 0.4;
      }

      .stats-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }

      .stat-card,
      .loadout,
      .log,
      .panel {
        border: 1px solid rgba(134, 173, 255, 0.12);
        background: linear-gradient(180deg, rgba(19, 30, 59, 0.88), rgba(8, 14, 28, 0.92));
        border-radius: 22px;
        box-shadow: 0 18px 40px rgba(0, 0, 0, 0.22);
      }

      .stat-card {
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .stat-card span {
        font-size: 12px;
        color: #9ab6df;
      }

      .stat-card strong {
        font-size: 25px;
      }

      .meter-block {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .meter-label {
        display: flex;
        justify-content: space-between;
        font-size: 13px;
        color: #d3e3ff;
      }

      .meter {
        height: 12px;
        border-radius: 999px;
        overflow: hidden;
        background: rgba(255, 255, 255, 0.08);
        box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.04);
      }

      .fill {
        height: 100%;
        border-radius: inherit;
        transition: width 0.15s linear;
      }

      .fill.hp { background: linear-gradient(90deg, #ff5d8f, #ff8855); }
      .fill.xp { background: linear-gradient(90deg, #42d5ff, #8f7cff); }
      .fill.dash { background: linear-gradient(90deg, #6ef7c8, #3ddf8f); }

      .abilities {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .ability-chip {
        padding: 8px 12px;
        border-radius: 999px;
        font-size: 12px;
        color: #d8f0ff;
        background: rgba(119, 164, 255, 0.12);
        border: 1px solid rgba(119, 164, 255, 0.12);
      }

      .loadout,
      .log {
        padding: 18px;
      }

      .loadout ul {
        margin: 12px 0 0;
        padding-left: 18px;
        color: #d2def2;
        display: grid;
        gap: 8px;
      }

      .log p {
        margin-top: 10px;
        line-height: 1.6;
        color: #cedbf3;
      }

      .arena-wrap {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
      }

      canvas {
        width: min(100%, 1200px);
        max-height: calc(100vh - 48px);
        aspect-ratio: 1200 / 760;
        border-radius: 28px;
        border: 1px solid rgba(163, 187, 255, 0.14);
        box-shadow: 0 30px 80px rgba(0, 0, 0, 0.35);
        background: #030915;
      }

      .overlay {
        position: absolute;
        inset: 24px;
        display: grid;
        place-items: center;
        background: rgba(2, 5, 11, 0.54);
        backdrop-filter: blur(8px);
        border-radius: 28px;
      }

      .panel {
        width: min(680px, calc(100% - 40px));
        padding: 28px;
        display: flex;
        flex-direction: column;
        gap: 18px;
      }

      .hero {
        max-width: 720px;
      }

      .hero p:last-of-type,
      .panel p {
        line-height: 1.7;
        color: #d5e4ff;
      }

      .cta-row {
        display: flex;
        gap: 12px;
      }

      .primary {
        padding: 14px 18px;
        border-radius: 16px;
        background: linear-gradient(135deg, #5b7cff, #38d8ff);
        color: white;
        font-weight: 700;
        font-size: 15px;
      }

      .primary:hover,
      .upgrade-card:hover,
      .icon-btn:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 18px 35px rgba(23, 53, 121, 0.28);
      }

      .upgrade-panel {
        width: min(960px, calc(100% - 40px));
      }

      .upgrade-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 14px;
      }

      .upgrade-card {
        padding: 18px;
        border-radius: 20px;
        text-align: left;
        background: linear-gradient(180deg, rgba(28, 46, 94, 0.98), rgba(16, 24, 50, 0.98));
        color: #eff6ff;
        border: 1px solid rgba(132, 173, 255, 0.18);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .upgrade-card span {
        font-size: 13px;
        color: #cbdaf7;
        line-height: 1.55;
      }

      @media (max-width: 1200px) {
        .shell {
          grid-template-columns: 1fr;
        }

        .hud-panel {
          border-right: 0;
          border-bottom: 1px solid rgba(154, 182, 255, 0.14);
        }

        .arena-wrap {
          padding-top: 16px;
        }
      }

      @media (max-width: 760px) {
        .hud-panel {
          padding: 20px;
        }

        .upgrade-grid {
          grid-template-columns: 1fr;
        }

        .panel {
          padding: 20px;
        }
      }
    `,
  ],
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChild('gameCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  readonly Math = Math;
  readonly width = 1200;
  readonly height = 760;

  readonly state = signal<GameState>('ready');
  readonly score = signal(0);
  readonly bestScore = signal(this.readBestScore());
  readonly wave = signal(1);
  readonly level = signal(1);
  readonly xp = signal(0);
  readonly xpToNext = signal(10);
  readonly statusMessage = signal('Systems nominal. Waiting for pilot input.');
  readonly currentUpgradeOptions = signal<UpgradeOption[]>([]);

  private ctx!: CanvasRenderingContext2D;
  private rafId = 0;
  private lastFrame = 0;
  private nextEnemyId = 1;
  private nextPickupId = 1;
  private lastShotAt = 0;
  private waveTimer = 0;
  private dashReadyAt = 0;
  private spawnAccumulator = 0;
  private waveClearedAt = 0;

  keys: Record<string, boolean> = {};
  mouse: Vec2 = { x: this.width / 2, y: this.height / 2 };
  mouseDown = false;

  player: Player = this.createDefaultPlayer();
  bullets: Bullet[] = [];
  enemies: Enemy[] = [];
  enemyProjectiles: EnemyProjectile[] = [];
  pickups: Pickup[] = [];
  particles: Particle[] = [];
  texts: FloatingText[] = [];
  stars: Star[] = [];

  ngAfterViewInit(): void {
    const canvas = this.canvasRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context.');
    }
    this.ctx = ctx;
    this.createStarfield();
    this.render(0);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    this.keys[key] = true;

    if (key === ' ' && this.state() === 'running') {
      event.preventDefault();
      this.dash();
    }

    if (key === 'escape' && (this.state() === 'running' || this.state() === 'paused')) {
      this.togglePause();
    }
  }

  @HostListener('window:keyup', ['$event'])
  onKeyup(event: KeyboardEvent): void {
    this.keys[event.key.toLowerCase()] = false;
  }

  @HostListener('window:mousemove', ['$event'])
  onMouseMove(event: MouseEvent): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = this.width / rect.width;
    const scaleY = this.height / rect.height;

    this.mouse = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  @HostListener('window:mousedown')
  onMouseDown(): void {
    this.mouseDown = true;
  }

  @HostListener('window:mouseup')
  onMouseUp(): void {
    this.mouseDown = false;
  }

  startGame(): void {
    this.state.set('running');
    this.score.set(0);
    this.wave.set(1);
    this.level.set(1);
    this.xp.set(0);
    this.xpToNext.set(10);
    this.statusMessage.set('Wave 1 incoming. Try not to become expensive debris.');

    this.player = this.createDefaultPlayer();
    this.bullets = [];
    this.enemies = [];
    this.enemyProjectiles = [];
    this.pickups = [];
    this.particles = [];
    this.texts = [];
    this.lastShotAt = 0;
    this.waveTimer = 0;
    this.waveClearedAt = 0;
    this.dashReadyAt = 0;
    this.spawnAccumulator = 0;
    this.nextEnemyId = 1;
    this.nextPickupId = 1;
    this.keys = {};
    this.mouseDown = false;
    this.mouse = { x: this.width / 2, y: this.height / 2 };
    this.lastFrame = performance.now();

    cancelAnimationFrame(this.rafId);
    this.loop();
  }

  togglePause(): void {
    if (this.state() === 'running') {
      this.state.set('paused');
      this.statusMessage.set('Paused. Interstellar bureaucracy resumes shortly.');
      return;
    }

    if (this.state() === 'paused') {
      this.state.set('running');
      this.statusMessage.set(`Wave ${this.wave()} still active. Please continue surviving.`);
      this.lastFrame = performance.now();
      this.loop();
    }
  }

  dashPercent(): number {
    if (this.state() === 'ready') return 100;
    if (performance.now() >= this.dashReadyAt) return 100;

    const remaining = Math.max(0, this.dashReadyAt - performance.now());
    const elapsed = this.player.dashCooldownMs - remaining;
    return Math.max(0, Math.min(100, (elapsed / this.player.dashCooldownMs) * 100));
  }

  applyUpgrade(id: UpgradeId): void {
    const effects: Record<UpgradeId, () => void> = {
      rapidFire: () => {
        this.player.fireRate = Math.min(18, this.player.fireRate + 1.2);
      },
      bulletDamage: () => {
        this.player.bulletDamage += 5;
      },
      moveSpeed: () => {
        this.player.speed += 0.65;
      },
      maxHealth: () => {
        this.player.maxHp += 20;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      },
      dashCooldown: () => {
        this.player.dashCooldownMs = Math.max(800, this.player.dashCooldownMs - 260);
      },
      pierce: () => {
        this.player.pierce += 1;
      },
      shield: () => {
        this.player.shieldCharges += 1;
      },
      crit: () => {
        this.player.critChance = Math.min(0.55, this.player.critChance + 0.08);
      },
    };

    effects[id]();
    this.currentUpgradeOptions.set([]);
    this.state.set('running');
    this.statusMessage.set(`Upgrade installed: ${this.upgradeLibrary()[id].name}. Capitalism loves progression systems.`);
    this.lastFrame = performance.now();
    this.loop();
  }

  private loop(): void {
    if (this.state() !== 'running') {
      this.render(0);
      return;
    }

    this.rafId = requestAnimationFrame((now) => {
      const dt = Math.min(0.033, (now - this.lastFrame) / 1000 || 0.016);
      this.lastFrame = now;
      this.update(dt, now);
      this.render(now);
      this.loop();
    });
  }

  private update(dt: number, now: number): void {
    this.movePlayer(dt);
    this.tryShoot(now);
    this.updateBullets(dt);
    this.updateEnemies(dt, now);
    this.updateEnemyProjectiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateTexts(dt);
    this.spawnWave(dt, now);
    this.checkWaveProgress(now);
  }

  private movePlayer(dt: number): void {
    let dx = 0;
    let dy = 0;

    if (this.keys['w'] || this.keys['arrowup']) dy -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) dy += 1;
    if (this.keys['a'] || this.keys['arrowleft']) dx -= 1;
    if (this.keys['d'] || this.keys['arrowright']) dx += 1;

    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    this.player.x = this.clamp(this.player.x + dx * this.player.speed * 60 * dt, 28, this.width - 28);
    this.player.y = this.clamp(this.player.y + dy * this.player.speed * 60 * dt, 28, this.height - 28);
    this.player.facing = Math.atan2(this.mouse.y - this.player.y, this.mouse.x - this.player.x);
  }

  private tryShoot(now: number): void {
    if (!this.mouseDown) return;
    const msBetweenShots = 1000 / this.player.fireRate;
    if (now - this.lastShotAt < msBetweenShots) return;

    this.lastShotAt = now;
    const angle = this.player.facing;
    const speed = this.player.bulletSpeed;
    const crit = Math.random() < this.player.critChance;
    const damage = crit ? this.player.bulletDamage * 1.85 : this.player.bulletDamage;

    this.bullets.push({
      x: this.player.x + Math.cos(angle) * 28,
      y: this.player.y + Math.sin(angle) * 28,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: crit ? 6 : 5,
      damage,
      life: 1.2,
      pierceLeft: this.player.pierce,
      crit,
    });

    this.spawnBurst(this.player.x + Math.cos(angle) * 24, this.player.y + Math.sin(angle) * 24, 4, '#62d8ff');
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;

      let consumed = bullet.life <= 0 || !this.inBounds(bullet.x, bullet.y, 60);

      for (let j = this.enemies.length - 1; j >= 0 && !consumed; j--) {
        const enemy = this.enemies[j];
        const hit = this.circleHit(bullet.x, bullet.y, bullet.radius, enemy.x, enemy.y, enemy.radius);
        if (!hit) continue;

        enemy.hp -= bullet.damage;
        this.spawnBurst(bullet.x, bullet.y, bullet.crit ? 7 : 5, bullet.crit ? '#ffe27a' : '#68d9ff');
        this.texts.push({
          x: enemy.x,
          y: enemy.y - 16,
          value: `${Math.round(bullet.damage)}`,
          life: 0.55,
          color: bullet.crit ? '#ffe57e' : '#ffffff',
        });

        if (enemy.hp <= 0) {
          this.killEnemy(j, enemy);
        }

        if (bullet.pierceLeft > 0) {
          bullet.pierceLeft -= 1;
        } else {
          consumed = true;
        }
      }

      if (consumed) {
        this.bullets.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number, now: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const angleToPlayer = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
      const dist = Math.hypot(this.player.x - enemy.x, this.player.y - enemy.y);

      if (enemy.type === 'shooter' && dist > 220) {
        enemy.vx = Math.cos(angleToPlayer) * enemy.speed;
        enemy.vy = Math.sin(angleToPlayer) * enemy.speed;
      } else if (enemy.type === 'shooter' && dist < 160) {
        enemy.vx = -Math.cos(angleToPlayer) * enemy.speed * 0.8;
        enemy.vy = -Math.sin(angleToPlayer) * enemy.speed * 0.8;
      } else {
        enemy.vx = Math.cos(angleToPlayer) * enemy.speed;
        enemy.vy = Math.sin(angleToPlayer) * enemy.speed;
      }

      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.x = this.clamp(enemy.x, enemy.radius, this.width - enemy.radius);
      enemy.y = this.clamp(enemy.y, enemy.radius, this.height - enemy.radius);

      if ((enemy.type === 'shooter' || enemy.type === 'boss') && now >= enemy.fireCooldown) {
        enemy.fireCooldown = now + (enemy.type === 'boss' ? 900 : 1450);
        this.fireEnemyProjectile(enemy, angleToPlayer);
      }

      if (this.circleHit(enemy.x, enemy.y, enemy.radius, this.player.x, this.player.y, this.player.radius)) {
        this.damagePlayer(enemy.damage);
        this.spawnBurst(enemy.x, enemy.y, 6, '#ff7590');
        if (enemy.type === 'boss') {
          enemy.x -= Math.cos(angleToPlayer) * 30;
          enemy.y -= Math.sin(angleToPlayer) * 30;
        } else {
          this.enemies.splice(i, 1);
        }
      }
    }
  }

  private fireEnemyProjectile(enemy: Enemy, angle: number): void {
    const spread = enemy.type === 'boss' ? [-0.24, 0, 0.24] : [0];
    for (const offset of spread) {
      const a = angle + offset;
      this.enemyProjectiles.push({
        x: enemy.x + Math.cos(a) * enemy.radius,
        y: enemy.y + Math.sin(a) * enemy.radius,
        vx: Math.cos(a) * (enemy.type === 'boss' ? 300 : 240),
        vy: Math.sin(a) * (enemy.type === 'boss' ? 300 : 240),
        radius: enemy.type === 'boss' ? 7 : 5,
        damage: enemy.type === 'boss' ? 16 : 10,
        life: enemy.type === 'boss' ? 3 : 2.5,
      });
    }
    this.spawnBurst(enemy.x, enemy.y, enemy.type === 'boss' ? 10 : 5, '#ff9c73');
  }

  private updateEnemyProjectiles(dt: number): void {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const proj = this.enemyProjectiles[i];
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;

      if (this.circleHit(proj.x, proj.y, proj.radius, this.player.x, this.player.y, this.player.radius)) {
        this.damagePlayer(proj.damage);
        this.spawnBurst(proj.x, proj.y, 5, '#ff7d97');
        this.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (proj.life <= 0 || !this.inBounds(proj.x, proj.y, 40)) {
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      pickup.life -= dt;

      const attractionDist = Math.hypot(this.player.x - pickup.x, this.player.y - pickup.y);
      if (attractionDist < 120) {
        const angle = Math.atan2(this.player.y - pickup.y, this.player.x - pickup.x);
        pickup.x += Math.cos(angle) * 260 * dt;
        pickup.y += Math.sin(angle) * 260 * dt;
      }

      if (pickup.life <= 0) {
        this.pickups.splice(i, 1);
        continue;
      }

      if (this.circleHit(pickup.x, pickup.y, pickup.radius, this.player.x, this.player.y, this.player.radius)) {
        this.collectPickup(pickup);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(pickup: Pickup): void {
    if (pickup.type === 'xp') {
      this.gainXp(pickup.value);
      this.score.update((s) => s + pickup.value * 4);
      this.texts.push({ x: pickup.x, y: pickup.y, value: `+${pickup.value} XP`, life: 0.8, color: '#68deff' });
    } else if (pickup.type === 'heal') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + pickup.value);
      this.texts.push({ x: pickup.x, y: pickup.y, value: `+${pickup.value} HP`, life: 0.8, color: '#7ff1ad' });
    } else if (pickup.type === 'shield') {
      this.player.shieldCharges += 1;
      this.texts.push({ x: pickup.x, y: pickup.y, value: '+1 Shield', life: 0.8, color: '#9ec3ff' });
    } else if (pickup.type === 'energy') {
      this.dashReadyAt = performance.now();
      this.texts.push({ x: pickup.x, y: pickup.y, value: 'Dash Ready', life: 0.8, color: '#fff089' });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.size *= 0.985;
      if (p.life <= 0 || p.size < 0.5) {
        this.particles.splice(i, 1);
      }
    }
  }

  private updateTexts(dt: number): void {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const text = this.texts[i];
      text.y -= 38 * dt;
      text.life -= dt;
      if (text.life <= 0) {
        this.texts.splice(i, 1);
      }
    }
  }

  private spawnWave(dt: number, now: number): void {
    this.waveTimer += dt;
    const intensity = 1 + this.wave() * 0.08;
    const maxEnemiesOnField = Math.min(20 + this.wave() * 2, 40);

    if (this.enemies.length >= maxEnemiesOnField) return;

    this.spawnAccumulator += dt;
    const interval = Math.max(0.22, 1.08 / intensity);
    if (this.spawnAccumulator < interval) return;
    this.spawnAccumulator = 0;

    const bossWave = this.wave() % 5 === 0;
    const shouldSpawnBoss = bossWave && !this.enemies.some((e) => e.type === 'boss');

    if (shouldSpawnBoss && now - this.waveClearedAt > 500) {
      this.enemies.push(this.createEnemy('boss'));
      this.statusMessage.set(`Boss wave ${this.wave()} deployed. Corporate leadership has entered the battlefield.`);
      return;
    }

    const roll = Math.random();
    let type: EnemyType = 'chaser';

    if (this.wave() >= 2 && roll > 0.58) type = 'tank';
    if (this.wave() >= 3 && roll > 0.76) type = 'shooter';
    if (this.wave() >= 6 && roll > 0.9) type = Math.random() > 0.5 ? 'shooter' : 'tank';

    this.enemies.push(this.createEnemy(type));
  }

  private checkWaveProgress(now: number): void {
    const targetScoreForWave = this.wave() * 220;
    if (this.score() >= targetScoreForWave) {
      this.wave.update((w) => w + 1);
      this.waveClearedAt = now;
      this.statusMessage.set(`Wave ${this.wave()} active. Enemy payroll remains distressingly robust.`);
      this.score.update((s) => s + 25);
      this.spawnBurst(this.player.x, this.player.y, 12, '#80c0ff');
    }
  }

  private killEnemy(index: number, enemy: Enemy): void {
    this.enemies.splice(index, 1);
    const scoreGain = enemy.type === 'boss' ? 220 : enemy.type === 'tank' ? 40 : enemy.type === 'shooter' ? 32 : 24;
    const xpGain = enemy.type === 'boss' ? 10 : enemy.type === 'tank' ? 4 : enemy.type === 'shooter' ? 3 : 2;
    this.score.update((s) => s + scoreGain);
    this.spawnBurst(enemy.x, enemy.y, enemy.type === 'boss' ? 28 : 12, enemy.color);

    this.pickups.push({
      id: this.nextPickupId++,
      type: 'xp',
      x: enemy.x,
      y: enemy.y,
      radius: 8,
      value: xpGain,
      life: 10,
    });

    const dropRoll = Math.random();
    if (dropRoll > 0.92) {
      this.pickups.push({ id: this.nextPickupId++, type: 'heal', x: enemy.x + 10, y: enemy.y + 4, radius: 10, value: 14, life: 10 });
    } else if (dropRoll > 0.87) {
      this.pickups.push({ id: this.nextPickupId++, type: 'shield', x: enemy.x - 6, y: enemy.y + 8, radius: 10, value: 1, life: 10 });
    } else if (dropRoll > 0.83) {
      this.pickups.push({ id: this.nextPickupId++, type: 'energy', x: enemy.x - 2, y: enemy.y - 6, radius: 10, value: 1, life: 10 });
    }

    if (enemy.type === 'boss') {
      this.statusMessage.set(`Boss eliminated. The shareholders are devastated.`);
    }
  }

  private gainXp(value: number): void {
    let xp = this.xp() + value;
    let goal = this.xpToNext();

    while (xp >= goal) {
      xp -= goal;
      this.level.update((lvl) => lvl + 1);
      goal = Math.round(goal * 1.32 + 4);
      this.state.set('levelup');
      cancelAnimationFrame(this.rafId);
      this.currentUpgradeOptions.set(this.pickUpgradeOptions());
      this.statusMessage.set('Upgrade available. Pause the carnage and choose wisely.');
    }

    this.xp.set(xp);
    this.xpToNext.set(goal);
  }

  private damagePlayer(amount: number): void {
    if (this.state() !== 'running') return;

    if (this.player.shieldCharges > 0) {
      this.player.shieldCharges -= 1;
      this.spawnBurst(this.player.x, this.player.y, 12, '#a9c6ff');
      this.texts.push({ x: this.player.x, y: this.player.y - 20, value: 'Shield', life: 0.7, color: '#c5d9ff' });
      return;
    }

    this.player.hp -= amount;
    this.texts.push({ x: this.player.x, y: this.player.y - 20, value: `-${amount}`, life: 0.6, color: '#ff6f8d' });

    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.state.set('gameover');
      this.statusMessage.set('Hull integrity failed. Space remains unforgiving.');
      this.bestScore.set(Math.max(this.bestScore(), this.score()));
      localStorage.setItem('starfall-best-score', String(this.bestScore()));
      cancelAnimationFrame(this.rafId);
    }
  }

  private dash(): void {
    const now = performance.now();
    if (now < this.dashReadyAt) return;

    let dx = 0;
    let dy = 0;
    if (this.keys['w'] || this.keys['arrowup']) dy -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) dy += 1;
    if (this.keys['a'] || this.keys['arrowleft']) dx -= 1;
    if (this.keys['d'] || this.keys['arrowright']) dx += 1;

    if (dx === 0 && dy === 0) {
      dx = Math.cos(this.player.facing);
      dy = Math.sin(this.player.facing);
    }

    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    this.player.x = this.clamp(this.player.x + dx * this.player.dashDistance, this.player.radius, this.width - this.player.radius);
    this.player.y = this.clamp(this.player.y + dy * this.player.dashDistance, this.player.radius, this.height - this.player.radius);
    this.spawnBurst(this.player.x, this.player.y, 18, '#80ffe9');
    this.dashReadyAt = now + this.player.dashCooldownMs;
  }

  private createEnemy(type: EnemyType): Enemy {
    const spawn = this.randomEdgeSpawn();
    const waveScale = 1 + this.wave() * 0.1;

    const map: Record<EnemyType, Omit<Enemy, 'id' | 'x' | 'y' | 'vx' | 'vy'>> = {
      chaser: {
        type,
        radius: 16,
        hp: 26 * waveScale,
        maxHp: 26 * waveScale,
        speed: 115 + this.wave() * 3,
        damage: 10,
        fireCooldown: 0,
        color: '#ff6b8f',
      },
      shooter: {
        type,
        radius: 18,
        hp: 42 * waveScale,
        maxHp: 42 * waveScale,
        speed: 90 + this.wave() * 2.5,
        damage: 12,
        fireCooldown: performance.now() + 900,
        color: '#ffa05b',
      },
      tank: {
        type,
        radius: 24,
        hp: 84 * waveScale,
        maxHp: 84 * waveScale,
        speed: 72 + this.wave() * 1.4,
        damage: 16,
        fireCooldown: 0,
        color: '#c17cff',
      },
      boss: {
        type,
        radius: 46,
        hp: 420 * waveScale,
        maxHp: 420 * waveScale,
        speed: 78 + this.wave() * 1.5,
        damage: 18,
        fireCooldown: performance.now() + 500,
        color: '#ffe278',
      },
    };

    return {
      id: this.nextEnemyId++,
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      ...map[type],
    };
  }

  private createDefaultPlayer(): Player {
    return {
      x: this.width / 2,
      y: this.height / 2,
      radius: 18,
      speed: 5.4,
      hp: 100,
      maxHp: 100,
      facing: 0,
      fireRate: 6.2,
      bulletDamage: 14,
      bulletSpeed: 620,
      critChance: 0.08,
      pierce: 0,
      shieldCharges: 0,
      dashCooldownMs: 2200,
      dashDistance: 120,
    };
  }

  private randomEdgeSpawn(): Vec2 {
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) return { x: Math.random() * this.width, y: -40 };
    if (edge === 1) return { x: this.width + 40, y: Math.random() * this.height };
    if (edge === 2) return { x: Math.random() * this.width, y: this.height + 40 };
    return { x: -40, y: Math.random() * this.height };
  }

  private pickUpgradeOptions(): UpgradeOption[] {
    const pool = Object.values(this.upgradeLibrary());
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3);
  }

  private upgradeLibrary(): Record<UpgradeId, UpgradeOption> {
    return {
      rapidFire: { id: 'rapidFire', name: 'Overclock Loader', description: 'Increase fire rate for faster sustained damage output.' },
      bulletDamage: { id: 'bulletDamage', name: 'Mag Rail Slugs', description: 'Bullets hit harder and make accountants nervous.' },
      moveSpeed: { id: 'moveSpeed', name: 'Vector Thrusters', description: 'Boost movement speed for cleaner dodges and repositioning.' },
      maxHealth: { id: 'maxHealth', name: 'Reinforced Hull', description: 'Increase max health and restore some immediate HP.' },
      dashCooldown: { id: 'dashCooldown', name: 'Flux Capacitors', description: 'Reduce dash cooldown so panic can happen more often.' },
      pierce: { id: 'pierce', name: 'Piercing Core', description: 'Shots pass through additional enemies before dissipating.' },
      shield: { id: 'shield', name: 'Emergency Barrier', description: 'Gain a one-hit shield charge that negates damage.' },
      crit: { id: 'crit', name: 'Targeting AI', description: 'Increase critical strike chance for higher burst damage.' },
    };
  }

  private createStarfield(): void {
    this.stars = Array.from({ length: 90 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      size: Math.random() * 2 + 0.4,
      speed: Math.random() * 10 + 4,
    }));
  }

  private render(now: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const background = ctx.createLinearGradient(0, 0, 0, this.height);
    background.addColorStop(0, '#061126');
    background.addColorStop(1, '#02050c');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, this.width, this.height);

    this.drawGrid(ctx, now);
    this.drawStars(ctx, now);
    this.drawPickups(ctx, now);
    this.drawParticles(ctx);
    this.drawBullets(ctx);
    this.drawEnemyProjectiles(ctx);
    this.drawEnemies(ctx);
    this.drawPlayer(ctx, now);
    this.drawFloatingTexts(ctx);
    this.drawCombatHud(ctx);
  }

  private drawGrid(ctx: CanvasRenderingContext2D, now: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(84, 132, 255, 0.08)';
    ctx.lineWidth = 1;
    const offset = (now * 0.015) % 48;
    for (let x = -48 + offset; x < this.width + 48; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = -48 + offset; y < this.height + 48; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawStars(ctx: CanvasRenderingContext2D, now: number): void {
    ctx.save();
    for (const star of this.stars) {
      const y = (star.y + (now * 0.0015 * star.speed)) % this.height;
      ctx.globalAlpha = 0.4 + (star.size / 3) * 0.5;
      ctx.fillStyle = '#dff4ff';
      ctx.beginPath();
      ctx.arc(star.x, y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, now: number): void {
    const pulse = 1 + Math.sin(now * 0.008) * 0.05;

    ctx.save();
    ctx.translate(this.player.x, this.player.y);
    ctx.rotate(this.player.facing);

    ctx.shadowBlur = 22;
    ctx.shadowColor = '#49d6ff';
    ctx.fillStyle = '#49d6ff';
    ctx.beginPath();
    ctx.moveTo(26 * pulse, 0);
    ctx.lineTo(-14, -12);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#dff9ff';
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (this.player.shieldCharges > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(165, 204, 255, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 28 + Math.sin(now * 0.012) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D): void {
    for (const enemy of this.enemies) {
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.shadowBlur = enemy.type === 'boss' ? 28 : 18;
      ctx.shadowColor = enemy.color;
      ctx.fillStyle = enemy.color;

      if (enemy.type === 'chaser') {
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (enemy.type === 'tank') {
        ctx.beginPath();
        ctx.roundRect(-enemy.radius, -enemy.radius, enemy.radius * 2, enemy.radius * 2, 10);
        ctx.fill();
      } else if (enemy.type === 'shooter') {
        ctx.beginPath();
        ctx.moveTo(0, -enemy.radius);
        ctx.lineTo(enemy.radius, 0);
        ctx.lineTo(0, enemy.radius);
        ctx.lineTo(-enemy.radius, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const angle = (Math.PI * 2 * i) / 8;
          const r = i % 2 === 0 ? enemy.radius : enemy.radius * 0.65;
          const x = Math.cos(angle) * r;
          const y = Math.sin(angle) * r;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();

      const hpPct = enemy.hp / enemy.maxHp;
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(enemy.x - enemy.radius, enemy.y - enemy.radius - 14, enemy.radius * 2, 4);
      ctx.fillStyle = enemy.type === 'boss' ? '#ffe278' : '#7fe2ff';
      ctx.fillRect(enemy.x - enemy.radius, enemy.y - enemy.radius - 14, enemy.radius * 2 * hpPct, 4);
    }
  }

  private drawBullets(ctx: CanvasRenderingContext2D): void {
    for (const bullet of this.bullets) {
      ctx.save();
      ctx.fillStyle = bullet.crit ? '#ffe786' : '#7be6ff';
      ctx.shadowBlur = bullet.crit ? 20 : 12;
      ctx.shadowColor = bullet.crit ? '#ffe786' : '#7be6ff';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemyProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const proj of this.enemyProjectiles) {
      ctx.save();
      ctx.fillStyle = '#ff8c7d';
      ctx.shadowBlur = 16;
      ctx.shadowColor = '#ff7d88';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPickups(ctx: CanvasRenderingContext2D, now: number): void {
    for (const pickup of this.pickups) {
      ctx.save();
      const bob = Math.sin((now * 0.005) + pickup.id) * 4;
      const colorMap: Record<PickupType, string> = {
        xp: '#63dfff',
        heal: '#79efaf',
        shield: '#a8bfff',
        energy: '#ffe57d',
      };
      ctx.fillStyle = colorMap[pickup.type];
      ctx.shadowBlur = 18;
      ctx.shadowColor = colorMap[pickup.type];
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y + bob, pickup.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.glow;
      ctx.shadowBlur = 10;
      ctx.shadowColor = p.glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const text of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, text.life / 0.8);
      ctx.fillStyle = text.color;
      ctx.font = 'bold 16px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(text.value, text.x, text.y);
      ctx.restore();
    }
  }

  private drawCombatHud(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(133, 198, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(this.mouse.x - 12, this.mouse.y);
    ctx.lineTo(this.mouse.x + 12, this.mouse.y);
    ctx.moveTo(this.mouse.x, this.mouse.y - 12);
    ctx.lineTo(this.mouse.x, this.mouse.y + 12);
    ctx.stroke();

    ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
    ctx.fillRect(24, 22, 250, 80);
    ctx.strokeStyle = 'rgba(121, 180, 255, 0.2)';
    ctx.strokeRect(24, 22, 250, 80);
    ctx.fillStyle = '#dff2ff';
    ctx.font = '600 16px Inter, sans-serif';
    ctx.fillText(`Enemies: ${this.enemies.length}`, 42, 50);
    ctx.fillText(`Pickups: ${this.pickups.length}`, 42, 74);
    ctx.fillText(`Boss wave: ${this.wave() % 5 === 0 ? 'YES' : 'No'}`, 42, 98);
    ctx.restore();
  }

  private spawnBurst(x: number, y: number, count: number, glow: string): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 160 + 40;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Math.random() * 3 + 1.4,
        life: Math.random() * 0.4 + 0.3,
        maxLife: Math.random() * 0.4 + 0.3,
        glow,
      });
    }
  }

  private circleHit(ax: number, ay: number, ar: number, bx: number, by: number, br: number): boolean {
    return Math.hypot(ax - bx, ay - by) <= ar + br;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  private inBounds(x: number, y: number, pad: number): boolean {
    return x > -pad && x < this.width + pad && y > -pad && y < this.height + pad;
  }

  private readBestScore(): number {
    const value = Number(localStorage.getItem('starfall-best-score') ?? '0');
    return Number.isFinite(value) ? value : 0;
  }
}

interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
}
