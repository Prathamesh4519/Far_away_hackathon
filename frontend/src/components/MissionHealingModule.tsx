import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Activity,
  Brain,
  CheckCircle2,
  Download,
  Layers,
  Sliders,
  ShieldAlert,
  RefreshCw,
  Server,
  Clock,
  Terminal,
  Check,
  Workflow
} from 'lucide-react';

const EARTH_RADIUS = 2.0;
const ALTITUDE_LEO = 550.0;
const ORBIT_RADIUS = EARTH_RADIUS * (1.0 + ALTITUDE_LEO / 6371.0); // 2.1726 units
const INC = 53.0 * Math.PI / 180.0; // 53 degree inclination

interface SatelliteCandidate {
  id: string;
  name: string;
  visibilityOverlap: string;
  slewMargin: string;
  fuelBudget: number;
  taskConflict: string;
  score: number;
  status: string;
}

interface HexCell {
  id: string;
  score: number;
  status: 'uncovered_critical' | 'uncovered_standard' | 'covered';
  lat: number;
  lng: number;
}

interface LogLine {
  timestamp: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'critical' | 'process';
}

const INITIAL_CANDIDATES: SatelliteCandidate[] = [
  { id: 'SAT-01', name: 'CORTEX Sentinel-1', visibilityOverlap: '42%', slewMargin: '2.1°/s', fuelBudget: 89.2, taskConflict: 'LOW', score: 68, status: 'STANDBY' },
  { id: 'SAT-03', name: 'CORTEX Sentinel-3', visibilityOverlap: '67%', slewMargin: '4.8°/s', fuelBudget: 74.5, taskConflict: 'MEDIUM', score: 72, status: 'STANDBY' },
  { id: 'SAT-05', name: 'CORTEX Sentinel-5', visibilityOverlap: '94%', slewMargin: '1.2°/s', fuelBudget: 91.8, taskConflict: 'NONE', score: 96, status: 'STANDBY' },
  { id: 'SAT-06', name: 'CORTEX Sentinel-6', visibilityOverlap: '35%', slewMargin: '6.1°/s', fuelBudget: 42.1, taskConflict: 'HIGH', score: 45, status: 'STANDBY' }
];

const INITIAL_HEX_CELLS: HexCell[] = [
  { id: 'H3-88229', score: 0.96, status: 'uncovered_critical', lat: -12.1, lng: -60.5 },
  { id: 'H3-88230', score: 0.94, status: 'uncovered_critical', lat: -12.3, lng: -60.2 },
  { id: 'H3-88231', score: 0.92, status: 'uncovered_critical', lat: -11.9, lng: -60.8 },
  { id: 'H3-88232', score: 0.88, status: 'uncovered_critical', lat: -12.5, lng: -59.9 },
  { id: 'H3-88233', score: 0.85, status: 'uncovered_critical', lat: -11.7, lng: -61.1 },
  { id: 'H3-88234', score: 0.82, status: 'uncovered_critical', lat: -12.7, lng: -59.6 },
  { id: 'H3-88235', score: 0.68, status: 'uncovered_standard', lat: -13.0, lng: -60.0 },
  { id: 'H3-88236', score: 0.65, status: 'uncovered_standard', lat: -11.2, lng: -61.5 },
  { id: 'H3-88237', score: 0.61, status: 'uncovered_standard', lat: -13.2, lng: -59.3 },
  { id: 'H3-88238', score: 0.58, status: 'uncovered_standard', lat: -11.0, lng: -61.8 },
  { id: 'H3-88239', score: 0.55, status: 'uncovered_standard', lat: -13.5, lng: -60.5 },
  { id: 'H3-88240', score: 0.52, status: 'uncovered_standard', lat: -10.7, lng: -61.0 },
  { id: 'H3-88241', score: 0.48, status: 'uncovered_standard', lat: -13.7, lng: -59.0 },
  { id: 'H3-88242', score: 0.44, status: 'uncovered_standard', lat: -10.5, lng: -62.2 }
];

interface MissionHealingModuleProps {
  activeConjunction: any;
  satellites: any[];
  sharedCycleState: 'NORMAL' | 'DETECTION' | 'ANALYSIS' | 'DEBATE' | 'SANDBOX' | 'EXECUTION' | 'RESOLUTION' | 'REPLANNING' | 'APPROVAL' | 'READINESS';
  sharedCortexStatus: 'STANDBY' | 'ACTIVE' | 'EXECUTING' | 'REPLANNING';
  sharedManeuverCompleted: boolean;
  sharedFuelRemaining: number;
  sharedSelectedOptionId: string;
  onNavigate: (page: any) => void;
}

