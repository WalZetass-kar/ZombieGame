import { INDONESIAN_ITEMS } from './itemsData';
import { calculateItemListWeight } from './tradingStorage';
import {
  InventoryItemInstance,
  TireTrackMark,
  VehicleInstance,
  VehicleSurfaceType,
} from './types';

export const MAX_TIRE_TRACKS = 180;

export interface VehicleTypeSpec {
  type: VehicleInstance['type'];
  label: string;
  maxSpeed: number;
  reverseMaxSpeed: number;
  acceleration: number; // m/s^2
  brakeDecel: number; // m/s^2
  coastDrag: number; // m/s^2
  turnRate: number; // rad/s max steering rate
  wheelBase: number; // meters front-to-rear axle
  trackWidth: number; // meters left-to-right wheel width
  offroadTraction: number; // 0.6..1.0 how well it keeps speed on dirt/mud/sand
  suspensionStiffness: number;
  mass: number;
  maxHealth: number;
  storageCapacityKg: number;
  requiresFuel: boolean;
  fuelBurnPerSec: number;
  soundRadius: number;
  ramDamageToSelf: number;
  protectsDriver: boolean;
}

export const VEHICLE_TYPE_SPECS: Record<VehicleInstance['type'], VehicleTypeSpec> = {
  bicycle: {
    type: 'bicycle',
    label: 'Bicycle',
    maxSpeed: 9.2,
    reverseMaxSpeed: 2.2,
    acceleration: 7.5,
    brakeDecel: 12.0,
    coastDrag: 3.4,
    turnRate: 3.4,
    wheelBase: 1.15,
    trackWidth: 0.25,
    offroadTraction: 0.86,
    suspensionStiffness: 16,
    mass: 0.4,
    maxHealth: 85,
    storageCapacityKg: 10,
    requiresFuel: false,
    fuelBurnPerSec: 0,
    soundRadius: 3.2,
    ramDamageToSelf: 16,
    protectsDriver: false,
  },
  motor: {
    type: 'motor',
    label: 'Motorcycle',
    maxSpeed: 16.5,
    reverseMaxSpeed: 2.6,
    acceleration: 11.2,
    brakeDecel: 15.0,
    coastDrag: 3.2,
    turnRate: 3.2,
    wheelBase: 1.35,
    trackWidth: 0.3,
    offroadTraction: 0.84,
    suspensionStiffness: 18,
    mass: 0.85,
    maxHealth: 130,
    storageCapacityKg: 18,
    requiresFuel: true,
    fuelBurnPerSec: 0.32,
    soundRadius: 17,
    ramDamageToSelf: 12,
    protectsDriver: false,
  },
  mobil: {
    type: 'mobil',
    label: 'Sedan Car',
    maxSpeed: 15.2,
    reverseMaxSpeed: 5.4,
    acceleration: 8.4,
    brakeDecel: 14.5,
    coastDrag: 2.9,
    turnRate: 2.45,
    wheelBase: 2.1,
    trackWidth: 1.25,
    offroadTraction: 0.72,
    suspensionStiffness: 14,
    mass: 1.6,
    maxHealth: 240,
    storageCapacityKg: 40,
    requiresFuel: true,
    fuelBurnPerSec: 0.45,
    soundRadius: 21,
    ramDamageToSelf: 7,
    protectsDriver: true,
  },
  pickup: {
    type: 'pickup',
    label: 'Off-Road Pickup',
    maxSpeed: 13.8,
    reverseMaxSpeed: 5.0,
    acceleration: 7.4,
    brakeDecel: 12.8,
    coastDrag: 2.6,
    turnRate: 2.15,
    wheelBase: 2.35,
    trackWidth: 1.42,
    offroadTraction: 0.94,
    suspensionStiffness: 12,
    mass: 2.4,
    maxHealth: 320,
    storageCapacityKg: 75,
    requiresFuel: true,
    fuelBurnPerSec: 0.55,
    soundRadius: 24,
    ramDamageToSelf: 5,
    protectsDriver: true,
  },
  van: {
    type: 'van',
    label: 'Rescue Van',
    maxSpeed: 12.6,
    reverseMaxSpeed: 4.5,
    acceleration: 6.4,
    brakeDecel: 11.6,
    coastDrag: 2.5,
    turnRate: 1.95,
    wheelBase: 2.45,
    trackWidth: 1.45,
    offroadTraction: 0.76,
    suspensionStiffness: 11,
    mass: 2.6,
    maxHealth: 290,
    storageCapacityKg: 65,
    requiresFuel: true,
    fuelBurnPerSec: 0.52,
    soundRadius: 23,
    ramDamageToSelf: 6,
    protectsDriver: true,
  },
  truk: {
    type: 'truk',
    label: 'Heavy Truck',
    maxSpeed: 11.2,
    reverseMaxSpeed: 3.8,
    acceleration: 5.2,
    brakeDecel: 10.2,
    coastDrag: 2.2,
    turnRate: 1.65,
    wheelBase: 2.75,
    trackWidth: 1.56,
    offroadTraction: 0.9,
    suspensionStiffness: 10,
    mass: 3.8,
    maxHealth: 420,
    storageCapacityKg: 110,
    requiresFuel: true,
    fuelBurnPerSec: 0.68,
    soundRadius: 28,
    ramDamageToSelf: 4,
    protectsDriver: true,
  },
};

