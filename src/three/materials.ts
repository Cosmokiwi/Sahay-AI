import * as THREE from 'three';
import { ProceduralTextureBundle } from './proceduralTextures.ts';

export type FinishPresetId = 'teak-brass' | 'slate-copper' | 'emerald-platinum';
export type AtmospherePresetId = 'dusk' | 'golden' | 'blueprint';

export interface StudioMaterialLibrary {
  courtyardFloor: THREE.MeshStandardMaterial;
  outerTerrain: THREE.MeshStandardMaterial;
  plinthStone: THREE.MeshStandardMaterial;
  timberFrame: THREE.MeshStandardMaterial;
  brushedAccentMetal: THREE.MeshPhysicalMaterial;
  structuralSteel: THREE.MeshStandardMaterial;
  solarArray: THREE.MeshPhysicalMaterial;
  silkTextile: THREE.MeshPhysicalMaterial;
  opticalGlass: THREE.MeshPhysicalMaterial;
  lanternEmissive: THREE.MeshStandardMaterial;
  conduitGlow: THREE.MeshStandardMaterial;
  inlayRing: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  silkUniforms: { uTime: { value: number } };
  applyFinish: (preset: FinishPresetId) => void;
  dispose: () => void;
}

export function createStudioMaterialLibrary(
  textures: ProceduralTextureBundle,
  isSoftwareGl: boolean,
): StudioMaterialLibrary {
  const silkUniforms = { uTime: { value: 0 } };

  const courtyardFloor = new THREE.MeshStandardMaterial({
    map: textures.courtyardColor,
    roughnessMap: textures.courtyardRoughness,
    roughness: 0.86,
    metalness: 0.06,
  });

  const outerTerrain = new THREE.MeshStandardMaterial({
    color: 0x0b1220,
    roughness: 0.94,
    metalness: 0.02,
  });

  const plinthStone = new THREE.MeshStandardMaterial({
    color: 0x263145,
    roughness: 0.84,
    metalness: 0.05,
  });

  const timberFrame = new THREE.MeshStandardMaterial({
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.025,
    roughness: 0.72,
    metalness: 0.04,
  });

  const brushedAccentMetal = new THREE.MeshPhysicalMaterial({
    color: 0xe6b450,
    metalness: 0.94,
    roughness: 0.18,
    anisotropy: 0.8,
    anisotropyRotation: 0.35,
  });

  const structuralSteel = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.82,
    roughness: 0.36,
  });

  const solarArray = new THREE.MeshPhysicalMaterial({
    map: textures.solarCell,
    metalness: 0.18,
    roughness: 0.14,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  });

  const silkTextile = new THREE.MeshPhysicalMaterial({
    map: textures.silkWeave,
    roughness: 0.68,
    metalness: 0.02,
    sheen: 0.9,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0xfbbf24),
    side: THREE.DoubleSide,
  });
  silkTextile.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = silkUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float wave = sin(position.x * 3.5 + uTime * 2.2) * cos(position.y * 2.5 + uTime * 1.4);
        transformed.z += wave * 0.035;`,
      );
  };

  const opticalGlass = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    metalness: 0.0,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 1.0,
    ior: 1.54,
    thickness: 1.1,
    attenuationColor: new THREE.Color(0x6366f1),
    attenuationDistance: 2.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });

  const lanternEmissive = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 2.1,
    roughness: 0.3,
    metalness: 0.0,
  });

  const conduitGlow = new THREE.MeshStandardMaterial({
    color: 0x6366f1,
    emissive: new THREE.Color(0x4f46e5),
    emissiveIntensity: 1.1,
    roughness: 0.35,
    metalness: 0.25,
  });

  const inlayRing = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    metalness: 0.9,
    roughness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const applyFinish = (preset: FinishPresetId) => {
    if (preset === 'teak-brass') {
      timberFrame.color.setHex(0xffffff);
      plinthStone.color.setHex(0x263145);
      brushedAccentMetal.color.setHex(0xe6b450);
      inlayRing.color.setHex(0xd4a44a);
      structuralSteel.color.setHex(0x1e293b);
      conduitGlow.emissive.setHex(0x4f46e5);
    } else if (preset === 'slate-copper') {
      timberFrame.color.setHex(0x9ca3af);
      plinthStone.color.setHex(0x1f2430);
      brushedAccentMetal.color.setHex(0xd97757);
      inlayRing.color.setHex(0xc86d51);
      structuralSteel.color.setHex(0x111827);
      conduitGlow.emissive.setHex(0xe07a5f);
    } else {
      timberFrame.color.setHex(0xa8b8b2);
      plinthStone.color.setHex(0x162b2b);
      brushedAccentMetal.color.setHex(0xe2e8f0);
      inlayRing.color.setHex(0x94a3b8);
      structuralSteel.color.setHex(0x0f172a);
      conduitGlow.emissive.setHex(0x10b981);
    }
  };

  const allMaterials: THREE.Material[] = [
    courtyardFloor,
    outerTerrain,
    plinthStone,
    timberFrame,
    brushedAccentMetal,
    structuralSteel,
    solarArray,
    silkTextile,
    opticalGlass,
    lanternEmissive,
    conduitGlow,
    inlayRing,
    contactShadow,
  ];

  return {
    courtyardFloor,
    outerTerrain,
    plinthStone,
    timberFrame,
    brushedAccentMetal,
    structuralSteel,
    solarArray,
    silkTextile,
    opticalGlass,
    lanternEmissive,
    conduitGlow,
    inlayRing,
    contactShadow,
    silkUniforms,
    applyFinish,
    dispose: () => {
      for (const mat of allMaterials) {
        mat.dispose();
      }
    },
  };
}
