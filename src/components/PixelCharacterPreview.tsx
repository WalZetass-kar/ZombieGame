import React, { useEffect, useRef } from 'react';
import {
  drawStyledCharacter32Bit,
  ProceduralArtStyle32,
} from '../game/chibiWatercolorRenderer';
import { drawAnatomicalPixelCharacter } from '../game/pixelCharacterRenderer';
import { fillPixelRect } from '../game/pixel2dRenderer';
import {
  drawSpriteGenEntity,
  getSpriteAtlasMode,
  preloadCoreSpriteAtlases,
  SpriteAtlasMode,
} from '../game/spriteAtlasLoader';
import { getWatercolorPaperOverlay } from '../game/worldPixelStamps';
import { CharacterAppearance, CompassDirection8 } from '../game/types';

export type CharacterPreviewPose =
  | 'idle'
  | 'walk'
  | 'run'
  | 'attack'
  | 'shoot'
  | 'gather'
  | 'loot'
  | 'heal'
  | 'build'
  | 'reload'
  | 'hurt';

interface PixelCharacterPreviewProps {
  appearance: CharacterAppearance;
  equippedWeaponCode?: string;
  hasArmor?: boolean;
  hasHelmet?: boolean;
  hasBackpack?: boolean;
  compassDir?: CompassDirection8;
  pose?: CharacterPreviewPose;
  width?: number;
  height?: number;
  className?: string;
  variant?: 'diorama' | 'studio';
  artStyleOverride?: SpriteAtlasMode;
}

