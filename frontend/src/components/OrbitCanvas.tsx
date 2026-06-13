import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface Satellite {
  id: string;
  name: string;
  fuel_budget: number;
  current_position?: { x: number; y: number; z: number; alt: number };
  risk_status: string;
}

interface OrbitCanvasProps {
  satellites: Satellite[];
  orbits: Record<string, [number, number, number][]>;
  activeConjunction: any;
}

const SCALE = 2.0 / 6371.0; // Scale Earth radius (6371km) to 2.0 units in ThreeJS

export const OrbitCanvas: React.FC<OrbitCanvasProps> = ({ satellites, orbits, activeConjunction }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const satellitesGroupRef = useRef<THREE.Group | null>(null);
  const orbitsGroupRef = useRef<THREE.Group | null>(null);
  const conjunctionGroupRef = useRef<THREE.Group | null>(null);

  // Initialize Three.js Scene
  useEffect(() => {
    if (!containerRef.current) return;

    // Dimensions
    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // Scene & Camera
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x030712, 0.08);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 5, 8);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(window.devicePixelRatio);
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 20;
    controls.minDistance = 3;

    // Ambient Lighting
    const ambientLight = new THREE.AmbientLight(0x1e293b, 1.5);
    scene.add(ambientLight);

    // Directional Lighting for glowing grid
    const dirLight = new THREE.DirectionalLight(0x00f0ff, 0.8);
    dirLight.position.set(5, 3, 5);
    scene.add(dirLight);

    // Earth Hologram Creation
    const earthGroup = new THREE.Group();

    // 1. Core Sphere (Dark Solid)
    const coreGeo = new THREE.SphereGeometry(2.0, 32, 32);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x090f1d, transparent: true, opacity: 0.8 });
    const core = new THREE.Mesh(coreGeo, coreMat);
    earthGroup.add(core);

    // 2. Neon Grid (Holographic Wireframe)
    const gridGeo = new THREE.SphereGeometry(2.01, 24, 24);
    const gridMat = new THREE.MeshBasicMaterial({
      color: 0x00a8ff,
      wireframe: true,
      transparent: true,
      opacity: 0.25
    });
    const grid = new THREE.Mesh(gridGeo, gridMat);
    earthGroup.add(grid);

    // 3. Equator and Prime Meridian highlights
    const circleGeo = new THREE.RingGeometry(2.02, 2.03, 64);
    const equatorMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.4 });
    const equator = new THREE.Mesh(circleGeo, equatorMat);
    equator.rotation.x = Math.PI / 2;
    earthGroup.add(equator);

    const meridian = new THREE.Mesh(circleGeo, equatorMat);
    meridian.rotation.y = Math.PI / 2;
    earthGroup.add(meridian);

    // 4. Subtle Outer Atmosphere Glow Ring
    const atmosphereGeo = new THREE.SphereGeometry(2.1, 32, 32);
    const atmosphereMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide
    });
    const atmosphere = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    earthGroup.add(atmosphere);

    scene.add(earthGroup);

    // Create groups for orbits, satellites, and conjunctions
    const orbitsGroup = new THREE.Group();
    scene.add(orbitsGroup);
    orbitsGroupRef.current = orbitsGroup;

    const satellitesGroup = new THREE.Group();
    scene.add(satellitesGroup);
    satellitesGroupRef.current = satellitesGroup;

    const conjunctionGroup = new THREE.Group();
    scene.add(conjunctionGroup);
    conjunctionGroupRef.current = conjunctionGroup;

    // Stars background
    const starsGeo = new THREE.BufferGeometry();
    const starsCount = 400;
    const starPositions = new Float32Array(starsCount * 3);
    for (let i = 0; i < starsCount * 3; i++) {
      starPositions[i] = (Math.random() - 0.5) * 50;
    }
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.6 });
    const starField = new THREE.Points(starsGeo, starsMat);
    scene.add(starField);

    // Animation Loop
    let animationFrameId: number;
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      earthGroup.rotation.y += 0.0008; // Earth slow spin
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Handle Resize
    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      if (rendererRef.current && containerRef.current) {
        containerRef.current.removeChild(rendererRef.current.domElement);
      }
    };
  }, []);

  // Update Orbit lines
  useEffect(() => {
    const scene = sceneRef.current;
    const orbitsGroup = orbitsGroupRef.current;
    if (!scene || !orbitsGroup) return;

    // Clear existing orbits
    while (orbitsGroup.children.length > 0) {
      orbitsGroup.remove(orbitsGroup.children[0]);
    }

    // Draw paths
    Object.entries(orbits).forEach(([satId, pathPoints]) => {
      const points = pathPoints.map(p => new THREE.Vector3(p[0] * SCALE, p[1] * SCALE, p[2] * SCALE));
      const geometry = new THREE.BufferGeometry().setFromPoints(points);

      // Determine orbit color based on satellite risk status
      const sat = satellites.find(s => s.id === satId);
      let color = 0x00f0ff; // default cyan
      if (sat) {
        if (sat.risk_status === 'critical') color = 0xff0055;
        else if (sat.risk_status === 'high_risk') color = 0xff9900;
        else if (sat.risk_status === 'warning') color = 0xffdd00;
        else if (sat.risk_status === 'planned') color = 0xf59e0b; // Amber/Gold
      }

      const material = new THREE.LineBasicMaterial({
        color: color,
        transparent: true,
        opacity: sat?.risk_status === 'critical' ? 0.8 : sat?.risk_status === 'planned' ? 0.95 : 0.35
      });

      const line = new THREE.Line(geometry, material);
      orbitsGroup.add(line);
    });
  }, [orbits, satellites]);

  // Update Satellites Positions
  useEffect(() => {
    const scene = sceneRef.current;
    const satellitesGroup = satellitesGroupRef.current;
    if (!scene || !satellitesGroup) return;

    // Clear existing satellite meshes
    while (satellitesGroup.children.length > 0) {
      satellitesGroup.remove(satellitesGroup.children[0]);
    }

    satellites.forEach(sat => {
      if (!sat.current_position) return;

      const x = sat.current_position.x * SCALE;
      const y = sat.current_position.y * SCALE;
      const z = sat.current_position.z * SCALE;

      // Color mapping
      let color = 0x00f0ff;
      if (sat.risk_status === 'critical') color = 0xff0055;
      else if (sat.risk_status === 'high_risk') color = 0xff9900;
      else if (sat.risk_status === 'warning') color = 0xffdd00;
      else if (sat.risk_status === 'planned') color = 0xf59e0b; // Amber/Gold

      // Small glowing dot for satellite
      const satGeo = sat.risk_status === 'planned' ? new THREE.SphereGeometry(0.09, 8, 8) : new THREE.SphereGeometry(0.06, 8, 8);
      const satMat = new THREE.MeshBasicMaterial({ color: color });
      const satMesh = new THREE.Mesh(satGeo, satMat);
      satMesh.position.set(x, y, z);
      satMesh.name = sat.name;

      satellitesGroup.add(satMesh);
    });
  }, [satellites]);

  // Update Conjunction flashing beacon
  useEffect(() => {
    const scene = sceneRef.current;
    const conjunctionGroup = conjunctionGroupRef.current;
    if (!scene || !conjunctionGroup) return;

    while (conjunctionGroup.children.length > 0) {
      conjunctionGroup.remove(conjunctionGroup.children[0]);
    }

    if (activeConjunction && activeConjunction.status === 'active') {
      const coord = activeConjunction.coordinate;
      if (coord) {
        const cx = coord.x * SCALE;
        const cy = coord.y * SCALE;
        const cz = coord.z * SCALE;

        // Blinking Red Sphere
        const conjGeo = new THREE.SphereGeometry(0.12, 16, 16);
        const conjMat = new THREE.MeshBasicMaterial({
          color: 0xff0055,
          transparent: true,
          opacity: 0.8
        });
        const conjMesh = new THREE.Mesh(conjGeo, conjMat);
        conjMesh.position.set(cx, cy, cz);
        conjunctionGroup.add(conjMesh);

        // Flashing outline ring
        const ringGeo = new THREE.RingGeometry(0.2, 0.23, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xff0055,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.6
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.set(cx, cy, cz);
        ring.lookAt(0, 0, 0); // Point facing Earth
        conjunctionGroup.add(ring);
      }
    }
  }, [activeConjunction]);

  return (
    <div className="relative w-full h-full glass-panel rounded-xl overflow-hidden border border-slate-800/80">
      {/* Radar Overlay graphics */}
      <div className="absolute top-4 left-4 z-10 pointer-events-none font-mono text-xs text-cyber-blue select-none">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyber-blue animate-pulse"></span>
          <span>ORBIT PROPAGATION: 3D REAL-TIME</span>
        </div>
        <div className="mt-1 text-[10px] text-gray-500">ZOOM/ROATE TO EXAMINE ORBITAL NODES</div>
      </div>

      <div className="absolute top-4 right-4 z-10 pointer-events-none font-mono text-right text-[10px] text-gray-400 select-none">
        <div>COORDINATE SYS: ECI</div>
        <div>SCALE: 1:3185</div>
      </div>

      {/* Grid line indicator */}
      <div className="absolute bottom-4 left-4 z-10 pointer-events-none font-mono text-[10px] text-gray-500">
        <div>SAT COUNT: {satellites.length}</div>
        <div>CONJUNCTIONS DETECTED: {satellites.filter(s => s.risk_status === 'critical').length > 0 ? 'ALERT ACTIVE' : 'NOMINAL'}</div>
      </div>

      <div ref={containerRef} className="w-full h-full bg-[#030712]/40" />
    </div>
  );
};
