import React, { useState, useEffect, useRef } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { X, Map as MapIcon, Compass, Radio, ShieldAlert, LocateFixed } from 'lucide-react';
import { INDONESIAN_ZONES, IndonesianLandmarkInfo } from '../game/worldGen';
import { VehicleInstance, WorldBuilding } from '../game/types';

export interface WorldBookmark {
  id: string;
  label: string;
  x: number;
  z: number;
}

interface WorldMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerPos: { x: number; z: number };
  discoveredChunks: string[];
  bookmarks: WorldBookmark[];
  buildings: WorldBuilding[];
  vehicles: VehicleInstance[];
  onFastTravelWaypoint: (x: number, z: number, label: string) => void;
  onAddBookmark: (label: string, x: number, z: number) => void;
}

const OutbreakMarkerItem: React.FC<{
  site: IndonesianLandmarkInfo;
  isSelected: boolean;
  onSelect: (site: IndonesianLandmarkInfo) => void;
  onClose: () => void;
  onDeployWaypoint: (x: number, z: number, label: string) => void;
}> = ({ site, isSelected, onSelect, onClose, onDeployWaypoint }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const pinBg =
    site.dangerLevel === 'Ekstrem'
      ? '#C82829'
      : site.dangerLevel === 'Tinggi'
      ? '#D96B27'
      : site.dangerLevel === 'Rendah'
      ? '#3B8246'
      : '#E5A93C';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: site.lat, lng: site.lng }}
        onClick={() => onSelect(site)}
        title={site.name}
      >
        <Pin background={pinBg} borderColor="#0D0F0E" glyphColor="#FFFFFF" />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onClose}>
          <div className="p-2 max-w-xs text-[#111412] font-sans">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-bold uppercase">{site.name}</span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-neutral-900 text-amber-400">
                {site.dangerLevel.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-neutral-700 mb-2">{site.description}</p>
            <div className="text-[11px] font-mono text-neutral-800 mb-2">
              <strong>Zona:</strong> {site.zone}
            </div>
            <button
              type="button"
              onClick={() => onDeployWaypoint(site.x, site.z, site.name)}
              className="w-full py-1.5 bg-[#D96B27] hover:bg-[#E87A35] text-white text-xs font-mono font-bold uppercase cursor-pointer"
            >
              NAVIGASI KE SEKTOR ({site.x}, {site.z})
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  isOpen,
  onClose,
  playerPos,
  discoveredChunks,
  bookmarks,
  buildings,
  vehicles,
  onFastTravelWaypoint,
  onAddBookmark,
}) => {
  const [activeTab, setActiveTab] = useState<'tactical_canvas' | 'google_maps_recon'>('tactical_canvas');
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>('zone_01');
  const [newBookmarkName, setNewBookmarkName] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen || activeTab !== 'tactical_canvas') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 3.2;

    ctx.fillStyle = '#0D100E';
    ctx.fillRect(0, 0, w, h);

    // Draw Chunk Grid & Fog of War
    const chunkSet = new Set(discoveredChunks);
    for (let gx = -5; gx <= 5; gx++) {
      for (let gz = -5; gz <= 5; gz++) {
        const key = `${gx},${gz}`;
        const screenX = cx + gx * 32 * scale - 16 * scale;
        const screenY = cy + gz * 32 * scale - 16 * scale;
        const size = 32 * scale;

        const isDiscovered = chunkSet.has(key) || (Math.abs(gx) <= 1 && Math.abs(gz) <= 1);
        ctx.fillStyle = isDiscovered ? '#172019' : '#0A0C0B';
        ctx.fillRect(screenX, screenY, size, size);
        ctx.strokeStyle = isDiscovered ? '#263329' : '#141815';
        ctx.strokeRect(screenX, screenY, size, size);
      }
    }

    // Draw Roads
    ctx.fillStyle = '#2A2E2B';
    ctx.fillRect(0, cy - 14, w, 28);
    ctx.fillRect(cx - 14, 0, 28, h);

    // Draw World Buildings
    ctx.textAlign = 'center';
    buildings.forEach((b, idx) => {
      const lx = cx + b.x * scale;
      const ly = cy + b.z * scale;
      const bw = b.width * scale;
      const bd = b.depth * scale;

      ctx.fillStyle = b.roofColor;
      ctx.fillRect(lx - bw / 2, ly - bd / 2, bw, bd);
      ctx.strokeStyle = '#E8E4D9';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx - bw / 2, ly - bd / 2, bw, bd);

      ctx.fillStyle = '#E8E4D9';
      ctx.font = '9px monospace';
      const labelY = idx % 2 === 0 ? ly - bd / 2 - 4 : ly + bd / 2 + 10;
      ctx.fillText(b.name.slice(0, 16), lx, labelY);
    });
    ctx.textAlign = 'start';

    // Draw Vehicles
    vehicles.forEach((v) => {
      const vx = cx + v.x * scale;
      const vz = cy + v.z * scale;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(vx, vz, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw Player Marker
    const px = cx + playerPos.x * scale;
    const pz = cy + playerPos.z * scale;
    ctx.fillStyle = '#D96B27';
    ctx.beginPath();
    ctx.arc(px, pz, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [isOpen, activeTab, playerPos, discoveredChunks, buildings, vehicles]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090B0A]/85 p-4 font-sans text-[#E8E4D9]">
      <div className="w-full max-w-6xl bg-[#111412] border border-[#2D352E] shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#161A17] border-b border-[#2D352E]">
          <div className="flex items-center gap-3">
            <MapIcon className="w-5 h-5 text-[#D96B27]" />
            <div>
              <h2 className="text-base font-bold tracking-wider uppercase">
                Peta Taktis Wilayah & Intelijen Wabah Nusantara
              </h2>
              <p className="text-[11px] font-mono text-[#949E95]">
                POSISI SURVIVOR ({Math.round(playerPos.x)}, {Math.round(playerPos.z)}) • CHUNK TERBUKA: {discoveredChunks.length}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('tactical_canvas')}
              className={`px-3.5 py-1.5 text-xs font-mono uppercase border transition-colors cursor-pointer ${
                activeTab === 'tactical_canvas'
                  ? 'bg-[#D96B27] text-[#0D0F0E] border-[#E87A35] font-bold'
                  : 'bg-[#151916] text-[#949E95] border-[#2D352E] hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5 inline mr-1.5" />
              Peta Fog-of-War Chunk (20 Zona)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('google_maps_recon')}
              className={`px-3.5 py-1.5 text-xs font-mono uppercase border transition-colors cursor-pointer ${
                activeTab === 'google_maps_recon'
                  ? 'bg-[#D96B27] text-[#0D0F0E] border-[#E87A35] font-bold'
                  : 'bg-[#151916] text-[#949E95] border-[#2D352E] hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5 inline mr-1.5" />
              Satelit BNPB (Google Maps Recon)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 bg-[#1A201C] hover:bg-[#28312A] border border-[#2D352E] text-[#949E95] hover:text-white ml-2 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Map Viewport (8 cols) */}
          <div className="lg:col-span-8 bg-[#0B0E0C] flex flex-col items-center justify-center p-4 border-b lg:border-b-0 lg:border-r border-[#2D352E]">
            {activeTab === 'tactical_canvas' ? (
              <div className="w-full flex flex-col items-center">
                <canvas
                  ref={canvasRef}
                  width={680}
                  height={500}
                  className="w-full max-w-[680px] h-[500px] border border-[#2D352E] bg-[#0D100E]"
                />
                <div className="mt-2.5 flex flex-wrap items-center justify-between w-full max-w-[680px] text-[11px] font-mono text-[#949E95]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D96B27] inline-block" /> Posisi Anda
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] inline-block" /> Kendaraan Evakuasi
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#172019] border border-[#263329] inline-block" /> Chunk Terjelajah
                  </span>
                </div>
              </div>
            ) : (
              <div className="w-full" style={{ width: '100%', height: '520px' }}>
                <APIProvider apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? ''}>
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={{ lat: -6.5971, lng: 106.806 }}
                    defaultZoom={15}
                    gestureHandling="greedy"
                    disableDefaultUI={false}
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    style={{ width: '100%', height: '100%' }}
                  >
                    {INDONESIAN_ZONES.map((site) => (
                      <OutbreakMarkerItem
                        key={site.id}
                        site={site}
                        isSelected={selectedSiteId === site.id}
                        onSelect={(s) => setSelectedSiteId(s.id)}
                        onClose={() => setSelectedSiteId(null)}
                        onDeployWaypoint={(x, z, label) => {
                          onFastTravelWaypoint(x, z, label);
                          onClose();
                        }}
                      />
                    ))}
                  </GoogleMap>
                </APIProvider>
              </div>
            )}
          </div>

          {/* Right Sidebar: 20 Indonesian Zones & Waypoints (4 cols) */}
          <div className="lg:col-span-4 p-4 bg-[#111412] flex flex-col overflow-y-auto space-y-4">
            {/* Save Current Location Bookmark */}
            <div className="p-3 bg-[#161B18] border border-[#2D352E]">
              <div className="text-xs font-mono font-bold uppercase text-[#E5A93C] mb-2">
                TANDAI TITIK KOORDINAT SAAT INI
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBookmarkName}
                  onChange={(e) => setNewBookmarkName(e.target.value)}
                  placeholder="Nama Safehouse / Loot..."
                  className="flex-1 bg-[#0D100E] border border-[#2D352E] px-2.5 py-1.5 text-xs text-[#E8E4D9] focus:outline-none focus:border-[#D96B27]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newBookmarkName.trim()) return;
                    onAddBookmark(newBookmarkName.trim(), Math.round(playerPos.x), Math.round(playerPos.z));
                    setNewBookmarkName('');
                  }}
                  className="px-3 py-1.5 bg-[#D96B27] hover:bg-[#E87A35] text-[#0D0F0E] text-xs font-mono font-bold cursor-pointer"
                >
                  SIMPAN
                </button>
              </div>
            </div>

            {/* Bookmarks List */}
            {bookmarks.length > 0 && (
              <div>
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#949E95] mb-2">
                  PENANDA SAFEHOUSE ({bookmarks.length})
                </h3>
                <div className="space-y-1.5">
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="p-2.5 bg-[#151916] border border-[#262E28] flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#E8E4D9]">{bm.label}</div>
                        <div className="text-[10px] font-mono text-[#949E95]">
                          Koordinat ({bm.x}, {bm.z})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onFastTravelWaypoint(bm.x, bm.z, bm.label);
                          onClose();
                        }}
                        className="px-2.5 py-1 bg-[#212823] hover:bg-[#D96B27] text-xs font-mono text-[#E8E4D9] hover:text-[#0D0F0E] font-bold cursor-pointer"
                      >
                        MENUJU
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 20 Indonesian Zone Landmarks */}
            <div className="flex-1">
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#D96B27] mb-2 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> 20 SEKTOR LOKASI NUSANTARA
              </h3>
              <div className="space-y-2 max-h-[330px] overflow-y-auto pr-1">
                {INDONESIAN_ZONES.map((lm) => {
                  const dist = Math.round(Math.hypot(lm.x - playerPos.x, lm.z - playerPos.z));
                  return (
                    <div
                      key={lm.id}
                      className="p-2.5 bg-[#151916] border border-[#262E28] hover:border-[#3D4A40] flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#E8E4D9]">{lm.name}</div>
                        <div className="text-[10px] font-mono text-[#949E95]">
                          {lm.zone} • Jarak: {dist}m • ({lm.x}, {lm.z})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onFastTravelWaypoint(lm.x, lm.z + 5, lm.name);
                          onClose();
                        }}
                        title="Gerak Cepat ke Sektor"
                        className="px-2.5 py-1 bg-[#1E2520] hover:bg-[#D96B27] text-[#E8E4D9] hover:text-[#0D0F0E] border border-[#323D35] text-[10px] font-mono font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <LocateFixed className="w-3 h-3" /> PATROLI
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
