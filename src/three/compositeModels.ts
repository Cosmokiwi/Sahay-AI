import * as THREE from 'three';
import { SchemeCategory } from '../types.ts';
import { StudioMaterialLibrary } from './materials.ts';

export type StationTargetId = 'overview' | 'workshop' | SchemeCategory;

export interface ExplodableLayer {
  group: THREE.Group;
  baseY: number;
  explodeDeltaY: number;
}

export interface SchemeStationHandle {
  id: SchemeCategory;
  group: THREE.Group;
  crownGroup: THREE.Group;
  haloRing: THREE.Mesh;
  proxyCollider: THREE.Mesh;
  basePosition: THREE.Vector3;
}

export interface StudioSceneActors {
  root: THREE.Group;
  workshopGroup: THREE.Group;
  workshopProxy: THREE.Mesh;
  flywheel: THREE.Mesh;
  warpRoller: THREE.Mesh;
  shuttle: THREE.Mesh;
  lanternLight: THREE.PointLight | null;
  explodableLayers: ExplodableLayer[];
  stations: SchemeStationHandle[];
  motesMesh: THREE.InstancedMesh;
  moteBasePositions: Float32Array;
  disposeGeometries: () => void;
}

function createOctagonShape(radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createShieldShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0.55);
  s.lineTo(0.42, 0.35);
  s.lineTo(0.36, -0.18);
  s.quadraticCurveTo(0, -0.58, 0, -0.58);
  s.quadraticCurveTo(0, -0.58, -0.36, -0.18);
  s.lineTo(-0.42, 0.35);
  s.closePath();
  return s;
}

