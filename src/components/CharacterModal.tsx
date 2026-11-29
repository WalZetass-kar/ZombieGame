import React, { useEffect, useState } from 'react';
import {
  User,
  RotateCcw,
  RotateCw,
  Shield,
  Swords,
  Check,
  Heart,
  Zap,
  BarChart3,
  Palette,
  Shirt,
  Backpack,
  Eye,
  ChevronLeft,
  CheckCircle2,
} from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { calculateEquipmentBonuses, calculateInventoryWeight } from '../game/rules';
import { soundEngine } from '../game/sound';
import {
  getSpriteAtlasMode,
  GRAPHICS_ART_STYLES,
  setSpriteAtlasMode,
  SpriteAtlasMode,
} from '../game/spriteAtlasLoader';
import {
  CharacterAccessoryStyle,
  CharacterAppearance,
  CharacterArmorCosmetic,
  CharacterAttributes,
  CharacterBackpackStyle,
  CharacterFaceStyle,
  CharacterHairStyle,
  CharacterJacketStyle,
  CharacterPantsStyle,
  CharacterShoesStyle,
  CharacterSkills,
  CharacterTopStyle,
  CompassDirection8,
  EquipmentSlotType,
  InventoryItemInstance,
} from '../game/types';
import { CHARACTER_PRESET_SKINS } from '../game/worldEnvironment';
import { MainMenuTabBar, MainMenuTabId } from './MainMenuTabBar';
import { CharacterPreviewPose, PixelCharacterPreview } from './PixelCharacterPreview';
import { GameButton, GameTabs, StatBar } from './ui/GameUI';

interface CharacterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchMainTab?: (tab: MainMenuTabId) => void;
  coins?: number;
  dailyClaimable?: boolean;
  squadMemberCount?: number;
  pendingSocialCount?: number;
  characterName: string;
  setCharacterName: (name: string) => void;
  profession: string;
  setProfession: (prof: string) => void;
  appearance: CharacterAppearance;
  setAppearance: React.Dispatch<React.SetStateAction<CharacterAppearance>>;
  attributes: CharacterAttributes;
  skills: CharacterSkills;
  inventory: InventoryItemInstance[];
  zombieKills?: number;
  dayCount?: number;
  onEquipItem?: (item: InventoryItemInstance) => void;
  onApplyPresetSkin?: (skinId: string) => void;
}

const COMPASS_ORDER: CompassDirection8[] = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];

const QUICK_VIEWS: Array<{ label: string; dir: CompassDirection8 }> = [
  { label: 'Front', dir: 'S' },
  { label: '3/4', dir: 'SE' },
  { label: 'Side', dir: 'E' },
  { label: 'Back', dir: 'N' },
];

const PREVIEW_POSES: Array<{ id: CharacterPreviewPose; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Sprint' },
  { id: 'attack', label: 'Attack' },
  { id: 'shoot', label: 'Shoot' },
  { id: 'gather', label: 'Chop' },
  { id: 'loot', label: 'Loot' },
  { id: 'heal', label: 'Heal' },
  { id: 'build', label: 'Build' },
  { id: 'reload', label: 'Reload' },
  { id: 'hurt', label: 'Hurt' },
];

const SKIN_SWATCHES = ['#e8ba8b', '#d99b66', '#c68642', '#a66b3a', '#8d5524', '#6b3e1b'];
const HAIR_SWATCHES = ['#111111', '#261c15', '#4a3222', '#6e472b', '#52525b', '#7f1d1d'];
const SHIRT_SWATCHES = ['#8c2d23', '#0f766e', '#365314', '#1d4ed8', '#92400e', '#3f3f46', '#cbd5e1'];
const JACKET_SWATCHES = ['#323a30', '#27201e', '#334155', '#573b26', '#4a1d1d', '#1f2937', '#44403c'];
const PANTS_SWATCHES = ['#252d36', '#1c2419', '#292524', '#27272a', '#2c3a4b', '#443a2e'];
const SHOES_SWATCHES = ['#18181b', '#3b2416', '#292524', '#3f3f46', '#1e293b'];
const BACKPACK_SWATCHES = ['#4c3e2c', '#2e3829', '#7f1d1d', '#27272a', '#334155'];