export function getVehicleSpec(v: VehicleInstance): VehicleTypeSpec {
  return VEHICLE_TYPE_SPECS[v.type] || VEHICLE_TYPE_SPECS.mobil;
}

export function canDriveVehicle(v: VehicleInstance): { ok: boolean; reason?: string } {
  const spec = getVehicleSpec(v);
  const hp = v.health ?? spec.maxHealth;
  if (hp <= 0) return { ok: false, reason: 'Vehicle Wrecked — Repair Required' };
  if (v.engineHealth <= 5) return { ok: false, reason: 'Engine Failed — Repair Required' };
  if (spec.requiresFuel && v.fuel <= 0) return { ok: false, reason: 'Out of Fuel' };
  if (v.tireCondition <= 5) return { ok: false, reason: 'Tires Blown — Repair or Fit Spare Tire' };
  return { ok: true };
}

export function calculateVehicleEffectiveSpeed(
  v: VehicleInstance,
  isSprinting: boolean,
  surface: VehicleSurfaceType = 'asphalt'
): number {
  const spec = getVehicleSpec(v);
  const check = canDriveVehicle(v);
  if (!check.ok) return 0;

  const engineFactor =
    v.engineHealth < 40
      ? 0.52 + (v.engineHealth / 40) * 0.32
      : 0.84 + (v.engineHealth / 100) * 0.16;
  const tireFactor =
    v.tireCondition < 40
      ? 0.58 + (v.tireCondition / 40) * 0.28
      : 0.86 + (v.tireCondition / 100) * 0.14;
  const trunkWeight = calculateItemListWeight(v.trunkItems || []);
  const cap = v.storageCapacityKg ?? spec.storageCapacityKg;
  const loadFactor = trunkWeight > cap * 0.85 ? 0.88 : 1.0;

  let surfaceFactor = 1.0;
  if (surface === 'dirt') surfaceFactor = 0.78 + spec.offroadTraction * 0.2;
  else if (surface === 'grass') surfaceFactor = 0.74 + spec.offroadTraction * 0.22;
  else if (surface === 'sand') surfaceFactor = 0.66 + spec.offroadTraction * 0.24;
  else if (surface === 'mud' || surface === 'puddle') surfaceFactor = 0.56 + spec.offroadTraction * 0.28;

  const baseMax = Math.max(spec.maxSpeed, v.maxSpeed || spec.maxSpeed);
  return (
    Math.round(
      baseMax *
        engineFactor *
        tireFactor *
        loadFactor *
        surfaceFactor *
        (isSprinting ? 1.16 : 0.92) *
        100
    ) / 100
  );
}

