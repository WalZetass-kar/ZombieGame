import React, { useState } from 'react';
import {
  Users,
  MessageSquare,
  ShoppingBag,
  Briefcase,
  Coins,
  Heart,
  UserPlus,
} from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { ALL_NPC_JOBS, NPC_JOB_META } from '../game/npcSystem';
import { getNpcBuyPrice, getNpcSellPrice } from '../game/tradingStorage';
import {
  InventoryItemInstance,
  NPCDialogueChoice,
  NPCInstance,
  NPCJobType,
  NPCTradeOffer,
} from '../game/types';
import { ConfirmActionModal, ConfirmActionRequest } from './ui/ConfirmActionModal';
import { GameButton, GameModal, GameTabs, StatBar } from './ui/GameUI';

interface NPCModalProps {
  isOpen: boolean;
  onClose: () => void;
  npcs: NPCInstance[];
  activeNpcId: string | null;
  inventory: InventoryItemInstance[];
  currency: number;
  onSelectNpc: (npcId: string) => void;
  onSelectDialogueChoice: (npcId: string, choice: NPCDialogueChoice) => void;
  onRescueNpc: (npcId: string) => void;
  onAssignJob: (npcId: string, job: NPCJobType) => void;
  onFeedOrHealNpc: (npcId: string, itemCode: string) => void;
  onBuyItem: (npcId: string, itemCode: string) => void;
  onSellItem: (npcId: string, itemInstanceId: string) => void;
  onExecuteTrade: (npcId: string, offer: NPCTradeOffer) => void;
}

type NpcTab = 'talk' | 'trade' | 'crew';
type TradeMode = 'buy' | 'sell' | 'exchange';

