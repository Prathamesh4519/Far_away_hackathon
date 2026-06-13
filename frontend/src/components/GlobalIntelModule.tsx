import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, Globe, Shield, RefreshCw, Clock, Activity, 
  Database, Camera, Cpu, Radio
} from 'lucide-react';
import io from 'socket.io-client';

const socket = io('http://localhost:5000');

interface SatelliteData {
  name: string;
  norad_id: string;
  category: string;
  country: string;
  orbitType: string;
  missionType: string;
  tle_line1: string;
  tle_line2: string;
  launchDate: string;
  position: {
    x: number;
    y: number;
    z: number;
    lat: number;
    lon: number;
    alt: number;
  };
  velocity: number;
}

interface ImageObservation {
  id: string;
  timestamp: string;
  imageUrl: string;
  source: string;
  resolution: string;
  cloudCoverage: number;
  observationType: string;
  aiSummary: string;
  anomalies: string;
}

interface GlobalIntelModuleProps {
  token: string | null;
}

const EARTH_RADIUS = 2.0;

// Convert Geodetic (Lat, Lon, Alt) coordinates to 3D Cartesian space scaled for our Earth model
const coordinateToVector = (lat: number, lon: number, alt: number) => {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  // Scale altitude relative to Earth radius (~6371km)
  const radius = EARTH_RADIUS + (alt / 6371.0) * EARTH_RADIUS * 1.5;

  const x = -(radius * Math.sin(phi) * Math.sin(theta));
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.cos(theta);

  return new THREE.Vector3(x, y, z);
};