export const PixelCharacterPreview: React.FC<PixelCharacterPreviewProps> = ({
  appearance,
  equippedWeaponCode = 'parang_baja',
  hasArmor = false,
  hasHelmet = false,
  hasBackpack = false,
  compassDir = 'SE',
  pose = 'idle',
  width = 320,
  height = 200,
  className = '',
  variant = 'diorama',
  artStyleOverride,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId = 0;
    let disposed = false;
    preloadCoreSpriteAtlases();

    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const spriteMode: SpriteAtlasMode = artStyleOverride || getSpriteAtlasMode();
      const isProceduralStyle =
        spriteMode === 'style_32bit' ||
        spriteMode === 'chibi' ||
        spriteMode === 'anime' ||
        spriteMode === 'watercolor' ||
        spriteMode === 'style_3d';
      const is32BitAtlas = spriteMode === 'atlas_hd';
      const isSmooth32 = isProceduralStyle || is32BitAtlas;
      ctx.imageSmoothingEnabled = isSmooth32;

      const horizonY = Math.round(h * (variant === 'studio' ? 0.64 : 0.56));
      if (spriteMode === 'watercolor') {
        // Hand-painted Watercolor pastel twilight sky + drifting soft clouds
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        if (variant === 'studio') {
          skyGrad.addColorStop(0, '#2a3340');
          skyGrad.addColorStop(0.55, '#414d5c');
          skyGrad.addColorStop(1, '#66635b');
        } else {
          skyGrad.addColorStop(0, '#303b59');
          skyGrad.addColorStop(0.42, '#695370');
          skyGrad.addColorStop(0.76, '#b87669');
          skyGrad.addColorStop(1, '#f0c699');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, horizonY + 2);

        if (variant === 'diorama') {
          const sunGrad = ctx.createRadialGradient(w - 56, 36, 4, w - 56, 36, 48);
          sunGrad.addColorStop(0, 'rgba(255, 248, 220, 0.94)');
          sunGrad.addColorStop(0.45, 'rgba(251, 168, 102, 0.45)');
          sunGrad.addColorStop(1, 'rgba(251, 168, 102, 0)');
          ctx.fillStyle = sunGrad;
          ctx.beginPath();
          ctx.arc(w - 56, 36, 48, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(255, 242, 224, 0.28)';
          const cDrift = Math.sin(now * 0.0003) * 14;
          ctx.beginPath();
          ctx.ellipse(w * 0.22 + cDrift, 42, 34, 11, 0, 0, Math.PI * 2);
          ctx.ellipse(w * 0.29 + cDrift, 38, 28, 13, 0, 0, Math.PI * 2);
          ctx.ellipse(w * 0.35 + cDrift, 43, 24, 9, 0, 0, Math.PI * 2);
          ctx.ellipse(w * 0.62 - cDrift * 0.7, 56, 38, 12, 0, 0, Math.PI * 2);
          ctx.ellipse(w * 0.70 - cDrift * 0.7, 51, 30, 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (spriteMode === 'anime') {
        // Dramatic cel-shaded Anime sky with bold indigo-crimson-gold bands & light rays
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        if (variant === 'studio') {
          skyGrad.addColorStop(0, '#0f172a');
          skyGrad.addColorStop(0.55, '#1e293b');
          skyGrad.addColorStop(1, '#312e81');
        } else {
          skyGrad.addColorStop(0, '#0f1433');
          skyGrad.addColorStop(0.45, '#3b1d5a');
          skyGrad.addColorStop(0.8, '#9f2b4b');
          skyGrad.addColorStop(1, '#f59e0b');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, horizonY + 2);

        if (variant === 'diorama') {
          // Crisp anime sunset sun disc & diagonal cel light shafts
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(w - 58, 36, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.35)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(w - 58, 36, 22, 0, Math.PI * 2);
          ctx.stroke();

          ctx.save();
          ctx.fillStyle = 'rgba(253, 224, 71, 0.08)';
          ctx.beginPath();
          ctx.moveTo(w - 58, 36);
          ctx.lineTo(w * 0.12, horizonY);
          ctx.lineTo(w * 0.34, horizonY);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (spriteMode === 'chibi') {
        // Cozy soft pastel Chibi dusk sky
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        if (variant === 'studio') {
          skyGrad.addColorStop(0, '#1e2438');
          skyGrad.addColorStop(1, '#383d5c');
        } else {
          skyGrad.addColorStop(0, '#23294d');
          skyGrad.addColorStop(0.55, '#594270');
          skyGrad.addColorStop(1, '#e89c84');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, horizonY + 2);

        if (variant === 'diorama') {
          const moonGrad = ctx.createRadialGradient(w - 52, 34, 3, w - 52, 34, 34);
          moonGrad.addColorStop(0, 'rgba(255, 250, 225, 0.95)');
          moonGrad.addColorStop(0.45, 'rgba(252, 211, 77, 0.38)');
          moonGrad.addColorStop(1, 'rgba(252, 211, 77, 0)');
          ctx.fillStyle = moonGrad;
          ctx.beginPath();
          ctx.arc(w - 52, 34, 34, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (spriteMode === 'style_3d') {
        // Volumetric 3D studio / isometric twilight stage lighting
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        skyGrad.addColorStop(0, '#0a121d');
        skyGrad.addColorStop(0.6, '#152538');
        skyGrad.addColorStop(1, '#263a4f');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, horizonY + 2);

        // Volumetric 3D key-light cone from top-left
        const coneGrad = ctx.createRadialGradient(w * 0.38, 12, 8, w * 0.48, h * 0.52, w * 0.58);
        coneGrad.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
        coneGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
        coneGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = coneGrad;
        ctx.fillRect(0, 0, w, h);
      } else if (spriteMode === 'style_32bit' || is32BitAtlas) {
        // DEFAULT Smooth 32-Bit HD Survival Twilight Stage
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        if (variant === 'studio') {
          skyGrad.addColorStop(0, '#0d1314');
          skyGrad.addColorStop(0.6, '#151e20');
          skyGrad.addColorStop(1, '#212b28');
        } else {
          skyGrad.addColorStop(0, '#0b0f17');
          skyGrad.addColorStop(0.5, '#1b1d28');
          skyGrad.addColorStop(0.84, '#362222');
          skyGrad.addColorStop(1, '#583024');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, horizonY + 2);

        if (variant === 'diorama') {
          const moonGrad = ctx.createRadialGradient(w - 48, 30, 3, w - 48, 30, 30);
          moonGrad.addColorStop(0, 'rgba(248, 113, 113, 0.85)');
          moonGrad.addColorStop(0.45, 'rgba(185, 28, 28, 0.35)');
          moonGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
          ctx.fillStyle = moonGrad;
          ctx.beginPath();
          ctx.arc(w - 48, 30, 30, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Classic 16-Bit Pixel Art banded twilight sky
        const skyBands =
          variant === 'studio'
            ? ['#0b0d0d', '#101413', '#151a18', '#1b201d']
            : ['#090b0d', '#111318', '#1c1518', '#2a1819', '#3a1d1c'];
        const bandH = Math.ceil(horizonY / skyBands.length);
        skyBands.forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.fillRect(0, i * bandH, w, bandH + 1);
        });
      }

      if (variant === 'diorama') {
        if (!isSmooth32) {
          fillPixelRect(ctx, w - 48, 14, 16, 16, '#641717');
          fillPixelRect(ctx, w - 46, 16, 12, 12, '#991b1b');
          fillPixelRect(ctx, w - 44, 18, 5, 4, '#dc2626');
        }

        // Distant atmospheric mountain/hill ridge behind the ruined skyline (depth parallax!)
        ctx.fillStyle =
          spriteMode === 'watercolor'
            ? 'rgba(56, 48, 72, 0.42)'
            : spriteMode === 'anime'
            ? 'rgba(30, 22, 62, 0.62)'
            : 'rgba(14, 18, 22, 0.55)';
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.quadraticCurveTo(w * 0.16, horizonY - 48, w * 0.36, horizonY - 24);
        ctx.quadraticCurveTo(w * 0.56, horizonY - 56, w * 0.78, horizonY - 30);
        ctx.quadraticCurveTo(w * 0.9, horizonY - 46, w, horizonY - 18);
        ctx.lineTo(w, horizonY);
        ctx.closePath();
        ctx.fill();

        const skyline = [
          [4, 46, 28, true],
          [30, 62, 24, false],
          [54, 36, 30, true],
          [86, 52, 24, false],
          [112, 30, 22, true],
          [w - 122, 42, 26, false],
          [w - 94, 66, 30, true],
          [w - 60, 44, 28, false],
          [w - 30, 56, 28, true],
        ] as const;
        for (const [bx, bh, bw, cracked] of skyline) {
          const bGrad = ctx.createLinearGradient(bx, horizonY - bh, bx, horizonY);
          bGrad.addColorStop(0, '#181e24');
          bGrad.addColorStop(1, '#0b0e11');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.moveTo(bx, horizonY);
          ctx.lineTo(bx, horizonY - bh + (cracked ? 4 : 0));
          if (cracked) {
            ctx.lineTo(bx + bw * 0.28, horizonY - bh - 2);
            ctx.lineTo(bx + bw * 0.52, horizonY - bh + 7);
            ctx.lineTo(bx + bw * 0.76, horizonY - bh + 2);
          }
          ctx.lineTo(bx + bw, horizonY - bh + (cracked ? 5 : 0));
          ctx.lineTo(bx + bw, horizonY);
          ctx.closePath();
          ctx.fill();
          // Subtle lit/broken windows + rim highlight
          ctx.fillStyle = 'rgba(255, 220, 175, 0.14)';
          ctx.fillRect(bx + 1, horizonY - bh + 5, 1, bh - 5);
          ctx.fillStyle = '#5c3317';
          ctx.fillRect(bx + 5, horizonY - bh + 13, 3, 3);
          ctx.fillRect(bx + 13, horizonY - bh + 22, 3, 3);
          if (bw >= 26) ctx.fillRect(bx + 19, horizonY - bh + 15, 3, 2);
        }

        // Swaying foliage ridge along distant horizon to break harsh horizontal seam
        const bushSway = Math.sin(now * 0.002) * 2.2;
        ctx.fillStyle = '#121c15';
        for (let bx = 18; bx < w; bx += 38) {
          ctx.beginPath();
          ctx.ellipse(bx + bushSway * 0.5, horizonY + 1, 18 + (bx % 9), 7 + (bx % 5), 0, 0, Math.PI * 2);
          ctx.fill();
        }

        const mastX = Math.round(w * 0.68);
        ctx.strokeStyle = '#182026';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mastX, horizonY);
        ctx.lineTo(mastX, horizonY - 70);
        ctx.moveTo(mastX - 6, horizonY - 56);
        ctx.lineTo(mastX + 6, horizonY - 56);
        ctx.moveTo(mastX - 4, horizonY - 44);
        ctx.lineTo(mastX + 4, horizonY - 44);
        ctx.stroke();
        // Diagonal guide wires
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(mastX, horizonY - 62);
        ctx.lineTo(mastX - 24, horizonY);
        ctx.moveTo(mastX, horizonY - 62);
        ctx.lineTo(mastX + 24, horizonY);
        ctx.stroke();
        if (Math.sin(now * 0.004) > 0.2) {
          const bGlow = ctx.createRadialGradient(mastX, horizonY - 71, 0.5, mastX, horizonY - 71, 8);
          bGlow.addColorStop(0, 'rgba(248, 113, 113, 0.95)');
          bGlow.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.fillStyle = bGlow;
          ctx.beginPath();
          ctx.arc(mastX, horizonY - 71, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Ground plane with soft depth gradient & weathered cracked road surface (not flat black-green!)
      const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      if (spriteMode === 'watercolor') {
        groundGrad.addColorStop(0, '#2a3629');
        groundGrad.addColorStop(0.45, '#1f2b22');
        groundGrad.addColorStop(1, '#141c18');
      } else if (spriteMode === 'style_3d') {
        groundGrad.addColorStop(0, '#1e2936');
        groundGrad.addColorStop(0.4, '#151e28');
        groundGrad.addColorStop(1, '#0d141c');
      } else {
        groundGrad.addColorStop(0, '#1f2822');
        groundGrad.addColorStop(0.45, '#161c18');
        groundGrad.addColorStop(1, '#0f1311');
      }
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      // Subtle atmospheric horizon mist band softening sky-to-ground transition
      const mistGrad = ctx.createLinearGradient(0, horizonY - 10, 0, horizonY + 18);
      mistGrad.addColorStop(0, 'rgba(255, 232, 200, 0)');
      mistGrad.addColorStop(0.45, 'rgba(255, 224, 190, 0.1)');
      mistGrad.addColorStop(1, 'rgba(20, 26, 22, 0)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, horizonY - 10, w, 28);

      // Subtle isometric tactical floor grid (softer & faded toward horizon)
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let gx = -h; gx < w + h; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, horizonY + 4);
        ctx.lineTo(gx - 46, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx, horizonY + 4);
        ctx.lineTo(gx + 46, h);
        ctx.stroke();
      }

      if (variant === 'diorama') {
        // Detailed weathered roadside shelter/warung facade on left with sloped awning & boarded planks
        ctx.save();
        const wallGrad = ctx.createLinearGradient(6, horizonY - 36, 66, horizonY + 20);
        wallGrad.addColorStop(0, '#3d352e');
        wallGrad.addColorStop(1, '#1e1a17');
        ctx.fillStyle = wallGrad;
        ctx.strokeStyle = '#090b0a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(6, horizonY - 34, 60, 54, 2);
        ctx.fill();
        ctx.stroke();
        // Corrugated rusted red awning roof
        ctx.fillStyle = '#6b2220';
        ctx.beginPath();
        ctx.moveTo(4, horizonY - 32);
        ctx.lineTo(68, horizonY - 32);
        ctx.lineTo(72, horizonY - 22);
        ctx.lineTo(2, horizonY - 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Boarded window with diagonal timber planks
        ctx.fillStyle = '#0d1012';
        ctx.fillRect(14, horizonY - 16, 20, 21);
        ctx.fillStyle = '#7c4e28';
        ctx.fillRect(13, horizonY - 12, 22, 3.5);
        ctx.fillRect(14, horizonY - 4, 20, 3.5);
        ctx.restore();

        // Sculpted ruined sedan on right (sloped hood/windshield, wheel arches, rust patches & curved smoke!)
        const carX = w - 92;
        const carY = horizonY + 9;
        ctx.save();
        // Soft grounded shadow under car
        ctx.fillStyle = 'rgba(0,0,0,0.48)';
        ctx.beginPath();
        ctx.ellipse(carX + 38, carY + 21, 39, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sloped sedan body silhouette
        const carGrad = ctx.createLinearGradient(carX, carY - 8, carX, carY + 19);
        carGrad.addColorStop(0, '#4a5a6b');
        carGrad.addColorStop(0.55, '#2f3b47');
        carGrad.addColorStop(1, '#1b222a');
        ctx.fillStyle = carGrad;
        ctx.strokeStyle = '#0a0d10';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(carX + 2, carY + 17);
        ctx.lineTo(carX + 2, carY + 8);
        ctx.quadraticCurveTo(carX + 6, carY + 5, carX + 16, carY + 4);
        ctx.lineTo(carX + 25, carY - 7);
        ctx.lineTo(carX + 52, carY - 7);
        ctx.lineTo(carX + 61, carY + 4);
        ctx.quadraticCurveTo(carX + 74, carY + 5, carX + 76, carY + 11);
        ctx.lineTo(carX + 75, carY + 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Sloped cracked windshield & side window glass reflection
        ctx.fillStyle = '#111a24';
        ctx.beginPath();
        ctx.moveTo(carX + 27, carY - 4);
        ctx.lineTo(carX + 49, carY - 4);
        ctx.lineTo(carX + 56, carY + 4);
        ctx.lineTo(carX + 20, carY + 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 197, 232, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(carX + 28, carY - 2);
        ctx.lineTo(carX + 35, carY + 3);
        ctx.moveTo(carX + 41, carY - 2);
        ctx.lineTo(carX + 46, carY + 3);
        ctx.stroke();
        // Rust streak on fender + broken amber headlight
        ctx.fillStyle = 'rgba(130, 62, 28, 0.65)';
        ctx.beginPath();
        ctx.ellipse(carX + 64, carY + 10, 7, 2.8, 0.15, 0, Math.PI * 2);
        ctx.fill();
        // Rounded rubber tires with metallic hubcaps
        for (const wx of [carX + 16, carX + 58]) {
          ctx.fillStyle = '#111316';
          ctx.strokeStyle = '#07080a';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(wx, carY + 17, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#64748b';
          ctx.beginPath();
          ctx.arc(wx, carY + 17, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
        // Soft billowing circular smoke plumes curling from damaged hood
        for (let s = 0; s < 5; s++) {
          const sp = (now * 0.00075 + s * 0.2) % 1;
          const sx = carX + 64 + Math.sin(sp * 5.2 + s * 1.4) * (4 + sp * 7);
          const sy = carY + 2 - sp * 38;
          const sr = 4.2 + sp * 9.5;
          ctx.fillStyle = `rgba(176, 188, 198, ${(1 - sp) * 0.26})`;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        const z1X = Math.round(w * 0.25 + Math.sin(now * 0.0007) * 16);
        const z2X = Math.round(w * 0.72 + Math.cos(now * 0.00055) * 14);
        const z1Dir: CompassDirection8 = Math.cos(now * 0.0007) > 0 ? 'E' : 'W';
        const z2Dir: CompassDirection8 = Math.sin(now * 0.00055) < 0 ? 'E' : 'W';
        if (isProceduralStyle) {
          const procStyle = spriteMode as ProceduralArtStyle32;
          const zScale1 = procStyle === 'anime' ? 0.84 : procStyle === 'style_3d' ? 0.88 : 0.92;
          const zScale2 = zScale1 * 0.93;
          drawStyledCharacter32Bit(
            ctx,
            z1X,
            horizonY + 18,
            zScale1,
            {
              isZombie: true,
              skinColor: '#7d9270',
              shirtColor: '#475569',
              pantsColor: '#27303d',
              hairColor: '#1e1b22',
              compassDir: z1Dir,
              animState: 'Walking',
              walkPhase: now * 0.0055,
            },
            procStyle
          );
          drawStyledCharacter32Bit(
            ctx,
            z2X,
            horizonY + 16,
            zScale2,
            {
              isZombie: true,
              skinColor: '#819773',
              shirtColor: '#64748b',
              pantsColor: '#1e293b',
              hairColor: '#221d26',
              compassDir: z2Dir,
              animState: 'Walking',
              zombieArchetype: 'sprinter',
              walkPhase: now * 0.0052 + 2.2,
            },
            procStyle
          );
        } else {
          const drewZ1 =
            is32BitAtlas &&
            drawSpriteGenEntity(ctx, z1X, horizonY + 17, 0.92, {
              atlasId: 'zombie_walker',
              compassDir: z1Dir,
              animState: 'Walking',
              timeSec: now * 0.001,
            });
          if (!drewZ1) {
            drawAnatomicalPixelCharacter(ctx, z1X, horizonY + 17, 0.82, {
              isZombie: true,
              skinColor: '#56644d',
              shirtColor: '#374151',
              pantsColor: '#1f2937',
              hairColor: '#18181b',
              compassDir: z1Dir,
              animState: 'Walking',
              walkPhase: now * 0.0055,
            });
          }
          const drewZ2 =
            is32BitAtlas &&
            drawSpriteGenEntity(ctx, z2X, horizonY + 15, 0.86, {
              atlasId: 'zombie_sprinter',
              compassDir: z2Dir,
              animState: 'Walking',
              timeSec: now * 0.001 + 0.5,
            });
          if (!drewZ2) {
            drawAnatomicalPixelCharacter(ctx, z2X, horizonY + 15, 0.76, {
              isZombie: true,
              skinColor: '#5f6d54',
              shirtColor: '#4b5563',
              pantsColor: '#111827',
              hairColor: '#18181b',
              compassDir: z2Dir,
              animState: 'Walking',
              walkPhase: now * 0.0048 + 2.2,
            });
          }
        }

        const fireX = Math.round(w * 0.27);
        const fireY = Math.round(h * 0.84);
        const fireFlicker = Math.sin(now * 0.015) * 2.2;
        const fireSway = Math.cos(now * 0.019) * 1.8;
        const fireGlow = ctx.createRadialGradient(fireX, fireY - 12, 2, fireX, fireY - 12, 62 + fireFlicker * 2);
        fireGlow.addColorStop(0, 'rgba(249, 115, 22, 0.36)');
        fireGlow.addColorStop(0.55, 'rgba(234, 88, 12, 0.14)');
        fireGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fireGlow;
        ctx.fillRect(fireX - 66, fireY - 78, 132, 132);

        // Grounded steel fire barrel with corrugated ribs & rounded rim
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(fireX, fireY + 2, 10, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        const barrelGrad = ctx.createLinearGradient(fireX - 8, fireY - 15, fireX + 8, fireY);
        barrelGrad.addColorStop(0, '#57534e');
        barrelGrad.addColorStop(0.5, '#3b3733');
        barrelGrad.addColorStop(1, '#1c1917');
        ctx.fillStyle = barrelGrad;
        ctx.strokeStyle = '#090b0a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(fireX - 7.5, fireY - 15, 15, 16, 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#78716c';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(fireX - 7, fireY - 10);
        ctx.lineTo(fireX + 7, fireY - 10);
        ctx.moveTo(fireX - 7, fireY - 5);
        ctx.lineTo(fireX + 7, fireY - 5);
        ctx.stroke();
        // Smooth organic dancing teardrop flames (outer orange + mid gold + hot white-yellow core)
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.moveTo(fireX - 6, fireY - 14);
        ctx.quadraticCurveTo(fireX - 7 + fireSway * 0.4, fireY - 22, fireX + fireSway, fireY - 27 - fireFlicker);
        ctx.quadraticCurveTo(fireX + 7 + fireSway * 0.4, fireY - 22, fireX + 6, fireY - 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(fireX - 3.8, fireY - 14);
        ctx.quadraticCurveTo(fireX - 4, fireY - 20, fireX + fireSway * 0.65, fireY - 23 - fireFlicker * 0.6);
        ctx.quadraticCurveTo(fireX + 4, fireY - 20, fireX + 3.8, fireY - 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.ellipse(fireX + fireSway * 0.25, fireY - 16.5, 2.1, 3.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const charX = Math.round(w * (variant === 'studio' ? 0.5 : 0.52));
      const charY = Math.round(h * (variant === 'studio' ? 0.90 : 0.89));
      const ringW = Math.round(Math.min(w, h) * (variant === 'studio' ? 0.21 : 0.17));
      const ringH = Math.round(ringW * 0.36);
      ctx.beginPath();
      ctx.moveTo(charX, charY - ringH);
      ctx.lineTo(charX + ringW, charY);
      ctx.lineTo(charX, charY + ringH);
      ctx.lineTo(charX - ringW, charY);
      ctx.closePath();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.42)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Scale survivor to 72% of canvas height so head-to-boots fit cleanly without cropping.
      const animStateMap: Record<CharacterPreviewPose, string> = {
        idle: 'Idle',
        walk: 'Walking',
        run: 'Sprinting',
        attack: 'Attacking',
        shoot: 'Shooting',
        gather: 'Chopping',
        loot: 'Looting',
        heal: 'Healing',
        build: 'Building',
        reload: 'Reloading',
        hurt: 'Taking damage',
      };
      const animState = animStateMap[pose] || 'Idle';
      const walkSpeed = pose === 'run' ? 0.011 : pose === 'walk' ? 0.0075 : 0.004;
      const animCycle = (now * 0.0018) % 1;
      const targetBodyPx = Math.min(h * 0.72, w * 0.52);
      const atlasScale = Math.max(1.2, targetBodyPx / 32);
      const procScale = Math.max(1.2, targetBodyPx / 42);
      const effectiveWeaponCode =
        (pose === 'shoot' || pose === 'reload') &&
        !equippedWeaponCode.includes('pistol') &&
        !equippedWeaponCode.includes('senapan') &&
        !equippedWeaponCode.includes('shotgun') &&
        !equippedWeaponCode.includes('smg') &&
        !equippedWeaponCode.includes('sniper') &&
        !equippedWeaponCode.includes('busur')
          ? 'pistol_g2'
          : equippedWeaponCode;

      if (isProceduralStyle) {
        const procStyle = spriteMode as ProceduralArtStyle32;
        const divisor =
          procStyle === 'anime' || procStyle === 'style_32bit'
            ? 36
            : procStyle === 'style_3d'
            ? 35
            : procStyle === 'watercolor'
            ? 33
            : 31;
        const styledScale = Math.max(1.35, targetBodyPx / divisor);
        drawStyledCharacter32Bit(
          ctx,
          charX,
          charY,
          styledScale,
          {
            isZombie: false,
            isPlayer: true,
            appearance,
            gender: appearance.gender,
            skinColor: appearance.skinColor || '#f2c29b',
            shirtColor: appearance.shirtColor || '#8c2d23',
            pantsColor: appearance.pantsColor || '#252d36',
            shoesColor: appearance.shoesColor || '#1c1917',
            hairColor: appearance.hairColor || '#1c1917',
            hairStyle: appearance.hairStyle,
            faceStyle: appearance.faceStyle,
            topStyle: appearance.topStyle,
            jacketStyle: appearance.jacketStyle,
            jacketColor: appearance.jacketColor,
            pantsStyle: appearance.pantsStyle,
            shoesStyle: appearance.shoesStyle,
            backpackStyle: appearance.backpackStyle,
            backpackColor: appearance.backpackColor,
            accessory: appearance.accessory,
            armorStyle: appearance.armorStyle,
            hasArmor,
            hasHelmet,
            hasBackpack,
            compassDir,
            animState,
            walkPhase: now * walkSpeed,
            animProgress: animCycle,
            hitFlash: pose === 'hurt' && animCycle < 0.28,
            equippedWeaponCode: effectiveWeaponCode,
          },
          procStyle
        );
      } else {
        const drewHeroAtlas =
          is32BitAtlas &&
          drawSpriteGenEntity(ctx, charX, charY, atlasScale, {
            atlasId: appearance.gender === 'Wanita' ? 'survivor_female' : 'survivor_male',
            compassDir,
            animState,
            timeSec: now * 0.001,
            animProgress: animCycle,
            hitFlash: pose === 'hurt' && animCycle < 0.28,
            customPalette: {
              jacketColor: appearance.jacketColor,
              jacketStyle: appearance.jacketStyle,
              shirtColor: appearance.shirtColor,
              topStyle: appearance.topStyle,
              pantsColor: appearance.pantsColor,
              pantsStyle: appearance.pantsStyle,
              shoesColor: appearance.shoesColor,
              backpackColor: appearance.backpackColor,
              backpackStyle: appearance.backpackStyle,
              hairColor: appearance.hairColor,
              hairStyle: appearance.hairStyle,
              faceStyle: appearance.faceStyle,
              skinColor: appearance.skinColor,
              accessory: appearance.accessory,
              armorStyle: appearance.armorStyle,
              hasArmor,
              hasHelmet,
              equippedWeaponCode: effectiveWeaponCode,
            },
          });

        if (!drewHeroAtlas) {
          drawAnatomicalPixelCharacter(ctx, charX, charY, procScale, {
            isZombie: false,
            isPlayer: true,
            appearance,
            gender: appearance.gender,
            skinColor: appearance.skinColor || '#c68642',
            shirtColor: appearance.shirtColor || '#8c2d23',
            pantsColor: appearance.pantsColor || '#252d36',
            shoesColor: appearance.shoesColor || '#1c1917',
            hairColor: appearance.hairColor || '#1c1917',
            hairStyle: appearance.hairStyle,
            faceStyle: appearance.faceStyle,
            topStyle: appearance.topStyle,
            jacketStyle: appearance.jacketStyle,
            jacketColor: appearance.jacketColor,
            pantsStyle: appearance.pantsStyle,
            shoesStyle: appearance.shoesStyle,
            backpackStyle: appearance.backpackStyle,
            backpackColor: appearance.backpackColor,
            accessory: appearance.accessory,
            armorStyle: appearance.armorStyle,
            hasArmor,
            hasHelmet,
            hasBackpack,
            compassDir,
            animState,
            walkPhase: now * walkSpeed,
            animProgress: animCycle,
            hitFlash: pose === 'hurt' && animCycle < 0.28,
            equippedWeaponCode: effectiveWeaponCode,
          });
        }
      }

      // Cold-press watercolor paper grain ONLY in Watercolor style
      if (spriteMode === 'watercolor') {
        const paper = getWatercolorPaperOverlay();
        if (paper) {
          ctx.save();
          ctx.globalAlpha = 0.085;
          ctx.globalCompositeOperation = 'overlay';
          const pat = ctx.createPattern(paper, 'repeat');
          if (pat) {
            ctx.fillStyle = pat;
            ctx.fillRect(0, 0, w, h);
          }
          ctx.restore();
        }
      } else if (spriteMode === 'style_3d') {
        // Subtle 3D volumetric vignette & overhead bloom
        ctx.save();
        const vig = ctx.createRadialGradient(w * 0.5, h * 0.52, h * 0.25, w * 0.5, h * 0.52, w * 0.72);
        vig.addColorStop(0, 'rgba(255,255,255,0)');
        vig.addColorStop(1, 'rgba(6, 12, 24, 0.26)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      const emberCount = variant === 'studio' ? 6 : 16;
      for (let e = 0; e < emberCount; e++) {
        const ex = (e * 43 + now * (0.012 + (e % 3) * 0.005)) % w;
        const ey = h - ((e * 31 + now * (0.015 + (e % 4) * 0.004)) % h);
        ctx.fillStyle =
          spriteMode === 'chibi'
            ? e % 3 === 0
              ? 'rgba(254, 240, 138, 0.72)'
              : 'rgba(255, 255, 255, 0.45)'
            : spriteMode === 'anime'
            ? e % 3 === 0
              ? 'rgba(125, 211, 252, 0.7)'
              : 'rgba(253, 224, 71, 0.45)'
            : e % 4 === 0
            ? '#ea580c'
            : 'rgba(220, 224, 218, 0.35)';
        ctx.fillRect(Math.round(ex), Math.round(ey), e % 4 === 0 ? 2 : 1, e % 4 === 0 ? 2 : 1);
      }

      if (!disposed) {
        frameId = requestAnimationFrame(render);
      }
    };

    frameId = requestAnimationFrame(render);
    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
    };
  }, [
    appearance,
    equippedWeaponCode,
    hasArmor,
    hasHelmet,
    hasBackpack,
    compassDir,
    pose,
    variant,
    artStyleOverride,
  ]);

  const activePreviewStyle = artStyleOverride || getSpriteAtlasMode();
  const isSmoothPreview = activePreviewStyle !== 'custom_pixel';
  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      data-testid="pixel-character-preview-canvas"
      data-art-style={activePreviewStyle}
      className={`block w-full h-auto rounded border border-[#2a322d] ${className}`}
      style={{ imageRendering: isSmoothPreview ? 'auto' : 'pixelated' }}
    />
  );
};