/**
 * Returns the 4 wheel anchor world coordinates (FL, FR, RL, RR) for a vehicle at its current rotation.
 */
export function getVehicleWheelWorldPositions(v: VehicleInstance): {
  fl: { x: number; z: number };
  fr: { x: number; z: number };
  rl: { x: number; z: number };
  rr: { x: number; z: number };
} {
  const spec = getVehicleSpec(v);
  const fwdX = Math.sin(v.rotation);
  const fwdZ = Math.cos(v.rotation);
  const rightX = Math.cos(v.rotation);
  const rightZ = -Math.sin(v.rotation);
  const halfLen = spec.wheelBase * 0.48;
  const halfWid = spec.trackWidth * 0.48;

  return {
    fl: {
      x: v.x + fwdX * halfLen - rightX * halfWid,
      z: v.z + fwdZ * halfLen - rightZ * halfWid,
    },
    fr: {
      x: v.x + fwdX * halfLen + rightX * halfWid,
      z: v.z + fwdZ * halfLen + rightZ * halfWid,
    },
    rl: {
      x: v.x - fwdX * halfLen - rightX * halfWid,
      z: v.z - fwdZ * halfLen - rightZ * halfWid,
    },
    rr: {
      x: v.x - fwdX * halfLen + rightX * halfWid,
      z: v.z - fwdZ * halfLen + rightZ * halfWid,
    },
  };
}

export interface VehiclePhysicsStepInput {
  vehicle: VehicleInstance;
  throttle: number; // -1 (reverse/brake) .. 0 .. +1 (gas)
  steerInput: number; // -1 (left) .. 0 .. +1 (right)
  handbrake: boolean;
  boost: boolean;
  surface: VehicleSurfaceType;
  dt: number;
  canMoveTo: (nx: number, nz: number, radius: number) => boolean;
}

export interface VehiclePhysicsStepResult {
  updatedVehicle: VehicleInstance;
  collided: boolean;
  impactSpeed: number;
  emitTracks: boolean;
  emitDust: boolean;
  emitSplash: boolean;
  emitSkid: boolean;
}

/**
 * Authentic 2D Ackermann-style vehicle physics:
 * acceleration, deceleration/inertia, braking, reverse gear, turning radius proportional to speed,
 * terrain traction resistance, wheel spin, front steering angle, and spring-damper suspension response.
 */
