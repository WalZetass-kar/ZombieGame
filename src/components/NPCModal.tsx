import React, { useState } from 'react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { DISTRICT_METADATA } from '../game/questsData';
import { InventoryItemInstance, NPCDialogueChoice, NPCInstance, NPCTradeOffer } from '../game/types';

interface NPCModalProps {
  isOpen: boolean;
  onClose: () => void;
  npcs: NPCInstance[];
  activeNpcId: string | null;
  inventory: InventoryItemInstance[];
  onSelectNpc: (npcId: string) => void;
  onSelectDialogueChoice: (npcId: string, choice: NPCDialogueChoice) => void;
  onExecuteTrade: (npcId: string, offer: NPCTradeOffer) => void;
}

export const NPCModal: React.FC<NPCModalProps> = ({
  isOpen,
  onClose,
  npcs,
  activeNpcId,
  inventory,
  onSelectNpc,
  onSelectDialogueChoice,
  onExecuteTrade,
}) => {
  const [npcReplyText, setNpcReplyText] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentNpc = npcs.find((n) => n.id === activeNpcId) || npcs[0];
  if (!currentNpc) return null;

  const distMeta = DISTRICT_METADATA[currentNpc.district];

  const getPlayerItemCount = (itemCode: string) =>
    inventory.filter((i) => i.itemCode === itemCode).reduce((s, i) => s + i.quantity, 0);

  return (
    <div
      role="dialog"
      aria-label="Dialog Penyintas & Barter NPC"
      data-testid="npc-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090b0a]/88 p-4 select-none"
    >
      <div className="w-full max-w-4xl bg-[#111512] border border-[#2e3830] rounded-lg shadow-2xl flex flex-col max-h-[88vh] overflow-hidden text-[#e7e5df]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#161c18] border-b border-[#2a332c]">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#86efac]">
              JARINGAN PENYINTAS WANASURYA · INTERAKSI NPC, DIALOG & BARTER LOGISTIK
            </div>
            <h2 className="text-xl font-bold uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
              {currentNpc.name} — {currentNpc.role}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-[#1c241e] hover:bg-[#991b1b] border border-[#2e3830] rounded text-xs font-mono font-bold text-white cursor-pointer"
          >
            Tutup [Esc]
          </button>
        </div>

        {/* NPC Selector Strip */}
        <div className="flex items-center gap-1.5 px-4 py-2 bg-[#0d100e] border-b border-[#262f29] overflow-x-auto">
          {npcs.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                onSelectNpc(n.id);
                setNpcReplyText(null);
              }}
              className={`px-3 py-1.5 rounded text-xs font-mono whitespace-nowrap border cursor-pointer ${
                n.id === currentNpc.id
                  ? 'bg-[#1e2921] border-[#86efac] text-[#86efac] font-bold'
                  : 'bg-[#141815] border-[#262f29] text-[#a8a29e] hover:text-white'
              }`}
            >
              {n.name} ({n.role})
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left Column: NPC Profile Card */}
          <div className="md:col-span-5 bg-[#141916] border border-[#262f29] rounded p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 bg-[#1e3a8a] text-white text-[10px] font-mono font-bold uppercase rounded">
                {currentNpc.role}
              </span>
              <span className="text-xs font-mono text-[#86efac]">
                HP {currentNpc.health}/{currentNpc.maxHealth}
              </span>
            </div>

            <div>
              <div className="text-base font-bold text-white">{currentNpc.name}</div>
              <div className="text-xs font-mono text-[#a8a29e]">
                📍 {currentNpc.locationName} ({Math.round(currentNpc.x)}m, {Math.round(currentNpc.z)}m)
              </div>
              <div className="text-[11px] font-mono text-[#78716c] mt-0.5">
                {distMeta?.name}
              </div>
            </div>

            <div className="text-xs font-mono">
              <div className="text-[#a8a29e]">KEPRIBADIAN:</div>
              <div className="text-[#e7e5df]">{currentNpc.personality}</div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-mono mb-1">
                <span className="text-[#a8a29e]">KEPERCAYAAN / HUBUNGAN</span>
                <span className="text-[#fde047] font-bold">{currentNpc.relationship}/100</span>
              </div>
              <div className="w-full h-2 bg-[#0e120f] rounded overflow-hidden">
                <div
                  className="h-full bg-[#eab308]"
                  style={{ width: `${Math.min(100, currentNpc.relationship)}%` }}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#262f29] text-[11px] font-mono text-[#a8a29e]">
              Status AI: <span className="text-[#86efac] font-bold">{currentNpc.state.toUpperCase()}</span>
            </div>
          </div>

          {/* Right Column: Interactive Dialogue & Barter Trading */}
          <div className="md:col-span-7 space-y-4">
            {/* Dialogue Speech Box */}
            <div className="bg-[#0e120f] border border-[#2e3830] rounded p-4">
              <div className="text-[10px] font-mono uppercase text-[#eab308] mb-1">
                PERCAKAPAN LANGSUNG — {currentNpc.name.toUpperCase()}
              </div>
              <p className="text-sm text-[#f5f5f4] leading-relaxed">
                "{npcReplyText || currentNpc.greetingText}"
              </p>
            </div>

            {/* Player Dialogue Response Choices */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase text-[#a8a29e]">
                PILIHAN RESPONS PEMAIN:
              </div>
              {currentNpc.dialogueChoices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => {
                    setNpcReplyText(choice.responseText);
                    onSelectDialogueChoice(currentNpc.id, choice);
                  }}
                  className="w-full text-left px-3.5 py-2.5 bg-[#171e19] hover:bg-[#222c25] border border-[#2e3830] hover:border-[#eab308] rounded text-xs font-mono text-[#fef08a] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span>▸ {choice.label}</span>
                  {choice.reputationGain && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-[#111512] rounded text-[#86efac]">
                      +{choice.reputationGain} Kepercayaan
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Barter Trade Offers */}
            {currentNpc.tradeOffers.length > 0 && (
              <div className="bg-[#141916] border border-[#262f29] rounded p-3.5 space-y-2.5">
                <div className="text-xs font-mono font-bold uppercase text-[#86efac]">
                  BARTER LOGISTIK DENGAN {currentNpc.name.toUpperCase()}
                </div>
                {currentNpc.tradeOffers.map((offer) => {
                  const giveDef = INDONESIAN_ITEMS[offer.giveItemCode];
                  const costDef = INDONESIAN_ITEMS[offer.costItemCode];
                  const ownedCost = getPlayerItemCount(offer.costItemCode);
                  const canAfford = ownedCost >= offer.costQuantity;

                  return (
                    <div
                      key={offer.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#0e120f] border border-[#232b25] rounded text-xs font-mono"
                    >
                      <div>
                        <div className="font-bold text-white">
                          Terima: {giveDef?.icon} {giveDef?.name || offer.giveItemCode} ({offer.giveQuantity}x)
                        </div>
                        <div className="text-[11px] text-[#a8a29e]">
                          Tukar dengan: {costDef?.name || offer.costItemCode} ({offer.costQuantity}x) · Milikmu:{' '}
                          <span className={canAfford ? 'text-[#86efac]' : 'text-[#ef4444]'}>{ownedCost}x</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          onExecuteTrade(currentNpc.id, offer);
                          setNpcReplyText(
                            `Terima kasih! Ini ${giveDef?.name || offer.giveItemCode} (${offer.giveQuantity}x) untukmu.`
                          );
                        }}
                        className={`px-3 py-1.5 rounded font-bold text-xs ${
                          canAfford
                            ? 'bg-[#166534] hover:bg-[#15803d] text-white cursor-pointer'
                            : 'bg-[#1c221e] text-[#57534e] cursor-not-allowed'
                        }`}
                      >
                        Barter
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
