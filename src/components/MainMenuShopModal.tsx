import React, { useEffect, useState } from 'react';
import {
  Lock,
  Check,
  Shirt,
  ArrowUpCircle,
  Swords,
  Play,
  Crown,
  Eye,
  RotateCcw,
  RotateCw,
  Shield,
  Sliders,
} from 'lucide-react';
import {
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_LEVELS,
  MAIN_MENU_SHOP_OUTFITS,
  MAIN_MENU_SHOP_WEAPONS,
  PERMANENT_UPGRADE_SPECS,
  PermanentUpgradesState,
  PersistentMetaProfile,
} from '../game/campaignShopSystem';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { soundEngine } from '../game/sound';
import { CharacterAppearance, CompassDirection8 } from '../game/types';
import { MainMenuTabBar, MainMenuTabId } from './MainMenuTabBar';
import { CharacterPreviewPose, PixelCharacterPreview } from './PixelCharacterPreview';
import { ConfirmActionModal, ConfirmActionRequest } from './ui/ConfirmActionModal';
import { GameButton, GameTabs, StatBar } from './ui/GameUI';

const COMPASS_ORDER: CompassDirection8[] = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];

const SHOP_QUICK_VIEWS: Array<{ label: string; dir: CompassDirection8 }> = [
  { label: 'Depan', dir: 'S' },
  { label: '3/4', dir: 'SE' },
  { label: 'Samping', dir: 'E' },
  { label: 'Belakang', dir: 'N' },
];

interface MainMenuShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchMainTab?: (tab: MainMenuTabId) => void;
  dailyClaimable?: boolean;
  squadMemberCount?: number;
  pendingSocialCount?: number;
  profile: PersistentMetaProfile;
  appearance: CharacterAppearance;
  equippedWeaponCode?: string;
  hasArmor?: boolean;
  hasHelmet?: boolean;
  hasBackpack?: boolean;
  onBuyWeapon: (itemCode: string, price: number) => void;
  onEquipWeapon?: (itemCode: string) => void;
  onBuyOutfit: (outfitId: string, price: number, patch: Partial<CharacterAppearance>) => void;
  onApplyOutfit: (patch: Partial<CharacterAppearance>) => void;
  onBuyUpgrade: (key: keyof PermanentUpgradesState, price: number) => void;
}

