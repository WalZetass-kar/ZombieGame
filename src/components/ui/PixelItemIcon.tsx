import React from 'react';
import { INDONESIAN_ITEMS } from '../../game/itemsData';
import type { ItemCategory } from '../../game/types';

export interface PixelItemIconProps {
  itemCode?: string | null;
  category?: ItemCategory | string;
  structureType?: string;
  size?: number;
  className?: string;
}

type PixelIconKind =
  | 'wood'
  | 'stone'
  | 'iron'
  | 'steel'
  | 'circuit'
  | 'fuel'
  | 'cloth'
  | 'rope'
  | 'seed'
  | 'blade'
  | 'axe'
  | 'hammer'
  | 'spear'
  | 'pistol'
  | 'rifle'
  | 'shotgun'
  | 'bow'
  | 'grenade'
  | 'ammo'
  | 'medkit'
  | 'pill'
  | 'bandage'
  | 'food_hot'
  | 'food_can'
  | 'fruit'
  | 'meat'
  | 'water'
  | 'coffee'
  | 'helmet'
  | 'armor'
  | 'backpack'
  | 'tool'
  | 'wall_wood'
  | 'wall_stone'
  | 'wall_iron'
  | 'turret'
  | 'trap'
  | 'campfire'
  | 'crate';

function resolvePixelIconKind(
  itemCode?: string | null,
  category?: ItemCategory | string,
  structureType?: string
): PixelIconKind {
  if (structureType) {
    const st = structureType.toLowerCase();
    if (st.includes('iron') || st.includes('reinforced')) return 'wall_iron';
    if (st.includes('stone') || st.includes('bata')) return 'wall_stone';
    if (st.includes('fence') || st.includes('barikade') || st.includes('bambu') || st.includes('pintu') || st.includes('watchtower'))
      return 'wall_wood';
    if (st.includes('turret') || st.includes('searchlight') || st.includes('lighting') || st.includes('alarm'))
      return 'turret';
    if (st.includes('trap')) return 'trap';
    if (st.includes('api') || st.includes('fire')) return 'campfire';
    if (st.includes('water') || st.includes('rain')) return 'water';
    return 'crate';
  }

  const code = (itemCode || '').toLowerCase();
  const def = itemCode ? INDONESIAN_ITEMS[itemCode] : undefined;
  const cat = category || def?.category || '';

  if (code.includes('kayu') || code.includes('bambu')) return 'wood';
  if (code.includes('batu') || code.includes('bata')) return 'stone';
  if (code.includes('inti_baja') || code.includes('baja_taktis')) return 'steel';
  if (code.includes('besi') || code.includes('logam') || code.includes('kawat')) return 'iron';
  if (code.includes('elektronik') || code.includes('baterai') || code.includes('aki') || code.includes('busi'))
    return 'circuit';
  if (code.includes('bensin') || code.includes('oli') || code.includes('molotov')) return 'fuel';
  if (code.includes('kain')) return 'cloth';
  if (code.includes('tali') || code.includes('pancing')) return 'rope';
  if (code.includes('bibit')) return 'seed';

  if (code.includes('granat') || code.includes('bom')) return 'grenade';
  if (code.includes('peluru') || code.includes('panah') || cat === 'Ammunition') return 'ammo';
  if (code.includes('busur')) return 'bow';
  if (code.includes('shotgun')) return 'shotgun';
  if (code.includes('senapan') || code.includes('ss2') || code.includes('sniper') || code.includes('smg'))
    return 'rifle';
  if (code.includes('pistol') || code.includes('revolver')) return 'pistol';
  if (code.includes('kapak')) return 'axe';
  if (code.includes('palu') || code.includes('kunci_inggris') || code.includes('linggis') || code.includes('tongkat'))
    return 'hammer';
  if (code.includes('tombak')) return 'spear';
  if (
    code.includes('parang') ||
    code.includes('golok') ||
    code.includes('celurit') ||
    code.includes('keris') ||
    code.includes('pisau') ||
    code.includes('katana') ||
    code.includes('pedang')
  )
    return 'blade';

  if (code.includes('perban')) return 'bandage';
  if (code.includes('antibiotik') || code.includes('penawar') || code.includes('jamu') || code.includes('tolak'))
    return 'pill';
  if (code.includes('kotak_p3k') || code.includes('medis') || cat === 'Medical Items') return 'medkit';

  if (code.includes('kopi') || code.includes('teh') || code.includes('susu')) return 'coffee';
  if (code.includes('air') || code.includes('kelapa') || cat === 'Drinks') return 'water';
  if (code.includes('sarden') || code.includes('kornet') || code.includes('biskuit')) return 'food_can';
  if (code.includes('pisang') || code.includes('singkong') || code.includes('ubi') || code.includes('jagung') || code.includes('cabai'))
    return 'fruit';
  if (code.includes('daging') || code.includes('ikan')) return 'meat';
  if (cat === 'Food') return 'food_hot';

  if (code.includes('helm') || def?.equipmentStats?.slot === 'helmet') return 'helmet';
  if (code.includes('rompi') || code.includes('jaket') || def?.equipmentStats?.slot === 'body_armor') return 'armor';
  if (code.includes('tas') || code.includes('ransel') || def?.equipmentStats?.slot === 'backpack') return 'backpack';
  if (cat === 'Tools' || code.includes('kit_perbaikan') || code.includes('kompas') || code.includes('senter'))
    return 'tool';

  if (cat === 'Melee Weapons') return 'blade';
  if (cat === 'Firearms') return 'pistol';
  if (cat === 'Crafting Materials') return 'wood';
  return 'crate';
}

