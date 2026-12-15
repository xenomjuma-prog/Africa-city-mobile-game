import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ChevronDown, ChevronUp, Columns2, Pause, Play, X } from 'lucide-react';
import { OUTFIT_CATALOG } from '../../game/economy/EconomyCatalog';
import { createEquatorialEnvironmentTexture } from '../../game/environment/DayNightSystem';
import { NPC_CATALOG } from '../../game/npc/NpcCatalog';
import {
  CharacterRig,
  type CharacterAnimState,
  type CharacterAppearance,
  type FootwearMode,
} from '../../game/player/CharacterRig';
import { LegacyCharacterRig } from '../../game/player/LegacyCharacterRig';

interface CharacterShowcaseModalProps {
  onClose: () => void;
}

type CameraPreset = 'front' | 'three_quarter' | 'side' | 'rear' | 'face' | 'hands' | 'feet';

interface RosterEntry {
  id: string;
  label: string;
  role: string;
  appearance: CharacterAppearance;
}

const DEFAULT_OUTFIT = OUTFIT_CATALOG[0];

const ROSTER: RosterEntry[] = [
  {
    id: 'juma',
    label: 'Juma (Player)',
    role: 'Protagonist · Active Gameplay Rig',
    appearance: {
      gender: 'male',
      skinColor: '#7a4c30',
      hairStyle: 'fade',
      hairColor: '#14110f',
      topColor: DEFAULT_OUTFIT.topColor,
      topPattern: DEFAULT_OUTFIT.topPattern,
      accentColor: DEFAULT_OUTFIT.accentColor,
      pantsColor: DEFAULT_OUTFIT.pantsColor,
      shoeColor: DEFAULT_OUTFIT.shoeColor,
      shoeStyle: DEFAULT_OUTFIT.shoeStyle,
      heightScale: 1.0,
      hasWatch: true,
    },
  },
  ...NPC_CATALOG.map((npc) => ({
    id: npc.id,
    label: npc.name,
    role: npc.occupation,
    appearance: npc.appearance,
  })),
];

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'three_quarter', label: '3/4' },
  { id: 'side', label: 'Side' },
  { id: 'rear', label: 'Rear' },
  { id: 'face', label: 'Face' },
  { id: 'hands', label: 'Hands' },
  { id: 'feet', label: 'Feet' },
];

const ANIM_MODES: Array<{ id: CharacterAnimState; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'run', label: 'Run' },
  { id: 'jump', label: 'Jump' },
  { id: 'talk', label: 'Talk' },
  { id: 'wave', label: 'Wave' },
  { id: 'sit', label: 'Sit' },
];

function createRadialContactTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0,0,0,0.65)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function getPresetSpherical(preset: CameraPreset, compareMode: boolean): { yaw: number; pitch: number; dist: number; lookY: number; lookX: number; lookZ: number } {
  const widen = compareMode ? 1.38 : 1.0;
  switch (preset) {
    case 'front':
      return { yaw: 0, pitch: 0.05, dist: 3.75 * widen, lookY: 0.78, lookX: 0, lookZ: 0 };
    case 'three_quarter':
      return { yaw: 0.62, pitch: 0.08, dist: 3.68 * widen, lookY: 0.78, lookX: 0, lookZ: 0 };
    case 'side':
      return { yaw: Math.PI / 2, pitch: 0.05, dist: 3.68 * widen, lookY: 0.78, lookX: 0, lookZ: 0 };
    case 'rear':
      return { yaw: Math.PI, pitch: 0.05, dist: 3.75 * widen, lookY: 0.78, lookX: 0, lookZ: 0 };
    case 'face':
      return { yaw: 0.22, pitch: 0.03, dist: compareMode ? 1.28 : 0.68, lookY: 1.61, lookX: 0, lookZ: 0.03 };
    case 'hands':
      return {
        yaw: 0.42,
        pitch: 0.08,
        dist: compareMode ? 1.15 : 0.48,
        lookY: compareMode ? 0.90 : 1.15,
        lookX: compareMode ? 0.2 : 0.24,
        lookZ: compareMode ? 0.08 : 0.32,
      };
    case 'feet':
      return { yaw: 0.48, pitch: 0.24, dist: compareMode ? 1.28 : 0.72, lookY: 0.02, lookX: 0, lookZ: 0.07 };
  }
}

