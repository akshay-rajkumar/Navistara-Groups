"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useLoader } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { COMPANY_CONFIG } from "@/config/company";

/**
 * Converts geographic latitude / longitude (degrees) to Cartesian coordinates
 * matching Three.js SphereGeometry equirectangular UV projection.
 */
export function latLonToVector3(
  lat: number,
  lon: number,
  radius: number
): THREE.Vector3 {
  const phi = ((lon + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) * Math.PI) / 180;
  const x = -radius * Math.cos(phi) * Math.sin(theta);
  const y = radius * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

const EARTH_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vPositionWorld = worldPosition.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const EARTH_FRAGMENT_SHADER = `
  uniform sampler2D uDayTexture;
  uniform sampler2D uNightTexture;
  uniform sampler2D uSpecularTexture;
  uniform vec3 uSunDirection;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;

  void main() {
    vec3 normal = normalize(vNormalWorld);
    vec3 sunDir = normalize(uSunDirection);
    vec3 viewDir = normalize(cameraPosition - vPositionWorld);

    float sunDot = dot(normal, sunDir);
    float dayMix = smoothstep(-0.18, 0.28, sunDot);
    float twilightBand = smoothstep(-0.22, 0.02, sunDot) * (1.0 - smoothstep(0.02, 0.25, sunDot));

    vec3 dayColor = texture2D(uDayTexture, vUv).rgb;
    vec3 nightColor = texture2D(uNightTexture, vUv).rgb;
    float specMask = texture2D(uSpecularTexture, vUv).r;

    // Diffuse lighting on sunlit hemisphere
    float diffuse = max(sunDot, 0.0);
    vec3 litDay = dayColor * (0.14 + diffuse * 1.18);

    // Ocean specular reflection
    vec3 halfVec = normalize(sunDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 42.0) * specMask * 0.55 * diffuse;

    // Warm golden city lights strictly on night side
    vec3 nightLights = nightColor * vec3(1.18, 0.96, 0.62) * (1.0 - dayMix) * 1.35;

    // Subtle atmospheric Rayleigh scattering near terminator and rim
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.4);
    vec3 atmosphereRim = vec3(0.22, 0.48, 1.0) * fresnel * (0.35 + 0.65 * dayMix);
    vec3 terminatorTint = vec3(0.83, 0.52, 0.22) * twilightBand * 0.14;

    vec3 finalColor = mix(nightLights, litDay, dayMix) + vec3(spec) + atmosphereRim + terminatorTint;
    gl_FragColor = vec4(finalColor, uOpacity);
  }
`;

const ATMOSPHERE_VERTEX_SHADER = `
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vPositionWorld = worldPosition.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const ATMOSPHERE_FRAGMENT_SHADER = `
  uniform vec3 uSunDirection;
  uniform float uOpacity;

  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;

  void main() {
    vec3 normal = normalize(vNormalWorld);
    vec3 viewDir = normalize(cameraPosition - vPositionWorld);
    float rim = pow(0.65 - dot(normal, viewDir), 3.2);
    float sunFactor = smoothstep(-0.35, 0.6, dot(-normal, normalize(uSunDirection)));
    vec3 glow = mix(vec3(0.14, 0.34, 0.85), vec3(0.32, 0.64, 1.0), sunFactor);
    gl_FragColor = vec4(glow, clamp(rim * 0.85, 0.0, 0.85) * uOpacity);
  }
`;

interface EarthStageProps {
  progressRef: React.MutableRefObject<number>;
  isMobile: boolean;
  visible: boolean;
  activeMarkerId?: string | null;
}

export function EarthStage({
  progressRef,
  isMobile,
  visible,
  activeMarkerId = null,
}: EarthStageProps) {
  const earthGroupRef = useRef<THREE.Group>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const cloudsMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const starsRef = useRef<THREE.Points>(null);

  const [dayTex, nightTex, cloudsTex, specTex] = useLoader(THREE.TextureLoader, [
    "/textures/earth-day.webp",
    "/textures/earth-night.webp",
    "/textures/earth-clouds.webp",
    "/textures/earth-specular.webp",
  ]);

  // Configure textures cleanly
  useMemo(() => {
    dayTex.colorSpace = THREE.SRGBColorSpace;
    nightTex.colorSpace = THREE.SRGBColorSpace;
    cloudsTex.colorSpace = THREE.SRGBColorSpace;
    [dayTex, nightTex, cloudsTex, specTex].forEach((t) => {
      t.anisotropy = isMobile ? 2 : 8;
    });
  }, [dayTex, nightTex, cloudsTex, specTex, isMobile]);

  // Shared geometries & materials for location markers to minimize allocations/draw state
  const markerAssets = useMemo(() => {
    return {
      targetGeo: new THREE.SphereGeometry(0.018, 12, 12),
      defaultGeo: new THREE.SphereGeometry(0.013, 12, 12),
      targetMat: new THREE.MeshBasicMaterial({ color: "#D4AF37" }),
      defaultMat: new THREE.MeshBasicMaterial({ color: "#397BFF" }),
    };
  }, []);

  const sunDirection = useMemo(
    () => new THREE.Vector3(4.5, 3.2, -6.8).normalize(),
    []
  );

  const earthUniforms = useMemo(
    () => ({
      uDayTexture: { value: dayTex },
      uNightTexture: { value: nightTex },
      uSpecularTexture: { value: specTex },
      uSunDirection: { value: sunDirection },
      uOpacity: { value: 1.0 },
    }),
    [dayTex, nightTex, specTex, sunDirection]
  );

  const atmosphereUniforms = useMemo(
    () => ({
      uSunDirection: { value: sunDirection },
      uOpacity: { value: 1.0 },
    }),
    [sunDirection]
  );

  // Starfield geometry
  const starGeometry = useMemo(() => {
    const count = isMobile ? 900 : 2600;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 38 + Math.random() * 55;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      const tint = 0.78 + Math.random() * 0.22;
      colors[i * 3] = tint;
      colors[i * 3 + 1] = tint;
      colors[i * 3 + 2] = Math.min(1, tint + 0.12);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [isMobile]);

  const markers = useMemo(
    () =>
      COMPANY_CONFIG.earthSequence.markers.map((m) => ({
        ...m,
        position: latLonToVector3(m.lat, m.lon, 2.02),
      })),
    []
  );

  // Release manually constructed GPU geometries & materials on unmount
  useEffect(() => {
    return () => {
      starGeometry.dispose();
      markerAssets.targetGeo.dispose();
      markerAssets.defaultGeo.dispose();
      markerAssets.targetMat.dispose();
      markerAssets.defaultMat.dispose();
    };
  }, [starGeometry, markerAssets]);

  useFrame((_, delta) => {
    if (!visible) return;
    const p = progressRef.current;

    // Gentle planet rotation only in opening space phase; stabilize rotation when zooming into India/Coimbatore
    const spinInfluence = THREE.MathUtils.clamp(1 - p / 0.16, 0, 1);
    if (earthGroupRef.current) {
      earthGroupRef.current.rotation.y += delta * 0.035 * spinInfluence;
      if (p > 0.02) {
        earthGroupRef.current.rotation.y = THREE.MathUtils.lerp(
          earthGroupRef.current.rotation.y,
          0,
          0.08
        );
      }
    }

    if (cloudsRef.current) {
      cloudsRef.current.rotation.y += delta * 0.012;
    }

    if (starsRef.current) {
      starsRef.current.rotation.y += delta * 0.004;
    }

    // Fade out Earth cleanly between p = 0.52 and p = 0.58 as clouds give way to Coimbatore campus
    const earthAlpha =
      p < 0.5 ? 1 : THREE.MathUtils.clamp(1 - (p - 0.5) / 0.08, 0, 1);
    earthUniforms.uOpacity.value = earthAlpha;
    atmosphereUniforms.uOpacity.value = earthAlpha;
    if (cloudsMatRef.current) {
      cloudsMatRef.current.opacity = earthAlpha * 0.42;
    }
  });

  return (
    <group visible={visible}>
      {/* Distant starfield */}
      <points ref={starsRef} geometry={starGeometry}>
        <pointsMaterial
          size={0.11}
          vertexColors
          transparent
          opacity={0.9}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Sunlight & lens halo */}
      <group position={[14, 10, -21]}>
        <mesh>
          <sphereGeometry args={[0.95, 24, 24]} />
          <meshBasicMaterial color="#fff3d6" />
        </mesh>
        <mesh>
          <sphereGeometry args={[2.3, 24, 24]} />
          <meshBasicMaterial
            color="#397BFF"
            transparent
            opacity={0.14}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Earth + Clouds + Atmosphere */}
      <group ref={earthGroupRef}>
        <mesh>
          <sphereGeometry args={[2.0, isMobile ? 48 : 96, isMobile ? 48 : 96]} />
          <shaderMaterial
            vertexShader={EARTH_VERTEX_SHADER}
            fragmentShader={EARTH_FRAGMENT_SHADER}
            uniforms={earthUniforms}
            transparent
          />
        </mesh>

        {/* Cloud Layer */}
        <mesh ref={cloudsRef}>
          <sphereGeometry
            args={[2.028, isMobile ? 40 : 72, isMobile ? 40 : 72]}
          />
          <meshStandardMaterial
            ref={cloudsMatRef}
            map={cloudsTex}
            transparent
            opacity={0.42}
            depthWrite={false}
            roughness={0.95}
          />
        </mesh>

        {/* Atmospheric Fresnel Halo */}
        <mesh>
          <sphereGeometry args={[2.14, 48, 48]} />
          <shaderMaterial
            vertexShader={ATMOSPHERE_VERTEX_SHADER}
            fragmentShader={ATMOSPHERE_FRAGMENT_SHADER}
            uniforms={atmosphereUniforms}
            side={THREE.BackSide}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Geographic Location Markers */}
        {markers.map((marker) => {
          const isTarget = marker.id === "coimbatore";
          return (
            <group key={marker.id} position={marker.position}>
              <mesh
                geometry={
                  isTarget ? markerAssets.targetGeo : markerAssets.defaultGeo
                }
                material={
                  isTarget ? markerAssets.targetMat : markerAssets.defaultMat
                }
              />
              {visible && activeMarkerId === marker.id && (
                <Html
                  position={[0, 0.04, 0]}
                  center
                  occlude={false}
                  style={{ pointerEvents: "none" }}
                >
                  <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-pure/20 bg-space/85 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-pure backdrop-blur-md shadow-lg">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isTarget ? "bg-gold" : "bg-electric"
                      }`}
                    />
                    <span>{marker.label.toUpperCase()}</span>
                  </div>
                </Html>
              )}
            </group>
          );
        })}
      </group>
    </group>
  );
}
