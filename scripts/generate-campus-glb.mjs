import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";

/**
 * Generates an optimized, standards-compliant glTF 2.0 binary (.glb) model of
 * the conceptual Navistara Groups Corporate Campus.
 *
 * Named meshes let React Three Fiber apply physical glass, brushed gold,
 * illuminated marble, and animate the sliding entrance doors independently.
 */
function buildCampusParts() {
  const parts = [];

  const addBox = (name, w, h, d, [x, y, z], materialIndex, rotY = 0) => {
    const geom = new THREE.BoxGeometry(w, h, d);
    if (rotY !== 0) geom.rotateY(rotY);
    geom.translate(x, y, z);
    parts.push({ name, geom, materialIndex });
  };

  const addCylinder = (
    name,
    rt,
    rb,
    h,
    radialSegs,
    [x, y, z],
    materialIndex,
    rotX = 0
  ) => {
    const geom = new THREE.CylinderGeometry(rt, rb, h, radialSegs);
    if (rotX !== 0) geom.rotateX(rotX);
    geom.translate(x, y, z);
    parts.push({ name, geom, materialIndex });
  };

  // Material indices:
  // 0: Reflective Architectural Glass (#112854)
  // 1: Dark Titanium Structural Frame (#0b101d)
  // 2: Brushed Luxury Gold Accent (#d4af37)
  // 3: Illuminated Plaza Stone (#171c2b)
  // 4: Electric Blue Glass Fin Glow (#397bff)
  // 5: Landscaped Terrace Turf (#14382c)

  // Ground Plaza & Reflecting Basin
  addBox("PlazaDeck", 34, 0.4, 28, [0, -0.2, 0], 3);
  addBox("PlazaWaterLeft", 7.5, 0.08, 12, [-9.5, 0.04, 7.5], 0);
  addBox("PlazaWaterRight", 7.5, 0.08, 12, [9.5, 0.04, 7.5], 0);

  // Landscaped Gardens (Stepped Terraces)
  addBox("GardenTerraceLeft", 6.8, 0.35, 16, [-12.5, 0.18, -1.5], 5);
  addBox("GardenTerraceRight", 6.8, 0.35, 16, [12.5, 0.18, -1.5], 5);
  addBox("GardenPlanterFrontL", 4.5, 0.45, 2.2, [-8.5, 0.22, 11.5], 5);
  addBox("GardenPlanterFrontR", 4.5, 0.45, 2.2, [8.5, 0.22, 11.5], 5);

  // Podium & Illuminated Entrance Canopy
  addBox("PodiumWingLeft", 6.4, 2.8, 11, [-6.6, 1.4, -2.5], 1);
  addBox("PodiumWingRight", 6.4, 2.8, 11, [6.6, 1.4, -2.5], 1);
  addBox("EntranceCanopy", 9.6, 0.32, 4.6, [0, 3.6, 4.2], 1);
  addBox("EntranceCanopyTrim", 9.8, 0.12, 4.8, [0, 3.78, 4.2], 2);

  // Entrance Glass Doors (animated in R3F) & Open Portal Frame
  addBox("EntranceDoorLeft", 1.9, 3.2, 0.14, [-0.96, 1.6, 3.4], 0);
  addBox("EntranceDoorRight", 1.9, 3.2, 0.14, [0.96, 1.6, 3.4], 0);
  addBox("EntranceFrameLeft", 0.35, 3.6, 0.32, [-2.12, 1.8, 3.35], 2);
  addBox("EntranceFrameRight", 0.35, 3.6, 0.32, [2.12, 1.8, 3.35], 2);
  addBox("EntranceFrameTop", 4.6, 0.28, 0.32, [0, 3.48, 3.35], 2);

  // Twin Sculpted Glass Towers + Elevated Central Atrium Spine (open lobby below y = 4.9)
  addBox("AtriumCore", 4.6, 14.6, 6.2, [0, 12.2, -2.6], 1);
  addBox("GlassTowerLeft", 4.2, 22.0, 6.8, [-4.3, 11.0, -2.2], 0, 0.08);
  addBox("GlassTowerRight", 4.2, 25.2, 6.8, [4.3, 12.6, -2.4], 0, -0.08);

  // Sky Bridge & Cantilevered Observation Deck
  addBox("SkyBridge", 8.8, 1.2, 4.2, [0, 14.5, -2.2], 0);
  addBox("SkyBridgeGoldTrim", 9.0, 0.14, 4.4, [0, 15.15, -2.2], 2);

  // Vertical Electric-Blue Architectural Fins
  for (let i = -3; i <= 3; i += 2) {
    addBox(`TowerFinL_${i}`, 0.12, 21.6, 0.35, [-3.4 + i * 0.55, 10.9, 1.32], 4);
    addBox(`TowerFinR_${i}`, 0.12, 24.8, 0.35, [3.4 + i * 0.55, 12.5, 1.12], 4);
  }

  // Crown & Exterior Logo Medallion Mount
  addBox("TowerCrownSpire", 1.2, 4.2, 1.2, [3.4, 27.1, -2.4], 2);
  addCylinder("LogoMedallionDisc", 2.1, 2.1, 0.28, 36, [0, 19.8, 1.35], 2, Math.PI / 2);

  // Perimeter Light Pylons
  for (const px of [-5.2, 5.2]) {
    for (const pz of [6.5, 10.5]) {
      addBox(`Pylon_${px}_${pz}`, 0.18, 2.4, 0.18, [px, 1.2, pz], 4);
    }
  }

  return parts;
}