export function buildStudioSceneActors(
  materials: StudioMaterialLibrary,
  isSoftwareGl: boolean,
): StudioSceneActors {
  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const root = new THREE.Group();

  // 1. Extended Architectural Courtyard & Horizon Perimeter (No floating walls)
  const plazaGeo = trackGeo(new THREE.CylinderGeometry(16, 16.4, 0.24, 64));
  const plazaMesh = new THREE.Mesh(plazaGeo, materials.courtyardFloor);
  plazaMesh.position.y = -0.12; // top face sits flush at y = 0
  plazaMesh.receiveShadow = true;
  root.add(plazaMesh);

  const outerRingGeo = trackGeo(new THREE.CylinderGeometry(72, 72, 0.4, 64));
  const outerTerrain = new THREE.Mesh(outerRingGeo, materials.outerTerrain);
  outerTerrain.position.y = -0.26;
  outerTerrain.receiveShadow = true;
  root.add(outerTerrain);

  // Brass courtyard perimeter inlay
  const outerBrassRingGeo = trackGeo(new THREE.RingGeometry(7.92, 8.08, 64));
  outerBrassRingGeo.rotateX(-Math.PI / 2);
  const outerBrassRing = new THREE.Mesh(outerBrassRingGeo, materials.inlayRing);
  outerBrassRing.position.y = 0.008;
  root.add(outerBrassRing);

  const innerBrassRingGeo = trackGeo(new THREE.RingGeometry(2.95, 3.06, 48));
  innerBrassRingGeo.rotateX(-Math.PI / 2);
  const innerBrassRing = new THREE.Mesh(innerBrassRingGeo, materials.inlayRing);
  innerBrassRing.position.y = 0.008;
  root.add(innerBrassRing);

  // 2. Hero Centerpiece: Solar-Powered Artisan & MSME Workshop Pavilion (Composite 10+ Part Group)
  const workshopGroup = new THREE.Group();
  root.add(workshopGroup);

  // Grounding radial contact shadow
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(5.6, 5.6));
  shadowGeo.rotateX(-Math.PI / 2);
  const heroShadow = new THREE.Mesh(shadowGeo, materials.contactShadow);
  heroShadow.position.y = 0.012;
  workshopGroup.add(heroShadow);

  // Layer A: Octagonal Beveled Terrazzo Pedestal
  const pedestalGroup = new THREE.Group();
  const basePlinthGeo = trackGeo(
    new THREE.ExtrudeGeometry(createOctagonShape(2.35), {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 3,
    }),
  );
  basePlinthGeo.rotateX(-Math.PI / 2);
  const basePlinth = new THREE.Mesh(basePlinthGeo, materials.plinthStone);
  basePlinth.position.y = 0.05;
  basePlinth.castShadow = true;
  basePlinth.receiveShadow = true;
  pedestalGroup.add(basePlinth);

  const upperDeckGeo = trackGeo(
    new THREE.ExtrudeGeometry(createOctagonShape(1.92), {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    }),
  );
  upperDeckGeo.rotateX(-Math.PI / 2);
  const upperDeck = new THREE.Mesh(upperDeckGeo, materials.structuralSteel);
  upperDeck.position.y = 0.33;
  upperDeck.castShadow = true;
  upperDeck.receiveShadow = true;
  pedestalGroup.add(upperDeck);

  const trimLatheGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(1.88, 0),
        new THREE.Vector2(1.98, 0.04),
        new THREE.Vector2(1.94, 0.1),
        new THREE.Vector2(1.84, 0.1),
      ],
      32,
    ),
  );
  const pedestalTrim = new THREE.Mesh(trimLatheGeo, materials.brushedAccentMetal);
  pedestalTrim.position.y = 0.45;
  pedestalGroup.add(pedestalTrim);
  workshopGroup.add(pedestalGroup);

  // Layer B: Hardwood Loom & Workbench Chassis
  const chassisGroup = new THREE.Group();
  const colGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.55, 0.16));
  const postOffsets: [number, number][] = [
    [-1.08, -0.78],
    [1.08, -0.78],
    [-1.08, 0.78],
    [1.08, 0.78],
  ];
  for (const [px, pz] of postOffsets) {
    const post = new THREE.Mesh(colGeo, materials.timberFrame);
    post.position.set(px, 0.52 + 1.55 / 2, pz);
    post.castShadow = true;
    post.receiveShadow = true;
    chassisGroup.add(post);
  }

  const sideBeamGeo = trackGeo(new THREE.BoxGeometry(2.36, 0.14, 0.16));
  const frontBeam = new THREE.Mesh(sideBeamGeo, materials.timberFrame);
  frontBeam.position.set(0, 2.06, 0.78);
  frontBeam.castShadow = true;
  chassisGroup.add(frontBeam);

  const backBeam = new THREE.Mesh(sideBeamGeo, materials.timberFrame);
  backBeam.position.set(0, 2.06, -0.78);
  backBeam.castShadow = true;
  chassisGroup.add(backBeam);

  const crossBeamGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.14, 1.72));
  for (const cx of [-1.08, 1.08]) {
    const cross = new THREE.Mesh(crossBeamGeo, materials.timberFrame);
    cross.position.set(cx, 1.42, 0);
    cross.castShadow = true;
    chassisGroup.add(cross);
  }
  workshopGroup.add(chassisGroup);

  // Layer C: Jacquard Loom Flywheel, Silk Weave & Brass Mechanism
  const mechanismGroup = new THREE.Group();
  const flywheelPoints = [
    new THREE.Vector2(0.08, -0.05),
    new THREE.Vector2(0.46, -0.05),
    new THREE.Vector2(0.49, 0.0),
    new THREE.Vector2(0.46, 0.05),
    new THREE.Vector2(0.08, 0.05),
  ];
  const flywheelGeo = trackGeo(new THREE.LatheGeometry(flywheelPoints, 36));
  flywheelGeo.rotateZ(Math.PI / 2);
  const flywheel = new THREE.Mesh(flywheelGeo, materials.brushedAccentMetal);
  flywheel.position.set(1.22, 1.25, 0.25);
  flywheel.castShadow = true;
  mechanismGroup.add(flywheel);

  const rollerGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 2.08, 24));
  rollerGeo.rotateZ(Math.PI / 2);
  const warpRoller = new THREE.Mesh(rollerGeo, materials.brushedAccentMetal);
  warpRoller.position.set(0, 1.38, -0.45);
  warpRoller.castShadow = true;
  mechanismGroup.add(warpRoller);

  const breastBeam = new THREE.Mesh(rollerGeo, materials.brushedAccentMetal);
  breastBeam.position.set(0, 1.24, 0.56);
  breastBeam.castShadow = true;
  mechanismGroup.add(breastBeam);

  const silkGeo = trackGeo(new THREE.PlaneGeometry(1.66, 1.12, 24, 16));
  const silkMesh = new THREE.Mesh(silkGeo, materials.silkTextile);
  silkMesh.position.set(0, 1.32, 0.06);
  silkMesh.rotation.x = -Math.PI / 2 + 0.14;
  silkMesh.castShadow = true;
  mechanismGroup.add(silkMesh);

  const shuttleGeo = trackGeo(new THREE.CapsuleGeometry(0.05, 0.24, 6, 12));
  shuttleGeo.rotateZ(Math.PI / 2);
  const shuttle = new THREE.Mesh(shuttleGeo, materials.timberFrame);
  shuttle.position.set(0, 1.38, 0.15);
  shuttle.castShadow = true;
  mechanismGroup.add(shuttle);
  workshopGroup.add(mechanismGroup);

  // Layer D: Cantilevered Solar Canopy & Copper Artisan Lantern
  const canopyGroup = new THREE.Group();
  for (const sx of [-1.05, 1.05]) {
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 2.1, -0.78),
      new THREE.Vector3(sx, 2.68, -0.15),
      new THREE.Vector3(sx, 2.86, 0.85),
    ]);
    const ribGeo = trackGeo(new THREE.TubeGeometry(ribCurve, 20, 0.045, 10, false));
    const rib = new THREE.Mesh(ribGeo, materials.structuralSteel);
    rib.castShadow = true;
    canopyGroup.add(rib);
  }

  const solarFrameGeo = trackGeo(new THREE.BoxGeometry(2.75, 0.08, 1.85));
  const solarFrame = new THREE.Mesh(solarFrameGeo, materials.structuralSteel);
  solarFrame.position.set(0, 2.82, 0.05);
  solarFrame.rotation.x = 0.16;
  solarFrame.castShadow = true;
  canopyGroup.add(solarFrame);

  const solarCellsGeo = trackGeo(new THREE.BoxGeometry(2.58, 0.03, 1.68));
  const solarCells = new THREE.Mesh(solarCellsGeo, materials.solarArray);
  solarCells.position.set(0, 2.865, 0.05);
  solarCells.rotation.x = 0.16;
  canopyGroup.add(solarCells);

  // Spun copper lantern under canopy
  const lanternShadeGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.03, 0.22),
        new THREE.Vector2(0.09, 0.15),
        new THREE.Vector2(0.26, 0.02),
        new THREE.Vector2(0.24, 0.0),
      ],
      24,
    ),
  );
  const lanternShade = new THREE.Mesh(lanternShadeGeo, materials.brushedAccentMetal);
  lanternShade.position.set(0, 2.42, 0.1);
  canopyGroup.add(lanternShade);

  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.08, 16, 16));
  const bulb = new THREE.Mesh(bulbGeo, materials.lanternEmissive);
  bulb.position.set(0, 2.41, 0.1);
  canopyGroup.add(bulb);

  let lanternLight: THREE.PointLight | null = null;
  if (!isSoftwareGl) {
    lanternLight = new THREE.PointLight(0xffbe5c, 2.4, 7.5, 1.8);
    lanternLight.position.set(0, 2.32, 0.1);
    canopyGroup.add(lanternLight);
  }
  workshopGroup.add(canopyGroup);

  // Invisible raycast proxy for hero workshop (Layer 1)
  const workshopProxyGeo = trackGeo(new THREE.CylinderGeometry(2.2, 2.2, 3.1, 12));
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const workshopProxy = new THREE.Mesh(workshopProxyGeo, proxyMat);
  workshopProxy.position.y = 1.55;
  workshopProxy.layers.set(1);
  workshopProxy.userData = { targetId: 'workshop' as StationTargetId };
  workshopGroup.add(workshopProxy);

  const explodableLayers: ExplodableLayer[] = [
    { group: pedestalGroup, baseY: 0, explodeDeltaY: 0 },
    { group: chassisGroup, baseY: 0, explodeDeltaY: 0.7 },
    { group: mechanismGroup, baseY: 0, explodeDeltaY: 1.5 },
    { group: canopyGroup, baseY: 0, explodeDeltaY: 2.35 },
  ];

  // 3. Four Orbiting Category Scheme Monuments (Composite 5-Part Groups + Fiber Conduits)
  const stationDefs: {
    id: SchemeCategory;
    angle: number;
    color: number;
  }[] = [
    { id: 'Capital Subsidy', angle: Math.PI * 0.25, color: 0x10b981 },
    { id: 'Loan', angle: Math.PI * 0.75, color: 0x6366f1 },
    { id: 'Artisan & Vendor', angle: Math.PI * 1.25, color: 0xf59e0b },
    { id: 'Credit Guarantee', angle: Math.PI * 1.75, color: 0x38bdf8 },
  ];

  const stationRadius = 6.2;
  const stations: SchemeStationHandle[] = [];

  for (const def of stationDefs) {
    const sx = Math.cos(def.angle) * stationRadius;
    const sz = Math.sin(def.angle) * stationRadius;

    const stationGroup = new THREE.Group();
    stationGroup.position.set(sx, 0, sz);
    root.add(stationGroup);

    // Contact shadow
    const stShadowGeo = trackGeo(new THREE.PlaneGeometry(2.5, 2.5));
    stShadowGeo.rotateX(-Math.PI / 2);
    const stShadow = new THREE.Mesh(stShadowGeo, materials.contactShadow);
    stShadow.position.y = 0.012;
    stationGroup.add(stShadow);

    // Stepped stone plinth (bottom at y = 0)
    const stBaseGeo = trackGeo(new THREE.CylinderGeometry(0.86, 0.96, 0.24, 8));
    const stBase = new THREE.Mesh(stBaseGeo, materials.plinthStone);
    stBase.position.y = 0.12;
    stBase.castShadow = true;
    stBase.receiveShadow = true;
    stationGroup.add(stBase);

    // Fluted turned brass column (LatheGeometry)
    const colProfile = [
      new THREE.Vector2(0.46, 0),
      new THREE.Vector2(0.32, 0.14),
      new THREE.Vector2(0.24, 0.55),
      new THREE.Vector2(0.28, 0.95),
      new THREE.Vector2(0.42, 1.12),
    ];
    const stColGeo = trackGeo(new THREE.LatheGeometry(colProfile, 24));
    const stCol = new THREE.Mesh(stColGeo, materials.brushedAccentMetal);
    stCol.position.y = 0.24;
    stCol.castShadow = true;
    stationGroup.add(stCol);

    // Emissive category halo ring
    const haloGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.032, 12, 36));
    haloGeo.rotateX(Math.PI / 2);
    const haloMat = new THREE.MeshStandardMaterial({
      color: def.color,
      emissive: new THREE.Color(def.color),
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.3,
    });
    const haloRing = new THREE.Mesh(haloGeo, haloMat);
    haloRing.position.y = 1.38;
    stationGroup.add(haloRing);

    // Category-specific multi-part sculptural crown
    const crownGroup = new THREE.Group();
    crownGroup.position.y = 1.9;
    stationGroup.add(crownGroup);

    if (def.id === 'Capital Subsidy') {
      const prismGeo = trackGeo(new THREE.OctahedronGeometry(0.44, 0));
      const prism = new THREE.Mesh(prismGeo, materials.opticalGlass);
      prism.renderOrder = 4;
      crownGroup.add(prism);

      const coreGeo = trackGeo(new THREE.OctahedronGeometry(0.22, 0));
      const core = new THREE.Mesh(coreGeo, haloMat);
      crownGroup.add(core);

      const ringGeo = trackGeo(new THREE.TorusGeometry(0.52, 0.035, 10, 32));
      const ring = new THREE.Mesh(ringGeo, materials.brushedAccentMetal);
      ring.rotation.x = Math.PI / 3;
      crownGroup.add(ring);
    } else if (def.id === 'Loan') {
      const t1 = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.42, 0.055, 12, 36)),
        materials.brushedAccentMetal,
      );
      t1.rotation.y = Math.PI / 4;
      crownGroup.add(t1);

      const t2 = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.32, 0.045, 12, 32)),
        materials.structuralSteel,
      );
      t2.rotation.x = Math.PI / 3;
      crownGroup.add(t2);

      const core = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.16, 0)), haloMat);
      crownGroup.add(core);
    } else if (def.id === 'Artisan & Vendor') {
      const amphoraGeo = trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.05, -0.35),
            new THREE.Vector2(0.28, -0.22),
            new THREE.Vector2(0.36, 0.0),
            new THREE.Vector2(0.18, 0.24),
            new THREE.Vector2(0.24, 0.36),
            new THREE.Vector2(0.14, 0.36),
          ],
          24,
        ),
      );
      const amphora = new THREE.Mesh(amphoraGeo, materials.timberFrame);
      amphora.castShadow = true;
      crownGroup.add(amphora);

      const band = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.36, 0.03, 10, 28)),
        materials.brushedAccentMetal,
      );
      band.rotation.x = Math.PI / 2;
      crownGroup.add(band);
    } else {
      const shieldGeo = trackGeo(
        new THREE.ExtrudeGeometry(createShieldShape(), {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.04,
          bevelSize: 0.03,
          bevelSegments: 2,
        }),
      );
      shieldGeo.center();
      const shield = new THREE.Mesh(shieldGeo, materials.opticalGlass);
      shield.renderOrder = 4;
      crownGroup.add(shield);

      const emblem = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.18, 0)),
        materials.brushedAccentMetal,
      );
      crownGroup.add(emblem);
    }

    // Conduit tube connecting station to central workshop pedestal
    const midX = sx * 0.56;
    const midZ = sz * 0.56;
    const conduitCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(def.angle) * 2.1, 0.08, Math.sin(def.angle) * 2.1),
      new THREE.Vector3(midX, 0.055, midZ),
      new THREE.Vector3(sx * 0.88, 0.08, sz * 0.88),
    ]);
    const conduitGeo = trackGeo(new THREE.TubeGeometry(conduitCurve, 20, 0.04, 8, false));
    const conduit = new THREE.Mesh(conduitGeo, materials.conduitGlow);
    root.add(conduit);

    // Raycast proxy cylinder (Layer 1)
    const stProxyGeo = trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 2.5, 10));
    const stProxy = new THREE.Mesh(stProxyGeo, proxyMat);
    stProxy.position.y = 1.25;
    stProxy.layers.set(1);
    stProxy.userData = { targetId: def.id as StationTargetId };
    stationGroup.add(stProxy);

    stations.push({
      id: def.id,
      group: stationGroup,
      crownGroup,
      haloRing,
      proxyCollider: stProxy,
      basePosition: new THREE.Vector3(sx, 0, sz),
    });
  }

  // 4. InstancedMesh Architectural Bollards (36 perimeter markers with ±15% scale & tint variation)
  const bollardCount = 36;
  const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.085, 0.62, 10));
  bollardGeo.translate(0, 0.31, 0); // ground pivot at y=0
  const bollardMesh = new THREE.InstancedMesh(bollardGeo, materials.structuralSteel, bollardCount);
  bollardMesh.castShadow = true;
  bollardMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  for (let i = 0; i < bollardCount; i++) {
    const a = (i / bollardCount) * Math.PI * 2;
    const r = i % 2 === 0 ? 8.8 : 11.4;
    const scaleVar = 0.85 + ((i * 7) % 10) * 0.03; // ±15%
    dummy.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(1, scaleVar, 1);
    dummy.updateMatrix();
    bollardMesh.setMatrixAt(i, dummy.matrix);

    tintColor.setHSL(0.6, 0.25, 0.2 + ((i * 11) % 7) * 0.03);
    bollardMesh.setColorAt(i, tintColor);
  }
  bollardMesh.instanceMatrix.needsUpdate = true;
  if (bollardMesh.instanceColor) bollardMesh.instanceColor.needsUpdate = true;
  bollardMesh.computeBoundingSphere();
  root.add(bollardMesh);

  // 5. InstancedMesh Floating Golden Motes (64 instances)
  const moteCount = 64;
  const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.035, 0));
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.72,
  });
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motesMesh.frustumCulled = false;

  const moteBasePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const angle = (i / moteCount) * Math.PI * 2 * 3;
    const radius = 2.2 + ((i * 19) % 70) * 0.1;
    const y = 0.6 + ((i * 13) % 32) * 0.1;
    moteBasePositions[i * 3] = Math.cos(angle) * radius;
    moteBasePositions[i * 3 + 1] = y;
    moteBasePositions[i * 3 + 2] = Math.sin(angle) * radius;

    dummy.position.set(
      moteBasePositions[i * 3],
      moteBasePositions[i * 3 + 1],
      moteBasePositions[i * 3 + 2],
    );
    dummy.scale.setScalar(0.75 + ((i * 5) % 6) * 0.1);
    dummy.updateMatrix();
    motesMesh.setMatrixAt(i, dummy.matrix);
  }
  motesMesh.instanceMatrix.needsUpdate = true;
  motesMesh.computeBoundingSphere();
  root.add(motesMesh);

  return {
    root,
    workshopGroup,
    workshopProxy,
    flywheel,
    warpRoller,
    shuttle,
    lanternLight,
    explodableLayers,
    stations,
    motesMesh,
    moteBasePositions,
    disposeGeometries: () => {
      proxyMat.dispose();
      moteMat.dispose();
      for (const g of geometries) {
        g.dispose();
      }
      for (const st of stations) {
        (st.haloRing.material as THREE.Material).dispose();
      }
    },
  };
}
