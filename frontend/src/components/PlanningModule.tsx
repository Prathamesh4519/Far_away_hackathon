import React, { useState, useEffect } from 'react';
import { OrbitCanvas } from './OrbitCanvas.tsx';
import {
  Cpu,
  Workflow,
  Compass,
  RotateCcw,
  Trash2,
  Download,
  SlidersHorizontal,
  Calendar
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
  activeConjunction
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

  // Input states
  const [objective, setObjective] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);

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
  const fetchMissions = async () => {
    try {
      const res = await fetch('/api/planning/missions');
      const data = await res.json();
      setMissions(data);
      if (data.length > 0 && !selectedMissionId) {
        setSelectedMissionId(data[0]._id);
      }
    } catch (err) {
      console.error("Error loading missions:", err);
    }
  };

  useEffect(() => {
    fetchMissions();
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
      setWhatIfResult(null);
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
      setWhatIfResult(null);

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
    } catch (err) {
      console.error("Error loading mission details:", err);
    }
  };

  useEffect(() => {
    if (selectedMissionId) {
      loadMissionDetails(selectedMissionId);
    }
  }, [selectedMissionId]);

  // Generate Mission Handler
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objective.trim()) return;

    setIsGenerating(true);
    setGenerationStep(0);
    setActiveMission(null);

    // Stepper animation
    for (let i = 0; i < generationStages.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 300));
      setGenerationStep(i + 1);
    }

    try {
      const response = await fetch('/api/planning/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          objective,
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
    await new Promise(resolve => setTimeout(resolve, 1000));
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
    if (!window.confirm("Are you sure you want to delete this mission plan and all database schedules?")) return;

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
      const res = await fetch(`/api/missions/${activeMission._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'SCHEDULED' })
      });
      const data = await res.json();
      setSelectedMissionId(data._id);
      loadMissionDetails(data._id);
      alert("Mission blueprint approved and marked as SCHEDULED.");
    } catch (err) {
      console.error("Error approving schedule:", err);
    }
  };

  // Reset constellation state
  const handleResetState = async () => {
    try {
      await fetch('/api/demo/reset', { method: 'POST' });
      setSelectedMissionId('');
      fetchMissions();
      alert("Operations Console seeded back to nominal state.");
    } catch (err) {
      console.error("Error resetting state:", err);
    }
  };

  // Export report payloads
  const handleExportTextReport = (title: string, content: string, filename: string) => {
    const fullContent = `=== ${title.toUpperCase()} ===\n\n${content}`;
    const blob = new Blob([fullContent], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
  };

  const getPredictedCategory = (text: string) => {
    const t = text.toLowerCase();
    if (!t) return "N/A";
    if (t.includes("fire") || t.includes("forest") || t.includes("burn") || t.includes("wildfire")) return "Disaster Monitoring";
    if (t.includes("fish") || t.includes("vessel") || t.includes("illegal") || t.includes("maritime") || t.includes("ship")) return "Maritime Surveillance";
    if (t.includes("comms") || t.includes("communication") || t.includes("internet") || t.includes("broadband") || t.includes("india")) return "Communication";
    if (t.includes("glacier") || t.includes("ice") || t.includes("snow") || t.includes("polar") || t.includes("antarctica")) return "Climate Monitoring";
    if (t.includes("mars") || t.includes("atmosphere") || t.includes("orbit") || t.includes("deep space")) return "Scientific Research";
    return "Earth Observation";
  };

  const getPredictedComplexity = (text: string) => {
    const t = text.toLowerCase();
    if (!t) return "N/A";
    if (t.includes("comms") || t.includes("communication") || t.includes("internet") || t.includes("geo")) return "CRITICAL (GEO Sizing)";
    if (t.includes("illegal") || t.includes("radar") || t.includes("sar") || t.includes("mars") || t.includes("deep space")) return "HIGH (Active Sizing)";
    return "MEDIUM (LEO Passive)";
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

  return (
    <div className="flex-grow p-3.5 flex flex-col space-y-3 max-w-[1700px] w-full mx-auto h-[calc(100vh-76px)] overflow-hidden font-mono text-[10px] text-slate-300 bg-[#02040c]">
      
      {/* SECTION A: TOP MASTER STATUS BAR */}
      <header className="glass-panel border border-slate-800/80 p-2.5 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between shrink-0 bg-[#090e1c]/60 gap-3">
        <div className="space-y-0.5">
          <span className="text-[8.5px] text-gray-500 uppercase tracking-widest block leading-none">
            AI MISSION ARCHITECT &mdash; Status: <span className="text-cyber-blue font-bold">{activeMission?.status || 'STANDBY'}</span>
          </span>
          <h2 className="text-xs font-black text-slate-100 flex items-center gap-1.5 leading-none">
            <Workflow className="w-4 h-4 text-cyber-blue animate-pulse" />
            MISSION PLANNING &amp; SCHEDULING CONSOLE
          </h2>
        </div>

        {/* Meters */}
        {activeMission && (
          <div className="hidden lg:flex gap-5 items-center select-none text-[8.5px]">
            <div className="space-y-1">
              <span className="text-gray-500 uppercase block text-right">Success Score</span>
              <div className="flex items-center gap-2">
                <div className="w-16 bg-slate-950 border border-slate-900 rounded h-1 overflow-hidden">
                  <div className="bg-cyber-green h-full" style={{ width: `${activeMission.confidenceScore}%` }} />
                </div>
                <strong className="text-cyber-green font-bold">{activeMission.confidenceScore}%</strong>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-gray-500 uppercase block text-right">Fuel Margin</span>
              <div className="flex items-center gap-2">
                <div className="w-16 bg-slate-950 border border-slate-900 rounded h-1 overflow-hidden">
                  <div className="bg-cyber-orange h-full" style={{ width: `${activeMission.fuelBudget?.totalFuelMargin || 35}%` }} />
                </div>
                <strong className="text-cyber-orange font-bold">{activeMission.fuelBudget?.totalFuelMargin || 35}%</strong>
              </div>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-2 self-stretch md:self-auto justify-end">
          {missions.length > 0 && (
            <select
              value={selectedMissionId}
              onChange={(e) => setSelectedMissionId(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-[9px] text-slate-300 rounded p-1.5 focus:border-cyber-blue outline-none cursor-pointer font-mono"
            >
              <option value="">-- Active Mission --</option>
              {missions.map((m: any) => (
                <option key={m._id} value={m._id}>{m.missionName}</option>
              ))}
            </select>
          )}

          {activeMission && (
            <>
              <button
                onClick={handleApproveSchedule}
                className="bg-emerald-950 hover:bg-emerald-900 border border-emerald-900 text-cyber-green font-bold p-1.5 px-3 rounded text-[9px] uppercase tracking-wider transition-all cursor-pointer"
              >
                Approve Plan
              </button>
              <button
                onClick={handleDeleteMission}
                className="bg-slate-950 hover:bg-red-955/20 border border-slate-900 hover:border-red-900/30 text-gray-550 hover:text-cyber-red p-1.5 rounded transition-all cursor-pointer"
                title="Delete Mission Plan"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            onClick={handleResetState}
            className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 font-bold p-1.5 px-2.5 rounded text-[9px] transition-all cursor-pointer"
            title="Reset Constellation state"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Loader Stepper */}
      {isGenerating && (
        <div className="flex-1 bg-[#050714] border border-cyber-blue/20 rounded-xl p-8 flex flex-col items-center justify-center space-y-4 shadow-[0_0_20px_rgba(0,240,255,0.05)] select-none">
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 border-2 border-cyber-blue/10 rounded-full" />
            <div className="absolute inset-0 border-2 border-t-cyber-blue border-r-cyber-blue rounded-full animate-spin" />
            <Cpu className="w-6 h-6 text-cyber-blue absolute inset-0 m-auto animate-pulse" />
          </div>
          <div className="space-y-2 text-center">
            <h3 className="text-xs font-bold text-cyber-blue uppercase tracking-widest">AI ORBITAL ENGINE RUNNING</h3>
            <p className="text-[9.5px] text-gray-550 max-w-md mx-auto leading-relaxed uppercase font-mono">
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

      {/* MAIN WORKSPACE GRID */}
      {!isGenerating && (
        <div className="flex-grow grid grid-cols-1 xl:grid-cols-12 gap-3 min-h-0 overflow-y-auto pr-1 pb-10">
          
          {/* LEFT COLUMN: ARCHITECT INPUTS, SPECS, COMPARISONS */}
          <div className="xl:col-span-5 flex flex-col space-y-3 min-h-0">
            
            {/* SECTION 1: MISSION OBJECTIVE INPUT */}
            <section className="glass-panel border border-slate-800/80 bg-[#050714]/85 p-3 rounded-xl flex flex-col gap-2.5 shrink-0 relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-900 pb-1.5">
                <span className="text-[9px] font-black text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-cyber-blue" />
                  SECTION 1 &mdash; MISSION FLIGHT OBJECTIVE
                </span>
                {objective.trim() && (
                  <div className="flex gap-3 text-[8px] text-gray-500 uppercase">
                    <span>Category: <strong className="text-cyber-blue">{getPredictedCategory(objective)}</strong></span>
                  </div>
                )}
              </div>

              <form onSubmit={handleGenerate} className="flex gap-2 items-center">
                <input
                  type="text"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="Describe your satellite mission objective..."
                  className="flex-1 bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded-lg p-2 px-3 text-[10px] transition-all font-mono"
                  disabled={isGenerating}
                />
                <button
                  type="submit"
                  disabled={isGenerating || !objective.trim()}
                  className="bg-cyber-blue hover:bg-cyber-blue/85 text-slate-950 font-black p-2 px-4 rounded-lg text-[10px] uppercase shadow-glow-blue transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  Generate Mission Plan
                </button>
              </form>

              <div className="flex gap-1.5 items-center flex-wrap">
                <span className="text-[7.5px] text-gray-550 uppercase font-bold">Suggested Presets:</span>
                {[
                  "Monitor forest fires in South America",
                  "Track ships in the Indian Ocean",
                  "Provide communication service in rural India",
                  "Monitor glaciers in Antarctica",
                  "Observe Mars atmosphere"
                ].map((preset: string, idx: number) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setObjective(preset)}
                    className="bg-slate-900/40 hover:bg-slate-800 border border-slate-850 text-[8px] text-slate-400 hover:text-slate-200 px-2 py-0.5 rounded transition-all cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </section>

            {/* SECTION 2: PROJECT INFORMATION ASSISTANT */}
            <section className="glass-panel border border-slate-800/80 bg-[#050714]/85 p-3 rounded-xl flex flex-col gap-2.5 shrink-0">
              <span className="text-[9px] font-black text-slate-100 uppercase tracking-wider border-b border-slate-900 pb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-cyber-blue" />
                SECTION 2 &mdash; PROJECT INFORMATION ASSISTANT
              </span>
              
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 text-[8.5px]">
                <div className="space-y-0.5">
                  <span className="text-gray-500 block">Project Name</span>
                  <input
                    type="text"
                    value={projectForm.projectName}
                    onChange={(e) => setProjectForm(prev => ({ ...prev, projectName: e.target.value }))}
                    placeholder="Enter project name..."
                    className="w-full bg-slate-950 border border-slate-850 focus:border-cyber-blue outline-none p-1 rounded font-mono text-[9px]"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-500 block">Duration (Years)</span>
                  <select
                    value={projectForm.preferredDuration}
                    onChange={(e) => setProjectForm(prev => ({ ...prev, preferredDuration: e.target.value }))}
                    className="w-full bg-slate-950 border border-slate-850 p-1 rounded font-mono text-[9px] outline-none"
                  >
                    <option value="2">2 Years</option>
                    <option value="3">3 Years</option>
                    <option value="5">5 Years</option>
                    <option value="12">12 Years</option>
                  </select>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-500 block">Budget Level</span>
                  <select
                    value={projectForm.budgetLevel}
                    onChange={(e) => setProjectForm(prev => ({ ...prev, budgetLevel: e.target.value }))}
                    className="w-full bg-[#030712] border border-slate-850 p-1 rounded font-mono text-[9px] outline-none"
                  >
                    <option value="BUDGET">BUDGET</option>
                    <option value="BALANCED">BALANCED</option>
                    <option value="PREMIUM">PREMIUM</option>
                  </select>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-500 block">Launch Preference</span>
                  <select
                    value={projectForm.launchPreference}
                    onChange={(e) => setProjectForm(prev => ({ ...prev, launchPreference: e.target.value }))}
                    className="w-full bg-[#030712] border border-slate-850 p-1 rounded font-mono text-[9px] outline-none"
                  >
                    <option value="Falcon 9 Block 5">Falcon 9 (SpaceX)</option>
                    <option value="PSLV-XL (ISRO)">PSLV-XL (ISRO)</option>
                    <option value="GSLV Mk III (ISRO)">GSLV Mk III (ISRO)</option>
                    <option value="Ariane 6 / Vulcan">Ariane 6 (ESA)</option>
                  </select>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-500 block">Risk Tolerance</span>
                  <select
                    value={projectForm.riskTolerance}
                    onChange={(e) => setProjectForm(prev => ({ ...prev, riskTolerance: e.target.value }))}
                    className="w-full bg-[#030712] border border-slate-850 p-1 rounded font-mono text-[9px] outline-none"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                </div>
                <div className="space-y-0.5">
                  <span className="text-gray-500 block">Data Priority</span>
                  <select
                    value={projectForm.dataPriority}
                    onChange={(e) => setProjectForm(prev => ({ ...prev, dataPriority: e.target.value }))}
                    className="w-full bg-[#030712] border border-slate-850 p-1 rounded font-mono text-[9px] outline-none"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                  </select>
                </div>
              </div>

              <div className="text-[7.5px] text-cyber-blue font-bold flex items-center justify-between">
                <span>AI will auto-fill missing mission parameters using aerospace assumptions.</span>
                {objective.trim() && (
                  <span className="text-cyber-orange">Complexity: {getPredictedComplexity(objective)}</span>
                )}
              </div>
            </section>

            {/* Empty State placeholder */}
            {!activeMission && (
              <div className="flex-grow flex flex-col items-center justify-center text-center p-8 border border-dashed border-slate-800/60 rounded-xl bg-[#090e1c]/10 text-slate-500 select-none uppercase py-24">
                <Compass className="w-8 h-8 text-slate-600 mb-2 animate-pulse" />
                Awaiting Mission Initialization
                <span className="text-[7px] text-gray-655 mt-1 block">Describe the objective above to launch the AI Mission Architect</span>
              </div>
            )}

            {activeMission && (
              <>
                {/* SECTION 4: PROJECT INFO DETAILS */}
                {projectInfo && (
                  <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col gap-2 bg-[#090e1c]/45 shrink-0">
                    <span className="text-[8.5px] font-bold text-slate-200 uppercase tracking-widest border-b border-slate-900 pb-1 flex justify-between items-center">
                      <span>PROJECT METADATA CARD</span>
                      <span className="text-cyber-green">{projectInfo.confidenceScore || 94}% Confidence</span>
                    </span>
                    
                    <div className="space-y-2 text-[9px]">
                      <div className="grid grid-cols-12 gap-1">
                        <span className="col-span-4 text-gray-500 uppercase font-bold">Project Name:</span>
                        <span className="col-span-8 text-slate-200 font-bold">{projectInfo.projectName}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1">
                        <span className="col-span-4 text-gray-500 uppercase font-bold">Mission Category:</span>
                        <span className="col-span-8 text-cyber-blue font-bold">{projectInfo.category}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1 flex-col">
                        <span className="col-span-4 text-gray-500 uppercase font-bold">Goal Target:</span>
                        <span className="col-span-8 text-slate-350 font-sans leading-normal">{projectInfo.missionGoal}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1">
                        <span className="col-span-4 text-gray-500 uppercase font-bold">Target Users:</span>
                        <span className="col-span-8 text-slate-300 font-sans leading-normal">{projectInfo.targetUsers}</span>
                      </div>
                      <div className="grid grid-cols-12 gap-1">
                        <span className="col-span-4 text-gray-500 uppercase font-bold">Constraints:</span>
                        <span className="col-span-8 text-cyber-orange font-sans leading-normal">
                          {projectInfo.constraints?.join(' | ')}
                        </span>
                      </div>
                      <div className="grid grid-cols-12 gap-1">
                        <span className="col-span-4 text-gray-500 uppercase font-bold">Expected Outcome:</span>
                        <span className="col-span-8 text-slate-300 font-sans leading-normal">{projectInfo.outcome}</span>
                      </div>
                    </div>
                  </section>
                )}

                {/* FEATURE 2: AI MISSION TRADE-OFF EXPLORER */}
                {tradeOffs.length > 0 && (
                  <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col gap-2 bg-[#090e1c]/45 shrink-0">
                    <span className="text-[8.5px] font-bold text-slate-200 uppercase tracking-widest border-b border-slate-900 pb-1">
                      FEATURE 2 &mdash; AI MISSION TRADE-OFF EXPLORER
                    </span>

                    <div className="grid grid-cols-3 gap-2 mt-1">
                      {tradeOffs.map((option: any) => (
                        <div
                          key={option._id}
                          className={`p-2 rounded border flex flex-col justify-between space-y-1.5 transition-all duration-300 ${
                            option.recommended
                              ? 'bg-cyber-green/5 border-cyber-green/40 shadow-[0_0_12px_rgba(0,255,102,0.04)]'
                              : 'bg-slate-950/40 border-slate-900'
                          }`}
                        >
                          <div className="flex justify-between items-center">
                            <strong className={`text-[9px] uppercase ${option.recommended ? 'text-cyber-green' : 'text-slate-300'}`}>
                              {option.tier}
                            </strong>
                            {option.recommended && (
                              <span className="bg-cyber-green/10 border border-cyber-green/30 text-cyber-green px-1 rounded text-[6.5px] font-bold">
                                RECOMMENDED
                              </span>
                            )}
                          </div>
                          
                          <div className="space-y-1 text-[8px] text-gray-400">
                            <div>Cost: <span className="text-slate-200 font-bold">{option.costLevel}</span></div>
                            <div className="truncate">Orbit: <span className="text-slate-200">{option.orbit}</span></div>
                            <div className="truncate">Payload: <span className="text-slate-200">{option.payload}</span></div>
                            <div>Revisit: <span className="text-slate-205">{option.revisitFrequency}</span></div>
                            <div>Lifetime: <span className="text-slate-205">{option.missionLifetime}</span></div>
                            <div>Risk: <span className={`font-bold ${option.riskLevel === 'HIGH' ? 'text-cyber-red' : option.riskLevel === 'LOW' ? 'text-cyber-green' : 'text-cyber-orange'}`}>{option.riskLevel}</span></div>
                            <div>Success: <span className="text-cyber-blue font-bold">{option.successProbability}%</span></div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-[8px] text-gray-500 font-sans leading-normal border-t border-slate-900 pt-1.5 mt-1.5">
                      <strong className="text-slate-300 uppercase block mb-0.5">CORTEX Recommendation:</strong>
                      Elected the <strong className="text-cyber-green">Balanced</strong> tier. It matches optimal revisit durations without exceeding budget envelopes, minimizing risks to 38% overall index.
                    </p>
                  </section>
                )}

                {/* FEATURE 5: MISSION SUCCESS PREDICTOR */}
                {successScore && (
                  <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col gap-2 bg-[#090e1c]/45 shrink-0">
                    <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1">
                      FEATURE 5 &mdash; MISSION SUCCESS PREDICTOR
                    </span>

                    <div className="flex items-center gap-4.5 py-1">
                      {/* Circle Gauge */}
                      <div className="relative w-14 h-14 shrink-0">
                        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                          <circle cx="18" cy="18" r="15.9" fill="none" stroke="#0e1626" strokeWidth="3" />
                          <circle cx="18" cy="18" r="15.9" fill="none" stroke={successScore.overallScore > 80 ? "#00ff66" : "#00f0ff"} strokeWidth="3" strokeDasharray={`${successScore.overallScore}, 100`} />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                          <span className="text-[10px] font-black text-slate-200">{successScore.overallScore}%</span>
                          <span className="text-[5.5px] text-gray-500 uppercase mt-0.5">SUCCESS</span>
                        </div>
                      </div>

                      {/* Breakdown Bars */}
                      <div className="flex-1 grid grid-cols-3 gap-x-3 gap-y-1.5 text-[8.5px]">
                        <div>
                          <span className="text-gray-500 block uppercase text-[7px] leading-none">Launch Readiness</span>
                          <strong className="text-slate-200">{successScore.breakdown?.launchReadiness || 94}%</strong>
                        </div>
                        <div>
                          <span className="text-gray-500 block uppercase text-[7px] leading-none">Orbit Suitability</span>
                          <strong className="text-slate-200">{successScore.breakdown?.orbitSuitability || 96}%</strong>
                        </div>
                        <div>
                          <span className="text-gray-500 block uppercase text-[7px] leading-none">Payload Reliability</span>
                          <strong className="text-slate-200">{successScore.breakdown?.payloadReliability || 90}%</strong>
                        </div>
                        <div>
                          <span className="text-gray-500 block uppercase text-[7px] leading-none">Propellant Margin</span>
                          <strong className="text-cyber-orange">{successScore.breakdown?.fuelMargin || 35}%</strong>
                        </div>
                        <div>
                          <span className="text-gray-500 block uppercase text-[7px] leading-none">Power Margin</span>
                          <strong className="text-cyber-green">{successScore.breakdown?.powerMargin || 88}%</strong>
                        </div>
                        <div>
                          <span className="text-gray-500 block uppercase text-[7px] leading-none">Comm Availability</span>
                          <strong className="text-slate-200">{successScore.breakdown?.commAvailability || 92}%</strong>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* FEATURE 9: CONSTELLATION GROWTH PLANNER */}
                {constellationPlan && (
                  <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col gap-2 bg-[#090e1c]/45 shrink-0">
                    <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1.5 flex justify-between items-center">
                      <span>FEATURE 9 &mdash; CONSTELLATION GROWTH PLANNER</span>
                      <span className="text-cyber-blue font-bold">{constellationPlan.recommendedSatellites} Sats Target</span>
                    </span>

                    <div className="grid grid-cols-4 gap-1 text-[8px] text-center text-slate-400">
                      <div className="bg-slate-950/40 p-1 rounded border border-slate-900">
                        <span className="text-gray-550 block text-[6.5px] uppercase">Current</span>
                        <strong className="text-slate-200">{constellationPlan.currentSatellites} Satellite</strong>
                      </div>
                      <div className="bg-slate-950/40 p-1 rounded border border-slate-900">
                        <span className="text-gray-550 block text-[6.5px] uppercase">Plane Config</span>
                        <strong className="text-slate-200">{constellationPlan.planes} Planes</strong>
                      </div>
                      <div className="bg-slate-950/40 p-1 rounded border border-slate-900">
                        <span className="text-gray-550 block text-[6.5px] uppercase">Improvement</span>
                        <strong className="text-cyber-green">{constellationPlan.coverageImprovement}</strong>
                      </div>
                      <div className="bg-slate-950/40 p-1 rounded border border-slate-900">
                        <span className="text-gray-550 block text-[6.5px] uppercase">Risk Reduction</span>
                        <strong className="text-cyber-blue">{constellationPlan.riskReduction}</strong>
                      </div>
                    </div>

                    {/* Timeline strip */}
                    <div className="space-y-1 mt-1 border-t border-slate-900 pt-1.5">
                      <span className="text-[7.5px] text-gray-500 uppercase block font-bold">Growth Phasing Sequence</span>
                      <div className="grid grid-cols-4 gap-1.5 text-[7px] leading-tight text-slate-400 font-mono">
                        {constellationPlan.timeline?.map((step: any, idx: number) => (
                          <div key={idx} className="border-l border-cyber-blue/30 pl-1.5">
                            <strong className="text-slate-200 block text-[8px]">{step.phase}</strong>
                            <span>{step.revisit} ({step.duration})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>

          {/* RIGHT COLUMN: 3D CANVAS, SCHEDULER, WHAT-IF, CONFLICTS */}
          <div className="xl:col-span-7 flex flex-col space-y-3 min-h-0">
            
            {/* 3D ORBIT VIEWPORT AND ORBIT DESIGN */}
            {activeMission && (
              <section className="grid grid-cols-1 md:grid-cols-12 gap-3 shrink-0">
                
                {/* 3D Canvas Box */}
                <div className="md:col-span-7 h-48 relative min-h-0">
                  <OrbitCanvas
                    satellites={plannedSatellites}
                    orbits={plannedOrbits}
                    activeConjunction={activeConjunction}
                  />
                </div>

                {/* Orbit design & explanations */}
                {orbitDesign && (
                  <div className="md:col-span-5 glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col justify-between bg-[#090e1c]/40 text-[9px] leading-normal font-mono min-h-0">
                    <div>
                      <span className="text-[8.5px] font-black text-slate-100 uppercase tracking-wider block border-b border-slate-900 pb-1 mb-1.5">
                        FEATURE 8 &mdash; ORBIT DESIGNER
                      </span>

                      <div className="space-y-1">
                        <div>Type: <strong className="text-cyber-blue">{orbitDesign.orbitType}</strong></div>
                        <div>Altitude: <strong className="text-slate-200">{orbitDesign.altitude} km</strong></div>
                        <div>Inclination: <strong className="text-slate-200">{orbitDesign.inclination}°</strong></div>
                        <div>Eccentricity: <strong className="text-slate-200">{orbitDesign.eccentricity}</strong></div>
                        <div>Period: <strong className="text-slate-202">{orbitDesign.orbitalPeriod} mins</strong></div>
                        <div>Ground Track: <strong className="text-slate-202">{orbitDesign.repeatCycle} days repeat</strong></div>
                      </div>
                    </div>

                    <div className="border-t border-slate-900 pt-1.5 mt-1.5 space-y-1 text-[7.5px] text-gray-500 leading-snug">
                      <div><strong className="text-slate-350 block">ALTITUDE RATIONALE:</strong> {orbitDesign.explanations?.altitude}</div>
                      <div><strong className="text-slate-355 block">INCLINATION EXPLANATION:</strong> {orbitDesign.explanations?.inclination}</div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {activeMission && (
              <>
                {/* SECTION 6: PAYLOAD PLANNING */}
                {payloads.length > 0 && (
                  <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col bg-[#090e1c]/40 shrink-0">
                    <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1 mb-2">
                      SECTION 6 &mdash; PAYLOAD INSTRUMENTATION
                    </span>

                    <div className="space-y-2">
                      {payloads.map((p: any, idx: number) => (
                        <div key={idx} className="bg-slate-950/60 p-2 rounded border border-slate-900 flex justify-between items-start text-[8.5px] leading-relaxed">
                          <div className="space-y-0.5">
                            <strong className="text-slate-200 block text-[9.5px] font-bold">{p.name}</strong>
                            <div className="text-gray-400">Purpose: <span className="text-slate-300 font-sans">{p.purpose}</span></div>
                            <div className="text-gray-500 font-sans text-[7.5px] leading-tight mt-1">
                              <strong className="text-slate-400">AI Rationale:</strong> {p.rationale}
                            </div>
                          </div>
                          <div className="text-right shrink-0 space-y-0.5 font-mono text-[8px] text-gray-400 border-l border-slate-900 pl-3.5 ml-3.5">
                            <div>Mass: <span className="text-slate-200">{p.mass} kg</span></div>
                            <div>Power: <span className="text-slate-200">{p.power} W</span></div>
                            <div>Res: <span className="text-cyber-blue font-bold">{p.resolution}</span></div>
                            <div>Match: <span className="text-cyber-green font-bold">{p.confidence}%</span></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* FEATURE 3: WHAT-IF SIMULATOR */}
                <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col bg-[#090e1c]/40 shrink-0">
                  <div className="flex justify-between items-center border-b border-slate-900 pb-1 mb-2">
                    <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-cyber-orange" />
                      FEATURE 3 &mdash; WHAT-IF MISSION SIMULATOR
                    </span>
                    <button
                      onClick={handleRunWhatIf}
                      disabled={isSimulatingWhatIf}
                      className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-cyber-orange font-bold p-1 px-3 rounded text-[8.5px] uppercase tracking-wider transition-all cursor-pointer"
                    >
                      {isSimulatingWhatIf ? 'RE-COMPUTING...' : 'Run What-If Simulation'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-x-4 gap-y-2 text-[8px]">
                    {/* Budget slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-gray-500 uppercase font-bold">Budget Cost</span>
                        <span className="text-slate-200 font-mono">${whatIfSliders.budget}M</span>
                      </div>
                      <input
                        type="range"
                        min="30"
                        max="300"
                        value={whatIfSliders.budget}
                        onChange={(e) => setWhatIfSliders(prev => ({ ...prev, budget: parseInt(e.target.value) }))}
                        className="w-full h-1 bg-slate-950 rounded outline-none accent-cyber-orange cursor-pointer"
                      />
                    </div>
                    {/* Duration slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-gray-500 uppercase font-bold">Lifetime Duration</span>
                        <span className="text-slate-200 font-mono">{whatIfSliders.duration} Years</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="15"
                        value={whatIfSliders.duration}
                        onChange={(e) => setWhatIfSliders(prev => ({ ...prev, duration: parseInt(e.target.value) }))}
                        className="w-full h-1 bg-slate-950 rounded outline-none accent-cyber-orange cursor-pointer"
                      />
                    </div>
                    {/* Revisit slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-gray-500 uppercase font-bold">Revisit Freq</span>
                        <span className="text-slate-200 font-mono">{whatIfSliders.revisit} Hours</span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="48"
                        value={whatIfSliders.revisit}
                        onChange={(e) => setWhatIfSliders(prev => ({ ...prev, revisit: parseInt(e.target.value) }))}
                        className="w-full h-1 bg-slate-950 rounded outline-none accent-cyber-orange cursor-pointer"
                      />
                    </div>
                    {/* Payload Mass slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-gray-500 uppercase font-bold">Payload Mass</span>
                        <span className="text-slate-200 font-mono">{whatIfSliders.payloadMass} kg</span>
                      </div>
                      <input
                        type="range"
                        min="5"
                        max="500"
                        value={whatIfSliders.payloadMass}
                        onChange={(e) => setWhatIfSliders(prev => ({ ...prev, payloadMass: parseInt(e.target.value) }))}
                        className="w-full h-1 bg-slate-950 rounded outline-none accent-cyber-orange cursor-pointer"
                      />
                    </div>
                    {/* Power Limit slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-gray-500 uppercase font-bold">Solar Peak Power</span>
                        <span className="text-slate-200 font-mono">{whatIfSliders.powerLimit} W</span>
                      </div>
                      <input
                        type="range"
                        min="300"
                        max="8000"
                        value={whatIfSliders.powerLimit}
                        onChange={(e) => setWhatIfSliders(prev => ({ ...prev, powerLimit: parseInt(e.target.value) }))}
                        className="w-full h-1 bg-slate-950 rounded outline-none accent-cyber-orange cursor-pointer"
                      />
                    </div>
                    {/* Orbit Altitude slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-gray-500 uppercase font-bold">Orbit Altitude</span>
                        <span className="text-slate-200 font-mono">{whatIfSliders.orbitAltitude} km</span>
                      </div>
                      <input
                        type="range"
                        min="200"
                        max="2000"
                        value={whatIfSliders.orbitAltitude}
                        onChange={(e) => setWhatIfSliders(prev => ({ ...prev, orbitAltitude: parseInt(e.target.value) }))}
                        className="w-full h-1 bg-slate-950 rounded outline-none accent-cyber-orange cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Simulator results output */}
                  {whatIfResult && (
                    <div className="bg-slate-950 border border-slate-900 p-2 rounded-lg mt-2.5 grid grid-cols-4 gap-2 text-center text-[8.5px]">
                      <div className="border-r border-slate-900">
                        <span className="text-gray-500 block text-[6.5px] uppercase">Orbit Suitability</span>
                        <strong className={whatIfResult.orbitSuitability > 75 ? 'text-cyber-green' : 'text-cyber-red'}>
                          {whatIfResult.orbitSuitability}%
                        </strong>
                      </div>
                      <div className="border-r border-slate-900">
                        <span className="text-gray-500 block text-[6.5px] uppercase">Fuel Sizing Margin</span>
                        <strong className="text-cyber-orange">{whatIfResult.fuelBudget}%</strong>
                      </div>
                      <div className="border-r border-slate-900">
                        <span className="text-gray-500 block text-[6.5px] uppercase">Power Load Margin</span>
                        <strong className="text-cyber-green">{whatIfResult.powerBudget}%</strong>
                      </div>
                      <div>
                        <span className="text-gray-500 block text-[6.5px] uppercase">Cost Impact</span>
                        <strong className={whatIfResult.costImpact.includes('+') ? 'text-cyber-red' : 'text-cyber-green'}>
                          {whatIfResult.costImpact}
                        </strong>
                      </div>
                    </div>
                  )}
                </section>

                {/* FEATURE 7: OBSERVATION PRIORITY ENGINE */}
                {targets.length > 0 && (
                  <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col bg-[#090e1c]/40 shrink-0">
                    <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1 mb-2">
                      FEATURE 7 &mdash; OBSERVATION PRIORITY ENGINE
                    </span>

                    <div className="space-y-1.5">
                      {targets.map((t: any, idx: number) => (
                        <div key={idx} className="bg-slate-950/40 p-2 rounded border border-slate-900 flex justify-between items-center text-[8.5px] font-mono leading-tight">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className={`w-1.5 h-1.5 rounded-full ${t.priority === 'CRITICAL' ? 'bg-cyber-red animate-pulse' : t.priority === 'HIGH' ? 'bg-cyber-orange' : 'bg-cyber-blue'}`} />
                              <strong className="text-slate-100">{t.name}</strong>
                              <span className={`px-1 rounded text-[6.5px] font-bold leading-none ${t.priority === 'CRITICAL' ? 'text-cyber-red bg-cyber-red/10' : t.priority === 'HIGH' ? 'text-cyber-orange bg-cyber-orange/10' : 'text-cyber-blue bg-cyber-blue/10'}`}>
                                {t.priority}
                              </span>
                            </div>
                            <div className="text-gray-400 font-sans text-[7.5px] mt-0.5">
                              Coordinates: {t.lat?.toFixed(2)} / {t.lon?.toFixed(2)} | Target Slot: {t.lighting || 'Daylight optimal'}
                            </div>
                            <div className="text-gray-500 font-sans text-[7.5px] leading-tight">
                              Reason: {t.reason || 'Telemetry validation scan'}
                            </div>
                          </div>

                          <div className="text-right border-l border-slate-900 pl-3 shrink-0 text-[8px] text-gray-500">
                            <div>Revisit: <strong className="text-slate-300">{t.freq}</strong></div>
                            <div>Cloud Sensitivity: <strong className="text-slate-300">{t.weather ? 'High' : 'Low'}</strong></div>
                            <div>Data Volume: <strong className="text-cyber-blue font-bold">{t.dataVolume || 150} GB</strong></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* FEATURE 6: AI GROUND STATION OPTIMIZER */}
                {groundStations.length > 0 && (
                  <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col bg-[#090e1c]/40 shrink-0">
                    <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1 mb-2">
                      FEATURE 6 &mdash; GROUND STATION &amp; COMMUNICATIONS OPTIMIZER
                    </span>

                    {commPlan && (
                      <div className="mb-2 bg-[#0d1527]/60 p-2 rounded border border-cyber-blue/20 text-[8px] grid grid-cols-2 md:grid-cols-4 gap-2 text-slate-300 font-mono">
                        <div>Band: <strong className="text-slate-100">{commPlan.frequencyBand}</strong></div>
                        <div>Link Margin: <strong className="text-cyber-green">{commPlan.linkMargin}</strong></div>
                        <div>Availability: <strong className="text-cyber-blue">{commPlan.availability}</strong></div>
                        <div>Signal Strength: <strong className="text-slate-200">{commPlan.signalStrength}</strong></div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {groundStations.map((gs: any, idx: number) => (
                        <div key={idx} className="bg-slate-950/40 p-2 rounded border border-slate-900 flex justify-between items-center text-[8.5px] font-mono leading-tight">
                          <div>
                            <strong className="text-slate-100">{gs.name}</strong>
                            <div className="text-gray-400 font-sans text-[7.5px] mt-0.5">
                              Coords: {gs.lat} / {gs.lon} | Contact Pass: {gs.contactStart} to {gs.contactEnd}
                            </div>
                          </div>

                          <div className="text-right border-l border-slate-900 pl-3 shrink-0 text-[8px] text-gray-500">
                            <div>Downlink cap: <strong className="text-cyber-blue">{gs.downlinkCapacity || '250 Mbps'}</strong></div>
                            <div>Visibility: <strong className="text-slate-300">{gs.visibilityWindow || '5 passes/day'}</strong></div>
                            <div>Blackout: <strong className="text-cyber-red font-bold">{gs.blackout || '2%'}</strong></div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-slate-900 pt-1.5 mt-1.5 text-[7.5px] text-gray-500 font-sans space-y-1 leading-snug">
                      <div><strong className="text-cyber-blue uppercase">Singapore Sizing:</strong> Adding Singapore station improves downlink tracking by 18%.</div>
                      <div><strong className="text-cyber-orange uppercase">Troll Antarctica Option:</strong> Replacing Station X with Station Y reduces polar blackout delays by 12.4%.</div>
                    </div>
                  </section>
                )}

                {/* MISSION SCHEDULING SYSTEM (Gantt Chart Timeline) */}
                <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col bg-[#090e1c]/40 shrink-0">
                  <header className="border-b border-slate-900 pb-1.5 flex justify-between items-center shrink-0 mb-3.5">
                    <span className="text-[9.5px] font-black text-slate-100 uppercase tracking-widest flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-cyber-blue" />
                      MISSION SCHEDULING SYSTEM (GANTT CHART)
                    </span>
                    
                    {/* Timeline scale buttons */}
                    <div className="flex gap-1.5 items-center">
                      {['daily', 'weekly', 'monthly', 'entire'].map((view: string) => (
                        <button
                          key={view}
                          onClick={() => setTimelineView(view as any)}
                          className={`text-[7.5px] uppercase font-bold p-1 px-2 border rounded transition-all cursor-pointer ${
                            timelineView === view 
                              ? 'border-cyber-blue/30 text-cyber-blue bg-cyber-blue/5' 
                              : 'border-slate-850 text-gray-500 hover:text-slate-350'
                          }`}
                        >
                          {view} View
                        </button>
                      ))}
                    </div>
                  </header>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {activeMission.schedule?.slice(0, timelineView === 'daily' ? 4 : timelineView === 'weekly' ? 7 : 10).map((ev: any, idx: number) => (
                      <div key={idx} className="bg-slate-950/60 p-2 rounded border border-slate-900/60 flex items-center justify-between text-[8.5px] font-mono leading-none">
                        <div className="flex items-center gap-3">
                          <span className="text-cyber-blue font-bold w-12">{ev.time}</span>
                          <span className="text-slate-200">{ev.activity}</span>
                        </div>
                        <div className="flex items-center gap-4 text-gray-500 text-[8px] font-mono">
                          {ev.fuelCost > 0 && <span>Fuel: <strong className="text-cyber-orange">{ev.fuelCost} kg</strong></span>}
                          {ev.powerCost !== 0 && <span>Power: <strong className={ev.powerCost > 0 ? 'text-cyber-red' : 'text-cyber-green'}>{ev.powerCost} W</strong></span>}
                          <span>Segment: <strong className="text-slate-350">{ev.gsVisibility}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* FEATURE 4: AI SCHEDULE CONFLICT DETECTOR */}
                {conflicts.length > 0 && (
                  <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col bg-[#090e1c]/40 shrink-0">
                    <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1 mb-2">
                      FEATURE 4 &mdash; AI SCHEDULE CONFLICT DETECTOR
                    </span>

                    <div className="space-y-1.5">
                      {conflicts.map((c: any, idx: number) => (
                        <div key={idx} className={`p-2 rounded border flex flex-col space-y-1.5 transition-all duration-300 ${c.fixed ? 'bg-cyber-green/5 border-cyber-green/30 text-slate-400' : 'bg-slate-95/20 border-slate-900'}`}>
                          <div className="flex justify-between items-center leading-none">
                            <div className="flex items-center gap-1.5">
                              <span className={`w-1.5 h-1.5 rounded-full ${c.fixed ? 'bg-cyber-green' : c.severity === 'CRITICAL' ? 'bg-cyber-red animate-pulse' : 'bg-cyber-orange'}`} />
                              <strong className={c.fixed ? 'text-cyber-green' : 'text-slate-200'}>{c.type}</strong>
                              <span className={`px-1 rounded text-[6.5px] font-bold ${c.fixed ? 'text-cyber-green bg-cyber-green/10' : c.severity === 'CRITICAL' ? 'text-cyber-red bg-cyber-red/10' : 'text-cyber-orange bg-cyber-orange/10'}`}>
                                {c.fixed ? 'RESOLVED' : c.severity}
                              </span>
                            </div>
                            <div className="text-[7.5px] text-gray-500 font-bold">{c.time}</div>
                          </div>

                          <div className="text-[8.5px] leading-snug">
                            <div>Event: <strong className="text-slate-300">{c.affectedEvent}</strong></div>
                            <div className="text-gray-400 font-sans mt-0.5">Reason: {c.reason}</div>
                            <div className="text-gray-500 font-sans mt-0.5"><strong className="text-slate-400">Recommendation:</strong> {c.recommendation}</div>
                          </div>

                          {!c.fixed && (
                            <button
                              onClick={() => handleAutoFix(c.id)}
                              className="bg-slate-950 hover:bg-slate-900 border border-slate-800 text-cyber-green hover:border-cyber-green/45 font-bold p-1 px-3.5 rounded text-[8px] uppercase tracking-wider self-start cursor-pointer transition-all"
                            >
                              Auto-Fix Conflict
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* SECTION 15: FINAL READINESS REPORT */}
                <section className="glass-panel border border-slate-800/80 p-3 rounded-xl flex flex-col bg-[#090e1c]/40 shrink-0">
                  <span className="text-[8.5px] font-bold text-slate-202 uppercase tracking-widest border-b border-slate-900 pb-1 mb-2">
                    SECTION 15 &mdash; FINAL MISSION READINESS REPORT
                  </span>

                  <div className="bg-slate-950/80 border border-slate-900 p-2.5 rounded-lg flex justify-between items-center text-[9px] leading-snug">
                    <div className="space-y-0.5">
                      <strong className="text-slate-200 text-[10.5px] block font-bold font-mono">MISSION DEPLOYMENT SUMMARY</strong>
                      <span className="text-gray-500 font-sans leading-relaxed">
                        Flight Readiness Review (FRR) yields green indicators for LEO insertion. Launch site windows confirmed.
                      </span>
                    </div>
                    <div className="text-right shrink-0 border-l border-slate-900 pl-4 ml-4">
                      <span className="text-gray-500 block text-[7px] uppercase font-bold">STATUS</span>
                      <strong className="text-cyber-green text-[11px] font-black glow-text-green uppercase tracking-wide">
                        {activeMission.status === 'SCHEDULED' ? 'APPROVED' : 'READY'}
                      </strong>
                    </div>
                  </div>

                  {/* Report Download Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mt-2.5 font-mono text-[8.5px]">
                    <button
                      onClick={() => handleExportTextReport("Master Flight Plan", `MISSION PLAN: ${activeMission.missionName}\n\nObjective: ${activeMission.objective}\nOrbit: ${activeMission.orbit?.orbitType}\nDuration: ${activeMission.duration?.value} Years\nSuccess Score: ${activeMission.confidenceScore}%\n\nConstellation Growth: ${constellationPlan?.recommendedSatellites} satellites recommended.`, `${activeMission.missionName}_Master_Flight_Plan.txt`)}
                      className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-1.5 px-3 rounded flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      <Download className="w-3 h-3" />
                      Flight Plan
                    </button>
                    <button
                      onClick={() => handleExportTextReport("Engineering Sizing", `ENGINEERING PROFILE: ${activeMission.missionName}\n\nDry Mass: ${activeMission.satelliteSpecs?.dryMass} kg\nPropellant: ${activeMission.satelliteSpecs?.propellantMass} kg\nWet Mass: ${activeMission.satelliteSpecs?.wetMass} kg\nADCS: ${activeMission.satelliteSpecs?.adcs}\nPropulsion: ${activeMission.satelliteSpecs?.propulsion}`, `${activeMission.missionName}_Engineering_Sizing.txt`)}
                      className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-1.5 px-3 rounded flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      <Download className="w-3 h-3" />
                      Engineering
                    </button>
                    <button
                      onClick={() => handleExportTextReport("Fuel Sizing", `FUEL BUDGET ALLOCATIONS: ${activeMission.missionName}\n\nLEO Injection: ${activeMission.fuelBudget?.allocations?.injection} kg\nOrbit Raising: ${activeMission.fuelBudget?.allocations?.raising} kg\nStation Keeping: ${activeMission.fuelBudget?.allocations?.keeping} kg\nAvoidance: ${activeMission.fuelBudget?.allocations?.avoidance} kg\nDisposal: ${activeMission.fuelBudget?.allocations?.disposal} kg\n\nTotal Fuel Margin: ${activeMission.fuelBudget?.totalFuelMargin}% remaining`, `${activeMission.missionName}_Fuel_Sizing.txt`)}
                      className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-1.5 px-3 rounded flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      <Download className="w-3 h-3" />
                      Fuel Budget
                    </button>
                    <button
                      onClick={() => handleExportTextReport("Risk Report", `RISK MITIGATION ANALYSIS: ${activeMission.missionName}\n\nOverall Risk Index: ${activeMission.riskAnalysis?.overallRiskScore}/100\n\nIdentified Risks:\n1. Debris Conjunction: ${activeMission.riskAnalysis?.risks?.[0]?.prob} probability. Mitigation: radial avoidance burns.\n2. Solar Storm: ${activeMission.riskAnalysis?.risks?.[2]?.prob} probability. Mitigation: safe-mode shutoffs.`, `${activeMission.missionName}_Risk_Analysis.txt`)}
                      className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-1.5 px-3 rounded flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      <Download className="w-3 h-3" />
                      Risk Report
                    </button>
                  </div>
                </section>
              </>
            )}
          </div>

        </div>
      )}
    </div>
  );
};