const HAIR_STYLES: CharacterHairStyle[] = [
  'Cepak Taktis',
  'Pendek Rapi',
  'Ikal Tropis',
  'Kuncir Lapangan',
  'Gondrong Liar',
  'Mohawk',
];

const FACE_STYLES: CharacterFaceStyle[] = ['Tegas', 'Berewok', 'Bekas Luka', 'Ramah', 'Tenang'];

const TOP_STYLES: CharacterTopStyle[] = [
  'Kaos Lapangan',
  'Kemeja Flanel',
  'Tank Top',
  'Seragam Medis',
];

const JACKET_STYLES: CharacterJacketStyle[] = [
  'Tanpa Jaket',
  'Jaket Parka',
  'Jaket Denim',
  'Rompi Utilitas',
  'Jaket Kulit',
];

const PANTS_STYLES: CharacterPantsStyle[] = [
  'Celana Kargo',
  'Jeans Sobek',
  'Celana Taktis',
  'Celana Lapangan',
];

const SHOES_STYLES: CharacterShoesStyle[] = ['Boots Tempur', 'Sneakers', 'Sepatu Kerja'];

const BACKPACK_STYLES: CharacterBackpackStyle[] = [
  'Tanpa Tas',
  'Tas Harian',
  'Ransel Taktis',
  'Tas Medis',
];

const ACCESSORIES: CharacterAccessoryStyle[] = [
  'Tanpa Aksesori',
  'Topi Rimba',
  'Masker Medis',
  'Slayer Merah',
  'Kacamata Taktis',
  'Topeng Gas',
];

const ARMOR_COSMETICS: CharacterArmorCosmetic[] = [
  'Otomatis',
  'Pelindung Bahu',
  'Rompi Taktis',
  'Tanpa Visual Armor',
];

