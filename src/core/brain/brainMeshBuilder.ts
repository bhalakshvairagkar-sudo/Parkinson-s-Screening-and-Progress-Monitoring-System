/**
 * Procedural Anatomical 3D Human Brain Geometry & Neural Pathway Builder (Three.js)
 * Shared by both the runtime React Three Fiber brain explorer and the offline
 * GLB / WebM asset generator so rendered assets and interactive geometry stay aligned.
 */

import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRAIN_REGIONS, BrainRegionId, NEURAL_PATHWAYS } from './brainRegions';

export interface BrainDetailConfig {
  cortexWidthSegments: number;
  cortexHeightSegments: number;
  cerebellumSegments: number;
  tubularSegments: number;
  radialSegments: number;
  cortexSurfaceFibers: number;
}

export function getBrainDetailConfig(lowPower: boolean): BrainDetailConfig {
  if (lowPower) {
    return {
      cortexWidthSegments: 40,
      cortexHeightSegments: 30,
      cerebellumSegments: 24,
      tubularSegments: 24,
      radialSegments: 6,
      cortexSurfaceFibers: 8,
    };
  }
  return {
    cortexWidthSegments: 68,
    cortexHeightSegments: 50,
    cerebellumSegments: 36,
    tubularSegments: 40,
    radialSegments: 8,
    cortexSurfaceFibers: 16,
  };
}

/**
 * Computes smooth deterministic gyri/sulci cortical ridge folding in brain coordinates.
 * Returns displacement along surface normal plus normalized ridge value [0..1] for sulcus shading.
 */
function corticalGyriSample(nx: number, ny: number, nz: number): {
  displacement: number;
  ridge: number;
} {
  const warpX = nx + Math.sin(ny * 4.2 + nz * 3.1) * 0.14;
  const warpY = ny + Math.cos(nz * 4.6 - nx * 3.4) * 0.14;
  const warpZ = nz + Math.sin(nx * 4.0 + ny * 3.8) * 0.14;

  const w1 = 1.0 - Math.abs(Math.sin(warpX * 9.5 + warpY * 5.2 + warpZ * 4.1));
  const w2 = 1.0 - Math.abs(Math.sin(warpY * 10.8 - warpZ * 7.6 + warpX * 3.2));
  const w3 = 0.5 + 0.5 * Math.cos(warpZ * 12.0 + warpX * 6.4 - warpY * 4.5);

  const combined = w1 * 0.46 + w2 * 0.38 + w3 * 0.16;
  const smoothRidge = THREE.MathUtils.clamp(Math.pow(combined, 1.35), 0, 1);

  return {
    displacement: (smoothRidge - 0.35) * 0.062,
    ridge: smoothRidge,
  };
}

/**
 * Creates a single smooth, anatomically convoluted cerebral hemisphere ('left' = -1, 'right' = +1)
 * with sulci/gyri vertex shading for realistic brain surface depth.
 */
