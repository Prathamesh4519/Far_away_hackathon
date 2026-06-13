import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { motion } from 'framer-motion';
import { Satellite, Cpu, ArrowUpRight, Camera, BarChart2, Zap, Globe } from 'lucide-react';

interface LandingPageProps {
  onNavigate: (page: 'planning' | 'scheduling' | 'cortex' | 'livefeed' | 'dashboard' | 'globalintel') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // 1. Scene & Camera Setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020617, 0.05);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 4, 10);

    // 2. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);

    // 3. Orbit Controls (slow damping)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 15;
    controls.minDistance = 4;
    controls.enablePan = false;

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0x0f172a, 2.0);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0x00f0ff, 2.5, 30);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    const redLight = new THREE.PointLight(0xff0055, 1.5, 30);
    redLight.position.set(-5, -5, -5);
    scene.add(redLight);

    // 5. Earth Model Group
    const earthGroup = new THREE.Group();

    // Core Spheres
    const coreGeo = new THREE.SphereGeometry(2.2, 40, 40);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x070b19,
      transparent: true,
      opacity: 0.9
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    earthGroup.add(core);

    // Holographic Grid lines
    const gridGeo = new THREE.SphereGeometry(2.21, 24, 24);
    const gridMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.18
    });
    const grid = new THREE.Mesh(gridGeo, gridMat);
    earthGroup.add(grid);

    // Dynamic equatorial rings
    const ringGeo = new THREE.RingGeometry(2.23, 2.25, 64);
    const equatorMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.3
    });
    const equator = new THREE.Mesh(ringGeo, equatorMat);
    equator.rotation.x = Math.PI / 2;
    earthGroup.add(equator);

    const meridian = new THREE.Mesh(ringGeo, equatorMat);
    meridian.rotation.y = Math.PI / 2;
    earthGroup.add(meridian);

    // Atmosphere Ring
    const atmosphereGeo = new THREE.SphereGeometry(2.35, 32, 32);
    const atmosphereMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide
    });
    const atmosphere = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    earthGroup.add(atmosphere);

    scene.add(earthGroup);

    // 6. Interactive Satellites (3 of them revolving)
    const satellitesList: Array<{ mesh: THREE.Mesh; orbitRadius: number; speed: number; angle: number; axis: THREE.Vector3 }> = [];
    const colors = [0x00f0ff, 0xff0055, 0x00ff66];
    
    for (let i = 0; i < 3; i++) {
      const satGeo = new THREE.SphereGeometry(0.08, 16, 16);
      const satMat = new THREE.MeshBasicMaterial({ color: colors[i] });
      const satMesh = new THREE.Mesh(satGeo, satMat);

      // Add a tiny orbit line for this satellite
      const orbitRadius = 3.5 + i * 0.8;
      const pathGeo = new THREE.RingGeometry(orbitRadius - 0.008, orbitRadius + 0.008, 64);
      const pathMat = new THREE.MeshBasicMaterial({
        color: colors[i],
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide
      });
      const pathLine = new THREE.Mesh(pathGeo, pathMat);
      
      // Randomly tilt orbital plane
      const tiltAxis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const tiltAngle = (Math.random() * Math.PI) / 6 + 0.2; // 15 to 45 deg tilt
      
      pathLine.quaternion.setFromAxisAngle(tiltAxis, tiltAngle);
      scene.add(pathLine);

      scene.add(satMesh);
      satellitesList.push({
        mesh: satMesh,
        orbitRadius,
        speed: 0.003 - i * 0.0007,
        angle: Math.random() * Math.PI * 2,
        axis: tiltAxis.clone()
      });
    }

    // 7. Procedural Spiral Galaxy System
    const galaxyGeo = new THREE.BufferGeometry();
    const galaxyCount = 10000;
    const positions = new Float32Array(galaxyCount * 3);
    const galaxyColors = new Float32Array(galaxyCount * 3);

    const colorCore = new THREE.Color('#ffd27f'); // Bright warm core
    const colorArm = new THREE.Color('#00f0ff');  // Cyan arms
    const colorOuter = new THREE.Color('#8a2be2'); // Blue-violet edge

    const parameters = {
      count: galaxyCount,
      size: 0.03,
      radius: 12,
      branches: 3,
      spin: 1.0,
      randomness: 0.35,
      power: 4.5,
    };

    for (let i = 0; i < galaxyCount; i++) {
      const i3 = i * 3;
      const r = Math.random() * parameters.radius;
      const spinAngle = r * parameters.spin;
      const branchAngle = ((i % parameters.branches) / parameters.branches) * Math.PI * 2;

      // Exponential spread for realistic galaxy arms density profile
      const randomX = Math.pow(Math.random(), parameters.power) * (Math.random() < 0.5 ? 1 : -1) * parameters.randomness * r;
      const randomY = Math.pow(Math.random(), parameters.power) * (Math.random() < 0.5 ? 1 : -1) * parameters.randomness * r;
      const randomZ = Math.pow(Math.random(), parameters.power) * (Math.random() < 0.5 ? 1 : -1) * parameters.randomness * r;

      positions[i3] = Math.cos(branchAngle + spinAngle) * r + randomX;
      positions[i3 + 1] = randomY;
      positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * r + randomZ;

      // Color interpolation: Core -> Arm -> Outer Space
      const mixedColor = colorCore.clone();
      if (r < parameters.radius * 0.3) {
        mixedColor.lerp(colorArm, r / (parameters.radius * 0.3));
      } else {
        mixedColor.copy(colorArm).lerp(colorOuter, (r - parameters.radius * 0.3) / (parameters.radius * 0.7));
      }

      galaxyColors[i3] = mixedColor.r;
      galaxyColors[i3 + 1] = mixedColor.g;
      galaxyColors[i3 + 2] = mixedColor.b;
    }

    galaxyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    galaxyGeo.setAttribute('color', new THREE.BufferAttribute(galaxyColors, 3));

    const galaxyMat = new THREE.PointsMaterial({
      size: parameters.size,
      sizeAttenuation: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      transparent: true,
      opacity: 0.7
    });

    const galaxy = new THREE.Points(galaxyGeo, galaxyMat);
    galaxy.rotation.x = Math.PI / 5; // Tilt the galaxy relative to LEO orbit planes
    galaxy.rotation.z = Math.PI / 6;
    scene.add(galaxy);

    // 8. Handle Mouse Interactions for Parallax
    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = (e.clientX / window.innerWidth) - 0.5;
      mouseRef.current.y = (e.clientY / window.innerHeight) - 0.5;
    };
    window.addEventListener('mousemove', handleMouseMove);

    // 9. Animation Loop
    let animationFrameId: number;
    let baseAngleY = 0;
    let baseAngleX = 0;
    
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      // Accumulate base auto-rotation angles
      baseAngleY += 0.0006;
      baseAngleX += 0.0002;

      // Smoothly interpolate earth rotation: combine auto-rotation and cursor parallax offset
      const targetRotY = baseAngleY + mouseRef.current.x * 0.8;
      const targetRotX = baseAngleX + mouseRef.current.y * 0.6;
      earthGroup.rotation.y += (targetRotY - earthGroup.rotation.y) * 0.05;
      earthGroup.rotation.x += (targetRotX - earthGroup.rotation.x) * 0.05;

      // Animate Satellites
      satellitesList.forEach((sat) => {
        sat.angle += sat.speed;
        
        // Calculate position in orbital plane
        const localPos = new THREE.Vector3(
          Math.cos(sat.angle) * sat.orbitRadius,
          0,
          Math.sin(sat.angle) * sat.orbitRadius
        );
        // Apply quaternion tilt
        const q = new THREE.Quaternion().setFromAxisAngle(sat.axis, (sat.orbitRadius * 0.1));
        localPos.applyQuaternion(q);
        
        sat.mesh.position.copy(localPos);
      });

      // Mouse-based camera parallax (shifts background starfield and perspective)
      const targetCamX = mouseRef.current.x * 4.5;
      const targetCamY = mouseRef.current.y * 3.5;
      camera.position.x += (targetCamX - camera.position.x) * 0.05;
      camera.position.y += (4 + targetCamY - camera.position.y) * 0.05;

      // Slowly rotate galaxy in the background
      galaxy.rotation.y = baseAngleY * 0.06;

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    // 10. Handle Resize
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
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      if (renderer && containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-screen bg-[#030712] overflow-hidden text-gray-100 font-sans">
      {/* 3D Canvas Background */}
      <div ref={containerRef} className="absolute inset-0 z-0 bg-[#020617]/50" />

      {/* Floating Sci-fi HUD Overlays */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-6 md:p-8 font-mono select-none">
        {/* Top Header Grid */}
        <div className="flex justify-between items-start w-full">
          <div>
            <div className="flex items-center gap-2 text-cyber-blue">
              <span className="w-2 h-2 rounded-full bg-cyber-blue animate-pulse" />
              <span className="text-[10px] tracking-widest font-bold">SYSTEM STATUS: LINK STABLE</span>
            </div>
            <h1 className="text-xl md:text-2xl font-black font-sans tracking-wider mt-1 text-slate-100 uppercase">
              Fleet Command Center
            </h1>
          </div>
          <div className="text-right text-[10px] text-slate-400">
            <div>NODE ID: SAM-FC-001</div>
            <div className="text-cyber-green">ONLINE [v1.4.2]</div>
          </div>
        </div>

        {/* Outer Corner Graphic Frames */}
        <div className="flex justify-between items-end w-full">
          <div className="text-[10px] text-gray-500 max-w-xs leading-relaxed">
            <p>// ORBIT PROJECTION GRID SYSTEM</p>
            <p>// AUTONOMOUS DYNAMIC COLLISION RESOLUTION</p>
          </div>
          <div className="text-right text-[10px] text-slate-500">
            SECURE ACCESS PORT: TS//SCI
          </div>
        </div>
      </div>

      {/* Interactive Content (Foreground) */}
      <div className="absolute inset-0 z-20 flex flex-col justify-center items-center px-4 md:px-8 bg-gradient-to-b from-transparent via-[#030712]/10 to-[#030712]/80">
        
        {/* Mission Center Title */}
        <div className="text-center max-w-2xl mb-12 mt-12 md:mb-16">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h2 className="text-3xl md:text-5xl lg:text-6xl font-extrabold tracking-tight font-sans text-transparent bg-clip-text bg-gradient-to-r from-slate-100 via-cyber-blue to-slate-200">
              S. A. M. S.
            </h2>
            <div className="h-[1px] w-24 bg-gradient-to-r from-transparent via-cyber-blue to-transparent mx-auto my-3 md:my-4" />
            <p className="text-[10px] md:text-xs font-mono uppercase tracking-[0.3em] text-cyber-blue">
              Satellite Operations & AI Conjunction Planner
            </p>
            <p className="text-sm text-gray-400 mt-4 leading-relaxed font-sans max-w-lg mx-auto">
              A high-precision aerospace analytics platform for orbital scheduling, payload management, and automated maneuver decision support.
            </p>
          </motion.div>
        </div>

        {/* 6 Main Navigation Pods */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.0, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl w-full"
        >
          {/* Port 1: Start Mission */}
          <div
            onClick={() => onNavigate('dashboard')}
            className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-blue/50 p-6 rounded-2xl flex flex-col justify-between h-56 transition-all duration-500 hover:shadow-glow-blue hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
          >
            <div className="flex justify-between items-start">
              <div className="p-3 bg-cyber-blue/10 border border-cyber-blue/30 rounded-xl text-cyber-blue group-hover:bg-cyber-blue/20 transition-all duration-300">
                <Zap className="w-6 h-6" />
              </div>
              <ArrowUpRight className="w-5 h-5 text-slate-500 group-hover:text-cyber-blue group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
            </div>
            <div>
              <span className="text-[9px] font-mono text-cyber-blue tracking-widest block mb-1">01 / LINK ESTABLISHMENT</span>
              <h3 className="text-lg font-bold text-slate-100 group-hover:text-cyber-blue tracking-wide transition-colors duration-300">
                Start Mission
              </h3>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Establish secure operator uplink protocols and launch the flight operations dashboard.
              </p>
            </div>
          </div>

          {/* Port 2: Mission Planner & Scheduler */}
          <div
            onClick={() => onNavigate('planning')}
            className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-blue/50 p-6 rounded-2xl flex flex-col justify-between h-56 transition-all duration-500 hover:shadow-glow-blue hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
          >
            <div className="flex justify-between items-start">
              <div className="p-3 bg-cyber-blue/10 border border-cyber-blue/30 rounded-xl text-cyber-blue group-hover:bg-cyber-blue/20 transition-all duration-300">
                <Satellite className="w-6 h-6" />
              </div>
              <ArrowUpRight className="w-5 h-5 text-slate-500 group-hover:text-cyber-blue group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
            </div>
            <div>
              <span className="text-[9px] font-mono text-cyber-blue tracking-widest block mb-1">02 / MISSION ENGINE</span>
              <h3 className="text-lg font-bold text-slate-100 group-hover:text-cyber-blue tracking-wide transition-colors duration-300">
                Planner &amp; Scheduler
              </h3>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Transform simple objectives into detailed orbits, payloads, ground segment windows, and dynamic schedules automatically.
              </p>
            </div>
          </div>

          {/* Port 3: Global Intel */}
          <div
            onClick={() => onNavigate('globalintel')}
            className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-emerald-400/50 p-6 rounded-2xl flex flex-col justify-between h-56 transition-all duration-500 hover:shadow-[0_0_15px_rgba(16,185,129,0.2)] hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
          >
            <div className="flex justify-between items-start">
              <div className="p-3 bg-emerald-400/10 border border-emerald-400/30 rounded-xl text-emerald-400 group-hover:bg-emerald-400/20 transition-all duration-300">
                <Globe className="w-6 h-6" />
              </div>
              <ArrowUpRight className="w-5 h-5 text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
            </div>
            <div>
              <span className="text-[9px] font-mono text-emerald-400 tracking-widest block mb-1">03 / GLOBAL MONITORING</span>
              <h3 className="text-lg font-bold text-slate-100 group-hover:text-emerald-400 tracking-wide transition-colors duration-300">
                Global Intelligence
              </h3>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Track orbital tracking loops, real-time satellite positions, ground segment links, and international alerts.
              </p>
            </div>
          </div>

          {/* Port 4: Cortex */}
          <div
            onClick={() => onNavigate('cortex')}
            className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-red/50 p-6 rounded-2xl flex flex-col justify-between h-56 transition-all duration-500 hover:shadow-glow-red hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
          >
            <div className="flex justify-between items-start">
              <div className="p-3 bg-cyber-red/10 border border-cyber-red/30 rounded-xl text-cyber-red group-hover:bg-cyber-red/20 transition-all duration-300">
                <Cpu className="w-6 h-6" />
              </div>
              <ArrowUpRight className="w-5 h-5 text-slate-500 group-hover:text-cyber-red group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
            </div>
            <div>
              <span className="text-[9px] font-mono text-cyber-red tracking-widest block mb-1">04 / AI INTELLIGENCE</span>
              <h3 className="text-lg font-bold text-slate-100 group-hover:text-cyber-red tracking-wide transition-colors duration-300">
                Cortex Intel
              </h3>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Interact with the AI maneuver debate committee, analyze debris cascade sandboxes, and issue command scripts.
              </p>
            </div>
          </div>

          {/* Port 5: Live Feed */}
          <div
            onClick={() => onNavigate('livefeed')}
            className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-blue/50 p-6 rounded-2xl flex flex-col justify-between h-56 transition-all duration-500 hover:shadow-glow-blue hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
          >
            <div className="flex justify-between items-start">
              <div className="p-3 bg-cyber-blue/10 border border-cyber-blue/30 rounded-xl text-cyber-blue group-hover:bg-cyber-blue/20 transition-all duration-300">
                <Camera className="w-6 h-6" />
              </div>
              <ArrowUpRight className="w-5 h-5 text-slate-500 group-hover:text-cyber-blue group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
            </div>
            <div>
              <span className="text-[9px] font-mono text-cyber-blue tracking-widest block mb-1">05 / CAMERA LINK</span>
              <h3 className="text-lg font-bold text-slate-100 group-hover:text-cyber-blue tracking-wide transition-colors duration-300">
                Live Feed
              </h3>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Acess real-time telemetry details, signal gains, zoom viewport imagery and generate AI spectral scans.
              </p>
            </div>
          </div>

          {/* Port 6: Mission Dashboard */}
          <div
            onClick={() => onNavigate('dashboard')}
            className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-blue/50 p-6 rounded-2xl flex flex-col justify-between h-56 transition-all duration-500 hover:shadow-glow-blue hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
          >
            <div className="flex justify-between items-start">
              <div className="p-3 bg-cyber-blue/10 border border-cyber-blue/30 rounded-xl text-cyber-blue group-hover:bg-cyber-blue/20 transition-all duration-300">
                <BarChart2 className="w-6 h-6" />
              </div>
              <ArrowUpRight className="w-5 h-5 text-slate-500 group-hover:text-cyber-blue group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
            </div>
            <div>
              <span className="text-[9px] font-mono text-cyber-blue tracking-widest block mb-1">06 / HUD INTERFACE</span>
              <h3 className="text-lg font-bold text-slate-100 group-hover:text-cyber-blue tracking-wide transition-colors duration-300">
                Mission Control
              </h3>
              <p className="text-xs text-gray-400 mt-2 leading-relaxed">
                Monitor unified active orbit counts, delta-V fuel curves, success rates, and live operational audit logs.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
