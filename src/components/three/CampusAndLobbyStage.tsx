"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useLoader } from "@react-three/fiber";
import { MeshReflectorMaterial, useGLTF } from "@react-three/drei";

const TEMP_MAT4 = new THREE.Matrix4();

function setInstancePositions(
  mesh: THREE.InstancedMesh | null,
  positions: ReadonlyArray<readonly [number, number, number]>
) {
  if (!mesh) return;
  for (let i = 0; i < positions.length; i++) {
    const [x, y, z] = positions[i];
    TEMP_MAT4.makeTranslation(x, y, z);
    mesh.setMatrixAt(i, TEMP_MAT4);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

interface CampusAndLobbyStageProps {
  progressRef: React.MutableRefObject<number>;
  isMobile: boolean;
  visible: boolean;
}

/**
 * Loads the optimized GLB corporate campus model, mounts the original
 * Navistara Groups logo onto the exterior crown medallion, animates the
 * entrance glass doors, and renders the futuristic reflective interior lobby
 * with an upright, camera-facing Navistara emblem centerpiece.
 */
export function CampusAndLobbyStage({
  progressRef,
  isMobile,
  visible,
}: CampusAndLobbyStageProps) {
  const { scene } = useGLTF("/models/navistara-campus.glb");
  const logoTexture = useLoader(
    THREE.TextureLoader,
    "/images/navistara-logo.webp"
  );

  const doorLeftRef = useRef<THREE.Object3D | null>(null);
  const doorRightRef = useRef<THREE.Object3D | null>(null);
  const lobbyGroupRef = useRef<THREE.Group>(null);
  const lobbyEnclosureRef = useRef<THREE.Group>(null);
  const lobbyEmblemRef = useRef<THREE.Group>(null);
  const sunSphereRef = useRef<THREE.Mesh>(null);

  const trunkInstRef = useRef<THREE.InstancedMesh>(null);
  const canopyInstRef = useRef<THREE.InstancedMesh>(null);
  const backRibInnerRef = useRef<THREE.InstancedMesh>(null);
  const backRibOuterRef = useRef<THREE.InstancedMesh>(null);
  const sideFinGoldRef = useRef<THREE.InstancedMesh>(null);
  const sideFinBlueRef = useRef<THREE.InstancedMesh>(null);
  const ceilingCoveRef = useRef<THREE.InstancedMesh>(null);

  useMemo(() => {
    logoTexture.colorSpace = THREE.SRGBColorSpace;
    logoTexture.anisotropy = isMobile ? 2 : 8;
  }, [logoTexture, isMobile]);

  const { clonedCampus, sharedGlassMat, sharedWaterMat } = useMemo(() => {
    const clone = scene.clone(true);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#102958"),
      metalness: 0.25,
      roughness: 0.08,
      transmission: 0.42,
      thickness: 0.6,
      ior: 1.5,
      transparent: true,
      opacity: 0.82,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#071836"),
      metalness: 0.6,
      roughness: 0.05,
      clearcoat: 1.0,
    });

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = !isMobile;
        mesh.receiveShadow = !isMobile;

        if (mesh.name === "EntranceDoorLeft") {
          doorLeftRef.current = mesh;
        } else if (mesh.name === "EntranceDoorRight") {
          doorRightRef.current = mesh;
        }

        // Enhance glass meshes with shared physical reflections material
        if (
          mesh.name.includes("GlassTower") ||
          mesh.name === "SkyBridge" ||
          mesh.name.includes("EntranceDoor")
        ) {
          mesh.material = glassMat;
        } else if (mesh.name.includes("PlazaWater")) {
          mesh.material = waterMat;
        }
      }
    });
    return {
      clonedCampus: clone,
      sharedGlassMat: glassMat,
      sharedWaterMat: waterMat,
    };
  }, [scene, isMobile]);

  // Stylized landscaped garden foliage clusters & instanced lobby architecture
  const instancedData = useMemo(() => {
    const trees: Array<readonly [number, number, number]> = [
      [-11.8, 0.4, 4.5],
      [-12.6, 0.4, 0.8],
      [-11.5, 0.4, -4.2],
      [-13.0, 0.4, -7.8],
      [11.8, 0.4, 4.5],
      [12.6, 0.4, 0.8],
      [11.5, 0.4, -4.2],
      [13.0, 0.4, -7.8],
    ];
    const trunkPos = trees.map(([tx, ty, tz]) => [tx, ty + 0.75, tz] as const);
    const canopyPos = trees.map(([tx, ty, tz]) => [tx, ty + 1.9, tz] as const);

    const backInnerPos: Array<readonly [number, number, number]> = [];
    const backOuterPos: Array<readonly [number, number, number]> = [];
    for (let idx = 0; idx < 13; idx++) {
      const rx = -6.0 + idx * 1.0;
      if (Math.abs(rx) < 1.5) {
        backInnerPos.push([rx, 3.0, -6.6]);
      } else {
        backOuterPos.push([rx, 3.0, -6.6]);
      }
    }

    const sideGoldPos: Array<readonly [number, number, number]> = [];
    const sideBluePos: Array<readonly [number, number, number]> = [];
    const wallZs = [-5.5, -3.9, -2.3, -0.7, 0.9];
    ([-6.8, 6.8] as const).forEach((wx, sideIdx) => {
      const xPos = wx + (sideIdx === 0 ? 0.14 : -0.14);
      wallZs.forEach((wz, ribIdx) => {
        if (ribIdx % 2 === 0) {
          sideGoldPos.push([xPos, 3.0, wz]);
        } else {
          sideBluePos.push([xPos, 3.0, wz]);
        }
      });
    });

    const covePos = [-5.2, -3.2, -1.2, 0.8].map(
      (cz) => [0, 5.7, cz] as const
    );

    return {
      trunkPos,
      canopyPos,
      backInnerPos,
      backOuterPos,
      sideGoldPos,
      sideBluePos,
      covePos,
      trunkGeo: new THREE.CylinderGeometry(0.1, 0.14, 1.5, 8),
      trunkMat: new THREE.MeshStandardMaterial({ color: "#2c241d", roughness: 0.9 }),
      canopyGeo: new THREE.IcosahedronGeometry(0.92, 1),
      canopyMat: new THREE.MeshStandardMaterial({ color: "#184735", roughness: 0.82 }),
      backRibGeo: new THREE.BoxGeometry(0.04, 5.8, 0.05),
      backRibInnerMat: new THREE.MeshBasicMaterial({ color: "#c9a247", transparent: true, opacity: 0.14 }),
      backRibOuterMat: new THREE.MeshBasicMaterial({ color: "#c9a247", transparent: true, opacity: 0.34 }),
      sideRibGeo: new THREE.BoxGeometry(0.04, 5.6, 0.06),
      sideRibGoldMat: new THREE.MeshBasicMaterial({ color: "#D4AF37", transparent: true, opacity: 0.45 }),
      sideRibBlueMat: new THREE.MeshBasicMaterial({ color: "#397BFF", transparent: true, opacity: 0.45 }),
      coveGeo: new THREE.BoxGeometry(10.4, 0.05, 0.14),
      coveMat: new THREE.MeshBasicMaterial({ color: "#7aa8ff", transparent: true, opacity: 0.75 }),
    };
  }, []);

  useEffect(() => {
    setInstancePositions(trunkInstRef.current, instancedData.trunkPos);
    setInstancePositions(canopyInstRef.current, instancedData.canopyPos);
    setInstancePositions(backRibInnerRef.current, instancedData.backInnerPos);
    setInstancePositions(backRibOuterRef.current, instancedData.backOuterPos);
    setInstancePositions(sideFinGoldRef.current, instancedData.sideGoldPos);
    setInstancePositions(sideFinBlueRef.current, instancedData.sideBluePos);
    setInstancePositions(ceilingCoveRef.current, instancedData.covePos);
  }, [instancedData, visible]);

  // Dispose manually allocated materials & instanced geometries on unmount
  useEffect(() => {
    return () => {
      sharedGlassMat.dispose();
      sharedWaterMat.dispose();
      instancedData.trunkGeo.dispose();
      instancedData.trunkMat.dispose();
      instancedData.canopyGeo.dispose();
      instancedData.canopyMat.dispose();
      instancedData.backRibGeo.dispose();
      instancedData.backRibInnerMat.dispose();
      instancedData.backRibOuterMat.dispose();
      instancedData.sideRibGeo.dispose();
      instancedData.sideRibGoldMat.dispose();
      instancedData.sideRibBlueMat.dispose();
      instancedData.coveGeo.dispose();
      instancedData.coveMat.dispose();
    };
  }, [sharedGlassMat, sharedWaterMat, instancedData]);

  useFrame((state) => {
    if (!visible) return;
    const p = progressRef.current;

    // Sliding entrance glass doors open smoothly between p = 0.77 and p = 0.85
    const doorOpen = THREE.MathUtils.clamp((p - 0.77) / 0.08, 0, 1);
    const easedDoor = doorOpen * doorOpen * (3 - 2 * doorOpen);
    if (doorLeftRef.current) {
      doorLeftRef.current.position.x = -easedDoor * 1.75;
    }
    if (doorRightRef.current) {
      doorRightRef.current.position.x = easedDoor * 1.75;
    }

    // Upright, camera-facing levitation for lobby company logo centerpiece
    if (lobbyEmblemRef.current) {
      lobbyEmblemRef.current.position.y =
        3.62 + Math.sin(state.clock.elapsedTime * 1.3) * 0.05;
      lobbyEmblemRef.current.rotation.y =
        Math.sin(state.clock.elapsedTime * 0.6) * 0.02;
    }

    // Show architectural lobby enclosure as doors open; hide exterior sun sphere inside lobby
    if (lobbyEnclosureRef.current) {
      lobbyEnclosureRef.current.visible = p >= 0.78;
    }
    if (sunSphereRef.current) {
      sunSphereRef.current.visible = p < 0.86;
    }
  });

  if (!visible) return null;

  return (
    <group>
      {/* Sunrise sky dome & warm horizon lighting */}
      <ambientLight intensity={0.45} color="#9bc0ff" />
      <directionalLight
        position={[24, 14, 18]}
        intensity={2.4}
        color="#ffd7a3"
        castShadow={!isMobile}
      />
      <directionalLight
        position={[-16, 10, -14]}
        intensity={0.95}
        color="#397BFF"
      />
      <pointLight
        position={[0, 3.1, 3.8]}
        intensity={4.5}
        distance={16}
        color="#D4AF37"
      />

      {/* Sunrise horizon halo behind towers */}
      <mesh ref={sunSphereRef} position={[16, 12, -32]}>
        <sphereGeometry args={[5.5, 24, 24]} />
        <meshBasicMaterial color="#ffd089" transparent opacity={0.42} />
      </mesh>

      {/* Optimized GLB Architectural Campus */}
      <primitive object={clonedCampus} />

      {/* Original Navistara Groups Logo mounted on the exterior tower medallion */}
      <mesh position={[0, 19.8, 1.54]}>
        <circleGeometry args={[1.95, 48]} />
        <meshStandardMaterial
          map={logoTexture}
          roughness={0.25}
          metalness={0.35}
          emissive="#ffffff"
          emissiveMap={logoTexture}
          emissiveIntensity={0.35}
        />
      </mesh>

      {/* Landscaped Garden Canopy Trees (instanced for minimal draw calls) */}
      <instancedMesh
        ref={trunkInstRef}
        args={[
          instancedData.trunkGeo,
          instancedData.trunkMat,
          instancedData.trunkPos.length,
        ]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={canopyInstRef}
        args={[
          instancedData.canopyGeo,
          instancedData.canopyMat,
          instancedData.canopyPos.length,
        ]}
        frustumCulled={false}
      />

      {/* Futuristic Interior Corporate Lobby (inside podium/atrium z = 1 to -9) */}
      <group ref={lobbyGroupRef}>
        {/* Elegant Reflective Marble Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -2.5]}>
          <planeGeometry args={[18, 14]} />
          {isMobile ? (
            <meshStandardMaterial
              color="#0a1020"
              metalness={0.82}
              roughness={0.14}
            />
          ) : (
            <MeshReflectorMaterial
              blur={[300, 90]}
              resolution={512}
              mixBlur={0.9}
              mixStrength={36}
              roughness={0.18}
              depthScale={1.1}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.4}
              color="#0b1224"
              metalness={0.68}
              mirror={0.65}
            />
          )}
        </mesh>

        {/* Lobby Interior Lighting */}
        <pointLight
          position={[0, 4.2, -2.5]}
          intensity={14}
          distance={20}
          decay={1.6}
          color="#4d8dff"
        />
        <pointLight
          position={[0, 4.6, -3.4]}
          intensity={10}
          distance={16}
          decay={1.6}
          color="#ffd28a"
        />
        <pointLight
          position={[-4.5, 3.2, -3.5]}
          intensity={8}
          distance={14}
          decay={1.6}
          color="#397BFF"
        />
        <pointLight
          position={[4.5, 3.2, -3.5]}
          intensity={8}
          distance={14}
          decay={1.6}
          color="#D4AF37"
        />

        {/* Architectural Lobby Enclosure (Walls, Ceiling Coves, Gold Ribs, Halo) */}
        <group ref={lobbyEnclosureRef} visible={false}>
          {/* Back architectural feature wall */}
          <mesh position={[0, 3.0, -6.75]}>
            <boxGeometry args={[14.8, 6.2, 0.25]} />
            <meshStandardMaterial
              color="#0b1428"
              metalness={0.55}
              roughness={0.38}
            />
          </mesh>

          {/* Vertical brushed-gold architectural ribs on back wall (instanced) */}
          <instancedMesh
            ref={backRibInnerRef}
            args={[
              instancedData.backRibGeo,
              instancedData.backRibInnerMat,
              instancedData.backInnerPos.length,
            ]}
            frustumCulled={false}
          />
          <instancedMesh
            ref={backRibOuterRef}
            args={[
              instancedData.backRibGeo,
              instancedData.backRibOuterMat,
              instancedData.backOuterPos.length,
            ]}
            frustumCulled={false}
          />

          {/* Subtle radial backdrop glow behind logo */}
          <mesh position={[0, 3.62, -6.58]}>
            <circleGeometry args={[3.2, 64]} />
            <meshBasicMaterial
              color="#142b5c"
              transparent
              opacity={0.42}
            />
          </mesh>

          {/* Concentric Gold & Electric-Blue Architectural Halo Rings */}
          <mesh position={[0, 3.62, -6.54]}>
            <ringGeometry args={[1.48, 1.51, 96]} />
            <meshBasicMaterial color="#D4AF37" transparent opacity={0.55} />
          </mesh>
          <mesh position={[0, 3.62, -6.52]}>
            <ringGeometry args={[1.92, 1.94, 96]} />
            <meshBasicMaterial color="#397BFF" transparent opacity={0.38} />
          </mesh>

          {/* Side lobby walls with illuminated architectural fins */}
          {([-6.8, 6.8] as const).map((wx) => (
            <mesh key={`lobby-wall-${wx}`} position={[wx, 3.0, -2.2]}>
              <boxGeometry args={[0.25, 6.2, 9.5]} />
              <meshStandardMaterial
                color="#091122"
                metalness={0.58}
                roughness={0.4}
              />
            </mesh>
          ))}
          <instancedMesh
            ref={sideFinGoldRef}
            args={[
              instancedData.sideRibGeo,
              instancedData.sideRibGoldMat,
              instancedData.sideGoldPos.length,
            ]}
            frustumCulled={false}
          />
          <instancedMesh
            ref={sideFinBlueRef}
            args={[
              instancedData.sideRibGeo,
              instancedData.sideRibBlueMat,
              instancedData.sideBluePos.length,
            ]}
            frustumCulled={false}
          />

          {/* Lobby ceiling & recessed light coves */}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 5.75, -2.2]}>
            <planeGeometry args={[14.2, 9.5]} />
            <meshStandardMaterial
              color="#060b16"
              metalness={0.6}
              roughness={0.45}
            />
          </mesh>
          <instancedMesh
            ref={ceilingCoveRef}
            args={[
              instancedData.coveGeo,
              instancedData.coveMat,
              instancedData.covePos.length,
            ]}
            frustumCulled={false}
          />

          {/* Sleek low architectural reception plinth */}
          <mesh position={[0, 0.42, -5.6]}>
            <boxGeometry args={[5.8, 0.84, 1.1]} />
            <meshStandardMaterial
              color="#0d1526"
              metalness={0.75}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.85, -5.6]}>
            <boxGeometry args={[5.95, 0.04, 1.2]} />
            <meshBasicMaterial color="#D4AF37" transparent opacity={0.75} />
          </mesh>

          {/* Upright, Camera-Facing Lobby Company Logo Centerpiece */}
          <group ref={lobbyEmblemRef} position={[0, 3.62, -5.8]}>
            {/* Front-facing original logo */}
            <mesh position={[0, 0, 0.06]}>
              <circleGeometry args={[1.0, 64]} />
              <meshStandardMaterial
                map={logoTexture}
                metalness={0.12}
                roughness={0.58}
                emissive="#ffffff"
                emissiveMap={logoTexture}
                emissiveIntensity={0.55}
              />
            </mesh>
            {/* Metallic dark backing disc rotated upright */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[1.04, 1.04, 0.09, 64]} />
              <meshStandardMaterial
                color="#0b101d"
                metalness={0.85}
                roughness={0.25}
              />
            </mesh>
            {/* Luxury gold bezel ring */}
            <mesh position={[0, 0, 0.04]}>
              <torusGeometry args={[1.04, 0.038, 20, 64]} />
              <meshStandardMaterial
                color="#D4AF37"
                metalness={0.92}
                roughness={0.2}
                emissive="#D4AF37"
                emissiveIntensity={0.22}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

useGLTF.preload("/models/navistara-campus.glb");