export function createHemisphereGeometry(
  side: -1 | 1,
  widthSegments: number,
  heightSegments: number
): THREE.BufferGeometry {
  const base = new THREE.SphereGeometry(0.68, widthSegments, heightSegments);
  const geo = mergeVertices(base, 1e-4);
  base.dispose();

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  const sulcusColor = new THREE.Color('#07253d');
  const gyrusColor = new THREE.Color('#1985a1');
  const tempColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();

    // Flatten medial wall cleanly so left & right hemispheres form interhemispheric fissure
    const isMedialSide = dir.x * side < 0;
    if (isMedialSide) {
      v.x *= 0.15;
    } else {
      v.x *= 0.94;
    }

    // Anterior (+Z) tapering toward frontal pole, fuller occipital/parietal lobe
    const anteriorFactor = THREE.MathUtils.clamp((dir.z + 1) * 0.5, 0, 1);
    const frontalNarrowing = 1.0 - 0.17 * Math.pow(anteriorFactor, 2);
    v.x *= frontalNarrowing;

    // Elongate front-to-back and arch the superior dorsal convexity
    v.z *= 1.36;
    v.y *= 0.92;

    if (dir.y < -0.14) {
      v.y = -0.14 * 0.92 + (v.y + 0.14 * 0.92) * 0.54;
    } else {
      v.y += Math.sin(anteriorFactor * Math.PI) * 0.095;
    }

    // Temporal Lobe bulge on outer lateral lower-mid surface
    const lateralMatch = Math.max(0, dir.x * side);
    const temporalMask =
      Math.exp(-Math.pow((dir.z - 0.08) / 0.48, 2)) *
      Math.exp(-Math.pow((dir.y + 0.34) / 0.28, 2)) *
      Math.pow(lateralMatch, 1.3);
    v.x += side * temporalMask * 0.17;
    v.y -= temporalMask * 0.09;
    v.z += temporalMask * 0.06;

    // Sylvian fissure crease above the temporal lobe
    const sylvianCrease =
      Math.exp(-Math.pow((dir.z - 0.16) / 0.40, 2)) *
      Math.exp(-Math.pow((dir.y + 0.05) / 0.11, 2)) *
      Math.pow(lateralMatch, 1.5);
    v.x -= side * sylvianCrease * 0.06;

    // Smooth gyri and sulci cortical convolutions
    const medialDampen = isMedialSide ? 0.2 : 1.0;
    const sample = corticalGyriSample(
      dir.x * 1.35 + side * 0.35,
      dir.y * 1.35,
      dir.z * 1.35
    );
    v.addScaledVector(dir, sample.displacement * medialDampen);

    // Offset hemisphere laterally across midline fissure
    v.x += side * 0.052;
    v.y += 0.14;

    pos.setXYZ(i, v.x, v.y, v.z);

    tempColor.copy(sulcusColor).lerp(gyrusColor, sample.ridge);
    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates the posterior Cerebellum with fine smooth horizontal folia ridges.
 */
export function createCerebellumGeometry(segments: number): THREE.BufferGeometry {
  const base = new THREE.SphereGeometry(0.42, segments, Math.max(16, Math.floor(segments * 0.75)));
  const geo = mergeVertices(base, 1e-4);
  base.dispose();

  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();

    v.x *= 1.34;
    v.y *= 0.66;
    v.z *= 0.78;
    const vermisDip = Math.exp(-Math.pow(dir.x / 0.22, 2)) * 0.055;
    v.z += vermisDip;

    // Smooth fine horizontal folia parallel folds
    const folia = Math.sin(dir.y * 48.0 + dir.z * 5.0) * 0.015;
    v.addScaledVector(dir, folia);

    v.y -= 0.42;
    v.z -= 0.62;
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates the Brainstem & Pons descending from the deep subcortex.
 */
export function createBrainstemGeometry(tubularSegments: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.14, -0.10),
    new THREE.Vector3(0, -0.36, -0.14),
    new THREE.Vector3(0, -0.62, -0.22),
    new THREE.Vector3(0, -0.92, -0.32),
  ]);

  const raw = new THREE.TubeGeometry(curve, Math.max(18, tubularSegments), 0.145, 22, false);
  const geo = mergeVertices(raw, 1e-4);
  raw.dispose();

  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ponsBulge = Math.exp(-Math.pow((v.y + 0.42) / 0.15, 2));
    if (v.z > -0.18) {
      v.z += ponsBulge * 0.085;
    }
    v.x *= 1.0 + ponsBulge * 0.22;
    if (v.y < -0.6) {
      const taper = THREE.MathUtils.clamp(1.0 - ((-0.6 - v.y) / 0.4) * 0.28, 0.72, 1.0);
      v.x *= taper;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates curved Three.js CatmullRomCurve3 instances for all core neural pathways
 * plus subtle outer cortical axonal arcs.
 */
export function buildNeuralPathwayCurves(surfaceArcCount = 12): Array<{
  id: string;
  color: string;
  curve: THREE.CatmullRomCurve3;
  isCoreTract: boolean;
}> {
  const regionMap = new Map(BRAIN_REGIONS.map((r) => [r.id, r]));
  const result: Array<{
    id: string;
    color: string;
    curve: THREE.CatmullRomCurve3;
    isCoreTract: boolean;
  }> = [];

  for (const pathway of NEURAL_PATHWAYS) {
    const start = regionMap.get(pathway.from)?.position ?? [0, 0, 0];
    const end = regionMap.get(pathway.to)?.position ?? [0, 0.2, 0];
    result.push({
      id: pathway.id,
      color: pathway.color,
      isCoreTract: true,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(...start),
        new THREE.Vector3(...pathway.controlPoint),
        new THREE.Vector3(...end),
      ]),
    });
  }

  for (let i = 0; i < surfaceArcCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const t = i / Math.max(1, surfaceArcCount);
    const zStart = -0.62 + ((i * 0.37) % 1.15);
    const zEnd = zStart + 0.38;
    const yMid = 0.20 + Math.sin(t * Math.PI * 2) * 0.30;
    const xBase = side * (0.26 + ((i * 0.18) % 0.34));

    result.push({
      id: `cortical_arc_${i}`,
      color: i % 3 === 0 ? '#22d3ee' : i % 3 === 1 ? '#38bdf8' : '#2dd4bf',
      isCoreTract: false,
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(xBase * 0.85, yMid - 0.12, zStart),
        new THREE.Vector3(xBase * 1.10, yMid + 0.12, (zStart + zEnd) * 0.5),
        new THREE.Vector3(xBase * 0.88, yMid - 0.08, zEnd),
      ]),
    });
  }

  return result;
}

/**
 * Returns region cluster offset geometries/positions used for anatomical selection targets.
 */
export function getRegionClusterOffsets(regionId: BrainRegionId): Array<[number, number, number]> {
  switch (regionId) {
    case 'basal_ganglia':
      return [
        [-0.17, 0.08, 0.08],
        [0.17, 0.08, 0.08],
      ];
    case 'motor_cortex':
      return [
        [-0.42, 0.70, 0.12],
        [0.42, 0.70, 0.12],
      ];
    case 'cerebellum':
      return [[0.0, -0.42, -0.70]];
    case 'frontal_lobe':
      return [
        [-0.26, 0.26, 0.80],
        [0.26, 0.26, 0.80],
      ];
    case 'speech_cortex':
      return [
        [0.62, -0.04, 0.22],
        [-0.56, -0.04, 0.22],
      ];
    case 'brainstem':
      return [[0.0, -0.58, -0.22]];
  }
}