export const MainMenuShopModal: React.FC<MainMenuShopModalProps> = ({
  isOpen,
  onClose,
  onSwitchMainTab,
  dailyClaimable = false,
  squadMemberCount,
  pendingSocialCount,
  profile,
  appearance,
  equippedWeaponCode = 'parang_baja',
  hasArmor = false,
  hasHelmet = false,
  hasBackpack = false,
  onBuyWeapon,
  onEquipWeapon,
  onBuyOutfit,
  onApplyOutfit,
  onBuyUpgrade,
}) => {
  const [tab, setTab] = useState<'weapons' | 'outfits' | 'upgrades'>('weapons');
  const [selectedWeaponCode, setSelectedWeaponCode] = useState<string>(
    MAIN_MENU_SHOP_WEAPONS[0]?.itemCode || 'tombak_besi'
  );
  const [selectedOutfitId, setSelectedOutfitId] = useState<string>(
    MAIN_MENU_SHOP_OUTFITS[0]?.id || 'outfit_swat'
  );
  const [dirIndex, setDirIndex] = useState(1);
  const [previewPose, setPreviewPose] = useState<CharacterPreviewPose>('idle');
  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);

  if (!isOpen) return null;

  const confirmWeaponPurchase = (itemCode: string, price: number, name: string) => {
    setConfirmRequest({
      title: `Beli ${name}?`,
      message: `Konfirmasi pembelian ${name} menggunakan saldo KPN.`,
      details: [
        `Harga: ${price} KPN`,
        `Saldo saat ini: ${profile.coins} KPN`,
        `Sisa saldo setelah beli: ${Math.max(0, profile.coins - price)} KPN`,
      ],
      confirmLabel: `Beli (${price} KPN)`,
      variant: 'primary',
      onConfirm: () => {
        soundEngine.playPickupOrCraft();
        onBuyWeapon(itemCode, price);
      },
    });
  };

  const confirmOutfitPurchase = (
    outfitId: string,
    price: number,
    name: string,
    patch: Partial<CharacterAppearance>
  ) => {
    setConfirmRequest({
      title: `Beli Kostum ${name}?`,
      message: `Kostum akan terbuka permanen dan langsung dipakai oleh survivormu.`,
      details: [
        `Harga: ${price} KPN`,
        `Saldo saat ini: ${profile.coins} KPN`,
        `Sisa saldo setelah beli: ${Math.max(0, profile.coins - price)} KPN`,
      ],
      confirmLabel: `Beli Kostum (${price} KPN)`,
      variant: 'primary',
      onConfirm: () => {
        soundEngine.playPickupOrCraft();
        onBuyOutfit(outfitId, price, patch);
      },
    });
  };

  const confirmUpgradePurchase = (
    key: keyof PermanentUpgradesState,
    price: number,
    name: string,
    curLv: number,
    bonus: string
  ) => {
    setConfirmRequest({
      title: `Upgrade ${name} ke Lv.${curLv + 1}?`,
      message: `Peningkatan stat permanen akan berlaku di setiap mode permainan.`,
      details: [
        `Efek tambahan: ${bonus}`,
        `Biaya: ${price} KPN (Sisa: ${Math.max(0, profile.coins - price)} KPN)`,
      ],
      confirmLabel: `Upgrade (${price} KPN)`,
      variant: 'amber',
      onConfirm: () => {
        soundEngine.playSkillLevelUp(true);
        onBuyUpgrade(key, price);
      },
    });
  };

  const selectedWeaponOffer =
    MAIN_MENU_SHOP_WEAPONS.find((w) => w.itemCode === selectedWeaponCode) || MAIN_MENU_SHOP_WEAPONS[0];
  const selectedWeaponDef = INDONESIAN_ITEMS[selectedWeaponOffer.itemCode];
  const selectedWeaponOwned = profile.ownedShopWeapons.includes(selectedWeaponOffer.itemCode);
  const selectedWeaponEquipped = equippedWeaponCode === selectedWeaponOffer.itemCode;

  const selectedOutfitOffer =
    MAIN_MENU_SHOP_OUTFITS.find((o) => o.id === selectedOutfitId) || MAIN_MENU_SHOP_OUTFITS[0];
  const selectedOutfitOwned = profile.ownedOutfits.includes(selectedOutfitOffer.id);

  const previewAppearance: CharacterAppearance =
    tab === 'outfits'
      ? { ...appearance, ...selectedOutfitOffer.patch }
      : appearance;

  const isPreviewArmorItem = tab === 'weapons' && selectedWeaponOffer.itemCode === 'rompi_anti_peluru';
  const isPreviewBackpackItem = tab === 'weapons' && selectedWeaponOffer.itemCode === 'tas_ransel_militer';
  const previewWeaponCode =
    tab === 'weapons' && selectedWeaponDef?.weaponStats
      ? selectedWeaponOffer.itemCode
      : equippedWeaponCode || 'parang_baja';

  const isRangedSelected = Boolean(selectedWeaponDef?.weaponStats?.type === 'ranged');
  const currentDir = COMPASS_ORDER[dirIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AFTERFALL Survivor Armory & Shop"
      data-testid="main-menu-shop-modal"
      className="fixed inset-0 z-50 bg-[#080b09]/98 flex flex-col text-[#e7e5df] pointer-events-auto overflow-hidden"
    >
      <MainMenuTabBar
        activeTab="shop"
        onSelectTab={onSwitchMainTab}
        onBack={onClose}
        title="SURVIVOR ARMORY & SHOP"
        subtitle="PREVIEW BARANG LIVE · SENJATA · KOSTUM · UPGRADE"
        coins={profile.coins}
        dailyClaimable={dailyClaimable}
        squadMemberCount={squadMemberCount}
        pendingSocialCount={pendingSocialCount}
      />

      {/* Retained for E2E balance assertions */}
      <div className="sr-only" data-testid="shop-coins-balance">
        {profile.coins} KPN
      </div>

      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-12 overflow-y-auto lg:overflow-hidden min-h-0">
        <section
          data-testid="shop-live-preview-panel"
          className="lg:col-span-5 p-3.5 sm:p-5 bg-[#0b0f0d] border-b lg:border-b-0 lg:border-r border-[#243028] flex flex-col gap-3 lg:overflow-y-auto shrink-0"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#fde047] font-bold">
              <Eye className="w-3.5 h-3.5 text-[#4ade80]" />
              <span>PREVIEW LANGSUNG DI KARAKTERMU</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-[#141c17] border border-[#2b382f] text-[10px] font-mono text-[#cbd5e1]">
              {tab === 'weapons'
                ? selectedWeaponDef?.name
                : tab === 'outfits'
                ? selectedOutfitOffer.name
                : 'Upgrade Permanen'}
            </span>
          </div>

          <div className="relative rounded-lg overflow-hidden border-2 border-[#314036] bg-[#090b0d] shadow-2xl">
            <PixelCharacterPreview
              appearance={previewAppearance}
              equippedWeaponCode={previewWeaponCode}
              hasArmor={hasArmor || isPreviewArmorItem}
              hasHelmet={hasHelmet}
              hasBackpack={hasBackpack || isPreviewBackpackItem}
              compassDir={currentDir}
              pose={previewPose}
              variant="diorama"
              width={480}
              height={310}
              className="w-full block bg-[#090b0d]"
            />
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/85 border border-white/15 text-[10px] font-mono text-[#ebe6dc] font-bold flex items-center gap-1.5">
              <span>
                {tab === 'weapons'
                  ? selectedWeaponDef?.name
                  : tab === 'outfits'
                  ? selectedOutfitOffer.name
                  : 'Total Bonus Stat Permanen'}
              </span>
            </div>
            <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 border border-[#4ade80]/40 text-[9px] font-mono text-[#86efac]">
              Sudut: {currentDir} · Pose: {previewPose.toUpperCase()}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Putar Kiri"
                onClick={() => setDirIndex((i) => (i + COMPASS_ORDER.length - 1) % COMPASS_ORDER.length)}
                className="h-7 w-7 flex items-center justify-center rounded bg-[#161c18] hover:bg-[#222c25] border border-[#2d3830] text-[#d6d3cd] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Putar Kanan"
                onClick={() => setDirIndex((i) => (i + 1) % COMPASS_ORDER.length)}
                className="h-7 w-7 flex items-center justify-center rounded bg-[#161c18] hover:bg-[#222c25] border border-[#2d3830] text-[#d6d3cd] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              {SHOP_QUICK_VIEWS.map((v) => (
                <button
                  key={v.dir}
                  type="button"
                  onClick={() => setDirIndex(COMPASS_ORDER.indexOf(v.dir))}
                  className={`h-7 px-2 rounded border text-[10px] font-mono uppercase cursor-pointer ${
                    currentDir === v.dir
                      ? 'bg-[#b91c1c] border-[#ef4444] text-white font-bold'
                      : 'bg-[#131915] border-[#26312a] text-[#94a3b8] hover:text-white'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'idle', label: 'Diam' },
                  { id: 'walk', label: 'Jalan' },
                  { id: isRangedSelected ? 'shoot' : 'attack', label: isRangedSelected ? 'Tembak' : 'Tebas' },
                ] as Array<{ id: CharacterPreviewPose; label: string }>
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`shop-preview-pose-${p.id}`}
                  onClick={() => {
                    soundEngine.playButtonClick();
                    setPreviewPose(p.id);
                  }}
                  className={`h-7 px-2.5 rounded border text-[10px] font-mono uppercase cursor-pointer ${
                    previewPose === p.id
                      ? 'bg-[#d97706] border-[#fde047] text-[#090c0a] font-bold'
                      : 'bg-[#131915] border-[#26312a] text-[#cbd5e1] hover:border-[#4ade80]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {tab === 'weapons' && selectedWeaponDef && (
            <div className="p-3.5 bg-[#121814] border border-[#29362d] rounded-lg space-y-2.5 font-mono text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-base font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white flex items-center gap-1.5">
                    <span>{selectedWeaponDef.icon}</span>
                    <span>{selectedWeaponDef.name}</span>
                  </div>
                  <div className="text-[11px] text-[#94a3b8] mt-0.5">{selectedWeaponOffer.tagline}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#261c09] border border-[#d97706] text-[#fde047] font-bold shrink-0">
                  {selectedWeaponOffer.price} KPN
                </span>
              </div>

              {selectedWeaponDef.weaponStats ? (
                <div className="space-y-1.5 pt-1">
                  <StatBar
                    label={`Damage (${selectedWeaponDef.weaponStats.damage})`}
                    value={Math.min(100, Math.round((selectedWeaponDef.weaponStats.damage / 170) * 100))}
                    colorClass="bg-[#dc2626]"
                  />
                  <StatBar
                    label={`Jangkauan (${selectedWeaponDef.weaponStats.range}m)`}
                    value={Math.min(100, Math.round((selectedWeaponDef.weaponStats.range / 22) * 100))}
                    colorClass="bg-[#0284c7]"
                  />
                  <StatBar
                    label={`Kecepatan Serang (${selectedWeaponDef.weaponStats.attackSpeed}/d)`}
                    value={Math.min(100, Math.round((selectedWeaponDef.weaponStats.attackSpeed / 5) * 100))}
                    colorClass="bg-[#d97706]"
                  />
                </div>
              ) : (
                <div className="p-2.5 bg-[#0e1310] border border-[#243028] rounded text-[11px] text-[#86efac] flex items-center gap-2">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>{selectedWeaponDef.description}</span>
                </div>
              )}

              <div className="pt-1 flex items-center gap-2">
                {selectedWeaponOwned ? (
                  onEquipWeapon && selectedWeaponDef.weaponStats ? (
                    <GameButton
                      size="sm"
                      fullWidth
                      variant={selectedWeaponEquipped ? 'success' : 'primary'}
                      data-testid="shop-preview-equip-btn"
                      onClick={() => {
                        soundEngine.playInventoryClick();
                        onEquipWeapon(selectedWeaponOffer.itemCode);
                      }}
                    >
                      {selectedWeaponEquipped ? '✓ Sedang Dipakai' : `Pakai ${selectedWeaponDef.name}`}
                    </GameButton>
                  ) : (
                    <div className="w-full text-center py-1.5 rounded bg-[#14301c] border border-[#2f6e3f] text-[11px] font-bold text-[#86efac]">
                      ✓ Sudah Dimiliki & Aktif Saat Bermain
                    </div>
                  )
                ) : (
                  <GameButton
                    size="sm"
                    fullWidth
                    variant={profile.coins >= selectedWeaponOffer.price ? 'primary' : 'secondary'}
                    disabled={profile.coins < selectedWeaponOffer.price}
                    data-testid="shop-preview-buy-btn"
                    onClick={() => {
                      confirmWeaponPurchase(
                        selectedWeaponOffer.itemCode,
                        selectedWeaponOffer.price,
                        selectedWeaponDef.name
                      );
                    }}
                  >
                    {profile.coins >= selectedWeaponOffer.price
                      ? `Beli Sekarang · ${selectedWeaponOffer.price} KPN`
                      : `Koin Kurang (${selectedWeaponOffer.price} KPN)`}
                  </GameButton>
                )}
              </div>
            </div>
          )}

          {tab === 'outfits' && (
            <div className="p-3.5 bg-[#121814] border border-[#29362d] rounded-lg space-y-2.5 font-mono text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-base font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
                    {selectedOutfitOffer.name}
                  </div>
                  <div className="text-[11px] text-[#94a3b8] mt-0.5">{selectedOutfitOffer.description}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#261c09] border border-[#d97706] text-[#fde047] font-bold shrink-0">
                  {selectedOutfitOffer.price} KPN
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {selectedOutfitOffer.patch.jacketStyle && (
                  <span className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[#cbd5e1]">
                    Jaket: {selectedOutfitOffer.patch.jacketStyle}
                  </span>
                )}
                {selectedOutfitOffer.patch.pantsStyle && (
                  <span className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[#cbd5e1]">
                    Celana: {selectedOutfitOffer.patch.pantsStyle}
                  </span>
                )}
                {selectedOutfitOffer.patch.accessory && (
                  <span className="px-2 py-0.5 rounded bg-black/40 border border-white/10 text-[#86efac]">
                    Aksesori: {selectedOutfitOffer.patch.accessory}
                  </span>
                )}
              </div>
              {selectedOutfitOwned ? (
                <GameButton
                  size="sm"
                  fullWidth
                  variant="primary"
                  onClick={() => {
                    soundEngine.playInventoryClick();
                    onApplyOutfit(selectedOutfitOffer.patch);
                  }}
                >
                  Pakai Kostum Ini Sekarang
                </GameButton>
              ) : (
                <GameButton
                  size="sm"
                  fullWidth
                  variant={profile.coins >= selectedOutfitOffer.price ? 'primary' : 'secondary'}
                  disabled={profile.coins < selectedOutfitOffer.price}
                  onClick={() => {
                    confirmOutfitPurchase(
                      selectedOutfitOffer.id,
                      selectedOutfitOffer.price,
                      selectedOutfitOffer.name,
                      selectedOutfitOffer.patch
                    );
                  }}
                >
                  {profile.coins >= selectedOutfitOffer.price
                    ? `Beli & Langsung Pakai · ${selectedOutfitOffer.price} KPN`
                    : `Koin Kurang (${selectedOutfitOffer.price} KPN)`}
                </GameButton>
              )}
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="p-3.5 bg-[#121814] border border-[#29362d] rounded-lg space-y-2 font-mono text-xs">
              <div className="text-[#ebe6dc] font-bold flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#dc2626]" />
                <span>RINGKASAN BONUS PERMANEN AKTIF</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="px-2 py-1 rounded bg-[#0c100d] border border-[#232e26]">
                  Max HP: <strong className="text-[#86efac]">+{profile.upgrades.hpLv * 20}</strong>
                </div>
                <div className="px-2 py-1 rounded bg-[#0c100d] border border-[#232e26]">
                  Stamina: <strong className="text-[#fde047]">+{profile.upgrades.staminaLv * 15}</strong>
                </div>
                <div className="px-2 py-1 rounded bg-[#0c100d] border border-[#232e26]">
                  Tas: <strong className="text-[#cbd5e1]">+{profile.upgrades.carryLv * 8} kg</strong>
                </div>
                <div className="px-2 py-1 rounded bg-[#0c100d] border border-[#232e26]">
                  Damage: <strong className="text-[#fca5a5]">+{profile.upgrades.damageLv * 12}%</strong>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden">
          <div className="px-4 pt-3 pb-2 bg-[#0e1310] border-b border-[#242e27] shrink-0">
            <GameTabs<'weapons' | 'outfits' | 'upgrades'>
              active={tab}
              onChange={(next) => {
                setTab(next);
                setPreviewPose('idle');
              }}
              tabs={[
                { id: 'weapons', label: 'Senjata & Gear', icon: <Swords className="w-3.5 h-3.5" />, badge: MAIN_MENU_SHOP_WEAPONS.length },
                { id: 'outfits', label: 'Kostum & Baju', icon: <Shirt className="w-3.5 h-3.5" />, badge: MAIN_MENU_SHOP_OUTFITS.length },
                { id: 'upgrades', label: 'Upgrade Karakter', icon: <ArrowUpCircle className="w-3.5 h-3.5" />, badge: 'Lv.1-5' },
              ]}
            />
          </div>

          <div className="flex-1 p-4 overflow-y-auto min-h-0">
            {tab === 'weapons' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MAIN_MENU_SHOP_WEAPONS.map((offer) => {
                  const def = INDONESIAN_ITEMS[offer.itemCode];
                  if (!def) return null;
                  const owned = profile.ownedShopWeapons.includes(offer.itemCode);
                  const isSelected = selectedWeaponOffer.itemCode === offer.itemCode;
                  const canAfford = profile.coins >= offer.price;
                  return (
                    <div
                      key={offer.itemCode}
                      data-testid={`shop-weapon-${offer.itemCode}`}
                      onClick={() => {
                        soundEngine.playButtonClick();
                        setSelectedWeaponCode(offer.itemCode);
                        setPreviewPose('idle');
                      }}
                      className={`p-3 rounded-lg border flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#211b0d] border-[#eab308] ring-1 ring-[#eab308]/40'
                          : 'bg-[#121814] border-[#26312a] hover:border-[#425547]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span className="text-base">{def.icon}</span>
                          <span className="truncate">{def.name}</span>
                        </div>
                        <div className="text-[10px] font-mono text-[#949e95] mt-0.5 truncate">{offer.tagline}</div>
                        {def.weaponStats ? (
                          <div className="text-[9px] font-mono text-[#fde047] mt-1">
                            DMG {def.weaponStats.damage} · RNG {def.weaponStats.range}m · SPD {def.weaponStats.attackSpeed}
                          </div>
                        ) : (
                          <div className="text-[9px] font-mono text-[#86efac] mt-1">
                            Gear Survival Permanen · Klik untuk Preview
                          </div>
                        )}
                      </div>
                      <div className="shrink-0 flex flex-col items-end gap-1">
                        {owned ? (
                          onEquipWeapon && def.weaponStats ? (
                            <GameButton
                              size="sm"
                              variant={equippedWeaponCode === offer.itemCode ? 'success' : 'primary'}
                              onClick={(e) => {
                                e.stopPropagation();
                                soundEngine.playInventoryClick();
                                setSelectedWeaponCode(offer.itemCode);
                                onEquipWeapon(offer.itemCode);
                              }}
                            >
                              {equippedWeaponCode === offer.itemCode ? '✓ Dipakai' : 'Pakai'}
                            </GameButton>
                          ) : (
                            <span className="px-2.5 py-1 bg-[#14301c] border border-[#2f6e3f] rounded text-[10px] font-mono font-bold text-[#86efac] flex items-center gap-1">
                              <Check className="w-3 h-3" /> Dimiliki
                            </span>
                          )
                        ) : (
                          <GameButton
                            size="sm"
                            variant={canAfford ? 'amber' : 'secondary'}
                            disabled={!canAfford}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedWeaponCode(offer.itemCode);
                              confirmWeaponPurchase(offer.itemCode, offer.price, def.name);
                            }}
                          >
                            {offer.price} KPN
                          </GameButton>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'outfits' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MAIN_MENU_SHOP_OUTFITS.map((outfit) => {
                  const owned = profile.ownedOutfits.includes(outfit.id);
                  const isSelected = selectedOutfitOffer.id === outfit.id;
                  const canAfford = profile.coins >= outfit.price;
                  return (
                    <div
                      key={outfit.id}
                      data-testid={`shop-outfit-${outfit.id}`}
                      onClick={() => {
                        soundEngine.playButtonClick();
                        setSelectedOutfitId(outfit.id);
                      }}
                      className={`p-3 rounded-lg border flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#211b0d] border-[#eab308] ring-1 ring-[#eab308]/40'
                          : 'bg-[#121814] border-[#26312a] hover:border-[#425547]'
                      }`}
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
                        <div className="text-[9px] font-mono text-[#4ade80] mt-1">
                          Klik kartu untuk lihat preview kostum live
                        </div>
                      </div>
                      {owned ? (
                        <GameButton
                          size="sm"
                          variant="primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            soundEngine.playInventoryClick();
                            setSelectedOutfitId(outfit.id);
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
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedOutfitId(outfit.id);
                            confirmOutfitPurchase(outfit.id, outfit.price, outfit.name, outfit.patch);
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
                      className="p-3.5 bg-[#121814] border border-[#26312a] rounded-lg flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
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
                            confirmUpgradePurchase(u.key, nextPrice, u.name, curLv, u.bonusPerLevel);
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
        </section>
      </div>
      <ConfirmActionModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </div>
  );
};

interface LevelSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBack: () => void;
  onSwitchMainTab?: (tab: MainMenuTabId) => void;
  dailyClaimable?: boolean;
  squadMemberCount?: number;
  pendingSocialCount?: number;
  profile: PersistentMetaProfile;
  onSelectLevel: (level: number) => void;
}

export const LevelSelectionModal: React.FC<LevelSelectionModalProps> = ({
  isOpen,
  onClose,
  onBack,
  onSwitchMainTab,
  dailyClaimable = false,
  squadMemberCount,
  pendingSocialCount,
  profile,
  onSelectLevel,
}) => {
  const defaultChapter = Math.min(5, Math.max(1, Math.ceil((profile.unlockedLevel || 1) / 6))) as 1 | 2 | 3 | 4 | 5;
  const [selectedChapter, setSelectedChapter] = useState<1 | 2 | 3 | 4 | 5>(defaultChapter);

  // Reset to the highest unlocked chapter on reopen so closed tabs do not stay stranded on locked chapters.
  useEffect(() => {
    if (isOpen) {
      setSelectedChapter(defaultChapter);
    }
  }, [isOpen, defaultChapter]);

  if (!isOpen) return null;
  const chapterLevels = CAMPAIGN_LEVELS.filter((c) => c.chapter === selectedChapter);
  const activeChapterInfo = CAMPAIGN_CHAPTERS.find((c) => c.chapter === selectedChapter) || CAMPAIGN_CHAPTERS[0];
  const progressPct = Math.round((profile.completedLevels.length / CAMPAIGN_LEVELS.length) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AFTERFALL Kampanye 30 Level"
      data-testid="level-selection-modal"
      className="fixed inset-0 z-50 bg-[#080b09]/98 flex flex-col text-[#e7e5df] pointer-events-auto overflow-hidden"
    >
      <MainMenuTabBar
        activeTab="campaign"
        onSelectTab={onSwitchMainTab}
        onBack={onClose}
        title="KAMPANYE 30 LEVEL"
        subtitle="5 CHAPTER · BOSS UNLOCK PROGRESSION"
        coins={profile.coins}
        dailyClaimable={dailyClaimable}
        squadMemberCount={squadMemberCount}
        pendingSocialCount={pendingSocialCount}
        rightSlot={
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono text-[#fde047] px-2.5 h-8 bg-[#2a1f0a] border border-[#d97706] rounded">
            <Crown className="w-3.5 h-3.5" />
            <span>Terbuka: Lv.1–{profile.unlockedLevel} / {CAMPAIGN_LEVELS.length}</span>
          </span>
        }
      />

      <div className="px-4 sm:px-6 py-3 bg-[#0e1310] border-b border-[#242e27] space-y-2.5 shrink-0">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {CAMPAIGN_CHAPTERS.map((ch) => {
            const active = selectedChapter === ch.chapter;
            const firstLv = (ch.chapter - 1) * 6 + 1;
            const unlockedCh = profile.unlockedLevel >= firstLv;
            return (
              <button
                key={ch.chapter}
                type="button"
                data-testid={`campaign-chapter-tab-${ch.chapter}`}
                onClick={() => {
                  soundEngine.playButtonClick();
                  setSelectedChapter(ch.chapter);
                }}
                className={`px-3 py-2 rounded-lg border text-left font-mono text-[11px] shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2a1f0a] border-[#eab308] text-white shadow-md'
                    : unlockedCh
                    ? 'bg-[#141a16] border-[#29352c] text-[#cbd5e1] hover:border-[#4b5e50]'
                    : 'bg-[#0c100e] border-[#1f2621] text-[#6d7870]'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  {!unlockedCh && <Lock className="w-3 h-3" />}
                  <span>Ch.{ch.chapter} ({ch.rangeLabel})</span>
                </div>
                <div className={`text-[10px] truncate max-w-[165px] ${active ? ch.accent : 'opacity-75'}`}>
                  {ch.name}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <div className="flex items-center gap-2">
            <span className={`font-bold uppercase ${activeChapterInfo.accent}`}>
              Chapter {activeChapterInfo.chapter}: {activeChapterInfo.name}
            </span>
            <span className="text-[#7c8a80]">· {chapterLevels[0]?.regionHint}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#94a3b8]">
              Progres Total: <strong className="text-[#4ade80]">{profile.completedLevels.length}/30</strong> ({progressPct}%)
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 p-4 sm:p-6 overflow-y-auto min-h-0">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {chapterLevels.map((spec) => {
            const unlocked = spec.level <= profile.unlockedLevel;
            const completed = profile.completedLevels.includes(spec.level);
            const rewardDef = INDONESIAN_ITEMS[spec.rewardItemCode];
            return (
              <div
                key={spec.level}
                data-testid={`campaign-level-card-${spec.level}`}
                className={`p-4 rounded-lg border flex flex-col justify-between gap-3 transition-colors ${
                  unlocked
                    ? completed
                      ? 'bg-[#122017] border-[#2e633d]'
                      : 'bg-[#141a16] border-[#d97706]/80 shadow-lg'
                    : 'bg-[#0e1210] border-[#222925] opacity-70'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-base font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
                      {spec.title}
                    </div>
                    {completed ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#14532d] border border-[#4ade80]/60 text-[9px] font-mono text-[#86efac] font-bold shrink-0">
                        ✓ SELESAI
                      </span>
                    ) : unlocked ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#422006] border border-[#f59e0b] text-[9px] font-mono text-[#fde047] font-bold shrink-0">
                        TERBUKA
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-[#181c1a] border border-[#323a35] text-[9px] font-mono text-[#78847c] flex items-center gap-1 shrink-0">
                        <Lock className="w-2.5 h-2.5" /> TERKUNCI
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-[#a8a29e] leading-snug">{spec.subtitle}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 bg-[#0b0f0d] border border-[#28322b] rounded text-[#fca5a5]">
                      Target: {spec.zombieTarget} Zombie
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#241313] border border-[#7f1d1d] rounded text-[#f87171]">
                      Boss: {spec.bossName} ({spec.bossHp} HP)
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#261d0a] border border-[#a16207] rounded text-[#fde047]">
                      +{spec.rewardCoins} KPN
                    </span>
                    {rewardDef && (
                      <span className="px-1.5 py-0.5 bg-[#121f18] border border-[#2e523a] rounded text-[#86efac]">
                        {rewardDef.name}
                      </span>
                    )}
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
      </div>

      <div className="px-4 sm:px-6 py-2.5 bg-[#101512] border-t border-[#242e27] flex items-center justify-between gap-2 shrink-0">
        <GameButton size="sm" variant="ghost" onClick={onBack}>
          ← Kembali ke Lobby
        </GameButton>
        <span className="text-[10px] font-mono text-[#949e95] text-right">
          Kalahkan Boss Zombie di akhir setiap level untuk membuka level & Chapter berikutnya!
        </span>
      </div>
    </div>
  );
};
