import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollState } from '../utils/scrollState.ts';

export const SatelliteScene: React.FC = () => {
  const satelliteGroupRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);
  const centralStatusRingRef = useRef<THREE.Mesh>(null);
  const thrusterPlumeRef = useRef<THREE.Group>(null);

  // Material definitions
  const coreMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#1A1F29',
    metalness: 0.6,
    roughness: 0.5,
  }), []);

  const guardPanelMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#0B0F14',
    metalness: 0.15,
    roughness: 0.8,
  }), []);

  const metalFramesMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#2C3440',
    metalness: 0.85,
    roughness: 0.2,
  }), []);

  const solarWingMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#05070c',
    metalness: 0.95,
    roughness: 0.05,
  }), []);

  const wireframeHighlightMaterial = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#0055ff',
    wireframe: true,
    transparent: true,
    opacity: 0.4,
  }), []);

  const statusLedMaterial = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#00f5ff',
  }), []);

  const xenonPlumeMaterial = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#0077ff',
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
  }), []);

  useFrame((state) => {
    // 1. Lerp scroll state target into current
    scrollState.current = THREE.MathUtils.lerp(scrollState.current, scrollState.target, 0.08);
    const scroll = scrollState.current;
    const isMobile = window.innerWidth < 768;
    const elapsed = state.clock.getElapsedTime();

    // 2. Trajectory: diagonal path from left-top to right-bottom, with a slow majestic horizontal sway
    const baseX = THREE.MathUtils.lerp(isMobile ? -1.0 : -2.0, isMobile ? 0.8 : 1.0, scroll);
    const swayAmplitude = THREE.MathUtils.lerp(isMobile ? 0.4 : 1.0, isMobile ? 1.2 : 2.6, scroll);
    const timeSway = Math.sin(elapsed * 0.15) * swayAmplitude;
    const targetX = baseX + timeSway;

    const targetY = THREE.MathUtils.lerp(isMobile ? 0.35 : 0.6, isMobile ? -0.35 : -0.6, scroll) + Math.cos(scroll * Math.PI) * (isMobile ? 0.08 : 0.15);
    const targetZ = THREE.MathUtils.lerp(0.0, -1.2, scroll);

    // 3. Size Scale: slightly scale down as scroll increases, but scaled up a bit more
    const targetScale = THREE.MathUtils.lerp(isMobile ? 1.15 : 1.65, isMobile ? 0.85 : 1.2, scroll);

    // 4. Parallax mouse offset
    const parallaxX = state.pointer.x * (isMobile ? 0.12 : 0.35);
    const parallaxY = state.pointer.y * (isMobile ? 0.12 : 0.35);

    // 5. Sinusoidal drift wobble
    const driftX = Math.sin(elapsed * 0.9) * 0.04;
    const driftY = Math.cos(elapsed * 0.7) * 0.04;
    const driftZ = Math.sin(elapsed * 0.5) * 0.03;

    // 6. Update position
    if (satelliteGroupRef.current) {
      satelliteGroupRef.current.position.set(
        targetX + parallaxX + driftX,
        targetY + parallaxY + driftY,
        targetZ + driftZ
      );

      // Rotate: barrel-roll clockwise + constant slow orbit spin + scroll-based tilt
      satelliteGroupRef.current.rotation.x = THREE.MathUtils.lerp(0.3, 0.8, scroll) + Math.sin(elapsed * 0.2) * 0.05;
      satelliteGroupRef.current.rotation.y = elapsed * 0.06 + THREE.MathUtils.lerp(-0.5, 0.5, scroll);
      satelliteGroupRef.current.rotation.z = -scroll * Math.PI * 2.0;

      satelliteGroupRef.current.scale.setScalar(targetScale);
    }

    // 7. Z-axis flutter on solar panels (simulating solar wind friction)
    const flutterL = Math.sin(elapsed * 3.5) * 0.03;
    const flutterR = Math.cos(elapsed * 3.5) * 0.03;
    if (leftWingRef.current) {
      leftWingRef.current.rotation.z = flutterL;
    }
    if (rightWingRef.current) {
      rightWingRef.current.rotation.z = flutterR;
    }

    // 8. Pulsing Xenon-blue operational plume
    if (centralStatusRingRef.current) {
      const ringMat = centralStatusRingRef.current.material as THREE.MeshStandardMaterial;
      ringMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 5.0) * 0.6;
    }
    if (thrusterPlumeRef.current) {
      thrusterPlumeRef.current.scale.setScalar(1.0 + Math.sin(elapsed * 8.0) * 0.25);
      xenonPlumeMaterial.opacity = 0.3 + Math.sin(elapsed * 8.0) * 0.15;
    }
  });

  return (
    <group ref={satelliteGroupRef}>
      {/* 1. Main Core - Cylindrical Body */}
      <mesh material={coreMaterial}>
        <cylinderGeometry args={[0.32, 0.32, 1.3, 24]} />
      </mesh>

      {/* Titanium Caps (Ends) */}
      <mesh position={[0, 0.65, 0]} material={metalFramesMaterial}>
        <cylinderGeometry args={[0.33, 0.33, 0.08, 24]} />
      </mesh>
      <mesh position={[0, -0.65, 0]} material={metalFramesMaterial}>
        <cylinderGeometry args={[0.33, 0.33, 0.08, 24]} />
      </mesh>

      {/* 2. Core Guard Panels (Matte black carbon shield wraps) */}
      <mesh position={[0, 0, 0.33]} material={guardPanelMaterial}>
        <boxGeometry args={[0.4, 1.0, 0.08]} />
      </mesh>
      <mesh position={[0, 0, -0.33]} material={guardPanelMaterial}>
        <boxGeometry args={[0.4, 1.0, 0.08]} />
      </mesh>

      {/* 3. Central glowing status ring */}
      <mesh ref={centralStatusRingRef} position={[0, 0, 0]}>
        <torusGeometry args={[0.335, 0.02, 12, 32]} />
        <meshStandardMaterial
          color="#00a8ff"
          emissive="#0055ff"
          emissiveIntensity={1.8}
          roughness={0.1}
        />
      </mesh>

      {/* 4. Left Solar Wing Group */}
      <group ref={leftWingRef} position={[-0.35, 0, 0]}>
        {/* Connection Boom */}
        <mesh position={[-0.2, 0, 0]} material={metalFramesMaterial}>
          <cylinderGeometry args={[0.04, 0.04, 0.4]} />
        </mesh>
        <mesh position={[-0.2, 0, 0]} material={metalFramesMaterial} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.4]} />
        </mesh>
        
        {/* Main Panel */}
        <group position={[-0.8, 0, 0]}>
          <mesh material={solarWingMaterial}>
            <boxGeometry args={[0.8, 0.02, 0.5]} />
          </mesh>
          {/* Edge glowing wireframe */}
          <mesh material={wireframeHighlightMaterial}>
            <boxGeometry args={[0.805, 0.025, 0.505]} />
          </mesh>
        </group>
      </group>

      {/* 5. Right Solar Wing Group */}
      <group ref={rightWingRef} position={[0.35, 0, 0]}>
        {/* Connection Boom */}
        <mesh position={[0.2, 0, 0]} material={metalFramesMaterial}>
          <cylinderGeometry args={[0.04, 0.04, 0.4]} />
        </mesh>
        <mesh position={[0.2, 0, 0]} material={metalFramesMaterial} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.4]} />
        </mesh>

        {/* Main Panel */}
        <group position={[0.8, 0, 0]}>
          <mesh material={solarWingMaterial}>
            <boxGeometry args={[0.8, 0.02, 0.5]} />
          </mesh>
          {/* Edge glowing wireframe */}
          <mesh material={wireframeHighlightMaterial}>
            <boxGeometry args={[0.805, 0.025, 0.505]} />
          </mesh>
        </group>
      </group>

      {/* 6. Advanced Payloads */}
      {/* High-gain Telemetry Dish at the top */}
      <group position={[0, 0.75, 0]}>
        {/* Mount rod */}
        <mesh position={[0, 0.15, 0]} material={metalFramesMaterial}>
          <cylinderGeometry args={[0.03, 0.03, 0.3]} />
        </mesh>
        {/* Parabolic reflector dish */}
        <mesh position={[0, 0.3, 0]} material={coreMaterial} rotation={[Math.PI / 6, 0, 0]}>
          <coneGeometry args={[0.26, 0.12, 24, 1, true]} />
        </mesh>
        {/* Cyan feed link emitter tip */}
        <mesh position={[0, 0.38, -0.05]} material={statusLedMaterial}>
          <sphereGeometry args={[0.03, 8, 8]} />
        </mesh>
      </group>

      {/* Science Instrument Boom & Lens at side */}
      <group position={[0, -0.3, 0.35]}>
        {/* Boom extending outward */}
        <mesh position={[0, 0, 0.15]} material={metalFramesMaterial} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.3]} />
        </mesh>
        {/* Sensor Housing */}
        <mesh position={[0, 0, 0.3]} material={guardPanelMaterial}>
          <boxGeometry args={[0.15, 0.15, 0.15]} />
        </mesh>
        {/* Active Cyan Lens */}
        <mesh position={[0, 0, 0.38]} material={statusLedMaterial} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.02, 12]} />
        </mesh>
      </group>

      {/* 7. Base Thrusters and Xenon Plumes */}
      <group position={[0, -0.73, 0]}>
        {/* Nozzles */}
        <mesh position={[-0.15, 0, 0]} material={metalFramesMaterial}>
          <coneGeometry args={[0.06, 0.12, 12]} />
        </mesh>
        <mesh position={[0.15, 0, 0]} material={metalFramesMaterial}>
          <coneGeometry args={[0.06, 0.12, 12]} />
        </mesh>

        {/* Xenon Plumes (glowing transparent) */}
        <group ref={thrusterPlumeRef} position={[0, -0.15, 0]}>
          <mesh position={[-0.15, 0, 0]} material={xenonPlumeMaterial}>
            <sphereGeometry args={[0.08, 16, 16]} />
          </mesh>
          <mesh position={[0.15, 0, 0]} material={xenonPlumeMaterial}>
            <sphereGeometry args={[0.08, 16, 16]} />
          </mesh>
        </group>
      </group>

      {/* 8. Structural LED Lights */}
      <mesh position={[0.32, 0.5, 0.2]} material={statusLedMaterial}>
        <sphereGeometry args={[0.018, 8, 8]} />
      </mesh>
      <mesh position={[-0.32, 0.5, -0.2]} material={statusLedMaterial}>
        <sphereGeometry args={[0.018, 8, 8]} />
      </mesh>
      <mesh position={[0.32, -0.5, -0.2]} material={statusLedMaterial}>
        <sphereGeometry args={[0.018, 8, 8]} />
      </mesh>
      <mesh position={[-0.32, -0.5, 0.2]} material={statusLedMaterial}>
        <sphereGeometry args={[0.018, 8, 8]} />
      </mesh>
    </group>
  );
};