export function stepVehiclePhysics(input: VehiclePhysicsStepInput): VehiclePhysicsStepResult {
  const { vehicle, throttle, steerInput, handbrake, boost, surface, dt, canMoveTo } = input;
  const spec = getVehicleSpec(vehicle);
  const engineOn = vehicle.engineOn !== false;
  const driveCheck = canDriveVehicle(vehicle);
  const canAccelerate = engineOn && driveCheck.ok;

  let speed = Number.isFinite(vehicle.speed) ? vehicle.speed : 0;
  let rotation = Number.isFinite(vehicle.rotation) ? vehicle.rotation : 0;
  let steerAngle = Number.isFinite(vehicle.steerAngle) ? vehicle.steerAngle! : 0;
  let wheelSpin = Number.isFinite(vehicle.wheelSpin) ? vehicle.wheelSpin! : 0;
  let suspOff = Number.isFinite(vehicle.suspensionOffset) ? vehicle.suspensionOffset! : 0;
  let suspVel = Number.isFinite(vehicle.suspensionVel) ? vehicle.suspensionVel! : 0;

  const maxFwd = calculateVehicleEffectiveSpeed(vehicle, boost, surface);
  const maxRev = Math.min(spec.reverseMaxSpeed, maxFwd * 0.45);
  const tireGrip = Math.max(0.45, Math.min(1.0, (vehicle.tireCondition || 100) / 100));

  // Surface rolling drag
  const surfaceDragMult =
    surface === 'mud' || surface === 'puddle'
      ? 1.9
      : surface === 'sand'
      ? 1.65
      : surface === 'dirt' || surface === 'grass'
      ? 1.3
      : 1.0;

  // Smooth front wheel steering angle (-0.62..0.62 rad)
  const targetSteer = Math.max(-1, Math.min(1, steerInput)) * 0.58;
  const steerLerp = Math.min(1, dt * 9.5);
  steerAngle = steerAngle + (targetSteer - steerAngle) * steerLerp;

  let isBraking = false;
  let isReversing = false;

  if (handbrake) {
    isBraking = Math.abs(speed) > 0.35;
    const dec = spec.brakeDecel * 1.25 * tireGrip * dt;
    if (Math.abs(speed) <= dec) speed = 0;
    else speed -= Math.sign(speed) * dec;
  } else if (canAccelerate && throttle > 0.05) {
    if (speed < -0.2) {
      // Active braking out of reverse
      isBraking = true;
      speed = Math.min(0, speed + spec.brakeDecel * tireGrip * dt);
    } else {
      const accelMult =
        (vehicle.engineHealth < 45 ? 0.65 : 1.0) * (boost ? 1.22 : 1.0) * (0.75 + tireGrip * 0.25);
      speed = Math.min(maxFwd, speed + spec.acceleration * accelMult * throttle * dt);
    }
  } else if (canAccelerate && throttle < -0.05) {
    if (speed > 0.25) {
      // Active braking from forward speed
      isBraking = true;
      speed = Math.max(0, speed - spec.brakeDecel * tireGrip * dt);
    } else {
      // Reverse gear
      isReversing = true;
      speed = Math.max(-maxRev, speed + spec.acceleration * 0.62 * throttle * dt);
    }
  } else {
    // Natural inertia coasting deceleration + terrain resistance
    const drag = spec.coastDrag * surfaceDragMult * dt;
    if (Math.abs(speed) <= drag) speed = 0;
    else speed -= Math.sign(speed) * drag;
  }

  // Clamp speed if terrain/damage reduced effective ceiling
  if (speed > maxFwd + 0.5) {
    speed = Math.max(maxFwd, speed - spec.coastDrag * 2.2 * dt);
  }

  // Ackermann-like angular turning velocity (must be moving to steer; reverses cleanly in reverse gear)
  const absSpeed = Math.abs(speed);
  if (absSpeed > 0.12 && Math.abs(steerAngle) > 0.01) {
    const speedTurnScale = Math.min(1.0, absSpeed / 3.4) * (1 - Math.min(0.28, (absSpeed / 22) * 0.28));
    const dirSign = speed >= 0 ? 1 : -1;
    // Note: in our world coord convention (fwdX = sin(rot), fwdZ = cos(rot)), +steerAngle turns right (-rot or +rot depending on iso axis)
    const angularVel = (steerAngle / 0.58) * spec.turnRate * speedTurnScale * tireGrip * dirSign;
    rotation += angularVel * dt;
  }

  const vx = Math.sin(rotation) * speed;
  const vz = Math.cos(rotation) * speed;
  const nx = vehicle.x + vx * dt;
  const nz = vehicle.z + vz * dt;
  const radius = vehicle.type === 'bicycle' ? 0.72 : vehicle.type === 'motor' ? 0.85 : 1.32;

  let collided = false;
  let impactSpeed = 0;
  let finalX = vehicle.x;
  let finalZ = vehicle.z;

  if (absSpeed > 0.01) {
    if (canMoveTo(nx, nz, radius)) {
      finalX = nx;
      finalZ = nz;
    } else if (canMoveTo(nx, vehicle.z, radius)) {
      finalX = nx;
      impactSpeed = Math.abs(vz);
      speed *= 0.58;
      collided = impactSpeed > 3.2;
    } else if (canMoveTo(vehicle.x, nz, radius)) {
      finalZ = nz;
      impactSpeed = Math.abs(vx);
      speed *= 0.58;
      collided = impactSpeed > 3.2;
    } else {
      impactSpeed = absSpeed;
      collided = absSpeed > 2.4;
      // Bounce back gently on impact
      speed = -Math.sign(speed) * Math.min(2.2, absSpeed * 0.25);
      suspVel += collided ? 1.8 : 0.4;
    }
  }

  // Wheel rotation proportional to distance traveled
  const wheelRadius = vehicle.type === 'truk' ? 0.52 : vehicle.type === 'bicycle' ? 0.34 : 0.4;
  wheelSpin = (wheelSpin + (speed * dt) / wheelRadius) % (Math.PI * 200);

  // Spring-damper suspension response (bumps on rough terrain, nose-dive on braking, vibration on engine idle)
  const terrainBump =
    absSpeed > 1.0 && surface !== 'asphalt'
      ? Math.sin(wheelSpin * 2.1) * (surface === 'mud' || surface === 'dirt' ? 0.45 : 0.25) * Math.min(1, absSpeed / 7)
      : 0;
  const brakePitch = isBraking && absSpeed > 2.5 ? -0.35 : 0;
  const idleRumble = engineOn && spec.requiresFuel && absSpeed < 0.3 ? Math.sin(Date.now() * 0.032) * 0.04 : 0;
  const targetSusp = brakePitch * 0.08 + idleRumble;
  const springForce = (targetSusp - suspOff) * spec.suspensionStiffness - suspVel * 4.8 + terrainBump;
  suspVel += springForce * dt;
  suspOff = Math.max(-0.14, Math.min(0.14, suspOff + suspVel * dt));

  // Fuel consumption proportional to throttle & engine idle
  let nextFuel = vehicle.fuel;
  if (spec.requiresFuel && engineOn && nextFuel > 0) {
    const loadMult = Math.abs(throttle) > 0.1 ? (boost ? 1.35 : 1.0) : 0.14;
    nextFuel = Math.max(0, nextFuel - dt * spec.fuelBurnPerSec * loadMult);
  }
  const finalEngineOn = spec.requiresFuel && nextFuel <= 0 ? false : engineOn;

  // Mild tire wear on rough surfaces / hard braking skid
  const emitSkid = (isBraking || handbrake) && absSpeed > 4.2;
  const tireWear =
    (emitSkid ? 0.18 : 0) * dt +
    (surface === 'mud' || surface === 'sand' ? 0.035 * (absSpeed / 10) * dt : 0);
  const nextTire = Math.max(0, Math.round((vehicle.tireCondition - tireWear) * 100) / 100);

  const emitTracks =
    absSpeed > 1.1 &&
    (surface !== 'asphalt' || emitSkid || Math.abs(steerAngle) > 0.42);
  const emitDust = absSpeed > 3.2 && (surface === 'dirt' || surface === 'sand' || surface === 'grass');
  const emitSplash = absSpeed > 2.2 && (surface === 'puddle' || surface === 'mud');

  return {
    updatedVehicle: {
      ...vehicle,
      x: finalX,
      z: finalZ,
      rotation,
      speed,
      vx,
      vz,
      steerAngle,
      wheelSpin,
      suspensionOffset: suspOff,
      suspensionVel: suspVel,
      engineOn: finalEngineOn,
      isBraking,
      isReversing: isReversing || speed < -0.25,
      terrainSurface: surface,
      fuel: nextFuel,
      tireCondition: nextTire,
      hornCooldown: Math.max(0, (vehicle.hornCooldown || 0) - dt),
    },
    collided,
    impactSpeed,
    emitTracks,
    emitDust,
    emitSplash,
    emitSkid,
  };
}