export const MissionHealingModule: React.FC<MissionHealingModuleProps> = ({
  activeConjunction,
  satellites,
  sharedCycleState,
  sharedCortexStatus,
  sharedManeuverCompleted,
  sharedFuelRemaining,
  sharedSelectedOptionId,
  onNavigate
}) => {
  // Simulation states
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [simStep, setSimStep] = useState<number>(0); // 0 = Idle, 1 = Threat, 2 = CAM, 3 = GEM, 4 = Gap, 5 = Opt, 6 = Retasking, 7 = Resumed
  const [elapsed, setElapsed] = useState<number>(0);
  const [isCoordinatorFailed, setIsCoordinatorFailed] = useState<boolean>(false);
  const [coordinatorId, setCoordinatorId] = useState<string>('SAT-02');
  const [reElectionActive, setReElectionActive] = useState<boolean>(false);

  // Payload terminal typewriter state
  const [gemText, setGemText] = useState<string>('{}');
  const [gemLatency, setGemLatency] = useState<string>('—');
  const [gapLatency, setGapLatency] = useState<string>('—');
  const [decisionTime, setDecisionTime] = useState<string>('—');
  const [coverageFill, setCoverageFill] = useState<string>('—');
  const [islDelay, setIslDelay] = useState<string>('—');

  // Interactive panels and feeds
  const [hexCells, setHexCells] = useState<HexCell[]>([]);
  const [candidates, setCandidates] = useState<SatelliteCandidate[]>(INITIAL_CANDIDATES);
  const [logLines, setLogLines] = useState<LogLine[]>([]);

  // DOM Refs
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const scrollTerminalRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const gapLabelRef = useRef<HTMLDivElement | null>(null);

  // ThreeJS Refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const satellitesGroupRef = useRef<THREE.Group | null>(null);
  const hexMeshesGroupRef = useRef<THREE.Group | null>(null);
  const islLineRef = useRef<THREE.Line | null>(null);
  const retaskingArcRef = useRef<THREE.Line | null>(null);
  const consensusLinesRef = useRef<Record<string, THREE.Line>>({});
  const satelliteMeshesRef = useRef<Record<string, THREE.Mesh>>({});

  // 7 Stages workflow nodes config
  const stages = [
    { label: 'CORTEX THREAT DETECTED', minStep: 1 },
    { label: 'CAM EXECUTED', minStep: 2 },
    { label: 'GEM BROADCAST', minStep: 3 },
    { label: 'GAP MAPPED', minStep: 4 },
    { label: 'REPLACEMENT SELECTED', minStep: 5 },
    { label: 'RETASKING ISSUED', minStep: 6 },
    { label: 'MISSION RESUMED / INTEGRATED', minStep: 7 }
  ];

  // Helper to format timestamps
  const getLogTimestamp = (t: number) => {
    return `T+${t.toFixed(1).toString().padStart(4, '0')}s`;
  };

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // TRIGGER SIMULATION (LOCAL DEMO)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  const triggerSimulation = () => {
    // Reset all states
    setIsRunning(true);
    setSimStep(1);
    setElapsed(0);
    setGemText('{}');
    setGemLatency('—');
    setGapLatency('—');
    setDecisionTime('—');
    setCoverageFill('—');
    setIslDelay('—');
    setHexCells([]);
    setCandidates(INITIAL_CANDIDATES.map(c => ({ ...c, status: 'STANDBY' })));
    
    // Clear log and push initial entry
    setLogLines([
      { timestamp: 'T+00.0s', message: 'CORTEX: Threat Conjunction identified on SAT-04 path.', type: 'critical' }
    ]);
  };

  // Listen to external CORTEX state updates for cross-tab perfect connectivity
  useEffect(() => {
    if (activeConjunction) {
      const isPostBurn = activeConjunction.status === 'mitigated' || activeConjunction.status === 'resolved' || sharedManeuverCompleted;
      
      if (sharedCycleState === 'DETECTION' || sharedCycleState === 'ANALYSIS' || sharedCycleState === 'DEBATE' || sharedCycleState === 'SANDBOX') {
        // Stage 1: Threat detected
        setSimStep(1);
        setIsRunning(false);
        setElapsed(0);
        setGemText('{}');
        setHexCells([]);
        setCandidates(INITIAL_CANDIDATES.map(c => ({ ...c, status: 'STANDBY' })));
        setLogLines([
          { timestamp: 'T+00.0s', message: `CORTEX: Threat Conjunction alert active on ${activeConjunction.satellite_a || 'SAT-04'} path. Relative Velocity: 13.8 km/s.`, type: 'critical' }
        ]);
      } else if (sharedCycleState === 'EXECUTION' && !isPostBurn) {
        // Stage 2: Burn active
        setSimStep(2);
        setIsRunning(true);
        setLogLines(l => {
          if (l.some(x => x.message.includes('Maneuver burn initiated'))) return l;
          return [
            ...l,
            { timestamp: 'T+00.4s', message: `CAM Executed: Thrusters firing on ${activeConjunction.satellite_a || 'SAT-04'} to achieve miss clearance.`, type: 'warning' }
          ];
        });
      } else if (isPostBurn) {
        // Stages 3-7: Trigger recovery sequencer
        if (simStep >= 3) return;

        setIsRunning(false);
        setSimStep(3); // GEM Broadcast
        setGemLatency('0.42s');
        setIslDelay('220ms');
        
        const relayRoute = isCoordinatorFailed || coordinatorId === 'SAT-03' ? 'SAT-04 → SAT-01 → SAT-03' : 'SAT-04 → SAT-02';
        setLogLines(l => [
          ...l,
          { timestamp: 'T+00.9s', message: `GEM broadcast initiated via Inter-Satellite Link (ISL) path: [${relayRoute}]`, type: 'info' }
        ]);

        const payload = {
          satellite_id: activeConjunction.satellite_a || 'SAT-04',
          threat_type: activeConjunction.threat_type || 'DEBRIS_CONJUNCTION',
          threat_severity: activeConjunction.probability || 0.87,
          cam_start_utc: new Date().toISOString(),
          cam_duration_s: 42.0,
          reintegration_utc: new Date(Date.now() + 1800000).toISOString(),
          imaging_slot: {
            type: 'Polygon',
            coordinates: [[[-60.5, -12.1], [-60.2, -12.3], [-59.9, -12.5], [-60.5, -12.1]]]
          },
          mission_priority: 'P1_GLOBAL_TARGET',
          mission_id: 'MX-2291',
          fuel_post_cam: `${sharedFuelRemaining.toFixed(1)} kg`,
          isl_relay_path: relayRoute.split(' → ')
        };
        setGemText(JSON.stringify(payload, null, 2));

        // T+1.5s: Stage 4 (Gap Mapped)
        setTimeout(() => {
          setSimStep(4);
          setHexCells(INITIAL_HEX_CELLS);
          setLogLines(l => [
            ...l,
            { timestamp: 'T+03.2s', message: 'Coverage Gap Mapper: Footprint deficits catalogued. 14 spatial cells flagged.', type: 'process' }
          ]);
          setGapLatency('2.3s');

          // T+3.0s: Stage 5 (Replacement Selected)
          setTimeout(() => {
            setSimStep(5);
            setCandidates(INITIAL_CANDIDATES.map(c => 
              c.id === 'SAT-05' ? { ...c, status: 'SELECTED' } : c
            ));
            setLogLines(l => [
              ...l,
              { timestamp: 'T+15.0s', message: 'Reassignment Optimizer: SAT-05 elected with suitability score: 96%.', type: 'success' }
            ]);

            // T+4.5s: Stage 6 (Retasking Issued)
            setTimeout(() => {
              setSimStep(6);
              setLogLines(l => [
                ...l,
                { timestamp: 'T+19.1s', message: `Retasking: Constellation Coordinator ${coordinatorId} broadcasted target retask commands. SAT-05 slewing.`, type: 'process' }
              ]);
              setDecisionTime('14.18s');

              // T+6.0s: Stage 7 (Mission Resumed)
              setTimeout(() => {
                setSimStep(7);
                setHexCells(prev => prev.map(c => ({ ...c, status: 'covered' })));
                setLogLines(l => [
                  ...l,
                  { timestamp: 'T+34.0s', message: 'Mission Secured: SAT-05 imaging active. Spatial gap closed. 100% target cover.', type: 'success' },
                  { timestamp: 'T+40.0s', message: `SAT-04 reintegration pipeline arming. Remaining fuel: ${sharedFuelRemaining.toFixed(1)} kg.`, type: 'info' }
                ]);
                setCoverageFill('92.6%');
              }, 1500);

            }, 1500);

          }, 1500);

        }, 1500);
      }
    }
  }, [activeConjunction, sharedCycleState, sharedManeuverCompleted, sharedFuelRemaining, isCoordinatorFailed, coordinatorId]);

  // Use satellites prop to initialize candidate names if available
  useEffect(() => {
    if (satellites && satellites.length > 0) {
      console.log(`MissionHealingModule initialized with ${satellites.length} satellites.`);
    }
  }, [satellites]);

  // coordinator failover election control
  const handleToggleCoordinator = () => {
    if (reElectionActive) return;
    
    setReElectionActive(true);
    setIsCoordinatorFailed(true);
    setLogLines(prev => [
      ...prev,
      { timestamp: getLogTimestamp(elapsed), message: `RESILIENCE: Active Coordinator ${coordinatorId} simulated failure / signal loss. Re-electing...`, type: 'warning' }
    ]);

    setTimeout(() => {
      const nextCoord = coordinatorId === 'SAT-02' ? 'SAT-03' : 'SAT-02';
      setCoordinatorId(nextCoord);
      setIsCoordinatorFailed(false);
      setReElectionActive(false);
      setLogLines(prev => [
        ...prev,
        { timestamp: getLogTimestamp(elapsed), message: `RESILIENCE: Multi-agent consensus reached. ${nextCoord} elected as new Constellation Coordinator.`, type: 'success' }
      ]);
    }, 1200);
  };

  // Timeline orchestrator tick (1s intervals)
  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setElapsed(prev => {
        const nextTime = prev + 1;
        
        // Sequence handlers based on elapsed simulation times
        if (nextTime === 1) {
          // CAM Executed
          setSimStep(2);
          setLogLines(l => [...l, { timestamp: 'T+00.4s', message: 'CAM Executed: Orbit adjustments initiated, attitude slewing active.', type: 'warning' }]);
        }
        else if (nextTime === 2) {
          // GEM Broadcast
          setSimStep(3);
          const relayRoute = isCoordinatorFailed || coordinatorId === 'SAT-03' ? 'SAT-04 → SAT-01 → SAT-03' : 'SAT-04 → SAT-02';
          setLogLines(l => [
            ...l,
            { timestamp: 'T+00.9s', message: `GEM broadcast initiated via Inter-Satellite Link (ISL) path: [${relayRoute}]`, type: 'info' }
          ]);
          setGemLatency('0.42s');
          setIslDelay('220ms');

          // Build GEM JSON
          const payload = {
            satellite_id: 'SAT-04',
            threat_type: 'DEBRIS_CONJUNCTION',
            threat_severity: 0.87,
            cam_start_utc: new Date().toISOString(),
            cam_duration_s: 42.0,
            reintegration_utc: new Date(Date.now() + 1800000).toISOString(),
            imaging_slot: {
              type: 'Polygon',
              coordinates: [[[-60.5, -12.1], [-60.2, -12.3], [-59.9, -12.5], [-60.5, -12.1]]]
            },
            mission_priority: 'P1_GLOBAL_TARGET',
            mission_id: 'MX-2291',
            fuel_post_cam: '71.4%',
            isl_relay_path: relayRoute.split(' → ')
          };
          setGemText(JSON.stringify(payload, null, 2));
        }
        else if (nextTime === 4) {
          // Gap Mapped
          setSimStep(4);
          setHexCells(INITIAL_HEX_CELLS);
          setLogLines(l => [
            ...l,
            { timestamp: 'T+03.2s', message: 'Coverage Gap Mapper: Footprint deficits catalogued. 14 spatial cells flagged.', type: 'process' }
          ]);
          setGapLatency('2.3s');
        }
        else if (nextTime === 15) {
          // Optimizer
          setSimStep(5);
          setCandidates(INITIAL_CANDIDATES.map(c => 
            c.id === 'SAT-05' ? { ...c, status: 'SELECTED' } : c
          ));
          setLogLines(l => [
            ...l,
            { timestamp: 'T+15.0s', message: 'Reassignment Optimizer: SAT-05 elected with suitability score: 96%.', type: 'success' }
          ]);
        }
        else if (nextTime === 19) {
          // Retasking issued
          setSimStep(6);
          setLogLines(l => [
            ...l,
            { timestamp: 'T+19.1s', message: `Retasking: Constellation Coordinator ${coordinatorId} broadcasted target retask commands. SAT-05 slewing.`, type: 'process' }
          ]);
          setDecisionTime('14.18s');
        }
        else if (nextTime === 34) {
          // Mission Resumed
          setSimStep(7);
          // Set all hex cells to covered status
          setHexCells(prev => prev.map(c => ({ ...c, status: 'covered' })));
          setLogLines(l => [
            ...l,
            { timestamp: 'T+34.0s', message: 'Mission Secured: SAT-05 imaging active. Spatial gap closed. 100% target cover.', type: 'success' },
            { timestamp: 'T+40.0s', message: 'SAT-04 reintegration pipeline arming. Orbit stability nominal.', type: 'info' }
          ]);
          setCoverageFill('92.6%');
          setIsRunning(false);
        }

        return nextTime;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, coordinatorId, isCoordinatorFailed]);

  // Autoscroll terminal logger
  useEffect(() => {
    if (scrollTerminalRef.current) {
      scrollTerminalRef.current.scrollTop = scrollTerminalRef.current.scrollHeight;
    }
  }, [logLines]);

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // THREEJS ORBIT AND SCENE SETUP
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  useEffect(() => {
    if (!canvasContainerRef.current) return;

    const width = canvasContainerRef.current.clientWidth;
    const height = canvasContainerRef.current.clientHeight || 400;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x030712, 0.08);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(2, 4, 6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(window.devicePixelRatio);
    canvasContainerRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 15;
    controls.minDistance = 3;

    // Ambient Lighting
    const ambientLight = new THREE.AmbientLight(0x1e293b, 1.8);
    scene.add(ambientLight);

    // Directional Lighting
    const dirLight = new THREE.DirectionalLight(0x00f0ff, 0.8);
    dirLight.position.set(5, 3, 5);
    scene.add(dirLight);

    // Holographic Earth core
    const earthGroup = new THREE.Group();
    const coreGeo = new THREE.SphereGeometry(EARTH_RADIUS, 32, 32);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x070c1b, transparent: true, opacity: 0.85 });
    const core = new THREE.Mesh(coreGeo, coreMat);
    earthGroup.add(core);

    const gridGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.01, 24, 24);
    const gridMat = new THREE.MeshBasicMaterial({
      color: 0x00a8ff,
      wireframe: true,
      transparent: true,
      opacity: 0.2
    });
    const grid = new THREE.Mesh(gridGeo, gridMat);
    earthGroup.add(grid);

    // Equator / meridian highlight lines
    const circleGeo = new THREE.RingGeometry(EARTH_RADIUS + 0.02, EARTH_RADIUS + 0.03, 64);
    const equatorMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.3 });
    const equator = new THREE.Mesh(circleGeo, equatorMat);
    equator.rotation.x = Math.PI / 2;
    earthGroup.add(equator);

    const atmosphereGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.08, 32, 32);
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

    // Starfield Background
    const starsGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(300 * 3);
    for (let i = 0; i < 300 * 3; i++) {
      starPositions[i] = (Math.random() - 0.5) * 40;
    }
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.04, transparent: true, opacity: 0.5 });
    const starField = new THREE.Points(starsGeo, starsMat);
    scene.add(starField);

    // Orbits Groups setup
    const orbitsGroup = new THREE.Group();
    scene.add(orbitsGroup);

    // Generate 3 Walker Delta plane paths
    const drawPlaneOrbit = (planeRaan: number) => {
      const points: THREE.Vector3[] = [];
      const numPoints = 128;
      for (let j = 0; j <= numPoints; j++) {
        const u = (j / numPoints) * Math.PI * 2;
        const ox = ORBIT_RADIUS * (Math.cos(u) * Math.cos(planeRaan) - Math.sin(u) * Math.sin(planeRaan) * Math.cos(INC));
        const oy = ORBIT_RADIUS * (Math.cos(u) * Math.sin(planeRaan) + Math.sin(u) * Math.cos(planeRaan) * Math.cos(INC));
        const oz = ORBIT_RADIUS * (Math.sin(u) * Math.sin(INC));
        points.push(new THREE.Vector3(ox, oy, oz));
      }
      const geom = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.25 });
      orbitsGroup.add(new THREE.Line(geom, mat));
    };
    drawPlaneOrbit(0);
    drawPlaneOrbit((2 * Math.PI) / 3);
    drawPlaneOrbit((4 * Math.PI) / 3);

    // Satellites setup
    const satellitesGroup = new THREE.Group();
    scene.add(satellitesGroup);
    satellitesGroupRef.current = satellitesGroup;

    // Coverage Deficit Map hex overlays
    const hexGroup = new THREE.Group();
    earthGroup.add(hexGroup);
    hexMeshesGroupRef.current = hexGroup;

    // ISL path line
    const islGeom = new THREE.BufferGeometry();
    const islMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.8, linewidth: 2 });
    const islLine = new THREE.Line(islGeom, islMat);
    scene.add(islLine);
    islLineRef.current = islLine;

    // Retasking Command beam line
    const retaskGeom = new THREE.BufferGeometry();
    const retaskMat = new THREE.LineBasicMaterial({ color: 0x00ff66, transparent: true, opacity: 0.8, linewidth: 2 });
    const retaskLine = new THREE.Line(retaskGeom, retaskMat);
    scene.add(retaskLine);
    retaskingArcRef.current = retaskLine;

    // Consensus search lines group
    const consensusLinesGroup = new THREE.Group();
    scene.add(consensusLinesGroup);

    const consensusLines: Record<string, THREE.Line> = {};
    const candidateIds = ['SAT-01', 'SAT-03', 'SAT-05', 'SAT-06'];

    candidateIds.forEach(id => {
      const geom = new THREE.BufferGeometry();
      const color = id === 'SAT-05' ? 0x00ff66 : id === 'SAT-03' ? 0xffcc00 : 0x64748b;
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: id === 'SAT-05' ? 0.8 : 0.45,
        linewidth: id === 'SAT-05' ? 2 : 1
      });
      const line = new THREE.Line(geom, mat);
      consensusLinesGroup.add(line);
      consensusLines[id] = line;
    });
    consensusLinesRef.current = consensusLines;

    // Animation Loop variables
    let animId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const time = clock.getElapsedTime();

      // Earth spin
      earthGroup.rotation.y = time * 0.03;

      // 6 Walker Delta satellite configurations
      const satsConfig = [
        { id: 'SAT-01', plane: 0, phase: 0 },
        { id: 'SAT-02', plane: 0, phase: Math.PI },
        { id: 'SAT-03', plane: 1, phase: Math.PI / 3 },
        { id: 'SAT-04', plane: 1, phase: (4 * Math.PI) / 3 },
        { id: 'SAT-05', plane: 2, phase: (2 * Math.PI) / 3 },
        { id: 'SAT-06', plane: 2, phase: (5 * Math.PI) / 3 }
      ];

      // Clean existing satellite dots
      while (satellitesGroup.children.length > 0) {
        satellitesGroup.remove(satellitesGroup.children[0]);
      }
      const updatedMeshes: Record<string, THREE.Mesh> = {};

      satsConfig.forEach((config) => {
        const raan = (config.plane * 2 * Math.PI) / 3;
        // Normal orbital propagation speed
        let orbitalSpeed = 0.1;
        let phase = config.phase + time * orbitalSpeed;

        // Space mechanics: if SAT-04 fires CAM, alter its orbit radius
        let currentRad = ORBIT_RADIUS;
        if (config.id === 'SAT-04' && simStep >= 2) {
          currentRad = ORBIT_RADIUS + 0.15 * Math.min(1.0, (time % 5) / 5);
        }

        const sx = currentRad * (Math.cos(phase) * Math.cos(raan) - Math.sin(phase) * Math.sin(raan) * Math.cos(INC));
        const sy = currentRad * (Math.cos(phase) * Math.sin(raan) + Math.sin(phase) * Math.cos(raan) * Math.cos(INC));
        const sz = currentRad * (Math.sin(phase) * Math.sin(INC));

        // Colors based on loop simulation state
        let color = 0x00f0ff; // cyber blue nominal
        let size = 0.05;

        if (config.id === 'SAT-04') {
          // Threatened
          if (simStep >= 1) {
            color = 0xff0055; // Red pulse
            size = 0.07 + 0.02 * Math.sin(time * 12);
          }
        } else if (config.id === coordinatorId) {
          // Coordinator satellite
          color = 0x3b82f6; // Darker blue
          size = 0.06;
        } else if (config.id === 'SAT-05' && simStep >= 5) {
          // Selected replacement
          color = 0x00ff66; // cyber-green
          size = 0.06 + 0.01 * Math.sin(time * 6);
        }

        // Render dot
        const geom = new THREE.SphereGeometry(size, 8, 8);
        const mat = new THREE.MeshBasicMaterial({ color });
        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(sx, sy, sz);
        satellitesGroup.add(mesh);
        updatedMeshes[config.id] = mesh;
      });

      satelliteMeshesRef.current = updatedMeshes;

      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // DYNAMIC CONNECTIONS: ISL AND RETASKING LINES
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      const mesh04 = updatedMeshes['SAT-04'];
      const meshCoord = updatedMeshes[coordinatorId];
      const mesh05 = updatedMeshes['SAT-05'];

      // Draw ISL path if GEM broadcast active (simStep >= 3)
      if (simStep >= 3 && mesh04 && meshCoord && islLineRef.current) {
        islLineRef.current.visible = true;
        const pts = [mesh04.position.clone(), meshCoord.position.clone()];
        islLineRef.current.geometry.setFromPoints(pts);
      } else if (islLineRef.current) {
        islLineRef.current.visible = false;
      }

      // Draw Retasking Beam if selection active (simStep >= 6)
      if (simStep >= 6 && meshCoord && mesh05 && retaskingArcRef.current) {
        retaskingArcRef.current.visible = true;
        const pts = [meshCoord.position.clone(), mesh05.position.clone()];
        retaskingArcRef.current.geometry.setFromPoints(pts);
      } else if (retaskingArcRef.current) {
        retaskingArcRef.current.visible = false;
      }

      // Draw consensus search lines if replacement phase active (simStep >= 5)
      const candidateIds = ['SAT-01', 'SAT-03', 'SAT-05', 'SAT-06'];
      candidateIds.forEach(id => {
        const line = consensusLinesRef.current[id];
        const destMesh = updatedMeshes[id];
        if (line) {
          if (simStep >= 5 && meshCoord && destMesh) {
            line.visible = true;
            const pts = [meshCoord.position.clone(), destMesh.position.clone()];
            line.geometry.setFromPoints(pts);
          } else {
            line.visible = false;
          }
        }
      });

      // 2D Projection for Satellite HUD Labels
      const container = canvasContainerRef.current;
      if (container) {
        const w = container.clientWidth;
        const h = container.clientHeight || 400;

        satsConfig.forEach((config) => {
          const mesh = updatedMeshes[config.id];
          const labelEl = labelRefs.current[config.id];
          if (mesh && labelEl) {
            const tempV = new THREE.Vector3();
            mesh.getWorldPosition(tempV);

            // Calculate front-hemisphere visibility
            const dot = tempV.clone().normalize().dot(camera.position.clone().normalize());

            // Project to screen space
            tempV.project(camera);

            const inScreen = Math.abs(tempV.x) <= 1.05 && Math.abs(tempV.y) <= 1.05 && tempV.z <= 1.0;
            const isVisible = inScreen && (dot > 0.15);

            // Determine if label is active for this step
            let showLabel = false;
            if (config.id === 'SAT-04') {
              showLabel = (simStep >= 1);
            } else if (config.id === coordinatorId) {
              showLabel = (simStep >= 3);
            } else if (config.id === 'SAT-01' || config.id === 'SAT-03' || config.id === 'SAT-05' || config.id === 'SAT-06') {
              showLabel = (simStep >= 5);
            }

            if (isVisible && showLabel) {
              const x = (tempV.x * 0.5 + 0.5) * w;
              const y = (-(tempV.y * 0.5) + 0.5) * h;
              labelEl.style.left = `${x}px`;
              labelEl.style.top = `${y - 12}px`;
              labelEl.style.display = 'block';
              labelEl.style.opacity = '1';
            } else {
              labelEl.style.opacity = '0';
              labelEl.style.display = 'none';
            }
          }
        });

        // 2D Projection for Coverage Gap HUD Label
        const gapLabelEl = gapLabelRef.current;
        if (gapLabelEl) {
          const hexGroup = hexMeshesGroupRef.current;
          const gapMesh = hexGroup && hexGroup.children[0]; // first child is the footprint Ring
          if (gapMesh && simStep >= 4) {
            const tempV = new THREE.Vector3();
            gapMesh.getWorldPosition(tempV);

            const dot = tempV.clone().normalize().dot(camera.position.clone().normalize());

            tempV.project(camera);

            const inScreen = Math.abs(tempV.x) <= 1.05 && Math.abs(tempV.y) <= 1.05 && tempV.z <= 1.0;
            const isVisible = inScreen && (dot > 0.15);

            if (isVisible) {
              const x = (tempV.x * 0.5 + 0.5) * w;
              const y = (-(tempV.y * 0.5) + 0.5) * h;
              gapLabelEl.style.left = `${x}px`;
              gapLabelEl.style.top = `${y - 12}px`;
              gapLabelEl.style.display = 'block';
              gapLabelEl.style.opacity = '1';
            } else {
              gapLabelEl.style.opacity = '0';
              gapLabelEl.style.display = 'none';
            }
          } else {
            gapLabelEl.style.opacity = '0';
            gapLabelEl.style.display = 'none';
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!canvasContainerRef.current) return;
      const w = canvasContainerRef.current.clientWidth;
      const h = canvasContainerRef.current.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [coordinatorId, simStep]);

  // Render hex cells inside the 3D scene (South America footprint region)
  useEffect(() => {
    const hexGroup = hexMeshesGroupRef.current;
    if (!hexGroup) return;

    // Clear old meshes
    while (hexGroup.children.length > 0) {
      hexGroup.remove(hexGroup.children[0]);
    }

    if (simStep < 4) return; // Gap not mapped yet

    // Draw footprint translucency base
    const footprintGeo = new THREE.RingGeometry(0.3, 0.32, 32);
    const footprintMat = new THREE.MeshBasicMaterial({ color: 0xff0055, side: THREE.DoubleSide, transparent: true, opacity: 0.25 });
    const footprint = new THREE.Mesh(footprintGeo, footprintMat);
    // Center it on South America (lat -12, lng -60)
    const latRad = -12 * Math.PI / 180;
    const lngRad = -60 * Math.PI / 180;
    const fx = (EARTH_RADIUS + 0.02) * Math.cos(latRad) * Math.cos(lngRad);
    const fy = (EARTH_RADIUS + 0.02) * Math.cos(latRad) * Math.sin(lngRad);
    const fz = (EARTH_RADIUS + 0.02) * Math.sin(latRad);
    footprint.position.set(fx, fy, fz);
    footprint.lookAt(0, 0, 0);
    hexGroup.add(footprint);

    // Draw 14 tiny hexagons representing cell status
    INITIAL_HEX_CELLS.forEach((cell) => {
      const isSecResumed = simStep === 7;
      let color = 0xff9900; // standard yellow
      if (isSecResumed) {
        color = 0x00ff66; // covered green
      } else if (cell.status === 'uncovered_critical') {
        color = 0xff0055; // critical red
      }

      const hexGeom = new THREE.CircleGeometry(0.025, 6);
      const hexMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
      const hexMesh = new THREE.Mesh(hexGeom, hexMat);

      // Offset slightly from South America center
      const clat = cell.lat * Math.PI / 180;
      const clng = cell.lng * Math.PI / 180;
      const hx = (EARTH_RADIUS + 0.03) * Math.cos(clat) * Math.cos(clng);
      const hy = (EARTH_RADIUS + 0.03) * Math.cos(clat) * Math.sin(clng);
      const hz = (EARTH_RADIUS + 0.03) * Math.sin(clat);

      hexMesh.position.set(hx, hy, hz);
      hexMesh.lookAt(0, 0, 0);
      hexGroup.add(hexMesh);
    });

  }, [simStep]);

  return (
    <div className="flex-1 p-4 flex flex-col space-y-4 max-w-7xl w-full mx-auto overflow-y-auto font-mono text-xs">
      
      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION A: CLOSED-LOOP STATUS BANNER (HERO)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col space-y-3.5 shadow-md">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="space-y-0.5">
            <span className="text-[10px] text-gray-500 uppercase block tracking-wider">
              CORTEX AUTONOMOUS PROTOCOL &mdash; Status: <span className="text-cyber-blue font-bold">{sharedCortexStatus}</span>
            </span>
            <h2 className="text-sm font-black text-slate-100 flex items-center gap-1.5">
              <Workflow className="w-4.5 h-4.5 text-cyber-blue animate-pulse" />
              CLOSED-LOOP SELF-HEALING LAYER
            </h2>
          </div>

          <div className="flex items-center gap-4.5">
            {/* Loop timer countdown / elapsed */}
            <div className="bg-slate-950/80 border border-slate-900 px-3 py-1.5 rounded-lg flex items-center gap-3 select-none">
              <Clock className="w-4 h-4 text-cyber-blue animate-pulse" />
              <div>
                <span className="text-[8px] text-gray-500 uppercase block">LOOP TRANSIT</span>
                <span className="text-sm font-bold text-cyber-blue font-mono glow-text-blue">
                  {elapsed > 0 ? `${elapsed.toFixed(1)}s` : '00.0s'}
                </span>
              </div>
              <div className="text-[8px] border-l border-slate-900 pl-3">
                <span className="text-gray-500 block uppercase">TARGET</span>
                <span className="text-slate-400 font-bold font-mono">&lt; 35.0s</span>
              </div>
            </div>

            {/* Trigger Button */}
            <button
              onClick={triggerSimulation}
              disabled={isRunning}
              className={`font-black p-2.5 px-5 rounded-lg text-[11px] uppercase tracking-wider flex items-center gap-2 transition-all duration-300 shadow-glow-red ${
                isRunning 
                  ? 'bg-slate-900 text-gray-600 border border-slate-850 cursor-not-allowed shadow-none' 
                  : 'bg-cyber-red hover:bg-cyber-red/80 text-slate-950 border border-cyber-red/30 cursor-pointer'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              TRIGGER THREAT SIMULATION
            </button>
          </div>
        </div>

        {/* 7-Stage Node Strip Pipeline */}
        <div className="grid grid-cols-2 md:grid-cols-7 gap-2.5 pt-2 border-t border-slate-900/60 select-none">
          {stages.map((stage, idx) => {
            const num = idx + 1;
            const isCompleted = simStep > stage.minStep || (simStep === 7 && num === 7);
            const isActive = simStep === stage.minStep && (simStep !== 7 || num !== 7);
            
            return (
              <div 
                key={idx} 
                className={`p-2.5 rounded-lg border text-center transition-all duration-500 flex flex-col justify-between items-center space-y-1.5 ${
                  isCompleted 
                    ? 'bg-cyber-green/5 border-cyber-green/30 text-cyber-green shadow-[0_0_10px_rgba(0,255,102,0.04)]' 
                    : isActive 
                    ? 'bg-cyber-blue/10 border-cyber-blue/60 text-cyber-blue shadow-glow-blue animate-pulse' 
                    : 'bg-slate-950/20 border-slate-900/80 text-slate-600'
                }`}
              >
                <div className="flex items-center gap-1 text-[9px] font-bold">
                  {isCompleted ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : isActive ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-cyber-blue animate-ping" />
                  ) : null}
                  <span>STAGE 0{num}</span>
                </div>
                <div className="text-[7.5px] leading-tight font-black uppercase text-center max-w-[100px] line-clamp-2">
                  {stage.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION B: 3D CONSTELLATION VIEW & SECTION D: Heatmap (Grid layout)
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column: 3D Globe Visualization + Consensus Explanation Panel */}
        <div className="lg:col-span-2 glass-panel border border-slate-800/80 rounded-xl relative overflow-hidden flex flex-col md:flex-row min-h-[420px]">
          {/* Left Canvas Wrapper */}
          <div className="flex-[2] relative flex flex-col min-h-[300px] md:min-h-0">
            {/* Header Indicators */}
            <div className="absolute top-4 left-4 z-10 pointer-events-none text-left select-none text-cyber-blue space-y-1">
              <div className="flex items-center gap-2 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-blue animate-ping"></span>
                <span>ORBIT PROPAGATION: WALKER DELTA 3D</span>
              </div>
              <div className="text-[7.5px] text-gray-500 font-bold uppercase">Inclination: 53.0° | Alt: 550km (LEO)</div>
            </div>

            <div className="absolute top-4 right-4 z-10 pointer-events-none text-right select-none text-gray-500 text-[8.5px] uppercase">
              <div>Constellation Coord: <span className="text-cyber-blue font-bold">{coordinatorId}</span></div>
              <div>Decentralized reelection status: <span className="text-cyber-green font-bold">ACTIVE</span></div>
            </div>

            {/* Canvas Render Container */}
            <div ref={canvasContainerRef} className="w-full flex-grow bg-[#030712]/30 relative" />

            {/* HUD Labels Overlay */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
              {/* SAT-04 Threat Label */}
              <div 
                ref={el => { labelRefs.current['SAT-04'] = el; }}
                className="absolute transform -translate-x-1/2 -translate-y-full mb-3 bg-slate-950/95 border border-cyber-red/60 rounded px-2.5 py-2 text-[8px] text-slate-300 w-44 font-mono shadow-[0_0_15px_rgba(255,0,85,0.25)] transition-opacity duration-150 pointer-events-auto select-none opacity-0 hidden"
              >
                <div className="flex justify-between items-center border-b border-cyber-red/30 pb-1 mb-1">
                  <span className="text-cyber-red font-black">SAT-04 (CORTEX-4)</span>
                  <span className="bg-cyber-red/20 text-cyber-red px-1 rounded text-[7px] font-bold animate-pulse">THREAT CAM</span>
                </div>
                <div className="space-y-0.5 text-gray-400">
                  <div>Status: <span className="text-cyber-orange">Orbit Maneuvering</span></div>
                  <div>Fuel Burn: <span className="text-slate-200">{sharedFuelRemaining.toFixed(1)} kg remaining</span></div>
                  <div>Conjunction Probability: <span className="text-cyber-red font-bold">87%</span></div>
                </div>
                {/* Connector arrow pointing down */}
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
                {/* Green/red pulse dot at bottom */}
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-1.5 h-1.5 bg-cyber-red rounded-full animate-ping" />
              </div>

              {/* SAT-02 Coordinator Label */}
              <div 
                ref={el => { labelRefs.current['SAT-02'] = el; }}
                className={`absolute transform -translate-x-1/2 -translate-y-full mb-3 bg-slate-950/95 border ${coordinatorId === 'SAT-02' ? 'border-cyber-blue/60 shadow-[0_0_15px_rgba(59,130,246,0.25)]' : 'border-slate-800'} rounded px-2.5 py-2 text-[8px] text-slate-300 w-44 font-mono transition-opacity duration-150 pointer-events-auto select-none opacity-0 hidden`}
              >
                {coordinatorId === 'SAT-02' ? (
                  <>
                    <div className="flex justify-between items-center border-b border-cyber-blue/30 pb-1 mb-1">
                      <span className="text-cyber-blue font-black">SAT-02 (COORDINATOR)</span>
                      <span className="bg-cyber-blue/20 text-cyber-blue px-1 rounded text-[7px] font-bold">ACTIVE</span>
                    </div>
                    <div className="space-y-0.5 text-gray-400">
                      <div>Role: <span className="text-slate-200">Consensus Leader</span></div>
                      <div>State: <span className="text-cyber-green">Nominal</span></div>
                      <div>ISL Relay: <span className="text-cyber-blue font-bold">Active</span></div>
                    </div>
                    <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
                    <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-1.5 h-1.5 bg-cyber-blue rounded-full animate-ping" />
                  </>
                ) : (
                  <>
                    <div className="flex justify-between items-center border-b border-slate-800 pb-1 mb-1">
                      <span className="text-slate-200 font-black">SAT-02 (Sentinel-2)</span>
                      <span className="bg-slate-800 text-slate-400 px-1 rounded text-[7px] font-bold">STANDBY</span>
                    </div>
                    <div className="space-y-0.5 text-gray-400">
                      <div>Status: <span className="text-slate-200">Standby Node</span></div>
                      <div>Fuel Budget: <span className="text-slate-200">88.5%</span></div>
                      <div>Task Conflict: <span className="text-cyber-green font-bold">NONE</span></div>
                    </div>
                    <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
                  </>
                )}
              </div>

              {/* SAT-01 Evaluation Label */}
              <div 
                ref={el => { labelRefs.current['SAT-01'] = el; }}
                className="absolute transform -translate-x-1/2 -translate-y-full mb-3 bg-slate-950/95 border border-slate-800 rounded px-2.5 py-2 text-[8px] text-slate-300 w-44 font-mono shadow-md transition-opacity duration-150 pointer-events-auto select-none opacity-0 hidden"
              >
                <div className="flex justify-between items-center border-b border-slate-800 pb-1 mb-1">
                  <span className="text-slate-200 font-black">SAT-01 (Sentinel-1)</span>
                  <span className="bg-cyber-red/10 text-cyber-red border border-cyber-red/20 px-1 rounded text-[7px] font-bold">REJECTED</span>
                </div>
                <div className="space-y-0.5 text-gray-400">
                  <div>Suitability Score: <span className="text-cyber-red font-bold">68%</span></div>
                  <div>Overlap Area: <span className="text-slate-200">42% (Low)</span></div>
                  <div>Slew Margin: <span className="text-slate-200">2.1°/s</span></div>
                  <div>Task Conflict: <span className="text-cyber-green">NONE</span></div>
                </div>
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
              </div>

              {/* SAT-03 Evaluation Label */}
              <div 
                ref={el => { labelRefs.current['SAT-03'] = el; }}
                className={`absolute transform -translate-x-1/2 -translate-y-full mb-3 bg-slate-950/95 border ${coordinatorId === 'SAT-03' ? 'border-cyber-blue/60 shadow-[0_0_15px_rgba(59,130,246,0.25)]' : 'border-slate-800'} rounded px-2.5 py-2 text-[8px] text-slate-300 w-44 font-mono transition-opacity duration-150 pointer-events-auto select-none opacity-0 hidden`}
              >
                {coordinatorId === 'SAT-03' ? (
                  <>
                    <div className="flex justify-between items-center border-b border-cyber-blue/30 pb-1 mb-1">
                      <span className="text-cyber-blue font-black">SAT-03 (COORDINATOR)</span>
                      <span className="bg-cyber-blue/20 text-cyber-blue px-1 rounded text-[7px] font-bold">ACTIVE</span>
                    </div>
                    <div className="space-y-0.5 text-gray-400">
                      <div>Role: <span className="text-slate-200">Consensus Leader (Backup)</span></div>
                      <div>State: <span className="text-cyber-green">Nominal</span></div>
                      <div>ISL Relay: <span className="text-cyber-blue font-bold">Active</span></div>
                    </div>
                    <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
                    <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-1.5 h-1.5 bg-cyber-blue rounded-full animate-ping" />
                  </>
                ) : (
                  <>
                    <div className="flex justify-between items-center border-b border-slate-800 pb-1 mb-1">
                      <span className="text-slate-200 font-black">SAT-03 (Sentinel-3)</span>
                      <span className="bg-cyber-orange/10 text-cyber-orange border border-cyber-orange/20 px-1 rounded text-[7px] font-bold">REJECTED</span>
                    </div>
                    <div className="space-y-0.5 text-gray-400">
                      <div>Suitability Score: <span className="text-cyber-orange font-bold">72%</span></div>
                      <div>Overlap Area: <span className="text-slate-200">67%</span></div>
                      <div>Slew Margin: <span className="text-slate-200">4.8°/s</span></div>
                      <div>Task Conflict: <span className="text-cyber-orange">MEDIUM (RF Link)</span></div>
                    </div>
                    <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
                  </>
                )}
              </div>

              {/* SAT-05 Evaluation / Elected Label */}
              <div 
                ref={el => { labelRefs.current['SAT-05'] = el; }}
                className={`absolute transform -translate-x-1/2 -translate-y-full mb-3 bg-slate-950/95 border ${simStep === 7 ? 'border-cyber-green/60' : 'border-cyber-green/80'} rounded px-2.5 py-2 text-[8px] text-slate-300 w-44 font-mono shadow-[0_0_15px_rgba(0,255,102,0.3)] transition-opacity duration-150 pointer-events-auto select-none opacity-0 hidden`}
              >
                <div className="flex justify-between items-center border-b border-cyber-green/30 pb-1 mb-1">
                  <span className="text-cyber-green font-black">SAT-05 (Sentinel-5)</span>
                  <span className={`bg-cyber-green/20 text-cyber-green px-1 rounded text-[7px] font-bold ${simStep === 7 ? '' : 'animate-pulse'}`}>
                    {simStep === 7 ? 'ACTIVE HEALING' : 'ELECTED REPLACEMENT'}
                  </span>
                </div>
                <div className="space-y-0.5 text-gray-400">
                  <div>Suitability Score: <span className="text-cyber-green font-bold">96% (Elected)</span></div>
                  <div>Overlap Area: <span className="text-slate-200">94% (Max)</span></div>
                  <div>Slew Margin: <span className="text-slate-200">1.2°/s</span></div>
                  <div>Task Conflict: <span className="text-cyber-green font-bold">NONE</span></div>
                </div>
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-1.5 h-1.5 bg-cyber-green rounded-full animate-ping" />
              </div>

              {/* SAT-06 Evaluation Label */}
              <div 
                ref={el => { labelRefs.current['SAT-06'] = el; }}
                className="absolute transform -translate-x-1/2 -translate-y-full mb-3 bg-slate-950/95 border border-slate-800 rounded px-2.5 py-2 text-[8px] text-slate-300 w-44 font-mono shadow-md transition-opacity duration-150 pointer-events-auto select-none opacity-0 hidden"
              >
                <div className="flex justify-between items-center border-b border-slate-800 pb-1 mb-1">
                  <span className="text-slate-200 font-black">SAT-06 (Sentinel-6)</span>
                  <span className="bg-cyber-red/10 text-cyber-red border border-cyber-red/20 px-1 rounded text-[7px] font-bold">REJECTED</span>
                </div>
                <div className="space-y-0.5 text-gray-400">
                  <div>Suitability Score: <span className="text-cyber-red font-bold">45%</span></div>
                  <div>Overlap Area: <span className="text-slate-200">35% (Poor)</span></div>
                  <div>Slew Margin: <span className="text-slate-200">6.1°/s (Slow)</span></div>
                  <div>Task Conflict: <span className="text-cyber-red font-bold">HIGH (P0 Scan)</span></div>
                </div>
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
              </div>

              {/* South America Coverage Gap Label */}
              <div 
                ref={gapLabelRef}
                className={`absolute transform -translate-x-1/2 -translate-y-full mb-3 bg-slate-950/95 border ${simStep === 7 ? 'border-cyber-green/60' : 'border-cyber-red/80'} rounded px-2.5 py-2 text-[8px] text-slate-300 w-44 font-mono shadow-[0_0_15px_rgba(239,68,68,0.25)] transition-opacity duration-150 pointer-events-auto select-none opacity-0 hidden`}
              >
                <div className="flex justify-between items-center border-b border-slate-800 pb-1 mb-1">
                  <span className={simStep === 7 ? 'text-cyber-green font-black' : 'text-cyber-red font-black'}>
                    {simStep === 7 ? 'GAP SOLVED' : 'COVERAGE GAP'}
                  </span>
                  <span className={`px-1 rounded text-[7px] font-bold ${simStep === 7 ? 'bg-cyber-green/20 text-cyber-green' : 'bg-cyber-red/20 text-cyber-red animate-pulse'}`}>
                    {simStep === 7 ? '100% COVERED' : 'CRITICAL DEFICIT'}
                  </span>
                </div>
                <div className="space-y-0.5 text-gray-400">
                  <div>Target: <span className="text-slate-200">South America Sector</span></div>
                  <div>Area Size: <span className="text-slate-200">14 spatial cells</span></div>
                  <div>Assigned Sat: <span className={simStep === 7 ? 'text-cyber-green font-bold' : 'text-slate-500 font-bold'}>
                    {simStep === 7 ? 'SAT-05 (Active)' : 'NONE (Pending)'}
                  </span></div>
                </div>
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-full w-0 h-0 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-slate-950/95" />
                <div className={`absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 w-1.5 h-1.5 ${simStep === 7 ? 'bg-cyber-green' : 'bg-cyber-red'} rounded-full animate-ping`} />
              </div>
            </div>

            {/* Color Code Legend */}
            <div className="absolute bottom-4 left-4 z-10 bg-slate-950/80 border border-slate-900 rounded-lg p-2.5 flex flex-wrap gap-3.5 text-[8.5px] uppercase tracking-wider font-bold">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-cyber-blue shrink-0" />
                <span className="text-slate-400">Nominal</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-cyber-red shrink-0" />
                <span className="text-slate-400">Threat / Gap</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-[#3b82f6] shrink-0" />
                <span className="text-slate-400">Coordinator</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-cyber-green shrink-0" />
                <span className="text-slate-400">Replacement</span>
              </div>
            </div>
          </div>

          {/* Right Decision Rationale Explanation Panel */}
          <div className="flex-1 border-t md:border-t-0 md:border-l border-slate-800/80 bg-[#090e1c]/60 p-4 flex flex-col justify-between font-mono text-[9.5px] leading-relaxed">
            <div className="space-y-3">
              <div className="border-b border-slate-800 pb-2 flex justify-between items-center">
                <h4 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Brain className="w-4 h-4 text-cyber-green animate-pulse" />
                  CONSENSUS DECISION LOG
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onNavigate('cortex')}
                    className="text-[7.5px] text-cyber-blue hover:text-cyber-blue/80 font-bold uppercase tracking-widest border border-cyber-blue/20 bg-cyber-blue/5 px-1.5 py-0.5 rounded transition-all duration-300"
                  >
                    &larr; CORTEX
                  </button>
                  <span className="text-[7.5px] text-gray-500 uppercase font-mono">STATUS: {simStep >= 5 ? 'RESOLVED' : simStep >= 3 ? 'SEARCHING' : 'STANDBY'}</span>
                </div>
              </div>

              {simStep < 3 ? (
                <div className="h-48 flex flex-col items-center justify-center text-center text-slate-500 border border-dashed border-slate-800/60 rounded p-4 uppercase select-none">
                  <Activity className="w-6 h-6 text-slate-600 mb-2 animate-pulse" />
                  No Active Search Run
                  <span className="text-[7.5px] text-gray-600 mt-1 block">Awaiting CAM Trigger to start peer querying</span>
                </div>
              ) : (
                <div className="space-y-3 overflow-y-auto max-h-[320px] pr-1">
                  <div className="text-slate-400 leading-normal border-b border-slate-900 pb-2">
                    <span className="text-cyber-blue font-bold">ISL CONSENSUS QUERY:</span> Coordinator satellite <strong className="text-slate-200">{coordinatorId}</strong> queried neighboring nodes within line-of-sight propagation vector.
                  </div>

                  <div className="space-y-2.5">
                    {/* SAT-05 (Elected) */}
                    <div className={`p-2 rounded border transition-all duration-300 ${simStep >= 5 ? 'bg-cyber-green/5 border-cyber-green/30 text-slate-300' : 'bg-slate-950/40 border-slate-900'}`}>
                      <div className="flex justify-between items-center mb-1">
                        <strong className="text-cyber-green font-bold">SAT-05 (CORTEX Sentinel-5)</strong>
                        <span className={`px-1.5 rounded text-[8px] font-bold font-mono leading-none ${simStep >= 5 ? 'text-cyber-green bg-cyber-green/10 border border-cyber-green/20' : 'text-gray-500'}`}>
                          {simStep >= 5 ? 'ELECTED & RETASKED' : 'EVALUATING'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[8.5px] text-slate-400">
                        <div>Overlap: <span className="text-slate-200">94%</span></div>
                        <div>Slew margin: <span className="text-slate-200">1.2°/s (Optimal)</span></div>
                        <div>Fuel budget: <span className="text-slate-200">91.8 kg</span></div>
                        <div>Task conflict: <span className="text-cyber-green font-bold">NONE</span></div>
                      </div>
                      {simStep >= 5 && (
                        <p className="text-[8px] text-slate-400 mt-1 border-t border-slate-900/60 pt-1 leading-normal">
                          &rarr; Chosen due to excellent coverage overlap, fast reaction rate, and zero timeline conflicts.
                        </p>
                      )}
                    </div>

                    {/* SAT-03 */}
                    <div className="p-2 rounded border bg-slate-950/40 border-slate-900 text-slate-400">
                      <div className="flex justify-between items-center mb-1">
                        <strong className="text-slate-300">SAT-03 (CORTEX Sentinel-3)</strong>
                        <span className="px-1.5 rounded text-[8px] font-bold font-mono leading-none text-cyber-orange bg-cyber-orange/10 border border-cyber-orange/20">
                          REJECTED
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[8.5px]">
                        <div>Overlap: <span className="text-slate-300">67% (Medium)</span></div>
                        <div>Slew margin: <span className="text-slate-300">4.8°/s</span></div>
                        <div>Fuel budget: <span className="text-slate-300">74.5 kg</span></div>
                        <div>Task conflict: <span className="text-cyber-orange">MEDIUM (RF Downlink)</span></div>
                      </div>
                    </div>

                    {/* SAT-01 */}
                    <div className="p-2 rounded border bg-slate-950/40 border-slate-900 text-slate-400">
                      <div className="flex justify-between items-center mb-1">
                        <strong className="text-slate-300">SAT-01 (CORTEX Sentinel-1)</strong>
                        <span className="px-1.5 rounded text-[8px] font-bold font-mono leading-none text-cyber-red bg-cyber-red/10 border border-cyber-red/20">
                          REJECTED
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[8.5px]">
                        <div>Overlap: <span className="text-slate-300">42% (Insufficient)</span></div>
                        <div>Slew margin: <span className="text-slate-300">2.1°/s</span></div>
                        <div>Fuel budget: <span className="text-slate-300">89.2 kg</span></div>
                        <div>Task conflict: <span className="text-cyber-green font-bold">NONE</span></div>
                      </div>
                    </div>

                    {/* SAT-06 */}
                    <div className="p-2 rounded border bg-slate-950/40 border-slate-900 text-slate-400">
                      <div className="flex justify-between items-center mb-1">
                        <strong className="text-slate-300">SAT-06 (CORTEX Sentinel-6)</strong>
                        <span className="px-1.5 rounded text-[8px] font-bold font-mono leading-none text-cyber-red bg-cyber-red/10 border border-cyber-red/20">
                          REJECTED
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[8.5px]">
                        <div>Overlap: <span className="text-slate-300">35% (Poor)</span></div>
                        <div>Slew margin: <span className="text-slate-300">6.1°/s</span></div>
                        <div>Fuel budget: <span className="text-slate-300">42.1 kg (Low)</span></div>
                        <div>Task conflict: <span className="text-cyber-red">HIGH (P0 Scan)</span></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {simStep >= 5 && (
              <div className="border-t border-slate-900 pt-2.5 mt-2 flex justify-between items-center text-[8.5px] text-gray-500 uppercase">
                <span>Decision confidence:</span>
                <span className="text-cyber-green font-bold font-mono text-xs">98.42% Verified</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: SECTION D: Coverage Gap Mapper Heatmap list */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between">
          <div className="space-y-3 flex-grow overflow-hidden flex flex-col">
            <div className="flex justify-between items-center border-b border-slate-800/80 pb-2 mb-2 shrink-0">
              <h3 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-cyber-red" />
                Coverage Deficit Map (CDM)
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-[7.5px] text-gray-500 uppercase font-mono">Gap Latency:</span>
                <span className="text-[9.5px] bg-cyber-red/10 border border-cyber-red/30 text-cyber-red px-1 rounded font-bold font-mono">
                  {gapLatency}
                </span>
              </div>
            </div>

            <p className="text-[9.5px] text-gray-500 leading-relaxed shrink-0 select-none">
              Real-time monitoring of targeted satellite footprints. Highlighted H3 cells face severe data coverage loss due to CAM.
            </p>

            {/* Flat companion hexagonal list view */}
            <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[260px] pr-1 mt-2">
              {hexCells.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-600 py-10 uppercase tracking-wider border border-dashed border-slate-900 rounded-lg bg-slate-950/10 font-bold select-none text-[9.5px]">
                  No active coverage gaps detected
                </div>
              ) : (
                hexCells.map((cell) => (
                  <div 
                    key={cell.id} 
                    className={`p-2 rounded border flex items-center justify-between text-[9.5px] transition-all duration-300 ${
                      cell.status === 'covered' 
                        ? 'bg-cyber-green/5 border-cyber-green/20 text-cyber-green' 
                        : cell.status === 'uncovered_critical' 
                        ? 'bg-cyber-red/5 border-cyber-red/35 text-cyber-red shadow-[0_0_10px_rgba(255,0,85,0.02)]' 
                        : 'bg-cyber-orange/5 border-cyber-orange/20 text-cyber-orange'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <span className={`w-2 h-2 rounded-full ${
                        cell.status === 'covered' ? 'bg-cyber-green' : cell.status === 'uncovered_critical' ? 'bg-cyber-red' : 'bg-cyber-orange'
                      }`} />
                      <span>{cell.id}</span>
                    </div>
                    <div className="text-[8.5px] text-gray-500 font-mono">
                      LAT: {cell.lat.toFixed(1)} / LNG: {cell.lng.toFixed(1)}
                    </div>
                    <div className="font-bold font-mono">
                      {cell.status === 'covered' ? '0.00' : cell.score.toFixed(2)} DEFICIT
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION C: GEM LIVE READOUT & SECTION E: REASSIGNMENT OPTIMIZER
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* SECTION C: GEM Terminal Readout */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between">
          <div className="space-y-3 flex-grow overflow-hidden flex flex-col">
            <div className="flex justify-between items-center border-b border-slate-800/80 pb-2 mb-2 shrink-0">
              <h3 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-cyber-blue" />
                GEM Live Payload Stream
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-[7.5px] text-gray-500 uppercase font-mono">GEM Latency:</span>
                <span className="text-[9.5px] bg-cyber-blue/10 border border-cyber-blue/30 text-cyber-blue px-1 rounded font-bold font-mono">
                  {gemLatency}
                </span>
              </div>
            </div>

            <p className="text-[9.5px] text-gray-500 leading-relaxed shrink-0 select-none">
              Gap Event Message (GEM) broadcasted by threat-mitigating spacecraft over ISL network channels.
            </p>

            <div className="flex-1 bg-slate-950/90 border border-slate-900 rounded-lg p-3 overflow-y-auto max-h-[240px] font-mono text-[9px] text-cyber-blue leading-normal select-text">
              <pre className="whitespace-pre-wrap">{gemText}</pre>
            </div>
          </div>
        </div>

        {/* SECTION E: Candidate Reassignment Optimizer */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between">
          <div className="space-y-3 flex-grow overflow-hidden flex flex-col">
            <div className="flex justify-between items-center border-b border-slate-800/80 pb-2 mb-2 shrink-0">
              <h3 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-cyber-blue" />
                Reassignment Optimizer
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-[7.5px] text-gray-500 uppercase font-mono">Decision time:</span>
                <span className="text-[9.5px] bg-cyber-blue/10 border border-cyber-blue/30 text-cyber-blue px-1.5 rounded font-bold font-mono">
                  {decisionTime}
                </span>
              </div>
            </div>

            {/* Candidates comparison list */}
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-left border-collapse text-[9.5px]">
                <thead>
                  <tr className="border-b border-slate-900 text-gray-500 uppercase text-[8.5px] font-bold">
                    <th className="pb-2">SATELLITE</th>
                    <th className="pb-2">OVERLAP</th>
                    <th className="pb-2">SLEW</th>
                    <th className="pb-2">FUEL</th>
                    <th className="pb-2">CONFLICT</th>
                    <th className="pb-2 text-right">SCORE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/50 text-slate-300">
                  {candidates.map((cand) => {
                    const isSelected = cand.status === 'SELECTED' && simStep >= 5;
                    return (
                      <tr 
                        key={cand.id} 
                        className={`transition-all duration-300 ${
                          isSelected 
                            ? 'bg-cyber-green/5 border border-cyber-green/30 text-cyber-green shadow-glow-green' 
                            : 'hover:bg-slate-900/20'
                        }`}
                      >
                        <td className="py-2.5 font-bold flex items-center gap-1.5">
                          {isSelected && <Check className="w-3.5 h-3.5 text-cyber-green shrink-0 animate-pulse" />}
                          <span className={isSelected ? 'text-cyber-green' : 'text-slate-200'}>{cand.id}</span>
                        </td>
                        <td className="py-2.5">{cand.visibilityOverlap}</td>
                        <td className="py-2.5">{cand.slewMargin}</td>
                        <td className="py-2.5">{cand.fuelBudget}%</td>
                        <td className="py-2.5">
                          <span className={`px-1 rounded text-[8px] font-bold ${
                            cand.taskConflict === 'NONE' ? 'text-cyber-green bg-cyber-green/10' :
                            cand.taskConflict === 'LOW' ? 'text-cyber-blue bg-cyber-blue/10' :
                            cand.taskConflict === 'MEDIUM' ? 'text-cyber-orange bg-cyber-orange/10' :
                            'text-cyber-red bg-cyber-red/10'
                          }`}>
                            {cand.taskConflict}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-black text-slate-100 font-mono">
                          {cand.score}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* KPI gauges strip */}
            <div className="grid grid-cols-2 gap-4.5 pt-3 border-t border-slate-900/60 shrink-0">
              <div className="bg-slate-950/80 border border-slate-900 p-2 rounded-lg flex items-center gap-3">
                <div className="relative w-8 h-8 shrink-0">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#0f172a" strokeWidth="3" />
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#00ff66" strokeWidth="3" strokeDasharray="92, 100" />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center text-[7.5px] font-bold text-slate-300">
                    92%
                  </div>
                </div>
                <div>
                  <span className="text-[7.5px] text-gray-500 uppercase block leading-none">COVERAGE CAPACITY</span>
                  <span className="text-[9.5px] text-slate-300 font-bold block">Nominal Multi-Fill</span>
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-900 p-2 rounded-lg flex items-center gap-3">
                <div className="relative w-8 h-8 shrink-0">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#0f172a" strokeWidth="3" />
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#00f0ff" strokeWidth="3" strokeDasharray="96, 100" />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center text-[7.5px] font-bold text-slate-300">
                    96%
                  </div>
                </div>
                <div>
                  <span className="text-[7.5px] text-gray-500 uppercase block leading-none">SUITABILITY OVERLAP</span>
                  <span className="text-[9.5px] text-slate-300 font-bold block">SAT-05 Preferred</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION F: LIVE MISSION LOG & SECTION G: OUTCOME SUMMARY
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* SECTION F: Scrolling event log */}
        <div className="lg:col-span-2 glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between min-h-[220px]">
          <div className="space-y-3 flex-grow overflow-hidden flex flex-col">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-2 shrink-0">
              <h4 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-cyber-blue animate-pulse" />
                Live Mission Event Log
              </h4>
              <span className="text-[7.5px] text-gray-500 font-bold uppercase font-mono">Real-Time Sync</span>
            </div>

            <div 
              ref={scrollTerminalRef}
              className="flex-1 bg-slate-950/70 border border-slate-900/60 p-3 rounded-lg overflow-y-auto max-h-[160px] font-mono text-[9px] leading-normal space-y-1.5"
            >
              {logLines.length === 0 ? (
                <div className="text-slate-600 uppercase text-center py-6">Monitoring constellation networks... nominal standby.</div>
              ) : (
                logLines.map((log, index) => {
                  let colorClass = 'text-slate-300';
                  if (log.type === 'critical') colorClass = 'text-cyber-red font-bold';
                  else if (log.type === 'warning') colorClass = 'text-cyber-orange font-bold';
                  else if (log.type === 'success') colorClass = 'text-cyber-green font-bold';
                  else if (log.type === 'process') colorClass = 'text-cyber-blue';
                  
                  return (
                    <div key={index} className="flex gap-2.5 items-start">
                      <span className="text-gray-500 shrink-0 select-none">{log.timestamp}</span>
                      <span className="text-slate-600 shrink-0 select-none">|</span>
                      <span className={colorClass}>{log.message}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* SECTION H: Resilience reelection Failover Widget */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between">
          <div className="space-y-3 flex-grow overflow-hidden flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-2">
                <h4 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-cyber-blue" />
                  Network Resilience
                </h4>
                <span className="text-[7.5px] bg-cyber-green/10 border border-cyber-green/30 text-cyber-green px-1 rounded font-bold font-mono">
                  DECENTRALIZED
                </span>
              </div>

              <p className="text-[9.5px] text-gray-500 leading-relaxed mb-3">
                Decentralized coordinator node election logic. Simulates a coordinator failure to test immediate, zero-latency handover.
              </p>

              {/* Coordinator status card */}
              <div className="bg-slate-950/80 border border-slate-900 p-3 rounded-lg flex items-center justify-between mb-3">
                <div>
                  <span className="text-[7.5px] text-gray-500 uppercase block">Elected Coordinator</span>
                  <span className="text-xs font-bold text-slate-200 font-mono flex items-center gap-1.5 mt-0.5">
                    <span className={`w-2 h-2 rounded-full ${reElectionActive ? 'bg-cyber-orange animate-ping' : 'bg-cyber-blue'}`} />
                    {reElectionActive ? 'RE-ELECTING...' : coordinatorId}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[7.5px] text-gray-500 uppercase block">System State</span>
                  <span className={`text-[9.5px] font-bold ${reElectionActive ? 'text-cyber-orange' : 'text-cyber-green'}`}>
                    {reElectionActive ? 'CONSENSUS RUN' : 'NOMINAL ACTIVE'}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={handleToggleCoordinator}
              disabled={reElectionActive}
              className={`w-full font-bold p-2 rounded text-[9.5px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all duration-300 ${
                reElectionActive 
                  ? 'bg-slate-900 text-gray-600 border border-slate-850 cursor-not-allowed'
                  : 'bg-slate-900 border border-slate-800 text-cyber-orange hover:border-cyber-orange/40'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reElectionActive ? 'animate-spin' : ''}`} />
              Simulate Coordinator Node Failure
            </button>
          </div>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION G: MISSION OUTCOME / INCIDENT SUMMARY CARD
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      {simStep === 7 && (
        <div className="glass-panel border border-cyber-green/20 p-4 rounded-xl flex flex-col space-y-4 shadow-[0_0_20px_rgba(0,255,102,0.06)] animate-fadeIn">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-800 pb-3 gap-2.5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5.5 h-5.5 text-cyber-green animate-pulse" />
              <div>
                <span className="text-[10px] text-cyber-green font-bold uppercase tracking-wider block">Closed-Loop Mitigation Successful</span>
                <h3 className="text-sm font-black text-slate-100 font-mono">INCIDENT PROTOCOL COMPLETION REPORT</h3>
              </div>
            </div>
            
            <button 
              onClick={() => alert("Report downloaded successfully (STUB).")}
              className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-1.5 px-3 rounded flex items-center gap-1.5 text-[9.5px] uppercase tracking-wider transition-all duration-300"
            >
              <Download className="w-3.5 h-3.5" />
              Download Incident Report
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[10px] leading-relaxed">
            <div className="bg-slate-950/50 p-2.5 rounded border border-slate-900">
              <span className="text-gray-500 uppercase block text-[8px]">Incident Status</span>
              <strong className="text-cyber-green font-bold uppercase font-mono">NOMINAL / SECURED</strong>
            </div>
            <div className="bg-slate-950/50 p-2.5 rounded border border-slate-900">
              <span className="text-gray-500 uppercase block text-[8px]">Impacted Spacecraft</span>
              <strong className="text-slate-200 font-mono">SAT-04 ({sharedSelectedOptionId || 'OP-B'} burn)</strong>
            </div>
            <div className="bg-slate-950/50 p-2.5 rounded border border-slate-900">
              <span className="text-gray-500 uppercase block text-[8px]">Target Replacement</span>
              <strong className="text-cyber-green font-mono">SAT-05 (Retasked)</strong>
            </div>
            <div className="bg-slate-950/50 p-2.5 rounded border border-slate-900">
              <span className="text-gray-500 uppercase block text-[8px]">Constellation coordinator</span>
              <strong className="text-slate-200 font-mono">{coordinatorId}</strong>
            </div>
          </div>

          {/* KPI metrics scoreboard tiles strip */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-2">
            {[
              { label: 'E2E LOOP TIME', val: `${elapsed.toFixed(1)}s`, target: '< 35.0s', pass: elapsed <= 35.0 },
              { label: 'GEM LATENCY', val: gemLatency, target: '< 1.0s', pass: true },
              { label: 'GAP DETECTION', val: gapLatency, target: '< 5.0s', pass: true },
              { label: 'DECISION TIME', val: decisionTime, target: '< 30.0s', pass: true },
              { label: 'COVERAGE FILL', val: coverageFill, target: '≥ 80.0%', pass: true },
              { label: 'ISL PROPAGATION', val: islDelay, target: '< 500ms', pass: true }
            ].map((metric, idx) => (
              <div key={idx} className="bg-slate-950/80 border border-slate-900/60 p-2.5 rounded-lg text-center space-y-1">
                <span className="text-[7.5px] text-gray-500 font-bold block uppercase">{metric.label}</span>
                <div className={`text-xs font-black font-mono ${metric.pass ? 'text-cyber-green' : 'text-cyber-red'}`}>
                  {metric.val}
                </div>
                <div className="text-[7.5px] text-gray-600 font-mono">
                  TARGET: {metric.target}
                </div>
                <span className={`text-[6.5px] px-1 rounded font-bold uppercase leading-none inline-block ${
                  metric.pass ? 'text-cyber-green bg-cyber-green/5 border border-cyber-green/20' : 'text-cyber-red bg-cyber-red/5 border border-cyber-red/20'
                }`}>
                  {metric.pass ? 'PASS' : 'FAIL'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