function buildGlb(parts) {
  const materials = [
    {
      name: "ArchitecturalGlass",
      pbrMetallicRoughness: {
        baseColorFactor: [0.08, 0.2, 0.44, 0.78],
        metallicFactor: 0.25,
        roughnessFactor: 0.08,
      },
      alphaMode: "BLEND",
    },
    {
      name: "DarkTitanium",
      pbrMetallicRoughness: {
        baseColorFactor: [0.04, 0.06, 0.11, 1.0],
        metallicFactor: 0.85,
        roughnessFactor: 0.28,
      },
    },
    {
      name: "LuxuryGold",
      pbrMetallicRoughness: {
        baseColorFactor: [0.83, 0.69, 0.22, 1.0],
        metallicFactor: 0.92,
        roughnessFactor: 0.22,
      },
      emissiveFactor: [0.18, 0.14, 0.03],
    },
    {
      name: "PlazaStone",
      pbrMetallicRoughness: {
        baseColorFactor: [0.09, 0.11, 0.17, 1.0],
        metallicFactor: 0.15,
        roughnessFactor: 0.42,
      },
    },
    {
      name: "ElectricFin",
      pbrMetallicRoughness: {
        baseColorFactor: [0.22, 0.48, 1.0, 1.0],
        metallicFactor: 0.2,
        roughnessFactor: 0.2,
      },
      emissiveFactor: [0.22, 0.48, 1.0],
    },
    {
      name: "LandscapedGarden",
      pbrMetallicRoughness: {
        baseColorFactor: [0.07, 0.24, 0.18, 1.0],
        metallicFactor: 0.02,
        roughnessFactor: 0.88,
      },
    },
  ];

  const chunks = [];
  const bufferViews = [];
  const accessors = [];
  const meshes = [];
  const nodes = [];
  let byteOffset = 0;

  const pushTyped = (typedArray, target) => {
    const raw = Buffer.from(
      typedArray.buffer,
      typedArray.byteOffset,
      typedArray.byteLength
    );
    const pad = (4 - (raw.length % 4)) % 4;
    const padded = pad ? Buffer.concat([raw, Buffer.alloc(pad)]) : raw;
    const bvIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: raw.length,
      target,
    });
    chunks.push(padded);
    byteOffset += padded.length;
    return bvIndex;
  };

  for (let i = 0; i < parts.length; i++) {
    const { name, geom, materialIndex } = parts[i];
    const pos = geom.getAttribute("position");
    const norm = geom.getAttribute("normal");
    const uv = geom.getAttribute("uv");
    const idx = geom.getIndex();

    const posArr = new Float32Array(pos.array);
    const normArr = new Float32Array(norm.array);
    const uvArr = new Float32Array(uv.array);
    const idxArr = new Uint16Array(idx.array);

    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < posArr.length; k += 3) {
      for (let c = 0; c < 3; c++) {
        if (posArr[k + c] < min[c]) min[c] = posArr[k + c];
        if (posArr[k + c] > max[c]) max[c] = posArr[k + c];
      }
    }

    const posBv = pushTyped(posArr, 34962);
    const normBv = pushTyped(normArr, 34962);
    const uvBv = pushTyped(uvArr, 34962);
    const idxBv = pushTyped(idxArr, 34963);

    const posAcc = accessors.length;
    accessors.push({
      bufferView: posBv,
      componentType: 5126,
      count: pos.count,
      type: "VEC3",
      min,
      max,
    });

    const normAcc = accessors.length;
    accessors.push({
      bufferView: normBv,
      componentType: 5126,
      count: norm.count,
      type: "VEC3",
    });

    const uvAcc = accessors.length;
    accessors.push({
      bufferView: uvBv,
      componentType: 5126,
      count: uv.count,
      type: "VEC2",
    });

    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxBv,
      componentType: 5123,
      count: idxArr.length,
      type: "SCALAR",
    });

    const meshIndex = meshes.length;
    meshes.push({
      name,
      primitives: [
        {
          attributes: {
            POSITION: posAcc,
            NORMAL: normAcc,
            TEXCOORD_0: uvAcc,
          },
          indices: idxAcc,
          material: materialIndex,
        },
      ],
    });

    nodes.push({ name, mesh: meshIndex });
  }

  const binBuffer = Buffer.concat(chunks);
  const gltf = {
    asset: {
      version: "2.0",
      generator: "Navistara Groups Procedural GLB Builder",
    },
    scene: 0,
    scenes: [{ name: "NavistaraCampus", nodes: nodes.map((_, idx) => idx) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuffer.length }],
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad) {
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  }

  const totalLength = 12 + 8 + jsonBuf.length + 8 + binBuffer.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuffer.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuffer]);
}

const outPath = path.join(process.cwd(), "public/models/navistara-campus.glb");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const glb = buildGlb(buildCampusParts());
fs.writeFileSync(outPath, glb);
console.log(`Generated ${outPath} (${(glb.length / 1024).toFixed(1)} KB)`);
