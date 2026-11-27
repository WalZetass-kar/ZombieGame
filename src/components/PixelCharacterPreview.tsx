import React, { useEffect, useRef } from 'react';
import { drawAnatomicalPixelCharacter } from '../game/pixelCharacterRenderer';
import { fillPixelRect } from '../game/pixel2dRenderer';
import {
  drawSpriteGenEntity,
  getSpriteAtlasMode,
  preloadCoreSpriteAtlases,
} from '../game/spriteAtlasLoader';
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
}

/**
 * Pure 2D Isometric Pixel Art Animated Full-Body Character Preview for AFTERFALL.
 * Renders an atmospheric post-apocalyptic survival diorama (ruined buildings,
 * wrecked vehicle with smoke, barrel fire, distant wandering zombies, drifting ash)
 * behind the player's anatomically proportioned pixel-art survivor.
 */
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
      ctx.imageSmoothingEnabled = false;

      // 1. Apocalyptic Overcast Ash Sky (AFTERFALL dark survival bands — restrained, atmospheric)
      const skyBands =
        variant === 'studio'
          ? ['#0b0d0d', '#101413', '#151a18', '#1b201d']
          : ['#090b0d', '#111318', '#1c1518', '#2a1819', '#3a1d1c'];
      const horizonY = Math.round(h * (variant === 'studio' ? 0.64 : 0.56));
      const bandH = Math.ceil(horizonY / skyBands.length);
      skyBands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bandH, w, bandH + 1);
      });

      if (variant === 'diorama') {
        // Hazy Crimson-Rust Moon / Overcast Glare
        fillPixelRect(ctx, w - 48, 14, 16, 16, '#641717');
        fillPixelRect(ctx, w - 46, 16, 12, 12, '#991b1b');
        fillPixelRect(ctx, w - 44, 18, 5, 4, '#dc2626');

        // 2. Distant Ruined Post-Apocalyptic City Skyline Silhouettes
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
          // Jagged collapsed roof notch
          ctx.fillStyle = '#1c1518';
          ctx.fillRect(bx + 5, horizonY - bh, 6, 5);
          ctx.fillRect(bx + bw - 9, horizonY - bh + 2, 5, 4);
          // Occasional amber/broken window
          ctx.fillStyle = '#472914';
          ctx.fillRect(bx + 5, horizonY - bh + 11, 3, 3);
          ctx.fillRect(bx + 12, horizonY - bh + 19, 3, 3);
        }

        // Distant radio antenna mast with slow status blink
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

      // 3. Cracked Asphalt & Survival Ground Plane
      ctx.fillStyle = '#141916';
      ctx.fillRect(0, horizonY, w, h - horizonY);
      ctx.fillStyle = '#1d2420';
      ctx.fillRect(0, horizonY, w, 9);

      // Isometric Cracked Road Tiles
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
        // 4. Left Foreground Ruined Barricaded Building Wall
        fillPixelRect(ctx, 6, horizonY - 34, 58, 54, '#2c2723', '#090b0a');
        fillPixelRect(ctx, 10, horizonY - 30, 50, 9, '#5e1a1a', '#090b0a'); // Weathered rusted awning
        fillPixelRect(ctx, 14, horizonY - 16, 18, 20, '#0f1214', '#090b0a'); // Shattered window frame
        fillPixelRect(ctx, 15, horizonY - 12, 16, 3, '#6b4222'); // Barricade plank 1
        fillPixelRect(ctx, 14, horizonY - 4, 18, 3, '#57341a'); // Barricade plank 2
        // Concrete debris chunks
        fillPixelRect(ctx, 12, horizonY + 18, 8, 4, '#3a3a37', '#090b0a');
        fillPixelRect(ctx, 50, horizonY + 16, 6, 4, '#2f322e', '#090b0a');

        // 5. Right Foreground Abandoned Wrecked Truck + Rising Pixel Smoke
        const carX = w - 82;
        const carY = horizonY + 10;
        fillPixelRect(ctx, carX + 4, carY + 17, 64, 5, 'rgba(0,0,0,0.45)');
        fillPixelRect(ctx, carX, carY + 5, 66, 13, '#2d3742', '#090b0a');
        fillPixelRect(ctx, carX + 10, carY - 6, 30, 11, '#3b4856', '#090b0a');
        fillPixelRect(ctx, carX + 14, carY - 4, 16, 6, '#111820'); // Shattered glass
        // Rust patches
        ctx.fillStyle = '#6b341b';
        ctx.fillRect(carX + 4, carY + 10, 12, 4);
        ctx.fillRect(carX + 44, carY + 8, 14, 5);
        // Wheels
        fillPixelRect(ctx, carX + 9, carY + 14, 10, 8, '#141517', '#090b0a');
        fillPixelRect(ctx, carX + 47, carY + 14, 10, 8, '#141517', '#090b0a');
        ctx.fillStyle = '#475569';
        ctx.fillRect(carX + 12, carY + 17, 4, 3);
        ctx.fillRect(carX + 50, carY + 17, 4, 3);

        // Rising smoke puffs from ruined engine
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

        // 6. Distant Shambling Zombies (Sprite-Gen Atlas HD with procedural fallback)
        const z1X = Math.round(w * 0.25 + Math.sin(now * 0.0007) * 16);
        const z2X = Math.round(w * 0.72 + Math.cos(now * 0.00055) * 14);
        const z1Dir: CompassDirection8 = Math.cos(now * 0.0007) > 0 ? 'E' : 'W';
        const z2Dir: CompassDirection8 = Math.sin(now * 0.00055) < 0 ? 'E' : 'W';
        const useAtlasDiorama = getSpriteAtlasMode() === 'atlas_hd';
        const drewZ1 =
          useAtlasDiorama &&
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
          useAtlasDiorama &&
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

        // 7. Burning Metal Barrel on Left-Center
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

      // 8. Isometric Tactical Stand Ring under Survivor (Framed cleanly so FULL BODY Head-to-Boots fits 100%!)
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

      // 9. Full-Body HD Pixel Art Survivor (Mathematically scaled to 68% of canvas height -> Head to Boots ALWAYS visible!)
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

      // Render crisp Sprite-Gen HD Survivor WITH live custom palette recoloring (jacket/pants/backpack/hair)
      // AND live equipped weapon overlay across Main Menu, Character Studio, Shop Preview & Squad Lobby!
      const drewHeroAtlas =
        getSpriteAtlasMode() === 'atlas_hd' &&
        drawSpriteGenEntity(ctx, charX, charY, atlasScale, {
          atlasId: appearance.gender === 'Wanita' ? 'survivor_female' : 'survivor_male',
          compassDir,
          animState,
          timeSec: now * 0.001,
          animProgress: animCycle,
          hitFlash: pose === 'hurt' && animCycle < 0.28,
          customPalette: {
            jacketColor: appearance.jacketColor,
            shirtColor: appearance.shirtColor,
            pantsColor: appearance.pantsColor,
            backpackColor: appearance.backpackColor,
            hairColor: appearance.hairColor,
            skinColor: appearance.skinColor,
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

      // 10. Subtle Drifting Ash & Sparks
      const emberCount = variant === 'studio' ? 6 : 16;
      for (let e = 0; e < emberCount; e++) {
        const ex = (e * 43 + now * (0.012 + (e % 3) * 0.005)) % w;
        const ey = h - ((e * 31 + now * (0.015 + (e % 4) * 0.004)) % h);
        ctx.fillStyle = e % 4 === 0 ? '#ea580c' : 'rgba(220, 224, 218, 0.35)';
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
  }, [appearance, equippedWeaponCode, hasArmor, hasHelmet, hasBackpack, compassDir, pose, variant]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      data-testid="pixel-character-preview-canvas"
      className={`block w-full h-auto rounded border border-[#2a322d] ${className}`}
      style={{ imageRendering: 'pixelated' }}
    />
  );
};