/**
 * Crisp 16x16 nearest-neighbor Pixel-Art SVG Icon for AFTERFALL items, materials, weapons & structures.
 * Zero generic emoji icons — engineered for military-survival dark pixel UI consistency.
 */
export const PixelItemIcon: React.FC<PixelItemIconProps> = ({
  itemCode,
  category,
  structureType,
  size = 18,
  className = '',
}) => {
  const kind = resolvePixelIconKind(itemCode, category, structureType);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`inline-block shrink-0 select-none ${className}`}
    >
      {kind === 'wood' && (
        <>
          <rect x="1" y="4" width="14" height="4" fill="#451a03" />
          <rect x="2" y="5" width="12" height="2" fill="#b45309" />
          <rect x="3" y="5" width="4" height="1" fill="#d97706" />
          <rect x="1" y="9" width="14" height="4" fill="#451a03" />
          <rect x="2" y="10" width="12" height="2" fill="#92400e" />
          <rect x="8" y="10" width="4" height="1" fill="#d97706" />
        </>
      )}

      {kind === 'stone' && (
        <>
          <rect x="2" y="5" width="12" height="8" fill="#1c1917" />
          <rect x="3" y="4" width="10" height="8" fill="#57534e" />
          <rect x="4" y="4" width="7" height="4" fill="#a8a29e" />
          <rect x="5" y="5" width="4" height="2" fill="#d6d3d1" />
          <rect x="8" y="8" width="4" height="3" fill="#44403c" />
        </>
      )}

      {kind === 'iron' && (
        <>
          <rect x="2" y="5" width="12" height="7" fill="#0f172a" />
          <rect x="3" y="4" width="10" height="3" fill="#94a3b8" />
          <rect x="4" y="4" width="6" height="1" fill="#e2e8f0" />
          <rect x="3" y="7" width="10" height="4" fill="#475569" />
          <rect x="5" y="8" width="2" height="2" fill="#cbd5e1" />
          <rect x="10" y="8" width="2" height="2" fill="#cbd5e1" />
        </>
      )}

      {kind === 'steel' && (
        <>
          <rect x="2" y="3" width="12" height="10" fill="#090d16" />
          <rect x="3" y="4" width="10" height="8" fill="#1e293b" />
          <rect x="4" y="5" width="8" height="6" fill="#38bdf8" />
          <rect x="6" y="6" width="4" height="4" fill="#e0f2fe" />
          <rect x="3" y="4" width="2" height="2" fill="#facc15" />
          <rect x="11" y="10" width="2" height="2" fill="#facc15" />
        </>
      )}

      {kind === 'circuit' && (
        <>
          <rect x="2" y="3" width="12" height="10" fill="#052e16" />
          <rect x="3" y="4" width="10" height="8" fill="#15803d" />
          <rect x="6" y="6" width="4" height="4" fill="#1e293b" />
          <rect x="4" y="5" width="2" height="1" fill="#facc15" />
          <rect x="10" y="5" width="2" height="1" fill="#facc15" />
          <rect x="4" y="10" width="2" height="1" fill="#facc15" />
          <rect x="10" y="10" width="2" height="1" fill="#facc15" />
          <rect x="7" y="7" width="2" height="2" fill="#38bdf8" />
        </>
      )}

      {kind === 'fuel' && (
        <>
          <rect x="3" y="3" width="10" height="11" fill="#450a0a" />
          <rect x="4" y="4" width="8" height="9" fill="#dc2626" />
          <rect x="5" y="2" width="3" height="2" fill="#facc15" />
          <rect x="9" y="4" width="2" height="3" fill="#7f1d1d" />
          <rect x="5" y="7" width="5" height="4" fill="#ef4444" />
          <rect x="6" y="8" width="3" height="2" fill="#fde047" />
        </>
      )}

      {kind === 'cloth' && (
        <>
          <rect x="2" y="4" width="12" height="8" fill="#1e293b" />
          <rect x="3" y="5" width="10" height="6" fill="#cbd5e1" />
          <rect x="4" y="6" width="8" height="2" fill="#f8fafc" />
          <rect x="4" y="9" width="6" height="1" fill="#94a3b8" />
        </>
      )}

      {kind === 'rope' && (
        <>
          <rect x="3" y="3" width="10" height="10" fill="#451a03" />
          <rect x="4" y="4" width="8" height="8" fill="#ca8a04" />
          <rect x="6" y="6" width="4" height="4" fill="#111613" />
          <rect x="5" y="4" width="2" height="2" fill="#fde047" />
          <rect x="9" y="10" width="2" height="2" fill="#fde047" />
        </>
      )}

      {kind === 'seed' && (
        <>
          <rect x="3" y="3" width="10" height="11" fill="#14532d" />
          <rect x="4" y="4" width="8" height="9" fill="#22c55e" />
          <rect x="6" y="6" width="4" height="5" fill="#dcfce7" />
          <rect x="7" y="7" width="2" height="3" fill="#15803d" />
        </>
      )}

      {kind === 'blade' && (
        <>
          <rect x="2" y="11" width="4" height="3" fill="#78350f" />
          <rect x="3" y="12" width="2" height="2" fill="#b45309" />
          <rect x="5" y="9" width="3" height="3" fill="#facc15" />
          <rect x="7" y="7" width="3" height="3" fill="#94a3b8" />
          <rect x="9" y="5" width="3" height="3" fill="#cbd5e1" />
          <rect x="11" y="3" width="3" height="3" fill="#f8fafc" />
        </>
      )}

      {kind === 'axe' && (
        <>
          <rect x="3" y="9" width="2" height="5" fill="#78350f" />
          <rect x="5" y="6" width="2" height="4" fill="#b45309" />
          <rect x="7" y="3" width="2" height="4" fill="#92400e" />
          <rect x="7" y="2" width="6" height="5" fill="#64748b" />
          <rect x="11" y="2" width="2" height="6" fill="#e2e8f0" />
        </>
      )}

      {kind === 'hammer' && (
        <>
          <rect x="7" y="6" width="2" height="8" fill="#78350f" />
          <rect x="8" y="6" width="1" height="8" fill="#b45309" />
          <rect x="3" y="2" width="10" height="4" fill="#475569" />
          <rect x="4" y="3" width="8" height="2" fill="#cbd5e1" />
        </>
      )}

      {kind === 'spear' && (
        <>
          <rect x="2" y="12" width="3" height="2" fill="#78350f" />
          <rect x="4" y="10" width="3" height="2" fill="#92400e" />
          <rect x="6" y="8" width="3" height="2" fill="#b45309" />
          <rect x="8" y="6" width="3" height="2" fill="#78350f" />
          <rect x="10" y="2" width="4" height="4" fill="#e2e8f0" />
          <rect x="11" y="3" width="2" height="2" fill="#94a3b8" />
        </>
      )}

      {kind === 'pistol' && (
        <>
          <rect x="2" y="4" width="11" height="4" fill="#1e293b" />
          <rect x="3" y="5" width="9" height="2" fill="#64748b" />
          <rect x="4" y="4" width="6" height="1" fill="#cbd5e1" />
          <rect x="3" y="8" width="4" height="5" fill="#334155" />
          <rect x="4" y="9" width="2" height="3" fill="#78350f" />
          <rect x="7" y="8" width="2" height="2" fill="#94a3b8" />
        </>
      )}

      {kind === 'rifle' && (
        <>
          <rect x="1" y="6" width="14" height="3" fill="#0f172a" />
          <rect x="2" y="7" width="12" height="2" fill="#475569" />
          <rect x="5" y="5" width="5" height="1" fill="#94a3b8" />
          <rect x="1" y="8" width="3" height="3" fill="#1e293b" />
          <rect x="7" y="9" width="2" height="4" fill="#334155" />
          <rect x="12" y="6" width="3" height="1" fill="#cbd5e1" />
        </>
      )}

      {kind === 'shotgun' && (
        <>
          <rect x="1" y="6" width="14" height="3" fill="#1c1917" />
          <rect x="5" y="6" width="10" height="2" fill="#64748b" />
          <rect x="7" y="8" width="5" height="2" fill="#b45309" />
          <rect x="1" y="8" width="4" height="3" fill="#78350f" />
        </>
      )}

      {kind === 'bow' && (
        <>
          <rect x="4" y="2" width="2" height="12" fill="#cbd5e1" />
          <rect x="6" y="2" width="3" height="2" fill="#92400e" />
          <rect x="9" y="4" width="2" height="8" fill="#b45309" />
          <rect x="6" y="12" width="3" height="2" fill="#92400e" />
          <rect x="3" y="7" width="10" height="1" fill="#fde047" />
        </>
      )}

      {kind === 'grenade' && (
        <>
          <rect x="6" y="2" width="4" height="2" fill="#94a3b8" />
          <rect x="4" y="4" width="8" height="9" fill="#14532d" />
          <rect x="5" y="5" width="6" height="7" fill="#15803d" />
          <rect x="6" y="6" width="2" height="2" fill="#4ade80" />
          <rect x="9" y="6" width="2" height="2" fill="#4ade80" />
          <rect x="6" y="9" width="2" height="2" fill="#4ade80" />
        </>
      )}

      {kind === 'ammo' && (
        <>
          <rect x="2" y="5" width="3" height="8" fill="#78350f" />
          <rect x="2" y="6" width="3" height="5" fill="#eab308" />
          <rect x="3" y="3" width="1" height="2" fill="#f97316" />
          <rect x="6" y="5" width="3" height="8" fill="#78350f" />
          <rect x="6" y="6" width="3" height="5" fill="#eab308" />
          <rect x="7" y="3" width="1" height="2" fill="#f97316" />
          <rect x="10" y="5" width="3" height="8" fill="#78350f" />
          <rect x="10" y="6" width="3" height="5" fill="#eab308" />
          <rect x="11" y="3" width="1" height="2" fill="#f97316" />
        </>
      )}

      {kind === 'medkit' && (
        <>
          <rect x="2" y="4" width="12" height="9" fill="#0f172a" />
          <rect x="3" y="5" width="10" height="7" fill="#f8fafc" />
          <rect x="6" y="3" width="4" height="2" fill="#64748b" />
          <rect x="7" y="6" width="2" height="5" fill="#dc2626" />
          <rect x="5" y="8" width="6" height="2" fill="#dc2626" />
        </>
      )}

      {kind === 'pill' && (
        <>
          <rect x="5" y="2" width="6" height="2" fill="#cbd5e1" />
          <rect x="4" y="4" width="8" height="10" fill="#14532d" />
          <rect x="5" y="5" width="6" height="8" fill="#22c55e" />
          <rect x="5" y="7" width="6" height="3" fill="#fef08a" />
        </>
      )}

      {kind === 'bandage' && (
        <>
          <rect x="2" y="5" width="12" height="6" fill="#334155" />
          <rect x="3" y="6" width="10" height="4" fill="#f1f5f9" />
          <rect x="7" y="6" width="2" height="4" fill="#ef4444" />
        </>
      )}

      {kind === 'food_hot' && (
        <>
          <rect x="5" y="2" width="1" height="2" fill="#cbd5e1" />
          <rect x="9" y="2" width="1" height="2" fill="#cbd5e1" />
          <rect x="2" y="6" width="12" height="2" fill="#fde047" />
          <rect x="4" y="5" width="8" height="2" fill="#f97316" />
          <rect x="2" y="8" width="12" height="5" fill="#1e293b" />
          <rect x="3" y="8" width="10" height="4" fill="#dc2626" />
        </>
      )}

      {kind === 'food_can' && (
        <>
          <rect x="4" y="3" width="8" height="10" fill="#1e293b" />
          <rect x="5" y="3" width="6" height="2" fill="#cbd5e1" />
          <rect x="5" y="5" width="6" height="6" fill="#dc2626" />
          <rect x="6" y="7" width="4" height="2" fill="#fde047" />
          <rect x="5" y="11" width="6" height="2" fill="#94a3b8" />
        </>
      )}

      {kind === 'fruit' && (
        <>
          <rect x="4" y="4" width="8" height="8" fill="#854d0e" />
          <rect x="5" y="5" width="6" height="6" fill="#facc15" />
          <rect x="6" y="6" width="3" height="2" fill="#fef9c3" />
          <rect x="7" y="2" width="2" height="2" fill="#22c55e" />
        </>
      )}

      {kind === 'meat' && (
        <>
          <rect x="3" y="4" width="9" height="8" fill="#450a0a" />
          <rect x="4" y="5" width="7" height="6" fill="#dc2626" />
          <rect x="5" y="6" width="3" height="2" fill="#fca5a5" />
          <rect x="11" y="7" width="3" height="2" fill="#f8fafc" />
        </>
      )}

      {kind === 'water' && (
        <>
          <rect x="6" y="2" width="4" height="2" fill="#1d4ed8" />
          <rect x="4" y="4" width="8" height="10" fill="#0c4a6e" />
          <rect x="5" y="5" width="6" height="8" fill="#38bdf8" />
          <rect x="6" y="6" width="2" height="5" fill="#bae6fd" />
        </>
      )}

      {kind === 'coffee' && (
        <>
          <rect x="3" y="5" width="8" height="8" fill="#451a03" />
          <rect x="4" y="6" width="6" height="6" fill="#92400e" />
          <rect x="11" y="6" width="2" height="4" fill="#78350f" />
          <rect x="4" y="5" width="6" height="1" fill="#fde68a" />
        </>
      )}

      {kind === 'helmet' && (
        <>
          <rect x="3" y="4" width="10" height="8" fill="#0f172a" />
          <rect x="4" y="4" width="8" height="5" fill="#3f6212" />
          <rect x="5" y="5" width="5" height="2" fill="#65a30d" />
          <rect x="3" y="9" width="10" height="2" fill="#1e293b" />
        </>
      )}

      {kind === 'armor' && (
        <>
          <rect x="3" y="3" width="10" height="11" fill="#0f172a" />
          <rect x="4" y="4" width="8" height="9" fill="#334155" />
          <rect x="5" y="6" width="6" height="5" fill="#475569" />
          <rect x="6" y="7" width="4" height="2" fill="#94a3b8" />
        </>
      )}

      {kind === 'backpack' && (
        <>
          <rect x="3" y="3" width="10" height="11" fill="#291a0e" />
          <rect x="4" y="4" width="8" height="9" fill="#855834" />
          <rect x="4" y="4" width="8" height="3" fill="#a67243" />
          <rect x="5" y="8" width="6" height="4" fill="#5c3a21" />
          <rect x="6" y="7" width="1" height="2" fill="#facc15" />
          <rect x="9" y="7" width="1" height="2" fill="#facc15" />
        </>
      )}

      {kind === 'tool' && (
        <>
          <rect x="2" y="5" width="12" height="9" fill="#1e293b" />
          <rect x="3" y="6" width="10" height="7" fill="#0284c7" />
          <rect x="6" y="3" width="4" height="2" fill="#94a3b8" />
          <rect x="5" y="9" width="6" height="2" fill="#fde047" />
        </>
      )}

      {kind === 'wall_wood' && (
        <>
          <rect x="2" y="3" width="3" height="11" fill="#78350f" />
          <rect x="6" y="3" width="3" height="11" fill="#92400e" />
          <rect x="10" y="3" width="3" height="11" fill="#78350f" />
          <rect x="1" y="6" width="14" height="2" fill="#b45309" />
          <rect x="1" y="10" width="14" height="2" fill="#b45309" />
        </>
      )}

      {kind === 'wall_stone' && (
        <>
          <rect x="1" y="3" width="14" height="10" fill="#292524" />
          <rect x="2" y="4" width="5" height="3" fill="#a8a29e" />
          <rect x="8" y="4" width="6" height="3" fill="#78716c" />
          <rect x="2" y="8" width="7" height="4" fill="#78716c" />
          <rect x="10" y="8" width="4" height="4" fill="#a8a29e" />
        </>
      )}

      {kind === 'wall_iron' && (
        <>
          <rect x="1" y="3" width="14" height="10" fill="#0f172a" />
          <rect x="2" y="4" width="12" height="8" fill="#475569" />
          <rect x="3" y="5" width="10" height="2" fill="#94a3b8" />
          <rect x="3" y="10" width="10" height="2" fill="#facc15" />
          <rect x="3" y="8" width="2" height="1" fill="#38bdf8" />
          <rect x="11" y="8" width="2" height="1" fill="#38bdf8" />
        </>
      )}

      {kind === 'turret' && (
        <>
          <rect x="5" y="9" width="6" height="5" fill="#334155" />
          <rect x="4" y="4" width="7" height="5" fill="#64748b" />
          <rect x="11" y="5" width="4" height="2" fill="#cbd5e1" />
          <rect x="6" y="6" width="2" height="2" fill="#ef4444" />
        </>
      )}

      {kind === 'trap' && (
        <>
          <rect x="1" y="11" width="14" height="3" fill="#78350f" />
          <rect x="3" y="6" width="2" height="5" fill="#cbd5e1" />
          <rect x="7" y="5" width="2" height="6" fill="#e2e8f0" />
          <rect x="11" y="6" width="2" height="5" fill="#cbd5e1" />
        </>
      )}

      {kind === 'campfire' && (
        <>
          <rect x="3" y="11" width="10" height="3" fill="#78350f" />
          <rect x="5" y="5" width="6" height="6" fill="#ea580c" />
          <rect x="6" y="7" width="4" height="4" fill="#facc15" />
          <rect x="7" y="3" width="2" height="2" fill="#f97316" />
        </>
      )}

      {kind === 'crate' && (
        <>
          <rect x="2" y="3" width="12" height="11" fill="#451a03" />
          <rect x="3" y="4" width="10" height="9" fill="#b45309" />
          <rect x="3" y="7" width="10" height="2" fill="#78350f" />
          <rect x="7" y="7" width="2" height="2" fill="#facc15" />
        </>
      )}
    </svg>
  );
};