export const GlobalIntelModule: React.FC<GlobalIntelModuleProps> = ({ token }) => {
  const [satellites, setSatellites] = useState<SatelliteData[]>([]);
  const [selectedSatName, setSelectedSatName] = useState<string>('ISS (ZARYA)');
  
  // Real-time telemetry updates for the selected satellite
  const [selectedSatLive, setSelectedSatLive] = useState<SatelliteData | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  
  // Imagery state
  const [imageryTimeline, setImageryTimeline] = useState<ImageObservation[]>([]);
  const [selectedImage, setSelectedImage] = useState<ImageObservation | null>(null);
  const [compareImage, setCompareImage] = useState<ImageObservation | null>(null);
  const [compareSliderValue, setCompareSliderValue] = useState<number>(50); // percentage slider
  const [timeFilter, setTimeFilter] = useState<'all' | '24h' | 'week' | 'month'>('all');
  
  // AI report states
  const [, setAiReport] = useState<{
    description: string;
    anomalies: string;
    suggestion: string;
    freshnessIndex: string;
  } | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [typewriterText, setTypewriterText] = useState('');
  
  // Alerts state
  const [alerts, setAlerts] = useState<Array<{ id: string; timestamp: string; type: string; message: string }>>([
    { id: 'initial-1', timestamp: new Date().toISOString(), type: 'info', message: 'Global satellite telemetry links active.' }
  ]);

  // Three.js refs
  const mountRef = useRef<HTMLDivElement>(null);
  const pointsMeshRef = useRef<THREE.Points | null>(null);
  const selectionMeshRef = useRef<THREE.Mesh | null>(null);
  const selectedOrbitRef = useRef<THREE.Line | null>(null);
  const nadirLineRef = useRef<THREE.Line | null>(null);

  // High-performance particle mapping refs to link Three.js Points indices to data
  const satelliteMappingRef = useRef<SatelliteData[]>([]);
  const satelliteIndexMapRef = useRef<Map<string, number>>(new Map());

  // Refs to avoid stale closures in event and socket listeners
  const selectedSatNameRef = useRef(selectedSatName);
  useEffect(() => {
    selectedSatNameRef.current = selectedSatName;
  }, [selectedSatName]);

  // Ref to guide camera gliding smooth transitions
  const targetCameraPositionRef = useRef<THREE.Vector3 | null>(null);

  // Categories definition
  const CATEGORIES = [
    'All',
    'International Space Station (ISS)',
    'Starlink Constellation',
    'Earth Observation',
    'Weather Satellites',
    'Navigation Satellites',
    'Scientific Missions',
    'Communication Satellites'
  ];

  // Fetch initial satellites with cache-busting timestamp
  const fetchSatellites = async () => {
    try {
      const res = await fetch(`/api/global-intel/satellites?_t=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        setSatellites(data);
      }
    } catch (err) {
      console.error("Error fetching global satellites:", err);
    }
  };

  // Fetch observation imagery when coordinate changes
  const fetchImagery = async (lat: number, lon: number, range: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/global-intel/imagery?lat=${lat}&lon=${lon}&range=${range}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setImageryTimeline(data.history || []);
        if (data.history && data.history.length > 0) {
          setSelectedImage(data.history[0]);
          if (data.history.length > 1) {
            setCompareImage(data.history[1]);
          } else {
            setCompareImage(null);
          }
        } else {
          setSelectedImage(null);
          setCompareImage(null);
        }
      }
    } catch (err) {
      console.error("Error fetching imagery data:", err);
    }
  };

  // Trigger AI analysis
  const handleAnalyzeImage = async (imageId: string) => {
    if (!token) return;
    setIsAiLoading(true);
    setTypewriterText('');
    setAiReport(null);
    try {
      const res = await fetch(`/api/global-intel/imagery/analyze`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify({ imageId })
      });
      if (res.ok) {
        const data = await res.json();
        setAiReport(data);
        
        // Trigger typewriter animation
        let idx = 0;
        const fullText = `[AI ANALYSIS] ${data.description}\n\n[ANOMALIES] ${data.anomalies}\n\n[RECOMMENDATION] ${data.suggestion}`;
        const timer = setInterval(() => {
          setTypewriterText(fullText.substring(0, idx));
          idx += 2;
          if (idx > fullText.length) clearInterval(timer);
        }, 12);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAiLoading(false);
    }
  };

  // Sync selected imagery & camera focus on selected satellite change
  const selectedSat = satellites.find(s => s.name === selectedSatName) || null;
  const displaySat = selectedSatLive || selectedSat;

  useEffect(() => {
    if (selectedSat && selectedSat.position) {
      setSelectedSatLive(selectedSat);
      fetchImagery(selectedSat.position.lat, selectedSat.position.lon, timeFilter);
      
      // Focus camera on selected satellite
      const targetVec = coordinateToVector(selectedSat.position.lat, selectedSat.position.lon, selectedSat.position.alt);
      const camPos = targetVec.clone().normalize().multiplyScalar(6.5);
      targetCameraPositionRef.current = camPos;
    }
  }, [selectedSatName, timeFilter]);

  // Sync AI analysis when selected image changes
  useEffect(() => {
    if (selectedImage) {
      handleAnalyzeImage(selectedImage.id);
    }
  }, [selectedImage?.id]);

  // Interactive 3D Globe & Event Raycasters
  useEffect(() => {
    if (!mountRef.current) return;

    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight;

    // 1. Scene & Camera Setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020617, 0.04);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 5, 10);

    // 2. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // 3. Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 20;
    controls.minDistance = 3.5;

    // 4. Lights
    const ambientLight = new THREE.AmbientLight(0x0a0f24, 2.5);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0x00f0ff, 3.0);
    sunLight.position.set(10, 5, 10);
    scene.add(sunLight);

    const rimLight = new THREE.PointLight(0x8a2be2, 2.0, 50);
    rimLight.position.set(-10, -5, -10);
    scene.add(rimLight);

    // 5. Holographic Earth Globe
    const globeGroup = new THREE.Group();
    
    // Core sphere
    const coreGeo = new THREE.SphereGeometry(EARTH_RADIUS, 40, 40);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x050c1e,
      transparent: true,
      opacity: 0.92
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    globeGroup.add(core);

    // Grid wireframe overlay
    const gridGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.01, 32, 24);
    const gridMat = new THREE.MeshBasicMaterial({
      color: 0x00a8ff,
      wireframe: true,
      transparent: true,
      opacity: 0.12
    });
    const grid = new THREE.Mesh(gridGeo, gridMat);
    globeGroup.add(grid);

    // Dynamic equator line
    const ringGeo = new THREE.RingGeometry(EARTH_RADIUS + 0.02, EARTH_RADIUS + 0.03, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25
    });
    const equatorRing = new THREE.Mesh(ringGeo, ringMat);
    equatorRing.rotation.x = Math.PI / 2;
    globeGroup.add(equatorRing);

    // Atmosphere Ring
    const atmosphereGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.12, 32, 32);
    const atmosphereMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide
    });
    const atmosphere = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    globeGroup.add(atmosphere);

    // Stars space environment background
    const starsGeo = new THREE.BufferGeometry();
    const starsCount = 2000;
    const starPos = new Float32Array(starsCount * 3);
    for (let i = 0; i < starsCount * 3; i++) {
      starPos[i] = (Math.random() - 0.5) * 60;
    }
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starsMat = new THREE.PointsMaterial({
      size: 0.05,
      color: 0x64748b,
      transparent: true,
      opacity: 0.8
    });
    const stars = new THREE.Points(starsGeo, starsMat);
    scene.add(stars);

    scene.add(globeGroup);

    // 6. Particle System (THREE.Points) for 15,000+ satellites - reduces draw calls to exactly 1
    const maxSatellites = 20000;
    const pointsGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(maxSatellites * 3);
    const colors = new Float32Array(maxSatellites * 3);
    
    pointsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pointsGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    
    const pointsMaterial = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true
    });
    
    const pointsMesh = new THREE.Points(pointsGeometry, pointsMaterial);
    scene.add(pointsMesh);
    pointsMeshRef.current = pointsMesh;

    // Pulse Highlight sphere for selected satellite
    const selectionGeo = new THREE.SphereGeometry(0.085, 16, 16);
    const selectionMat = new THREE.MeshBasicMaterial({
      color: 0xff0055,
      transparent: true,
      opacity: 0.9
    });
    const selectionMesh = new THREE.Mesh(selectionGeo, selectionMat);
    selectionMesh.visible = false;
    scene.add(selectionMesh);
    selectionMeshRef.current = selectionMesh;

    // Selected satellite nadir indicator line
    const nadirGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0)
    ]);
    const nadirMat = new THREE.LineBasicMaterial({
      color: 0xff0055,
      transparent: true,
      opacity: 0.8
    });
    const nadirLine = new THREE.Line(nadirGeo, nadirMat);
    nadirLineRef.current = nadirLine;
    scene.add(nadirLine);

    // Selected satellite orbit trail line
    const activeOrbitMat = new THREE.LineBasicMaterial({
      color: 0x00ff66,
      transparent: true,
      opacity: 0.5
    });
    const activeOrbitGeo = new THREE.BufferGeometry();
    const selectedOrbit = new THREE.Line(activeOrbitGeo, activeOrbitMat);
    selectedOrbitRef.current = selectedOrbit;
    scene.add(selectedOrbit);

    // 7. Raycasting Tooltip & Pointer Listeners
    const raycaster = new THREE.Raycaster();
    // Allow clicking points comfortably by setting a click threshold buffer
    raycaster.params.Points.threshold = 0.085;
    const mouse = new THREE.Vector2();

    const tooltip = document.createElement('div');
    tooltip.style.position = 'absolute';
    tooltip.style.padding = '6px 10px';
    tooltip.style.background = 'rgba(15, 23, 42, 0.9)';
    tooltip.style.border = '1px solid #00f0ff';
    tooltip.style.color = '#fff';
    tooltip.style.fontFamily = 'monospace';
    tooltip.style.fontSize = '9px';
    tooltip.style.borderRadius = '6px';
    tooltip.style.pointerEvents = 'none';
    tooltip.style.display = 'none';
    tooltip.style.zIndex = '100';
    tooltip.style.boxShadow = '0 0 10px rgba(0, 240, 255, 0.2)';
    mountRef.current.appendChild(tooltip);

    const onMouseMove = (event: MouseEvent) => {
      if (!mountRef.current || !pointsMeshRef.current) return;
      const rect = mountRef.current.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObject(pointsMeshRef.current);

      if (intersects.length > 0) {
        const idx = intersects[0].index;
        if (idx !== undefined && idx < satelliteMappingRef.current.length) {
          const satData = satelliteMappingRef.current[idx];
          tooltip.innerHTML = `<div style="font-weight:bold;color:#00f0ff;">${satData.name}</div><div style="color:#94a3b8;margin-top:2px;">NORAD: ${satData.norad_id}</div>`;
          tooltip.style.left = `${event.clientX - rect.left + 15}px`;
          tooltip.style.top = `${event.clientY - rect.top + 15}px`;
          tooltip.style.display = 'block';
          mountRef.current.style.cursor = 'pointer';
        }
      } else {
        tooltip.style.display = 'none';
        mountRef.current.style.cursor = 'grab';
      }
    };

    const onClick = (event: MouseEvent) => {
      if (!mountRef.current || !pointsMeshRef.current) return;
      const rect = mountRef.current.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObject(pointsMeshRef.current);

      if (intersects.length > 0) {
        const idx = intersects[0].index;
        if (idx !== undefined && idx < satelliteMappingRef.current.length) {
          const satData = satelliteMappingRef.current[idx];
          setSelectedSatName(satData.name);
        }
      }
    };

    mountRef.current.addEventListener('mousemove', onMouseMove);
    mountRef.current.addEventListener('click', onClick);

    // 8. Animation Loop
    let animationId: number;
    const animate = () => {
      animationId = requestAnimationFrame(animate);

      // Camera glide focus transition
      if (targetCameraPositionRef.current) {
        camera.position.lerp(targetCameraPositionRef.current, 0.05);
        controls.update();
        if (camera.position.distanceTo(targetCameraPositionRef.current) < 0.05) {
          targetCameraPositionRef.current = null;
        }
      } else {
        controls.update();
      }

      // Slow Earth rotation
      globeGroup.rotation.y += 0.0008;

      // Pulse highlighted selected satellite mesh size
      if (selectionMeshRef.current && selectionMeshRef.current.visible) {
        const time = Date.now() * 0.005;
        const scale = 1.0 + Math.sin(time) * 0.15;
        selectionMeshRef.current.scale.set(scale, scale, scale);
      }

      renderer.render(scene, camera);
    };

    animate();

    // Resize handler
    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // Initial load
    fetchSatellites();

    // Socket telemetry feeds
    socket.on('global_intel_update', (data: { satellites: SatelliteData[] }) => {
      // Adopt the full satellite list once CelesTrak fetches finish
      setSatellites(prev => {
        if (prev.length < 50 && data.satellites.length > prev.length) {
          return data.satellites;
        }
        return prev;
      });

      // High-performance direct buffer coordinates updates in particle system (no React re-renders)
      const points = pointsMeshRef.current;
      if (points) {
        const geo = points.geometry;
        const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;

        data.satellites.forEach(sat => {
          const idx = satelliteIndexMapRef.current.get(sat.name);
          if (idx !== undefined && sat.position) {
            const pos = coordinateToVector(sat.position.lat, sat.position.lon, sat.position.alt);
            posArr[idx * 3] = pos.x;
            posArr[idx * 3 + 1] = pos.y;
            posArr[idx * 3 + 2] = pos.z;
          }
        });
        posAttr.needsUpdate = true;
      }

      // Update active target details panel live coordinates
      if (selectedSatNameRef.current) {
        const liveSat = data.satellites.find(s => s.name === selectedSatNameRef.current);
        if (liveSat) {
          setSelectedSatLive(liveSat);

          const pos = coordinateToVector(liveSat.position.lat, liveSat.position.lon, liveSat.position.alt);

          // Update selection sphere position
          if (selectionMeshRef.current) {
            selectionMeshRef.current.position.copy(pos);
            selectionMeshRef.current.visible = true;
          }

          // Update ground projection line
          if (nadirLineRef.current && liveSat.position) {
            const groundSurfacePos = pos.clone().normalize().multiplyScalar(EARTH_RADIUS);
            nadirLineRef.current.geometry.setFromPoints([pos, groundSurfacePos]);
          }
        }
      }
    });

    socket.on('global_intel_alert', (newAlert: any) => {
      setAlerts(prev => [newAlert, ...prev.slice(0, 15)]);
    });

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      socket.off('global_intel_update');
      socket.off('global_intel_alert');
      if (mountRef.current) {
        if (renderer.domElement) {
          mountRef.current.removeChild(renderer.domElement);
        }
        if (tooltip.parentNode) {
          mountRef.current.removeChild(tooltip);
        }
        mountRef.current.removeEventListener('mousemove', onMouseMove);
        mountRef.current.removeEventListener('click', onClick);
      }
    };
  }, []);

  // Update 3D Satellites layout when metadata or category filters change
  useEffect(() => {
    const points = pointsMeshRef.current;
    if (!points) return;

    // Filter satellites based on category and query
    const filtered = satellites.filter(sat => {
      const matchesQuery = sat.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           sat.norad_id.includes(searchQuery);
      const matchesCat = selectedCategory === 'All' || sat.category === selectedCategory;
      return matchesQuery && matchesCat;
    });

    // Rebuild mapping references
    satelliteMappingRef.current = filtered;
    const indexMap = new Map<string, number>();
    filtered.forEach((sat, idx) => {
      indexMap.set(sat.name, idx);
    });
    satelliteIndexMapRef.current = indexMap;

    // Update positions and colors in particle system buffer arrays
    const geo = points.geometry;
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = geo.getAttribute('color') as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;

    filtered.forEach((sat, i) => {
      if (!sat.position) return;
      const vec = coordinateToVector(sat.position.lat, sat.position.lon, sat.position.alt);

      posArr[i * 3] = vec.x;
      posArr[i * 3 + 1] = vec.y;
      posArr[i * 3 + 2] = vec.z;

      // Color mapping by category
      let r = 0.0, g = 0.94, b = 1.0; // Cyan default
      if (sat.category.includes("Starlink")) {
        r = 1.0; g = 0.0; b = 1.0; // Magenta
      } else if (sat.category.includes("Station")) {
        r = 0.0; g = 1.0; b = 0.4; // Green
      } else if (sat.category.includes("Observation")) {
        r = 1.0; g = 0.65; b = 0.0; // Orange
      } else if (sat.category.includes("Weather")) {
        r = 1.0; g = 1.0; b = 0.0; // Yellow
      } else if (sat.category.includes("Navigation")) {
        r = 0.54; g = 0.17; b = 0.89; // Purple
      }

      colArr[i * 3] = r;
      colArr[i * 3 + 1] = g;
      colArr[i * 3 + 2] = b;
    });

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    geo.setDrawRange(0, filtered.length);

    // Update selected pulse highlight sphere position
    const isSelected = filtered.find(s => s.name === selectedSatName);
    if (isSelected && isSelected.position && selectionMeshRef.current) {
      const vec = coordinateToVector(isSelected.position.lat, isSelected.position.lon, isSelected.position.alt);
      selectionMeshRef.current.position.copy(vec);
      selectionMeshRef.current.visible = true;

      // Fetch trail path coordinates from backend on selection
      fetch(`/api/global-intel/satellites/orbit-path?tle1=${encodeURIComponent(isSelected.tle_line1)}&tle2=${encodeURIComponent(isSelected.tle_line2)}`)
        .then(res => res.json())
        .then((orbitCoords: [number, number, number][]) => {
          if (orbitCoords && Array.isArray(orbitCoords)) {
            const pointsList = orbitCoords.map(c => {
              const radius = Math.sqrt(c[0]*c[0] + c[1]*c[1] + c[2]*c[2]);
              const scaledRadius = EARTH_RADIUS + ((radius - 6371.0) / 6371.0) * EARTH_RADIUS * 1.5;
              return new THREE.Vector3(c[0], c[1], c[2]).normalize().multiplyScalar(scaledRadius);
            });
            selectedOrbitRef.current?.geometry.setFromPoints(pointsList);
          }
        })
        .catch(e => console.error("Error drawing orbit trail path:", e));
    } else if (selectionMeshRef.current) {
      selectionMeshRef.current.visible = false;
    }

  }, [satellites, selectedSatName, searchQuery, selectedCategory]);

  // Compute filtered list once to show matching counts
  const filteredList = satellites.filter(sat => {
    const matchesQuery = sat.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         sat.norad_id.includes(searchQuery);
    const matchesCat = selectedCategory === 'All' || sat.category === selectedCategory;
    return matchesQuery && matchesCat;
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-screen text-slate-100 overflow-hidden select-none">
      
      {/* 1. Left panel: Satellite Search and Navigation lists */}
      <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-slate-950/80 flex flex-col h-[50vh] lg:h-auto overflow-hidden">
        
        {/* Header HUD */}
        <div className="p-4 border-b border-slate-850 bg-slate-950/90 flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyber-blue animate-spin-slow" />
            <h2 className="text-xs font-mono font-bold tracking-widest text-slate-200">ORBITAL DATALINKS</h2>
          </div>
          
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search ID, Name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 hover:border-slate-700/80 focus:border-cyber-blue/50 focus:outline-none rounded-lg p-2 pl-9 text-xs text-slate-100 transition-all font-mono placeholder:text-gray-600"
            />
          </div>
        </div>

        {/* Categories Grid Scroll */}
        <div className="p-3 border-b border-slate-850 flex gap-1.5 overflow-x-auto whitespace-nowrap scrollbar-thin">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`p-1.5 px-3 rounded text-[9px] font-mono uppercase tracking-wider border transition-all ${
                selectedCategory === cat
                  ? 'bg-cyber-blue border-cyber-blue text-slate-950 font-bold shadow-glow-blue'
                  : 'bg-slate-900 border-slate-800 text-gray-400 hover:text-slate-200 hover:bg-slate-850'
              }`}
            >
              {cat === 'All' ? 'All Groups' : cat.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Dynamic count indicator summary */}
        <div className="p-2 px-4 bg-slate-900/40 text-[8px] font-mono text-gray-500 border-b border-slate-900 flex justify-between">
          <span>MATCHING ORBITERS: {filteredList.length}</span>
          {filteredList.length > 100 && <span className="text-cyber-blue">SHOWING TOP 100</span>}
        </div>

        {/* Scrollable Satellite Grid list - limited to top 100 elements to avoid DOM overload and rendering lag */}
        <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-slate-900/60 p-2.5 space-y-1">
          {filteredList
            .slice(0, 100)
            .map(sat => {
              const isSelected = sat.name === selectedSatName;
              return (
                <div
                  key={sat.name}
                  onClick={() => setSelectedSatName(sat.name)}
                  className={`group cursor-pointer p-3 rounded-lg flex items-center justify-between transition-all duration-300 border ${
                    isSelected
                      ? 'bg-cyber-blue/10 border-cyber-blue/40 hover:bg-cyber-blue/15'
                      : 'bg-slate-900/40 border-slate-850 hover:bg-slate-900 hover:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`w-2 h-2 rounded-full ${
                      isSelected ? 'bg-cyber-blue animate-ping' : 'bg-slate-500'
                    }`} />
                    <div>
                      <h4 className="text-xs font-mono font-bold tracking-wide text-slate-200 group-hover:text-cyber-blue transition-colors">
                        {sat.name}
                      </h4>
                      <span className="text-[9px] font-mono text-gray-500">NORAD: {sat.norad_id}</span>
                    </div>
                  </div>
                  
                  <div className="text-right font-mono text-[9px]">
                    <span className="text-slate-400 block">{sat.orbitType}</span>
                    <span className="text-gray-500">{sat.country}</span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* 2. Middle panel: Full Screen 3D Earth Globe Canvas */}
      <div className="flex-1 relative bg-slate-950 flex flex-col h-[50vh] lg:h-auto overflow-hidden">
        
        {/* Globe Mount element */}
        <div ref={mountRef} className="absolute inset-0 z-0 cursor-grab active:cursor-grabbing" />

        {/* UI Overlay: Floating System Statistics */}
        <div className="absolute top-4 left-4 z-10 pointer-events-none space-y-2.5 font-mono text-[10px]">
          <div className="glass-panel border border-slate-800/80 p-3 rounded-xl flex items-center gap-4 bg-slate-950/80">
            <Activity className="w-4 h-4 text-cyber-green animate-pulse" />
            <div>
              <span className="text-gray-500 block">SGP4 PROPAGATION:</span>
              <span className="text-slate-200 font-bold">REAL-TIME TELEMETRY STREAM</span>
            </div>
          </div>

          <div className="glass-panel border border-slate-800/80 p-3 rounded-xl flex items-center gap-4 bg-slate-950/80">
            <Database className="w-4 h-4 text-cyber-blue" />
            <div>
              <span className="text-gray-500 block">ACTIVE SATELLITES INDEXED:</span>
              <span className="text-slate-200 font-bold">{satellites.length} CONSTELLATIONS</span>
            </div>
          </div>
        </div>

        {/* UI Overlay: Real-Time Alerts log feed */}
        <div className="absolute bottom-4 left-4 right-4 lg:right-auto lg:w-[420px] z-10 pointer-events-auto max-h-40 overflow-hidden">
          <div className="glass-panel border border-slate-800/80 rounded-xl p-3.5 bg-slate-950/80 flex flex-col gap-2">
            <div className="flex justify-between items-center border-b border-slate-900 pb-1.5">
              <span className="text-[10px] font-mono font-bold tracking-widest text-slate-300 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-cyber-blue animate-pulse" />
                MISSION INTELLIGENCE FEED
              </span>
              <span className="text-[8px] font-mono text-gray-500">REALTIME TELEMETRY</span>
            </div>
            
            <div className="overflow-y-auto space-y-1.5 max-h-24 scrollbar-thin text-[9px] font-mono">
              <AnimatePresence>
                {alerts.map(a => (
                  <motion.div
                     key={a.id}
                     initial={{ opacity: 0, x: -10 }}
                     animate={{ opacity: 1, x: 0 }}
                     exit={{ opacity: 0 }}
                     className="flex items-start gap-2 text-slate-400"
                  >
                    <span className="text-gray-500 font-light">[{new Date(a.timestamp).toLocaleTimeString()}]</span>
                    <span className={
                      a.type === 'conjunction' ? 'text-cyber-red font-bold' : 
                      a.type === 'comms' ? 'text-yellow-400' : 'text-slate-300'
                    }>
                      {a.message}
                    </span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Floating selected details side modal inside Earth module */}
        {displaySat && displaySat.position && (
          <div className="absolute top-4 right-4 z-10 w-80 glass-panel border border-slate-850 rounded-xl bg-slate-950/90 shadow-2xl p-4 flex flex-col gap-3 font-mono text-[10px]">
            <div className="flex justify-between items-start border-b border-slate-850 pb-2">
              <div>
                <span className="text-[8px] text-cyber-blue tracking-widest uppercase block">SELECTED ORBITER</span>
                <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wide">{displaySat.name}</h3>
              </div>
              <span className="bg-slate-900 border border-slate-800 p-1 text-[8px] rounded px-2 text-gray-400 font-bold uppercase">{displaySat.orbitType}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-slate-400 py-1.5 border-b border-slate-850/60">
              <div>
                <span className="text-gray-600 block text-[8px]">NORAD CATALOG ID</span>
                <span className="text-slate-200 font-bold">{displaySat.norad_id}</span>
              </div>
              <div>
                <span className="text-gray-600 block text-[8px]">COUNTRY / OPERATOR</span>
                <span className="text-slate-200 font-bold">{displaySat.country}</span>
              </div>
              <div>
                <span className="text-gray-600 block text-[8px]">MISSION FUNCTION</span>
                <span className="text-slate-200 font-bold">{displaySat.missionType}</span>
              </div>
              <div>
                <span className="text-gray-600 block text-[8px]">VELOCITY (MAGNITUDE)</span>
                <span className="text-cyber-blue font-bold">{displaySat.velocity} KM/S</span>
              </div>
              <div>
                <span className="text-gray-600 block text-[8px]">LAUNCH DATE</span>
                <span className="text-slate-200 font-bold">{displaySat.launchDate || 'N/A'}</span>
              </div>
            </div>

            <div className="space-y-1.5 text-slate-400">
              <div className="flex justify-between">
                <span>LATITUDE:</span>
                <span className="text-slate-200 font-bold">{displaySat.position.lat > 0 ? `${displaySat.position.lat.toFixed(4)}° N` : `${Math.abs(displaySat.position.lat).toFixed(4)}° S`}</span>
              </div>
              <div className="flex justify-between">
                <span>LONGITUDE:</span>
                <span className="text-slate-200 font-bold">{displaySat.position.lon > 0 ? `${displaySat.position.lon.toFixed(4)}° E` : `${Math.abs(displaySat.position.lon).toFixed(4)}° W`}</span>
              </div>
              <div className="flex justify-between border-b border-slate-900 pb-1.5">
                <span>ALTITUDE (LEO APOGEE):</span>
                <span className="text-cyber-blue font-bold">{displaySat.position.alt.toFixed(1)} KM</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[8px] text-gray-500 uppercase">NEXT GROUND PASS:</span>
                <span className="text-cyber-green text-[9px] font-bold">IN T+22 MINUTES</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Right panel: Copernicus Landsat Imagery Timeline & AI Analyst */}
      <div className="w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-slate-800/80 bg-slate-950/80 flex flex-col h-[60vh] lg:h-auto overflow-hidden">
        
        {/* Imagery Header HUD */}
        <div className="p-4 border-b border-slate-850 bg-slate-950/90">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono font-bold tracking-widest text-slate-300 flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-cyber-blue" />
              LATEST AVAILABLE OBSERVATION
            </span>
            <span className="text-[8px] font-mono text-gray-500 uppercase">Sentinel & Landsat</span>
          </div>
          
          {/* Timeframe selector filters */}
          <div className="flex gap-1 bg-slate-900 p-0.5 rounded border border-slate-800 text-[8px] font-mono uppercase">
            {(['all', '24h', 'week', 'month'] as const).map(f => (
              <button
                key={f}
                onClick={() => setTimeFilter(f)}
                className={`flex-1 p-1 rounded transition-colors uppercase ${
                  timeFilter === f ? 'bg-cyber-blue text-slate-950 font-bold' : 'text-gray-500 hover:text-slate-300'
                }`}
              >
                {f === 'all' ? 'All History' : f === '24h' ? 'Last 24h' : f === 'week' ? 'Last Week' : 'Last Month'}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Imagery details viewport */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin">
          
          {/* Timeline Historical Observation Carousels */}
          {selectedSat && selectedSat.missionType === 'Earth Observation' ? (
            imageryTimeline.length > 0 ? (
              <div className="space-y-4">
                
                {/* Observation Metadata HUD */}
                <div className="bg-slate-900/40 border border-slate-850 rounded-xl p-3 space-y-2 font-mono text-[9px]">
                  <div className="flex justify-between">
                    <span className="text-gray-500">LATEST AVAILABLE OBSERVATION:</span>
                    <span className="text-slate-200 font-bold">{selectedImage ? selectedImage.source : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">ACQUISITION TIME:</span>
                    <span className="text-slate-300">{selectedImage ? new Date(selectedImage.timestamp).toLocaleString() : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">CLOUD COVERAGE:</span>
                    <span className={selectedImage && selectedImage.cloudCoverage > 40 ? 'text-cyber-red font-bold' : 'text-cyber-green font-bold'}>
                      {selectedImage ? `${selectedImage.cloudCoverage}%` : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">SPECTRAL SCAN TYPE:</span>
                    <span className="text-slate-300">{selectedImage ? selectedImage.observationType : 'N/A'}</span>
                  </div>
                </div>

                {/* Compare Timeline view with Swipe Slider */}
                {selectedImage && compareImage ? (
                  <div className="space-y-1.5">
                    <span className="text-[8px] font-mono text-gray-500 uppercase tracking-widest block">HISTORICAL SLIDER COMPARISON</span>
                    
                    {/* Visual container of imagery compare */}
                    <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-800 bg-slate-900 group shadow-lg">
                      
                      {/* Base Image (Underneath) */}
                      <img 
                        src={compareImage.imageUrl} 
                        alt="Historical Observation"
                        className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
                      />
                      <div className="absolute bottom-2 left-2 z-10 bg-slate-950/85 border border-slate-800 p-1 px-2 rounded text-[7px] font-mono text-gray-400">
                        BEFORE: {new Date(compareImage.timestamp).toLocaleDateString()}
                      </div>

                      {/* Top Image (Masked) */}
                      <div 
                        className="absolute inset-y-0 left-0 right-0 overflow-hidden"
                        style={{ clipPath: `polygon(0 0, ${compareSliderValue}% 0, ${compareSliderValue}% 100%, 0 100%)` }}
                      >
                        <img 
                          src={selectedImage.imageUrl} 
                          alt="Latest Observation"
                          className="absolute inset-0 w-[352px] lg:w-[350px] h-full object-cover select-none pointer-events-none"
                        />
                        <div className="absolute bottom-2 right-2 z-10 bg-cyber-blue/90 text-slate-950 font-bold p-1 px-2 rounded text-[7px] font-mono">
                          LATEST: {new Date(selectedImage.timestamp).toLocaleDateString()}
                        </div>
                      </div>

                      {/* Slider Control input overlay */}
                      <input 
                        type="range"
                        min="0"
                        max="100"
                        value={compareSliderValue}
                        onChange={(e) => setCompareSliderValue(parseInt(e.target.value))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-25"
                      />

                      {/* Visual separator line of slider */}
                      <div 
                        className="absolute top-0 bottom-0 w-0.5 bg-cyber-blue shadow-glow-blue z-10 pointer-events-none"
                        style={{ left: `${compareSliderValue}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  selectedImage && (
                    <div className="space-y-1.5">
                      <span className="text-[8px] font-mono text-gray-500 uppercase block">LATEST AVAILABLE OBSERVATION IMAGE</span>
                      <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-800 bg-slate-900">
                        <img 
                          src={selectedImage.imageUrl} 
                          alt="Observation View"
                          className="w-full h-full object-cover select-none pointer-events-none"
                        />
                        <div className="absolute bottom-2 right-2 z-10 bg-cyber-blue/90 text-slate-950 font-bold p-1 px-2 rounded text-[7px] font-mono">
                          LATEST: {new Date(selectedImage.timestamp).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  )
                )}

                {/* Timeline thumbnails navigation lists */}
                <div className="space-y-1.5">
                  <span className="text-[8px] font-mono text-gray-500 uppercase tracking-widest block">CHOOSE TIMELINE SCANS</span>
                  <div className="grid grid-cols-3 gap-2">
                    {imageryTimeline.map(img => {
                      const isImgActive = selectedImage?.id === img.id;
                      return (
                        <div
                          key={img.id}
                          onClick={() => setSelectedImage(img)}
                          className={`cursor-pointer rounded-lg overflow-hidden border aspect-video relative transition-all ${
                            isImgActive ? 'border-cyber-blue scale-95 shadow-glow-blue' : 'border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <img src={img.imageUrl} className="w-full h-full object-cover" alt="Scan Thumbnail" />
                          <div className="absolute inset-0 bg-slate-950/40 flex items-center justify-center text-[7px] font-mono font-bold uppercase text-white tracking-tighter">
                            {new Date(img.timestamp).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-6 text-center text-gray-500 border border-slate-850 rounded-xl bg-slate-900/10">
                <Clock className="w-8 h-8 text-gray-600 mb-2 animate-pulse" />
                <span className="text-xs font-mono">NO RECENT GROUND PASS IMAGERY AVAILABLE</span>
                <p className="text-[9px] text-gray-600 mt-1 max-w-xs font-mono">Sentinel sensors require active nadir footprint passage above local ocean grids to trigger capture frames.</p>
              </div>
            )
          ) : (
            <div className="flex flex-col items-center justify-center p-6 text-center text-gray-500 border border-slate-850 rounded-xl bg-slate-900/10">
              <Shield className="w-8 h-8 text-gray-600 mb-2" />
              <span className="text-xs font-mono uppercase">Non-Observation Orbiter</span>
              <p className="text-[9px] text-gray-600 mt-1 max-w-xs font-mono">The selected satellite is configured for {selectedSat ? selectedSat.missionType : 'telemetry'} operations. Image timeline unavailable.</p>
            </div>
          )}

          {/* AI Geological Assistant Panel */}
          {selectedSat && selectedSat.missionType === 'Earth Observation' && selectedImage && (
            <div className="space-y-2 border-t border-slate-900 pt-3">
              <span className="text-[9px] font-mono font-bold tracking-widest text-slate-300 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-cyber-blue animate-pulse" />
                AI COPERNICUS ANALYSIS
              </span>

              <div className="glass-panel border border-slate-850 rounded-xl p-3.5 bg-slate-900/40 relative min-h-36 font-mono text-[9px] text-emerald-400/90 leading-relaxed leading-5">
                {isAiLoading ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/50 rounded-xl">
                    <RefreshCw className="w-5 h-5 text-cyber-blue animate-spin" />
                  </div>
                ) : (
                  <div className="whitespace-pre-wrap select-text font-mono">
                    {typewriterText || 'Initializing neural scans...'}
                    <span className="animate-ping ml-0.5 font-bold">|</span>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>

    </div>
  );
};