export const CharacterModal: React.FC<CharacterModalProps> = ({
  isOpen,
  onClose,
  onSwitchMainTab,
  coins,
  dailyClaimable,
  squadMemberCount,
  pendingSocialCount,
  characterName,
  setCharacterName,
  profession,
  setProfession,
  appearance,
  setAppearance,
  attributes,
  skills,
  inventory,
  zombieKills = 0,
  dayCount = 1,
  onEquipItem,
  onApplyPresetSkin,
}) => {
  const [tab, setTab] = useState<'look' | 'outfit' | 'stats' | 'gear'>('look');
  const [dirIndex, setDirIndex] = useState(1); // SE 3/4 isometric default
  const [pose, setPose] = useState<CharacterPreviewPose>('idle');
  const [artStyle, setArtStyle] = useState<SpriteAtlasMode>(() => getSpriteAtlasMode());

  useEffect(() => {
    if (isOpen) {
      setArtStyle(getSpriteAtlasMode());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const equipBonuses = calculateEquipmentBonuses(inventory);
  const invWeight = calculateInventoryWeight(inventory);
  const maxCarry = 25 + equipBonuses.backpackBonusKg;
  const equippedWeapon =
    inventory.find((i) => i.isEquipped && INDONESIAN_ITEMS[i.itemCode]?.weaponStats) ||
    inventory.find((i) => INDONESIAN_ITEMS[i.itemCode]?.weaponStats);
  const activeWeaponCode = equippedWeapon?.itemCode || 'parang_baja';

  const hasArmor = Boolean(equipBonuses.equippedBySlot.body_armor);
  const hasHelmet = Boolean(equipBonuses.equippedBySlot.helmet);
  const hasBackpack = Boolean(equipBonuses.equippedBySlot.backpack);

  const equippableItems = inventory.filter((it) => {
    const def = INDONESIAN_ITEMS[it.itemCode];
    return Boolean(def?.weaponStats || def?.equipmentStats);
  });

  const equipSlotLabels: Array<{ slot: EquipmentSlotType; label: string }> = [
    { slot: 'helmet', label: 'Helmet' },
    { slot: 'body_armor', label: 'Body Armor' },
    { slot: 'backpack', label: 'Backpack' },
    { slot: 'main_weapon', label: 'Main Weapon' },
    { slot: 'secondary_weapon', label: 'Sidearm' },
  ];

  const handleSelectSkin = (skinId: string) => {
    const skin = CHARACTER_PRESET_SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    soundEngine.playInventoryClick();
    setAppearance({ ...skin.appearance });
    setProfession(skin.profession);
    if (!characterName.trim() || CHARACTER_PRESET_SKINS.some((s) => s.name === characterName)) {
      setCharacterName(skin.name);
    }
    onApplyPresetSkin?.(skinId);
  };

  const updateLook = (patch: Partial<CharacterAppearance>) => {
    soundEngine.playButtonClick();
    setAppearance((prev) => ({ ...prev, ...patch }));
  };

  const currentDir = COMPASS_ORDER[dirIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AFTERFALL Character Studio"
      data-testid="character-modal"
      className="fixed inset-0 z-50 bg-[#080b09]/98 flex flex-col text-[#e7e5df] pointer-events-auto overflow-hidden"
    >
      <MainMenuTabBar
        activeTab="character"
        onSelectTab={onSwitchMainTab}
        onBack={onClose}
        title={`${characterName || 'Raka Pratama'} · ${profession}`}
        subtitle="CHARACTER STUDIO · FULL-BODY LIVE"
        coins={coins}
        dailyClaimable={dailyClaimable}
        squadMemberCount={squadMemberCount}
        pendingSocialCount={pendingSocialCount}
        rightSlot={
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline text-[11px] font-mono text-[#d6d3cd] px-2 py-1 bg-[#141a16] border border-[#2a322d] rounded">
              Day {dayCount} · {zombieKills} Kills
            </span>
            <GameButton
              size="sm"
              variant="success"
              icon={<CheckCircle2 className="w-4 h-4" />}
              data-testid="char-studio-save-btn"
              onClick={onClose}
            >
              Simpan
            </GameButton>
          </div>
        }
      />

      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-12 overflow-y-auto lg:overflow-hidden min-h-0">
        <div className="lg:col-span-5 p-3 sm:p-5 bg-[#0b0f0d] border-b lg:border-b-0 lg:border-r border-[#252d28] flex flex-col gap-3 lg:overflow-y-auto shrink-0">
          {/* shrink-0 prevents flexbox from squeezing the preview canvas below presets on short viewports */}
          <div className="relative shrink-0 rounded-md overflow-hidden border-2 border-[#2f3c33] bg-[#090b0d] shadow-2xl">
            <PixelCharacterPreview
              appearance={appearance}
              equippedWeaponCode={activeWeaponCode}
              hasArmor={hasArmor}
              hasHelmet={hasHelmet}
              hasBackpack={hasBackpack}
              compassDir={currentDir}
              pose={pose}
              artStyleOverride={artStyle}
              variant="diorama"
              width={480}
              height={320}
              className="w-full block bg-[#090b0d]"
            />
            <div className="absolute top-2 left-2 px-2 py-0.5 bg-[#090b0a]/90 border border-[#2d3630] rounded text-[10px] font-mono text-[#ebe7df] flex items-center gap-1.5">
              <Eye className="w-3 h-3 text-[#4ade80]" />
              <span className="font-bold truncate max-w-[140px]">{characterName || 'Survivor'}</span>
              <span className="text-[#fde047]">· {currentDir}</span>
            </div>
            <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1 pointer-events-none">
              <span className="px-1.5 py-0.5 bg-[#090b0a]/88 border border-[#2d3630] rounded text-[9px] font-mono text-[#d6d3cd]">
                {INDONESIAN_ITEMS[activeWeaponCode]?.name.split(' ')[0] || 'Parang'}
              </span>
              {hasHelmet && (
                <span className="px-1.5 py-0.5 bg-[#19241b]/90 border border-[#3f6212] rounded text-[9px] font-mono text-[#bef264]">
                  Kevlar Helmet
                </span>
              )}
              {hasArmor && (
                <span className="px-1.5 py-0.5 bg-[#16202a]/90 border border-[#0369a1] rounded text-[9px] font-mono text-[#7dd3fc]">
                  Body Armor
                </span>
              )}
              {hasBackpack && (
                <span className="px-1.5 py-0.5 bg-[#231c13]/90 border border-[#a16207] rounded text-[9px] font-mono text-[#fde047]">
                  45L Pack
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Rotate Left"
                data-testid="char-turn-left"
                onClick={() => setDirIndex((i) => (i + COMPASS_ORDER.length - 1) % COMPASS_ORDER.length)}
                className="h-8 w-8 flex items-center justify-center rounded bg-[#161b18] hover:bg-[#222a25] border border-[#2d3630] text-[#d6d3cd] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Rotate Right"
                data-testid="char-turn-right"
                onClick={() => setDirIndex((i) => (i + 1) % COMPASS_ORDER.length)}
                className="h-8 w-8 flex items-center justify-center rounded bg-[#161b18] hover:bg-[#222a25] border border-[#2d3630] text-[#d6d3cd] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1 flex-1">
              {QUICK_VIEWS.map((v) => {
                const active = currentDir === v.dir;
                return (
                  <button
                    key={v.dir}
                    type="button"
                    data-testid={`char-view-${v.label.toLowerCase().replace('/', '')}`}
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setDirIndex(COMPASS_ORDER.indexOf(v.dir));
                    }}
                    className={`h-8 rounded border text-[10px] font-mono uppercase cursor-pointer ${
                      active
                        ? 'bg-[#b91c1c] border-[#ef4444] text-white font-bold'
                        : 'bg-[#141916] border-[#28312b] text-[#a8a29e] hover:text-white'
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase text-[#8a948c]">Animation Preview</div>
            <div className="flex flex-wrap gap-1">
              {PREVIEW_POSES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`char-pose-${p.id}`}
                  onClick={() => {
                    soundEngine.playButtonClick();
                    setPose(p.id);
                  }}
                  className={`px-2 py-1 text-[10px] font-mono uppercase rounded border cursor-pointer ${
                    pose === p.id
                      ? 'bg-[#ca8a04] text-[#090c0a] border-[#fde047] font-bold'
                      : 'bg-[#141916] text-[#a8a29e] border-[#28312b] hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] font-mono uppercase text-[#fde047]">
              Gaya Grafik (32-Bit / Chibi / Anime / Watercolor / 3D)
            </div>
            <div className="grid grid-cols-3 gap-1">
              {GRAPHICS_ART_STYLES.map((st) => {
                const active =
                  artStyle === st.id || (st.id === 'style_32bit' && artStyle === 'atlas_hd');
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`char-artstyle-${st.id}`}
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setSpriteAtlasMode(st.id);
                      setArtStyle(st.id);
                    }}
                    className={`px-2 py-1 text-[10px] font-mono uppercase rounded border cursor-pointer truncate ${
                      active
                        ? 'bg-[#14532d] text-white border-[#22c55e] font-bold'
                        : 'bg-[#141916] text-[#a8a29e] border-[#28312b] hover:text-white'
                    }`}
                  >
                    {st.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 font-mono text-xs pt-1 border-t border-[#222a25]">
            <div className="text-[10px] uppercase text-[#8a948c]">Survivor Presets</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
              {CHARACTER_PRESET_SKINS.map((skin) => {
                const isActive =
                  appearance.shirtColor === skin.appearance.shirtColor &&
                  appearance.jacketStyle === skin.appearance.jacketStyle &&
                  appearance.hairStyle === skin.appearance.hairStyle;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    data-testid={`preset-skin-${skin.id}`}
                    onClick={() => handleSelectSkin(skin.id)}
                    className={`px-2.5 py-1.5 rounded border text-left flex items-center justify-between gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#1a221d] border-[#d97706] text-white'
                        : 'bg-[#131715] border-[#252d28] text-[#d6d3cd] hover:border-[#3c4840]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-xs border border-black shrink-0"
                        style={{ backgroundColor: skin.appearance.jacketColor || skin.appearance.shirtColor }}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-xs truncate">{skin.name}</div>
                        <div className="text-[10px] text-[#8a948c] truncate">{skin.roleLabel}</div>
                      </div>
                    </div>
                    {isActive && <Check className="w-3.5 h-3.5 text-[#eab308] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="sm:col-span-7 flex flex-col sm:overflow-hidden bg-[#101412] shrink-0 sm:shrink sm:min-h-0">
          <GameTabs<'look' | 'outfit' | 'stats' | 'gear'>
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'look', label: 'Head & Face', icon: <Palette className="w-3.5 h-3.5" /> },
              { id: 'outfit', label: 'Clothing & Pack', icon: <Shirt className="w-3.5 h-3.5" /> },
              { id: 'gear', label: 'Equipment', icon: <Swords className="w-3.5 h-3.5" />, badge: equippableItems.length },
              { id: 'stats', label: 'Stats', icon: <BarChart3 className="w-3.5 h-3.5" /> },
            ]}
          />

          <div className="flex-1 sm:overflow-y-auto p-3 sm:p-4 font-mono text-xs space-y-4">
            {tab === 'look' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase text-[#8a948c] mb-1">Survivor Name</label>
                    <input
                      type="text"
                      data-testid="char-name-input"
                      value={characterName}
                      onChange={(e) => setCharacterName(e.target.value)}
                      className="w-full h-9 px-2.5 bg-[#0b0e0c] border border-[#2b342e] rounded text-white text-base sm:text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase text-[#8a948c] mb-1">Body Build</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['Pria', 'Wanita'] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          data-testid={`char-gender-${g.toLowerCase()}`}
                          onClick={() => updateLook({ gender: g })}
                          className={`h-9 rounded border cursor-pointer ${
                            appearance.gender === g
                              ? 'bg-[#7f1d1d]/70 border-[#ef4444] text-white font-bold'
                              : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] uppercase text-[#8a948c] mb-1.5">Skin Tone</div>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Skin ${c}`}
                        onClick={() => updateLook({ skinColor: c })}
                        className={`w-7 h-7 rounded border-2 cursor-pointer ${
                          appearance.skinColor === c ? 'border-white scale-110' : 'border-black/70'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] uppercase text-[#8a948c] mb-1.5">Face Expression & Detail</div>
                  <div className="flex flex-wrap gap-1.5">
                    {FACE_STYLES.map((fs) => (
                      <button
                        key={fs}
                        type="button"
                        data-testid={`char-face-${fs.toLowerCase().replace(/\s+/g, '_')}`}
                        onClick={() => updateLook({ faceStyle: fs })}
                        className={`px-2.5 py-1.5 rounded border cursor-pointer ${
                          (appearance.faceStyle || 'Tegas') === fs
                            ? 'bg-[#1e2721] border-[#d97706] text-[#fde047] font-bold'
                            : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                        }`}
                      >
                        {fs}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <div className="text-[10px] uppercase text-[#8a948c] mb-1.5">Hair Style</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {HAIR_STYLES.map((hs) => (
                        <button
                          key={hs}
                          type="button"
                          data-testid={`char-hair-${hs.toLowerCase().replace(/\s+/g, '_')}`}
                          onClick={() => updateLook({ hairStyle: hs })}
                          className={`px-2.5 py-1.5 rounded border text-left cursor-pointer ${
                            appearance.hairStyle === hs
                              ? 'bg-[#1e2721] border-[#d97706] text-white font-bold'
                              : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                          }`}
                        >
                          {hs}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[#8a948c] mb-1.5">Hair Color</div>
                    <div className="flex flex-wrap gap-2">
                      {HAIR_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Hair color ${c}`}
                          onClick={() => updateLook({ hairColor: c })}
                          className={`w-7 h-7 rounded border-2 cursor-pointer ${
                            appearance.hairColor === c ? 'border-white scale-110' : 'border-black/70'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] uppercase text-[#8a948c] mb-1.5">Headgear & Face Accessory</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ACCESSORIES.map((acc) => (
                      <button
                        key={acc}
                        type="button"
                        data-testid={`char-acc-${acc.toLowerCase().replace(/\s+/g, '_')}`}
                        onClick={() => updateLook({ accessory: acc })}
                        className={`px-2.5 py-1.5 rounded border cursor-pointer ${
                          appearance.accessory === acc
                            ? 'bg-[#ca8a04] border-[#fde047] text-[#090c0a] font-bold'
                            : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                        }`}
                      >
                        {acc}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'outfit' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="text-[10px] uppercase text-[#8a948c]">Top / Shirt Style & Color</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TOP_STYLES.map((ts) => (
                      <button
                        key={ts}
                        type="button"
                        onClick={() => updateLook({ topStyle: ts })}
                        className={`px-2.5 py-1.5 rounded border text-left cursor-pointer ${
                          (appearance.topStyle || 'Kaos Lapangan') === ts
                            ? 'bg-[#1e2721] border-[#d97706] text-white font-bold'
                            : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                        }`}
                      >
                        {ts}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SHIRT_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateLook({ shirtColor: c })}
                        className={`w-7 h-7 rounded border-2 cursor-pointer ${
                          appearance.shirtColor === c ? 'border-white scale-110' : 'border-black/70'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#222a25]">
                  <div className="text-[10px] uppercase text-[#8a948c]">Jacket / Outerwear</div>
                  <div className="flex flex-wrap gap-1.5">
                    {JACKET_STYLES.map((js) => (
                      <button
                        key={js}
                        type="button"
                        data-testid={`char-jacket-${js.toLowerCase().replace(/\s+/g, '_')}`}
                        onClick={() => updateLook({ jacketStyle: js })}
                        className={`px-2.5 py-1.5 rounded border cursor-pointer ${
                          (appearance.jacketStyle || 'Jaket Parka') === js
                            ? 'bg-[#1e2721] border-[#d97706] text-white font-bold'
                            : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                        }`}
                      >
                        {js}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {JACKET_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateLook({ jacketColor: c })}
                        className={`w-7 h-7 rounded border-2 cursor-pointer ${
                          (appearance.jacketColor || '#323a30') === c ? 'border-white scale-110' : 'border-black/70'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2 border-t border-[#222a25]">
                  <div className="space-y-2">
                    <div className="text-[10px] uppercase text-[#8a948c]">Pants</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PANTS_STYLES.map((ps) => (
                        <button
                          key={ps}
                          type="button"
                          onClick={() => updateLook({ pantsStyle: ps })}
                          className={`px-2 py-1.5 rounded border text-left text-[11px] cursor-pointer ${
                            (appearance.pantsStyle || 'Celana Kargo') === ps
                              ? 'bg-[#1e2721] border-[#d97706] text-white font-bold'
                              : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                          }`}
                        >
                          {ps}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PANTS_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => updateLook({ pantsColor: c })}
                          className={`w-6 h-6 rounded border-2 cursor-pointer ${
                            appearance.pantsColor === c ? 'border-white scale-110' : 'border-black/70'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[10px] uppercase text-[#8a948c]">Shoes / Boots</div>
                    <div className="flex flex-wrap gap-1.5">
                      {SHOES_STYLES.map((ss) => (
                        <button
                          key={ss}
                          type="button"
                          onClick={() => updateLook({ shoesStyle: ss })}
                          className={`px-2 py-1.5 rounded border text-[11px] cursor-pointer ${
                            (appearance.shoesStyle || 'Boots Tempur') === ss
                              ? 'bg-[#1e2721] border-[#d97706] text-white font-bold'
                              : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                          }`}
                        >
                          {ss}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SHOES_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => updateLook({ shoesColor: c })}
                          className={`w-6 h-6 rounded border-2 cursor-pointer ${
                            appearance.shoesColor === c ? 'border-white scale-110' : 'border-black/70'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2 border-t border-[#222a25]">
                  <div className="space-y-2">
                    <div className="text-[10px] uppercase text-[#8a948c] flex items-center gap-1">
                      <Backpack className="w-3 h-3 text-[#d97706]" /> Backpack
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {BACKPACK_STYLES.map((bs) => (
                        <button
                          key={bs}
                          type="button"
                          data-testid={`char-pack-${bs.toLowerCase().replace(/\s+/g, '_')}`}
                          onClick={() => updateLook({ backpackStyle: bs })}
                          className={`px-2 py-1.5 rounded border text-left text-[11px] cursor-pointer ${
                            (appearance.backpackStyle || 'Ransel Taktis') === bs
                              ? 'bg-[#1e2721] border-[#d97706] text-white font-bold'
                              : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                          }`}
                        >
                          {bs}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {BACKPACK_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => updateLook({ backpackColor: c })}
                          className={`w-6 h-6 rounded border-2 cursor-pointer ${
                            (appearance.backpackColor || '#4c3e2c') === c ? 'border-white scale-110' : 'border-black/70'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[10px] uppercase text-[#8a948c] flex items-center gap-1">
                      <Shield className="w-3 h-3 text-[#38bdf8]" /> Armor Visual
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ARMOR_COSMETICS.map((ac) => (
                        <button
                          key={ac}
                          type="button"
                          onClick={() => updateLook({ armorStyle: ac })}
                          className={`px-2 py-1.5 rounded border text-left text-[11px] cursor-pointer ${
                            (appearance.armorStyle || 'Otomatis') === ac
                              ? 'bg-[#17242e] border-[#38bdf8] text-white font-bold'
                              : 'bg-[#0d110f] border-[#252e28] text-[#a8a29e]'
                          }`}
                        >
                          {ac}
                        </button>
                      ))}
                    </div>
                    <div className="text-[10px] text-[#78827a]">
                      Mode &ldquo;Otomatis&rdquo; menampilkan armor dan helm saat dipakai di Equipment.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'gear' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {equipSlotLabels.map(({ slot, label }) => {
                    const eq = equipBonuses.equippedBySlot[slot];
                    const def = eq ? INDONESIAN_ITEMS[eq.itemCode] : null;
                    return (
                      <div
                        key={slot}
                        className={`p-2 rounded border text-center ${
                          eq ? 'bg-[#17211a] border-[#d97706]' : 'bg-[#0d110f] border-[#252e28] text-[#606a62]'
                        }`}
                      >
                        <div className="text-[9px] uppercase text-[#8a948c]">{label}</div>
                        <div className="text-lg my-0.5">{def?.icon || '·'}</div>
                        <div className="text-[10px] truncate text-white font-semibold">
                          {def ? def.name.split(' ')[0] : 'Empty'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase text-[#8a948c]">
                    Owned Weapons, Armor & Gear (Visible on Character)
                  </div>
                  {equippableItems.length === 0 ? (
                    <div className="p-3 bg-[#141916] border border-[#252e28] rounded text-[#8a948c]">
                      No gear in backpack yet. Loot containers or craft items to equip them here.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {equippableItems.map((it) => {
                        const def = INDONESIAN_ITEMS[it.itemCode];
                        if (!def) return null;
                        return (
                          <div
                            key={it.id}
                            className={`px-3 py-2 rounded border flex items-center justify-between gap-2 ${
                              it.isEquipped
                                ? 'bg-[#1a241d] border-[#4ade80]'
                                : 'bg-[#131715] border-[#252d28]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-base">{def.icon}</span>
                              <div className="min-w-0">
                                <div className="text-white font-bold truncate">{def.name}</div>
                                <div className="text-[10px] text-[#8a948c]">
                                  {def.weaponStats
                                    ? `DMG ${def.weaponStats.damage} · RNG ${def.weaponStats.range}m`
                                    : def.equipmentStats?.defenseBonus
                                    ? `DEF +${def.equipmentStats.defenseBonus}`
                                    : def.equipmentStats?.capacityBonusKg
                                    ? `Carry +${def.equipmentStats.capacityBonusKg}kg`
                                    : def.category}
                                </div>
                              </div>
                            </div>
                            <GameButton
                              size="sm"
                              variant={it.isEquipped ? 'success' : 'secondary'}
                              disabled={it.isEquipped || !onEquipItem}
                              onClick={() => onEquipItem?.(it)}
                            >
                              {it.isEquipped ? 'Equipped' : 'Equip'}
                            </GameButton>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'stats' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 bg-[#141916] border border-[#252e28] rounded">
                    <div className="text-[10px] text-[#8a948c] flex items-center gap-1">
                      <Heart className="w-3 h-3 text-[#ef4444]" /> Health
                    </div>
                    <div className="text-base font-bold text-white mt-0.5">{Math.round(attributes.health)} / 100</div>
                  </div>
                  <div className="p-2.5 bg-[#141916] border border-[#252e28] rounded">
                    <div className="text-[10px] text-[#8a948c] flex items-center gap-1">
                      <Zap className="w-3 h-3 text-[#eab308]" /> Stamina
                    </div>
                    <div className="text-base font-bold text-[#fde047] mt-0.5">{Math.round(attributes.stamina)}%</div>
                  </div>
                  <div className="p-2.5 bg-[#141916] border border-[#252e28] rounded">
                    <div className="text-[10px] text-[#8a948c] flex items-center gap-1">
                      <Shield className="w-3 h-3 text-[#38bdf8]" /> Defense
                    </div>
                    <div className="text-base font-bold text-[#7dd3fc] mt-0.5">+{equipBonuses.defense}</div>
                  </div>
                  <div className="p-2.5 bg-[#141916] border border-[#252e28] rounded">
                    <div className="text-[10px] text-[#8a948c]">Carry / Kills</div>
                    <div className="text-base font-bold text-[#86efac] mt-0.5">
                      {invWeight.toFixed(0)}/{maxCarry}kg · {zombieKills}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <StatBar
                    label="Hunger"
                    value={Math.round(attributes.hunger)}
                    max={100}
                    valueLabel={`${Math.round(attributes.hunger)}%`}
                    colorClass={attributes.hunger < 25 ? 'bg-[#ef4444]' : 'bg-[#22c55e]'}
                  />
                  <StatBar
                    label="Thirst"
                    value={Math.round(attributes.thirst)}
                    max={100}
                    valueLabel={`${Math.round(attributes.thirst)}%`}
                    colorClass={attributes.thirst < 25 ? 'bg-[#ef4444]' : 'bg-[#38bdf8]'}
                  />
                  <StatBar
                    label="Infection"
                    value={Math.round(attributes.infection)}
                    max={100}
                    valueLabel={`${Math.round(attributes.infection)}%`}
                    colorClass={attributes.infection > 40 ? 'bg-[#dc2626]' : 'bg-[#84cc16]'}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase text-[#8a948c]">Survivor Skills</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(Object.entries(skills) as Array<[keyof CharacterSkills, number]>).map(([k, val]) => (
                      <div key={k} className="p-2 bg-[#131715] border border-[#252d28] rounded space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#d6d3cd]">{k}</span>
                          <span className="text-[#fde047] font-bold">Lv.{Math.floor(val)}</span>
                        </div>
                        <div className="h-1.5 bg-[#0b0e0c] rounded-xs overflow-hidden">
                          <div
                            className="h-full bg-[#d97706]"
                            style={{ width: `${Math.min(100, Math.round((val / 10) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
