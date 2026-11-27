import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  Users,
  Sliders,
  Megaphone,
  FileText,
  Ban,
  CheckCircle,
  RefreshCw,
  BookOpen,
  UserCheck,
  PackagePlus,
} from 'lucide-react';
import { NPCInstance, QuestDefinition, QuestStatus } from '../game/types';
import { DISTRICT_METADATA } from '../game/questsData';
import { getApiUrl } from '../lib/endpoints';

interface AdminDashboardOverview {
  metrics: {
    totalUsers: number;
    totalCharacters: number;
    activeServers: number;
    totalZombiesKilled: number;
  };
  users: Array<{
    id: string | number;
    email: string;
    displayName?: string;
    username?: string;
    role: string;
    status: string;
  }>;
  auditLogs: Array<{
    id: string | number;
    action: string;
    targetType: string;
    createdAt: string;
  }>;
  activeWsClients?: number;
  announcement?: string;
}

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  quests: QuestDefinition[];
  npcs: NPCInstance[];
  onUpdateQuestStatus: (questId: string, status: QuestStatus) => void;
  onHealAllNpcs: () => void;
  onBroadcastAnnouncement: (message: string) => void;
  onUpdateWorldMultiplier: (zombieMult: number, lootMult: number) => void;
}

export const AdminDashboardModal: React.FC<AdminDashboardModalProps> = ({
  isOpen,
  onClose,
  quests,
  npcs,
  onUpdateQuestStatus,
  onHealAllNpcs,
  onBroadcastAnnouncement,
  onUpdateWorldMultiplier,
}) => {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'users' | 'quests' | 'npcs' | 'world_tuning' | 'audit'
  >('overview');
  const [data, setData] = useState<AdminDashboardOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [zombieDensity, setZombieDensity] = useState(1.25);
  const [lootRarity, setLootRarity] = useState(1.0);
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('Food');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const loadAdminOverview = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/admin/overview'));
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadAdminOverview();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleUserStatusChange = async (userId: string | number, status: string, role: string) => {
    try {
      const res = await fetch('/api/admin/player-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, status, role }),
      });
      if (res.ok) {
        setStatusFeedback(`Status akun #${String(userId).slice(0, 8)} diperbarui ke ${status.toUpperCase()}`);
        await loadAdminOverview();
      }
    } catch {
      // ignore
    }
  };

  const handleSaveWorldSettings = async () => {
    try {
      await fetch('/api/admin/world', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Wilayah Wanasurya (Kabupaten Banyuasin)',
          difficulty: 'Survival Nusantara',
          zombieDensity: `${zombieDensity}x`,
          lootAbundance: `${lootRarity}x`,
          weather: 'Cerah',
        }),
      });
      onUpdateWorldMultiplier(zombieDensity, lootRarity);
      setStatusFeedback('Konfigurasi parameter dunia & distrik berhasil disimpan ke Cloud SQL.');
      await loadAdminOverview();
    } catch {
      // ignore
    }
  };

  const handleAddItemCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    try {
      const code = newItemName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      await fetch('/api/admin/item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          name: newItemName.trim(),
          category: newItemCategory,
          description: 'Logistik khusus dari Pusat Komando BNPB Wanasurya.',
          weight: 0.5,
          rarity: 'Uncommon',
        }),
      });
      setNewItemName('');
      setStatusFeedback(`Item "${newItemName.trim()}" ditambahkan ke katalog database Cloud SQL.`);
      await loadAdminOverview();
    } catch {
      // ignore
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementText.trim()) return;
    try {
      await fetch('/api/admin/announcement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: announcementText.trim(), priority: 'URGENT' }),
      });
      onBroadcastAnnouncement(announcementText.trim());
      setAnnouncementText('');
      setStatusFeedback('Siaran darurat BNPB telah dikirim ke seluruh survivor.');
      await loadAdminOverview();
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Pusat Komando RBAC Admin"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090B0A]/85 p-4 font-sans text-[#E8E4D9]"
    >
      <div className="w-full max-w-6xl bg-[#111412] border border-[#2D352E] shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#161A17] border-b border-[#2D352E]">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-[#E5A93C]" />
            <div>
              <h2 className="text-base font-bold tracking-wider uppercase">
                Pusat Komando RBAC Admin & Pengendalian Server Wanasurya
              </h2>
              <p className="text-[11px] font-mono text-[#949E95]">
                ROLE-BASED ACCESS CONTROL (SUPER_ADMIN / ADMIN / MODERATOR) • QUEST, NPC, WORLD & CLOUD SQL
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAdminOverview}
              className="p-1.5 bg-[#1A201C] hover:bg-[#28312A] border border-[#2D352E] text-[#949E95] hover:text-white cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 bg-[#1A201C] hover:bg-[#28312A] border border-[#2D352E] text-[#949E95] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-[#2D352E] bg-[#0D100E] overflow-x-auto">
          {[
            { id: 'overview', label: 'Metrik & Siaran BNPB', icon: Megaphone },
            { id: 'users', label: 'Moderasi Akun & RBAC', icon: Users },
            { id: 'quests', label: `Manajemen Misi (${quests.length})`, icon: BookOpen },
            { id: 'npcs', label: `Manajemen NPC (${npcs.length})`, icon: UserCheck },
            { id: 'world_tuning', label: 'Distrik, Zombie & Item', icon: Sliders },
            { id: 'audit', label: 'Audit Logs Keamanan', icon: FileText },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === t.id
                    ? 'border-[#E5A93C] text-[#E8E4D9] bg-[#161A17] font-bold'
                    : 'border-transparent text-[#949E95] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 text-[#E5A93C]" /> {t.label}
              </button>
            );
          })}
        </div>

        {statusFeedback && (
          <div className="px-5 py-2 bg-[#16281A] border-b border-[#2D5936] text-xs font-mono text-[#68D37A] flex items-center justify-between">
            <span>{statusFeedback}</span>
            <button
              type="button"
              onClick={() => setStatusFeedback(null)}
              className="text-[10px] underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 p-5 overflow-y-auto">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="p-4 bg-[#151916] border border-[#262E28]">
                  <div className="text-[11px] font-mono text-[#949E95] uppercase">TOTAL AKUN TERDAFTAR</div>
                  <div className="text-2xl font-mono font-bold text-[#E8E4D9] mt-1">
                    {data?.metrics?.totalUsers ?? 0}
                  </div>
                </div>
                <div className="p-4 bg-[#151916] border border-[#262E28]">
                  <div className="text-[11px] font-mono text-[#949E95] uppercase">KARAKTER SURVIVOR</div>
                  <div className="text-2xl font-mono font-bold text-[#E5A93C] mt-1">
                    {data?.metrics?.totalCharacters ?? 0}
                  </div>
                </div>
                <div className="p-4 bg-[#151916] border border-[#262E28]">
                  <div className="text-[11px] font-mono text-[#949E95] uppercase">KONEKSI WEBSOCKET AKTIF</div>
                  <div className="text-2xl font-mono font-bold text-[#3B8246] mt-1">
                    {data?.activeWsClients ?? 0}
                  </div>
                </div>
                <div className="p-4 bg-[#151916] border border-[#262E28]">
                  <div className="text-[11px] font-mono text-[#949E95] uppercase">TOTAL ZOMBIE ELIMINATED</div>
                  <div className="text-2xl font-mono font-bold text-[#C82829] mt-1">
                    {data?.metrics?.totalZombiesKilled ?? 0}
                  </div>
                </div>
              </div>

              {/* Emergency Broadcast System */}
              <form onSubmit={handleSendBroadcast} className="p-4 bg-[#151916] border border-[#2D352E] space-y-3">
                <div className="text-xs font-mono font-bold uppercase text-[#D96B27]">
                  SIARAN DARURAT BNPB KE SELURUH LAYAR HUD SURVIVOR
                </div>
                <p className="text-xs text-[#949E95]">
                  Kirim peringatan gelombang horde, jadwal airdrop logistik, atau pemeliharaan server secara real-time melalui WebSocket.
                </p>
                <div className="flex gap-2.5">
                  <input
                    type="text"
                    value={announcementText}
                    onChange={(e) => setAnnouncementText(e.target.value)}
                    placeholder="Contoh: PERINGATAN BNPB: Gelombang Sprinter mendekati Pasar Tradisional Distrik Pusat Kota!"
                    className="flex-1 bg-[#0D100E] border border-[#2D352E] px-3 py-2 text-xs text-[#E8E4D9] focus:outline-none focus:border-[#D96B27]"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#D96B27] hover:bg-[#E87A35] text-[#0D0F0E] text-xs font-mono font-bold uppercase cursor-pointer"
                  >
                    SIARKAN SEKARANG
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#949E95] mb-2">
                Manajemen akun pengguna, hak akses RBAC, serta tindakan ban/suspend anti-cheat.
              </div>
              <div className="border border-[#2D352E] overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#161A17] border-b border-[#2D352E] font-mono text-[11px] text-[#949E95]">
                      <th className="p-3">SURVIVOR / EMAIL</th>
                      <th className="p-3">ROLE RBAC</th>
                      <th className="p-3">STATUS</th>
                      <th className="p-3 text-right">TINDAKAN MODERASI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#222823]">
                    {(data?.users || []).map((u) => (
                      <tr key={String(u.id)} className="bg-[#131714] hover:bg-[#171C19]">
                        <td className="p-3">
                          <div className="font-bold text-[#E8E4D9]">{u.displayName || u.username || 'Penyintas'}</div>
                          <div className="text-[11px] font-mono text-[#949E95]">{u.email}</div>
                        </td>
                        <td className="p-3 font-mono text-[#E5A93C] uppercase">{u.role}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono uppercase ${
                              u.status === 'active'
                                ? 'bg-[#132617] text-[#68D37A] border border-[#285231]'
                                : 'bg-[#2B1616] text-[#E06C6D] border border-[#592828]'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="p-3 text-right space-x-2">
                          {u.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => handleUserStatusChange(u.id, 'suspended', u.role)}
                              className="px-2.5 py-1 bg-[#2B1616] hover:bg-[#421F1F] border border-[#592828] text-[#E06C6D] font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Ban className="w-3 h-3" /> SUSPEND
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleUserStatusChange(u.id, 'active', u.role)}
                              className="px-2.5 py-1 bg-[#132617] hover:bg-[#1D3B23] border border-[#285231] text-[#68D37A] font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle className="w-3 h-3" /> PULIHKAN
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'quests' && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#949E95] mb-2">
                Manajemen Misi Cerita Utama &quot;HARI-HARI TERAKHIR&quot; (9 Chapter) dan Side Quests Wanasurya.
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {quests.map((q) => (
                  <div
                    key={q.id}
                    className="p-3.5 bg-[#151916] border border-[#262E28] rounded flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-[#E5A93C] uppercase">
                        {q.code} • {q.district}
                      </div>
                      <div className="text-sm font-bold text-[#E8E4D9] truncate">{q.title}</div>
                      <div className="text-[11px] font-mono text-[#949E95] mt-0.5">
                        Status: <span className="uppercase text-white">{q.status}</span> • Pemberi: {q.giverNpcId || 'BNPB Wanasurya'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateQuestStatus(q.id, 'active');
                          setStatusFeedback(`Misi ${q.code} diaktifkan.`);
                        }}
                        className="px-2.5 py-1 bg-[#1e293b] hover:bg-[#334155] text-[#93c5fd] text-[10px] font-mono uppercase rounded cursor-pointer"
                      >
                        Aktifkan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateQuestStatus(q.id, 'completed');
                          setStatusFeedback(`Misi ${q.code} ditandai selesai.`);
                        }}
                        className="px-2.5 py-1 bg-[#14532d] hover:bg-[#166534] text-[#86efac] text-[10px] font-mono uppercase rounded cursor-pointer"
                      >
                        Selesaikan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'npcs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#949E95]">
                  Daftar Penyintas NPC Aktif di Wilayah Wanasurya (AI State, Lokasi & Kesehatan)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onHealAllNpcs();
                    setStatusFeedback('Seluruh NPC penyintas telah dipulihkan kesehatannya (100% HP).');
                  }}
                  className="px-3 py-1.5 bg-[#166534] hover:bg-[#15803d] text-white text-xs font-mono uppercase rounded cursor-pointer"
                >
                  Pulihkan Semua NPC
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {npcs.map((npc) => (
                  <div
                    key={npc.id}
                    className="p-3.5 bg-[#151916] border border-[#262E28] rounded flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#E8E4D9]">{npc.name}</div>
                      <div className="text-[11px] font-mono text-[#E5A93C]">
                        {npc.role} • {npc.locationName}
                      </div>
                      <div className="text-[11px] font-mono text-[#949E95] mt-1">
                        POS ({Math.round(npc.x)}m, {Math.round(npc.z)}m) • AI State: {npc.state}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs text-[#86efac]">
                      HP {npc.health}/{npc.maxHealth}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'world_tuning' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-4 bg-[#151916] border border-[#262E28] space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#E8E4D9] font-bold">KEPADATAN POPULASI ZOMBIE (SPAWN MULTIPLIER)</span>
                    <span className="text-[#D96B27] font-bold">{zombieDensity.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3.0}
                    step={0.25}
                    value={zombieDensity}
                    onChange={(e) => setZombieDensity(Number(e.target.value))}
                    className="w-full mt-2 accent-[#D96B27]"
                  />
                </div>

                <div className="pt-3 border-t border-[#222823]">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#E8E4D9] font-bold">KELIMPAHAN LOGISTIK & LOOT KONTAINER</span>
                    <span className="text-[#3B8246] font-bold">{lootRarity.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.5}
                    step={0.25}
                    value={lootRarity}
                    onChange={(e) => setLootRarity(Number(e.target.value))}
                    className="w-full mt-2 accent-[#3B8246]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSaveWorldSettings}
                  className="px-5 py-2 bg-[#D96B27] hover:bg-[#E87A35] text-[#0D0F0E] text-xs font-mono font-bold uppercase cursor-pointer"
                >
                  TERAPKAN & SIMPAN KE CLOUD SQL
                </button>

                {/* Add Item to Catalog */}
                <form onSubmit={handleAddItemCatalog} className="pt-4 border-t border-[#222823] space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#E5A93C]">
                    <PackagePlus className="w-4 h-4" /> TAMBAH ITEM BARU KE KATALOG DATABASE
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      placeholder="Nama item (misal: Vaksin Wanasurya-9)"
                      className="flex-1 bg-[#0D100E] border border-[#2D352E] px-2.5 py-1.5 text-xs text-[#E8E4D9]"
                    />
                    <select
                      value={newItemCategory}
                      onChange={(e) => setNewItemCategory(e.target.value)}
                      className="bg-[#0D100E] border border-[#2D352E] px-2 py-1.5 text-xs text-[#E8E4D9]"
                    >
                      <option value="Food">Food</option>
                      <option value="Medical">Medical</option>
                      <option value="Weapon">Weapon</option>
                      <option value="Tool">Tool</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-[#166534] hover:bg-[#15803d] text-white text-xs font-mono uppercase cursor-pointer"
                    >
                      Tambah
                    </button>
                  </div>
                </form>
              </div>

              {/* 5 Wanasurya Districts Overview */}
              <div className="p-4 bg-[#151916] border border-[#262E28] space-y-2.5">
                <div className="text-xs font-mono font-bold uppercase text-[#E5A93C]">
                  STATUS 5 DISTRIK WILAYAH WANASURYA
                </div>
                {Object.values(DISTRICT_METADATA).map((d) => (
                  <div key={d.id} className="p-2.5 bg-[#111412] border border-[#262E28] rounded">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{d.name}</span>
                      <span className="text-[10px] font-mono text-[#ef4444]">
                        BAHAYA: {d.dangerLevel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#949E95] mt-0.5">{d.subtitle} • {d.lootProfile}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-2.5">
              <div className="text-xs font-mono text-[#949E95] mb-2">
                Catatan jejak audit (Audit Logs) atas seluruh perubahan administratif, transaksi inventori, dan moderasi server.
              </div>
              {(data?.auditLogs || []).map((log) => (
                <div
                  key={String(log.id)}
                  className="p-3 bg-[#151916] border border-[#262E28] flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-[#E5A93C]">[{log.action}]</span>{' '}
                    <span className="text-[#E8E4D9]">Target: {log.targetType}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#949E95]">
                    {new Date(log.createdAt).toLocaleString('id-ID')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