/**
 * Appends pooled tire tracks at the rear (and steering front on mud/sand) wheel anchors with strict pool cap.
 */
export function appendVehicleTireTracks(
  existing: TireTrackMark[],
  v: VehicleInstance,
  surface: VehicleSurfaceType,
  isSkid: boolean
): TireTrackMark[] {
  const wheels = getVehicleWheelWorldPositions(v);
  const maxLife =
    surface === 'mud'
      ? 16
      : surface === 'sand'
      ? 14
      : surface === 'dirt' || surface === 'puddle'
      ? 10
      : isSkid
      ? 9
      : 7;
  const width = v.type === 'truk' ? 0.4 : v.type === 'bicycle' || v.type === 'motor' ? 0.16 : 0.28;

  const added: TireTrackMark[] = [];
  if (v.type === 'bicycle' || v.type === 'motor') {
    added.push({
      x: (wheels.rl.x + wheels.rr.x) * 0.5,
      z: (wheels.rl.z + wheels.rr.z) * 0.5,
      angle: v.rotation,
      surface,
      life: maxLife,
      maxLife,
      width,
    });
  } else {
    added.push(
      {
        x: wheels.rl.x,
        z: wheels.rl.z,
        angle: v.rotation,
        surface,
        life: maxLife,
        maxLife,
        width,
      },
      {
        x: wheels.rr.x,
        z: wheels.rr.z,
        angle: v.rotation,
        surface,
        life: maxLife,
        maxLife,
        width,
      }
    );
  }

  const combined = [...existing, ...added];
  if (combined.length > MAX_TIRE_TRACKS) {
    return combined.slice(combined.length - MAX_TIRE_TRACKS);
  }
  return combined;
}

