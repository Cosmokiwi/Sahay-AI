import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { studioAudio } from '../three/audioSynth.ts';
import { buildStudioSceneActors, StationTargetId } from '../three/compositeModels.ts';
import {
  AtmospherePresetId,
  createStudioMaterialLibrary,
  FinishPresetId,
} from '../three/materials.ts';
import { createProceduralTextureBundle } from '../three/proceduralTextures.ts';
import { EntrepreneurProfile, GovernmentScheme } from '../types.ts';

interface SchemeStudio3DProps {
  schemes: GovernmentScheme[];
  profile: EntrepreneurProfile;
  onExit: () => void;
  onInspectScheme: (scheme: GovernmentScheme) => void;
  onStartApplication: (scheme: GovernmentScheme) => Promise<void>;
}

interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<StationTargetId, CameraPreset> = {
  overview: { pos: [9.8, 6.8, 10.6], target: [0, 1.3, 0] },
  workshop: { pos: [3.9, 2.7, 4.4], target: [0, 1.45, 0] },
  'Capital Subsidy': { pos: [7.1, 3.2, 6.8], target: [4.38, 1.35, 4.38] },
  Loan: { pos: [-7.1, 3.2, 6.8], target: [-4.38, 1.35, 4.38] },
  'Artisan & Vendor': { pos: [-7.1, 3.2, -6.8], target: [-4.38, 1.35, -4.38] },
  'Credit Guarantee': { pos: [7.1, 3.2, -6.8], target: [4.38, 1.35, -4.38] },
};

const ATMOSPHERE_CONFIG: Record<
  AtmospherePresetId,
  {
    label: string;
    skyHex: number;
    fogDensity: number;
    keyHex: number;
    keyIntensity: number;
    hemiSkyHex: number;
    hemiGroundHex: number;
    hemiIntensity: number;
    rimHex: number;
  }
> = {
  dusk: {
    label: 'Studio Dusk',
    skyHex: 0x070b14,
    fogDensity: 0.022,
    keyHex: 0xffd7a3,
    keyIntensity: 2.35,
    hemiSkyHex: 0x6c8cff,
    hemiGroundHex: 0x161b26,
    hemiIntensity: 0.72,
    rimHex: 0x38bdf8,
  },
  golden: {
    label: 'Golden Hour',
    skyHex: 0x171112,
    fogDensity: 0.021,
    keyHex: 0xffb26b,
    keyIntensity: 2.55,
    hemiSkyHex: 0xffd19c,
    hemiGroundHex: 0x241815,
    hemiIntensity: 0.68,
    rimHex: 0xf59e0b,
  },
  blueprint: {
    label: 'Blueprint',
    skyHex: 0x0f172a,
    fogDensity: 0.018,
    keyHex: 0xfff8eb,
    keyIntensity: 2.25,
    hemiSkyHex: 0x93c5fd,
    hemiGroundHex: 0x1e293b,
    hemiIntensity: 0.85,
    rimHex: 0x818cf8,
  },
};

const FINISH_SWATCHES: { id: FinishPresetId; label: string; dotColor: string }[] = [
  { id: 'teak-brass', label: 'Teak & Brass', dotColor: '#e6b450' },
  { id: 'slate-copper', label: 'Slate & Copper', dotColor: '#d97757' },
  { id: 'emerald-platinum', label: 'Emerald & Platinum', dotColor: '#10b981' },
];

// Pre-allocated scratch helpers outside animation loop (zero GC)
const _scratchVec = new THREE.Vector3();
const _scratchScale = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchMat = new THREE.Matrix4();