export interface BuildBrainOptions {
  lowPower?: boolean;
  /** Showcase mode uses delicate synaptic nodes instead of oversized region spheres */
  showcaseMode?: boolean;
}

/**
 * Builds a complete, named Three.js Group of the human brain ready for GLB export
 * or direct scene rendering.
 */
export function buildAnatomicalBrainGroup(
  lowPowerOrOptions: boolean | BuildBrainOptions = false
): THREE.Group {
  const opts: BuildBrainOptions =
    typeof lowPowerOrOptions === 'boolean'
      ? { lowPower: lowPowerOrOptions, showcaseMode: false }
      : lowPowerOrOptions;
  const detail = getBrainDetailConfig(Boolean(opts.lowPower));
  const root = new THREE.Group();
  root.name = 'ParkinsonsIntelligenceHumanBrain';

  const cortexMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    vertexColors: true,
    emissive: new THREE.Color('#0a3b57'),
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.05,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    transparent: true,
    opacity: opts.showcaseMode ? 0.76 : 0.66,
    depthWrite: false,
  });

  const leftGeo = createHemisphereGeometry(
    -1,
    detail.cortexWidthSegments,
    detail.cortexHeightSegments
  );
  const leftHemisphere = new THREE.Mesh(leftGeo, cortexMaterial);
  leftHemisphere.name = 'LeftCerebralHemisphere';
  root.add(leftHemisphere);

  const rightGeo = createHemisphereGeometry(
    1,
    detail.cortexWidthSegments,
    detail.cortexHeightSegments
  );
  const rightHemisphere = new THREE.Mesh(rightGeo, cortexMaterial);
  rightHemisphere.name = 'RightCerebralHemisphere';
  root.add(rightHemisphere);

  // Cerebellum with organic teal hue
  const cerebellumMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0f766e'),
    emissive: new THREE.Color('#064e3b'),
    emissiveIntensity: 0.4,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.35,
    transparent: true,
    opacity: 0.88,
  });
  const cerebellum = new THREE.Mesh(
    createCerebellumGeometry(detail.cerebellumSegments),
    cerebellumMat
  );
  cerebellum.name = 'region_cerebellum';
  cerebellum.userData = { regionId: 'cerebellum' };
  root.add(cerebellum);

  // Brainstem
  const brainstemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d4ed8'),
    emissive: new THREE.Color('#1e1b4b'),
    emissiveIntensity: 0.45,
    roughness: 0.36,
    metalness: 0.12,
    transparent: true,
    opacity: 0.9,
  });
  const brainstem = new THREE.Mesh(
    createBrainstemGeometry(detail.tubularSegments),
    brainstemMat
  );
  brainstem.name = 'region_brainstem';
  brainstem.userData = { regionId: 'brainstem' };
  root.add(brainstem);

  // Functional neural region hubs
  for (const region of BRAIN_REGIONS) {
    const regionGroup = new THREE.Group();
    regionGroup.name = `region_group_${region.id}`;
    regionGroup.userData = { regionId: region.id };

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(region.color),
      emissive: new THREE.Color(region.emissive),
      emissiveIntensity: opts.showcaseMode ? 1.8 : 1.0,
      roughness: 0.2,
      metalness: 0.12,
      transparent: true,
      opacity: opts.showcaseMode ? 0.92 : 0.72,
    });

    const offsets = getRegionClusterOffsets(region.id);
    offsets.forEach(([x, y, z], idx) => {
      const baseRadius = opts.showcaseMode
        ? region.id === 'basal_ganglia'
          ? 0.082
          : 0.056
        : region.id === 'basal_ganglia'
          ? 0.115
          : 0.105;
      const nodeMesh = new THREE.Mesh(new THREE.SphereGeometry(baseRadius, 20, 20), mat);
      nodeMesh.name = `region_${region.id}_${idx}`;
      nodeMesh.position.set(x, y, z);
      nodeMesh.userData = { regionId: region.id };
      regionGroup.add(nodeMesh);
    });

    root.add(regionGroup);
  }

  // Glowing neural pathway tubes
  const tractsGroup = new THREE.Group();
  tractsGroup.name = 'NeuralPathways';
  const pathways = buildNeuralPathwayCurves(detail.cortexSurfaceFibers);
  for (const path of pathways) {
    const tubeGeo = new THREE.TubeGeometry(
      path.curve,
      detail.tubularSegments,
      path.isCoreTract ? 0.012 : 0.0065,
      detail.radialSegments,
      false
    );
    const tubeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(path.color),
      emissive: new THREE.Color(path.color),
      emissiveIntensity: path.isCoreTract ? 1.8 : 1.0,
      roughness: 0.2,
      transparent: true,
      opacity: path.isCoreTract ? 0.9 : 0.52,
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.name = `pathway_${path.id}`;
    tractsGroup.add(tube);
  }
  root.add(tractsGroup);

  return root;
}
