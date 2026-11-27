import type { PixelParticle2D } from './pixel2dRenderer';

export const MAX_POOLED_PARTICLES = 240;

/**
 * Zero-GC Fixed-Capacity Object Pool for AFTERFALL 2D Pixel VFX Particles.
 * Covers Combat (blood, sparks, muzzle flash, bullet impact), Movement (dust, grass rustle,
 * mud/water splash), Construction (hammer sparks, debris, woodchips), Vehicle (tire dust,
 * mud, engine smoke, collision sparks), and Environment (falling leaves, campfire embers).
 */
export class PixelParticlePool {
  readonly slots: PixelParticle2D[];
  private writeCursor = 0;
  private activeCount = 0;

  constructor(capacity = MAX_POOLED_PARTICLES) {
    this.slots = Array.from({ length: capacity }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      color: '#ffffff',
      size: 2,
      life: 0,
      maxLife: 0.4,
    }));
  }

  getActiveCount(): number {
    return this.activeCount;
  }

  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].life = 0;
    }
    this.activeCount = 0;
    this.writeCursor = 0;
  }

  spawnOne(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: string,
    size: number,
    maxLife: number
  ): void {
    const cap = this.slots.length;
    // Prefer a dead slot first; if full, recycle oldest cursor slot cleanly (bounded memory!)
    let chosenIdx = -1;
    for (let n = 0; n < cap; n++) {
      const idx = (this.writeCursor + n) % cap;
      if (this.slots[idx].life <= 0) {
        chosenIdx = idx;
        break;
      }
    }
    if (chosenIdx < 0) {
      chosenIdx = this.writeCursor;
    }
    this.writeCursor = (chosenIdx + 1) % cap;

    const p = this.slots[chosenIdx];
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.color = color;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
  }

  spawnBurst(
    x: number,
    y: number,
    z: number,
    color: string,
    count = 8,
    opts?: {
      spreadSpeed?: number;
      upwardBias?: number;
      sizeMin?: number;
      sizeMax?: number;
      lifeMin?: number;
      lifeMax?: number;
    }
  ): void {
    const spread = opts?.spreadSpeed ?? 3.6;
    const up = opts?.upwardBias ?? 2.2;
    const sMin = opts?.sizeMin ?? 1.5;
    const sMax = opts?.sizeMax ?? 3.0;
    const lMin = opts?.lifeMin ?? 0.28;
    const lMax = opts?.lifeMax ?? 0.64;

    const clampedCount = Math.min(28, Math.max(1, count));
    for (let i = 0; i < clampedCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * spread;
      const life = lMin + Math.random() * (lMax - lMin);
      const sz = sMin + Math.random() * (sMax - sMin);
      this.spawnOne(
        x + (Math.random() - 0.5) * 0.25,
        y,
        z + (Math.random() - 0.5) * 0.25,
        Math.cos(ang) * spd,
        up * (0.45 + Math.random() * 0.75),
        Math.sin(ang) * spd,
        color,
        sz,
        life
      );
    }
  }

  spawnSmokePuff(x: number, y: number, z: number, dark = false): void {
    this.spawnOne(
      x + (Math.random() - 0.5) * 0.2,
      y,
      z + (Math.random() - 0.5) * 0.2,
      (Math.random() - 0.5) * 0.45,
      1.1 + Math.random() * 0.7,
      (Math.random() - 0.5) * 0.45,
      dark ? '#27272a' : '#94a3b8',
      2.6 + Math.random() * 1.6,
      0.75 + Math.random() * 0.45
    );
  }

  spawnFallingLeaf(x: number, y: number, z: number, color = '#65a30d'): void {
    this.spawnOne(
      x,
      y,
      z,
      0.35 + (Math.random() - 0.5) * 0.5,
      -0.45 - Math.random() * 0.25,
      (Math.random() - 0.5) * 0.4,
      color,
      1.8,
      1.4 + Math.random() * 0.8
    );
  }

  step(dt: number): void {
    let alive = 0;
    const gravity = 8.4;
    for (let i = 0; i < this.slots.length; i++) {
      const p = this.slots[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.life = 0;
        continue;
      }
      alive += 1;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      // Smoke / embers drift upward; solid particles fall with gravity
      if (p.color === '#94a3b8' || p.color === '#27272a' || p.color === '#52525b') {
        p.vy = Math.min(1.6, p.vy + 0.4 * dt);
        p.vx *= 0.96;
        p.vz *= 0.96;
      } else if (p.color === '#65a30d' && p.maxLife > 1.2) {
        // Gentle drifting leaf flutter
        p.vx += Math.sin(p.life * 6.0 + i) * 0.45 * dt;
        if (p.y < 0.05) {
          p.y = 0.05;
          p.vy = 0;
          p.vx *= 0.7;
          p.vz *= 0.7;
        }
      } else {
        p.vy -= gravity * dt;
        if (p.y < 0.04) {
          p.y = 0.04;
          p.vy = Math.abs(p.vy) * 0.28;
          p.vx *= 0.65;
          p.vz *= 0.65;
        }
      }
    }
    this.activeCount = alive;
  }
}
