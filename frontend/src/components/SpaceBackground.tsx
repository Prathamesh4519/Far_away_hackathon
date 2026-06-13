import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const atmosphereShader = {
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    uniform vec3 color;
    uniform vec3 lightDirection;
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vViewPosition);
      
      // Fresnel effect: bright at the edges
      float intensity = pow(0.65 - dot(normal, viewDir), 2.2);
      intensity = max(0.0, intensity);
      
      // Light mask: glow only on the sun-lit side
      vec3 lightDir = normalize(lightDirection);
      float lightIntensity = max(0.0, dot(normal, lightDir));
      
      // Combine intensity and light mask
      float finalGlow = intensity * (0.25 + 0.75 * lightIntensity);
      
      gl_FragColor = vec4(color, finalGlow * 0.42);
    }
  `
};

export const SpaceBackground: React.FC = () => {
  const primaryStarsRef = useRef<THREE.Points>(null);
  const twinklingStarsRef = useRef<THREE.Points>(null);
  const dustRef = useRef<THREE.Points>(null);
  const aurorasRef = useRef<THREE.LineSegments>(null);
  const shootingStarRef = useRef<THREE.Mesh>(null);
  const earthGroupRef = useRef<THREE.Group>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);

  // 1. Generate Primary Starfield (13,000 stars)
  const primaryStars = useMemo(() => {
    const count = 13000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Distribute randomly in a large sphere
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 80 + Math.random() * 120; // far away

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      // White/blue stars
      const isBlue = Math.random() > 0.8;
      colors[i * 3] = 0.9 + Math.random() * 0.1;
      colors[i * 3 + 1] = 0.9 + Math.random() * 0.1;
      colors[i * 3 + 2] = isBlue ? 1.0 : 0.9 + Math.random() * 0.1;

      sizes[i] = 0.1 + Math.random() * 0.3;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  // 2. Generate Twinkling Starfield (8,000 stars)
  const twinklingStars = useMemo(() => {
    const count = 8000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 50 + Math.random() * 100;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      const isWarm = Math.random() > 0.85;
      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = isWarm ? 0.8 + Math.random() * 0.2 : 0.9 + Math.random() * 0.1;
      colors[i * 3 + 2] = isWarm ? 0.5 : 0.9 + Math.random() * 0.1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  // 3. Cosmic Dust (500 slow-drifting particles)
  const [dustGeometry, dustParticles] = useMemo(() => {
    const count = 500;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities: { x: number; y: number; z: number }[] = [];

    const dustColors = [
      new THREE.Color('#07111F'), // Indigo
      new THREE.Color('#0044cc'), // Deep blue
      new THREE.Color('#3b82f6'), // Electric blue
      new THREE.Color('#00f5ff'), // Cyan
    ];

    for (let i = 0; i < count; i++) {
      // Box range around scene
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 20;

      const col = dustColors[Math.floor(Math.random() * dustColors.length)];
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;

      velocities.push({
        x: (Math.random() - 0.5) * 0.01,
        y: (Math.random() - 0.5) * 0.006,
        z: (Math.random() - 0.5) * 0.008,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return [geo, velocities];
  }, []);

  // 3.5 Procedural Earth Textures
  const earthTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Fill ocean: deep space navy blue
    ctx.fillStyle = '#02050c';
    ctx.fillRect(0, 0, 1024, 512);

    // Draw grid lines on ocean for sci-fi look
    ctx.strokeStyle = 'rgba(0, 136, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 1024; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
    }
    for (let j = 0; j < 512; j += 32) {
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(1024, j);
      ctx.stroke();
    }

    // Draw continents
    ctx.fillStyle = '#0a1428'; // Land base
    ctx.strokeStyle = '#00bbff'; // Land border glow
    ctx.lineWidth = 2.0;

    const drawPolygon = (pts: number[][]) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      // Map coordinates to 1024x512
      ctx.moveTo(pts[0][0] * 0.5, pts[0][1] * 0.5);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i][0] * 0.5, pts[i][1] * 0.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    const continents = [
      // NA
      [[160, 120], [240, 80], [400, 60], [640, 60], [760, 100], [900, 80], [800, 200], [660, 220], [700, 300], [620, 360], [560, 480], [500, 480], [420, 560], [380, 520], [440, 400], [320, 380], [260, 240], [140, 200]],
      // Greenland
      [[840, 40], [960, 40], [920, 140], [820, 120]],
      // SA
      [[500, 580], [580, 580], [700, 640], [760, 720], [680, 900], [620, 960], [600, 960], [580, 840], [520, 700]],
      // Africa
      [[940, 460], [1040, 420], [1180, 420], [1240, 500], [1240, 560], [1160, 760], [1100, 820], [1060, 820], [1000, 620], [900, 560]],
      // Eurasia
      [[940, 400], [900, 340], [960, 260], [960, 200], [1060, 100], [1300, 80], [1600, 60], [1900, 80], [1920, 200], [1800, 260], [1760, 360], [1700, 420], [1580, 500], [1480, 440], [1380, 520], [1320, 440], [1180, 480], [1120, 400], [1040, 400]],
      // Japan
      [[1780, 240], [1820, 280], [1800, 320], [1760, 280]],
      // Australia
      [[1640, 700], [1760, 680], [1820, 740], [1780, 820], [1640, 800], [1600, 740]],
      // Antarctica
      [[0, 980], [2048, 980], [2048, 1024], [0, 1024]]
    ];

    continents.forEach(drawPolygon);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }, []);

  const cloudsTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, 1024, 512);
    // Draw soft radial gradients for realistic clouds
    for (let i = 0; i < 45; i++) {
      const x = Math.random() * 1024;
      const y = 80 + Math.random() * 352;
      const r = 40 + Math.random() * 100;
      
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
      
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }, []);

  // 4. Earth City Lights - aligned strictly to continent landmasses
  const cityLights = useMemo(() => {
    if (!earthTexture) return new THREE.BufferGeometry();
    const canvas = earthTexture.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.BufferGeometry();

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    const count = 1200;
    const positions = new Float32Array(count * 3);
    const radius = 10.04;
    let placed = 0;

    const isLand = (x: number, y: number) => {
      const idx = (Math.floor(y) * canvas.width + Math.floor(x)) * 4;
      // Land has red = 10 (#0a1428), border has blue = 255 (#00bbff).
      // Water has red = 2, green = 5, blue = 12 (#02050c).
      return data[idx] > 5 || data[idx + 1] > 100;
    };

    let attempts = 0;
    while (placed < count && attempts < 12000) {
      attempts++;
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      if (isLand(x, y)) {
        const lon = (x / canvas.width) * 2.0 * Math.PI;
        const lat = ((canvas.height - y) / canvas.height) * Math.PI - Math.PI / 2.0;

        const theta = lon;
        const phi = Math.PI / 2.0 - lat;

        positions[placed * 3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[placed * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[placed * 3 + 2] = radius * Math.cos(phi);
        placed++;
      }
    }

    // Hide unplaced
    for (let i = placed; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = -999;
      positions[i * 3 + 2] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [earthTexture]);

  // 5. Polar Auroras (北部オーロラ ribbon near northern limb)
  const auroraGeometry = useMemo(() => {
    const segments = 60;
    const positions: number[] = [];
    const colors: number[] = [];
    const radius = 10.15; // auroral altitude

    const colorStart = new THREE.Color('#00ff88'); // Green aurora
    const colorEnd = new THREE.Color('#0066ff');   // Blue tint

    for (let i = 0; i < segments; i++) {
      const angle1 = (i / segments) * Math.PI * 0.7 + Math.PI * 0.15; // arc around polar region
      const angle2 = ((i + 1) / segments) * Math.PI * 0.7 + Math.PI * 0.15;

      const lat = 65 * Math.PI / 180; // polar latitude

      const x1 = radius * Math.cos(lat) * Math.cos(angle1);
      const y1 = radius * Math.sin(lat);
      const z1 = radius * Math.cos(lat) * Math.sin(angle1);

      const x2 = radius * Math.cos(lat) * Math.cos(angle2);
      const y2 = radius * Math.sin(lat);
      const z2 = radius * Math.cos(lat) * Math.sin(angle2);

      // Segment points
      positions.push(x1, y1, z1, x2, y2, z2);

      const blend1 = i / segments;
      const blend2 = (i + 1) / segments;
      const c1 = new THREE.Color().lerpColors(colorStart, colorEnd, blend1);
      const c2 = new THREE.Color().lerpColors(colorStart, colorEnd, blend2);

      colors.push(c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }, []);

  // Shooting Star state
  let lastShootingStarTime = 0;
  let shootingStarActive = false;
  let shootingStarDir = new THREE.Vector3(1, -0.4, -0.2).normalize();

  useFrame((state) => {
    const elapsed = state.clock.getElapsedTime();

    // 1. Slow cosmic rotation for starfields
    if (primaryStarsRef.current) {
      primaryStarsRef.current.rotation.y = elapsed * 0.0007;
      primaryStarsRef.current.rotation.x = elapsed * 0.0003;
    }

    // 2. Twinkling stars animation (simulate via material point size oscillation)
    if (twinklingStarsRef.current) {
      const mat = twinklingStarsRef.current.material as THREE.PointsMaterial;
      mat.opacity = 0.4 + Math.sin(elapsed * 4.5) * 0.35;
      twinklingStarsRef.current.rotation.y = -elapsed * 0.0005;
    }

    // 3. Cosmic dust drifting
    if (dustRef.current) {
      const posAttr = dustRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const posArray = posAttr.array as Float32Array;
      for (let i = 0; i < dustParticles.length; i++) {
        posArray[i * 3] += dustParticles[i].x;
        posArray[i * 3 + 1] += dustParticles[i].y;
        posArray[i * 3 + 2] += dustParticles[i].z;

        // Wrap boundaries
        if (Math.abs(posArray[i * 3]) > 20) posArray[i * 3] *= -0.95;
        if (Math.abs(posArray[i * 3 + 1]) > 15) posArray[i * 3 + 1] *= -0.95;
        if (Math.abs(posArray[i * 3 + 2]) > 10) posArray[i * 3 + 2] *= -0.95;
      }
      posAttr.needsUpdate = true;
    }

    // 4. Northern auroras waving
    if (aurorasRef.current) {
      const posAttr = aurorasRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const posArray = posAttr.array as Float32Array;
      const segments = posArray.length / 6;

      for (let i = 0; i < segments; i++) {
        // Apply sinusoidal waves to auroral coordinates
        const wave = Math.sin(elapsed * 1.8 + i * 0.25) * 0.06;
        const waveCos = Math.cos(elapsed * 1.2 + i * 0.3) * 0.04;

        posArray[i * 6 + 1] = (10.15 * Math.sin(65 * Math.PI / 180)) + wave;
        posArray[i * 6 + 4] = (10.15 * Math.sin(65 * Math.PI / 180)) + wave;

        posArray[i * 6] += waveCos * 0.05;
        posArray[i * 6 + 3] += waveCos * 0.05;
      }
      posAttr.needsUpdate = true;
    }

    // 5. Shooting Star trigger and sweep
    if (shootingStarRef.current) {
      if (!shootingStarActive && elapsed - lastShootingStarTime > 5.0 && Math.random() > 0.4) {
        shootingStarActive = true;
        // Start position: offscreen top-left
        shootingStarRef.current.position.set(-18, 12, -15);
        shootingStarRef.current.visible = true;
      }

      if (shootingStarActive) {
        shootingStarRef.current.position.addScaledVector(shootingStarDir, 0.4);
        // Fade out
        const dist = shootingStarRef.current.position.x;
        if (dist > 18) {
          shootingStarActive = false;
          shootingStarRef.current.visible = false;
          lastShootingStarTime = elapsed;
        }
      }
    }

    // 6. Slow Earth group rotation and cloud drift
    if (earthGroupRef.current) {
      earthGroupRef.current.rotation.y = elapsed * 0.002;
    }
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y = elapsed * 0.0012;
    }
  });

  return (
    <group>
      {/* Space color fill */}
      <color attach="background" args={['#03050a']} />

      {/* Primary Light: off-screen sharp rim light */}
      <directionalLight
        intensity={5.0}
        position={[20, 20, -20]}
        color="#ffffff"
      />

      {/* Front-left Key Light */}
      <directionalLight
        intensity={3.8}
        position={[-15, 12, 18]}
        color="#cce6ff"
      />

      {/* Soft Specular Point Lights */}
      <pointLight position={[5, 5, 10]} intensity={1.8} color="#00a8ff" />
      <pointLight position={[-10, -5, 12]} intensity={1.2} color="#00ff88" />

      {/* 1. Primary Starfield */}
      <points ref={primaryStarsRef} geometry={primaryStars}>
        <pointsMaterial
          size={0.16}
          vertexColors
          transparent
          opacity={0.85}
          sizeAttenuation={true}
        />
      </points>

      {/* 2. Twinkling Starfield */}
      <points ref={twinklingStarsRef} geometry={twinklingStars}>
        <pointsMaterial
          size={0.25}
          vertexColors
          transparent
          opacity={0.6}
          sizeAttenuation={true}
        />
      </points>

      {/* 3. Cosmic Dust */}
      <points ref={dustRef} geometry={dustGeometry}>
        <pointsMaterial
          size={0.15}
          vertexColors
          transparent
          opacity={0.35}
          sizeAttenuation={true}
        />
      </points>

      {/* 4. Fading Nebulae Gas Lanes */}
      <group>
        {/* Deep blue lane */}
        <mesh position={[5, 2, -30]} rotation={[0.2, 0.1, 0.5]}>
          <planeGeometry args={[100, 60]} />
          <meshBasicMaterial
            color="#07111F"
            transparent
            opacity={0.06}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        {/* Royal blue gas cloud */}
        <mesh position={[-10, -5, -25]} rotation={[-0.4, 0.3, -0.2]}>
          <planeGeometry args={[80, 50]} />
          <meshBasicMaterial
            color="#0044cc"
            transparent
            opacity={0.04}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* 5. Shooting Star Streak */}
      <mesh ref={shootingStarRef} visible={false}>
        <boxGeometry args={[1.5, 0.05, 0.05]} />
        <meshBasicMaterial
          color="#00f5ff"
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* 6. Earth night-limb and overlays */}
      <group ref={earthGroupRef} position={[0, -11.5, -6]}>
        {/* Solid Earth Sphere - standard material with our continent texture */}
        <mesh>
          <sphereGeometry args={[10, 64, 64]} />
          <meshStandardMaterial 
            map={earthTexture || undefined}
            roughness={0.5}
            metalness={0.2}
          />
        </mesh>

        {/* Clouds Layer */}
        <mesh ref={cloudsRef}>
          <sphereGeometry args={[10.06, 64, 64]} />
          <meshStandardMaterial
            map={cloudsTexture || undefined}
            transparent={true}
            opacity={0.35}
            blending={THREE.NormalBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Atmospheric Blue glow overlay */}
        <mesh>
          <sphereGeometry args={[10.15, 64, 64]} />
          <shaderMaterial
            vertexShader={atmosphereShader.vertexShader}
            fragmentShader={atmosphereShader.fragmentShader}
            uniforms={useMemo(() => ({
              color: { value: new THREE.Color('#00f0ff') },
              lightDirection: { value: new THREE.Vector3(-15, 12, 18).normalize() }
            }), [])}
            transparent={true}
            blending={THREE.AdditiveBlending}
            side={THREE.BackSide}
            depthWrite={false}
          />
        </mesh>

        {/* Holographic orbital tracking grid wrapped around Earth */}
        <mesh>
          <sphereGeometry args={[10.02, 36, 18]} />
          <meshBasicMaterial
            color="#0088ff"
            wireframe={true}
            transparent={true}
            opacity={0.06}
          />
        </mesh>

        {/* City Lights */}
        <points geometry={cityLights}>
          <pointsMaterial
            color="#ffaa00"
            size={0.075}
            transparent={true}
            opacity={0.9}
            sizeAttenuation={true}
            blending={THREE.AdditiveBlending}
          />
        </points>

        {/* Northern Auroras */}
        <lineSegments ref={aurorasRef} geometry={auroraGeometry}>
          <lineBasicMaterial
            vertexColors
            transparent={true}
            opacity={0.7}
            blending={THREE.AdditiveBlending}
            linewidth={1}
          />
        </lineSegments>
      </group>
    </group>
  );
};