export function stepTireTracks(tracks: TireTrackMark[], dt: number): TireTrackMark[] {
  if (tracks.length === 0) return tracks;
  const out: TireTrackMark[] = [];
  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i];
    const nextLife = t.life - dt;
    if (nextLife > 0) {
      out.push({ ...t, life: nextLife });
    }
  }
  return out;
}

export function toggleVehicleEngine(v: VehicleInstance): {
  updatedVehicle: VehicleInstance;
  message: string;
} {
  const spec = getVehicleSpec(v);
  if (!spec.requiresFuel) {
    return { updatedVehicle: { ...v, engineOn: true }, message: 'Sepeda siap dikayuh.' };
  }
  const nextOn = !(v.engineOn !== false);
  if (nextOn) {
    const check = canDriveVehicle(v);
    if (!check.ok) {
      return {
        updatedVehicle: { ...v, engineOn: false },
        message: check.reason || 'Mesin gagal menyala.',
      };
    }
    return {
      updatedVehicle: { ...v, engineOn: true },
      message: `Mesin ${v.name} dinyalakan.`,
    };
  }
  return {
    updatedVehicle: { ...v, engineOn: false },
    message: `Mesin ${v.name} dimatikan (hemat BBM & senyap).`,
  };
}

export function toggleVehicleHeadlights(v: VehicleInstance): VehicleInstance {
  return { ...v, headlightsOn: !(v.headlightsOn !== false) };
}

export function applyVehicleDamage(
  v: VehicleInstance,
  chassisDamage: number,
  engineDamage = 0,
  tireDamage = 0
): { updatedVehicle: VehicleInstance; wrecked: boolean } {
  const spec = getVehicleSpec(v);
  const maxHp = v.maxHealth ?? spec.maxHealth;
  const curHp = v.health ?? maxHp;
  const nextHp = Math.max(0, Math.round(curHp - chassisDamage));
  const nextEngine = Math.max(0, Math.round(v.engineHealth - engineDamage));
  const nextTire = Math.max(0, Math.round(v.tireCondition - tireDamage));
  return {
    updatedVehicle: {
      ...v,
      health: nextHp,
      maxHealth: maxHp,
      engineHealth: nextEngine,
      tireCondition: nextTire,
      engineOn: nextHp <= 0 || nextEngine <= 5 ? false : v.engineOn,
    },
    wrecked: nextHp <= 0 || nextEngine <= 0,
  };
}

