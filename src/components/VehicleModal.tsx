import React from 'react';
import { Car, Fuel, Wrench, Package, Play, ArrowRightLeft } from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { calculateItemListWeight } from '../game/tradingStorage';
import { InventoryItemInstance, VehicleInstance } from '../game/types';
import { canDriveVehicle, getVehicleSpec } from '../game/vehicleSystem';
import { GameButton, GameModal, StatBar } from './ui/GameUI';

interface VehicleModalProps {
  isOpen: boolean;
  onClose: () => void;
  vehicle: VehicleInstance | null;
  inventory: InventoryItemInstance[];
  onDrive: (vehicleId: string) => void;
  onRefuel: (vehicleId: string) => void;
  onRepair: (vehicleId: string) => void;
  onLoadToTrunk: (vehicleId: string, itemInstanceId: string) => void;
  onTakeFromTrunk: (vehicleId: string, trunkItemId: string) => void;
}

export const VehicleModal: React.FC<VehicleModalProps> = ({
  isOpen,
  onClose,
  vehicle,
  inventory,
  onDrive,
  onRefuel,
  onRepair,
  onLoadToTrunk,
  onTakeFromTrunk,
}) => {
  if (!isOpen || !vehicle) return null;

  const spec = getVehicleSpec(vehicle);
  const driveCheck = canDriveVehicle(vehicle);
  const vMaxHp = vehicle.maxHealth ?? spec.maxHealth;
  const vHp = vehicle.health ?? vMaxHp;
  const capKg = vehicle.storageCapacityKg ?? spec.storageCapacityKg;
  const trunkWeight = calculateItemListWeight(vehicle.trunkItems || []);

  const hasFuelCan = inventory.some((i) => i.itemCode === 'jeriken_bensin' && i.quantity > 0);
  const hasRepairMat = inventory.some(
    (i) =>
      !i.isEquipped &&
      (i.itemCode === 'kit_perbaikan_kendaraan' ||
        i.itemCode === 'ban_cadangan' ||
        i.itemCode === 'suku_cadang_mesin' ||
        i.itemCode === 'besi_logam' ||
        (vehicle.type === 'bicycle' && i.itemCode === 'kayu_papan')) &&
      i.quantity > 0
  );

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title={`${vehicle.name} (${spec.label})`}
      icon={<Car className="w-5 h-5" />}
      maxWidthClass="max-w-3xl"
      testId="vehicle-modal"
    >
      <div className="p-4 space-y-4 overflow-y-auto">
        {/* Status Bars & Primary Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 bg-[#151a17] border border-[#28322a] rounded p-3.5">
          <div className="sm:col-span-7 space-y-2.5">
            <StatBar
              label="Vehicle HP"
              value={vHp}
              max={vMaxHp}
              valueLabel={`${Math.round(vHp)}/${vMaxHp}`}
              colorClass={vHp / vMaxHp > 0.45 ? 'bg-[#22c55e]' : 'bg-[#ef4444]'}
            />
            <StatBar
              label="Engine Condition"
              value={vehicle.engineHealth}
              max={100}
              valueLabel={`${Math.round(vehicle.engineHealth)}%`}
              colorClass={vehicle.engineHealth > 40 ? 'bg-[#38bdf8]' : 'bg-[#f59e0b]'}
            />
            <StatBar
              label="Tire Condition"
              value={vehicle.tireCondition ?? 100}
              max={100}
              valueLabel={`${Math.round(vehicle.tireCondition ?? 100)}%`}
              colorClass={(vehicle.tireCondition ?? 100) > 40 ? 'bg-[#a3e635]' : 'bg-[#ef4444]'}
            />
            {spec.requiresFuel ? (
              <StatBar
                label="Fuel"
                value={vehicle.fuel}
                max={100}
                valueLabel={`${Math.round(vehicle.fuel)}%`}
                colorClass={vehicle.fuel > 25 ? 'bg-[#eab308]' : 'bg-[#ef4444]'}
              />
            ) : (
              <div className="text-xs font-mono text-[#86efac]">Human Powered · Silent</div>
            )}
            <div className="flex flex-wrap gap-2 text-[10px] font-mono text-[#949e95] pt-0.5">
              <span>Max: {Math.round(spec.maxSpeed * 3.6)} km/h</span>
              <span>·</span>
              <span>Off-Road: {Math.round(spec.offroadTraction * 100)}%</span>
              <span>·</span>
              <span>Kontrol: [W/S] Gas/Rem · [A/D] Stir · [Space] Handbrake · [H] Klakson · [K] Mesin · [L] Lampu</span>
            </div>
          </div>

          <div className="sm:col-span-5 flex flex-col justify-between gap-2">
            <GameButton
              variant="primary"
              fullWidth
              icon={<Play className="w-4 h-4" />}
              disabled={!driveCheck.ok}
              data-testid="vehicle-drive-btn"
              onClick={() => {
                onDrive(vehicle.id);
                onClose();
              }}
              title={driveCheck.reason || 'Drive vehicle'}
            >
              {driveCheck.ok ? 'Drive' : driveCheck.reason || 'Disabled'}
            </GameButton>

            <div className="grid grid-cols-2 gap-1.5">
              {spec.requiresFuel && (
                <GameButton
                  variant="amber"
                  size="sm"
                  icon={<Fuel className="w-3.5 h-3.5" />}
                  disabled={!hasFuelCan || vehicle.fuel >= 99}
                  data-testid="vehicle-refuel-btn"
                  onClick={() => onRefuel(vehicle.id)}
                  title="Uses 1x Jeriken Bensin"
                >
                  Refuel
                </GameButton>
              )}
              <GameButton
                variant="success"
                size="sm"
                icon={<Wrench className="w-3.5 h-3.5" />}
                disabled={!hasRepairMat || (vHp >= vMaxHp && vehicle.engineHealth >= 99)}
                data-testid="vehicle-repair-btn"
                onClick={() => onRepair(vehicle.id)}
                className={spec.requiresFuel ? '' : 'col-span-2'}
                title="Uses Repair Kit or Iron"
              >
                Repair
              </GameButton>
            </div>
          </div>
        </div>

        {/* Trunk Storage Transfer */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Vehicle Trunk */}
          <div className="bg-[#141916] border border-[#263028] rounded p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-[#fde047] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" /> Trunk
              </span>
              <span className="text-[#a8a29e]">
                {trunkWeight.toFixed(1)} / {capKg} kg
              </span>
            </div>
            {(vehicle.trunkItems || []).length === 0 ? (
              <div className="py-6 text-center text-xs font-mono text-[#6e7870]">Empty</div>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {(vehicle.trunkItems || []).map((item) => {
                  const def = INDONESIAN_ITEMS[item.itemCode];
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between px-2.5 py-1.5 bg-[#0e120f] border border-[#232c25] rounded text-xs font-mono"
                    >
                      <span className="truncate">
                        {def?.icon} {def?.name || item.itemCode} x{item.quantity}
                      </span>
                      <GameButton
                        size="sm"
                        variant="secondary"
                        onClick={() => onTakeFromTrunk(vehicle.id, item.id)}
                      >
                        Take
                      </GameButton>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Player Backpack Quick Load */}
          <div className="bg-[#141916] border border-[#263028] rounded p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-[#e7e5df] flex items-center gap-1.5">
                <ArrowRightLeft className="w-3.5 h-3.5" /> Backpack
              </span>
              <span className="text-[#a8a29e]">{inventory.length} items</span>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {inventory
                .filter((i) => !i.isEquipped)
                .map((item) => {
                  const def = INDONESIAN_ITEMS[item.itemCode];
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between px-2.5 py-1.5 bg-[#0e120f] border border-[#232c25] rounded text-xs font-mono"
                    >
                      <span className="truncate">
                        {def?.icon} {def?.name || item.itemCode} x{item.quantity}
                      </span>
                      <GameButton
                        size="sm"
                        variant="secondary"
                        onClick={() => onLoadToTrunk(vehicle.id, item.id)}
                      >
                        Store
                      </GameButton>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </GameModal>
  );
};
