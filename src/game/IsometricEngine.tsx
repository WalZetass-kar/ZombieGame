import React, { useEffect, useRef } from 'react';
import { INDONESIAN_ITEMS } from './itemsData';
import {
  FloatingCombatText2D,
  isoPixelToWorld,
  PixelParticle2D,
  renderPixel2DWorld,
} from './pixel2dRenderer';
import { evaluateQuestAction } from './questsData';
import {
  addMaterialToInventory,
  appendSurvivalLog,
  applySkillGain,
  applyZombieBuildingDamage,
  calculateInventoryWeight,
  calculatePixelBufferDimensions,
  calculatePlayerMovementSpeed,
  checkBuildingCollision,
  clamp,
  detectActiveMarkasRoom,
  detectActiveMarkasRoomId,
  getChunkCoords,
  getCompassDirection8,
  isPlayerSheltered,
  resolvePlayerAttack,
  rollRandomScavengeMaterials,
  spawnSiegeZombieWave,
  stepCharacterAttributes,
  stepNPCAI,
  stepZombieAI,
} from './rules';
import { soundEngine } from './sound';
import {
  BaseSiegeState,
  CharacterAppearance,
  CharacterAttributes,
  CharacterSkills,
  CompassDirection8,
  DynamicWorldEvent,
  FarmingPlotState,
  GameShellState,
  GraphicsPreset,
  InventoryItemInstance,
  MarkasRoomId,
  MarkasRoomType,
  NPCInstance,
  PixelResolutionMode,
  PlayerAnimationState,
  PlayerStructure,
  QuestDefinition,
  QuestObjectiveTrigger,
  RemotePlayerState,
  SkillNotificationEvent,
  SurvivalLogCategory,
  SurvivalLogEntry,
  VehicleInstance,
  WeatherType,
  WorldBuilding,
  WorldContainer,
  ZombieInstance,
} from './types';
import { generateChunkLootContainer } from './worldGen';

export interface SimulationSharedState {
  gameState: GameShellState;
  playerX: number;
  playerZ: number;
  playerRotation: number;
  compassDir: CompassDirection8;
  animState: PlayerAnimationState;
  flashlightOn: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  drivingVehicleId: string | null;
  cameraZoom: number;
  timeOfDay: number; // 0..24
  dayCount: number;
  weather: WeatherType;
  graphicsPreset: GraphicsPreset;
  pixelResolutionMode: PixelResolutionMode;
  appearance: CharacterAppearance;
  attributes: CharacterAttributes;
  skills: CharacterSkills;
  skillNotifications: SkillNotificationEvent[];
  survivalLog: SurvivalLogEntry[];
  quests: QuestDefinition[];
  dynamicEvents: DynamicWorldEvent[];
  npcs: NPCInstance[];
  reputation: number;
  npcRescuedCount: number;
  inventory: InventoryItemInstance[];
  buildings: WorldBuilding[];
  containers: WorldContainer[];
  structures: PlayerStructure[];
  farmingPlots: FarmingPlotState[];
  vehicles: VehicleInstance[];
  zombies: ZombieInstance[];
  remotePlayers: Record<string, RemotePlayerState>;
  discoveredChunks: Set<string>;
  survivalSeconds: number;
  zombieKills: number;
  itemsLootedCount: number;
  nearbyContainerId: string | null;
  nearbyVehicleId: string | null;
  nearbyBuildingDoorId: string | null;
  nearbyNpcId: string | null;
  interactionPrompt: string | null;
  activeMarkasRoom?: MarkasRoomType | null;
  activeMarkasRoomId?: MarkasRoomId | null;
  selectedBuildingId?: string | null;
  baseSiegeState?: BaseSiegeState;
  mobileInput: { dx: number; dz: number; sprinting: boolean };
}

export function recordSurvivalLog(
  sim: SimulationSharedState,
  text: string,
  category: SurvivalLogCategory
): void {
  sim.survivalLog = appendSurvivalLog(
    sim.survivalLog || [],
    text,
    category,
    sim.timeOfDay,
    sim.dayCount
  );
}

export function triggerCharacterSkillGain(
  sim: SimulationSharedState,
  skillName: keyof CharacterSkills,
  delta: number,
  actionLabel: string
): SkillNotificationEvent {
  const { updatedSkills, event } = applySkillGain(sim.skills, skillName, delta, actionLabel);
  sim.skills = updatedSkills;
  sim.skillNotifications = [event, ...(sim.skillNotifications || [])].slice(0, 6);
  soundEngine.playSkillLevelUp(event.isWholeLevelUp);
  if (event.isWholeLevelUp) {
    recordSurvivalLog(
      sim,
      `Level Up Skill ${skillName} mencapai LVL ${Math.floor(event.newValue)} (${actionLabel})`,
      'skill'
    );
  }
  return event;
}

export function triggerQuestAction(
  sim: SimulationSharedState,
  trigger: QuestObjectiveTrigger,
  targetKey: string,
  amount = 1
): void {
  if (!sim.quests || sim.quests.length === 0) return;
  const res = evaluateQuestAction(sim.quests, trigger, targetKey, amount);
  if (res.progressedTitles.length === 0 && res.completedQuests.length === 0) return;
  sim.quests = res.updatedQuests;

  for (const title of res.progressedTitles) {
    recordSurvivalLog(sim, `Progres Misi Diperbarui: ${title}`, 'quest');
  }

  for (const q of res.completedQuests) {
    recordSurvivalLog(sim, `Misi Selesai: ${q.title}! Hadiah diterima.`, 'quest');
    soundEngine.playSkillLevelUp(true);
    sim.reputation = (sim.reputation || 50) + q.reward.reputationDelta;
    triggerCharacterSkillGain(
      sim,
      q.reward.xpSkill,
      q.reward.xpAmount,
      `Hadiah ${q.code}`
    );
    for (const rewardItem of q.reward.items) {
      const existing = sim.inventory.find((i) => i.itemCode === rewardItem.itemCode);
      if (existing) {
        existing.quantity += rewardItem.quantity;
      } else {
        sim.inventory.push({
          id: `reward_${q.id}_${rewardItem.itemCode}_${Date.now()}`,
          itemCode: rewardItem.itemCode,
          quantity: rewardItem.quantity,
          slotIndex: sim.inventory.length,
          durability: 100,
          isEquipped: false,
        });
      }
    }
  }
}

interface IsometricEngineProps {
  simRef: React.MutableRefObject<SimulationSharedState>;
  onHudTick: () => void;
  onOpenContainer: (containerId: string) => void;
  onOpenNpc?: (npcId: string) => void;
  onOpenMarkasUpgrade?: (room: MarkasRoomType) => void;
  onGameOver: () => void;
  onBroadcastMove?: (payload: {
    x: number;
    z: number;
    rotation: number;
    animState: PlayerAnimationState;
    health: number;
    equippedItemCode: string;
  }) => void;
  actionTriggerRef: React.MutableRefObject<{
    attack: boolean;
    interact: boolean;
    toggleFlashlight: boolean;
    reload: boolean;
  }>;
}