export function refuelVehicleFromInventory(
  v: VehicleInstance,
  inventory: InventoryItemInstance[]
): {
  success: boolean;
  updatedVehicle: VehicleInstance;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const spec = getVehicleSpec(v);
  if (!spec.requiresFuel) {
    return { success: false, updatedVehicle: v, updatedInventory: inventory, message: 'No fuel needed' };
  }
  if (v.fuel >= 99) {
    return { success: false, updatedVehicle: v, updatedInventory: inventory, message: 'Tank Full' };
  }
  const fuelCan = inventory.find((i) => i.itemCode === 'jeriken_bensin' && i.quantity > 0);
  if (!fuelCan) {
    return { success: false, updatedVehicle: v, updatedInventory: inventory, message: 'Need Fuel Can' };
  }

  const updatedInventory = inventory
    .map((s) => (s.id === fuelCan.id ? { ...s, quantity: s.quantity - 1 } : s))
    .filter((s) => s.quantity > 0);

  return {
    success: true,
    updatedVehicle: { ...v, fuel: Math.min(100, Math.round(v.fuel + 55)) },
    updatedInventory,
    message: `Refueled ${v.name} (+55%)`,
  };
}

export function repairVehicleFromInventory(
  v: VehicleInstance,
  inventory: InventoryItemInstance[],
  mechanicsSkill = 1
): {
  success: boolean;
  updatedVehicle: VehicleInstance;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const spec = getVehicleSpec(v);
  const maxHp = v.maxHealth ?? spec.maxHealth;
  const curHp = v.health ?? maxHp;
  if (curHp >= maxHp && v.engineHealth >= 99 && v.battery >= 99 && v.tireCondition >= 99) {
    return { success: false, updatedVehicle: v, updatedInventory: inventory, message: 'Vehicle at 100%' };
  }

  const spareTire =
    v.tireCondition < 75
      ? inventory.find((i) => i.itemCode === 'ban_cadangan' && !i.isEquipped && i.quantity > 0)
      : null;
  const enginePart =
    v.engineHealth < 70
      ? inventory.find((i) => i.itemCode === 'suku_cadang_mesin' && !i.isEquipped && i.quantity > 0)
      : null;
  const repairKit = inventory.find(
    (i) => i.itemCode === 'kit_perbaikan_kendaraan' && !i.isEquipped && i.quantity > 0
  );
  const ironSlot = inventory.find((i) => i.itemCode === 'besi_logam' && !i.isEquipped && i.quantity > 0);
  const woodSlot =
    v.type === 'bicycle'
      ? inventory.find((i) => i.itemCode === 'kayu_papan' && !i.isEquipped && i.quantity > 0)
      : null;

  const chosen = enginePart || spareTire || repairKit || ironSlot || woodSlot;
  if (!chosen) {
    return {
      success: false,
      updatedVehicle: v,
      updatedInventory: inventory,
      message: 'Need Vehicle Repair Kit, Spare Tire, Engine Parts, or Iron',
    };
  }

  const hasWrench = inventory.some((i) => i.itemCode === 'obeng_mekanik' || i.itemCode === 'perkakas_bengkel');
  const skillMult = 1 + (mechanicsSkill - 1) * 0.08 + (hasWrench ? 0.15 : 0);

  let hpGain = 0;
  let engineGain = 0;
  let tireGain = 25;
  let msg = `Repaired ${v.name}`;

  if (chosen.itemCode === 'suku_cadang_mesin') {
    hpGain = Math.round(maxHp * 0.45 * skillMult);
    engineGain = Math.round(70 * skillMult);
    tireGain = 20;
    msg = `Replaced Engine Parts on ${v.name} (+${engineGain}% Engine)`;
  } else if (chosen.itemCode === 'ban_cadangan') {
    hpGain = Math.round(maxHp * 0.15);
    engineGain = 10;
    tireGain = 100;
    msg = `Fitted Spare Tire on ${v.name} (Tires 100%)`;
  } else {
    const isKit = chosen.itemCode === 'kit_perbaikan_kendaraan';
    hpGain = Math.round((isKit ? maxHp * 0.55 : maxHp * 0.32) * skillMult);
    engineGain = Math.round((isKit ? 48 : 28) * skillMult);
    tireGain = isKit ? 45 : 25;
  }

  const updatedInventory = inventory
    .map((s) => (s.id === chosen.id ? { ...s, quantity: s.quantity - 1 } : s))
    .filter((s) => s.quantity > 0);

  return {
    success: true,
    updatedVehicle: {
      ...v,
      health: Math.min(maxHp, curHp + hpGain),
      maxHealth: maxHp,
      engineHealth: Math.min(100, Math.round(v.engineHealth + engineGain)),
      battery: Math.min(100, Math.round(v.battery + 25)),
      tireCondition: Math.min(100, Math.round(v.tireCondition + tireGain)),
    },
    updatedInventory,
    message: msg,
  };
}

