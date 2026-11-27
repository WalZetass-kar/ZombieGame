import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { Map as MapIcon, Compass, Radio } from 'lucide-react';
import { INDONESIAN_ZONES, IndonesianLandmarkInfo } from '../game/worldGen';
import {
  WORLD_BRIDGES,
  WORLD_FARMLAND_FIELDS,
  WORLD_FISHING_PIERS,
  WORLD_HILLS,
  WORLD_LAKES,
  WORLD_LOCATIONS,
  getEastRiverCenterX,
  getRiverCenterX,
} from '../game/worldEnvironment';
import {
  DeathDropMarker,
  DynamicWorldEvent,
  NPCInstance,
  VehicleInstance,
  WorldBuilding,
} from '../game/types';
import { GameButton, GameModal, GameTabs } from './ui/GameUI';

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
  worldSeed?: number;
  loadedChunksCount?: number;
  bookmarks: WorldBookmark[];
  buildings: WorldBuilding[];
  vehicles: VehicleInstance[];
  deathDropMarkers?: DeathDropMarker[];
  dynamicEvents?: DynamicWorldEvent[];
  npcs?: NPCInstance[];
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
            <div className="text-xs font-bold uppercase mb-1">{site.name}</div>
            <div className="text-[11px] font-mono text-neutral-700 mb-2">
              {site.zone} · {site.dangerLevel}
            </div>
            <button
              type="button"
              onClick={() => onDeployWaypoint(site.x, site.z, site.name)}
              className="w-full py-1.5 bg-[#D96B27] hover:bg-[#E87A35] text-white text-xs font-mono font-bold uppercase cursor-pointer"
            >
              Travel ({site.x}, {site.z})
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
  worldSeed,
  loadedChunksCount,
  bookmarks,
  buildings,
  vehicles,
  deathDropMarkers = [],
  dynamicEvents = [],
  npcs = [],
  onFastTravelWaypoint,
  onAddBookmark,
}) => {
  const [activeTab, setActiveTab] = useState<'tactical_canvas' | 'google_maps_recon'>(
    'tactical_canvas'
  );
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
    const scale = 1.16;

    ctx.fillStyle = '#0D100E';
    ctx.fillRect(0, 0, w, h);

    // 7 Distinct Open-World Biome Location Regions (including Riverside & Farmland)
    WORLD_LOCATIONS.forEach((loc) => {
      const rx = cx + loc.minX * scale;
      const ry = cy + loc.minZ * scale;
      const rw = (loc.maxX - loc.minX) * scale;
      const rh = (loc.maxZ - loc.minZ) * scale;
      ctx.fillStyle = `${loc.groundTint}aa`;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = `${loc.accentColor}55`;
      ctx.lineWidth = 1;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.fillStyle = loc.accentColor;
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(loc.name.toUpperCase(), Math.max(4, rx + 4), Math.max(11, ry + 11));
    });

    // Irrigated Farmland Paddy Patches
    WORLD_FARMLAND_FIELDS.forEach((f) => {
      ctx.fillStyle = 'rgba(101, 163, 13, 0.45)';
      ctx.fillRect(
        cx + f.minX * scale,
        cy + f.minZ * scale,
        (f.maxX - f.minX) * scale,
        (f.maxZ - f.minZ) * scale
      );
    });

    // Subtle Hills
    WORLD_HILLS.forEach((hill) => {
      ctx.fillStyle = 'rgba(74, 110, 52, 0.35)';
      ctx.beginPath();
      ctx.ellipse(cx + hill.x * scale, cy + hill.z * scale, hill.rx * scale, hill.rz * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Western Forest River & Eastern Riverside Farmland River
    ctx.strokeStyle = '#0e7490';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let z = -148; z <= 148; z += 4) {
      const rx = cx + getRiverCenterX(z) * scale;
      const ry = cy + z * scale;
      if (z === -148) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    ctx.beginPath();
    for (let z = -26; z <= 148; z += 4) {
      const rx = cx + getEastRiverCenterX(z) * scale;
      const ry = cy + z * scale;
      if (z === -26) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Natural Lakes
    WORLD_LAKES.forEach((lake) => {
      ctx.fillStyle = '#0e7490';
      ctx.beginPath();
      ctx.ellipse(cx + lake.x * scale, cy + lake.z * scale, lake.rx * scale, lake.rz * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Fishing Piers (Cyan diamond markers)
    WORLD_FISHING_PIERS.forEach((pier) => {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx + pier.x * scale - 2.5, cy + pier.z * scale - 2.5, 5, 5);
    });

    // Main Crossroads
    ctx.fillStyle = '#2A2E2B';
    ctx.fillRect(0, cy - 7, w, 14);
    ctx.fillRect(cx - 7, 0, 14, h);

    // Bridges across river
    WORLD_BRIDGES.forEach((br) => {
      ctx.fillStyle = '#9a6b43';
      ctx.fillRect(
        cx + (br.x - br.width / 2) * scale,
        cy + (br.z - br.depth / 2) * scale,
        br.width * scale,
        br.depth * scale
      );
    });

    ctx.textAlign = 'center';
    buildings.forEach((b) => {
      const lx = cx + b.x * scale;
      const ly = cy + b.z * scale;
      const bw = b.width * scale;
      const bd = b.depth * scale;
      ctx.fillStyle = b.isMainBase ? '#15803d' : b.roofColor;
      ctx.fillRect(lx - bw / 2, ly - bd / 2, bw, bd);
      ctx.strokeStyle = b.isMainBase ? '#86efac' : '#949e95';
      ctx.strokeRect(lx - bw / 2, ly - bd / 2, bw, bd);
    });

    // Vehicles (Cyan dots)
    vehicles.forEach((v) => {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx + v.x * scale - 3, cy + v.z * scale - 3, 6, 6);
    });

    // Stranded NPCs (Orange triangles/squares)
    npcs
      .filter((n) => n.status === 'stranded')
      .forEach((n) => {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(cx + n.x * scale, cy + n.z * scale, 4, 0, Math.PI * 2);
        ctx.fill();
      });

    // Active Random World Events (Yellow/Red ring)
    dynamicEvents
      .filter((e) => e.active && !e.resolved && !e.failed)
      .forEach((ev) => {
        const ex = cx + ev.x * scale;
        const ey = cy + ev.z * scale;
        ctx.strokeStyle = ev.isHarmful ? '#ef4444' : '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, ey, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('!', ex, ey + 3);
      });

    // Death Drop Bags (Red X marker)
    deathDropMarkers.forEach((bag) => {
      const bx = cx + bag.x * scale;
      const by = cy + bag.z * scale;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bx - 5, by - 5, 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('X', bx, by + 3);
    });

    // Player Marker
    const px = cx + playerPos.x * scale;
    const py = cy + playerPos.z * scale;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [isOpen, activeTab, playerPos, discoveredChunks, buildings, vehicles, deathDropMarkers, dynamicEvents, npcs]);

  if (!isOpen) return null;

  const googleMapsApiKey = (import.meta as unknown as { env: Record<string, string> }).env
    ?.VITE_GOOGLE_MAPS_API_KEY;
  const hasGoogleKey = Boolean(googleMapsApiKey && googleMapsApiKey !== 'YOUR_GOOGLE_MAPS_API_KEY');

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="World Map"
      icon={<MapIcon className="w-5 h-5" />}
      testId="world-map-modal"
      headerRight={
        <span data-testid="world-map-seed-info" className="text-xs font-mono text-[#a8a29e]">
          ({Math.round(playerPos.x)}, {Math.round(playerPos.z)}) · {discoveredChunks.length} Sectors
          {typeof loadedChunksCount === 'number' ? ` · ${loadedChunksCount} Chunks` : ''}
          {typeof worldSeed === 'number' ? ` · Seed #${worldSeed}` : ''}
        </span>
      }
    >
      <GameTabs
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'tactical_canvas', label: 'Tactical', icon: <Compass className="w-3.5 h-3.5" /> },
          { id: 'google_maps_recon', label: 'Satellite', icon: <Radio className="w-3.5 h-3.5" /> },
        ]}
      />

      <div className="flex-1 flex flex-col sm:grid sm:grid-cols-12 overflow-y-auto sm:overflow-hidden min-h-0">
        <div className="sm:col-span-7 lg:col-span-8 bg-[#0b0e0c] flex flex-col items-center justify-center p-2.5 sm:p-3 sm:overflow-auto shrink-0 sm:shrink sm:min-h-0">
          {activeTab === 'tactical_canvas' ? (
            <>
              <canvas
                ref={canvasRef}
                width={520}
                height={380}
                className="w-full max-w-[520px] max-h-[220px] sm:max-h-[260px] lg:max-h-[380px] object-contain border border-[#28322a] rounded bg-[#0D100E]"
              />
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 mt-1.5 text-[10px] font-mono text-[#a8a29e]">
                <span>● Green: You</span>
                <span>■ Cyan: Vehicle</span>
                <span>● Orange: Survivor</span>
                <span>○ Ring: Event</span>
                <span>■ Red X: Death Bag</span>
              </div>
            </>
          ) : hasGoogleKey ? (
            <div className="w-full h-[240px] sm:h-[300px] lg:h-[380px] border border-[#28322a] rounded overflow-hidden">
              <APIProvider apiKey={googleMapsApiKey}>
                <GoogleMap
                  defaultCenter={{ lat: -6.5971, lng: 106.806 }}
                  defaultZoom={15}
                  mapId="wanasurya_recon"
                  gestureHandling="greedy"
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
          ) : (
            <div className="p-8 text-center text-xs font-mono text-[#949e95]">
              Satellite Recon requires Google Maps API key. Use Tactical Map.
            </div>
          )}
        </div>

        {/* Right: 7 Biome Regions Travel + Waypoints */}
        <div className="sm:col-span-5 lg:col-span-4 p-3 sm:p-4 bg-[#101411] border-t sm:border-t-0 sm:border-l border-[#263028] sm:overflow-y-auto space-y-3 font-mono text-xs shrink-0 sm:shrink sm:min-h-0">
          <div className="font-bold text-[#4ade80] uppercase">{WORLD_LOCATIONS.length} World Locations</div>
          <div className="space-y-1.5">
            {WORLD_LOCATIONS.map((loc) => (
              <div
                key={loc.id}
                data-testid={`map-location-${loc.id}`}
                className="p-2 bg-[#141916] border border-[#263028] rounded space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: loc.accentColor }}
                    />
                    <span className="font-bold text-white truncate">{loc.name}</span>
                    <span
                      data-testid={`map-sector-level-${loc.id}`}
                      className="px-1 py-0.5 rounded bg-[#1d2720] border border-[#3a4d3f] text-[9px] font-bold text-[#fde047] shrink-0"
                    >
                      Lv.{loc.recommendedLevel || 1}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-bold ${
                        loc.dangerLevel === 'Extreme'
                          ? 'bg-[#7f1d1d] text-[#fecaca]'
                          : loc.dangerLevel === 'High'
                          ? 'bg-[#7c2d12] text-[#fed7aa]'
                          : loc.dangerLevel === 'Medium'
                          ? 'bg-[#713f12] text-[#fef08a]'
                          : 'bg-[#14532d] text-[#bbf7d0]'
                      }`}
                    >
                      {loc.dangerLevel}
                    </span>
                    <GameButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        onFastTravelWaypoint(loc.centerX, loc.centerZ, loc.name);
                        onClose();
                      }}
                    >
                      Travel
                    </GameButton>
                  </div>
                </div>
                <div className="text-[10px] text-[#949e95] leading-snug">{loc.resourcesLabel}</div>
              </div>
            ))}
          </div>

          <div className="font-bold text-[#fde047] uppercase pt-2 border-t border-[#242d26]">Waypoints</div>
          <div className="space-y-1.5">
            {bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="px-2.5 py-1.5 bg-[#151a17] border border-[#263028] rounded flex items-center justify-between gap-2"
              >
                <span className="truncate">{bm.label}</span>
                <GameButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onFastTravelWaypoint(bm.x, bm.z, bm.label);
                    onClose();
                  }}
                >
                  Go
                </GameButton>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBookmarkName.trim()) return;
              onAddBookmark(newBookmarkName.trim(), Math.round(playerPos.x), Math.round(playerPos.z));
              setNewBookmarkName('');
            }}
            className="flex gap-1.5 pt-2 border-t border-[#242d26]"
          >
            <input
              type="text"
              value={newBookmarkName}
              onChange={(e) => setNewBookmarkName(e.target.value)}
              placeholder="Pin current spot..."
              className="flex-1 h-8 px-2 bg-[#0d100e] border border-[#2c362e] rounded text-white text-xs"
            />
            <GameButton type="submit" size="sm" variant="amber">
              Pin
            </GameButton>
          </form>

          <div className="pt-2 border-t border-[#242d26] space-y-1.5">
            <div className="font-bold text-[#a8a29e] uppercase">Key Zones</div>
            {INDONESIAN_ZONES.slice(0, 8).map((z) => (
              <div
                key={z.id}
                className="px-2.5 py-1.5 bg-[#141815] border border-[#232c25] rounded flex items-center justify-between gap-2"
              >
                <span className="truncate text-[#d6d3cd]">{z.name}</span>
                <GameButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onFastTravelWaypoint(z.x, z.z, z.name);
                    onClose();
                  }}
                >
                  Go
                </GameButton>
              </div>
            ))}
          </div>
        </div>
      </div>
    </GameModal>
  );
};