export const IsometricEngine: React.FC<IsometricEngineProps> = ({
  simRef,
  onHudTick,
  onOpenContainer,
  onOpenNpc,
  onOpenMarkasUpgrade,
  onGameOver,
  onBroadcastMove,
  actionTriggerRef,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const callbacksRef = useRef({
    onHudTick,
    onOpenContainer,
    onOpenNpc,
    onOpenMarkasUpgrade,
    onGameOver,
    onBroadcastMove,
  });
  callbacksRef.current = {
    onHudTick,
    onOpenContainer,
    onOpenNpc,
    onOpenMarkasUpgrade,
    onGameOver,
    onBroadcastMove,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialW = container.clientWidth || window.innerWidth;
    const initialH = container.clientHeight || window.innerHeight;
    let currentPixelMode: PixelResolutionMode =
      simRef.current.pixelResolutionMode || 'PIXEL_2D_STD';
    const initialBuffer = calculatePixelBufferDimensions(initialW, initialH, currentPixelMode);
    let currentBufferW = initialBuffer.bufferWidth;
    let currentBufferH = initialBuffer.bufferHeight;

    // Pure 2D Isometric Pixel Art Canvas
    const pixel2dCanvas = document.createElement('canvas');
    pixel2dCanvas.width = currentBufferW;
    pixel2dCanvas.height = currentBufferH;
    pixel2dCanvas.dataset.testid = 'pixel-2d-canvas';
    pixel2dCanvas.dataset.pixelMode = currentPixelMode;
    pixel2dCanvas.dataset.pixelBuffer = `${currentBufferW}x${currentBufferH}`;
    pixel2dCanvas.style.width = '100%';
    pixel2dCanvas.style.height = '100%';
    pixel2dCanvas.style.display = 'block';
    pixel2dCanvas.style.imageRendering = initialBuffer.isPixel2D ? 'pixelated' : 'auto';
    container.innerHTML = '';
    container.appendChild(pixel2dCanvas);

    const ctx = pixel2dCanvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    const canvasCtx: CanvasRenderingContext2D = ctx;
    canvasCtx.imageSmoothingEnabled = false;

    // 2D Pixel Particle & Floating Text Pools
    const particles: PixelParticle2D[] = [];
    const floatingTexts: FloatingCombatText2D[] = [];

    function spawnPixelBurst(
      x: number,
      y: number,
      z: number,
      color: string,
      count: number
    ): void {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.2 + Math.random() * 3.8;
        particles.push({
          x,
          y,
          z,
          vx: Math.cos(angle) * speed,
          vy: 1.5 + Math.random() * 2.5,
          vz: Math.sin(angle) * speed,
          color,
          size: 1.2 + Math.random() * 0.8,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
        });
      }
      if (particles.length > 140) {
        particles.splice(0, particles.length - 140);
      }
    }

    function spawnFloatingText(x: number, y: number, z: number, text: string, color: string): void {
      floatingTexts.push({ x, y, z, text, color, life: 0.75 });
      if (floatingTexts.length > 24) {
        floatingTexts.shift();
      }
    }

    // Input Tracking
    const keysHeld = new Set<string>();
    let pointerWorldX = simRef.current.playerX;
    let pointerWorldZ = simRef.current.playerZ + 2;
    let camX = simRef.current.playerX;
    let camZ = simRef.current.playerZ;

    const isTextInputFocused = () => {
      const el = document.activeElement;
      return (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTextInputFocused()) return;
      keysHeld.add(e.code);

      const sim = simRef.current;
      if (sim.gameState !== 'playing') return;

      if (e.code === 'KeyC') {
        sim.isCrouching = !sim.isCrouching;
      } else if (e.code === 'KeyF') {
        actionTriggerRef.current.toggleFlashlight = true;
      } else if (e.code === 'KeyE') {
        actionTriggerRef.current.interact = true;
      } else if (e.code === 'KeyR') {
        actionTriggerRef.current.reload = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        actionTriggerRef.current.attack = true;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysHeld.delete(e.code);
    };

    const handleBlur = () => {
      keysHeld.clear();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = pixel2dCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = ((e.clientX - rect.left) / rect.width) * currentBufferW;
      const py = ((e.clientY - rect.top) / rect.height) * currentBufferH;
      const worldPt = isoPixelToWorld(
        px,
        py,
        camX,
        camZ,
        currentBufferW,
        currentBufferH,
        simRef.current.cameraZoom || 1.0
      );
      pointerWorldX = worldPt.wx;
      pointerWorldZ = worldPt.wz;

      if (
        simRef.current.gameState === 'playing' &&
        !simRef.current.drivingVehicleId &&
        keysHeld.size === 0
      ) {
        const aimAngle = Math.atan2(
          pointerWorldX - simRef.current.playerX,
          pointerWorldZ - simRef.current.playerZ
        );
        simRef.current.playerRotation = aimAngle;
        simRef.current.compassDir = getCompassDirection8(aimAngle);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button === 0 && simRef.current.gameState === 'playing') {
        handlePointerMove(e);
        const sim = simRef.current;
        const clickedBuilding = sim.buildings.find(
          (b) =>
            Math.abs(pointerWorldX - b.x) <= b.width / 2 + 0.45 &&
            Math.abs(pointerWorldZ - b.z) <= b.depth / 2 + 0.45
        );
        if (clickedBuilding) {
          sim.selectedBuildingId =
            sim.selectedBuildingId === clickedBuilding.id ? null : clickedBuilding.id;
          callbacksRef.current.onHudTick();
        }
        actionTriggerRef.current.attack = true;
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (simRef.current.gameState !== 'playing') return;
      simRef.current.cameraZoom = clamp(simRef.current.cameraZoom - e.deltaY * 0.001, 0.65, 1.85);
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const activeMode = simRef.current.pixelResolutionMode || 'PIXEL_2D_STD';
      const dims = calculatePixelBufferDimensions(w, h, activeMode);
      currentPixelMode = activeMode;
      currentBufferW = dims.bufferWidth;
      currentBufferH = dims.bufferHeight;
      pixel2dCanvas.width = currentBufferW;
      pixel2dCanvas.height = currentBufferH;
      pixel2dCanvas.style.imageRendering = dims.isPixel2D ? 'pixelated' : 'auto';
      pixel2dCanvas.dataset.pixelMode = currentPixelMode;
      pixel2dCanvas.dataset.pixelBuffer = `${currentBufferW}x${currentBufferH}`;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('resize', handleResize);
    pixel2dCanvas.addEventListener('pointermove', handlePointerMove);
    pixel2dCanvas.addEventListener('pointerdown', handlePointerDown);
    pixel2dCanvas.addEventListener('wheel', handleWheel, { passive: true });

    let frameId = 0;
    let lastTime = performance.now();
    let hudSyncAccumulator = 0;
    let mpBroadcastAccumulator = 0;
    let attackCooldownTimer = 0;
    let hitstopTimer = 0;
    let cameraTrauma = 0;
    let footstepAccumulator = 0;
    let walkCycleDistance = 0;
    let sprintSkillAccum = 0;
    let sneakSkillAccum = 0;
    let frameCounter = 0;
    let turretCooldownTimer = 0;
    let latestSoundEvent: { x: number; z: number; radius: number; ttl: number } | null = null;
    const enteredBuildings = new Set<string>();

    // Visual Weather Overlay System particle pools (driven by simRef.current.weather)
    interface WeatherRainParticle {
      x: number;
      y: number;
      len: number;
      speed: number;
      thickness: number;
      alpha: number;
    }
    interface WeatherSplashParticle {
      x: number;
      y: number;
      radius: number;
      maxRadius: number;
      life: number;
      maxLife: number;
    }
    interface WeatherFogCloud {
      x: number;
      y: number;
      w: number;
      h: number;
      speed: number;
      alpha: number;
      phase: number;
    }

    const rainDrops: WeatherRainParticle[] = Array.from({ length: 180 }, (_, idx) => ({
      x: ((idx * 97) % 1000) / 1000,
      y: ((idx * 173) % 1000) / 1000,
      len: 10 + (idx % 12),
      speed: 0.75 + (idx % 7) * 0.14,
      thickness: idx % 4 === 0 ? 2 : 1,
      alpha: 0.28 + (idx % 5) * 0.08,
    }));

    const rainSplashes: WeatherSplashParticle[] = [];

    const fogClouds: WeatherFogCloud[] = Array.from({ length: 18 }, (_, idx) => ({
      x: ((idx * 137) % 1000) / 1000,
      y: ((idx * 61) % 1000) / 1000,
      w: 0.35 + (idx % 5) * 0.12,
      h: 0.16 + (idx % 4) * 0.06,
      speed: (idx % 2 === 0 ? 1 : -1) * (0.015 + (idx % 4) * 0.008),
      alpha: 0.14 + (idx % 4) * 0.05,
      phase: idx * 0.7,
    }));

    let lightningFlashAlpha = 0;
    let lightningCooldown = 3.5;

    function renderWeatherOverlaySystem(
      ctx2d: CanvasRenderingContext2D,
      weatherState: WeatherType,
      dtSec: number,
      bufW: number,
      bufH: number,
      nowMs: number
    ) {
      pixel2dCanvas.dataset.weatherOverlay = weatherState;
      ctx2d.save();

      if (weatherState === 'Hujan' || weatherState === 'Badai') {
        const isStorm = weatherState === 'Badai';
        const activeDrops = isStorm ? rainDrops.length : Math.floor(rainDrops.length * 0.65);
        const windX = isStorm ? -0.36 : -0.16;
        const speedMult = isStorm ? 1.55 : 1.05;

        // Tropical monsoon color cast
        ctx2d.fillStyle = isStorm ? 'rgba(10, 16, 28, 0.28)' : 'rgba(18, 28, 42, 0.16)';
        ctx2d.fillRect(0, 0, bufW, bufH);

        // Step & draw diagonal tropical pixel rain streaks
        for (let i = 0; i < activeDrops; i++) {
          const drop = rainDrops[i];
          drop.y += drop.speed * speedMult * dtSec;
          drop.x += windX * drop.speed * dtSec;

          if (drop.y > 1.05) {
            drop.y = -0.05;
            drop.x = Math.random();
            if (rainSplashes.length < (isStorm ? 75 : 42)) {
              rainSplashes.push({
                x: Math.random() * bufW,
                y: (0.15 + Math.random() * 0.82) * bufH,
                radius: 1,
                maxRadius: isStorm ? 6 : 4,
                life: 0.24,
                maxLife: 0.24,
              });
            }
          }
          if (drop.x < -0.05) drop.x += 1.1;
          if (drop.x > 1.05) drop.x -= 1.1;

          const sx = Math.round(drop.x * bufW);
          const sy = Math.round(drop.y * bufH);
          const len = isStorm ? Math.round(drop.len * 1.35) : drop.len;
          const dx = Math.round(len * windX);

          ctx2d.strokeStyle = isStorm
            ? `rgba(186, 230, 253, ${(drop.alpha + 0.15).toFixed(2)})`
            : `rgba(148, 210, 248, ${drop.alpha.toFixed(2)})`;
          ctx2d.lineWidth = drop.thickness;
          ctx2d.beginPath();
          ctx2d.moveTo(sx, sy);
          ctx2d.lineTo(sx + dx, sy + len);
          ctx2d.stroke();
        }

        // Step & draw ground raindrop splash ripples
        for (let i = rainSplashes.length - 1; i >= 0; i--) {
          const sp = rainSplashes[i];
          sp.life -= dtSec;
          if (sp.life <= 0) {
            rainSplashes.splice(i, 1);
            continue;
          }
          const progress = 1 - sp.life / sp.maxLife;
          const r = 1 + progress * sp.maxRadius;
          const alpha = (1 - progress) * (isStorm ? 0.55 : 0.38);
          ctx2d.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
          ctx2d.lineWidth = 1;
          ctx2d.beginPath();
          ctx2d.ellipse(Math.round(sp.x), Math.round(sp.y), r, r * 0.45, 0, 0, Math.PI * 2);
          ctx2d.stroke();
        }

        // Storm mist & lightning flashes during 'Badai'
        if (isStorm) {
          for (let i = 0; i < 8; i++) {
            const fc = fogClouds[i];
            fc.x += fc.speed * 2.4 * dtSec;
            if (fc.x > 1.3) fc.x = -0.4;
            if (fc.x < -0.4) fc.x = 1.3;
            const cx = fc.x * bufW;
            const cy = fc.y * bufH;
            const rw = fc.w * bufW;
            const rh = fc.h * bufH;
            const grad = ctx2d.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rw, rh));
            grad.addColorStop(0, 'rgba(148, 163, 184, 0.16)');
            grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
            ctx2d.fillStyle = grad;
            ctx2d.fillRect(cx - rw, cy - rh, rw * 2, rh * 2);
          }

          lightningCooldown -= dtSec;
          if (lightningCooldown <= 0) {
            lightningFlashAlpha = 0.72;
            lightningCooldown = 4.2 + Math.random() * 6.5;
          }
          if (lightningFlashAlpha > 0) {
            ctx2d.fillStyle = `rgba(224, 242, 254, ${lightningFlashAlpha.toFixed(2)})`;
            ctx2d.fillRect(0, 0, bufW, bufH);
            lightningFlashAlpha = Math.max(0, lightningFlashAlpha - dtSec * 2.8);
          }
        }
      } else if (weatherState === 'Kabut') {
        // Heavy tropical morning/swamp fog overlay system with clear center visibility cone
        ctx2d.fillStyle = 'rgba(203, 213, 225, 0.11)';
        ctx2d.fillRect(0, 0, bufW, bufH);

        for (let i = 0; i < fogClouds.length; i++) {
          const fc = fogClouds[i];
          fc.x += fc.speed * dtSec;
          if (fc.x > 1.35) fc.x = -0.45;
          if (fc.x < -0.45) fc.x = 1.35;

          const cx = fc.x * bufW;
          const cy = (fc.y + Math.sin(nowMs * 0.0007 + fc.phase) * 0.03) * bufH;
          const rw = fc.w * bufW * 1.15;
          const rh = fc.h * bufH * 1.1;

          const grad = ctx2d.createRadialGradient(cx, cy, 8, cx, cy, Math.max(rw, rh));
          grad.addColorStop(0, `rgba(226, 232, 240, ${(fc.alpha * 0.72).toFixed(2)})`);
          grad.addColorStop(0.55, `rgba(203, 213, 225, ${(fc.alpha * 0.42).toFixed(2)})`);
          grad.addColorStop(1, 'rgba(203, 213, 225, 0)');
          ctx2d.fillStyle = grad;
          ctx2d.fillRect(cx - rw, cy - rh, rw * 2, rh * 2);
        }

        // Edge fog vignette for authentic survival visibility pressure while keeping player center sharp
        const edgeGrad = ctx2d.createRadialGradient(
          bufW * 0.5,
          bufH * 0.5,
          Math.min(bufW, bufH) * 0.34,
          bufW * 0.5,
          bufH * 0.5,
          Math.max(bufW, bufH) * 0.72
        );
        edgeGrad.addColorStop(0, 'rgba(226, 232, 240, 0)');
        edgeGrad.addColorStop(1, 'rgba(148, 163, 184, 0.45)');
        ctx2d.fillStyle = edgeGrad;
        ctx2d.fillRect(0, 0, bufW, bufH);
      } else if (weatherState === 'Mendung') {
        // Overcast drifting cloud shadows
        ctx2d.fillStyle = 'rgba(30, 41, 59, 0.14)';
        ctx2d.fillRect(0, 0, bufW, bufH);
        for (let i = 0; i < 6; i++) {
          const fc = fogClouds[i];
          fc.x += fc.speed * 0.7 * dtSec;
          if (fc.x > 1.3) fc.x = -0.4;
          if (fc.x < -0.4) fc.x = 1.3;
          const cx = fc.x * bufW;
          const cy = fc.y * bufH;
          const rw = fc.w * bufW;
          const grad = ctx2d.createRadialGradient(cx, cy, 4, cx, cy, rw);
          grad.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
          grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
          ctx2d.fillStyle = grad;
          ctx2d.fillRect(cx - rw, cy - rw, rw * 2, rw * 2);
        }
      } else if (weatherState === 'Cerah') {
        // Subtle warm tropical sunbeam glow in top-left corner
        const sunGrad = ctx2d.createRadialGradient(
          bufW * 0.15,
          bufH * 0.12,
          10,
          bufW * 0.15,
          bufH * 0.12,
          Math.max(bufW, bufH) * 0.55
        );
        sunGrad.addColorStop(0, 'rgba(253, 224, 71, 0.08)');
        sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx2d.fillStyle = sunGrad;
        ctx2d.fillRect(0, 0, bufW, bufH);
      }

      ctx2d.restore();
    }

    function tick(now: number) {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      frameCounter++;

      const sim = simRef.current;

      // Check for live resolution preset changes
      const w = container?.clientWidth || window.innerWidth;
      const h = container?.clientHeight || window.innerHeight;
      const activeMode = sim.pixelResolutionMode || 'PIXEL_2D_STD';
      const targetDims = calculatePixelBufferDimensions(w, h, activeMode);
      if (
        activeMode !== currentPixelMode ||
        targetDims.bufferWidth !== currentBufferW ||
        targetDims.bufferHeight !== currentBufferH
      ) {
        currentPixelMode = activeMode;
        currentBufferW = targetDims.bufferWidth;
        currentBufferH = targetDims.bufferHeight;
        pixel2dCanvas.width = currentBufferW;
        pixel2dCanvas.height = currentBufferH;
        pixel2dCanvas.style.imageRendering = targetDims.isPixel2D ? 'pixelated' : 'auto';
        pixel2dCanvas.dataset.pixelMode = currentPixelMode;
        pixel2dCanvas.dataset.pixelBuffer = `${currentBufferW}x${currentBufferH}`;
      }

      if (sim.gameState === 'title') {
        const tourAngle = now * 0.00025;
        camX = Math.cos(tourAngle) * 11;
        camZ = Math.sin(tourAngle) * 11;
      } else if (sim.gameState === 'playing') {
        if (hitstopTimer > 0) {
          hitstopTimer = Math.max(0, hitstopTimer - dt);
        } else {
          sim.survivalSeconds += dt;
          sim.timeOfDay += dt * 0.04;
          if (sim.timeOfDay >= 24) {
            sim.timeOfDay -= 24;
            sim.dayCount += 1;
            const weathers: WeatherType[] = ['Cerah', 'Mendung', 'Hujan', 'Kabut', 'Badai'];
            sim.weather = weathers[sim.dayCount % weathers.length];
            recordSurvivalLog(sim, `Hari ke-${sim.dayCount} dimulai. Cuaca: ${sim.weather}.`, 'weather');
          }

          const isRaining = sim.weather === 'Hujan' || sim.weather === 'Badai';

          if (actionTriggerRef.current.toggleFlashlight) {
            actionTriggerRef.current.toggleFlashlight = false;
            sim.flashlightOn = !sim.flashlightOn;
            soundEngine.playPickupOrCraft();
          }

          if (actionTriggerRef.current.reload) {
            actionTriggerRef.current.reload = false;
            sim.animState = 'Reloading';
            soundEngine.playPickupOrCraft();
          }

          let moveX = sim.mobileInput.dx;
          let moveZ = sim.mobileInput.dz;
          if (keysHeld.has('KeyW') || keysHeld.has('ArrowUp')) {
            moveX -= 1;
            moveZ -= 1;
          }
          if (keysHeld.has('KeyS') || keysHeld.has('ArrowDown')) {
            moveX += 1;
            moveZ += 1;
          }
          if (keysHeld.has('KeyA') || keysHeld.has('ArrowLeft')) {
            moveX -= 1;
            moveZ += 1;
          }
          if (keysHeld.has('KeyD') || keysHeld.has('ArrowRight')) {
            moveX += 1;
            moveZ -= 1;
          }

          const moveLen = Math.hypot(moveX, moveZ);
          const isMoving = moveLen > 0.05;
          sim.isSprinting =
            (keysHeld.has('ShiftLeft') || keysHeld.has('ShiftRight') || sim.mobileInput.sprinting) &&
            !sim.isCrouching &&
            sim.attributes.stamina > 8;

          if (sim.drivingVehicleId) {
            const veh = sim.vehicles.find((v) => v.id === sim.drivingVehicleId);
            if (veh && veh.fuel > 0) {
              if (isMoving) {
                const dirX = moveX / moveLen;
                const dirZ = moveZ / moveLen;
                veh.rotation = Math.atan2(dirX, dirZ);
                sim.compassDir = getCompassDirection8(veh.rotation);
                const vSpeed = veh.maxSpeed * (sim.isSprinting ? 1.15 : 0.8);
                const nx = clamp(veh.x + dirX * vSpeed * dt, -72, 72);
                const nz = clamp(veh.z + dirZ * vSpeed * dt, -72, 72);
                if (!checkBuildingCollision(nx, nz, 1.4, sim.buildings, sim.structures)) {
                  veh.x = nx;
                  veh.z = nz;
                }
                veh.fuel = Math.max(0, veh.fuel - dt * 0.45);
                latestSoundEvent = { x: veh.x, z: veh.z, radius: 22, ttl: 0.5 };

                for (const z of sim.zombies) {
                  if (z.state !== 'Dead' && Math.hypot(z.x - veh.x, z.z - veh.z) < 2.1) {
                    z.health = 0;
                    z.state = 'Dead';
                    z.koTimer = 0.45;
                    sim.zombieKills += 1;
                    cameraTrauma = Math.min(1, cameraTrauma + 0.45);
                    spawnPixelBurst(z.x, 0.8, z.z, '#dc2626', 14);
                    spawnFloatingText(z.x, 1.5, z.z, 'TABRAK!', '#facc15');
                    soundEngine.playHitImpact(true);
                    triggerCharacterSkillGain(sim, 'Mechanics', 0.12, 'Tabrakan Kendaraan Taktis');
                    recordSurvivalLog(sim, `Defeated Zombie (${z.archetype}) dengan kendaraan ${veh.name}`, 'combat');
                    triggerQuestAction(sim, 'kill_zombie', 'any', 1);
                  }
                }
              }
              sim.playerX = veh.x;
              sim.playerZ = veh.z;
              sim.playerRotation = veh.rotation;
            }
          } else if (isMoving) {
            const dirX = moveX / moveLen;
            const dirZ = moveZ / moveLen;
            sim.compassDir = getCompassDirection8(Math.atan2(dirX, dirZ));
            const invWeight = calculateInventoryWeight(sim.inventory);
            const speed = calculatePlayerMovementSpeed(
              5.4,
              sim.attributes,
              sim.skills,
              sim.isSprinting,
              sim.isCrouching,
              invWeight,
              25.0
            );

            const nx = clamp(sim.playerX + dirX * speed * dt, -72, 72);
            const nz = clamp(sim.playerZ + dirZ * speed * dt, -72, 72);

            if (!checkBuildingCollision(nx, sim.playerZ, 0.45, sim.buildings, sim.structures)) {
              sim.playerX = nx;
            }
            if (!checkBuildingCollision(sim.playerX, nz, 0.45, sim.buildings, sim.structures)) {
              sim.playerZ = nz;
            }

            sim.playerRotation = Math.atan2(dirX, dirZ);
            const stepDistance = speed * dt;
            walkCycleDistance += stepDistance;
            footstepAccumulator += stepDistance;
            if (footstepAccumulator >= 2.2) {
              footstepAccumulator = 0;
              soundEngine.playFootstep(isRaining);
            }

            if (sim.isSprinting) {
              sprintSkillAccum += stepDistance;
              if (sprintSkillAccum >= 18) {
                sprintSkillAccum = 0;
                triggerCharacterSkillGain(sim, 'Fitness', 0.12, 'Sprint & Ketahanan Stamina');
              }
            } else if (sim.isCrouching) {
              sneakSkillAccum += stepDistance;
              if (sneakSkillAccum >= 11) {
                sneakSkillAccum = 0;
                triggerCharacterSkillGain(sim, 'Sneaking', 0.14, 'Mengendap Taktis');
              }
            }

            sim.animState = sim.isCrouching
              ? 'Crouch walking'
              : sim.isSprinting
              ? 'Sprinting'
              : invWeight > 18
              ? 'Carrying items'
              : 'Walking';
          } else {
            sim.animState = sim.isCrouching ? 'Crouching' : 'Idle';
          }

          // Dynamic Chunk Discovery: Place 'Warung Kelontong' or 'Puskesmas' specific loot crate in newly discovered chunks + drop random upgrade materials
          const chunkInfo = getChunkCoords(sim.playerX, sim.playerZ);
          if (!sim.discoveredChunks.has(chunkInfo.key)) {
            sim.discoveredChunks.add(chunkInfo.key);
            const spawnedCrate = generateChunkLootContainer(chunkInfo.cx, chunkInfo.cz);
            if (!sim.containers.some((existing) => existing.id === spawnedCrate.id)) {
              sim.containers.push(spawnedCrate);
            }
            const bonusMat = rollRandomScavengeMaterials(chunkInfo.cx * 31 + chunkInfo.cz * 17);
            sim.inventory = addMaterialToInventory(sim.inventory, bonusMat.itemCode, bonusMat.quantity);
            spawnFloatingText(sim.playerX, 1.8, sim.playerZ, `MATERIAL: ${bonusMat.label}`, '#38bdf8');
            recordSurvivalLog(
              sim,
              `Menemukan sektor baru (${chunkInfo.cx},${chunkInfo.cz}): ${spawnedCrate.name} & Material Random (${bonusMat.label})`,
              'explore'
            );
            triggerQuestAction(sim, 'discover_chunk', 'any', 1);
            triggerCharacterSkillGain(
              sim,
              'Survival',
              0.2,
              `Eksplorasi ${spawnedCrate.zone} Sektor (${chunkInfo.cx},${chunkInfo.cz})`
            );
          }

          // Building Interior Entry Quest Trigger + Roof-less 6-Room Markas Detection
          const mainBase = sim.buildings.find((b) => b.isMainBase) || sim.buildings[0];
          sim.activeMarkasRoom = mainBase
            ? detectActiveMarkasRoom(sim.playerX, sim.playerZ, mainBase)
            : null;
          sim.activeMarkasRoomId = mainBase
            ? detectActiveMarkasRoomId(sim.playerX, sim.playerZ, mainBase)
            : null;

          // Living Room Rest Bonus: standing inside unlocked Living Room reduces Fatigue & Stress
          if (
            sim.activeMarkasRoomId === 'living' &&
            (mainBase?.rooms?.living?.unlocked ?? true)
          ) {
            sim.attributes.fatigue = Math.max(0, sim.attributes.fatigue - dt * 1.2);
            sim.attributes.stress = Math.max(0, sim.attributes.stress - dt * 1.5);
          }

          for (const b of sim.buildings) {
            const inside =
              Math.abs(sim.playerX - b.x) < b.width / 2 + 1.15 &&
              Math.abs(sim.playerZ - b.z) < b.depth / 2 + 1.15;
            if (inside && !enteredBuildings.has(b.id)) {
              enteredBuildings.add(b.id);
              triggerQuestAction(sim, 'enter_building', b.zone, 1);
              recordSurvivalLog(sim, `Memasuki interior bangunan tanpa atap: ${b.name} (${b.zone})`, 'explore');
            }
          }

          // Step NPC AI & Find Closest Interactive NPC
          let closestNpc: NPCInstance | null = null;
          let minNpcDist = 3.5;
          if (sim.npcs) {
            for (let nIdx = 0; nIdx < sim.npcs.length; nIdx++) {
              const updatedNpc = stepNPCAI(
                sim.npcs[nIdx],
                sim.playerX,
                sim.playerZ,
                sim.zombies,
                dt
              );
              sim.npcs[nIdx] = updatedNpc;
              const d = Math.hypot(updatedNpc.x - sim.playerX, updatedNpc.z - sim.playerZ);
              if (d < minNpcDist) {
                minNpcDist = d;
                closestNpc = updatedNpc;
              }
            }
          }
          sim.nearbyNpcId = closestNpc ? closestNpc.id : null;

          let closestContainer: WorldContainer | null = null;
          let minContainerDist = 3.6;
          for (const c of sim.containers) {
            const d = Math.hypot(c.x - sim.playerX, c.z - sim.playerZ);
            if (d < minContainerDist) {
              minContainerDist = d;
              closestContainer = c;
            }
          }
          sim.nearbyContainerId = closestContainer ? closestContainer.id : null;

          let closestVehicle: VehicleInstance | null = null;
          let minVehDist = 3.4;
          for (const v of sim.vehicles) {
            const d = Math.hypot(v.x - sim.playerX, v.z - sim.playerZ);
            if (d < minVehDist) {
              minVehDist = d;
              closestVehicle = v;
            }
          }
          sim.nearbyVehicleId = closestVehicle ? closestVehicle.id : null;

          let closestBuildingDoor: WorldBuilding | null = null;
          let minDoorDist = 2.8;
          for (const b of sim.buildings) {
            const d = Math.hypot(b.doorX - sim.playerX, b.doorZ - sim.playerZ);
            if (d < minDoorDist) {
              minDoorDist = d;
              closestBuildingDoor = b;
            }
          }
          sim.nearbyBuildingDoorId = closestBuildingDoor ? closestBuildingDoor.id : null;

          // Active Mission Objective Point Interaction (Radio Darurat, Genset, Dokumen Lab, Inspeksi Ruangan)
          let closestMissionQuest: QuestDefinition | null = null;
          let minQuestDist = 3.6;
          if (sim.quests) {
            for (const q of sim.quests) {
              if (q.status !== 'active') continue;
              const d = Math.hypot(q.targetX - sim.playerX, q.targetZ - sim.playerZ);
              if (d < minQuestDist) {
                minQuestDist = d;
                closestMissionQuest = q;
              }
            }
          }

          const markasRoomLabel =
            sim.activeMarkasRoom === 'RUANG_SENJATA'
              ? '⚔️ Ruang Tempa Senjata (Upgrade Kayu -> Batu -> Besi -> Baja)'
              : sim.activeMarkasRoom === 'RUANG_KONSTRUKSI'
              ? '🏰 Ruang Konstruksi Markas (Upgrade Level & HP Markas CoC)'
              : sim.activeMarkasRoom === 'RUANG_UTAMA_MEDIS'
              ? '🩺 Ruang Utama & Medis Markas (Perbaiki HP Markas)'
              : null;

          if (sim.drivingVehicleId) {
            sim.interactionPrompt = '[E] Keluar dari Kendaraan';
          } else if (closestNpc) {
            sim.interactionPrompt = `[E] Bicara dengan ${closestNpc.name} (${closestNpc.role})`;
          } else if (closestContainer) {
            sim.interactionPrompt = `[E] Geledah ${closestContainer.name} (${closestContainer.items.length} item)`;
          } else if (sim.activeMarkasRoom && markasRoomLabel) {
            sim.interactionPrompt = `[E] Gunakan ${markasRoomLabel}`;
          } else if (closestMissionQuest) {
            const pendingObj =
              closestMissionQuest.objectives.find((o) => !o.completed) ||
              closestMissionQuest.objectives[0];
            sim.interactionPrompt = `[E] Misi ${closestMissionQuest.code}: ${
              pendingObj ? pendingObj.description : closestMissionQuest.title
            }`;
          } else if (closestVehicle) {
            sim.interactionPrompt = `[E] Kendarai ${closestVehicle.name} (BBM ${Math.round(closestVehicle.fuel)}%)`;
          } else if (closestBuildingDoor) {
            sim.interactionPrompt = `[E] ${closestBuildingDoor.doorOpen ? 'Tutup' : 'Buka'} Pintu ${closestBuildingDoor.name}`;
          } else {
            sim.interactionPrompt = null;
          }

          if (actionTriggerRef.current.interact) {
            actionTriggerRef.current.interact = false;
            if (sim.drivingVehicleId) {
              sim.drivingVehicleId = null;
              sim.playerX += 1.8;
              soundEngine.playPickupOrCraft();
            } else if (closestNpc) {
              soundEngine.playPickupOrCraft();
              callbacksRef.current.onOpenNpc?.(closestNpc.id);
            } else if (closestContainer) {
              sim.animState = 'Looting';
              soundEngine.playPickupOrCraft();
              callbacksRef.current.onOpenContainer(closestContainer.id);
            } else if (sim.activeMarkasRoom) {
              soundEngine.playPickupOrCraft();
              callbacksRef.current.onOpenMarkasUpgrade?.(sim.activeMarkasRoom);
            } else if (closestMissionQuest) {
              soundEngine.playPickupOrCraft();
              spawnPixelBurst(closestMissionQuest.targetX, 0.8, closestMissionQuest.targetZ, '#facc15', 14);
              spawnFloatingText(
                closestMissionQuest.targetX,
                1.4,
                closestMissionQuest.targetZ,
                `MISI ${closestMissionQuest.code}!`,
                '#fde047'
              );
              for (const obj of closestMissionQuest.objectives) {
                if (!obj.completed) {
                  triggerQuestAction(sim, obj.triggerType, obj.targetCode || 'any', 1);
                  recordSurvivalLog(
                    sim,
                    `Menjalankan objektif ruangan (${closestMissionQuest.locationLabel}): ${obj.description}`,
                    'quest'
                  );
                  break;
                }
              }
            } else if (closestVehicle) {
              sim.drivingVehicleId = closestVehicle.id;
              soundEngine.playPickupOrCraft();
              recordSurvivalLog(sim, `Mengendarai kendaraan ${closestVehicle.name}`, 'explore');
              triggerQuestAction(sim, 'drive_vehicle', closestVehicle.type, 1);
            } else if (closestBuildingDoor) {
              closestBuildingDoor.doorOpen = !closestBuildingDoor.doorOpen;
              sim.animState = 'Opening door';
              soundEngine.playPickupOrCraft();
              recordSurvivalLog(
                sim,
                `${closestBuildingDoor.doorOpen ? 'Membuka' : 'Menutup'} pintu ${closestBuildingDoor.name}`,
                'explore'
              );
              triggerQuestAction(sim, 'enter_building', closestBuildingDoor.zone, 1);
            }
          }

          if (attackCooldownTimer > 0) {
            attackCooldownTimer = Math.max(0, attackCooldownTimer - dt);
          }
          if (actionTriggerRef.current.attack && attackCooldownTimer <= 0 && !sim.drivingVehicleId) {
            actionTriggerRef.current.attack = false;
            const equipped = sim.inventory.find((i) => i.isEquipped) || sim.inventory[0];
            const wepCode = equipped?.itemCode || 'parang_baja';
            const wepUpgradeLevel = equipped?.upgradeLevel || 1;
            const wepDef = INDONESIAN_ITEMS[wepCode] || INDONESIAN_ITEMS.parang_baja;
            const isRanged = wepDef.weaponStats?.type === 'ranged';

            const aimAngle =
              Math.hypot(pointerWorldX - sim.playerX, pointerWorldZ - sim.playerZ) > 0.5
                ? Math.atan2(pointerWorldX - sim.playerX, pointerWorldZ - sim.playerZ)
                : sim.playerRotation;
            sim.playerRotation = aimAngle;
            sim.compassDir = getCompassDirection8(aimAngle);

            if (isRanged) {
              soundEngine.playGunshot();
              sim.animState = 'Shooting';
            } else {
              soundEngine.playMeleeSwing();
              sim.animState = 'Attacking';
            }

            const combatRes = resolvePlayerAttack(
              sim.playerX,
              sim.playerZ,
              aimAngle,
              wepCode,
              sim.attributes,
              sim.skills,
              sim.zombies,
              wepUpgradeLevel
            );
            sim.zombies = combatRes.updatedZombies;
            attackCooldownTimer = 1 / (wepDef.weaponStats?.attackSpeed || 1.5);
            latestSoundEvent = {
              x: sim.playerX,
              z: sim.playerZ,
              radius: combatRes.soundRadius,
              ttl: 0.45,
            };

            if (combatRes.hitCount > 0) {
              hitstopTimer = combatRes.killCount > 0 ? 0.055 : 0.035;
              cameraTrauma = Math.min(1, cameraTrauma + (combatRes.killCount > 0 ? 0.45 : 0.25));
              sim.zombieKills += combatRes.killCount;
              soundEngine.playHitImpact(combatRes.killCount > 0);

              const hitX = sim.playerX + Math.sin(aimAngle) * 1.4;
              const hitZ = sim.playerZ + Math.cos(aimAngle) * 1.4;
              spawnPixelBurst(hitX, 0.9, hitZ, '#dc2626', combatRes.killCount > 0 ? 18 : 10);
              spawnFloatingText(
                hitX,
                1.6,
                hitZ,
                combatRes.killCount > 0 ? 'ELIMINASI!' : `-${wepDef.weaponStats?.damage || 35}`,
                combatRes.killCount > 0 ? '#facc15' : '#fca5a5'
              );

              if (combatRes.killCount > 0) {
                // Random scavenge upgrade material drop from defeated zombie
                const droppedMat = rollRandomScavengeMaterials(sim.zombieKills * 29 + frameCounter);
                sim.inventory = addMaterialToInventory(sim.inventory, droppedMat.itemCode, droppedMat.quantity);
                spawnFloatingText(hitX, 2.0, hitZ, `LOOT: ${droppedMat.label}`, '#4ade80');
                recordSurvivalLog(
                  sim,
                  `Defeated Zombie (${combatRes.killCount} tereliminasi dengan ${wepDef.name}) · Loot Upgrade: ${droppedMat.label}`,
                  'combat'
                );
                triggerQuestAction(sim, 'kill_zombie', 'any', combatRes.killCount);
              }

              if (isRanged) {
                triggerCharacterSkillGain(
                  sim,
                  'Firearms',
                  combatRes.killCount > 0 ? 0.18 : 0.1,
                  combatRes.killCount > 0 ? 'Eliminasi Zombie (Senjata Api)' : 'Akurasi Tembakan'
                );
              } else {
                triggerCharacterSkillGain(
                  sim,
                  'Melee',
                  combatRes.killCount > 0 ? 0.18 : 0.1,
                  combatRes.killCount > 0 ? 'Eliminasi Zombie (Parang/Melee)' : 'Serangan Melee'
                );
                if (combatRes.killCount > 0) {
                  triggerCharacterSkillGain(sim, 'Strength', 0.12, 'Kekuatan Fisik Pertarungan');
                }
              }
            }
          } else {
            actionTriggerRef.current.attack = false;
          }

          // Step Timed Zombie Attack Cycle against Main Base Markas (EXPLORATION -> SIEGE_WARNING -> SIEGE_ACTIVE)
          if (sim.baseSiegeState && mainBase) {
            if (
              sim.baseSiegeState.phase === 'EXPLORATION' ||
              sim.baseSiegeState.phase === 'SIEGE_WARNING' ||
              sim.baseSiegeState.phase === 'REPAIR_PHASE'
            ) {
              sim.baseSiegeState.countdownSeconds = Math.max(
                0,
                sim.baseSiegeState.countdownSeconds - dt
              );
              if (
                sim.baseSiegeState.phase === 'EXPLORATION' &&
                sim.baseSiegeState.countdownSeconds <= 60 &&
                sim.baseSiegeState.countdownSeconds > 0
              ) {
                sim.baseSiegeState.phase = 'SIEGE_WARNING';
                recordSurvivalLog(
                  sim,
                  `⚠️ PERINGATAN SERANGAN ZOMBIE: Gerombolan zombie terdeteksi menuju Markas Utama dalam 60 detik! Segera kembali ke markas dan siapkan pertahanan.`,
                  'combat'
                );
                callbacksRef.current.onHudTick();
              }
              if (sim.baseSiegeState.countdownSeconds <= 0) {
                const waveRes = spawnSiegeZombieWave(
                  mainBase,
                  sim.baseSiegeState.waveNumber,
                  sim.zombies
                );
                sim.zombies = waveRes.updatedZombies;
                sim.baseSiegeState.phase = 'SIEGE_ACTIVE';
                sim.baseSiegeState.totalWaveZombies = waveRes.spawnedCount;
                sim.baseSiegeState.zombiesRemainingInWave = waveRes.spawnedCount;
                spawnFloatingText(
                  mainBase.x,
                  2.6,
                  mainBase.z,
                  `🚨 GELOMBANG ZOMBIE #${sim.baseSiegeState.waveNumber} MENYERANG MARKAS!`,
                  '#ef4444'
                );
                recordSurvivalLog(
                  sim,
                  `🚨 SERANGAN ZOMBIE GELOMBANG #${sim.baseSiegeState.waveNumber} DIMULAI! ${waveRes.spawnedCount} Zombie menyerbu pintu & dinding Markas Utama!`,
                  'combat'
                );
                callbacksRef.current.onHudTick();
              }
            } else if (sim.baseSiegeState.phase === 'SIEGE_ACTIVE') {
              const aliveSiegeZombies = sim.zombies.filter(
                (z) =>
                  z.state !== 'Dead' &&
                  (z.id.startsWith('z_siege_') ||
                    Math.hypot(z.x - mainBase.x, z.z - mainBase.z) < 22)
              );
              sim.baseSiegeState.zombiesRemainingInWave = aliveSiegeZombies.length;

              // Automated Base Turret Defense (Lv.2 Batu / Lv.3 Besi / Lv.4 Baja Taktis)
              if ((mainBase.turretLevel || 0) > 0 && (mainBase.health || 0) > 0) {
                turretCooldownTimer = Math.max(0, turretCooldownTimer - dt);
                if (turretCooldownTimer <= 0 && aliveSiegeZombies.length > 0) {
                  turretCooldownTimer = Math.max(0.45, 1.35 - (mainBase.turretLevel || 1) * 0.25);
                  const targetZ = aliveSiegeZombies[0];
                  const turretDmg = 28 + (mainBase.turretLevel || 1) * 18;
                  targetZ.health = Math.max(0, targetZ.health - turretDmg);
                  spawnPixelBurst(targetZ.x, 1.0, targetZ.z, '#38bdf8', 8);
                  spawnFloatingText(
                    targetZ.x,
                    1.7,
                    targetZ.z,
                    `TURRET -${turretDmg}`,
                    '#38bdf8'
                  );
                  if (targetZ.health <= 0) {
                    targetZ.state = 'Dead';
                    targetZ.koTimer = 0.45;
                    sim.zombieKills += 1;
                  }
                }
              }

              if (aliveSiegeZombies.length === 0) {
                sim.baseSiegeState.phase = 'EXPLORATION';
                sim.baseSiegeState.countdownSeconds = sim.baseSiegeState.cycleDurationSeconds;
                const completedWave = sim.baseSiegeState.waveNumber;
                sim.baseSiegeState.waveNumber += 1;
                sim.inventory = addMaterialToInventory(sim.inventory, 'batu_bata', 4);
                sim.inventory = addMaterialToInventory(sim.inventory, 'besi_logam', 3);
                sim.inventory = addMaterialToInventory(sim.inventory, 'inti_baja', 1);
                spawnFloatingText(
                  mainBase.x,
                  2.5,
                  mainBase.z,
                  `GELOMBANG #${completedWave} BERHASIL DITAHAN! (+4 BATU, +3 BESI, +1 INTI BAJA)`,
                  '#4ade80'
                );
                recordSurvivalLog(
                  sim,
                  `🏆 Pertahanan Markas Berhasil! Gelombang Zombie #${completedWave} dikalahkan. Hadiah: +4 Batu Bata, +3 Pelat Besi, +1 Inti Baja Taktis.`,
                  'combat'
                );
                callbacksRef.current.onHudTick();
              }
            }
          }

          let activeAttackers = 0;
          let nearbyZombiesCount = 0;
          for (const z of sim.zombies) {
            if (z.state === 'Attacking') activeAttackers++;
            const d = Math.hypot(z.x - sim.playerX, z.z - sim.playerZ);
            if (z.state !== 'Dead' && d < 12) nearbyZombiesCount++;
          }

          const siegeTargetBuilding =
            sim.baseSiegeState?.phase === 'SIEGE_ACTIVE' && mainBase ? mainBase : null;

          for (let i = 0; i < sim.zombies.length; i++) {
            const z = sim.zombies[i];
            const dist = Math.hypot(z.x - sim.playerX, z.z - sim.playerZ);
            if (
              !siegeTargetBuilding &&
              dist > 30 &&
              frameCounter % 4 !== i % 4
            ) {
              continue;
            }
            const stepDt = !siegeTargetBuilding && dist > 30 ? dt * 4 : dt;

            const aiOut = stepZombieAI(
              z,
              sim.playerX,
              sim.playerZ,
              sim.isCrouching,
              latestSoundEvent,
              sim.structures,
              stepDt,
              activeAttackers,
              4,
              sim.buildings,
              sim.zombies,
              siegeTargetBuilding
            );
            sim.zombies[i] = aiOut.zombie;

            if (aiOut.playerDamageDealt > 0 && !sim.drivingVehicleId) {
              sim.attributes.health = Math.max(0, sim.attributes.health - aiOut.playerDamageDealt);
              sim.attributes.pain = clamp(sim.attributes.pain + 14, 0, 100);
              sim.animState = 'Taking damage';
              if (Math.random() < 0.25) sim.attributes.bleeding = true;
              if (Math.random() < 0.15) {
                sim.attributes.infection = clamp(sim.attributes.infection + 8, 0, 100);
              }
              cameraTrauma = Math.min(1, cameraTrauma + 0.55);
              hitstopTimer = 0.04;
              spawnPixelBurst(sim.playerX, 0.9, sim.playerZ, '#991b1b', 12);
              spawnFloatingText(
                sim.playerX,
                1.7,
                sim.playerZ,
                `-${Math.round(aiOut.playerDamageDealt)} HP`,
                '#ef4444'
              );
              soundEngine.playHitImpact(false);
            }

            if (aiOut.damagedStructureId && aiOut.structureDamageDealt > 0) {
              const targetStruct = sim.structures.find((s) => s.id === aiOut.damagedStructureId);
              if (targetStruct) {
                targetStruct.health = Math.max(0, targetStruct.health - aiOut.structureDamageDealt);
                spawnPixelBurst(targetStruct.x, 0.6, targetStruct.z, '#a16207', 6);
              }
            }

            if (aiOut.damagedBuildingId && aiOut.buildingDamageDealt > 0) {
              const bIdx = sim.buildings.findIndex((b) => b.id === aiOut.damagedBuildingId);
              if (bIdx >= 0) {
                const dmgRes = applyZombieBuildingDamage(
                  sim.buildings[bIdx],
                  aiOut.buildingDamageDealt
                );
                sim.buildings[bIdx] = dmgRes.updatedBuilding;
                spawnPixelBurst(
                  sim.buildings[bIdx].x,
                  1.1,
                  sim.buildings[bIdx].z,
                  '#f97316',
                  8
                );
                spawnFloatingText(
                  sim.buildings[bIdx].x,
                  2.1,
                  sim.buildings[bIdx].z,
                  `-${dmgRes.actualDamage} HP MARKAS (${dmgRes.updatedBuilding.destructionPercent}% HANCUR)`,
                  '#fb923c'
                );
                if (dmgRes.isDestroyed) {
                  recordSurvivalLog(
                    sim,
                    `⚠️ PERINGATAN: ${dmgRes.updatedBuilding.name} mengalami kerusakan 100%! Segera perbaiki di Ruang Konstruksi Markas!`,
                    'combat'
                  );
                }
              }
            }
          }

          if (latestSoundEvent) {
            latestSoundEvent.ttl -= dt;
            if (latestSoundEvent.ttl <= 0) latestSoundEvent = null;
          }

          for (const plot of sim.farmingPlots) {
            if (isRaining) {
              plot.waterLevel = clamp(plot.waterLevel + dt * 4, 0, 100);
            } else {
              plot.waterLevel = clamp(plot.waterLevel - dt * 0.25, 0, 100);
            }
            if (plot.waterLevel > 15 && plot.stage < 4) {
              plot.growthProgress += dt * 3.2;
              if (plot.growthProgress >= 100) {
                plot.growthProgress = 0;
                plot.stage = Math.min(4, plot.stage + 1);
              }
            }
          }

          const nearCampfire = sim.structures.some(
            (s) => s.type === 'api_unggun' && Math.hypot(s.x - sim.playerX, s.z - sim.playerZ) < 4.5
          );
          const sheltered = isPlayerSheltered(
            sim.playerX,
            sim.playerZ,
            sim.buildings,
            sim.drivingVehicleId,
            nearCampfire
          );
          const wasSakit = Boolean(sim.attributes.isSakit);
          sim.attributes = stepCharacterAttributes(
            sim.attributes,
            dt,
            sim.isSprinting,
            isMoving,
            nearbyZombiesCount,
            sim.weather,
            nearCampfire,
            sheltered
          );
          if (!wasSakit && sim.attributes.isSakit) {
            spawnFloatingText(sim.playerX, 1.8, sim.playerZ, 'SAKIT (DEMAM)!', '#f97316');
            recordSurvivalLog(
              sim,
              'Sakit (Demam Tropis): Terlalu lama kehujanan tanpa berteduh! Infeksi meningkat & regenerasi stamina menurun. Gunakan obat medis.',
              'weather'
            );
            callbacksRef.current.onHudTick();
          }

          if (sim.attributes.health <= 0) {
            sim.animState = 'Death';
            sim.gameState = 'gameover';
            document.body.dataset.state = 'gameover';
            callbacksRef.current.onGameOver();
          }
        }

        // Smooth camera follow + trauma shake
        const dampFactor = 1 - Math.exp(-8.5 * dt);
        camX += (sim.playerX - camX) * dampFactor;
        camZ += (sim.playerZ - camZ) * dampFactor;

        cameraTrauma = Math.max(0, cameraTrauma - dt * 2.2);
      }

      // Step 2D Pixel Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 8.5 * dt;
        if (p.y < 0.05) p.y = 0.05;
      }

      // Step Floating Combat Texts
      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life -= dt;
        ft.y += dt * 0.9;
        if (ft.life <= 0) {
          floatingTexts.splice(i, 1);
        }
      }

      const shake = cameraTrauma * cameraTrauma * 0.35;
      const shakeX = (Math.random() - 0.5) * shake;
      const shakeZ = (Math.random() - 0.5) * shake;

      // Render Pure 2D Isometric Pixel Art Frame
      renderPixel2DWorld(
        canvasCtx,
        sim,
        camX + shakeX,
        camZ + shakeZ,
        currentBufferW,
        currentBufferH,
        now,
        walkCycleDistance,
        pointerWorldX,
        pointerWorldZ,
        particles,
        floatingTexts
      );

      // Visual Weather Overlay System triggered directly by simRef.current.weather
      renderWeatherOverlaySystem(
        canvasCtx,
        simRef.current.weather,
        dt,
        currentBufferW,
        currentBufferH,
        now
      );

      hudSyncAccumulator += dt;
      if (hudSyncAccumulator >= 0.45) {
        hudSyncAccumulator = 0;
        callbacksRef.current.onHudTick();
      }

      mpBroadcastAccumulator += dt;
      if (
        mpBroadcastAccumulator >= 0.15 &&
        sim.gameState === 'playing' &&
        callbacksRef.current.onBroadcastMove
      ) {
        mpBroadcastAccumulator = 0;
        const equipped = sim.inventory.find((i) => i.isEquipped) || sim.inventory[0];
        callbacksRef.current.onBroadcastMove({
          x: Math.round(sim.playerX * 100) / 100,
          z: Math.round(sim.playerZ * 100) / 100,
          rotation: Math.round(sim.playerRotation * 100) / 100,
          animState: sim.animState,
          health: Math.round(sim.attributes.health),
          equippedItemCode: equipped?.itemCode || 'parang_baja',
        });
      }

      timerId = window.setTimeout(() => {
        tick(performance.now());
      }, 32);
    }

    let timerId = 0;
    tick(performance.now());

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('resize', handleResize);
      pixel2dCanvas.removeEventListener('pointermove', handlePointerMove);
      pixel2dCanvas.removeEventListener('pointerdown', handlePointerDown);
      pixel2dCanvas.removeEventListener('wheel', handleWheel);
    };
  }, [simRef, actionTriggerRef]);

  return (
    <div
      ref={mountRef}
      data-testid="isometric-canvas-container"
      className="fixed inset-0 w-screen h-screen overflow-hidden select-none"
    />
  );
};