export function transferToVehicleTrunk(
  vehicle: VehicleInstance,
  inventory: InventoryItemInstance[],
  itemInstanceId: string
): {
  success: boolean;
  updatedVehicle: VehicleInstance;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const slot = inventory.find((i) => i.id === itemInstanceId);
  if (!slot) {
    return { success: false, updatedVehicle: vehicle, updatedInventory: inventory, message: 'Item not found' };
  }
  const def = INDONESIAN_ITEMS[slot.itemCode];
  if (!def) {
    return { success: false, updatedVehicle: vehicle, updatedInventory: inventory, message: 'Invalid item' };
  }

  const spec = getVehicleSpec(vehicle);
  const capKg = vehicle.storageCapacityKg ?? spec.storageCapacityKg;
  const curTrunkWeight = calculateItemListWeight(vehicle.trunkItems || []);
  const itemWeight = def.weight * slot.quantity;

  if (curTrunkWeight + itemWeight > capKg) {
    return { success: false, updatedVehicle: vehicle, updatedInventory: inventory, message: 'Trunk Full' };
  }

  const nextTrunk = (vehicle.trunkItems || []).map((t) => ({ ...t }));
  const existing = nextTrunk.find(
    (t) => t.itemCode === slot.itemCode && t.quantity + slot.quantity <= def.stackLimit
  );
  if (existing) {
    existing.quantity += slot.quantity;
  } else {
    nextTrunk.push({ ...slot, isEquipped: false, slotIndex: nextTrunk.length });
  }

  return {
    success: true,
    updatedVehicle: { ...vehicle, trunkItems: nextTrunk },
    updatedInventory: inventory.filter((i) => i.id !== itemInstanceId),
    message: `Loaded ${def.name} into Trunk`,
  };
}

export function transferFromVehicleTrunk(
  vehicle: VehicleInstance,
  inventory: InventoryItemInstance[],
  trunkItemId: string,
  playerMaxWeightKg: number
): {
  success: boolean;
  updatedVehicle: VehicleInstance;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const slot = (vehicle.trunkItems || []).find((i) => i.id === trunkItemId);
  if (!slot) {
    return { success: false, updatedVehicle: vehicle, updatedInventory: inventory, message: 'Item not found' };
  }
  const def = INDONESIAN_ITEMS[slot.itemCode];
  if (!def) {
    return { success: false, updatedVehicle: vehicle, updatedInventory: inventory, message: 'Invalid item' };
  }

  const curPlayerWeight = calculateItemListWeight(inventory);
  const itemWeight = def.weight * slot.quantity;
  if (curPlayerWeight + itemWeight > playerMaxWeightKg) {
    return { success: false, updatedVehicle: vehicle, updatedInventory: inventory, message: 'Backpack Too Heavy' };
  }

  const nextInv = inventory.map((i) => ({ ...i }));
  const existing = nextInv.find(
    (i) => i.itemCode === slot.itemCode && !i.isEquipped && i.quantity + slot.quantity <= def.stackLimit
  );
  if (existing) {
    existing.quantity += slot.quantity;
  } else {
    nextInv.push({ ...slot, isEquipped: false, slotIndex: nextInv.length });
  }

  return {
    success: true,
    updatedVehicle: {
      ...vehicle,
      trunkItems: (vehicle.trunkItems || []).filter((t) => t.id !== trunkItemId),
    },
    updatedInventory: nextInv,
    message: `Took ${def.name} from Trunk`,
  };
}