export const NPCModal: React.FC<NPCModalProps> = ({
  isOpen,
  onClose,
  npcs,
  activeNpcId,
  inventory,
  currency,
  onSelectNpc,
  onSelectDialogueChoice,
  onRescueNpc,
  onAssignJob,
  onFeedOrHealNpc,
  onBuyItem,
  onSellItem,
  onExecuteTrade,
}) => {
  const [activeTab, setActiveTab] = useState<NpcTab>('talk');
  const [tradeMode, setTradeMode] = useState<TradeMode>('buy');
  const [replyText, setReplyText] = useState<string | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);

  if (!isOpen) return null;

  const aliveNpcs = npcs.filter((n) => n.status !== 'dead');
  const currentNpc = aliveNpcs.find((n) => n.id === activeNpcId) || aliveNpcs[0];
  if (!currentNpc) return null;

  const baseMembers = aliveNpcs.filter((n) => n.status === 'base_member');
  const getOwnedCount = (code: string) =>
    inventory.filter((i) => i.itemCode === code).reduce((s, i) => s + i.quantity, 0);

  const hasFood = inventory.find(
    (i) => INDONESIAN_ITEMS[i.itemCode]?.category === 'Food' && i.quantity > 0
  );
  const hasMed = inventory.find(
    (i) => INDONESIAN_ITEMS[i.itemCode]?.category === 'Medical' && i.quantity > 0
  );

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="Survivors & Trade"
      icon={<Users className="w-5 h-5" />}
      testId="npc-modal"
      headerRight={
        <span className="flex items-center gap-1 px-2.5 py-1 bg-[#0d100e] border border-[#2d372f] rounded text-xs font-mono font-bold text-[#fde047]">
          <Coins className="w-3.5 h-3.5" /> {currency} KPN
        </span>
      }
    >
      <GameTabs<NpcTab>
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'talk', label: 'Talk', icon: <MessageSquare className="w-3.5 h-3.5" /> },
          { id: 'trade', label: 'Trade', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
          { id: 'crew', label: 'Base Crew', icon: <Briefcase className="w-3.5 h-3.5" />, badge: baseMembers.length },
        ]}
      />

      {/* Survivor Strip (for Talk & Trade) */}
      {activeTab !== 'crew' && (
        <div className="flex items-center gap-1.5 px-4 py-2 bg-[#0d100e] border-b border-[#242d26] overflow-x-auto shrink-0">
          {aliveNpcs.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                onSelectNpc(n.id);
                setReplyText(null);
              }}
              className={`px-2.5 py-1 rounded text-xs font-mono whitespace-nowrap border cursor-pointer ${
                n.id === currentNpc.id
                  ? 'bg-[#1e2921] border-[#86efac] text-[#86efac] font-bold'
                  : 'bg-[#141815] border-[#252f27] text-[#a8a29e] hover:text-white'
              }`}
            >
              {n.name.split(' ')[0]}
              {n.status === 'stranded' ? ' [SOS]' : n.job && n.job !== 'Idle' ? ` · ${n.job}` : ''}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 min-h-0">
        {/* TAB 1: TALK & RESCUE */}
        {activeTab === 'talk' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 bg-[#151a17] border border-[#263028] rounded p-3.5 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">{currentNpc.name}</div>
                  <div className="text-[11px] text-[#949e95]">{currentNpc.role}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    currentNpc.status === 'base_member'
                      ? 'bg-[#14532d] text-[#86efac]'
                      : 'bg-[#7c2d12] text-[#fed7aa]'
                  }`}
                >
                  {currentNpc.status === 'base_member' ? currentNpc.job || 'Base' : 'Stranded'}
                </span>
              </div>

              <StatBar
                label="HP"
                value={currentNpc.health}
                max={currentNpc.maxHealth}
                valueLabel={`${Math.round(currentNpc.health)}/${currentNpc.maxHealth}`}
                colorClass="bg-[#22c55e]"
              />
              <StatBar
                label="Hunger"
                value={currentNpc.needs?.hunger ?? 80}
                max={100}
                valueLabel={`${Math.round(currentNpc.needs?.hunger ?? 80)}%`}
                colorClass="bg-[#eab308]"
              />
              <StatBar
                label="Trust"
                value={currentNpc.relationship}
                max={100}
                valueLabel={`${currentNpc.relationship}/100`}
                colorClass="bg-[#38bdf8]"
              />

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#242d26]">
                {currentNpc.status === 'stranded' && (
                  <GameButton
                    size="sm"
                    variant="success"
                    fullWidth
                    icon={<UserPlus className="w-3.5 h-3.5" />}
                    data-testid="npc-rescue-btn"
                    onClick={() => onRescueNpc(currentNpc.id)}
                  >
                    Rescue & Recruit
                  </GameButton>
                )}
                <GameButton
                  size="sm"
                  variant="secondary"
                  disabled={!hasFood}
                  onClick={() => hasFood && onFeedOrHealNpc(currentNpc.id, hasFood.itemCode)}
                >
                  Feed
                </GameButton>
                <GameButton
                  size="sm"
                  variant="secondary"
                  icon={<Heart className="w-3.5 h-3.5" />}
                  disabled={!hasMed}
                  onClick={() => hasMed && onFeedOrHealNpc(currentNpc.id, hasMed.itemCode)}
                >
                  Heal
                </GameButton>
              </div>
            </div>

            <div className="md:col-span-7 space-y-3">
              <div className="p-3.5 bg-[#0e120f] border border-[#2b362e] rounded text-sm text-[#f5f5f4]">
                &ldquo;{replyText || currentNpc.greetingText}&rdquo;
              </div>

              <div className="space-y-1.5">
                {currentNpc.dialogueChoices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => {
                      setReplyText(choice.responseText);
                      if (choice.action === 'open_trade') {
                        setActiveTab('trade');
                      } else if (choice.action === 'rescue_recruit') {
                        onRescueNpc(currentNpc.id);
                      } else {
                        onSelectDialogueChoice(currentNpc.id, choice);
                      }
                    }}
                    className="w-full text-left px-3 py-2 bg-[#161c18] hover:bg-[#222c25] border border-[#2c362e] hover:border-[#eab308] rounded text-xs font-mono text-[#fef08a] cursor-pointer"
                  >
                    ▸ {choice.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TRADE (BUY / SELL / EXCHANGE) */}
        {activeTab === 'trade' && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['buy', 'Buy'],
                  ['sell', 'Sell'],
                  ['exchange', 'Exchange'],
                ] as const
              ).map(([m, label]) => (
                <GameButton
                  key={m}
                  size="sm"
                  variant={tradeMode === m ? 'amber' : 'secondary'}
                  data-testid={`trade-mode-${m}`}
                  onClick={() => setTradeMode(m)}
                >
                  {label}
                </GameButton>
              ))}
            </div>

            {tradeMode === 'buy' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(currentNpc.shopStock || []).length === 0 ? (
                  <div className="col-span-2 py-8 text-center text-xs font-mono text-[#6e7870]">
                    No items for sale.
                  </div>
                ) : (
                  (currentNpc.shopStock || []).map((st) => {
                    const def = INDONESIAN_ITEMS[st.itemCode];
                    if (!def) return null;
                    const price = getNpcBuyPrice(st.itemCode, currentNpc.relationship, st.priceMultiplier ?? 1);
                    const canAfford = currency >= price && st.quantity > 0;
                    return (
                      <div
                        key={st.itemCode}
                        className="px-3 py-2 bg-[#151a17] border border-[#263028] rounded flex items-center justify-between gap-2 text-xs font-mono"
                      >
                        <div className="min-w-0">
                          <div className="text-white font-bold truncate">
                            {def.icon} {def.name}
                          </div>
                          <div className="text-[11px] text-[#949e95]">
                            Stock: {st.quantity} · <span className="text-[#fde047]">{price} KPN</span>
                          </div>
                        </div>
                        <GameButton
                          size="sm"
                          variant={canAfford ? 'success' : 'secondary'}
                          disabled={!canAfford}
                          onClick={() => {
                            setConfirmRequest({
                              title: `Beli ${def.name}?`,
                              message: `Beli 1x ${def.name} dari ${currentNpc.name}.`,
                              details: [`Harga: ${price} KPN`, `Saldo saat ini: ${currency} KPN`],
                              confirmLabel: `Beli (${price} KPN)`,
                              variant: 'primary',
                              onConfirm: () => onBuyItem(currentNpc.id, st.itemCode),
                            });
                          }}
                        >
                          Buy
                        </GameButton>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tradeMode === 'sell' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {inventory
                  .filter((i) => !i.isEquipped)
                  .map((slot) => {
                    const def = INDONESIAN_ITEMS[slot.itemCode];
                    if (!def) return null;
                    const sellPrice = getNpcSellPrice(slot.itemCode, currentNpc.relationship);
                    return (
                      <div
                        key={slot.id}
                        className="px-3 py-2 bg-[#151a17] border border-[#263028] rounded flex items-center justify-between gap-2 text-xs font-mono"
                      >
                        <div className="min-w-0">
                          <div className="text-white font-bold truncate">
                            {def.icon} {def.name} x{slot.quantity}
                          </div>
                          <div className="text-[11px] text-[#86efac]">+{sellPrice} KPN / unit</div>
                        </div>
                        <GameButton
                          size="sm"
                          variant="amber"
                          onClick={() => onSellItem(currentNpc.id, slot.id)}
                        >
                          Sell 1
                        </GameButton>
                      </div>
                    );
                  })}
              </div>
            )}

            {tradeMode === 'exchange' && (
              <div className="space-y-2">
                {currentNpc.tradeOffers.length === 0 ? (
                  <div className="py-8 text-center text-xs font-mono text-[#6e7870]">
                    No exchange offers.
                  </div>
                ) : (
                  currentNpc.tradeOffers.map((offer) => {
                    const giveDef = INDONESIAN_ITEMS[offer.giveItemCode];
                    const costDef = INDONESIAN_ITEMS[offer.costItemCode];
                    const owned = getOwnedCount(offer.costItemCode);
                    const ok = owned >= offer.costQuantity;
                    return (
                      <div
                        key={offer.id}
                        className="px-3 py-2.5 bg-[#151a17] border border-[#263028] rounded flex items-center justify-between gap-2 text-xs font-mono"
                      >
                        <div>
                          <div className="text-white font-bold">
                            Get: {giveDef?.icon} {giveDef?.name} x{offer.giveQuantity}
                          </div>
                          <div className="text-[11px] text-[#a8a29e]">
                            Cost: {costDef?.name} x{offer.costQuantity} (Have {owned})
                          </div>
                        </div>
                        <GameButton
                          size="sm"
                          variant={ok ? 'success' : 'secondary'}
                          disabled={!ok}
                          onClick={() => {
                            setConfirmRequest({
                              title: 'Konfirmasi Tukar Barang?',
                              message: `Tukar dengan ${currentNpc.name}?`,
                              details: [
                                `Terima: ${giveDef?.name || offer.giveItemCode} x${offer.giveQuantity}`,
                                `Bayar: ${costDef?.name || offer.costItemCode} x${offer.costQuantity}`,
                              ],
                              confirmLabel: 'Tukar Sekarang',
                              variant: 'amber',
                              onConfirm: () => onExecuteTrade(currentNpc.id, offer),
                            });
                          }}
                        >
                          Exchange
                        </GameButton>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BASE CREW & JOB ASSIGNMENT */}
        {activeTab === 'crew' && (
          <div className="space-y-2.5">
            {baseMembers.length === 0 ? (
              <div className="py-10 text-center text-xs font-mono text-[#6e7870]">
                Rescue stranded survivors to assign base jobs.
              </div>
            ) : (
              baseMembers.map((member) => (
                <div
                  key={member.id}
                  data-testid={`crew-card-${member.id}`}
                  className="p-3 bg-[#151a17] border border-[#263028] rounded space-y-2.5 font-mono text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold text-white">{member.name}</span>
                      <span className="ml-2 text-[11px] text-[#86efac]">
                        {member.actionLabel || member.job || 'Idle'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[#a8a29e]">
                      <span>HP {Math.round(member.health)}</span>
                      <span>Food {Math.round(member.needs?.hunger ?? 80)}%</span>
                      <span>Morale {Math.round(member.needs?.morale ?? 80)}%</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {ALL_NPC_JOBS.map((job) => {
                      const active = (member.job || 'Idle') === job;
                      return (
                        <button
                          key={job}
                          type="button"
                          title={NPC_JOB_META[job].summary}
                          data-testid={`assign-job-${member.id}-${job.toLowerCase()}`}
                          onClick={() => onAssignJob(member.id, job)}
                          className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer ${
                            active
                              ? 'bg-[#15803d] border-[#4ade80] text-white font-bold'
                              : 'bg-[#0e120f] border-[#263028] text-[#a8a29e] hover:text-white'
                          }`}
                        >
                          {job}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
      <ConfirmActionModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </GameModal>
  );
};
