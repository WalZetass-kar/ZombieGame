import { INDONESIAN_ITEMS } from './itemsData';
import { addMaterialToInventory } from './rules';
import { InventoryItemInstance } from './types';

export interface GridCraftPattern {
  id: string;
  name: string;
  category: 'Senjata' | 'Makanan' | 'Medis' | 'Alat & Pertahanan';
  /** 9-slot 3x3 pattern (row-major: 0..2 top, 3..5 mid, 6..8 bottom). `null` = empty slot. */
  pattern: (string | null)[];
  resultItemCode: string;
  resultQuantity: number;
  hint: string;
}

/**
 * Minecraft-style 3x3 Crafting Table patterns for AFTERFALL.
 * Players arrange real inventory materials on the 3x3 grid to forge weapons, tools, traps, and meals!
 */
export const MINECRAFT_GRID_PATTERNS: GridCraftPattern[] = [
  {
    id: 'grid_kapak_sederhana',
    name: 'Kapak Batu Sederhana',
    category: 'Alat & Pertahanan',
    pattern: [
      'batu_bata', 'batu_bata', null,
      'batu_bata', 'kayu_papan', null,
      null,        'kayu_papan', null,
    ],
    resultItemCode: 'kapak_sederhana',
    resultQuantity: 1,
    hint: 'Batu di kiri-atas membentuk kepala kapak + 2 Kayu tangkai tengah',
  },
  {
    id: 'grid_tombak_besi',
    name: 'Tombak Besi Tempa',
    category: 'Senjata',
    pattern: [
      null, null, 'besi_logam',
      null, 'kayu_papan', null,
      'kayu_papan', null, null,
    ],
    resultItemCode: 'tombak_besi',
    resultQuantity: 1,
    hint: 'Diagonal: Besi di kanan-atas + 2 Kayu ke kiri-bawah',
  },
  {
    id: 'grid_katana_baja',
    name: 'Katana Baja Nusantara',
    category: 'Senjata',
    pattern: [
      null, 'besi_logam', null,
      null, 'besi_logam', null,
      null, 'kayu_papan', null,
    ],
    resultItemCode: 'katana_baja',
    resultQuantity: 1,
    hint: 'Kolom tengah: 2 Besi di atas + 1 Kayu gagang di bawah',
  },
  {
    id: 'grid_palu_godam',
    name: 'Palu Godam Berat',
    category: 'Senjata',
    pattern: [
      'besi_logam', 'besi_logam', 'besi_logam',
      null,         'kayu_papan', null,
      null,         'kayu_papan', null,
    ],
    resultItemCode: 'palu_godam',
    resultQuantity: 1,
    hint: 'Bentuk T: 3 Besi di baris atas + 2 Kayu tangkai tengah',
  },
  {
    id: 'grid_busur_kompon',
    name: 'Busur Kompon Pemburu',
    category: 'Senjata',
    pattern: [
      null, 'kayu_papan', 'kain_perca',
      'kayu_papan', null, 'kain_perca',
      null, 'kayu_papan', 'kain_perca',
    ],
    resultItemCode: 'busur_kompon',
    resultQuantity: 1,
    hint: 'Lengkungan 3 Kayu di kiri-tengah + 3 Kain tali busur di kanan',
  },
  {
    id: 'grid_smg_mp5',
    name: 'SMG MP5 Taktis',
    category: 'Senjata',
    pattern: [
      'besi_logam', 'besi_logam', 'komponen_elektronik',
      null,         'besi_logam', null,
      null,         'kayu_papan', null,
    ],
    resultItemCode: 'smg_mp5',
    resultQuantity: 1,
    hint: 'Laras 2 Besi + Elektronik di baris atas, Besi tengah & Kayu popor',
  },
  {
    id: 'grid_senapan_ss2',
    name: 'Senapan Serbu SS2-V1 Pindad',
    category: 'Senjata',
    pattern: [
      'besi_logam', 'inti_baja', 'komponen_elektronik',
      'kayu_papan', 'besi_logam', null,
      null,         null,         null,
    ],
    resultItemCode: 'senapan_serbu_ss2',
    resultQuantity: 1,
    hint: 'Besi + Inti Baja + Elektronik di atas, Kayu + Besi di tengah',
  },
  {
    id: 'grid_perban_steril',
    name: 'Perban Kasa Steril (×2)',
    category: 'Medis',
    pattern: [
      null, null, null,
      'kain_perca', 'kain_perca', 'kain_perca',
      null, null, null,
    ],
    resultItemCode: 'perban_steril',
    resultQuantity: 2,
    hint: '3 Kain Perca sejajar horizontal di baris tengah',
  },
  {
    id: 'grid_medkit_taktis',
    name: 'Medkit Taktis Lapangan',
    category: 'Medis',
    pattern: [
      null, 'kain_perca', null,
      'kain_perca', 'antiseptik', 'kain_perca',
      null, 'kain_perca', null,
    ],
    resultItemCode: 'medkit_taktis',
    resultQuantity: 1,
    hint: 'Bentuk Palang (+): Antiseptik di tengah dikelilingi 4 Kain Perca',
  },
  {
    id: 'grid_amunisi_9mm',
    name: 'Amunisi 9mm (×12)',
    category: 'Senjata',
    pattern: [
      null, 'besi_logam', null,
      null, 'batu_bata', null,
      null, null, null,
    ],
    resultItemCode: 'amunisi_9mm',
    resultQuantity: 12,
    hint: '1 Besi di atas 1 Batu/Mesiu',
  },
  {
    id: 'grid_perangkap_zombie',
    name: 'Perangkap Duri Besi',
    category: 'Alat & Pertahanan',
    pattern: [
      'besi_logam', null, 'besi_logam',
      'kayu_papan', 'kayu_papan', 'kayu_papan',
      null, null, null,
    ],
    resultItemCode: 'perangkap_zombie',
    resultQuantity: 1,
    hint: '2 Duri Besi di atas papan 3 Kayu',
  },
  {
    id: 'grid_ayam_bakar',
    name: 'Ayam Bakar Rempah',
    category: 'Makanan',
    pattern: [
      null, 'daging_ayam_mentah', null,
      null, 'kayu_papan', null,
      null, null, null,
    ],
    resultItemCode: 'ayam_bakar_rempah',
    resultQuantity: 1,
    hint: 'Daging Ayam Mentah di atas Kayu Bakar',
  },
  {
    id: 'grid_sate_rusa',
    name: 'Sate Rusa Nusantara',
    category: 'Makanan',
    pattern: [
      null, 'daging_rusa_mentah', null,
      null, 'bambu_batang', null,
      null, 'kayu_papan', null,
    ],
    resultItemCode: 'sate_rusa_nusantara',
    resultQuantity: 1,
    hint: 'Daging Rusa + Tusuk Bambu + Kayu Bakar vertikal',
  },
  {
    id: 'grid_ikan_bakar',
    name: 'Ikan Sungai Bakar Sambal',
    category: 'Makanan',
    pattern: [
      null, 'ikan_sungai_segar', null,
      null, 'kayu_papan', null,
      null, null, null,
    ],
    resultItemCode: 'ikan_bakar_sambal',
    resultQuantity: 1,
    hint: 'Ikan Sungai Segar di atas Kayu Bakar',
  },
  {
    id: 'grid_rendang_darurat',
    name: 'Rendang Daging Hutan',
    category: 'Makanan',
    pattern: [
      null, 'daging_babi_mentah', null,
      null, 'buah_kelapa', null,
      null, 'kayu_papan', null,
    ],
    resultItemCode: 'rendang_darurat',
    resultQuantity: 1,
    hint: 'Daging Babi Hutan + Santan Kelapa + Kayu Bakar vertikal',
  },
];

