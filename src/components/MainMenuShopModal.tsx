import React, { useState } from 'react';
import { Coins, Lock, Check, ShoppingBag, Shirt, ArrowUpCircle, Shield, Swords, Play, Crown } from 'lucide-react';
import {
  CAMPAIGN_LEVELS,
  MAIN_MENU_SHOP_OUTFITS,
  MAIN_MENU_SHOP_WEAPONS,
  PERMANENT_UPGRADE_SPECS,
  PermanentUpgradesState,
  PersistentMetaProfile,
} from '../game/campaignShopSystem';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { soundEngine } from '../game/sound';
import { CharacterAppearance } from '../game/types';
import { GameButton, GameModal, GameTabs } from './ui/GameUI';

interface MainMenuShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PersistentMetaProfile;
  onBuyWeapon: (itemCode: string, price: number) => void;
  onBuyOutfit: (outfitId: string, price: number, patch: Partial<CharacterAppearance>) => void;
  onApplyOutfit: (patch: Partial<CharacterAppearance>) => void;
  onBuyUpgrade: (key: keyof PermanentUpgradesState, price: number) => void;
}

export const MainMenuShopModal: React.FC<MainMenuShopModalProps> = ({
  isOpen,
  onClose,
  profile,
  onBuyWeapon,
  onBuyOutfit,
  onApplyOutfit,
  onBuyUpgrade,
}) => {
  const [tab, setTab] = useState<'weapons' | 'outfits' | 'upgrades'>('weapons');
  if (!isOpen) return null;

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="AFTERFALL · Survivor Armory & Shop"
      icon={<ShoppingBag className="w-5 h-5" />}
      testId="main-menu-shop-modal"
      headerRight={
        <div
          data-testid="shop-coins-balance"
          className="px-2.5 py-1 bg-[#2a1f0a] border border-[#d97706] rounded font-mono text-xs font-bold text-[#fde047] flex items-center gap-1.5"
        >
          <Coins className="w-3.5 h-3.5" />
          <span>{profile.coins} KPN</span>
        </div>
      }
    >
      <GameTabs<'weapons' | 'outfits' | 'upgrades'>
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'weapons', label: 'Senjata & Gear', icon: <Swords className="w-3.5 h-3.5" />, badge: MAIN_MENU_SHOP_WEAPONS.length },
          { id: 'outfits', label: 'Kostum & Baju', icon: <Shirt className="w-3.5 h-3.5" />, badge: MAIN_MENU_SHOP_OUTFITS.length },
          { id: 'upgrades', label: 'Upgrade Karakter', icon: <ArrowUpCircle className="w-3.5 h-3.5" />, badge: 'Lv.1-5' },
        ]}
      />

      <div className="flex-1 p-4 overflow-y-auto min-h-0">
        {tab === 'weapons' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MAIN_MENU_SHOP_WEAPONS.map((offer) => {
              const def = INDONESIAN_ITEMS[offer.itemCode];
              if (!def) return null;
              const owned = profile.ownedShopWeapons.includes(offer.itemCode);
              const canAfford = profile.coins >= offer.price;
              return (
                <div
                  key={offer.itemCode}
                  data-testid={`shop-weapon-${offer.itemCode}`}
                  className="p-3 bg-[#131815] border border-[#2a342d] rounded flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span className="text-base">{def.icon}</span>
                      <span className="truncate">{def.name}</span>
                    </div>
                    <div className="text-[10px] font-mono text-[#949e95] mt-0.5">{offer.tagline}</div>
                    {def.weaponStats && (
                      <div className="text-[9px] font-mono text-[#fde047] mt-1">
                        DMG {def.weaponStats.damage} · RNG {def.weaponStats.range}m · SPD {def.weaponStats.attackSpeed}
                      </div>
                    )}
                  </div>
                  {owned ? (
                    <span className="px-2.5 py-1 bg-[#14301c] border border-[#2f6e3f] rounded text-[10px] font-mono font-bold text-[#86efac] flex items-center gap-1 shrink-0">
                      <Check className="w-3 h-3" /> Dimiliki
                    </span>
                  ) : (
                    <GameButton
                      size="sm"
                      variant={canAfford ? 'amber' : 'secondary'}
                      disabled={!canAfford}
                      onClick={() => {
                        soundEngine.playPickupOrCraft();
                        onBuyWeapon(offer.itemCode, offer.price);
                      }}
                    >
                      {offer.price} KPN
                    </GameButton>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'outfits' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MAIN_MENU_SHOP_OUTFITS.map((outfit) => {
              const owned = profile.ownedOutfits.includes(outfit.id);
              const canAfford = profile.coins >= outfit.price;
              return (
                <div
                  key={outfit.id}
                  data-testid={`shop-outfit-${outfit.id}`}
                  className="p-3 bg-[#131815] border border-[#2a342d] rounded flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                        style={{ backgroundColor: outfit.patch.jacketColor || outfit.patch.shirtColor || '#8c2d23' }}
                      />
                      <span className="text-xs font-bold text-white truncate">{outfit.name}</span>
                    </div>
                    <div className="text-[10px] font-mono text-[#949e95] mt-1">{outfit.description}</div>
                  </div>
                  {owned ? (
                    <GameButton
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        soundEngine.playInventoryClick();
                        onApplyOutfit(outfit.patch);
                      }}
                    >
                      Pakai
                    </GameButton>
                  ) : (
                    <GameButton
                      size="sm"
                      variant={canAfford ? 'amber' : 'secondary'}
                      disabled={!canAfford}
                      onClick={() => {
                        soundEngine.playPickupOrCraft();
                        onBuyOutfit(outfit.id, outfit.price, outfit.patch);
                      }}
                    >
                      {outfit.price} KPN
                    </GameButton>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'upgrades' && (
          <div className="space-y-2.5">
            {PERMANENT_UPGRADE_SPECS.map((u) => {
              const curLv = profile.upgrades[u.key];
              const isMax = curLv >= 5;
              const nextPrice = Math.round(u.basePrice * (1 + curLv * 0.65));
              const canAfford = !isMax && profile.coins >= nextPrice;
              return (
                <div
                  key={u.key}
                  data-testid={`shop-upgrade-${u.key}`}
                  className="p-3 bg-[#131815] border border-[#2a342d] rounded flex items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <span>{u.icon}</span>
                      <span>{u.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1d281f] text-[#86efac]">
                        Lv.{curLv}/5
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-[#949e95]">{u.bonusPerLevel}</div>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((pip) => (
                        <div
                          key={pip}
                          className={`h-1.5 flex-1 rounded ${pip <= curLv ? 'bg-[#f59e0b]' : 'bg-[#1f2722]'}`}
                        />
                      ))}
                    </div>
                  </div>
                  {isMax ? (
                    <span className="px-2.5 py-1 bg-[#2b220d] border border-[#d97706] rounded text-[10px] font-mono font-bold text-[#fde047]">
                      MAX
                    </span>
                  ) : (
                    <GameButton
                      size="sm"
                      variant={canAfford ? 'amber' : 'secondary'}
                      disabled={!canAfford}
                      onClick={() => {
                        soundEngine.playSkillLevelUp(true);
                        onBuyUpgrade(u.key, nextPrice);
                      }}
                    >
                      Upgrade · {nextPrice} KPN
                    </GameButton>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </GameModal>
  );
};

interface LevelSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBack: () => void;
  profile: PersistentMetaProfile;
  onSelectLevel: (level: number) => void;
}

export const LevelSelectionModal: React.FC<LevelSelectionModalProps> = ({
  isOpen,
  onClose,
  onBack,
  profile,
  onSelectLevel,
}) => {
  if (!isOpen) return null;
  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="AFTERFALL · Pilih Level Kampanye (Boss Unlock)"
      icon={<Crown className="w-5 h-5" />}
      testId="level-selection-modal"
      headerRight={
        <span className="text-[11px] font-mono text-[#fde047] px-2 py-0.5 bg-[#2a1f0a] border border-[#d97706] rounded">
          Terbuka: Lv.1–{profile.unlockedLevel} / {CAMPAIGN_LEVELS.length}
        </span>
      }
    >
      <div className="flex-1 p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
        {CAMPAIGN_LEVELS.map((spec) => {
          const unlocked = spec.level <= profile.unlockedLevel;
          const completed = profile.completedLevels.includes(spec.level);
          return (
            <div
              key={spec.level}
              data-testid={`campaign-level-card-${spec.level}`}
              className={`p-3.5 rounded-md border flex flex-col justify-between gap-2.5 ${
                unlocked
                  ? completed
                    ? 'bg-[#122017] border-[#2e633d]'
                    : 'bg-[#141916] border-[#d97706]/70'
                  : 'bg-[#0e1210] border-[#222925] opacity-65'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
                    {spec.title}
                  </div>
                  {completed ? (
                    <span className="px-1.5 py-0.5 rounded bg-[#14532d] border border-[#4ade80]/60 text-[9px] font-mono text-[#86efac] font-bold">
                      ✓ SELESAI
                    </span>
                  ) : unlocked ? (
                    <span className="px-1.5 py-0.5 rounded bg-[#422006] border border-[#f59e0b] text-[9px] font-mono text-[#fde047] font-bold">
                      TERBUKA
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-[#181c1a] border border-[#323a35] text-[9px] font-mono text-[#78847c] flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" /> TERKUNCI
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-mono text-[#a8a29e] leading-snug">{spec.subtitle}</p>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-mono">
                  <span className="px-1.5 py-0.5 bg-[#0b0f0d] border border-[#28322b] rounded text-[#fca5a5]">
                    🎯 Target: {spec.zombieTarget} Zombie
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#241313] border border-[#7f1d1d] rounded text-[#f87171]">
                    💀 Boss: {spec.bossName} ({spec.bossHp} HP)
                  </span>
                  <span className="px-1.5 py-0.5 bg-[#261d0a] border border-[#a16207] rounded text-[#fde047]">
                    🪙 +{spec.rewardCoins} KPN
                  </span>
                </div>
              </div>
              <GameButton
                size="sm"
                fullWidth
                variant={unlocked ? 'primary' : 'secondary'}
                disabled={!unlocked}
                icon={unlocked ? <Play className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                data-testid={`campaign-level-play-${spec.level}`}
                onClick={() => {
                  soundEngine.playButtonClick();
                  onSelectLevel(spec.level);
                }}
              >
                {unlocked ? `Mainkan Level ${spec.level}` : `Selesaikan Boss Lv.${spec.level - 1}`}
              </GameButton>
            </div>
          );
        })}
      </div>
      <div className="px-4 py-2.5 bg-[#121614] border-t border-[#242e27] flex items-center justify-between gap-2 shrink-0">
        <GameButton size="sm" variant="ghost" onClick={onBack}>
          ← Kembali ke Mode
        </GameButton>
        <span className="text-[10px] font-mono text-[#949e95] text-right">
          Kalahkan Boss Zombie di akhir level untuk membuka kunci level berikutnya!
        </span>
      </div>
    </GameModal>
  );
};