export const CharacterShowcaseModal: React.FC<CharacterShowcaseModalProps> = ({ onClose }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string>('juma');
  const [outfitIdx, setOutfitIdx] = useState<number>(0);
  const [preset, setPreset] = useState<CameraPreset>('three_quarter');
  const [anim, setAnim] = useState<CharacterAnimState>('idle');
  const [footwear, setFootwear] = useState<FootwearMode>('shoes');
  const [compareBeforeAfter, setCompareBeforeAfter] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [dockOpen, setDockOpen] = useState<boolean>(true);

  const stateRef = useRef({
    selectedId,
    outfitIdx,
    preset,
    anim,
    footwear,
    compareBeforeAfter,
    paused,
  });
  stateRef.current = { selectedId, outfitIdx, preset, anim, footwear, compareBeforeAfter, paused };

  const targetOrbitRef = useRef(getPresetSpherical('three_quarter', false));
  const curOrbitRef = useRef({ ...targetOrbitRef.current });
  const manualOrbitRef = useRef(false);
  const rebuildRigRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    manualOrbitRef.current = false;
    targetOrbitRef.current = getPresetSpherical(preset, compareBeforeAfter);
  }, [preset, compareBeforeAfter]);

  useEffect(() => {
    rebuildRigRef.current?.();
  }, [selectedId, outfitIdx, footwear, compareBeforeAfter]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const isSoft = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({ antialias: !isSoft, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth || 800, el.clientHeight || 600);
    renderer.shadowMap.enabled = !isSoft;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x161d28);
    scene.fog = new THREE.Fog(0x161d28, 7, 18);

    const envRT = createEquatorialEnvironmentTexture(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.78;

    const hemi = new THREE.HemisphereLight(0xdcebff, 0x4b3f35, 0.95);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1da, 2.3);
    key.position.set(2.4, 3.8, 3.2);
    key.castShadow = !isSoft;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.015;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9ac4ff, 1.1);
    rim.position.set(-2.6, 2.8, -2.6);
    scene.add(rim);

    const floorGeo = new THREE.CircleGeometry(6.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x202936, roughness: 0.85, metalness: 0.04 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = !isSoft;
    scene.add(floor);
    const grid = new THREE.GridHelper(6, 12, 0x3b495e, 0x2a3444);
    grid.position.y = 0.002;
    scene.add(grid);

    const contactTex = createRadialContactTex();
    const camera = new THREE.PerspectiveCamera(34, (el.clientWidth || 800) / Math.max(1, el.clientHeight || 600), 0.05, 40);

    let upgradedRig: CharacterRig | null = null;
    let legacyRig: LegacyCharacterRig | null = null;

    const rebuild = () => {
      if (upgradedRig) {
        scene.remove(upgradedRig.root);
        upgradedRig.dispose();
        upgradedRig = null;
      }
      if (legacyRig) {
        scene.remove(legacyRig.root);
        legacyRig.dispose();
        legacyRig = null;
      }
      const st = stateRef.current;
      const entry = ROSTER.find((r) => r.id === st.selectedId) || ROSTER[0];
      const app: CharacterAppearance = { ...entry.appearance, footwearMode: st.footwear };
      if (entry.id === 'juma') {
        const o = OUTFIT_CATALOG[st.outfitIdx] || OUTFIT_CATALOG[0];
        app.topColor = o.topColor;
        app.topPattern = o.topPattern;
        app.accentColor = o.accentColor;
        app.pantsColor = o.pantsColor;
        app.shoeColor = o.shoeColor;
        app.hatColor = o.hatColor;
      }
      upgradedRig = new CharacterRig(app, contactTex, !isSoft);
      upgradedRig.root.position.x = st.compareBeforeAfter ? 0.52 : 0;
      scene.add(upgradedRig.root);

      if (st.compareBeforeAfter) {
        legacyRig = new LegacyCharacterRig(app, contactTex, !isSoft);
        legacyRig.root.position.x = -0.52;
        scene.add(legacyRig.root);
      }
    };
    rebuildRigRef.current = rebuild;
    rebuild();

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      manualOrbitRef.current = true;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetOrbitRef.current.yaw -= dx * 0.009;
      targetOrbitRef.current.pitch = THREE.MathUtils.clamp(targetOrbitRef.current.pitch + dy * 0.006, -0.35, 1.15);
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      manualOrbitRef.current = true;
      targetOrbitRef.current.dist = THREE.MathUtils.clamp(targetOrbitRef.current.dist + e.deltaY * 0.0022, 0.35, 5.2);
    };
    const onResize = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let lastMs = performance.now();
    let talkClock = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const s = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (s === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
      lastMs = now;

      const st = stateRef.current;
      const simDt = st.paused ? 0.0001 : dt;
      if (st.anim === 'talk' && !st.paused) talkClock += dt;
      const amp = st.anim === 'talk' ? Math.max(0, Math.sin(talkClock * 11) * 0.45 + 0.45) : 0;
      const spd = st.anim === 'run' ? 1.0 : st.anim === 'walk' ? 0.78 : 0;

      if (upgradedRig) {
        upgradedRig.setInspectHandMode(st.preset === 'hands' && st.anim === 'idle' && !st.compareBeforeAfter);
        upgradedRig.update(simDt, st.anim, spd, amp);
      }
      if (legacyRig) {
        legacyRig.update(simDt, st.anim === 'seated_talk' ? 'sit' : st.anim, spd, amp);
      }

      const cur = curOrbitRef.current;
      const tgt = targetOrbitRef.current;
      const k = isSoft ? 1 : 1 - Math.exp(-8 * dt);
      cur.yaw += (tgt.yaw - cur.yaw) * k;
      cur.pitch += (tgt.pitch - cur.pitch) * k;
      cur.dist += (tgt.dist - cur.dist) * k;
      cur.lookX += (tgt.lookX - cur.lookX) * k;
      cur.lookY += (tgt.lookY - cur.lookY) * k;
      cur.lookZ += (tgt.lookZ - cur.lookZ) * k;

      const hd = Math.cos(cur.pitch) * cur.dist;
      const vd = Math.sin(cur.pitch) * cur.dist;
      camera.position.set(
        cur.lookX + Math.sin(cur.yaw) * hd,
        Math.max(0.06, cur.lookY + vd),
        cur.lookZ + Math.cos(cur.yaw) * hd
      );
      camera.lookAt(cur.lookX, cur.lookY, cur.lookZ);
      renderer.render(scene, camera);

      if (isSoft) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      upgradedRig?.dispose();
      legacyRig?.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      contactTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (dom.parentNode === el) el.removeChild(dom);
    };
  }, []);

  const currentEntry = ROSTER.find((r) => r.id === selectedId) || ROSTER[0];

  return (
    <div className="fixed inset-0 z-50 bg-[#161d28] text-[#f9f6ef]">
      <div ref={mountRef} className="absolute inset-0" />

      {/* Top minimal title bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4 sm:p-5">
        <div className="pointer-events-auto rounded-lg border border-white/12 bg-[#0d1117]/90 px-3.5 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f3b444]">
            3D Character Studio
          </div>
          <div className="text-sm sm:text-base font-bold leading-tight">{currentEntry.label}</div>
          <div className="text-[11px] text-white/65">{currentEntry.role} · Drag to orbit · Scroll to zoom</div>
        </div>

        {compareBeforeAfter && (
          <div className="hidden sm:flex items-center gap-6 rounded-lg border border-white/12 bg-[#0d1117]/90 px-4 py-2 text-xs font-semibold">
            <span className="text-red-400">LEFT: BEFORE (Legacy Primitives)</span>
            <span className="text-white/30">|</span>
            <span className="text-emerald-400">RIGHT: AFTER (Sculpted Skinned Rig)</span>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0d1117]/90 px-3.5 text-sm font-semibold text-white hover:border-[#f3b444]/60 cursor-pointer"
        >
          <X className="h-4 w-4" />
          <span>Close</span>
        </button>
      </div>

      {/* Collapsible bottom dock (zero viewport occlusion) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 rounded-t-md border border-b-0 border-white/15 bg-[#0d1117]/92 px-3 py-1 text-[11px] font-medium text-white/80 hover:text-white cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-[920px] rounded-xl border border-white/15 bg-[#0d1117]/94 p-3 shadow-2xl space-y-2.5">
            {/* Row 1: Character selector + Outfit / Footwear / Compare / Play */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                aria-label="Select character"
                className="h-8 rounded-md border border-white/15 bg-[#1a2230] px-2.5 text-xs font-semibold text-white"
              >
                {ROSTER.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>

              {selectedId === 'juma' && (
                <select
                  value={outfitIdx}
                  onChange={(e) => setOutfitIdx(Number(e.target.value))}
                  aria-label="Select Juma outfit"
                  className="h-8 rounded-md border border-white/15 bg-[#1a2230] px-2.5 text-xs text-white"
                >
                  {OUTFIT_CATALOG.map((o, i) => (
                    <option key={o.id} value={i}>
                      Outfit: {o.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setFootwear((f) => (f === 'shoes' ? 'barefoot' : 'shoes'))}
                className="h-8 rounded-md border border-white/15 bg-[#1a2230] px-2.5 text-xs font-medium text-white/90 hover:border-[#f3b444]/60 cursor-pointer"
              >
                Feet: {footwear === 'shoes' ? 'Sneakers' : 'Barefoot (5 Toes)'}
              </button>

              <button
                type="button"
                onClick={() => setCompareBeforeAfter((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold cursor-pointer ${
                  compareBeforeAfter
                    ? 'border-[#f3b444] bg-[#e59a24] text-[#0d1117]'
                    : 'border-white/15 bg-[#1a2230] text-white/90 hover:border-[#f3b444]/60'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Before / After</span>
              </button>

              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="ml-auto inline-flex h-8 items-center gap-1 rounded-md border border-white/15 bg-[#1a2230] px-2.5 text-xs font-medium text-white/90 hover:border-white/40 cursor-pointer"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
            </div>

            {/* Row 2: Camera angles & Animations */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[10px] uppercase tracking-wider text-white/45">View</span>
                {CAMERA_PRESETS.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => setPreset(cp.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      preset === cp.id
                        ? 'bg-[#e59a24] text-[#0d1117] font-bold'
                        : 'bg-[#1a2230] text-white/80 hover:bg-[#253042]'
                    }`}
                  >
                    {cp.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[10px] uppercase tracking-wider text-white/45">Anim</span>
                {ANIM_MODES.map((am) => (
                  <button
                    key={am.id}
                    type="button"
                    onClick={() => setAnim(am.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      anim === am.id
                        ? 'bg-emerald-500 text-[#0d1117] font-bold'
                        : 'bg-[#1a2230] text-white/80 hover:bg-[#253042]'
                    }`}
                  >
                    {am.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CharacterShowcaseModal;