function trimPatternBox(slots: (string | null)[]): string {
  let minR = 3, maxR = -1, minC = 3, maxC = -1;
  for (let i = 0; i < 9; i++) {
    if (slots[i]) {
      const r = Math.floor(i / 3);
      const c = i % 3;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }
  }
  if (maxR < 0) return '';
  const rows: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    const cols: string[] = [];
    for (let c = minC; c <= maxC; c++) {
      cols.push(slots[r * 3 + c] || '_');
    }
    rows.push(cols.join(','));
  }
  return rows.join('|');
}

/**
 * Matches a 9-slot 3x3 crafting grid against all defined Minecraft-style patterns
 * (translation-invariant inside the 3x3 table — works anywhere on the grid!).
 */
export function matchMinecraftGridPattern(slots: (string | null)[]): GridCraftPattern | null {
  const sig = trimPatternBox(slots);
  if (!sig) return null;
  for (const pat of MINECRAFT_GRID_PATTERNS) {
    if (trimPatternBox(pat.pattern) === sig) {
      return pat;
    }
  }
  return null;
}

/**
 * Counts how many of each itemCode are required by the current 3x3 grid placement.
 */
export function countGridIngredients(slots: (string | null)[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const code of slots) {
    if (!code) continue;
    counts[code] = (counts[code] || 0) + 1;
  }
  return counts;
}

/**
 * Validates inventory stock and executes a 3x3 Minecraft-style grid craft atomically.
 */
export function executeMinecraftGridCraft(
  slots: (string | null)[],
  inventory: InventoryItemInstance[]
): {
  ok: boolean;
  pattern: GridCraftPattern | null;
  updatedInventory: InventoryItemInstance[];
  message: string;
} {
  const matched = matchMinecraftGridPattern(slots);
  if (!matched) {
    return {
      ok: false,
      pattern: null,
      updatedInventory: inventory,
      message: 'Pola belum cocok dengan resep — cek Buku Pola di sebelah kiri.',
    };
  }
  const needed = countGridIngredients(slots);
  for (const [code, qty] of Object.entries(needed)) {
    const available = inventory
      .filter((it) => it.itemCode === code && !it.isEquipped)
      .reduce((acc, it) => acc + it.quantity, 0);
    if (available < qty) {
      const label = INDONESIAN_ITEMS[code]?.name || code;
      return {
        ok: false,
        pattern: matched,
        updatedInventory: inventory,
        message: `Bahan kurang: butuh ${qty}× ${label} (tersedia ${available}).`,
      };
    }
  }

  // Deduct materials safely (skipping equipped gear!)
  const nextInv: InventoryItemInstance[] = inventory.map((it) => ({ ...it }));
  for (const [code, qty] of Object.entries(needed)) {
    let rem = qty;
    for (let i = 0; i < nextInv.length && rem > 0; i++) {
      if (nextInv[i].itemCode === code && !nextInv[i].isEquipped && nextInv[i].quantity > 0) {
        const take = Math.min(rem, nextInv[i].quantity);
        nextInv[i].quantity -= take;
        rem -= take;
      }
    }
  }
  const cleaned = nextInv.filter((it) => it.quantity > 0);
  const withOutput = addMaterialToInventory(cleaned, matched.resultItemCode, matched.resultQuantity);
  const outName = INDONESIAN_ITEMS[matched.resultItemCode]?.name || matched.name;
  return {
    ok: true,
    pattern: matched,
    updatedInventory: withOutput,
    message: `Berhasil merakit ${matched.resultQuantity}× ${outName}!`,
  };
}
