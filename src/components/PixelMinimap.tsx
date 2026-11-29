import React, { useEffect, useRef } from 'react';
import { SimulationSharedState } from '../game/IsometricEngine';
import {
  WORLD_BRIDGES,
  WORLD_LAKES,
  getLocationAt,
  getRiverCenterX,
} from '../game/worldEnvironment';

interface PixelMinimapProps {
  sim: SimulationSharedState;
  compact?: boolean;
  onClickMap?: () => void;
}

/**
 * Live 2D Pixel Minimap displaying current biome location, river/lakes, bridges,
 * nearby buildings, zombies, vehicles, stranded survivors, active events, and player heading.
 */
export const PixelMinimap: React.FC<PixelMinimapProps> = ({
  sim,
  compact = false,
  onClickMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = compact ? 64 : 104;
  const loc = getLocationAt(sim.playerX, sim.playerZ);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = compact ? 0.95 : 1.25; // world meters -> minimap px
    const px = sim.playerX;
    const pz = sim.playerZ;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0d140f';
    ctx.fillRect(0, 0, w, h);

    // Subtle biome tint wash
    ctx.fillStyle = `${loc.groundTint}77`;
    ctx.fillRect(0, 0, w, h);

    // Meandering river ribbon
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = Math.max(3, Math.round(5.4 * scale));
    ctx.beginPath();
    let started = false;
    for (let z = pz - 56; z <= pz + 56; z += 4) {
      const rx = cx + (getRiverCenterX(z) - px) * scale;
      const ry = cy + (z - pz) * scale;
      if (!started) {
        ctx.moveTo(rx, ry);
        started = true;
      } else {
        ctx.lineTo(rx, ry);
      }
    }
    ctx.stroke();

    // Natural lakes
    for (const lake of WORLD_LAKES) {
      const lx = cx + (lake.x - px) * scale;
      const ly = cy + (lake.z - pz) * scale;
      if (Math.abs(lx - cx) > w && Math.abs(ly - cy) > h) continue;
      ctx.fillStyle = '#0e7490';
      ctx.beginPath();
      ctx.ellipse(lx, ly, lake.rx * scale, lake.rz * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main Crossroads
    ctx.fillStyle = '#2c3136';
    ctx.fillRect(0, Math.round(cy + (0 - pz) * scale - 3 * scale), w, Math.max(3, Math.round(6 * scale)));
    ctx.fillRect(Math.round(cx + (0 - px) * scale - 3 * scale), 0, Math.max(3, Math.round(6 * scale)), h);

    // Bridges
    ctx.fillStyle = '#9a6b43';
    for (const br of WORLD_BRIDGES) {
      const bx = cx + (br.x - br.width / 2 - px) * scale;
      const by = cy + (br.z - br.depth / 2 - pz) * scale;
      ctx.fillRect(bx, by, br.width * scale, br.depth * scale);
    }

    // Nearby buildings
    for (const b of sim.buildings) {
      const bx = cx + (b.x - b.width / 2 - px) * scale;
      const by = cy + (b.z - b.depth / 2 - pz) * scale;
      const bw = Math.max(3, b.width * scale);
      const bd = Math.max(3, b.depth * scale);
      if (bx + bw < 0 || bx > w || by + bd < 0 || by > h) continue;
      ctx.fillStyle = b.isMainBase ? '#16a34a' : '#78716c';
      ctx.fillRect(Math.round(bx), Math.round(by), Math.round(bw), Math.round(bd));
    }

    // Vehicles (cyan)
    ctx.fillStyle = '#38bdf8';
    for (const v of sim.vehicles) {
      const vx = cx + (v.x - px) * scale;
      const vy = cy + (v.z - pz) * scale;
      if (vx < 0 || vx > w || vy < 0 || vy > h) continue;
      ctx.fillRect(Math.round(vx) - 1, Math.round(vy) - 1, 3, 3);
    }

    // NPCs (orange if stranded, sky if base)
    for (const npc of sim.npcs || []) {
      if (npc.status === 'dead') continue;
      const nx = cx + (npc.x - px) * scale;
      const ny = cy + (npc.z - pz) * scale;
      if (nx < 0 || nx > w || ny < 0 || ny > h) continue;
      ctx.fillStyle = npc.status === 'stranded' ? '#fb923c' : '#7dd3fc';
      ctx.fillRect(Math.round(nx) - 1, Math.round(ny) - 1, 3, 3);
    }

    // Live zombies (red dots)
    ctx.fillStyle = '#ef4444';
    for (const z of sim.zombies) {
      if (z.state === 'Dead') continue;
      const zx = cx + (z.x - px) * scale;
      const zy = cy + (z.z - pz) * scale;
      if (zx < 0 || zx > w || zy < 0 || zy > h) continue;
      ctx.fillRect(Math.round(zx) - 1, Math.round(zy) - 1, z.archetype === 'boss' ? 4 : 2, z.archetype === 'boss' ? 4 : 2);
    }

    // Active events (yellow ring)
    for (const ev of sim.dynamicEvents || []) {
      if (!ev.active || ev.resolved || ev.failed) continue;
      const ex = cx + (ev.x - px) * scale;
      const ey = cy + (ev.z - pz) * scale;
      if (ex < -4 || ex > w + 4 || ey < -4 || ey > h + 4) continue;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center Player Marker + Heading Line
    const dirX = Math.sin(sim.playerRotation) * 6;
    const dirY = Math.cos(sim.playerRotation) * 6;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dirX, cy + dirY);
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 4, 4);
    ctx.strokeStyle = '#090c0a';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(cx) - 2, Math.round(cy) - 2, 4, 4);
  });

  return (
    <button
      type="button"
      tabIndex={-1}
      data-testid="hud-minimap"
      onClick={(e) => {
        e.currentTarget.blur();
        onClickMap?.();
      }}
      title={`${loc.name} (${loc.dangerLevel}) — Click for World Map [M]`}
      className="group relative bg-[#0c100d]/92 border border-[#2d3a30] hover:border-[#4ade80] rounded overflow-hidden cursor-pointer block text-left shadow-lg"
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="block"
        style={{ width: `${size}px`, height: `${size}px`, imageRendering: 'pixelated' }}
      />
      <div className="px-1.5 py-0.5 bg-[#090c0a]/92 border-t border-[#263028] flex items-center justify-between gap-1 text-[9px] font-mono">
        <span className="truncate font-bold" style={{ color: loc.accentColor }}>
          {loc.name}
        </span>
        {!compact && (
          <span className="text-[#949e95] tabular-nums shrink-0">
            {Math.round(sim.playerX)},{Math.round(sim.playerZ)}
          </span>
        )}
      </div>
    </button>
  );
};
