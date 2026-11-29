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
        spriteMode === 'chibi' ||
        spriteMode === 'anime' ||
        spriteMode === 'watercolor' ||
        spriteMode === 'style_3d';
      const is32BitAtlas = spriteMode === 'style_32bit' || spriteMode === 'atlas_hd';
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
      } else if (is32BitAtlas) {
        // DEFAULT 32-Bit HD-2D Survival Twilight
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

        const skyline = [
          [4, 42, 26],
          [28, 58, 22],
          [52, 34, 28],
          [84, 50, 22],
          [112, 28, 20],
          [w - 118, 38, 24],
          [w - 92, 62, 28],
          [w - 60, 40, 26],
          [w - 30, 52, 26],
        ];
        for (const [bx, bh, bw] of skyline) {
          fillPixelRect(ctx, bx, horizonY - bh, bw, bh, '#0f1314', '#080a0b');
          ctx.fillStyle = '#1c1518';
          ctx.fillRect(bx + 5, horizonY - bh, 6, 5);
          ctx.fillRect(bx + bw - 9, horizonY - bh + 2, 5, 4);
          ctx.fillStyle = '#472914';
          ctx.fillRect(bx + 5, horizonY - bh + 11, 3, 3);
          ctx.fillRect(bx + 12, horizonY - bh + 19, 3, 3);
        }

        const mastX = Math.round(w * 0.68);
        ctx.fillStyle = '#161b1d';
        ctx.fillRect(mastX, horizonY - 68, 2, 68);
        ctx.fillRect(mastX - 5, horizonY - 56, 12, 1);
        ctx.fillRect(mastX - 3, horizonY - 44, 8, 1);
        if (Math.sin(now * 0.004) > 0.25) {
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(mastX, horizonY - 70, 2, 2);
        }
      }

      ctx.fillStyle = '#141916';
      ctx.fillRect(0, horizonY, w, h - horizonY);
      ctx.fillStyle = '#1d2420';
      ctx.fillRect(0, horizonY, w, 9);

      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 1;
      for (let gx = -h; gx < w + h; gx += 24) {
        ctx.beginPath();
        ctx.moveTo(gx, horizonY);
        ctx.lineTo(gx - 42, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx, horizonY);
        ctx.lineTo(gx + 42, h);
        ctx.stroke();
      }

      if (variant === 'diorama') {
        fillPixelRect(ctx, 6, horizonY - 34, 58, 54, '#2c2723', '#090b0a');
        fillPixelRect(ctx, 10, horizonY - 30, 50, 9, '#5e1a1a', '#090b0a');
        fillPixelRect(ctx, 14, horizonY - 16, 18, 20, '#0f1214', '#090b0a');
        fillPixelRect(ctx, 15, horizonY - 12, 16, 3, '#6b4222');
        fillPixelRect(ctx, 14, horizonY - 4, 18, 3, '#57341a');
        fillPixelRect(ctx, 12, horizonY + 18, 8, 4, '#3a3a37', '#090b0a');
        fillPixelRect(ctx, 50, horizonY + 16, 6, 4, '#2f322e', '#090b0a');

        const carX = w - 82;
        const carY = horizonY + 10;
        fillPixelRect(ctx, carX + 4, carY + 17, 64, 5, 'rgba(0,0,0,0.45)');
        fillPixelRect(ctx, carX, carY + 5, 66, 13, '#2d3742', '#090b0a');
        fillPixelRect(ctx, carX + 10, carY - 6, 30, 11, '#3b4856', '#090b0a');
        fillPixelRect(ctx, carX + 14, carY - 4, 16, 6, '#111820');
        ctx.fillStyle = '#6b341b';
        ctx.fillRect(carX + 4, carY + 10, 12, 4);
        ctx.fillRect(carX + 44, carY + 8, 14, 5);
        fillPixelRect(ctx, carX + 9, carY + 14, 10, 8, '#141517', '#090b0a');
        fillPixelRect(ctx, carX + 47, carY + 14, 10, 8, '#141517', '#090b0a');
        ctx.fillStyle = '#475569';
        ctx.fillRect(carX + 12, carY + 17, 4, 3);
        ctx.fillRect(carX + 50, carY + 17, 4, 3);

        for (let s = 0; s < 4; s++) {
          const phase = (now * 0.0009 + s * 0.25) % 1;
          const sx = carX + 52 + Math.sin(phase * 5 + s) * 5;
          const sy = carY - 1 - phase * 34;
          ctx.fillStyle = `rgba(148, 158, 168, ${(1 - phase) * 0.34})`;
          ctx.fillRect(
            Math.round(sx),
            Math.round(sy),
            Math.round(5 + phase * 8),
            Math.round(4 + phase * 5)
          );
        }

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
        const fireFlicker = Math.sin(now * 0.015) * 2;
        const fireGlow = ctx.createRadialGradient(fireX, fireY - 10, 2, fireX, fireY - 10, 48 + fireFlicker);
        fireGlow.addColorStop(0, 'rgba(234, 88, 12, 0.32)');
        fireGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = fireGlow;
        ctx.fillRect(fireX - 52, fireY - 60, 104, 104);

        fillPixelRect(ctx, fireX - 7, fireY - 14, 14, 15, '#3b3936', '#090b0a');
        ctx.fillStyle = '#57534e';
        ctx.fillRect(fireX - 6, fireY - 10, 12, 1);
        ctx.fillRect(fireX - 6, fireY - 5, 12, 1);
        fillPixelRect(ctx, fireX - 5, fireY - 22 - fireFlicker * 0.6, 10, 9 + fireFlicker * 0.6, '#ea580c');
        fillPixelRect(ctx, fireX - 3, fireY - 19 - fireFlicker * 0.4, 6, 6, '#facc15');
        fillPixelRect(ctx, fireX - 1, fireY - 17, 2, 3, '#fef9c3');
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
        run: 'Running',
        attack: 'Attacking',
        shoot: 'Shooting',
        gather: 'Gathering',
        hurt: 'Taking damage',
      };
      const animState = animStateMap[pose] || 'Idle';
      const walkSpeed = pose === 'run' ? 0.011 : pose === 'walk' ? 0.0075 : 0.004;
      const animCycle = (now * 0.0018) % 1;
      const targetBodyPx = Math.min(h * 0.72, w * 0.52);
      const atlasScale = Math.max(1.2, targetBodyPx / 32);
      const procScale = Math.max(1.2, targetBodyPx / 42);
      const effectiveWeaponCode =
        pose === 'shoot' &&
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
          procStyle === 'anime'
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
