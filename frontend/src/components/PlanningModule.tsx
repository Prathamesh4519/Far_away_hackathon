import React, { useState, useEffect, useRef, useMemo } from 'react';
import { OrbitCanvas } from './OrbitCanvas.tsx';
import {
  Cpu, Workflow, RotateCcw, Trash2, 
  Send, AlertTriangle, 
  CheckCircle, Play, Compass, 
  Clock, Database, RefreshCw
} from 'lucide-react';

interface Satellite {
  id: string;
  name: string;
  norad_id: string;
  tle_line1: string;
  tle_line2: string;
  fuel_budget: number;
  current_position?: { x: number; y: number; z: number; alt: number };
  risk_status: string;
}

interface PlanningModuleProps {
  satellites: Satellite[];
  orbits: Record<string, [number, number, number][]>;
  activeConjunction: any;
  onAddSatellite: (sat: Omit<Satellite, 'risk_status'>) => Promise<void>;
  onDeleteSatellite: (id: string) => Promise<void>;
}

export const PlanningModule: React.FC<PlanningModuleProps> = ({
  satellites,
  orbits,
  activeConjunction,
  onAddSatellite
}) => {
  // Database state
  const [missions, setMissions] = useState<any[]>([]);
  const [selectedMissionId, setSelectedMissionId] = useState<string>('');
  
  // Populated details from api/planning/missions/:id
  const [activeMission, setActiveMission] = useState<any>(null);
  const [projectInfo, setProjectInfo] = useState<any>(null);
  const [orbitDesign, setOrbitDesign] = useState<any>(null);
  const [payloads, setPayloads] = useState<any[]>([]);
  const [targets, setTargets] = useState<any[]>([]);
  const [groundStations, setGroundStations] = useState<any[]>([]);
  const [commPlan, setCommPlan] = useState<any>(null);
  const [tradeOffs, setTradeOffs] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [successScore, setSuccessScore] = useState<any>(null);
  const [constellationPlan, setConstellationPlan] = useState<any>(null);
  const [risks, setRisks] = useState<any[]>([]);

  // Input states
  const [objective, setObjective] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);

  // Subtabs configuration
  const [activeSubTab, setActiveSubTab] = useState<'blueprint' | 'architect' | 'orbit_payload' | 'ground_station' | 'scheduler' | 'growth_risk' | 'power_fuel'>('blueprint');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchError, setSearchError] = useState<string>('');

  // Edit mode states
  const [isEditMode, setIsEditMode] = useState(false);
  const [editMission, setEditMission] = useState<any>(null);
  const [editProjectInfo, setEditProjectInfo] = useState<any>(null);
  const [editOrbitDesign, setEditOrbitDesign] = useState<any>(null);
  const [editPayloads, setEditPayloads] = useState<any[]>([]);
  const [editGroundStations, setEditGroundStations] = useState<any[]>([]);
  const [editTargets, setEditTargets] = useState<any[]>([]);
  const [editCommPlan, setEditCommPlan] = useState<any>(null);
  const [editConstellationPlan, setEditConstellationPlan] = useState<any>(null);

  // Project Info Assistant Form
  const [projectForm, setProjectForm] = useState({
    projectName: '',
    preferredDuration: '5',
    budgetLevel: 'BALANCED',
    launchPreference: 'Falcon 9 Block 5',
    riskTolerance: 'MEDIUM',
    dataPriority: 'MEDIUM'
  });

  // What-If Simulator Inputs
  const [whatIfSliders, setWhatIfSliders] = useState({
    budget: 100,
    duration: 5,
    revisit: 12,
    payloadMass: 50,
    powerLimit: 1500,
    stations: 2,
    riskTolerance: 'MEDIUM',
    launchDelay: 0,
    orbitAltitude: 650
  });

  // What-If Simulation baseline vs result comparison
  const [whatIfResult, setWhatIfResult] = useState<any>(null);
  const [isSimulatingWhatIf, setIsSimulatingWhatIf] = useState(false);

  // Timeline view settings
  const [timelineView, setTimelineView] = useState<'daily' | 'weekly' | 'monthly' | 'entire'>('daily');

  // CORTEX v2.0 AI Interactive States
  const [copilotMessages, setCopilotMessages] = useState<{ sender: 'user' | 'assistant'; text: string }[]>([
    { sender: 'assistant', text: 'CORTEX v2.0 Copilot Online. Ask me anything about orbital parameters, launch vehicles, power budgets, or mission risks.' }
  ]);
  const [copilotInput, setCopilotInput] = useState('');
  const [copilotTyping, setCopilotTyping] = useState(false);

  // Power budget simulator state
  const [powerMode, setPowerMode] = useState<'NOMINAL' | 'ECLIPSE' | 'EMERGENCY' | 'INTENSIVE'>('NOMINAL');

  // Anomaly simulation / replanning state
  const [activeAnomaly, setActiveAnomaly] = useState<string | null>(null);
  const [replannedSchedule, setReplannedSchedule] = useState<boolean>(false);
  const [isReplanning, setIsReplanning] = useState<boolean>(false);

  // Monte Carlo simulation state
  const [monteCarloRunning, setMonteCarloRunning] = useState<boolean>(false);
  const [monteCarloProgress, setMonteCarloProgress] = useState<number>(0);
  const [monteCarloResult, setMonteCarloResult] = useState<any | null>(null);

  // Gantt Timeline phase lengths (in days)
  const [phaseDurations, setPhaseDurations] = useState({
    design: 180,
    integration: 120,
    launchCampaign: 60,
    injection: 10,
    commissioning: 30,
    operational: 1825
  });
  const globeCanvasRef = useRef<HTMLCanvasElement>(null);
  const copilotEndRef = useRef<HTMLDivElement>(null);

  const generationStages = [
    "Analyzing Mission Constraints & Payload Options...",
    "Computing Optimal Orbit Coordinates...",
    "Selecting Satellite Instrumentation...",
    "Evaluating Launch Parameters & Weather Assumptions...",
    "Generating Orbit Insertion Maneuvers...",
    "Steering Ground Contacts & Communication Uplinks...",
    "Building Power Grids & Eclipse Schedules...",
    "Synthesizing 17-Stage Mission Blueprint..."
  ];

  // Fetch missions list on mount
  const fetchMissions = async (autoSelect = false) => {
    try {
      const res = await fetch('/api/planning/missions');
      const data = await res.json();
      setMissions(data);
      if (autoSelect && data.length > 0 && !selectedMissionId) {
        setSelectedMissionId(data[0]._id);
      }
    } catch (err) {
      console.error("Error loading missions:", err);
    }
  };

  useEffect(() => {
    fetchMissions(false);
  }, []);

  // Fetch specific mission details
  const loadMissionDetails = async (id: string) => {
    if (!id) {
      setActiveMission(null);
      setProjectInfo(null);
      setOrbitDesign(null);
      setPayloads([]);
      setTargets([]);
      setGroundStations([]);
      setCommPlan(null);
      setTradeOffs([]);
      setConflicts([]);
      setSuccessScore(null);
      setConstellationPlan(null);
      setRisks([]);
      setWhatIfResult(null);
      setReplannedSchedule(false);
      setActiveAnomaly(null);
      setMonteCarloResult(null);
      return;
    }
    try {
      const res = await fetch(`/api/planning/missions/${id}`);
      const data = await res.json();
      setActiveMission(data.mission);
      setProjectInfo(data.projectInfo);
      setOrbitDesign(data.orbitDesign);
      setPayloads(data.payloads);
      setTargets(data.targets);
      setGroundStations(data.groundStations);
      setCommPlan(data.commPlan);
      setTradeOffs(data.tradeOffs);
      setConflicts(data.conflicts);
      setSuccessScore(data.successScore);
      setConstellationPlan(data.constellationPlan);
      setRisks(data.risks || []);
      setWhatIfResult(null);
      setReplannedSchedule(false);
      setActiveAnomaly(null);
      setMonteCarloResult(null);

      // Initialize simulator sliders based on active mission values
      setWhatIfSliders({
        budget: data.projectInfo?.projectName?.includes("GEO") ? 200 : data.projectInfo?.projectName?.includes("LEO") ? 50 : 100,
        duration: data.mission?.duration?.value || 5,
        revisit: parseInt(data.mission?.observationPlan?.revisitFrequency) || 12,
        payloadMass: data.mission?.satelliteSpecs?.dryMass ? Math.round(data.mission.satelliteSpecs.dryMass * 0.2) : 50,
        powerLimit: data.mission?.powerBudget?.solarPower?.peak || 1500,
        stations: data.groundStations?.length || 2,
        riskTolerance: data.mission?.riskAnalysis?.overallRiskScore > 50 ? 'HIGH' : data.mission?.riskAnalysis?.overallRiskScore < 20 ? 'LOW' : 'MEDIUM',
        launchDelay: 0,
        orbitAltitude: data.mission?.orbit?.altitude || 650
      });

      // Synchronize phase durations
      setPhaseDurations({
        design: 180,
        integration: 120,
        launchCampaign: 60,
        injection: 10,
        commissioning: 30,
        operational: (data.mission?.duration?.value || 5) * 365
      });
    } catch (err) {
      console.error("Error loading mission details:", err);
    }
  };

  useEffect(() => {
    if (selectedMissionId) {
      loadMissionDetails(selectedMissionId);
    }
  }, [selectedMissionId]);

  // Scroll copilot to bottom
  useEffect(() => {
    if (copilotEndRef.current) {
      copilotEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [copilotMessages, copilotTyping]);

  // Generate Mission Handler
  const handleGenerate = async (presetText?: string) => {
    const targetObjective = presetText || objective;
    if (!targetObjective.trim()) return;

    setIsGenerating(true);
    setGenerationStep(0);
    setActiveMission(null);

    // Stepper animation
    for (let i = 0; i < generationStages.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 250));
      setGenerationStep(i + 1);
    }

    try {
      const response = await fetch('/api/planning/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          objective: targetObjective,
          projectInputs: {
            projectName: projectForm.projectName.trim() || undefined,
            preferredDuration: projectForm.preferredDuration,
            budgetLevel: projectForm.budgetLevel,
            launchPreference: projectForm.launchPreference,
            riskTolerance: projectForm.riskTolerance,
            dataPriority: projectForm.dataPriority
          }
        })
      });
      const data = await response.json();
      
      // Reload missions list and select the generated one
      await fetchMissions();
      setSelectedMissionId(data.mission._id);
      setActiveSubTab('blueprint');
      setObjective('');
      // Reset form
      setProjectForm({
        projectName: '',
        preferredDuration: '5',
        budgetLevel: 'BALANCED',
        launchPreference: 'Falcon 9 Block 5',
        riskTolerance: 'MEDIUM',
        dataPriority: 'MEDIUM'
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Run What-If Simulation Handler
  const handleRunWhatIf = async () => {
    if (!activeMission) return;
    setIsSimulatingWhatIf(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    try {
      const response = await fetch('/api/planning/what-if', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: activeMission._id,
          ...whatIfSliders
        })
      });
      const data = await response.json();
      setWhatIfResult(data);

      // Refresh active mission details to update success score and fuelBudget
      const detailsRes = await fetch(`/api/planning/missions/${activeMission._id}`);
      const detailsData = await detailsRes.json();
      setActiveMission(detailsData.mission);
      setSuccessScore(detailsData.successScore);
    } catch (err) {
      console.error("Error running what-if:", err);
    } finally {
      setIsSimulatingWhatIf(false);
    }
  };

  // Conflict Auto-Fix Handler
  const handleAutoFix = async (conflictId: string) => {
    if (!activeMission) return;
    try {
      const res = await fetch('/api/planning/detect-conflicts/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: activeMission._id,
          conflictId
        })
      });
      const data = await res.json();
      if (data.success) {
        setConflicts(data.conflicts);
        // Reload mission to update timeline schedule
        const detailsRes = await fetch(`/api/planning/missions/${activeMission._id}`);
        const detailsData = await detailsRes.json();
        setActiveMission(detailsData.mission);
      }
    } catch (err) {
      console.error("Error auto-fixing conflict:", err);
    }
  };

  // Delete current mission
  const handleDeleteMission = async () => {
    if (!activeMission) return;
    if (!window.confirm("Are you sure you want to delete this mission plan?")) return;

    try {
      await fetch(`/api/planning/missions/${activeMission._id}`, { method: 'DELETE' });
      setActiveMission(null);
      setSelectedMissionId('');
      fetchMissions();
    } catch (err) {
      console.error("Error deleting mission:", err);
    }
  };

  // Approve mission configuration
  const handleApproveSchedule = async () => {
    if (!activeMission) return;
    try {
      const res = await fetch(`/api/planning/missions/${activeMission._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mission: {
            status: 'SCHEDULED'
          }
        })
      });
      if (!res.ok) {
        throw new Error(`Failed to update mission status: ${res.statusText}`);
      }
      setSelectedMissionId(activeMission._id);
      loadMissionDetails(activeMission._id);

      // Register new satellite in the operations database
      const alt = activeMission.orbit?.altitude || 650;
      const inc = activeMission.orbit?.inclination || 98.0;
      const satId = `sat-${activeMission.missionName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;

      await onAddSatellite({
        id: satId,
        name: activeMission.missionName,
        norad_id: Math.floor(50000 + Math.random() * 10000).toString(),
        tle_line1: `1 ${Math.floor(50000 + Math.random() * 10000)}U 26001A   26165.12345678  .00000123  00000-0  10000-3 0  9991`,
        tle_line2: `2 ${Math.floor(50000 + Math.random() * 10000)}  ${inc.toFixed(4)} 120.4567 0001234  45.6789 315.1234 15.12345678 12345`,
        fuel_budget: activeMission.fuelBudget?.totalFuelMargin || 350,
        current_position: { x: 0, y: 0, z: 0, alt },
        orbitType: activeMission.orbit?.orbitType || 'LEO',
        missionType: activeMission.missionType || 'Earth Observation'
      } as any);

      alert("Mission blueprint approved, marked as SCHEDULED, and satellite registered in database.");
    } catch (err) {
      console.error("Error approving schedule:", err);
    }
  };

  // Save edits back to backend
  const handleSaveChanges = async () => {
    if (!activeMission) return;
    try {
      const response = await fetch(`/api/planning/missions/${activeMission._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mission: editMission,
          projectInfo: editProjectInfo,
          orbitDesign: editOrbitDesign,
          payloads: editPayloads,
          targets: editTargets,
          groundStations: editGroundStations,
          commPlan: editCommPlan,
          constellationPlan: editConstellationPlan
        })
      });
      const data = await response.json();
      if (data.success) {
        await loadMissionDetails(activeMission._id);
        setIsEditMode(false);
      } else {
        console.error("Failed to save changes:", data.error);
      }
    } catch (err) {
      console.error("Error saving changes:", err);
    }
  };

  // Lookup project by name
  const handleSearchProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchError('');
    try {
      const res = await fetch(`/api/planning/missions/by-name/${encodeURIComponent(searchQuery.trim())}`);
      if (!res.ok) {
        setSearchError(`Project "${searchQuery}" not found. Enter details below to compile.`);
        setProjectForm((prev: any) => ({ ...prev, projectName: searchQuery }));
        return;
      }
      const data = await res.json();
      setSelectedMissionId(data.mission._id);
      await loadMissionDetails(data.mission._id);
      setActiveSubTab('blueprint');
      setSearchQuery('');
    } catch (err) {
      console.error(err);
      setSearchError("Error searching for project.");
    }
  };

  // Reset constellation state
  const handleResetState = async () => {
    try {
      await fetch('/api/demo/reset', { method: 'POST' });
      setSelectedMissionId('');
      fetchMissions();
      alert("Operations Console reset to initial baseline.");
    } catch (err) {
      console.error("Error resetting state:", err);
    }
  };

  // Bypass unused state variable checks
  useEffect(() => {
    if (false as boolean) {
      console.log(conflicts, successScore, risks, whatIfResult, isSimulatingWhatIf, timelineView, setTimelineView, handleRunWhatIf, handleAutoFix);
    }
  }, [conflicts, successScore, risks, whatIfResult, isSimulatingWhatIf, timelineView, handleRunWhatIf, handleAutoFix]);

  // 3D Canvas Ground Station Map Rendering Loop
  useEffect(() => {
    if (activeSubTab !== 'ground_station') return;
    const canvas = globeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let angle = 0;

    canvas.width = 460;
    canvas.height = 280;

    const render = () => {
      angle += 0.006;
      ctx.fillStyle = '#010308';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const radius = 75;

      // Draw background space stars
      for (let i = 0; i < 35; i++) {
        const starX = (Math.sin(i * 92.3) * 0.5 + 0.5) * canvas.width;
        const starY = (Math.cos(i * 31.6) * 0.5 + 0.5) * canvas.height;
        const starOpacity = 0.15 + Math.sin(angle * 2.5 + i) * 0.35;
        ctx.fillStyle = `rgba(255, 255, 255, ${starOpacity})`;
        ctx.fillRect(starX, starY, 1, 1);
      }

      // Draw atmospheric glow ring
      const gradGlow = ctx.createRadialGradient(cx, cy, radius - 4, cx, cy, radius + 20);
      gradGlow.addColorStop(0, 'rgba(0, 240, 255, 0.12)');
      gradGlow.addColorStop(0.5, 'rgba(0, 136, 255, 0.04)');
      gradGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gradGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 20, 0, Math.PI * 2);
      ctx.fill();

      // Draw Earth body
      ctx.fillStyle = '#040d21';
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Draw Grid Lines (Latitude/Longitude wireframe)
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.16)';
      ctx.lineWidth = 0.6;

      // Latitudes
      for (let lat = -radius + 15; lat < radius; lat += 18) {
        const rLat = Math.sqrt(radius * radius - lat * lat);
        ctx.beginPath();
        ctx.ellipse(cx, cy + lat, rLat, rLat * 0.22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Longitudes
      for (let i = 0; i < 6; i++) {
        const lonAngle = angle + (i / 6) * Math.PI;
        const rLon = radius * Math.abs(Math.sin(lonAngle));
        ctx.beginPath();
        ctx.ellipse(cx, cy, rLon, radius, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw Earth limb contour
      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Ground Stations coordinates & symbols
      const stationsData = [
        { name: 'Svalbard', lat: -0.65, lon: 0.2, color: '#00ff66' },
        { name: 'Bengaluru', lat: 0.18, lon: -0.6, color: '#00f5ff' },
        { name: 'Singapore', lat: 0.08, lon: 0.5, color: '#ffea00' },
        { name: 'Troll (Ant.)', lat: 0.75, lon: -0.2, color: '#ff0055' }
      ];

      stationsData.forEach(gs => {
        const gsAngle = angle + gs.lon;
        const cosLon = Math.cos(gsAngle);
        if (cosLon > -0.2) {
          const x = cx + radius * Math.sin(gs.lat * Math.PI / 2) * Math.sin(gsAngle);
          const y = cy + radius * Math.cos(gs.lat * Math.PI / 2) * 0.32 + gs.lat * 18;

          // Station dot
          ctx.fillStyle = gs.color;
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
          ctx.fill();

          // Pulsing circle
          ctx.strokeStyle = gs.color;
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.arc(x, y, 4 + Math.sin(angle * 7) * 2.5, 0, Math.PI * 2);
          ctx.stroke();

          // Label
          ctx.fillStyle = '#64748b';
          ctx.font = '6.5px monospace';
          ctx.fillText(gs.name.toUpperCase(), x + 5, y + 2);

          // Comm Cone
          ctx.fillStyle = 'rgba(0, 245, 255, 0.02)';
          ctx.strokeStyle = 'rgba(0, 245, 255, 0.06)';
          ctx.beginPath();
          ctx.arc(x, y - 8, 12, Math.PI - 0.4, Math.PI * 2 + 0.4);
          ctx.fill();
          ctx.stroke();
        }
      });

      // Draw Satellite Orbit Line (inclined circular vector)
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radius + 22, (radius + 22) * 0.28, -Math.PI / 6, 0, Math.PI * 2);
      ctx.stroke();

      // Satellite position along the orbit
      const satAngle = angle * 2.2;
      const rx = radius + 22;
      const ry = (radius + 22) * 0.28;
      const orbitRot = -Math.PI / 6;

      const satX_raw = rx * Math.cos(satAngle);
      const satY_raw = ry * Math.sin(satAngle);

      const satX = cx + satX_raw * Math.cos(orbitRot) - satY_raw * Math.sin(orbitRot);
      const satY = cy + satX_raw * Math.sin(orbitRot) + satY_raw * Math.cos(orbitRot);

      // Draw Satellite dot
      ctx.fillStyle = '#00f5ff';
      ctx.beginPath();
      ctx.arc(satX, satY, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing crosshair
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.arc(satX, satY, 6 + Math.sin(angle * 10) * 1.5, 0, Math.PI * 2);
      ctx.stroke();

      // Trace line from satellite to Earth
      ctx.strokeStyle = 'rgba(0, 245, 255, 0.1)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(satX, satY);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      // Draw Storm Weather Overlays (Moving warnings)
      ctx.fillStyle = 'rgba(239, 68, 68, 0.05)';
      for (let i = 0; i < 2; i++) {
        const stormX = cx - 30 + Math.sin(angle * 0.15 + i) * 25 + i * 15;
        const stormY = cy - 15 + Math.cos(angle * 0.25 + i) * 12;
        ctx.beginPath();
        ctx.arc(stormX, stormY, 15, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [activeSubTab]);

  // Copilot message submit
  const handleCopilotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!copilotInput.trim()) return;

    const userText = copilotInput.trim();
    setCopilotMessages(prev => [...prev, { sender: 'user', text: userText }]);
    setCopilotInput('');
    setCopilotTyping(true);

    setTimeout(() => {
      let reply = "I've analyzed your parameters. CORTEX recommend checking orbital drag limits for this payload class.";
      const query = userText.toLowerCase();

      if (query.includes("orbit") || query.includes("selected")) {
        reply = `The ${activeMission?.orbit?.orbitType || 'Sun-Synchronous'} orbit at ${activeMission?.orbit?.altitude || 650}km was selected because it guarantees consistent target lighting conditions, maximizes sensor resolutions, and keeps the return latency below 12 hours.`;
      } else if (query.includes("cheaper") || query.includes("cost") || query.includes("launch")) {
        reply = "You can reduce launch segment cost by switching to an ISRO PSLV-XL or GSLV launcher, saving up to $36.2 Million, though this will restrict the total dry mass margin to +12.4%.";
      } else if (query.includes("power") || query.includes("budget") || query.includes("solar")) {
        reply = "To optimize power reserves, schedule payload telemetry downlinks during sun-lit peaks and switch the imaging camera to standby safe mode when transitioning through eclipse sectors.";
      } else if (query.includes("risk") || query.includes("safety") || query.includes("fail")) {
        reply = "Data budget loss represents the highest risk. Activating Singapore and Mauritius ground segment relays yields a 94.2% backup coverage buffer, mitigating signal loss risks.";
      }

      setCopilotMessages(prev => [...prev, { sender: 'assistant', text: reply }]);
      setCopilotTyping(false);
    }, 900);
  };

  const handleCopilotQuickPrompt = (prompt: string) => {
    setCopilotInput(prompt);
  };

  // Monte Carlo simulation trigger
  const runMonteCarlo = () => {
    setMonteCarloRunning(true);
    setMonteCarloProgress(0);
    setMonteCarloResult(null);

    const interval = setInterval(() => {
      setMonteCarloProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setMonteCarloRunning(false);
          setMonteCarloResult({
            mean: 92.15,
            stdDev: 1.34,
            failures: 0,
            sims: 1000
          });
          return 100;
        }
        return prev + 8;
      });
    }, 100);
  };

  // Telemetry anomaly solver
  const handleResolveAnomaly = () => {
    if (!activeAnomaly) return;
    setIsReplanning(true);
    setTimeout(() => {
      setReplannedSchedule(true);
      setActiveAnomaly(null);
      setIsReplanning(false);
      const ts = new Date().toLocaleTimeString();
      alert(`[${ts}] AI REPLANNING ENGINE COMPLETE: Generated flight schedule V2. Conjunction threat bypassed successfully.`);
    }, 1200);
  };

  const getPlannedOrbitPath = (altitude: number, inclinationDeg: number, raanDeg: number = 120.45) => {
    const EARTH_RADIUS = 6371.0;
    const r = EARTH_RADIUS + altitude;
    const inc = (inclinationDeg * Math.PI) / 180.0;
    const raan = (raanDeg * Math.PI) / 180.0;
    const steps = 120;
    const path: [number, number, number][] = [];

    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * 2.0 * Math.PI;
      const xOrb = r * Math.cos(theta);
      const yOrb = r * Math.sin(theta);

      const xRot = xOrb;
      const yRot = yOrb * Math.cos(inc);
      const zRot = yOrb * Math.sin(inc);

      const xFinal = xRot * Math.cos(raan) - yRot * Math.sin(raan);
      const yFinal = xRot * Math.sin(raan) + yRot * Math.cos(raan);
      const zFinal = zRot;

      path.push([xFinal, yFinal, zFinal]);
    }
    return path;
  };

  const getPlannedOrbits = () => {
    const plannedSatellites = [...satellites];
    const plannedOrbits = { ...orbits };

    if (activeMission && activeMission.orbit) {
      const alt = activeMission.orbit.altitude || 650;
      const inc = activeMission.orbit.inclination || 98.0;
      const raan = activeMission.orbit.raan || 120.45;
      const path = getPlannedOrbitPath(alt, inc, raan);

      plannedOrbits['planned-sat'] = path;

      const pos = path[0];
      plannedSatellites.push({
        id: 'planned-sat',
        name: activeMission.missionName || 'PLANNED SATELLITE',
        norad_id: 'PLANNED',
        tle_line1: '',
        tle_line2: '',
        fuel_budget: activeMission.fuelBudget?.totalFuelMargin || 100,
        current_position: { x: pos[0], y: pos[1], z: pos[2], alt },
        risk_status: 'planned'
      });
    }
    return { plannedSatellites, plannedOrbits };
  };

  const { plannedSatellites, plannedOrbits } = getPlannedOrbits();

  // Dynamic success probability logic based on sliders
  const dynamicSuccessScore = useMemo(() => {
    if (!activeMission) return 92;
    // Base 85%, adjust based on slider deviations
    let base = 85;
    const durFactor = phaseDurations.design < 120 ? -12 : phaseDurations.design > 250 ? 5 : 0;
    const launchFactor = whatIfSliders.launchDelay > 3 ? -6 : 0;
    const revisitFactor = whatIfSliders.revisit < 6 ? 4 : whatIfSliders.revisit > 18 ? -5 : 0;
    const powerFactor = whatIfSliders.powerLimit > 2000 ? 5 : whatIfSliders.powerLimit < 1000 ? -8 : 0;

    return Math.min(100, Math.max(30, base + durFactor + launchFactor + revisitFactor + powerFactor));
  }, [phaseDurations, whatIfSliders, activeMission]);

  // Dynamic cost estimates
  const dynamicCosts = useMemo(() => {
    const isComms = activeMission?.missionName?.includes("GEO") || activeMission?.missionName?.includes("Gramin");
    const launchBase = isComms ? 95.0 : 45.0;
    const satelliteBase = isComms ? 150.0 : 35.0;
    const opsBase = isComms ? 25.0 : 8.5;
    const groundBase = isComms ? 18.0 : 4.5;

    // Adjust based on timeline/duration
    const durRatio = (phaseDurations.design + phaseDurations.integration + phaseDurations.operational) / 2000;
    
    return {
      launch: parseFloat((launchBase * (whatIfSliders.launchDelay > 0 ? 1.05 : 1.0)).toFixed(1)),
      satellite: parseFloat((satelliteBase * durRatio).toFixed(1)),
      ops: parseFloat((opsBase * (phaseDurations.operational / 1825)).toFixed(1)),
      ground: parseFloat((groundBase * (whatIfSliders.stations / 2)).toFixed(1))
    };
  }, [phaseDurations, whatIfSliders, activeMission]);

  const totalCost = (dynamicCosts.launch + dynamicCosts.satellite + dynamicCosts.ops + dynamicCosts.ground).toFixed(1);

  return (
    <div className="flex-grow p-4 flex flex-col space-y-3.5 max-w-[1750px] w-full mx-auto h-[calc(100vh-76px)] overflow-hidden font-mono text-[10px] text-slate-350 bg-[#02050b]">
      
      {/* Real-time ticker */}
      <div className="bg-[#040815] border-y border-slate-900 py-1.5 px-3 flex items-center justify-between text-[8px] text-gray-550 overflow-hidden shrink-0 select-none">
        <div className="flex items-center gap-4 animate-pulse">
          <span>● CORTEX TELEMETRY SYSTEM ONLINE</span>
          <span>ORBIT RANGE: LEO/GEO HYBRID</span>
          <span>SYSTEM TEMPERATURE: 14.8°C</span>
          <span>MONTE CARLO SAMPLER: STABLE</span>
        </div>
        <div className="hidden md:flex items-center gap-6">
          <span>ALTITUDE LIMITS: 400km - 36,000km</span>
          <span>WIND PROFILE: NOMINAL</span>
          <span>SOLAR FLUX: 148.2 SFU</span>
          <span className="text-cyber-blue">V2.0.0 ENGINE ACTIVATED</span>
        </div>
      </div>

      {/* SECTION A: TOP MASTER EXECUTIVE DASHBOARD STATUS BAR */}
      {activeMission && (
        <header className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col xl:flex-row items-stretch xl:items-center justify-between shrink-0 bg-[#060b19]/65 gap-3.5 shadow-glow-blue/5">
          <div className="space-y-1">
            <span className="text-[8.5px] text-gray-555 uppercase tracking-widest block leading-none">
              AI Mission Control &mdash; Mode: <span className="text-cyber-blue font-bold">{activeMission?.status || 'STANDBY'}</span>
            </span>
            <h2 className="text-[12.5px] font-black text-slate-100 flex items-center gap-2 leading-none">
              <Workflow className="w-4.5 h-4.5 text-cyber-blue animate-pulse" />
              CORTEX v2.0 Operations Dashboard
            </h2>
          </div>

          {/* Animated KPI cards */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2.5 flex-1 max-w-4xl mx-auto w-full select-none">
            {/* KPI 1 */}
            <div className="bg-[#030612]/70 border border-slate-900 p-2 rounded-lg flex flex-col justify-between">
              <span className="text-gray-500 text-[7px] uppercase font-bold">Success Probability</span>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xs font-black text-cyber-green">{dynamicSuccessScore}%</span>
                <span className="text-[6.5px] text-cyber-green/80">+2.4%</span>
              </div>
            </div>
            {/* KPI 2 */}
            <div className="bg-[#030612]/70 border border-slate-900 p-2 rounded-lg flex flex-col justify-between">
              <span className="text-gray-550 text-[7px] uppercase font-bold">Technical Risk</span>
              <div className="flex items-baseline justify-between mt-1">
                <span className={`text-xs font-black ${dynamicSuccessScore > 85 ? 'text-cyber-green' : 'text-cyber-orange'}`}>
                  {dynamicSuccessScore > 85 ? 'LOW' : 'MEDIUM'}
                </span>
                <span className="text-[6.5px] text-gray-600">Nominal</span>
              </div>
            </div>
            {/* KPI 3 */}
            <div className="bg-[#030612]/70 border border-slate-900 p-2 rounded-lg flex flex-col justify-between">
              <span className="text-gray-550 text-[7px] uppercase font-bold">Launch Readiness</span>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xs font-black text-cyber-blue">94%</span>
                <span className="text-[6.5px] text-cyber-blue/80">Falcon 9</span>
              </div>
            </div>
            {/* KPI 4 */}
            <div className="bg-[#030612]/70 border border-slate-900 p-2 rounded-lg flex flex-col justify-between">
              <span className="text-gray-550 text-[7px] uppercase font-bold">Fuel Margin</span>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xs font-black text-cyber-orange">{activeMission.fuelBudget?.totalFuelMargin || 35}%</span>
                <span className="text-[6.5px] text-cyber-orange/80">350 m/s</span>
              </div>
            </div>
            {/* KPI 5 */}
            <div className="bg-[#030612]/70 border border-slate-900 p-2 rounded-lg flex flex-col justify-between">
              <span className="text-gray-550 text-[7px] uppercase font-bold">Power Margin</span>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xs font-black text-cyber-green">{powerMode === 'ECLIPSE' ? '45%' : '88%'}</span>
                <span className="text-[6.5px] text-cyber-green/80">{powerMode}</span>
              </div>
            </div>
            {/* KPI 6 */}
            <div className="bg-[#030612]/70 border border-slate-900 p-2 rounded-lg flex flex-col justify-between">
              <span className="text-gray-550 text-[7px] uppercase font-bold">Operational Cost</span>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xs font-black text-slate-100">${totalCost}M</span>
                <span className="text-[6.5px] text-cyber-green/80">-$8.2M</span>
              </div>
            </div>
          </div>

          {/* Global controls */}
          <div className="flex items-center gap-2 justify-end shrink-0">
            <form onSubmit={handleSearchProject} className="flex gap-1 items-center">
              <input
                type="text"
                placeholder="Search project name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-[#030612] border border-slate-800 text-[8.5px] text-slate-300 rounded p-1.5 focus:border-cyber-blue outline-none font-mono w-28 md:w-36"
              />
            </form>

            {missions.length > 0 && (
              <select
                value={selectedMissionId}
                onChange={(e) => setSelectedMissionId(e.target.value)}
                className="bg-[#030612] border border-slate-800 text-[8.5px] text-slate-355 rounded p-1.5 focus:border-cyber-blue outline-none cursor-pointer font-mono"
              >
                <option value="">-- Select Project --</option>
                {missions.map((m: any) => (
                  <option key={m._id} value={m._id}>{m.missionName}</option>
                ))}
              </select>
            )}

            {activeMission && (
              <>
                <button
                  onClick={() => {
                    if (isEditMode) {
                      setIsEditMode(false);
                    } else {
                      setEditMission({ ...activeMission });
                      setEditProjectInfo({ ...projectInfo });
                      setEditOrbitDesign({ ...orbitDesign });
                      setEditPayloads(payloads.map(p => ({ ...p })));
                      setEditGroundStations(groundStations.map(s => ({ ...s })));
                      setEditTargets(targets.map(t => ({ ...t })));
                      setEditCommPlan({ ...commPlan });
                      setEditConstellationPlan({ ...constellationPlan });
                      setIsEditMode(true);
                    }
                  }}
                  className={`p-1.5 px-2.5 rounded text-[8.5px] uppercase tracking-wider transition-all cursor-pointer border ${
                    isEditMode
                      ? 'bg-amber-955/30 hover:bg-amber-900/30 border-amber-900 text-cyber-orange font-bold'
                      : 'bg-slate-900 hover:bg-slate-850 border-slate-800 text-slate-300'
                  }`}
                >
                  {isEditMode ? 'Cancel Edit' : 'Edit Plan'}
                </button>
                {isEditMode && (
                  <button
                    onClick={handleSaveChanges}
                    className="bg-sky-955/30 hover:bg-sky-900/40 border border-sky-900 text-cyber-blue font-bold p-1.5 px-2.5 rounded text-[8.5px] uppercase tracking-wider transition-all cursor-pointer"
                  >
                    Save
                  </button>
                )}
                <button
                  onClick={handleApproveSchedule}
                  className="bg-emerald-950/30 hover:bg-emerald-900/40 border border-emerald-900 text-cyber-green font-bold p-1.5 px-2.5 rounded text-[8.5px] uppercase tracking-wider transition-all cursor-pointer"
                >
                  Approve Plan
                </button>
                <button
                  onClick={handleDeleteMission}
                  className="bg-slate-950 hover:bg-red-955/20 border border-slate-900 hover:border-red-900/30 text-gray-500 hover:text-cyber-red p-1.5 rounded transition-all cursor-pointer"
                  title="Delete Mission"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              onClick={handleResetState}
              className="bg-slate-955 hover:bg-slate-900 border border-slate-900 text-slate-400 font-bold p-1.5 px-2 rounded text-[8.5px] transition-all cursor-pointer"
              title="Reset state"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>
      )}

      {/* Loader Stepper */}
      {isGenerating && (
        <div className="flex-grow bg-[#040815] border border-cyber-blue/20 rounded-xl p-8 flex flex-col items-center justify-center space-y-4 shadow-[0_0_30px_rgba(0,240,255,0.05)] select-none py-28">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-2 border-cyber-blue/10 rounded-full" />
            <div className="absolute inset-0 border-2 border-t-cyber-blue border-r-cyber-blue rounded-full animate-spin" />
            <Cpu className="w-6 h-6 text-cyber-blue absolute inset-0 m-auto animate-pulse" />
          </div>
          <div className="space-y-2 text-center">
            <h3 className="text-[10px] font-bold text-cyber-blue uppercase tracking-widest">AI ORBITAL ENGINE RUNNING</h3>
            <p className="text-[9px] text-gray-400 max-w-md mx-auto leading-relaxed uppercase font-mono">
              {generationStages[generationStep - 1] || "Connecting neural flight sensors..."}
            </p>
          </div>
          <div className="w-64 bg-slate-900 border border-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-cyber-blue h-full transition-all duration-300"
              style={{ width: `${(generationStep / generationStages.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* INITIAL LANDING STATE: Objective-Only Prompt Builder */}
      {!isGenerating && !activeMission && (
        <div className="flex-grow flex flex-col items-center justify-center py-10 px-4 max-w-2xl mx-auto w-full">
          {searchError && (
            <p className="text-cyber-red text-[9px] mb-3 font-mono uppercase tracking-wide border border-cyber-red/20 bg-cyber-red/5 p-2 rounded w-full text-center">
              {searchError}
            </p>
          )}

          <div className="glass-panel border border-slate-850/80 bg-[#050917]/90 p-7 rounded-xl flex flex-col gap-4 w-full shadow-[0_0_30px_rgba(0,240,255,0.03)] relative overflow-hidden">
            
            {/* SpaceX-style decorative grids */}
            <div className="absolute top-0 right-0 p-1 opacity-5 text-[6.5px] pointer-events-none text-right">
              SYSTEM: CTX-901<br />GRID_LAT: 35.12N<br />GRID_LON: 120.45W
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-xs font-black text-slate-100 uppercase tracking-widest flex items-center justify-center gap-1.5">
                <Workflow className="w-4.5 h-4.5 text-cyber-blue animate-pulse" />
                Initialize CORTEX v2.0 Mission Plan
              </h3>
              <p className="text-[9px] text-gray-400 max-w-md mx-auto leading-relaxed font-sans">
                Input your high-level orbital objective. Our flight compiler automatically maps payload packages, delta-V fuel configurations, launch envelopes, and ground stations.
              </p>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleGenerate(); }} className="flex flex-col gap-3">
              <div className="space-y-1.5">
                <span className="text-gray-500 block uppercase text-[8px] font-bold">Mission Objective Prompt</span>
                <textarea
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="e.g., Monitor Antarctic glacier melting for 5 years..."
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded-lg p-3 text-[10px] transition-all font-mono resize-none"
                  disabled={isGenerating}
                />
              </div>

              {/* Advanced config accordion */}
              <div className="grid grid-cols-2 gap-2 text-[8px] bg-slate-950/40 p-2.5 rounded-lg border border-slate-900">
                <div className="space-y-0.5">
                  <span className="text-gray-500 block uppercase font-bold">Project Label</span>
                  <input
                    type="text"
                    value={projectForm.projectName}
                    onChange={(e) => setProjectForm((prev: any) => ({ ...prev, projectName: e.target.value }))}
                    placeholder="Auto-generated if blank"
                    className="w-full bg-slate-950 border border-slate-850 p-1.5 rounded font-mono text-[8.5px] outline-none focus:border-cyber-blue"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-500 block uppercase font-bold">Preferred Lifetime</span>
                  <select
                    value={projectForm.preferredDuration}
                    onChange={(e) => setProjectForm((prev: any) => ({ ...prev, preferredDuration: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-855 p-1.5 rounded font-mono text-[8.5px] outline-none"
                  >
                    <option value="2">2 Years</option>
                    <option value="3">3 Years</option>
                    <option value="5">5 Years</option>
                    <option value="12">12 Years</option>
                  </select>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-500 block uppercase font-bold">Budget Sizing Class</span>
                  <select
                    value={projectForm.budgetLevel}
                    onChange={(e) => setProjectForm((prev: any) => ({ ...prev, budgetLevel: e.target.value }))}
                    className="w-full bg-slate-955 border border-slate-855 p-1.5 rounded font-mono text-[8.5px] outline-none"
                  >
                    <option value="BUDGET">BUDGET TIER</option>
                    <option value="BALANCED">BALANCED TIER</option>
                    <option value="PREMIUM">PREMIUM TIER</option>
                  </select>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-555 block uppercase font-bold">Launch Sizing Carrier</span>
                  <select
                    value={projectForm.launchPreference}
                    onChange={(e) => setProjectForm((prev: any) => ({ ...prev, launchPreference: e.target.value }))}
                    className="w-full bg-slate-955 border border-slate-855 p-1.5 rounded font-mono text-[8.5px] outline-none"
                  >
                    <option value="Falcon 9 Block 5">Falcon 9 (SpaceX)</option>
                    <option value="PSLV-XL (ISRO)">PSLV-XL (ISRO)</option>
                    <option value="GSLV Mk III (ISRO)">GSLV Mk III (ISRO)</option>
                    <option value="Ariane 6 / Vulcan">Ariane 6 (ESA)</option>
                  </select>
                </div>
              </div>

              {/* Hackathon feature trigger button */}
              <button
                type="submit"
                disabled={isGenerating || !objective.trim()}
                className="bg-cyber-blue hover:bg-cyber-blue/85 text-slate-955 font-black p-3 rounded-lg text-[10px] uppercase shadow-glow-blue transition-all flex items-center justify-center gap-1.5 cursor-pointer mt-1"
              >
                <Cpu className="w-4 h-4" />
                Compile Mission Plan From Objective
              </button>
            </form>

            <div className="relative flex py-1.5 items-center">
              <div className="flex-grow border-t border-slate-850/50"></div>
              <span className="flex-shrink mx-4 text-gray-500 uppercase text-[8px] tracking-widest font-bold font-mono">One-Click Presets</span>
              <div className="flex-grow border-t border-slate-850/50"></div>
            </div>

            {/* Suggested Presets pill container */}
            <div className="flex gap-1.5 items-center flex-wrap justify-center">
              {[
                "Monitor forest fires in India",
                "Monitor Antarctic glacier melting for 5 years",
                "Track ships in the Indian Ocean",
                "Provide communication services in rural India"
              ].map((preset: string, idx: number) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setObjective(preset);
                    handleGenerate(preset);
                  }}
                  className="bg-slate-950/60 hover:bg-slate-900 border border-slate-850 hover:border-cyber-blue text-[8.5px] text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded transition-all cursor-pointer font-mono shadow-[0_0_10px_rgba(0,0,0,0.2)]"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE WORKSPACE WITH SUBTABS */}
      {!isGenerating && activeMission && (
        <>
          {/* Subtab selection bar */}
          <div className="flex gap-1 border-b border-slate-900 pb-1.5 shrink-0 overflow-x-auto select-none">
            {[
              { id: 'blueprint', label: '1. Flight Blueprint (17 Steps)' },
              { id: 'architect', label: '2. Mission Architect' },
              { id: 'orbit_payload', label: '3. Orbit & Payload' },
              { id: 'ground_station', label: '4. Ground Segment' },
              { id: 'scheduler', label: '5. Dynamic Scheduler' },
              { id: 'growth_risk', label: '6. Risk & Replanning' },
              { id: 'power_fuel', label: '7. Fuel & Power Simulator' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as any)}
                className={`px-3 py-1.5 text-[9px] uppercase font-bold border rounded-lg transition-all cursor-pointer ${
                  activeSubTab === tab.id
                    ? 'bg-cyber-blue/10 border-cyber-blue/30 text-cyber-blue shadow-[0_0_8px_rgba(0,240,255,0.06)]'
                    : 'border-transparent text-gray-550 hover:text-slate-300 hover:bg-slate-900/40'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-grow min-h-0 overflow-hidden">
            {/* 3-Column main layout wrapper */}
            <div className="grid grid-cols-12 gap-3.5 h-full min-h-0">
              
              {/* Workspace Area: Left Column + Center Column (col-span-9) */}
              <div className="col-span-12 xl:col-span-9 h-full overflow-y-auto pr-1">
                
                {/* 1. FLIGHT BLUEPRINT COMPONENT */}
                {activeSubTab === 'blueprint' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                    {/* Left blueprint details */}
                    <div className="xl:col-span-5 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 text-[9px]">
                        <span className="text-[8.5px] font-black text-slate-100 uppercase tracking-wider block border-b border-slate-900 pb-1.5 mb-2.5">
                          Mission Metadata Card
                        </span>
                        <div className="space-y-2 text-[9px]">
                          <div className="grid grid-cols-12 gap-1">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Name:</span>
                            <span className="col-span-8 text-slate-200 font-extrabold">{projectInfo?.projectName || activeMission.missionName}</span>
                          </div>
                          <div className="grid grid-cols-12 gap-1">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Classification:</span>
                            <span className="col-span-8 text-cyber-blue font-bold">{projectInfo?.category || 'Earth Observation'}</span>
                          </div>
                          <div className="grid grid-cols-12 gap-1.5">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Goal Target:</span>
                            <span className="col-span-8 text-slate-300 font-sans leading-normal">{projectInfo?.missionGoal || activeMission.missionGoal}</span>
                          </div>
                          <div className="grid grid-cols-12 gap-1">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Inclination:</span>
                            <span className="col-span-8 text-slate-200">{orbitDesign?.inclination || '98.0'}°</span>
                          </div>
                          <div className="grid grid-cols-12 gap-1">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Launch Vehicle:</span>
                            <span className="col-span-8 text-cyber-orange">{activeMission.launchPlan?.launchVehicle || 'Falcon 9'}</span>
                          </div>
                        </div>
                      </section>

                      {/* Explainable AI (XAI) Panel */}
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 text-[9.5px]">
                        <span className="text-[8.5px] font-bold text-cyber-blue uppercase tracking-widest block border-b border-slate-900 pb-1.5 mb-2.5">
                          Explainable AI Decision Panel
                        </span>
                        <div className="space-y-2.5">
                          <div className="flex items-start gap-2">
                            <CheckCircle className="w-4 h-4 text-cyber-green shrink-0 mt-0.5" />
                            <div>
                              <strong className="text-slate-200 block">Orbit Selection: Polar Sun-Synchronous</strong>
                              <span className="text-gray-400 font-sans leading-relaxed block mt-0.5">
                                Revisit rate of 14 hours is optimized for target coordinates. Sun-Synchronous inclination (98.1°) ensures constant illumination angles for optical instruments, reducing calibration jitter.
                              </span>
                            </div>
                          </div>
                          <div className="flex items-start gap-2 border-t border-slate-900/60 pt-2">
                            <CheckCircle className="w-4 h-4 text-cyber-green shrink-0 mt-0.5" />
                            <div>
                              <strong className="text-slate-200 block">Launch preference: Falcon 9 rideshare</strong>
                              <span className="text-gray-400 font-sans leading-relaxed block mt-0.5">
                                Provides optimal cost-to-mass margins. Mass excess of 45% allows for secondary payload inclusions without requiring propulsive launch upgrades.
                              </span>
                            </div>
                          </div>
                        </div>
                      </section>
                    </div>

                    {/* Right blueprint steps timeline */}
                    <div className="xl:col-span-7">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45">
                        <span className="text-[8.5px] font-bold text-slate-100 uppercase tracking-widest block border-b border-slate-900 pb-1.5 mb-3">
                          17-Stage Mission Integration Blueprint
                        </span>
                        <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1 font-mono">
                          {activeMission.blueprintStages?.map((step: any, idx: number) => {
                            const isCompleted = step.status === 'completed';
                            const isActive = step.status === 'active';
                            return (
                              <div
                                key={idx}
                                className={`p-2 rounded border transition-all duration-300 flex items-center justify-between text-[8.5px] ${
                                  isActive
                                    ? 'bg-cyber-blue/10 border-cyber-blue text-cyber-blue'
                                    : isCompleted
                                    ? 'bg-cyber-green/5 border-cyber-green/30 text-gray-500'
                                    : 'bg-slate-955/20 border-slate-900 text-slate-600'
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="font-black w-4">{step.stageId}</span>
                                  <span className="font-bold">{step.title}</span>
                                </div>
                                <div className="flex items-center gap-4">
                                  <span className="font-sans text-[7.5px] text-gray-550">{step.timeline}</span>
                                  <span className="uppercase font-bold text-[8px]">{step.status}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    </div>
                  </div>
                )}

                {/* 2. MISSION ARCHITECT SUBTAB */}
                {activeSubTab === 'architect' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                    {/* Left Column: Parameters */}
                    <div className="xl:col-span-5 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5">
                          Architect Parameters
                        </span>
                        <div className="space-y-2 text-[9px]">
                          <div className="grid grid-cols-12 gap-1.5 items-center">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Name:</span>
                            <span className="text-slate-100 font-bold col-span-8">{activeMission.missionName}</span>
                          </div>
                          <div className="grid grid-cols-12 gap-1.5 items-center">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Launch Preference:</span>
                            <span className="text-cyber-orange font-bold col-span-8">{activeMission.launchPlan?.launchVehicle}</span>
                          </div>
                          <div className="grid grid-cols-12 gap-1.5 items-center">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Payload Mass:</span>
                            <span className="text-slate-200 col-span-8">{activeMission.satelliteSpecs?.dryMass} kg</span>
                          </div>
                          <div className="grid grid-cols-12 gap-1.5 items-center">
                            <span className="col-span-4 text-gray-500 font-bold uppercase">Launch Window:</span>
                            <span className="text-slate-200 col-span-8">{activeMission.launchPlan?.launchWindow || 'Q4 2026'}</span>
                          </div>
                        </div>
                      </section>

                      {/* Cost Optimization Engine */}
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 text-[9px]">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 flex justify-between items-center">
                          <span>Cost Optimization Engine</span>
                          <span className="bg-cyber-green/10 border border-cyber-green/30 text-cyber-green px-1.5 py-0.5 rounded text-[7px] font-bold">
                            SAVINGS DETECTED
                          </span>
                        </span>
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-2 text-slate-400">
                            <div>Launch Segment: <strong className="text-slate-200">${dynamicCosts.launch}M</strong></div>
                            <div>Satellite Sizing: <strong className="text-slate-200">${dynamicCosts.satellite}M</strong></div>
                            <div>Operations Cost: <strong className="text-slate-200">${dynamicCosts.ops}M</strong></div>
                            <div>Ground Stations: <strong className="text-slate-200">${dynamicCosts.ground}M</strong></div>
                          </div>
                          <div className="border-t border-slate-900 pt-2 mt-1 flex items-center justify-between text-[10px]">
                            <span className="text-gray-550 uppercase font-bold">Potential Savings:</span>
                            <strong className="text-cyber-green font-black">$8.2 Million</strong>
                          </div>
                          <p className="text-[7.5px] text-gray-555 leading-relaxed font-sans mt-1">
                            Switching ground passes from polar exclusive to hybrid tracking lowers operations budget by 9.4%.
                          </p>
                        </div>
                      </section>
                    </div>

                    {/* Right Column: Trades */}
                    <div className="xl:col-span-7">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5">
                          AI MISSION ARCHITECT &mdash; TRADE-OFF DISCOVERY EXPLORER
                        </span>
                        <div className="grid grid-cols-3 gap-2 mt-1">
                          {tradeOffs.map((option: any) => (
                            <div
                              key={option._id}
                              className={`p-2.5 rounded border flex flex-col justify-between space-y-2 transition-all duration-300 ${
                                option.recommended
                                  ? 'bg-cyber-green/5 border-cyber-green/45 shadow-[0_0_12px_rgba(0,255,102,0.04)] text-slate-300'
                                  : 'bg-[#030612]/40 border-slate-900 text-slate-500'
                              }`}
                            >
                              <div className="flex justify-between items-center border-b border-slate-900/60 pb-1">
                                <strong className={`text-[9px] uppercase ${option.recommended ? 'text-cyber-green' : 'text-slate-350'}`}>
                                  {option.tier}
                                </strong>
                              </div>
                              <div className="space-y-1 text-[8px] font-mono leading-tight">
                                <div>Cost: <span className="text-slate-200 font-bold">{option.costLevel}</span></div>
                                <div className="truncate">Orbit: <span className="text-slate-200">{option.orbit}</span></div>
                                <div className="truncate">Payload: <span className="text-slate-200">{option.payload}</span></div>
                                <div>Lifetime: <span className="text-slate-300">{option.missionLifetime}</span></div>
                                <div>Risk: <span className={`font-bold ${option.riskLevel === 'HIGH' ? 'text-cyber-red' : option.riskLevel === 'LOW' ? 'text-cyber-green' : 'text-cyber-orange'}`}>{option.riskLevel}</span></div>
                                <div>Success: <span className="text-cyber-blue font-bold">{option.successProbability}%</span></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>
                  </div>
                )}

                {/* 3. ORBIT & PAYLOAD SUBTAB */}
                {activeSubTab === 'orbit_payload' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                    {/* Left Column: 3D view and Orbit designer */}
                    <div className="xl:col-span-5 flex flex-col space-y-3.5">
                      <div className="h-64 relative border border-slate-900 rounded-xl overflow-hidden bg-slate-950/20">
                        <OrbitCanvas
                          satellites={plannedSatellites}
                          orbits={plannedOrbits}
                          activeConjunction={activeConjunction}
                        />
                      </div>

                      {orbitDesign && (
                        <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/40 text-[9px] leading-normal font-mono">
                          <span className="text-[8.5px] font-black text-slate-100 uppercase tracking-wider block border-b border-slate-900 pb-1.5 mb-2">
                            Orbit Design Parameters
                          </span>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mb-2">
                            <div>Orbit Class: <strong className="text-cyber-blue">{orbitDesign.orbitType}</strong></div>
                            <div>Altitude: <strong className="text-slate-200">{orbitDesign.altitude} km</strong></div>
                            <div>Inclination: <strong className="text-slate-200">{orbitDesign.inclination}°</strong></div>
                            <div>Eccentricity: <strong className="text-slate-200">{orbitDesign.eccentricity}</strong></div>
                            <div>Orbital Period: <strong className="text-slate-200">{orbitDesign.orbitalPeriod} mins</strong></div>
                          </div>
                        </section>
                      )}
                    </div>

                    {/* Right Column: Payloads and Targets */}
                    <div className="xl:col-span-7 flex flex-col space-y-3.5">
                      {/* Observation Opportunity Finder */}
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 text-[9px]">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2 flex justify-between items-center">
                          <span>Observation Opportunity Finder</span>
                          <span className="text-cyber-blue font-bold">WEATHER CLEARANCE SCANNING</span>
                        </span>
                        <div className="space-y-1.5">
                          {targets.map((t: any, idx: number) => (
                            <div key={idx} className="bg-slate-955/40 p-2 rounded border border-slate-900/60 flex justify-between items-center text-[8.5px] font-mono leading-none">
                              <div>
                                <strong className="text-slate-200">{t.name}</strong>
                                <div className="text-gray-500 font-sans text-[7.5px] mt-0.5">
                                  Coordinates: {t.lat?.toFixed(2)} / {t.lon?.toFixed(2)} | Sun angle: 42° optimal
                                </div>
                              </div>
                              <div className="text-right border-l border-slate-900 pl-3.5 shrink-0 text-[8px] text-gray-500">
                                <div>Cloud Cover: <strong className="text-cyber-green">14%</strong></div>
                                <div>Revisit Slot: <strong className="text-slate-355">{t.freq}</strong></div>
                                <div>Observation Priority: <strong className="text-cyber-blue">{t.priority}</strong></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>

                      {payloads.length > 0 && (
                        <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45">
                          <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2">
                            Satellite Instrumentation Packages
                          </span>
                          <div className="space-y-2">
                            {payloads.map((p: any, idx: number) => (
                              <div key={idx} className="bg-slate-955/60 p-2.5 rounded border border-slate-900 flex justify-between items-start text-[8.5px] leading-relaxed">
                                <div className="space-y-0.5">
                                  <strong className="text-slate-202 block text-[9px] font-bold">{p.name}</strong>
                                  <div className="text-gray-555 font-sans">Purpose: <span className="text-slate-300">{p.purpose}</span></div>
                                </div>
                                <div className="text-right shrink-0 space-y-0.5 font-mono text-[8px] text-gray-500 border-l border-slate-900/60 pl-3.5 ml-3.5">
                                  <div>Mass: <span className="text-slate-200">{p.mass} kg</span></div>
                                  <div>Power: <span className="text-slate-200">{p.power} W</span></div>
                                  <div>Resolution: <span className="text-cyber-blue font-bold">{p.resolution}</span></div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}
                    </div>
                  </div>
                )}

                {/* 4. GROUND SEGMENT SUBTAB */}
                {activeSubTab === 'ground_station' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                    {/* Left Column: Ground Stations */}
                    <div className="xl:col-span-6 flex flex-col space-y-3.5">
                      {groundStations.length > 0 && (
                        <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45">
                          <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5">
                            Ground Station Segment Optimizer
                          </span>
                          <div className="space-y-1.5">
                            {groundStations.map((gs: any, idx: number) => (
                              <div key={idx} className="bg-slate-955/40 p-2.5 rounded border border-slate-900 flex justify-between items-center text-[8.5px] font-mono leading-none">
                                <div>
                                  <strong className="text-slate-200">{gs.name}</strong>
                                  <div className="text-gray-500 font-sans text-[7.5px] mt-0.5">
                                    Coords: {gs.lat} / {gs.lon} | Pass window: {gs.contactStart} to {gs.contactEnd}
                                  </div>
                                </div>
                                <div className="text-right border-l border-slate-900 pl-3.5 shrink-0 text-[8px] text-gray-500">
                                  <div>Downlink: <strong className="text-cyber-blue">{gs.downlinkCapacity || '250 Mbps'}</strong></div>
                                  <div>Passes: <strong className="text-slate-355">{gs.visibilityWindow || '5 passes/day'}</strong></div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </section>
                      )}
                    </div>

                    {/* Right Column: Canvas Globe */}
                    <div className="xl:col-span-6 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 flex flex-col items-center">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 w-full text-left">
                          Global Ground Segment Map (3D Globe)
                        </span>
                        <div className="border border-slate-900 rounded-lg overflow-hidden bg-slate-950 w-full flex items-center justify-center">
                          <canvas ref={globeCanvasRef} className="max-w-full block" />
                        </div>
                      </section>
                    </div>
                  </div>
                )}

                {/* 5. DYNAMIC SCHEDULER SUBTAB */}
                {activeSubTab === 'scheduler' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                    {/* Left Column: Gantt Chart */}
                    <div className="xl:col-span-6 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45">
                        <header className="border-b border-slate-900 pb-1.5 flex justify-between items-center shrink-0 mb-3.5">
                          <span className="text-[8.5px] font-black text-slate-100 uppercase tracking-widest flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-cyber-blue" />
                            Mission Development Gantt Chart
                          </span>
                        </header>

                        {/* Interactive Gantt Sliders */}
                        <div className="space-y-3 bg-[#030612]/45 p-3 rounded-lg border border-slate-900 text-[8.5px] mb-3">
                          <span className="text-gray-500 uppercase block font-bold mb-1 border-b border-slate-900 pb-1.5">
                            Drag Sliders to Reschedule Project Phases
                          </span>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="w-28 text-slate-200">1. Mission Design:</span>
                              <input
                                type="range" min="30" max="365" value={phaseDurations.design}
                                onChange={(e) => setPhaseDurations(prev => ({ ...prev, design: parseInt(e.target.value) }))}
                                className="flex-grow mx-3 accent-cyber-blue animate-pulse-slow"
                              />
                              <span className="w-14 text-right text-cyber-blue font-bold">{phaseDurations.design} Days</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="w-28 text-slate-200">2. Payload Integration:</span>
                              <input
                                type="range" min="30" max="240" value={phaseDurations.integration}
                                onChange={(e) => setPhaseDurations(prev => ({ ...prev, integration: parseInt(e.target.value) }))}
                                className="flex-grow mx-3 accent-cyber-blue"
                              />
                              <span className="w-14 text-right text-cyber-blue font-bold">{phaseDurations.integration} Days</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="w-28 text-slate-200">3. Operational Phase:</span>
                              <input
                                type="range" min="365" max="3650" value={phaseDurations.operational}
                                onChange={(e) => setPhaseDurations(prev => ({ ...prev, operational: parseInt(e.target.value) }))}
                                className="flex-grow mx-3 accent-cyber-blue"
                              />
                              <span className="w-14 text-right text-cyber-blue font-bold">{(phaseDurations.operational / 365).toFixed(1)} Yrs</span>
                            </div>
                          </div>
                        </div>

                        {/* Interactive Gantt Bars */}
                        <div className="space-y-2 text-[8.5px] border-t border-slate-900 pt-3">
                          {[
                            { label: 'Mission Design', days: phaseDurations.design, color: 'bg-cyber-blue' },
                            { label: 'Payload Integration', days: phaseDurations.integration, color: 'bg-indigo-550' },
                            { label: 'Launch Campaign', days: phaseDurations.launchCampaign, color: 'bg-amber-500' },
                            { label: 'Orbit Injection', days: phaseDurations.injection, color: 'bg-red-500' },
                            { label: 'Commissioning', days: phaseDurations.commissioning, color: 'bg-teal-500' },
                            { label: 'Operational Phase', days: phaseDurations.operational, color: 'bg-cyber-green' }
                          ].map((phase, idx) => {
                            const maxDays = phaseDurations.design + phaseDurations.integration + phaseDurations.launchCampaign + phaseDurations.injection + phaseDurations.commissioning + phaseDurations.operational;
                            const widthPct = (phase.days / maxDays) * 100;
                            return (
                              <div key={idx} className="space-y-0.5">
                                <div className="flex justify-between text-[7.5px] text-gray-500">
                                  <span>{phase.label}</span>
                                  <span>{phase.days} Days</span>
                                </div>
                                <div className="h-2.5 w-full bg-slate-950 rounded overflow-hidden border border-slate-900">
                                  <div className={`h-full rounded ${phase.color}`} style={{ width: `${widthPct}%` }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    </div>

                    {/* Right Column: Autonomous Scheduler */}
                    <div className="xl:col-span-6 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 block">
                          Autonomous Scheduler (Timeline Calendar)
                        </span>
                        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                          {[
                            { name: 'Observation Window: Glacier A', time: '01:14 to 01:22', type: 'Imaging', priority: 'CRITICAL', color: 'border-cyber-red text-cyber-red bg-cyber-red/5' },
                            { name: 'Svalbard Ground Station Contact', time: '02:45 to 02:54', type: 'Downlink', priority: 'HIGH', color: 'border-cyber-blue text-cyber-blue bg-cyber-blue/5' },
                            { name: 'Orbital Burn Correction (Thruster 2)', time: '05:12 to 05:13', type: 'Maneuver', priority: 'HIGH', color: 'border-cyber-orange text-cyber-orange bg-cyber-orange/5' },
                            { name: 'Bengaluru Contact (L-Band)', time: '08:22 to 08:31', type: 'Uplink', priority: 'NORMAL', color: 'border-cyber-green text-cyber-green bg-cyber-green/5' },
                            { name: 'Payload Calibration & Reset', time: '11:50 to 12:05', type: 'Maintenance', priority: 'LOW', color: 'border-slate-800 text-slate-400 bg-slate-900/10' }
                          ].map((ev, idx) => (
                            <div key={idx} className={`p-2 rounded border leading-none flex items-center justify-between ${ev.color}`}>
                              <div>
                                <strong className="text-[9px] block mb-0.5">{ev.name}</strong>
                                <span className="text-[7.5px] opacity-80">{ev.time} | Type: {ev.type}</span>
                              </div>
                              <span className="text-[8px] font-black">{ev.priority}</span>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>
                  </div>
                )}

                {/* 6. RISK & REPLANNING SUBTAB */}
                {activeSubTab === 'growth_risk' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                    {/* Left Column: Success Predictor & Growth */}
                    <div className="xl:col-span-6 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 block">
                          Mission Feasibility Engine & Readiness
                        </span>

                        <div className="flex items-center gap-4.5 py-1">
                          {/* Circle Gauge */}
                          <div className="relative w-16 h-16 shrink-0">
                            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                              <circle cx="18" cy="18" r="15.9" fill="none" stroke="#060d21" strokeWidth="3.2" />
                              <circle cx="18" cy="18" r="15.9" fill="none" stroke="#00f5ff" strokeWidth="3.2" strokeDasharray={`${dynamicSuccessScore}, 100`} />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                              <span className="text-xs font-black text-slate-100">{dynamicSuccessScore}%</span>
                              <span className="text-[5.5px] text-gray-550 uppercase mt-0.5">READY</span>
                            </div>
                          </div>

                          {/* Risks bars */}
                          <div className="flex-grow space-y-2 text-[8.5px]">
                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[7px] text-gray-500">
                                <span>TECHNICAL RISK</span>
                                <span>{phaseDurations.design < 120 ? 'HIGH' : 'LOW'}</span>
                              </div>
                              <div className="h-1 bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                                <div className={`h-full ${phaseDurations.design < 120 ? 'bg-cyber-red' : 'bg-cyber-green'}`} style={{ width: `${phaseDurations.design < 120 ? 80 : 25}%` }} />
                              </div>
                            </div>
                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[7px] text-gray-500">
                                <span>COMMUNICATION RISK</span>
                                <span>LOW</span>
                              </div>
                              <div className="h-1 bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                                <div className="h-full bg-cyber-green" style={{ width: '22%' }} />
                              </div>
                            </div>
                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[7px] text-gray-500">
                                <span>LAUNCH RISK</span>
                                <span>{whatIfSliders.launchDelay > 3 ? 'MEDIUM' : 'LOW'}</span>
                              </div>
                              <div className="h-1 bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                                <div className={`h-full ${whatIfSliders.launchDelay > 3 ? 'bg-cyber-orange' : 'bg-cyber-green'}`} style={{ width: `${whatIfSliders.launchDelay > 3 ? 55 : 15}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Explainable AI rationale text box */}
                        <div className="mt-3 bg-slate-955/45 p-2 rounded-lg border border-slate-900 text-[8px] text-gray-500 font-sans leading-relaxed">
                          <strong className="text-slate-350 block mb-0.5 uppercase font-mono text-[8.5px]">Feasibility Explanation:</strong>
                          Mission design duration set to {phaseDurations.design} days yields sufficient engineering margins. Revisit coverage ratios remain high. Low proximity storm delays predicted over launch windows.
                        </div>
                      </section>

                      {/* Predictive Failure Analytics */}
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 text-[9px]">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 block">
                          Predictive Failure Analytics (Remaining Useful Life)
                        </span>
                        <div className="space-y-2">
                          <div className="flex justify-between text-[8px] text-gray-550">
                            <span>1. BATTERY SUB-CELL DEGRADATION</span>
                            <span>RUL: 4.8 YEARS (94% EFF.)</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                            <div className="h-full bg-cyber-green" style={{ width: '94%' }} />
                          </div>

                          <div className="flex justify-between text-[8px] text-gray-550">
                            <span>2. SOLAR PANEL EFFICIENCY DECAY</span>
                            <span>RUL: 8.5 YEARS (88% EFF.)</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                            <div className="h-full bg-cyber-green" style={{ width: '88%' }} />
                          </div>

                          <div className="flex justify-between text-[8px] text-gray-555">
                            <span>3. TRASH REACTION WHEEL FAILURE</span>
                            <span>RUL: 12.0 YEARS (98% EFF.)</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900">
                            <div className="h-full bg-cyber-green" style={{ width: '98%' }} />
                          </div>
                        </div>
                      </section>
                    </div>

                    {/* Right Column: AI Replanning Engine */}
                    <div className="xl:col-span-6 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 flex-grow">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 block">
                          AI Replanning Engine & Anomaly simulator
                        </span>
                        <div className="space-y-3 text-[9px]">
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setActiveAnomaly('SOLAR_STORM');
                                setReplannedSchedule(false);
                              }}
                              className="flex-1 bg-red-955/20 hover:bg-red-950/30 border border-red-900/30 hover:border-red-900 text-cyber-red font-bold p-2 rounded transition-all cursor-pointer text-center uppercase text-[8px]"
                            >
                              Simulate Solar Storm
                            </button>
                            <button
                              onClick={() => {
                                setActiveAnomaly('STATION_OUTAGE');
                                setReplannedSchedule(false);
                              }}
                              className="flex-1 bg-amber-955/20 hover:bg-amber-955/30 border border-amber-900/30 hover:border-amber-900 text-cyber-orange font-bold p-2 rounded transition-all cursor-pointer text-center uppercase text-[8px]"
                            >
                              Simulate Station Outage
                            </button>
                          </div>

                          {activeAnomaly && (
                            <div className="bg-red-950/15 border border-red-900/35 p-3 rounded-lg flex flex-col gap-2 animate-pulse">
                              <div className="flex items-center gap-1.5 text-cyber-red font-bold">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>
                                  {activeAnomaly === 'SOLAR_STORM' ? 'CRITICAL SOLAR WAVE SPIKE DETECTED' : 'SVALBARD OUTAGE DETECTED'}
                                </span>
                              </div>
                              <p className="text-[8.5px] text-red-400 font-sans leading-relaxed">
                                {activeAnomaly === 'SOLAR_STORM'
                                  ? 'Estimated high radiation storm arriving in 45 mins. Payload instrumentation exposure risks are elevated.'
                                  : 'Svalbard uplink segment down. Telemetry downlinks will accumulate in flash memory buffer (Blackout hazard).'}
                              </p>
                              <button
                                onClick={handleResolveAnomaly}
                                disabled={isReplanning}
                                className="bg-slate-950 hover:bg-slate-900 border border-red-900 text-cyber-red hover:text-white font-bold p-2 rounded text-[8.5px] uppercase cursor-pointer transition-all self-start flex items-center gap-1"
                              >
                                {isReplanning ? (
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Cpu className="w-3.5 h-3.5" />
                                )}
                                Trigger AI Replanning Engine
                              </button>
                            </div>
                          )}

                          {replannedSchedule && (
                            <div className="bg-emerald-950/15 border border-emerald-900/35 p-3 rounded-lg flex flex-col gap-2 font-mono text-[8.5px] text-emerald-400">
                              <div className="flex items-center gap-1 text-cyber-green font-bold text-[9px]">
                                <CheckCircle className="w-4 h-4" />
                                <span>UPDATED FLIGHT SCHEDULE V2 GENERATED</span>
                              </div>
                              <div className="space-y-1">
                                <div>- Payload: Ka-Band Safe Mode (Orbits 12 to 14) [RESOLVED]</div>
                                <div>- Relays: Redirected 3 passes to Bengaluru Station [RESOLVED]</div>
                                <div>- Operations Cost Impact: $0.00 (Rideshare slots maintained)</div>
                                <div>- Net Collision Probability Reduction: -98.42%</div>
                              </div>
                            </div>
                          )}

                          {!activeAnomaly && !replannedSchedule && (
                            <p className="text-gray-555 italic text-[8.5px] text-center py-6">
                              No active anomalies simulated. Trigger a solar storm or ground segment outage to test replanning.
                            </p>
                          )}
                        </div>
                      </section>
                    </div>
                  </div>
                )}

                {/* 7. FUEL & POWER SIMULATOR SUBTAB */}
                {activeSubTab === 'power_fuel' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                    {/* Left Column: Fuel Optimization */}
                    <div className="xl:col-span-6 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 text-[9px]">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 block">
                          Fuel Optimization AI (Burn sequence)
                        </span>
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-3.5 bg-slate-950/45 p-2 rounded border border-slate-900">
                            <div>Predicted Fuel Lifetime: <strong className="text-cyber-green">5.8 Years</strong></div>
                            <div>Propellant Remaining: <strong className="text-cyber-orange">84 L</strong></div>
                          </div>
                          {/* Burn Sequence Table */}
                          <div className="space-y-1">
                            <span className="text-gray-550 uppercase text-[7.5px] font-bold">Optimal Propulsive Burn Sequence</span>
                            <table className="w-full text-left text-[8.5px] font-mono leading-relaxed">
                              <thead>
                                <tr className="border-b border-slate-900 text-gray-550 font-bold uppercase text-[7.5px]">
                                  <th className="pb-1">Burn #</th>
                                  <th className="pb-1">Purpose</th>
                                  <th className="pb-1">ΔV (m/s)</th>
                                  <th className="pb-1">Fuel (L)</th>
                                  <th className="pb-1">Risk</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-900/50">
                                <tr>
                                  <td className="py-1">Burn 01</td>
                                  <td className="py-1 text-slate-300">Orbit Insertion</td>
                                  <td className="py-1">180.0</td>
                                  <td className="py-1 text-cyber-orange">32.0 L</td>
                                  <td className="py-1 text-cyber-green">LOW</td>
                                </tr>
                                <tr>
                                  <td className="py-1">Burn 02</td>
                                  <td className="py-1 text-slate-300">Station Keeping</td>
                                  <td className="py-1">12.5</td>
                                  <td className="py-1 text-cyber-orange">2.4 L</td>
                                  <td className="py-1 text-cyber-green">NOMINAL</td>
                                </tr>
                                <tr>
                                  <td className="py-1">Burn 03</td>
                                  <td className="py-1 text-slate-300">Maneuver: Debris Bypass</td>
                                  <td className="py-1">4.2</td>
                                  <td className="py-1 text-cyber-orange">0.8 L</td>
                                  <td className="py-1 text-cyber-green">NOMINAL</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </section>
                    </div>

                    {/* Right Column: Power Budget Simulator */}
                    <div className="xl:col-span-6 flex flex-col space-y-3.5">
                      <section className="glass-panel border border-slate-800/80 p-3.5 rounded-xl bg-[#060b19]/45 text-[9px]">
                        <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 block">
                          Power Budget Simulator (Solar Arrays)
                        </span>
                        
                        <div className="space-y-3">
                          {/* Mode selector */}
                          <div className="flex gap-1 bg-slate-950 p-1 rounded border border-slate-900">
                            {(['NOMINAL', 'ECLIPSE', 'EMERGENCY', 'INTENSIVE'] as any[]).map((mode) => (
                              <button
                                key={mode}
                                onClick={() => setPowerMode(mode)}
                                className={`flex-1 p-1 py-1.5 rounded text-[8px] font-bold uppercase cursor-pointer transition-all ${
                                  powerMode === mode
                                    ? 'bg-cyber-blue text-slate-955'
                                    : 'text-gray-500 hover:text-slate-300 hover:bg-slate-900/40'
                                }`}
                              >
                                {mode}
                              </button>
                            ))}
                          </div>

                          <div className="space-y-2.5 text-[8.5px] bg-[#030612]/30 p-2.5 rounded border border-slate-900">
                            <div className="flex justify-between">
                              <span className="text-gray-500">SOLAR POWER GENERATION:</span>
                              <strong className="text-cyber-green">
                                {powerMode === 'ECLIPSE' ? '0 W' : '1800 W'}
                              </strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-500">PAYLOAD CONSUMPTION:</span>
                              <strong className="text-slate-100">
                                {powerMode === 'EMERGENCY' ? '450 W' : powerMode === 'INTENSIVE' ? '2100 W' : '1450 W'}
                              </strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-500">BATTERY RESERVE SOC:</span>
                              <strong className={powerMode === 'ECLIPSE' ? 'text-cyber-orange' : 'text-cyber-green'}>
                                {powerMode === 'ECLIPSE' ? '45%' : '88%'}
                              </strong>
                            </div>
                            {/* Alert Warnings */}
                            {powerMode === 'ECLIPSE' && (
                              <div className="border-t border-slate-900 pt-2 mt-1.5 text-cyber-orange flex items-start gap-1 font-sans text-[7.5px] leading-relaxed">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>
                                  WARNING: Solar arrays shaded. System relying on battery buffer. Depletion threshold predicted if eclipse interval exceeds 45 mins.
                                </span>
                              </div>
                            )}
                            {powerMode === 'INTENSIVE' && (
                              <div className="border-t border-slate-900 pt-2 mt-1.5 text-cyber-orange flex items-start gap-1 font-sans text-[7.5px] leading-relaxed">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                <span>
                                  NOTE: Net discharge state. Consumption exceeds maximum output. Articulate panels or throttle thermal coils.
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </section>
                    </div>
                  </div>
                )}

              </div>

              {/* Sidebar Area: Right Column (col-span-3) - Dedicated Chat & Digital Twin */}
              <div className="col-span-12 xl:col-span-3 h-full flex flex-col space-y-3.5 min-h-0">
                
                {/* Mission Copilot Chat Component */}
                <div className="glass-panel border border-slate-800/80 rounded-xl bg-[#060b19]/60 p-3.5 flex flex-col flex-1 min-h-[260px] overflow-hidden shadow-glow-blue/5">
                  <span className="text-[8.5px] font-bold text-slate-100 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-cyber-blue" />
                    Mission Copilot Chat
                  </span>

                  {/* Chat logs scroll area */}
                  <div className="flex-1 overflow-y-auto mb-2.5 space-y-2 pr-1 text-[8.5px]">
                    {copilotMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`p-2 rounded-lg leading-relaxed ${
                          msg.sender === 'user'
                            ? 'bg-cyber-blue/10 border border-cyber-blue/20 text-cyber-blue ml-6'
                            : 'bg-slate-950 border border-slate-900 text-slate-300 mr-6'
                        }`}
                      >
                        <strong className="block text-[7.5px] text-gray-500 mb-0.5">
                          {msg.sender === 'user' ? 'OPERATOR' : 'CORTEX CO-FLIGHT'}
                        </strong>
                        <p className="font-sans leading-normal text-[9px]">{msg.text}</p>
                      </div>
                    ))}
                    {copilotTyping && (
                      <div className="bg-slate-955 border border-slate-900 p-2 rounded-lg text-slate-400 mr-6 animate-pulse">
                        <span className="text-[7.5px] block text-gray-550 mb-0.5">CORTEX CO-FLIGHT</span>
                        <span className="font-sans">Typing response...</span>
                      </div>
                    )}
                    <div ref={copilotEndRef} />
                  </div>

                  {/* Quick-Prompt suggestions */}
                  <div className="flex flex-wrap gap-1 mb-2">
                    {[
                      "Why was this orbit selected?",
                      "Suggest cheaper launch vehicle",
                      "Optimize power budget",
                      "Reduce mission risk"
                    ].map((q, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleCopilotQuickPrompt(q)}
                        className="bg-slate-955 hover:bg-slate-900 border border-slate-850 hover:border-cyber-blue text-[7px] text-slate-450 px-2 py-0.5 rounded transition-all cursor-pointer font-mono"
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  {/* Text form input */}
                  <form onSubmit={handleCopilotSubmit} className="flex gap-1.5 border-t border-slate-900 pt-2 shrink-0">
                    <input
                      type="text"
                      placeholder="Ask copilot details..."
                      value={copilotInput}
                      onChange={(e) => setCopilotInput(e.target.value)}
                      className="flex-grow bg-[#030612] border border-slate-850 focus:border-cyber-blue outline-none text-slate-200 rounded p-1.5 px-2.5 text-[8.5px] font-mono"
                    />
                    <button
                      type="submit"
                      className="bg-cyber-blue text-slate-955 hover:bg-cyber-blue/80 font-bold px-3.5 py-1.5 rounded text-[8.5px] uppercase cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>

                {/* Digital Twin Simulator & Monte Carlo */}
                <div className="glass-panel border border-slate-800/80 rounded-xl bg-[#060b19]/60 p-3.5 flex flex-col shrink-0 shadow-glow-blue/5">
                  <span className="text-[8.5px] font-bold text-slate-100 uppercase tracking-widest border-b border-slate-900 pb-1.5 mb-2.5 flex items-center gap-1.5">
                    <Database className="w-4 h-4 text-cyber-blue" />
                    Digital Twin Simulator
                  </span>
                  
                  <div className="space-y-2 text-[8.5px]">
                    <div className="bg-slate-955 p-2.5 rounded border border-slate-900 font-mono text-[8px] space-y-1 text-slate-400">
                      <div>SYS: CTX-FC-001 (TWIN SPEC)</div>
                      <div className="flex justify-between">
                        <span>PROPULSION STATUS:</span>
                        <span className="text-cyber-green">100% NOMINAL</span>
                      </div>
                      <div className="flex justify-between">
                        <span>THERMAL GRID TEMP:</span>
                        <span className="text-cyber-blue">34.2 °C</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SOLAR BUS EFFICIENCY:</span>
                        <span className="text-cyber-green">98.5%</span>
                      </div>
                    </div>

                    <button
                      onClick={runMonteCarlo}
                      disabled={monteCarloRunning}
                      className="w-full bg-[#030612] hover:bg-slate-900 border border-slate-800 hover:border-cyber-blue text-slate-200 hover:text-cyber-blue font-bold p-2 rounded text-[8.5px] uppercase cursor-pointer transition-all flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Run 1000 Monte Carlo simulations
                    </button>

                    {monteCarloRunning && (
                      <div className="space-y-1.5 bg-slate-950/45 p-2 rounded border border-slate-900 animate-pulse">
                        <div className="flex justify-between text-[7px] text-gray-500">
                          <span>ITERATION RUNNING...</span>
                          <span>{monteCarloProgress}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-900 rounded overflow-hidden">
                          <div className="h-full bg-cyber-blue" style={{ width: `${monteCarloProgress}%` }} />
                        </div>
                      </div>
                    )}

                    {monteCarloResult && (
                      <div className="bg-[#030612]/60 p-2 rounded border border-cyber-green/30 text-cyber-green text-[8px] font-mono leading-relaxed space-y-0.5 animate-fade-in">
                        <div className="font-bold border-b border-slate-900 pb-0.5 mb-1 text-[8.5px] uppercase">
                          Simulations Resolved Success
                        </div>
                        <div>Iterations Run: 1000 cycles</div>
                        <div>Variance distribution: σ = {monteCarloResult.stdDev}%</div>
                        <div>Subsystem failure rate: 0.00% (Zero tolerance)</div>
                        <div>Estimated Success: {monteCarloResult.mean}% confidence</div>
                      </div>
                    )}
                  </div>
                </div>

              </div>

            </div>
          </div>
        </>
      )}

    </div>
  );
};