export const SchemeStudio3D: React.FC<SchemeStudio3DProps> = ({
  schemes,
  profile,
  onExit,
  onInspectScheme,
  onStartApplication,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [selectedTarget, setSelectedTarget] = useState<StationTargetId>('overview');
  const [selectedSchemeId, setSelectedSchemeId] = useState<string>('');
  const [explodeFactor, setExplodeFactor] = useState<number>(0);
  const [finishPreset, setFinishPreset] = useState<FinishPresetId>('teak-brass');
  const [atmospherePreset, setAtmospherePreset] = useState<AtmospherePresetId>('dusk');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs bridging React controls into the stable Three.js loop
  const targetCameraPosRef = useRef<THREE.Vector3>(new THREE.Vector3(...CAMERA_PRESETS.overview.pos));
  const targetLookAtRef = useRef<THREE.Vector3>(new THREE.Vector3(...CAMERA_PRESETS.overview.target));
  const cameraTransitioningRef = useRef<boolean>(false);
  const targetExplodeRef = useRef<number>(0);
  const selectedTargetRef = useRef<StationTargetId>('overview');
  const audioEnabledRef = useRef<boolean>(false);
  const applyFinishRef = useRef<((p: FinishPresetId) => void) | null>(null);
  const applyAtmosphereRef = useRef<((p: AtmospherePresetId) => void) | null>(null);
  const takeSnapshotRef = useRef<(() => void) | null>(null);

  const matchingSchemes = useMemo(() => {
    if (
      selectedTarget === 'Capital Subsidy' ||
      selectedTarget === 'Loan' ||
      selectedTarget === 'Artisan & Vendor' ||
      selectedTarget === 'Credit Guarantee'
    ) {
      return schemes.filter((s) => s.category === selectedTarget);
    }
    return schemes;
  }, [schemes, selectedTarget]);

  const activeScheme = useMemo(() => {
    return (
      matchingSchemes.find((s) => s.id === selectedSchemeId) ||
      matchingSchemes[0] ||
      schemes[0] ||
      null
    );
  }, [matchingSchemes, selectedSchemeId, schemes]);

  useEffect(() => {
    if (matchingSchemes.length > 0 && !matchingSchemes.some((s) => s.id === selectedSchemeId)) {
      setSelectedSchemeId(matchingSchemes[0].id);
    }
  }, [matchingSchemes, selectedSchemeId]);

  const selectStation = (target: StationTargetId, playSound = true) => {
    setSelectedTarget(target);
    selectedTargetRef.current = target;
    const preset = CAMERA_PRESETS[target];
    targetCameraPosRef.current.set(...preset.pos);
    targetLookAtRef.current.set(...preset.target);
    cameraTransitioningRef.current = true;
    if (playSound && audioEnabledRef.current) {
      const idx =
        target === 'overview'
          ? 0
          : target === 'workshop'
            ? 1
            : target === 'Capital Subsidy'
              ? 2
              : target === 'Loan'
                ? 3
                : 4;
      studioAudio.playSelectChime(idx);
    }
  };

  // Sync control changes without tearing down WebGL
  useEffect(() => {
    targetExplodeRef.current = explodeFactor;
  }, [explodeFactor]);

  useEffect(() => {
    applyFinishRef.current?.(finishPreset);
  }, [finishPreset]);

  useEffect(() => {
    applyAtmosphereRef.current?.(atmospherePreset);
  }, [atmospherePreset]);

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
    studioAudio.setEnabled(audioEnabled);
  }, [audioEnabled]);

  // Keyboard shortcut 'H' to toggle HUD collapse (Cinema / Zen mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExit]);

  // Stable Three.js WebGL lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is not available in this browser context.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(renderer.domElement);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setWebglError('WebGL rendering context was temporarily paused.');
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    const initialAtmo = ATMOSPHERE_CONFIG.dusk;
    scene.background = new THREE.Color(initialAtmo.skyHex);
    scene.fog = new THREE.FogExp2(initialAtmo.skyHex, initialAtmo.fogDensity);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 160);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.2;
    controls.minDistance = 2.8;
    controls.maxDistance = 22;
    controls.update();

    // Cancel camera preset glides immediately on manual drag/wheel
    const onControlStart = () => {
      cameraTransitioningRef.current = false;
    };
    controls.addEventListener('start', onControlStart);

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      initialAtmo.hemiSkyHex,
      initialAtmo.hemiGroundHex,
      initialAtmo.hemiIntensity,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initialAtmo.keyHex, initialAtmo.keyIntensity);
    keyLight.position.set(8.5, 13.5, 7.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 38;
    const frustum = 11;
    keyLight.shadow.camera.left = -frustum;
    keyLight.shadow.camera.right = frustum;
    keyLight.shadow.camera.top = frustum;
    keyLight.shadow.camera.bottom = -frustum;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initialAtmo.rimHex, 0.9);
    rimLight.position.set(-9, 7, -8);
    scene.add(rimLight);

    // Build Procedural Textures, Materials, and Composite 3D Actors
    const textures = createProceduralTextureBundle(renderer.capabilities.getMaxAnisotropy());
    const materials = createStudioMaterialLibrary(textures, isSoftwareGl);
    const actors = buildStudioSceneActors(materials, isSoftwareGl);
    scene.add(actors.root);

    applyFinishRef.current = materials.applyFinish;
    applyAtmosphereRef.current = (presetId) => {
      const cfg = ATMOSPHERE_CONFIG[presetId];
      scene.background = new THREE.Color(cfg.skyHex);
      scene.fog = new THREE.FogExp2(cfg.skyHex, cfg.fogDensity);
      keyLight.color.setHex(cfg.keyHex);
      keyLight.intensity = cfg.keyIntensity;
      hemiLight.color.setHex(cfg.hemiSkyHex);
      hemiLight.groundColor.setHex(cfg.hemiGroundHex);
      hemiLight.intensity = cfg.hemiIntensity;
      rimLight.color.setHex(cfg.rimHex);
    };

    takeSnapshotRef.current = () => {
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `sahay-ai-studio-${Date.now()}.png`;
      link.href = url;
      link.click();
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting on Layer 1 proxy colliders
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    const pickables: THREE.Object3D[] = [
      actors.workshopProxy,
      ...actors.stations.map((s) => s.proxyCollider),
    ];

    let lastHoverTime = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 45) return;
      lastHoverTime = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const hitTarget = hits[0].object.userData.targetId as StationTargetId | undefined;
        if (hitTarget) {
          selectStation(hitTarget, true);
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Animation loop + Software-WebGL afterDraw pacing
    let frameId = 0;
    let timeoutId = 0;
    let disposed = false;
    let currentExplode = 0;
    let elapsedTime = 0;
    let lastTimestamp = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        timeoutId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 80);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      const delta = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;
      const motionScale = prefersReducedMotion ? 0.15 : 1;
      elapsedTime += delta * motionScale;

      // Damped Exploded-View Layer Separation
      currentExplode = THREE.MathUtils.damp(currentExplode, targetExplodeRef.current, 7.5, delta);
      for (const layer of actors.explodableLayers) {
        layer.group.position.y = layer.baseY + layer.explodeDeltaY * currentExplode;
      }

      // Damped Camera Preset Glide (stops cleanly on arrival or user drag)
      if (cameraTransitioningRef.current) {
        const k = 5.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCameraPosRef.current.x, k, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCameraPosRef.current.y, k, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCameraPosRef.current.z, k, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLookAtRef.current.x, k, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookAtRef.current.y, k, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLookAtRef.current.z, k, delta);

        const posDist = camera.position.distanceTo(targetCameraPosRef.current);
        const tgtDist = controls.target.distanceTo(targetLookAtRef.current);
        if (posDist < 0.02 && tgtDist < 0.02) {
          camera.position.copy(targetCameraPosRef.current);
          controls.target.copy(targetLookAtRef.current);
          cameraTransitioningRef.current = false;
        }
      }

      // Continuous Mechanical Loom & Monument Motion
      actors.flywheel.rotation.x = elapsedTime * 1.1;
      actors.warpRoller.rotation.x = -elapsedTime * 0.45;
      actors.shuttle.position.x = Math.sin(elapsedTime * 2.3) * 0.72;
      materials.silkUniforms.uTime.value = elapsedTime;

      if (actors.lanternLight) {
        actors.lanternLight.intensity = 2.25 + Math.sin(elapsedTime * 3.1) * 0.2;
      }

      for (let i = 0; i < actors.stations.length; i++) {
        const st = actors.stations[i];
        const isSelected = selectedTargetRef.current === st.id;
        st.crownGroup.rotation.y += delta * (isSelected ? 1.45 : 0.48) * motionScale;
        st.crownGroup.position.y = 1.9 + Math.sin(elapsedTime * 1.8 + i * 1.2) * 0.08;
        const mat = st.haloRing.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = THREE.MathUtils.damp(
          mat.emissiveIntensity,
          isSelected ? 2.6 : 1.2,
          7,
          delta,
        );
      }

      // Subtle floating courtyard motes using pre-allocated scratch helpers
      const moteCount = actors.motesMesh.count;
      const basePos = actors.moteBasePositions;
      for (let i = 0; i < moteCount; i++) {
        const bx = basePos[i * 3];
        const by = basePos[i * 3 + 1];
        const bz = basePos[i * 3 + 2];
        _scratchVec.set(
          bx + Math.sin(elapsedTime * 0.4 + i) * 0.12,
          by + Math.cos(elapsedTime * 0.7 + i * 0.5) * 0.16,
          bz + Math.cos(elapsedTime * 0.35 + i) * 0.12,
        );
        _scratchQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, elapsedTime * 0.6 + i);
        _scratchScale.setScalar(0.85 + ((i * 3) % 5) * 0.08);
        _scratchMat.compose(_scratchVec, _scratchQuat, _scratchScale);
        actors.motesMesh.setMatrixAt(i, _scratchMat);
      }
      actors.motesMesh.instanceMatrix.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      actors.disposeGeometries();
      materials.dispose();
      textures.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const cameraButtons: { id: StationTargetId; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'workshop', label: 'Workshop Core' },
    { id: 'Capital Subsidy', label: 'Subsidies' },
    { id: 'Loan', label: 'Loans' },
    { id: 'Artisan & Vendor', label: 'Artisans' },
    { id: 'Credit Guarantee', label: 'Guarantees' },
  ];

  return (
    <div className="fixed inset-0 z-40 w-screen h-screen bg-slate-950 overflow-hidden select-none">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* WebGL Context Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950 p-6">
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 text-center">
            <h2 className="text-lg font-bold text-slate-100 font-display">
              3D Studio Unavailable
            </h2>
            <p className="text-sm text-slate-300">{webglError}</p>
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Header Bar (Zero side-panel clutter) */}
      <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between gap-4 pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center gap-3 px-4 py-2.5 bg-slate-950/90 border border-slate-800 rounded-xl">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white pr-3 border-r border-slate-800 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-100 font-display truncate">
              Sahay.ai 3D Scheme Studio
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {profile.fullName} · {profile.occupation} · Click monuments or drag to orbit
            </p>
          </div>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(940px,94vw)] transition-transform duration-300 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%+28px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Expand Toggle Handle */}
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            title="Toggle Controls (Press H)"
            className="inline-flex items-center gap-1.5 px-3.5 py-1 text-[11px] font-medium text-slate-200 bg-slate-950/95 border border-slate-800 hover:border-slate-700 rounded-t-lg cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-indigo-400" />
                <span>Show Controls (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                <span>Hide Controls (H)</span>
              </>
            )}
          </button>
        </div>

        {/* Solid/RGBA Dark Dock Surface (Zero backdrop-filter over WebGL) */}
        <div className="bg-slate-950/95 border border-slate-800 rounded-xl p-3.5 space-y-3 shadow-2xl">
          {/* Active Station & Database Scheme Strip */}
          {activeScheme && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/90">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 text-[11px] text-indigo-400 font-medium">
                  <span>
                    {selectedTarget === 'overview'
                      ? 'All Enterprise Pillars'
                      : selectedTarget === 'workshop'
                        ? 'Solar Jacquard & Artisan Core'
                        : selectedTarget}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {activeScheme.maxBenefitDisplay}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-400 truncate">{activeScheme.subsidyRate}</span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="Select scheme in focused category"
                    value={activeScheme.id}
                    onChange={(e) => setSelectedSchemeId(e.target.value)}
                    className="max-w-full sm:max-w-md px-2.5 py-1 text-xs font-semibold text-slate-100 bg-slate-900 border border-slate-800 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 truncate cursor-pointer"
                  >
                    {matchingSchemes.map((s) => (
                      <option key={s.id} value={s.id} className="bg-slate-900">
                        {s.name} ({s.maxBenefitDisplay})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onInspectScheme(activeScheme)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Ask AI Guide</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartApplication(activeScheme)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <span>Start & Track</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Camera Views Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-lg">
              {cameraButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => selectStation(btn.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    selectedTarget === btn.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAudioEnabled((prev) => !prev)}
                title={audioEnabled ? 'Mute studio chimes' : 'Enable studio chimes'}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                  audioEnabled
                    ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>Chime</span>
              </button>

              <button
                type="button"
                onClick={() => takeSnapshotRef.current?.()}
                title="Save 3D PNG snapshot"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 text-slate-400" />
                <span>Snapshot</span>
              </button>
            </div>
          </div>

          {/* Exploded View, Finishes & Atmosphere Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs">
            <label className="flex items-center gap-2.5 min-w-[190px] flex-1 max-w-xs">
              <Layers className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span className="text-[11px] text-slate-300 whitespace-nowrap">Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={explodeFactor}
                onChange={(e) => setExplodeFactor(Number(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-400 w-9 text-right">
                {Math.round(explodeFactor * 100)}%
              </span>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">Finish:</span>
              <div className="flex items-center gap-1.5">
                {FINISH_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => setFinishPreset(sw.id)}
                    title={sw.label}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                      finishPreset === sw.id
                        ? 'bg-slate-800 border-indigo-500/60 text-slate-100'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: sw.dotColor }}
                      aria-hidden="true"
                    />
                    <span className="hidden md:inline">{sw.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-0.5 rounded-lg">
              {(Object.keys(ATMOSPHERE_CONFIG) as AtmospherePresetId[]).map((atmoId) => (
                <button
                  key={atmoId}
                  type="button"
                  onClick={() => setAtmospherePreset(atmoId)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                    atmospherePreset === atmoId
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ATMOSPHERE_CONFIG[atmoId].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
