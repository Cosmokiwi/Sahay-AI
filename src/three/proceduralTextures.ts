import * as THREE from 'three';

export interface ProceduralTextureBundle {
  courtyardColor: THREE.CanvasTexture;
  courtyardRoughness: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  solarCell: THREE.CanvasTexture;
  silkWeave: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create 2D canvas context for procedural textures.');
  }
  return [canvas, ctx];
}

export function createProceduralTextureBundle(maxAnisotropy: number): ProceduralTextureBundle {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));

  // 1. Stone Courtyard Color + Roughness Maps
  const [stoneColCanvas, stoneColCtx] = makeCanvas(512, 512);
  stoneColCtx.fillStyle = '#182132';
  stoneColCtx.fillRect(0, 0, 512, 512);

  const [stoneRoughCanvas, stoneRoughCtx] = makeCanvas(512, 512);
  stoneRoughCtx.fillStyle = '#b8b8b8';
  stoneRoughCtx.fillRect(0, 0, 512, 512);

  // Architectural stone pavers + subtle speckles
  const tile = 64;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const shade = 24 + (((x * 13 + y * 29) % 11) - 5);
      stoneColCtx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 22})`;
      stoneColCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

      const roughVal = 165 + (((x * 7 + y * 17) % 45) - 20);
      stoneRoughCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      stoneRoughCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
    }
  }
  // Fine grout seams
  stoneColCtx.strokeStyle = '#0e1420';
  stoneColCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += tile) {
    stoneColCtx.beginPath();
    stoneColCtx.moveTo(i, 0);
    stoneColCtx.lineTo(i, 512);
    stoneColCtx.stroke();
    stoneColCtx.beginPath();
    stoneColCtx.moveTo(0, i);
    stoneColCtx.lineTo(512, i);
    stoneColCtx.stroke();
  }

  const courtyardColor = new THREE.CanvasTexture(stoneColCanvas);
  courtyardColor.colorSpace = THREE.SRGBColorSpace;
  courtyardColor.wrapS = THREE.RepeatWrapping;
  courtyardColor.wrapT = THREE.RepeatWrapping;
  courtyardColor.repeat.set(8, 8);
  courtyardColor.anisotropy = aniso;

  const courtyardRoughness = new THREE.CanvasTexture(stoneRoughCanvas);
  courtyardRoughness.colorSpace = THREE.NoColorSpace;
  courtyardRoughness.wrapS = THREE.RepeatWrapping;
  courtyardRoughness.wrapT = THREE.RepeatWrapping;
  courtyardRoughness.repeat.set(8, 8);
  courtyardRoughness.anisotropy = aniso;

  // 2. Hardwood Teak Grain + Bump Maps
  const [woodCanvas, woodCtx] = makeCanvas(256, 256);
  const [woodBumpCanvas, woodBumpCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#6f482b';
  woodCtx.fillRect(0, 0, 256, 256);
  woodBumpCtx.fillStyle = '#808080';
  woodBumpCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 140; i++) {
    const y = (i / 140) * 256;
    const tone = i % 2 === 0 ? 'rgba(42, 24, 12, 0.28)' : 'rgba(138, 92, 54, 0.2)';
    woodCtx.strokeStyle = tone;
    woodCtx.lineWidth = 1 + (i % 3);
    woodCtx.beginPath();
    woodCtx.moveTo(0, y);
    woodCtx.bezierCurveTo(85, y + Math.sin(i * 0.4) * 5, 170, y - Math.cos(i * 0.3) * 5, 256, y);
    woodCtx.stroke();

    const bumpTone = i % 2 === 0 ? 'rgba(40,40,40,0.3)' : 'rgba(210,210,210,0.25)';
    woodBumpCtx.strokeStyle = bumpTone;
    woodBumpCtx.lineWidth = 1.5;
    woodBumpCtx.beginPath();
    woodBumpCtx.moveTo(0, y);
    woodBumpCtx.lineTo(256, y);
    woodBumpCtx.stroke();
  }

  const woodColor = new THREE.CanvasTexture(woodCanvas);
  woodColor.colorSpace = THREE.SRGBColorSpace;
  woodColor.wrapS = THREE.RepeatWrapping;
  woodColor.wrapT = THREE.RepeatWrapping;
  woodColor.anisotropy = aniso;

  const woodBump = new THREE.CanvasTexture(woodBumpCanvas);
  woodBump.colorSpace = THREE.NoColorSpace;
  woodBump.wrapS = THREE.RepeatWrapping;
  woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.anisotropy = aniso;

  // 3. Monocrystalline Solar Panel Grid Texture
  const [solarCanvas, solarCtx] = makeCanvas(512, 256);
  solarCtx.fillStyle = '#0c1c3e';
  solarCtx.fillRect(0, 0, 512, 256);
  const cols = 8;
  const rows = 4;
  const cw = 512 / cols;
  const ch = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const grad = solarCtx.createLinearGradient(c * cw, r * ch, (c + 1) * cw, (r + 1) * ch);
      grad.addColorStop(0, '#102857');
      grad.addColorStop(1, '#193b7a');
      solarCtx.fillStyle = grad;
      solarCtx.fillRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6);

      // Fine silver busbars
      solarCtx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      solarCtx.lineWidth = 1;
      solarCtx.beginPath();
      solarCtx.moveTo(c * cw + cw * 0.33, r * ch + 3);
      solarCtx.lineTo(c * cw + cw * 0.33, (r + 1) * ch - 3);
      solarCtx.moveTo(c * cw + cw * 0.66, r * ch + 3);
      solarCtx.lineTo(c * cw + cw * 0.66, (r + 1) * ch - 3);
      solarCtx.stroke();
    }
  }
  const solarCell = new THREE.CanvasTexture(solarCanvas);
  solarCell.colorSpace = THREE.SRGBColorSpace;
  solarCell.anisotropy = aniso;

  // 4. Handloom Jacquard Woven Silk Texture
  const [silkCanvas, silkCtx] = makeCanvas(256, 256);
  silkCtx.fillStyle = '#4f46e5';
  silkCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    silkCtx.fillStyle = y % 16 === 0 ? 'rgba(245, 158, 11, 0.35)' : 'rgba(129, 140, 248, 0.25)';
    silkCtx.fillRect(0, y, 256, 4);
  }
  for (let x = 0; x < 256; x += 16) {
    silkCtx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    silkCtx.fillRect(x, 0, 3, 256);
  }
  // Diamond jacquard motif
  silkCtx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  silkCtx.lineWidth = 2;
  for (let y = 32; y < 256; y += 64) {
    for (let x = 32; x < 256; x += 64) {
      silkCtx.beginPath();
      silkCtx.moveTo(x, y - 14);
      silkCtx.lineTo(x + 14, y);
      silkCtx.lineTo(x, y + 14);
      silkCtx.lineTo(x - 14, y);
      silkCtx.closePath();
      silkCtx.stroke();
    }
  }
  const silkWeave = new THREE.CanvasTexture(silkCanvas);
  silkWeave.colorSpace = THREE.SRGBColorSpace;
  silkWeave.wrapS = THREE.RepeatWrapping;
  silkWeave.wrapT = THREE.RepeatWrapping;
  silkWeave.repeat.set(2, 2);
  silkWeave.anisotropy = aniso;

  // 5. Soft Radial Contact Shadow Texture
  const [shadowCanvas, shadowCtx] = makeCanvas(256, 256);
  const radGrad = shadowCtx.createRadialGradient(128, 128, 10, 128, 128, 124);
  radGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  radGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  radGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  shadowCtx.fillStyle = radGrad;
  shadowCtx.fillRect(0, 0, 256, 256);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    courtyardColor,
    courtyardRoughness,
    woodColor,
    woodBump,
    solarCell,
    silkWeave,
    contactShadow,
    dispose: () => {
      courtyardColor.dispose();
      courtyardRoughness.dispose();
      woodColor.dispose();
      woodBump.dispose();
      solarCell.dispose();
      silkWeave.dispose();
      contactShadow.dispose();
    },
  };
}
