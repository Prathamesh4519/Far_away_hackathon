import React, { useState, useEffect } from 'react';
import { OrbitCanvas } from './OrbitCanvas.tsx';
import {
  Activity,
  Cpu,
  Workflow,
  ArrowRight,
  Compass,
  Zap,
  Radio,
  FileText,
  Clock,
  CloudLightning,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Layers,
  Download,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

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
  const [activeMission, setActiveMission] = useState<any>(null);

  // Input objective state
  const [objective, setObjective] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);

  // Timeline view settings
  const [timelineView, setTimelineView] = useState<'daily' | 'weekly' | 'monthly' | 'entire'>('daily');
  const [selectedEvent, setSelectedEvent] = useState<any>(null);

  // Accordion open state (Stages 1 to 17)
  const [openStages, setOpenStages] = useState<Record<number, boolean>>({
    1: true, 2: true, 3: false, 4: false, 5: false, 6: false, 7: false, 8: false,
    9: false, 10: false, 11: false, 12: false, 13: false, 14: false, 15: false, 16: false,
    17: false
  });

  // Replanning state
  const [isReplanning, setIsReplanning] = useState(false);
  const [replanLog, setReplanLog] = useState<any[]>([]);
  const [activeAnomaly, setActiveAnomaly] = useState<string | null>(null);

  // 3D layers visibility
  const [layers, setLayers] = useState({
    orbitPath: true,
    targets: true,
    groundStations: true,
    commBeams: true
  });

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

  // Predict complexity and category in real-time
  const getPredictedCategory = (text: string) => {
    const t = text.toLowerCase();
    if (!t) return "N/A";
    if (t.includes("fire") || t.includes("forest") || t.includes("burn")) return "Earth Observation (Disaster)";
    if (t.includes("fish") || t.includes("vessel") || t.includes("illegal") || t.includes("maritime")) return "Maritime Surveillance";
    if (t.includes("comms") || t.includes("communication") || t.includes("internet")) return "Communication";
    if (t.includes("glacier") || t.includes("ice") || t.includes("polar")) return "Climate Monitoring";
    return "Earth Observation";
  };

  const getPredictedComplexity = (text: string) => {
    const t = text.toLowerCase();
    if (!t) return "N/A";
    if (t.includes("comms") || t.includes("communication") || t.includes("internet") || t.includes("geo")) return "CRITICAL (GEO Sizing)";
    if (t.includes("illegal") || t.includes("radar") || t.includes("sar")) return "HIGH (Active Sensor Sizing)";
    return "MEDIUM (LEO Passive)";
  };

  // Fetch missions list on mount
  const fetchMissions = async () => {
    try {
      const res = await fetch('/api/missions');
      const data = await res.json();
      setMissions(data);
      if (data.length > 0 && !selectedMissionId) {
        setSelectedMissionId(data[0]._id);
        setActiveMission(data[0]);
      }
    } catch (err) {
      console.error("Error loading missions:", err);
    }
  };

  useEffect(() => {
    fetchMissions();
  }, []);

  // Fetch specific mission details
  const loadMission = async (id: string) => {
    if (!id) {
      setActiveMission(null);
      return;
    }
    try {
      const res = await fetch(`/api/missions/${id}`);
      const data = await res.json();
      setActiveMission(data);
      setReplanLog([]);
      setActiveAnomaly(null);
    } catch (err) {
      console.error("Error loading mission details:", err);
    }
  };

  useEffect(() => {
    if (selectedMissionId) {
      loadMission(selectedMissionId);
    }
  }, [selectedMissionId]);

  // Generate Mission Handler
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objective.trim()) return;

    setIsGenerating(true);
    setGenerationStep(0);
    setActiveMission(null);
    setReplanLog([]);
    setActiveAnomaly(null);

    // Stepper animation
    for (let i = 0; i < generationStages.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 400));
      setGenerationStep(i + 1);
    }

    try {
      const response = await fetch('/api/missions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objective })
      });
      const data = await response.json();
      
      // Reload missions list and select the generated one
      await fetchMissions();
      setSelectedMissionId(data._id);
      setActiveMission(data);
      setObjective('');
      
      // Auto open first few panels
      setOpenStages({
        1: true, 2: true, 3: true, 4: true, 5: true, 6: false, 7: false, 8: false,
        9: false, 10: false, 11: false, 12: false, 13: false, 14: false, 15: false, 16: false,
        17: false
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Simulation step telemetry ticks
  const handleSimulateUpdates = async () => {
    if (!activeMission) return;
    try {
      const response = await fetch(`/api/missions/${activeMission._id}/simulations`, {
        method: 'POST'
      });
      const data = await response.json();
      setActiveMission(data);
      // Refresh list
      fetchMissions();
    } catch (err) {
      console.error("Error running simulation updates:", err);
    }
  };

  // Re-plan simulated anomaly handler
  const handleSimulateAnomaly = async (anomalyType: string) => {
    if (!activeMission) return;
    setIsReplanning(true);
    setActiveAnomaly(anomalyType);

    await new Promise(resolve => setTimeout(resolve, 1500));

    try {
      const response = await fetch(`/api/missions/${activeMission._id}/replan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anomalyType })
      });
      const data = await response.json();
      setActiveMission(data.plan);
      setReplanLog(data.replanLog);

      // Scroll and open relevant accordion cards
      if (anomalyType === 'solar_flare') {
        setOpenStages(prev => ({ ...prev, 12: true, 13: true, 16: true, 17: true }));
        scrollToStage(17);
      } else if (anomalyType === 'weather_hold') {
        setOpenStages(prev => ({ ...prev, 7: true, 6: true, 17: true }));
        scrollToStage(17);
      } else if (anomalyType === 'gs_outage') {
        setOpenStages(prev => ({ ...prev, 5: true, 8: true, 9: true, 17: true }));
        scrollToStage(17);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsReplanning(false);
    }
  };

  // Delete current mission
  const handleDeleteMission = async () => {
    if (!activeMission) return;
    if (!window.confirm("Are you sure you want to delete this mission plan?")) return;

    try {
      await fetch(`/api/missions/${activeMission._id}`, { method: 'DELETE' });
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
      // Clear anomaly state locally if active
      setActiveAnomaly(null);
      setReplanLog([]);
      
      const res = await fetch(`/api/planning/${activeMission._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'SCHEDULED' })
      });
      const data = await res.json();
      loadMission(data._id);
      alert("Mission schedule approved and marked as SCHEDULED.");
    } catch (err) {
      console.error("Error approving schedule:", err);
    }
  };

  // Reset constellation state
  const handleResetState = async () => {
    try {
      await fetch('/api/demo/reset', { method: 'POST' });
      fetchMissions();
      alert("Operations Console seeded back to nominal state.");
    } catch (err) {
      console.error("Error resetting state:", err);
    }
  };

  // Export report payload
  const handleExportReport = async () => {
    if (!activeMission) return;
    try {
      const res = await fetch(`/api/missions/${activeMission._id}/report`);
      const data = await res.json();
      
      // Save markdown report
      const blob = new Blob([data.reportMarkdown], { type: 'text/plain' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${activeMission.missionName}_Operations_Report.txt`;
      link.click();
    } catch (err) {
      console.error("Error exporting report:", err);
    }
  };

  const toggleStage = (stageNum: number) => {
    setOpenStages(prev => ({ ...prev, [stageNum]: !prev[stageNum] }));
  };

  const scrollToStage = (stageNum: number) => {
    setOpenStages(prev => ({ ...prev, [stageNum]: true }));
    setTimeout(() => {
      const element = document.getElementById(`stage-card-${stageNum}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  // Filter timeline list based on selected view mode
  const getTimelineFiltered = () => {
    if (!activeMission?.schedule) return [];
    const fullTimeline = activeMission.schedule;
    if (timelineView === 'daily') {
      return fullTimeline; 
    }
    if (timelineView === 'weekly') {
      return fullTimeline.slice(0, 7); 
    }
    if (timelineView === 'monthly') {
      return fullTimeline.slice(0, 4); 
    }
    return fullTimeline; 
  };

  // Run dynamic scheduling optimization
  const handleOptimizeSchedule = async () => {
    if (!activeMission) return;
    try {
      const res = await fetch('/api/tasks/rerank', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      await res.json();
      alert("AI Constraint-Satisfaction Scheduler optimization complete. Overlapping tasks re-sorted successfully!");
    } catch (err) {
      console.error("Scheduler rerank error:", err);
    }
  };

  // Custom stage status & confidence resolver
  const getStageState = (stageNum: number) => {
    if (!activeMission) return { status: 'WAITING', confidence: 0, loading: false };

    let status: 'COMPLETED' | 'RUNNING' | 'WAITING' | 'BLOCKED' = 'COMPLETED';
    let loading = false;

    if (isGenerating) {
      const stepMapping = [1, 2, 3, 6, 10, 8, 12, 16]; 
      const currentGenIndex = stepMapping[generationStep - 1] || 1;
      if (stageNum === currentGenIndex) {
        status = 'RUNNING';
        loading = true;
      } else if (stageNum > currentGenIndex) {
        status = 'WAITING';
      } else {
        status = 'COMPLETED';
      }
    } else if (isReplanning) {
      if (activeAnomaly === 'weather_hold' && (stageNum === 7 || stageNum === 6 || stageNum === 17)) {
        status = 'RUNNING';
        loading = true;
      } else if (activeAnomaly === 'solar_flare' && (stageNum === 12 || stageNum === 13 || stageNum === 16 || stageNum === 17)) {
        status = 'RUNNING';
        loading = true;
      } else if (activeAnomaly === 'gs_outage' && (stageNum === 8 || stageNum === 9 || stageNum === 5 || stageNum === 17)) {
        status = 'RUNNING';
        loading = true;
      }
    } else {
      if (activeAnomaly) {
        if (activeAnomaly === 'weather_hold' && (stageNum === 7 || stageNum === 6)) {
          status = 'BLOCKED';
        } else if (activeAnomaly === 'solar_flare' && (stageNum === 12 || stageNum === 13 || stageNum === 16)) {
          status = 'BLOCKED';
        } else if (activeAnomaly === 'gs_outage' && (stageNum === 8 || stageNum === 9)) {
          status = 'BLOCKED';
        }
      }
    }

    let confidence = 90;
    if (activeMission.confidenceScores) {
      if (stageNum === 1) confidence = activeMission.confidenceScore;
      else if (stageNum === 2) confidence = activeMission.confidenceScores.orbitDesign || 95;
      else if (stageNum === 3) confidence = activeMission.confidenceScores.payloadPlanning || 93;
      else if (stageNum === 4) confidence = (activeMission.confidenceScores.payloadPlanning || 93) - 2;
      else if (stageNum === 5) confidence = activeMission.confidenceScores.scheduleFeasibility || 89;
      else if (stageNum === 6) confidence = activeMission.confidenceScores.launchMatch || 96;
      else if (stageNum === 7) confidence = activeMission.weatherRisk?.riskLevel === 'High' ? 78 : 95;
      else if (stageNum === 8) confidence = activeMission.confidenceScores.commLink || 91;
      else if (stageNum === 9) confidence = (activeMission.confidenceScores.commLink || 91) - 1;
      else if (stageNum === 10) confidence = (activeMission.confidenceScores.orbitDesign || 95) - 2;
      else if (stageNum === 11) confidence = activeMission.confidenceScores.fuelSizing || 92;
      else if (stageNum === 12) confidence = activeMission.confidenceScores.powerAnalysis || 90;
      else if (stageNum === 13) confidence = (activeMission.confidenceScores.powerAnalysis || 90) - 3;
      else if (stageNum === 14) confidence = 92;
      else if (stageNum === 15) confidence = (activeMission.confidenceScores.orbitDesign || 95) - 1;
      else if (stageNum === 16) confidence = 90;
      else if (stageNum === 17) confidence = activeAnomaly ? 84 : 94;
    }

    return { status, confidence, loading };
  };

  // Helper for rendering Stage Accordion button
  const renderStageHeader = (stageNum: number, stageName: string) => {
    const { status, confidence, loading } = getStageState(stageNum);
    const isOpen = openStages[stageNum];
    
    let statusClass = "text-gray-500 border-slate-800 bg-slate-950/20";
    if (status === 'COMPLETED') statusClass = "text-cyber-green border-cyber-green/35 bg-cyber-green/5";
    if (status === 'RUNNING') statusClass = "text-cyber-blue border-cyber-blue/35 bg-cyber-blue/5 animate-pulse";
    if (status === 'BLOCKED') statusClass = "text-cyber-red border-cyber-red/35 bg-cyber-red/5";

    return (
      <button
        onClick={() => toggleStage(stageNum)}
        className={`w-full flex justify-between items-center p-3.5 hover:bg-slate-900/40 text-left font-mono border-b border-slate-900/70 transition-all ${
          isOpen ? 'bg-slate-900/20' : ''
        }`}
      >
        <div className="flex items-center gap-3">
          <span className={`text-[10px] font-black ${
            status === 'COMPLETED' ? 'text-cyber-green' :
            status === 'RUNNING' ? 'text-cyber-blue animate-pulse' :
            status === 'BLOCKED' ? 'text-cyber-red' : 'text-gray-500'
          }`}>
            {stageNum < 10 ? `0${stageNum}` : stageNum}
          </span>
          <span className="text-[10.5px] font-black tracking-wider text-slate-100 uppercase">{stageName}</span>
        </div>

        <div className="flex items-center gap-5 select-none">
          {/* Status badge */}
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-[7.5px] font-black tracking-wider border uppercase ${statusClass}`}>
              {status}
            </span>
            {loading && (
              <div className="w-3 h-3 border border-t-cyber-blue border-cyber-blue/20 rounded-full animate-spin" />
            )}
            {status === 'BLOCKED' && (
              <AlertTriangle className="w-3 h-3 text-cyber-red animate-bounce" />
            )}
          </div>

          {/* Confidence and Toggle */}
          <div className="flex items-center gap-3">
            <span className="text-[8px] text-gray-500 uppercase tracking-widest">{confidence}% Confidence</span>
            {isOpen ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="flex-1 p-4 grid grid-cols-12 gap-4 h-full min-h-0 overflow-hidden font-mono select-none bg-[#02040c]">
      
      {/* 1. STICKY TOP STATUS HEADER */}
      <header className="col-span-12 glass-panel border border-slate-850 bg-[#050714]/95 p-3 rounded-xl flex items-center justify-between shrink-0 sticky top-0 z-40 gap-4">
        {/* Status badges */}
        <div className="flex items-center gap-3">
          <div className="bg-cyber-blue/10 border border-cyber-blue/40 p-1.5 rounded-lg">
            <Workflow className="w-4.5 h-4.5 text-cyber-blue animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xs font-black tracking-widest text-slate-100 uppercase">FLIGHT OPERATIONS BOARD</h1>
              <span className={`px-2 py-0.5 border rounded-full font-black text-[8px] tracking-wider uppercase ${
                activeMission?.status === 'EXECUTING'
                  ? 'text-cyber-green border-cyber-green/45 bg-cyber-green/10'
                  : activeMission?.status === 'REPLANNING'
                  ? 'text-cyber-red border-cyber-red/45 bg-cyber-red/10 animate-pulse'
                  : 'text-cyber-blue border-cyber-blue/45 bg-cyber-blue/10'
              }`}>
                {activeMission?.status || 'STANDBY'}
              </span>
            </div>
            <div className="flex gap-3 text-[9px] text-gray-500 uppercase mt-0.5">
              <span>Orbit: <strong className="text-slate-300">{activeMission?.orbit?.orbitType || "N/A"}</strong></span>
              <span>•</span>
              <span>Duration: <strong className="text-slate-300">{activeMission?.duration?.value} {activeMission?.duration?.unit || "Days"}</strong></span>
              <span>•</span>
              <span>Type: <strong className="text-slate-300">{activeMission?.missionType || "N/A"}</strong></span>
            </div>
          </div>
        </div>

        {/* Meters */}
        {activeMission && (
          <div className="flex gap-5 items-center select-none">
            <div className="text-[9px] space-y-1">
              <span className="text-gray-500 uppercase block text-right">Health Score</span>
              <div className="flex items-center gap-2">
                <div className="w-20 bg-slate-900 border border-slate-880 rounded h-1.5 overflow-hidden">
                  <div className="bg-cyber-green h-full" style={{ width: `${activeMission.healthScore}%` }} />
                </div>
                <strong className="text-cyber-green">{activeMission.healthScore}%</strong>
              </div>
            </div>

            <div className="text-[9px] space-y-1">
              <span className="text-gray-500 uppercase block text-right">Confidence Index</span>
              <div className="flex items-center gap-2">
                <div className="w-20 bg-slate-900 border border-slate-880 rounded h-1.5 overflow-hidden">
                  <div className="bg-cyber-blue h-full" style={{ width: `${activeMission.confidenceScore}%` }} />
                </div>
                <strong className="text-cyber-blue">{activeMission.confidenceScore}%</strong>
              </div>
            </div>
          </div>
        )}

        {/* Control Actions */}
        <div className="flex gap-2 items-center">
          {missions.length > 0 && (
            <select
              value={selectedMissionId}
              onChange={(e) => setSelectedMissionId(e.target.value)}
              className="bg-slate-950 border border-slate-800 text-[10px] text-slate-300 rounded p-1.5 px-3 focus:border-cyber-blue outline-none cursor-pointer font-mono"
            >
              <option value="">-- Select Active Mission --</option>
              {missions.map((m: any) => (
                <option key={m._id} value={m._id}>{m.missionName}</option>
              ))}
            </select>
          )}

          {activeMission && (
            <>
              <button
                onClick={handleSimulateUpdates}
                className="bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-slate-300 font-bold p-1.5 px-3 rounded text-[9.5px] uppercase tracking-wider transition-all flex items-center gap-1.5"
                title="Increment Mission Operations Telemetries"
              >
                <Activity className="w-3.5 h-3.5 text-cyber-blue" />
                Simulate Ticks
              </button>
              <button
                onClick={handleApproveSchedule}
                className="bg-emerald-950 hover:bg-emerald-900 border border-emerald-900 hover:border-emerald-700 text-cyber-green font-bold p-1.5 px-3 rounded text-[9.5px] uppercase tracking-wider transition-all"
              >
                Approve
              </button>
              <button
                onClick={handleExportReport}
                className="bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-slate-300 font-bold p-1.5 px-3 rounded text-[9.5px] uppercase tracking-wider transition-all flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
              <button
                onClick={handleDeleteMission}
                className="bg-slate-950 hover:bg-red-950/20 border border-slate-900 hover:border-red-900/30 text-gray-500 hover:text-cyber-red p-1.5 rounded transition-all"
                title="Delete Mission Plan"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            onClick={handleResetState}
            className="bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-slate-400 font-bold p-1.5 px-2.5 rounded text-[9.5px] transition-all"
            title="Reset Database to Default Seeding"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 2. MAIN WORKSPACE CONTAINER */}
      <div className="col-span-12 grid grid-cols-12 gap-4 h-full min-h-0 overflow-y-auto pr-1 pb-16">
        
        {/* LEFT PANEL */}
        <div className="col-span-9 flex flex-col gap-4 min-h-0">
          
          {/* SECTION 1: MISSION OBJECTIVE PANEL */}
          <section className="glass-panel border border-slate-850 bg-[#050714]/90 p-4 rounded-xl flex flex-col gap-3 shrink-0 relative overflow-hidden">
            {/* Visual background orbital line */}
            <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-[0.03] pointer-events-none">
              <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                <circle cx="100" cy="50" r="40" stroke="cyan" strokeWidth="0.5" fill="none" />
                <circle cx="100" cy="50" r="30" stroke="orange" strokeWidth="0.5" fill="none" />
              </svg>
            </div>

            <div className="flex items-center justify-between border-b border-slate-900 pb-2">
              <span className="text-[10px] font-black text-slate-100 uppercase tracking-widest flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-cyber-blue" />
                Initialize Flight Objective
              </span>
              {objective.trim() && (
                <div className="flex gap-4 text-[8.5px] text-gray-500 font-sans uppercase">
                  <span>Complexity: <strong className="text-cyber-orange">{getPredictedComplexity(objective)}</strong></span>
                  <span>Category: <strong className="text-cyber-blue">{getPredictedCategory(objective)}</strong></span>
                </div>
              )}
            </div>

            <form onSubmit={handleGenerate} className="flex gap-3 items-center">
              <input
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Describe the mission objective (e.g., Track ships in the Indian Ocean, monitor forest fires in South America...)"
                className="flex-1 bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded-lg p-2.5 px-4 text-xs transition-all duration-300 font-mono"
                disabled={isGenerating}
              />
              <button
                type="submit"
                disabled={isGenerating || !objective.trim()}
                className="bg-cyber-blue hover:bg-cyber-blue/85 text-slate-950 font-black p-2.5 px-6 rounded-lg text-xs uppercase shadow-glow-blue transition-all flex items-center gap-2 shrink-0"
              >
                {isGenerating ? 'PROCESSING SCHEDULER...' : 'GENERATE MISSION'}
                <ArrowRight className="w-4 h-4 text-slate-950" />
              </button>
            </form>

            <div className="flex gap-2 items-center flex-wrap">
              <span className="text-[8px] text-gray-500 uppercase">Suggested Analogues:</span>
              {[
                "Monitor forest fires in South America.",
                "Track ships in the Indian Ocean.",
                "Provide communication services in rural India.",
                "Monitor glaciers in Antarctica."
              ].map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setObjective(preset)}
                  className="bg-slate-900/50 hover:bg-slate-850 border border-slate-850 hover:border-slate-700 text-[8.5px] text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded transition-all"
                >
                  {preset.replace('.', '')}
                </button>
              ))}
            </div>
          </section>

          {/* Stepper Loader */}
          {isGenerating && (
            <div className="bg-[#050714] border border-cyber-blue/20 p-6 rounded-xl text-center space-y-4 shadow-[0_0_20px_rgba(0,240,255,0.05)] font-mono select-none">
              <div className="relative w-16 h-16 mx-auto">
                <div className="absolute inset-0 border-2 border-cyber-blue/10 rounded-full" />
                <div className="absolute inset-0 border-2 border-t-cyber-blue border-r-cyber-blue rounded-full animate-spin" />
                <Cpu className="w-6 h-6 text-cyber-blue absolute inset-0 m-auto animate-pulse" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-cyber-blue uppercase tracking-widest">ORBITAL SCHEDULER ENGINE GENERATING</h3>
                <p className="text-[10px] text-gray-500 max-w-md mx-auto leading-relaxed uppercase">
                  {generationStages[generationStep - 1] || "Connecting neural flight engineers..."}
                </p>
              </div>
              <div className="w-64 bg-slate-900 border border-slate-800 rounded-full h-1.5 mx-auto overflow-hidden">
                <div
                  className="bg-cyber-blue h-full transition-all duration-300"
                  style={{ width: `${(generationStep / generationStages.length) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* ACTIVE MISSION DISPLAY */}
          {!isGenerating && activeMission && (
            <div className="space-y-4">
              
              {/* SECTION 2: MISSION SUMMARY DASHBOARD */}
              <section className="grid grid-cols-5 gap-3">
                {[
                  { title: "Mission Objective", desc: activeMission.objective, colSpan: "col-span-2", scrollTarget: 1 },
                  { title: "Orbit Class", desc: activeMission.orbit?.orbitType, colSpan: "col-span-1", scrollTarget: 2 },
                  { title: "Duration Target", desc: `${activeMission.duration?.value} ${activeMission.duration?.unit}`, colSpan: "col-span-1", scrollTarget: 1 },
                  { title: "Payload Modules", desc: `${activeMission.payloads?.length || 0} active payloads`, colSpan: "col-span-1", scrollTarget: 3 },
                  { title: "Launch Vehicle", desc: activeMission.launchPlan?.launchVehicle, colSpan: "col-span-1", scrollTarget: 6 },
                  { title: "Ground Nodes", desc: `${activeMission.groundSegment?.groundStations?.length || 0} tracking stations`, colSpan: "col-span-1", scrollTarget: 8 },
                  { title: "Fuel Margin", desc: `${activeMission.fuelBudget?.totalFuelMargin?.toFixed(0)} kg reserve`, colSpan: "col-span-1", scrollTarget: 11 },
                  { title: "Power Generation", desc: `${activeMission.powerBudget?.solarPower?.peak}W peak`, colSpan: "col-span-1", scrollTarget: 12 },
                  { title: "Overall Risk Rating", desc: `${activeMission.riskAnalysis?.overallRiskScore} / 100 Index`, colSpan: "col-span-1", scrollTarget: 16 }
                ].map((card, idx) => (
                  <div
                    key={idx}
                    onClick={() => scrollToStage(card.scrollTarget)}
                    className={`${card.colSpan} glass-panel border border-slate-850 hover:border-cyber-blue/30 bg-[#050714]/80 p-3 rounded-lg flex flex-col justify-between cursor-pointer transition-all duration-300 select-none hover:shadow-[0_0_10px_rgba(0,240,255,0.03)] group`}
                  >
                    <span className="text-[7.5px] text-gray-500 uppercase tracking-wider block">{card.title}</span>
                    <strong className="text-slate-200 text-[10px] mt-1.5 block truncate group-hover:text-cyber-blue transition-colors font-mono">{card.desc || "N/A"}</strong>
                  </div>
                ))}
              </section>

              {/* SATELLITE SPECS Profile Card */}
              <section className="bg-[#050714]/80 border border-slate-850 rounded-xl p-4 space-y-3.5 select-none font-mono">
                <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                  <span className="text-[10px] font-black text-slate-100 uppercase tracking-widest flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyber-blue animate-pulse font-mono"></span>
                    Satellite Physical Profile &amp; Subsystems
                  </span>
                  <span className="text-[7.5px] text-cyber-blue border border-cyber-blue/30 bg-cyber-blue/5 px-1.5 py-0.5 rounded font-bold uppercase truncate max-w-[200px]">
                    {activeMission.satelliteSpecs?.busType || "Standard LEO Platform"}
                  </span>
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-4 gap-3 text-[9px]">
                  <div className="bg-slate-950/70 p-2 rounded border border-slate-900">
                    <span className="text-gray-500 block text-[7px] uppercase">Dry Mass</span>
                    <strong className="text-slate-200 block text-[10px] mt-0.5">{activeMission.satelliteSpecs?.dryMass || 220} kg</strong>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded border border-slate-900">
                    <span className="text-gray-500 block text-[7px] uppercase">Propellant</span>
                    <strong className="text-cyber-orange block text-[10px] mt-0.5">{activeMission.satelliteSpecs?.propellantMass || 80} kg</strong>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded border border-slate-900">
                    <span className="text-gray-500 block text-[7px] uppercase">Total Wet Mass</span>
                    <strong className="text-slate-200 block text-[10px] mt-0.5">{activeMission.satelliteSpecs?.wetMass || 300} kg</strong>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded border border-slate-900">
                    <span className="text-gray-500 block text-[7px] uppercase">Dimensions</span>
                    <strong className="text-cyber-green block text-[10px] mt-0.5 truncate">{activeMission.satelliteSpecs?.dimensions || "1.4m x 1.0m x 1.6m"}</strong>
                  </div>
                </div>

                {/* Subsystems Stack */}
                <div className="space-y-2 text-[9px] border-t border-slate-900 pt-2.5">
                  <div className="grid grid-cols-12 gap-1.5 items-start">
                    <span className="col-span-3 text-gray-500 uppercase text-[8px] font-bold">ADCS System:</span>
                    <span className="col-span-9 text-slate-300 font-sans leading-relaxed text-[8.5px]">{activeMission.satelliteSpecs?.adcs}</span>
                  </div>
                  <div className="grid grid-cols-12 gap-1.5 items-start">
                    <span className="col-span-3 text-gray-500 uppercase text-[8px] font-bold">Propulsion:</span>
                    <span className="col-span-9 text-slate-300 font-sans leading-relaxed text-[8.5px]">{activeMission.satelliteSpecs?.propulsion}</span>
                  </div>
                  <div className="grid grid-cols-12 gap-1.5 items-start">
                    <span className="col-span-3 text-gray-500 uppercase text-[8px] font-bold">OBC &amp; Storage:</span>
                    <span className="col-span-9 text-slate-300 font-sans leading-relaxed text-[8.5px]">{activeMission.satelliteSpecs?.obc}</span>
                  </div>
                  <div className="grid grid-cols-12 gap-1.5 items-start">
                    <span className="col-span-3 text-gray-500 uppercase text-[8px] font-bold">Thermal Control:</span>
                    <span className="col-span-9 text-slate-300 font-sans leading-relaxed text-[8.5px]">{activeMission.satelliteSpecs?.thermal}</span>
                  </div>
                </div>
              </section>

              {/* SECTION 3: 3D ORBIT VISUALIZATION */}
              <section className="glass-panel border border-slate-850 bg-[#050714]/80 rounded-xl p-3 flex flex-col min-h-0 overflow-hidden relative">
                <header className="border-b border-slate-900 pb-1.5 flex justify-between items-center shrink-0 mb-3">
                  <span className="text-[9.5px] font-black text-slate-100 uppercase tracking-widest flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-cyber-blue" />
                    3D Orbit Diagnostics (Interactive)
                  </span>
                  
                  {/* Layer toggles */}
                  <div className="flex gap-2.5 items-center">
                    <button
                      onClick={() => setLayers(l => ({ ...l, orbitPath: !l.orbitPath }))}
                      className={`text-[8px] font-bold p-1 px-2 border rounded ${layers.orbitPath ? 'border-cyber-blue/30 text-cyber-blue bg-cyber-blue/5' : 'border-slate-850 text-gray-600'}`}
                    >
                      Orbit Path
                    </button>
                    <button
                      onClick={() => setLayers(l => ({ ...l, targets: !l.targets }))}
                      className={`text-[8px] font-bold p-1 px-2 border rounded ${layers.targets ? 'border-cyber-yellow/30 text-cyber-yellow bg-cyber-yellow/5' : 'border-slate-850 text-gray-600'}`}
                    >
                      Targets
                    </button>
                    <button
                      onClick={() => setLayers(l => ({ ...l, groundStations: !l.groundStations }))}
                      className={`text-[8px] font-bold p-1 px-2 border rounded ${layers.groundStations ? 'border-cyber-green/30 text-cyber-green bg-cyber-green/5' : 'border-slate-850 text-gray-600'}`}
                    >
                      Stations
                    </button>
                    <button
                      onClick={() => setLayers(l => ({ ...l, commBeams: !l.commBeams }))}
                      className={`text-[8px] font-bold p-1 px-2 border rounded ${layers.commBeams ? 'border-cyber-orange/30 text-cyber-orange bg-cyber-orange/5' : 'border-slate-850 text-gray-600'}`}
                    >
                      Comm Beams
                    </button>
                  </div>
                </header>

                <div className="h-[280px] bg-slate-950/70 border border-slate-900 rounded-lg overflow-hidden relative">
                  <OrbitCanvas
                    satellites={satellites}
                    orbits={layers.orbitPath ? orbits : {}}
                    activeConjunction={activeConjunction}
                  />
                  <div className="absolute bottom-2 right-2 text-[7.5px] text-gray-500 uppercase pointer-events-none">
                    ECI coordinate frame projection
                  </div>
                </div>
              </section>

              {/* SECTION 4: MISSION TIMELINE */}
              <section className="glass-panel border border-slate-850 bg-[#050714]/80 rounded-xl p-3 flex flex-col min-h-0 overflow-hidden relative">
                <header className="border-b border-slate-900 pb-1.5 flex justify-between items-center shrink-0 mb-3">
                  <span className="text-[9.5px] font-black text-slate-100 uppercase tracking-widest flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-cyber-orange" />
                    Mission Gantt Scheduler Timeline
                  </span>

                  {/* View selectors */}
                  <div className="flex gap-1">
                    {(['daily', 'weekly', 'monthly', 'entire'] as const).map((view) => (
                      <button
                        key={view}
                        onClick={() => setTimelineView(view)}
                        className={`text-[8.5px] font-bold uppercase p-1 px-2.5 rounded transition-all border ${
                          timelineView === view
                            ? 'bg-cyber-orange/15 text-cyber-orange border-cyber-orange/30'
                            : 'bg-slate-950 border-slate-900 text-gray-400 hover:text-slate-200'
                        }`}
                      >
                        {view}
                      </button>
                    ))}
                  </div>
                </header>

                {/* Timeline Grid */}
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {getTimelineFiltered().length === 0 ? (
                    <div className="text-center text-gray-600 text-[9px] uppercase py-8 select-none">
                      No schedule timeline events generated.
                    </div>
                  ) : (
                    getTimelineFiltered().map((item: any, idx: number) => {
                      const isCalibration = item.activity.includes("Calibration") || item.activity.includes("Check");
                      const isScan = item.activity.includes("Image") || item.activity.includes("Acquisition") || item.activity.includes("Capture") || item.activity.includes("Target");
                      const isDownlink = item.activity.includes("Downlink") || item.activity.includes("GS Contact") || item.activity.includes("Uplink");
                      const isManeuver = item.activity.includes("Maneuver") || item.activity.includes("Burn");

                      let barColor = "bg-slate-800 border-slate-700 text-slate-300";
                      if (isCalibration) barColor = "bg-cyber-yellow/10 border-cyber-yellow/30 text-cyber-yellow";
                      if (isScan) barColor = "bg-cyber-blue/10 border-cyber-blue/30 text-cyber-blue font-bold";
                      if (isDownlink) barColor = "bg-cyber-green/10 border-cyber-green/30 text-cyber-green";
                      if (isManeuver) barColor = "bg-cyber-orange/10 border-cyber-orange/30 text-cyber-orange animate-pulse";

                      return (
                        <div
                          key={idx}
                          onClick={() => setSelectedEvent(item)}
                          className={`flex border p-2 rounded-lg cursor-pointer transition-all hover:bg-slate-900/50 justify-between items-center select-none font-mono text-[9px] ${barColor}`}
                        >
                          <div className="flex gap-3 items-center truncate">
                            <span className="font-bold shrink-0">{item.time}</span>
                            <span className="text-gray-500">|</span>
                            <span className="truncate">{item.activity}</span>
                          </div>
                          <div className="flex gap-4 items-center shrink-0">
                            {item.gsVisibility !== "None" && (
                              <span className="text-[7.5px] px-1 bg-emerald-950 text-emerald-400 border border-emerald-500/20 rounded font-mono uppercase">
                                Lock: {item.gsVisibility}
                              </span>
                            )}
                            <div className="text-[8px] text-right text-gray-500 font-mono">
                              {item.fuelCost > 0 && <span className="text-cyber-orange mr-2">Fuel: -{item.fuelCost}kg</span>}
                              <span>Power: {item.powerCost > 0 ? `-${item.powerCost}W` : `+${Math.abs(item.powerCost)}W`}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* SECTION 5: 17 COLLAPSIBLE STAGES */}
              <section className="space-y-2">
                
                {/* STAGE 1 — Mission Analysis */}
                <div id="stage-card-1" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(1, "MISSION ANALYSIS")}
                  {openStages[1] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9.5px] space-y-3 text-gray-400 bg-slate-950/20">
                      <div className="grid grid-cols-2 gap-4 border-b border-slate-900/60 pb-3">
                        <div><span className="text-gray-500 block uppercase">Mission Classification:</span> <strong className="text-slate-200">{activeMission.missionType} / Climate Survey</strong></div>
                        <div><span className="text-gray-500 block uppercase">Operational Life Period:</span> <strong className="text-slate-200">{activeMission.duration?.value} {activeMission.duration?.unit}</strong></div>
                      </div>
                      
                      <div className="space-y-2">
                        <span className="text-gray-500 uppercase text-[8px] font-bold block">Engineering Design Constants &amp; Constants Model</span>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-slate-900/50 p-2 border border-slate-850 rounded">
                            <span className="text-gray-500 block text-[6.5px] uppercase">Atmospheric Density</span>
                            <strong className="text-slate-300 text-[8.5px]">{activeMission.engineeringAssumptions?.atmosphericDensityModel || "MSISE-90 Model"}</strong>
                          </div>
                          <div className="bg-slate-900/50 p-2 border border-slate-850 rounded">
                            <span className="text-gray-500 block text-[6.5px] uppercase">Specific Impulse (Isp)</span>
                            <strong className="text-cyber-orange text-[8.5px]">{activeMission.engineeringAssumptions?.isp || "Isp = 220s"}</strong>
                          </div>
                          <div className="bg-slate-900/50 p-2 border border-slate-850 rounded">
                            <span className="text-gray-500 block text-[6.5px] uppercase">Drag Coefficient</span>
                            <strong className="text-slate-300 text-[8.5px]">{activeMission.engineeringAssumptions?.dragCoeff || "Cd = 2.2"}</strong>
                          </div>
                          <div className="bg-slate-900/50 p-2 border border-slate-850 rounded">
                            <span className="text-gray-500 block text-[6.5px] uppercase">Solar Efficiency</span>
                            <strong className="text-cyber-yellow text-[8.5px]">{activeMission.engineeringAssumptions?.solarEfficiency || "29.5% GaAs"}</strong>
                          </div>
                          <div className="bg-slate-900/50 p-2 border border-slate-850 rounded">
                            <span className="text-gray-500 block text-[6.5px] uppercase">Battery Chemistry</span>
                            <strong className="text-cyber-green text-[8.5px]">{activeMission.engineeringAssumptions?.batteryChemistry || "Lithium-Ion"}</strong>
                          </div>
                          <div className="bg-slate-900/50 p-2 border border-slate-850 rounded">
                            <span className="text-gray-500 block text-[6.5px] uppercase">Ground Elevation Mask</span>
                            <strong className="text-slate-300 text-[8.5px]">{activeMission.engineeringAssumptions?.gsElevationMask || "10 degrees"}</strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 2 — Orbit Design */}
                <div id="stage-card-2" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(2, "ORBIT DESIGN")}
                  {openStages[2] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9.5px] space-y-3 text-gray-400 bg-slate-950/20">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">Orbit Type</span>
                          <strong className="text-slate-200 block truncate">{activeMission.orbit?.orbitType}</strong>
                        </div>
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">Altitude</span>
                          <strong className="text-slate-200 block">{activeMission.orbit?.altitude} km</strong>
                        </div>
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">Inclination</span>
                          <strong className="text-slate-200 block">{activeMission.orbit?.inclination}°</strong>
                        </div>
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">Eccentricity</span>
                          <strong className="text-slate-200 block">{activeMission.orbit?.eccentricity}</strong>
                        </div>
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">RAAN</span>
                          <strong className="text-slate-200 block">{activeMission.orbit?.raan}°</strong>
                        </div>
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">Orbital Period</span>
                          <strong className="text-slate-200 block">{activeMission.orbit?.orbitalPeriod} mins</strong>
                        </div>
                      </div>
                      
                      <div className="space-y-1 border-t border-slate-900 pt-2 font-sans text-[9px] text-gray-500">
                        <div><strong className="font-mono text-[9.5px] text-slate-400 uppercase">Orbit Selection Rationale &amp; Justification:</strong></div>
                        <div>• {activeMission.orbit?.explanations?.orbitType}</div>
                        <div>• {activeMission.orbit?.explanations?.altitude}</div>
                        <div>• {activeMission.orbit?.explanations?.inclination}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 3 — Payload Planning */}
                <div id="stage-card-3" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(3, "PAYLOAD PLANNING")}
                  {openStages[3] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] space-y-2 text-gray-400 bg-slate-950/20">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left font-mono text-[8.5px]">
                          <thead>
                            <tr className="border-b border-slate-800 text-gray-500">
                              <th className="py-1">Instrument</th>
                              <th className="py-1">Purpose</th>
                              <th className="py-1 text-right">Mass</th>
                              <th className="py-1 text-right">Power</th>
                              <th className="py-1 text-right">Rate</th>
                              <th className="py-1">Resolution</th>
                              <th className="py-1">Accuracy</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-900 text-slate-300">
                            {activeMission.payloads?.map((payload: any, idx: number) => (
                              <tr key={idx} className="hover:bg-slate-900/30">
                                <td className="py-1.5 font-bold text-cyber-blue">{payload.name}</td>
                                <td className="py-1.5 text-gray-400">{payload.purpose}</td>
                                <td className="py-1.5 text-right">{payload.mass} kg</td>
                                <td className="py-1.5 text-right text-cyber-yellow">{payload.power}W</td>
                                <td className="py-1.5 text-right">{payload.dataRate} Mb/s</td>
                                <td className="py-1.5 text-cyber-green">{payload.resolution}</td>
                                <td className="py-1.5 text-slate-400">{payload.accuracy}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 4 — Observation Planning */}
                <div id="stage-card-4" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(4, "OBSERVATION PLANNING")}
                  {openStages[4] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] space-y-3 bg-slate-950/20">
                      <div className="grid grid-cols-2 gap-2 text-gray-400 text-[8.5px]">
                        <div><span className="text-gray-500 uppercase">Lighting Conditions:</span> <strong className="text-slate-200">{activeMission.observationPlan?.lightingConditions}</strong></div>
                        <div><span className="text-gray-500 uppercase">Solar Elevation Angle:</span> <strong className="text-slate-200">{activeMission.observationPlan?.solarElevation}</strong></div>
                        <div><span className="text-gray-500 uppercase">Revisit Frequency:</span> <strong className="text-slate-200">{activeMission.observationPlan?.revisitFrequency}</strong></div>
                        <div><span className="text-gray-500 uppercase">Seasonal Effects:</span> <strong className="text-slate-200">{activeMission.observationPlan?.seasonalEffects}</strong></div>
                      </div>

                      <div className="overflow-x-auto border-t border-slate-900 pt-2">
                        <table className="w-full text-left font-mono text-[8px]">
                          <thead>
                            <tr className="border-b border-slate-800 text-gray-500">
                              <th className="py-1">Target ROI</th>
                              <th className="py-1">Coordinates</th>
                              <th className="py-1">Priority</th>
                              <th className="py-1">Imaging Pass Time</th>
                              <th className="py-1">Required Revisit</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-900 text-slate-300">
                            {activeMission.observationPlan?.schedule?.map((row: any, idx: number) => (
                              <tr key={idx} className="hover:bg-slate-900/30">
                                <td className="py-1 text-slate-200">{row.target}</td>
                                <td className="py-1 text-cyber-blue font-bold">{row.lat}° N, {row.lon}° E</td>
                                <td className="py-1">
                                  <span className={`px-1.5 rounded text-[7px] font-black ${
                                    row.priority === 'CRITICAL' ? 'bg-cyber-red/10 text-cyber-red border border-cyber-red/20' : 'bg-slate-800 text-slate-400'
                                  }`}>
                                    {row.priority}
                                  </span>
                                </td>
                                <td className="py-1 text-cyber-yellow">{row.bestTime}</td>
                                <td className="py-1 text-gray-400">{row.revisit}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 5 — Mission Scheduling Engine */}
                <div id="stage-card-5" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(5, "MISSION SCHEDULING ENGINE")}
                  {openStages[5] && (
                    <div className="p-3.5 border-t border-slate-900 text-[8.5px] bg-slate-950/20 space-y-3">
                      <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                        <span className="text-[7.5px] text-gray-500 uppercase font-sans">GREEDY CONSTRAINT-SATISFACTION ALGORITHM</span>
                        <button
                          onClick={handleOptimizeSchedule}
                          className="bg-cyber-blue/15 hover:bg-cyber-blue/25 border border-cyber-blue/45 text-cyber-blue px-3 py-1 rounded text-[8px] uppercase transition-all shadow-glow-blue"
                        >
                          Optimize &amp; Balance Resources
                        </button>
                      </div>

                      <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
                        {activeMission.schedule?.map((item: any, idx: number) => (
                          <div key={idx} className="flex gap-2 items-center hover:bg-slate-900/30 p-1.5 rounded transition-all">
                            <span className="w-18 shrink-0 text-cyber-blue font-bold">{item.time}</span>
                            <div className="h-4 w-[1px] bg-slate-800 shrink-0" />
                            <div className="flex-1 text-slate-300 truncate font-sans">
                              {item.activity}
                            </div>
                            <div className="shrink-0 text-right text-[7.5px] text-gray-500 font-mono">
                              {item.fuelCost > 0 && <span className="text-cyber-orange mr-2">Fuel: -{item.fuelCost}kg</span>}
                              <span className={item.powerCost > 0 ? "text-cyber-yellow" : "text-cyber-green"}>
                                Power: {item.powerCost > 0 ? `-${item.powerCost}W` : `+${Math.abs(item.powerCost)}W`}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 6 — Launch Planning */}
                <div id="stage-card-6" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(6, "LAUNCH PLANNING")}
                  {openStages[6] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] space-y-2.5 text-gray-400 bg-slate-950/20">
                      <div className="grid grid-cols-2 gap-4">
                        <div><span className="text-gray-500 block uppercase">Launch Vehicle:</span> <strong className="text-slate-200">{activeMission.launchPlan?.launchVehicle}</strong></div>
                        <div><span className="text-gray-500 block uppercase">Launch Site:</span> <strong className="text-slate-200">{activeMission.launchPlan?.launchSite}</strong></div>
                      </div>
                      
                      <div className="bg-slate-950/80 p-2 border border-slate-900 rounded-lg space-y-1.5">
                        <div><strong className="text-slate-300 uppercase">Orbit Alignment Launch Windows:</strong></div>
                        <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-cyber-green" /> <span className="text-[8.5px]"><span className="text-gray-500 mr-1">Primary:</span>{activeMission.launchPlan?.windows?.primary}</span></div>
                        <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-cyber-orange" /> <span className="text-[8.5px]"><span className="text-gray-500 mr-1">Backup:</span>{activeMission.launchPlan?.windows?.backup}</span></div>
                        <div className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-cyber-red" /> <span className="text-[8.5px]"><span className="text-gray-500 mr-1">Emergency:</span>{activeMission.launchPlan?.windows?.emergency}</span></div>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 7 — Weather Risk Engine */}
                <div id="stage-card-7" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(7, "WEATHER RISK ENGINE")}
                  {openStages[7] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] space-y-3 bg-slate-950/20">
                      <div className="grid grid-cols-5 gap-1.5 text-center">
                        {activeMission.weatherRisk?.weatherAssessments && Object.entries(activeMission.weatherRisk.weatherAssessments).map(([k, val]: any) => (
                          <div key={k} className="bg-slate-900/60 p-1 border border-slate-850 rounded">
                            <span className="text-gray-600 block text-[6.5px] uppercase">{k}</span>
                            <strong className="text-slate-300 text-[8px]">{val}</strong>
                          </div>
                        ))}
                      </div>

                      <div className="bg-slate-950/80 p-2.5 border border-slate-900 rounded-lg flex justify-between items-center">
                        <div>
                          <span className="text-gray-500 mr-2">LAUNCH BUFFER DAYS:</span>
                          <strong className="text-cyber-yellow">{activeMission.weatherRisk?.bufferDays} Days</strong>
                        </div>
                        <div>
                          <span className="text-gray-500 mr-2">UPDATED READINESS DATE:</span>
                          <strong className="text-cyber-green uppercase">{activeMission.weatherRisk?.updatedLaunchDate}</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 8 — Ground Station Planning */}
                <div id="stage-card-8" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(8, "GROUND STATION PLANNING")}
                  {openStages[8] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] bg-slate-950/20">
                      <table className="w-full text-left font-mono text-[8.5px]">
                        <thead>
                          <tr className="border-b border-slate-850 text-gray-500">
                            <th className="py-1">Station</th>
                            <th className="py-1">Coordinates</th>
                            <th className="py-1">Visibility Pass</th>
                            <th className="py-1">Start &mdash; End</th>
                            <th className="py-1">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-900 text-slate-300">
                          {activeMission.groundSegment?.groundStations?.map((gs: any, idx: number) => (
                            <tr key={idx} className="hover:bg-slate-900/30">
                              <td className="py-1.5 font-bold text-cyber-blue">{gs.name}</td>
                              <td className="py-1.5 text-gray-400">{gs.lat}° N, {gs.lon}° E</td>
                              <td className="py-1.5 text-slate-200">{gs.visibilityWindow}</td>
                              <td className="py-1.5 text-cyber-yellow">{gs.contactStart} &mdash; {gs.contactEnd}</td>
                              <td className="py-1.5">
                                <span className={`px-1.5 py-0.5 rounded text-[7.5px] ${
                                  gs.blackout.includes('100%') ? 'bg-cyber-red/10 text-cyber-red border border-cyber-red/20 animate-pulse font-mono' : 'bg-slate-800 text-slate-400'
                                }`}>
                                  {gs.blackout.includes('100%') ? 'OFFLINE' : 'AVAILABLE'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* STAGE 9 — Communication Planning */}
                <div id="stage-card-9" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(9, "COMMUNICATION PLANNING")}
                  {openStages[9] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] space-y-2.5 text-gray-400 bg-slate-950/20">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">Frequency Band</span>
                          <strong className="text-slate-200 block truncate">{activeMission.communicationPlan?.frequencyBand}</strong>
                        </div>
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">Modulation</span>
                          <strong className="text-slate-200 block truncate">{activeMission.communicationPlan?.modulationMethod}</strong>
                        </div>
                        <div className="bg-slate-950/70 p-1.5 rounded border border-slate-900">
                          <span className="text-gray-500 block text-[7px] uppercase">Link Margin</span>
                          <strong className="text-cyber-green block">{activeMission.communicationPlan?.linkMargin}</strong>
                        </div>
                      </div>
                      <div className="bg-slate-950/60 p-2.5 border border-slate-900 rounded text-[8.5px] font-sans text-gray-500">
                        <strong>Global Communication Coverage Profile:</strong> {activeMission.communicationPlan?.coverageDescription}
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 10 — Orbit Insertion Planning */}
                <div id="stage-card-10" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(10, "ORBIT INSERTION PLANNING")}
                  {openStages[10] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] bg-slate-950/20">
                      <table className="w-full text-left font-mono text-[8.5px]">
                        <thead>
                          <tr className="border-b border-slate-850 text-gray-500">
                            <th className="py-1">Burn #</th>
                            <th className="py-1">Execution Time</th>
                            <th className="py-1 text-right">Delta-V</th>
                            <th className="py-1 text-right">Duration</th>
                            <th className="py-1 text-right">Fuel Cost</th>
                            <th className="py-1 text-right">Vel Before/After</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-900 text-slate-300">
                          {activeMission.orbitInsertion?.burns?.map((b: any, idx: number) => (
                            <tr key={idx} className="hover:bg-slate-900/30">
                              <td className="py-1.5 font-bold text-cyber-blue">Burn #{b.burn}</td>
                              <td className="py-1.5 text-gray-400">{b.time}</td>
                              <td className="py-1.5 text-right text-cyber-orange font-bold">+{b.deltaV} m/s</td>
                              <td className="py-1.5 text-right">{b.duration}</td>
                              <td className="py-1.5 text-right text-cyber-red">{b.fuelUsed} kg</td>
                              <td className="py-1.5 text-right text-slate-400">{b.velocityBefore} &rarr; {b.velocityAfter} m/s</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* STAGE 11 — Fuel Budget */}
                <div id="stage-card-11" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(11, "FUEL BUDGET")}
                  {openStages[11] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9.5px] space-y-3 bg-slate-950/20 text-gray-400">
                      <div className="space-y-2 max-w-md">
                        {activeMission.fuelBudget?.allocations && Object.entries(activeMission.fuelBudget.allocations).map(([act, fVal]: any) => (
                          <div key={act} className="space-y-1">
                            <div className="flex justify-between uppercase text-[7.5px] tracking-wider">
                              <span>{act} Sizing</span>
                              <span className="font-bold text-slate-200">{fVal} kg</span>
                            </div>
                            <div className="bg-slate-900 h-1.5 rounded-full overflow-hidden">
                              <div className="bg-cyber-orange h-full" style={{ width: `${Math.min(100, (fVal / 300) * 100)}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 12 — Power Budget */}
                <div id="stage-card-12" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(12, "POWER BUDGET")}
                  {openStages[12] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] space-y-3 bg-slate-950/20">
                      <div className="grid grid-cols-2 gap-4 text-gray-400">
                        <div className="space-y-1.5">
                          <div><strong className="text-slate-300 uppercase">Generation specs:</strong></div>
                          <div><span className="text-gray-500">Array Size:</span> <strong className="text-slate-200">{activeMission.powerBudget?.solarPower?.arraySize} m²</strong></div>
                          <div><span className="text-gray-500">Peak Power:</span> <strong className="text-cyber-yellow">{activeMission.powerBudget?.solarPower?.peak} W</strong></div>
                        </div>
                        <div className="space-y-1.5">
                          <div><strong className="text-slate-300 uppercase">Storage Battery:</strong></div>
                          <div><span className="text-gray-500">Capacity:</span> <strong className="text-slate-200">{activeMission.powerBudget?.battery?.capacity} Ah</strong></div>
                          <div><span className="text-gray-500">Depth of Discharge:</span> <strong className="text-cyber-green">{activeMission.powerBudget?.battery?.dod}%</strong></div>
                        </div>
                      </div>

                      <div className="overflow-x-auto border-t border-slate-900 pt-2">
                        <table className="w-full text-left font-mono text-[8.5px]">
                          <thead>
                            <tr className="border-b border-slate-850 text-gray-500">
                              <th className="py-1">Component System</th>
                              <th className="py-1 text-right">Consumption</th>
                              <th className="py-1 text-right">Duty Cycle</th>
                              <th className="py-1 text-right">Average Watts</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-900 text-slate-300">
                            {activeMission.powerBudget?.powerBudget?.map((pow: any, idx: number) => (
                              <tr key={idx} className="hover:bg-slate-900/30">
                                <td className="py-1">{pow.component}</td>
                                <td className="py-1 text-right text-cyber-yellow">{pow.consumptionWatts} W</td>
                                <td className="py-1 text-right text-gray-500">{pow.dutyCycle}</td>
                                <td className="py-1 text-right text-slate-200 font-bold">{pow.averageWatts} W</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 13 — Eclipse Analysis */}
                <div id="stage-card-13" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(13, "ECLIPSE ANALYSIS")}
                  {openStages[13] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] bg-slate-950/20">
                      <table className="w-full text-left font-mono text-[8.5px]">
                        <thead>
                          <tr className="border-b border-slate-850 text-gray-500">
                            <th className="py-1">Orbit Pass</th>
                            <th className="py-1">Eclipse Duration</th>
                            <th className="py-1 text-right">Depth Consumed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-900 text-slate-300">
                          {activeMission.eclipseSchedule?.eclipsePeriods?.map((ec: any, idx: number) => (
                            <tr key={idx} className="hover:bg-slate-900/30">
                              <td className="py-1.5 font-bold text-cyber-blue">{ec.orbit}</td>
                              <td className="py-1.5 text-gray-400">{ec.duration}</td>
                              <td className="py-1.5 text-right text-cyber-yellow font-bold">{ec.batteryUsed}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* STAGE 14 — Data Budget */}
                <div id="stage-card-14" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(14, "DATA BUDGET")}
                  {openStages[14] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9.5px] space-y-2.5 text-gray-400 bg-slate-950/20">
                      <div className="grid grid-cols-2 gap-4">
                        <div><span className="text-gray-500 block uppercase">Raw Data Per Orbit:</span> <strong className="text-slate-200">{activeMission.dataBudget?.generatedPerOrbit} GB</strong></div>
                        <div><span className="text-gray-500 block uppercase">Downlinked per Loop:</span> <strong className="text-cyber-green">{activeMission.dataBudget?.downlinked} GB</strong></div>
                        <div><span className="text-gray-500 block uppercase">Active Storage Utilized:</span> <strong className="text-cyber-blue">{activeMission.dataBudget?.stored} GB</strong></div>
                        <div><span className="text-gray-500 block uppercase">Storage Remaining:</span> <strong className="text-slate-200">{activeMission.dataBudget?.storageRemaining} GB</strong></div>
                      </div>
                      
                      {/* CSS Chart */}
                      <div className="space-y-1 pt-2 border-t border-slate-900/50">
                        <span className="text-gray-500 uppercase text-[7px] tracking-wider block">Storage Capacity Bar (512 GB Max)</span>
                        <div className="bg-slate-900 h-2.5 rounded overflow-hidden p-[1px] border border-slate-800">
                          <div className="bg-cyber-blue h-full rounded-sm" style={{ width: `${(activeMission.dataBudget?.stored / 512) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 15 — Altitude Profile */}
                <div id="stage-card-15" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(15, "ALTITUDE PROFILE")}
                  {openStages[15] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9.5px] space-y-3.5 text-gray-400 bg-slate-950/20">
                      <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                        <div className="text-center"><span className="text-gray-500 text-[8px] block uppercase">Injection</span><strong className="text-slate-200">{activeMission.altitudeProfile?.altitudes?.injection} km</strong></div>
                        <div className="text-gray-700">&rarr;</div>
                        <div className="text-center"><span className="text-gray-500 text-[8px] block uppercase">Transfer</span><strong className="text-slate-200">{activeMission.altitudeProfile?.altitudes?.transfer} km</strong></div>
                        <div className="text-gray-700">&rarr;</div>
                        <div className="text-center"><span className="text-gray-500 text-[8px] block uppercase">Operational</span><strong className="text-cyber-blue text-[10.5px]">{activeMission.altitudeProfile?.altitudes?.operational} km</strong></div>
                        <div className="text-gray-700">&rarr;</div>
                        <div className="text-center"><span className="text-gray-500 text-[8px] block uppercase">Graveyard</span><strong className="text-cyber-orange">{activeMission.altitudeProfile?.altitudes?.disposal} km</strong></div>
                      </div>

                      {/* Animated graph visualization */}
                      <div className="h-16 relative bg-slate-950/60 rounded border border-slate-900/60 overflow-hidden flex items-end">
                        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                          <path d="M 0,80 Q 25,60 50,30 T 100,90" fill="none" stroke="rgba(0, 240, 255, 0.3)" strokeWidth="1" />
                          <circle cx="50" cy="30" r="2" fill="#00f0ff" className="animate-ping" />
                          <circle cx="50" cy="30" r="1.5" fill="#00f0ff" />
                        </svg>
                        <div className="absolute top-1 left-2 text-[7.5px] text-gray-600 uppercase font-mono">Flight Altitude Orbit Raising Curve</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* STAGE 16 — Risk Analysis */}
                <div id="stage-card-16" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(16, "RISK ANALYSIS")}
                  {openStages[16] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] bg-slate-950/20">
                      <table className="w-full text-left font-mono text-[8.5px]">
                        <thead>
                          <tr className="border-b border-slate-850 text-gray-500">
                            <th className="py-1">Failure Hazard Category</th>
                            <th className="py-1">Probability</th>
                            <th className="py-1">Impact Level</th>
                            <th className="py-1">Mitigation Strategy</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-900 text-slate-300">
                          {activeMission.riskAnalysis?.risks?.map((r: any, idx: number) => (
                            <tr key={idx} className="hover:bg-slate-900/30">
                              <td className="py-1.5 font-bold text-slate-200">{r.risk}</td>
                              <td className="py-1.5 text-cyber-orange">{r.prob}</td>
                              <td className="py-1.5">
                                <span className={`px-1 rounded text-[7.5px] font-black ${
                                  r.impact === 'CATASTROPHIC' || r.impact === 'CRITICAL' || r.impact === 'HIGH' ? 'text-cyber-red bg-cyber-red/5 border border-cyber-red/20 animate-pulse font-mono' : 'text-cyber-yellow bg-cyber-yellow/5 border border-cyber-yellow/20'
                                }`}>
                                  {r.impact}
                                </span>
                              </td>
                              <td className="py-1.5 text-gray-400 font-sans leading-relaxed">{r.mitigation}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* STAGE 17 — Dynamic Replanning Center */}
                <div id="stage-card-17" className="border border-slate-850 bg-[#050714]/60 rounded-xl overflow-hidden transition-all">
                  {renderStageHeader(17, "DYNAMIC REPLANNING CENTER")}
                  {openStages[17] && (
                    <div className="p-3.5 border-t border-slate-900 text-[9px] space-y-4 bg-slate-950/20">
                      
                      {/* Interactive Controls */}
                      <div className="space-y-2">
                        <span className="text-gray-500 uppercase text-[8px] font-bold block">Inject Operations Anomaly Vectors:</span>
                        <div className="flex gap-2.5 items-center flex-wrap">
                          <button
                            onClick={() => handleSimulateAnomaly('weather_hold')}
                            disabled={isReplanning}
                            className="bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 font-bold p-2 px-4 rounded text-[8.5px] uppercase transition-all flex items-center gap-1.5"
                          >
                            <CloudLightning className="w-3.5 h-3.5 text-cyber-orange" />
                            Weather Hold
                          </button>
                          <button
                            onClick={() => handleSimulateAnomaly('solar_flare')}
                            disabled={isReplanning}
                            className="bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 font-bold p-2 px-4 rounded text-[8.5px] uppercase transition-all flex items-center gap-1.5"
                          >
                            <Zap className="w-3.5 h-3.5 text-cyber-yellow" />
                            Solar Flare
                          </button>
                          <button
                            onClick={() => handleSimulateAnomaly('gs_outage')}
                            disabled={isReplanning}
                            className="bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 font-bold p-2 px-4 rounded text-[8.5px] uppercase transition-all flex items-center gap-1.5"
                          >
                            <Radio className="w-3.5 h-3.5 text-cyber-red" />
                            GS Node Outage
                          </button>
                        </div>
                      </div>

                      {/* Replanning loading overlay */}
                      {isReplanning && (
                        <div className="bg-[#050714]/80 p-5 rounded-lg border border-cyber-red/20 text-center space-y-2 animate-pulse">
                          <div className="w-6 h-6 border-2 border-cyber-red/10 border-t-cyber-red rounded-full animate-spin mx-auto" />
                          <h4 className="text-[9.5px] font-black text-cyber-red tracking-widest uppercase">DYNAMIC REPLANNING IN PROGRESS</h4>
                          <p className="text-[8px] text-gray-500 uppercase">Updating 17-stage budget matrices and recalculating orbit paths...</p>
                        </div>
                      )}

                      {/* Comparison logs and diff */}
                      {!isReplanning && activeAnomaly && (
                        <div className="space-y-3.5 border-t border-slate-900/60 pt-3">
                          
                          {/* Diff Table */}
                          <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-900 space-y-2">
                            <span className="text-cyber-red font-bold uppercase text-[8px] tracking-wider block">Plan Revision Compare &mdash; Highlights</span>
                            
                            <div className="grid grid-cols-3 gap-2 text-[8.5px] text-gray-500 border-b border-slate-900 pb-1 uppercase font-bold">
                              <span>Parameter</span>
                              <span>Baseline Plan</span>
                              <span className="text-cyber-red">Revised Plan</span>
                            </div>

                            <div className="space-y-1.5 text-[8.5px]">
                              {activeAnomaly === 'solar_flare' && (
                                <>
                                  <div className="grid grid-cols-3 gap-2"><span>Weather Risk Category</span><span className="text-slate-400">Low</span><span className="text-cyber-red font-bold">High (Flare Scintillation)</span></div>
                                  <div className="grid grid-cols-3 gap-2"><span>Overall Risk Index</span><span className="text-slate-400">32 / 100</span><span className="text-cyber-orange font-bold">68 / 100 (HIGH)</span></div>
                                  <div className="grid grid-cols-3 gap-2"><span>Buffer Delay Locked</span><span className="text-slate-400">2 Days</span><span className="text-cyber-yellow font-bold">6 Days (+4 Days Shift)</span></div>
                                </>
                              )}
                              {activeAnomaly === 'weather_hold' && (
                                <>
                                  <div className="grid grid-cols-3 gap-2"><span>Rain Volume Sizing</span><span className="text-slate-400">0.2 mm/hr (SAFE)</span><span className="text-cyber-red font-bold">12.5 mm/hr (ABORT)</span></div>
                                  <div className="grid grid-cols-3 gap-2"><span>Launch Cloud Ceiling</span><span className="text-slate-400">12% Cover</span><span className="text-cyber-red font-bold">98% Cover (NO-GO)</span></div>
                                  <div className="grid grid-cols-3 gap-2"><span>Readiness Target</span><span className="text-slate-400">T+90 Days</span><span className="text-cyber-yellow font-bold">T+93 Days (+72h Shift)</span></div>
                                </>
                              )}
                              {activeAnomaly === 'gs_outage' && (
                                <>
                                  <div className="grid grid-cols-3 gap-2"><span>Svalbard Visibility Slot</span><span className="text-slate-400">12.4 minutes</span><span className="text-cyber-red font-bold">0.0 minutes (Blackout)</span></div>
                                  <div className="grid grid-cols-3 gap-2"><span>Uplink Node Destination</span><span className="text-slate-400">Svalbard Ground Station</span><span className="text-cyber-green font-bold">ISRO Bengaluru (Rerouted)</span></div>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Operator Logs */}
                          <div className="space-y-2">
                            <span className="text-gray-500 uppercase text-[8px] font-bold block">Operator Mitigation Recommendations:</span>
                            <div className="grid grid-cols-1 gap-2">
                              {replanLog.map((log, idx) => (
                                <div key={idx} className="bg-slate-900/60 p-2.5 border border-slate-850 rounded-lg space-y-1">
                                  <div className="flex justify-between items-start">
                                    <strong className="text-cyber-red font-black uppercase text-[8.5px]">{log.what}</strong>
                                    <span className="text-[7.5px] text-gray-600 font-mono flex items-center gap-1"><Clock className="w-3 h-3 text-gray-600" /> T+0.5s</span>
                                  </div>
                                  <div className="text-gray-400 font-sans text-[8px] leading-relaxed"><span className="text-gray-500 font-mono uppercase">Cause:</span> {log.why}</div>
                                  <div className="text-cyber-blue font-sans text-[8.5px] border-t border-slate-900/65 pt-1 mt-1"><span className="text-gray-500 font-mono uppercase">Impact:</span> {log.impact}</div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Approval Controls */}
                          <div className="flex justify-end gap-2.5 pt-2">
                            <button
                              onClick={() => {
                                setActiveAnomaly(null);
                                setReplanLog([]);
                              }}
                              className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-gray-400 hover:text-slate-200 px-3.5 py-1.5 rounded text-[8.5px] uppercase transition-all"
                            >
                              Reject Revision
                            </button>
                            <button
                              onClick={handleApproveSchedule}
                              className="bg-emerald-950 hover:bg-emerald-900 border border-emerald-900 text-cyber-green px-4 py-1.5 rounded text-[8.5px] uppercase transition-all shadow-glow-green font-bold"
                            >
                              Approve Plan Revision
                            </button>
                          </div>
                        </div>
                      )}

                      {!activeAnomaly && (
                        <div className="text-center text-gray-600 text-[8.5px] uppercase py-4 select-none">
                          All systems nominal. No active simulation anomalies injected.
                        </div>
                      )}
                    </div>
                  )}
                </div>

              </section>

              {/* BOTTOM SECTION: REPORT CENTER */}
              <section className="glass-panel border border-slate-850 bg-[#050714]/80 rounded-xl p-4 space-y-3 select-none font-mono">
                <header className="border-b border-slate-900 pb-1.5 flex justify-between items-center shrink-0">
                  <span className="text-[9.5px] font-black text-slate-100 uppercase tracking-widest flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-cyber-blue" />
                    Mission Report Center
                  </span>
                </header>

                <div className="flex gap-2 items-center flex-wrap">
                  <button
                    onClick={handleExportReport}
                    className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-2 px-3 rounded text-[9px] uppercase transition-all flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Master Report
                  </button>
                  <button
                    onClick={() => {
                      const text = `============================================================\nMISSION PLAN PDF REPRESENTATION\n============================================================\nMission Name: ${activeMission.missionName}\nObjective: ${activeMission.objective}\nOrbit type: ${activeMission.orbit.orbitType}\nDry Mass: ${activeMission.satelliteSpecs.dryMass}kg\nPropellant: ${activeMission.satelliteSpecs.propellantMass}kg\nLaunch Vehicle: ${activeMission.launchPlan.launchVehicle}\nReadiness date: ${activeMission.launchPlan.launchReadinessDate}`;
                      const blob = new Blob([text], { type: 'application/pdf' });
                      const link = document.createElement('a');
                      link.href = URL.createObjectURL(blob);
                      link.download = `${activeMission.missionName}_Design_Plan.pdf`;
                      link.click();
                    }}
                    className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-2 px-3 rounded text-[9px] uppercase transition-all flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Mission PDF
                  </button>
                  <button
                    onClick={() => {
                      const text = `============================================================\nSCHEDULE TIMELINE PDF REPRESENTATION\n============================================================\nMission Name: ${activeMission.missionName}\n\n` + activeMission.schedule.map((s: any) => `${s.time} - ${s.activity} (Fuel Cost: ${s.fuelCost}kg, Power: ${s.powerCost}W)`).join("\n");
                      const blob = new Blob([text], { type: 'application/pdf' });
                      const link = document.createElement('a');
                      link.href = URL.createObjectURL(blob);
                      link.download = `${activeMission.missionName}_Schedule_Timeline.pdf`;
                      link.click();
                    }}
                    className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-2 px-3 rounded text-[9px] uppercase transition-all flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Schedule PDF
                  </button>
                  <button
                    onClick={() => {
                      const text = `============================================================\nENGINEERING SUBSYSTEM REPORT\n============================================================\nSatellite Bus class: ${activeMission.satelliteSpecs.busType}\nADCS control: ${activeMission.satelliteSpecs.adcs}\nPropulsion type: ${activeMission.satelliteSpecs.propulsion}\nCommand Storage (OBC): ${activeMission.satelliteSpecs.obc}\nThermal layout: ${activeMission.satelliteSpecs.thermal}\nAtmosphere density constants: ${activeMission.engineeringAssumptions.atmosphericDensityModel}\nSpecific impulse constant: ${activeMission.engineeringAssumptions.isp}`;
                      const blob = new Blob([text], { type: 'text/plain' });
                      const link = document.createElement('a');
                      link.href = URL.createObjectURL(blob);
                      link.download = `${activeMission.missionName}_Subsystems_Report.txt`;
                      link.click();
                    }}
                    className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-2 px-3 rounded text-[9px] uppercase transition-all flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Engineering Report
                  </button>
                  <button
                    onClick={() => {
                      const text = `============================================================\nFUEL SIZING BUDGET REPORT\n============================================================\nTotal Wet Sizing: ${activeMission.satelliteSpecs.wetMass}kg\nDry structural mass: ${activeMission.satelliteSpecs.dryMass}kg\nAllocated fuel propellant: ${activeMission.satelliteSpecs.propellantMass}kg\nRemaining safety margin: ${activeMission.fuelBudget.totalFuelMargin}kg\n\nAllocations break down:\n- Injection: ${activeMission.fuelBudget.allocations.injection}kg\n- Raising: ${activeMission.fuelBudget.allocations.raising}kg\n- Keeping: ${activeMission.fuelBudget.allocations.keeping}kg\n- Avoidance: ${activeMission.fuelBudget.allocations.avoidance}kg\n- Disposal: ${activeMission.fuelBudget.allocations.disposal}kg`;
                      const blob = new Blob([text], { type: 'text/plain' });
                      const link = document.createElement('a');
                      link.href = URL.createObjectURL(blob);
                      link.download = `${activeMission.missionName}_Fuel_Report.txt`;
                      link.click();
                    }}
                    className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-2 px-3 rounded text-[9px] uppercase transition-all flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Fuel Report
                  </button>
                  <button
                    onClick={() => {
                      const text = `============================================================\nCRITICAL RISKS ASSESSMENT\n============================================================\nOverall Risk Rating Index: ${activeMission.riskAnalysis.overallRiskScore} / 100\n\nHazard catalog:\n` + activeMission.riskAnalysis.risks.map((r: any) => `- Hazard: ${r.risk} (Probability: ${r.prob}, Impact: ${r.impact})\n  Mitigation: ${r.mitigation}`).join("\n\n");
                      const blob = new Blob([text], { type: 'text/plain' });
                      const link = document.createElement('a');
                      link.href = URL.createObjectURL(blob);
                      link.download = `${activeMission.missionName}_Risk_Report.txt`;
                      link.click();
                    }}
                    className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-2 px-3 rounded text-[9px] uppercase transition-all flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Risk Report
                  </button>
                  <button
                    onClick={async () => {
                      const csvHeader = "Time,Activity,FuelCost,PowerCost,GroundStationVisibility\n";
                      const csvRows = activeMission.schedule.map((s: any) => `"${s.time}","${s.activity.replace(/"/g, '""')}",${s.fuelCost},${s.powerCost},"${s.gsVisibility}"`).join("\n");
                      const blob = new Blob([csvHeader + csvRows], { type: 'text/csv' });
                      const link = document.createElement('a');
                      link.href = URL.createObjectURL(blob);
                      link.download = `${activeMission.missionName}_Timeline_Schedule.csv`;
                      link.click();
                    }}
                    className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-2 px-3 rounded text-[9px] uppercase transition-all flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  <button
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(activeMission, null, 2)], { type: 'application/json' });
                      const link = document.createElement('a');
                      link.href = URL.createObjectURL(blob);
                      link.download = `${activeMission.missionName}_Full_Configuration.json`;
                      link.click();
                    }}
                    className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 font-bold p-2 px-3 rounded text-[9px] uppercase transition-all flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export JSON
                  </button>
                </div>
              </section>

            </div>
          )}

          {/* DEFAULT EMPTY STATE PANEL */}
          {!isGenerating && !activeMission && (
            <section className="glass-panel border border-slate-850 bg-[#050714]/40 rounded-xl p-8 flex flex-col items-center justify-center text-center min-h-[350px] font-mono select-none">
              <div className="bg-cyber-blue/10 border border-cyber-blue/30 p-5 rounded-2xl shadow-glow-blue animate-bounce mb-5">
                <Workflow className="w-10 h-10 text-cyber-blue" />
              </div>
              <div className="space-y-2.5 max-w-lg">
                <h3 className="text-xs font-black text-slate-100 uppercase tracking-widest">Flight Operations Standby</h3>
                <p className="text-[11px] text-gray-500 leading-relaxed font-sans uppercase">
                  Describe a mission objective in the top HERO box or click a preset analogue suggestion. The AI scheduler agent will persist a new mission plan revision in MongoDB.
                </p>
              </div>
            </section>
          )}

        </div>

        {/* RIGHT COLUMN: INSIGHTS & READINESS */}
        <aside className="col-span-3 flex flex-col gap-4 select-none">
          
          {/* MISSION INSIGHTS SIDEBAR */}
          <section className="glass-panel border border-slate-850 bg-[#050714]/80 rounded-xl p-3 flex flex-col flex-1 min-h-[220px] overflow-hidden relative">
            <header className="border-b border-slate-900 pb-1.5">
              <span className="text-[9.5px] font-black text-slate-100 uppercase tracking-widest flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyber-blue" />
                Operations Insights &amp; AI
              </span>
            </header>

            <div className="flex-1 overflow-y-auto mt-2 space-y-3.5 text-[9px] pr-1">
              
              {/* Circular health meter */}
              {activeMission && (
                <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-900 text-center space-y-2 select-none">
                  <span className="text-gray-500 block uppercase text-[7.5px] tracking-wider">Mission Safety Status</span>
                  <div className="text-xs font-bold text-cyber-green flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-4.5 h-4.5 text-cyber-green animate-pulse font-mono" />
                    <span>SYSTEM COMPLIANT</span>
                  </div>
                  <p className="text-gray-500 text-[8.5px] font-sans leading-relaxed">
                    SGP4 tracking models indicate all target passages reside outside high-density LEO debris clouds.
                  </p>
                </div>
              )}

              {/* Insights notifications list */}
              <div className="space-y-2.5">
                <span className="text-gray-500 block uppercase text-[7.5px] font-bold">Live Critical Warnings:</span>
                {[
                  { type: 'warning', msg: "Tropospheric attenuation of Ka-Band downlink frames expected during peak weather scintillation." },
                  { type: 'info', msg: "ISRO Master Facility Hassan reported nominal telemetry signal loops (99.8% availability)." },
                  { type: 'success', msg: "15% Fuel Reserve locked. Retrograde deorbit disposal trajectory calculated." }
                ].map((notif, idx) => (
                  <div key={idx} className="flex gap-2 items-start text-[8px] font-sans leading-relaxed text-gray-400">
                    <span className="shrink-0 mt-0.5 font-sans">•</span>
                    <p>{notif.msg}</p>
                  </div>
                ))}
              </div>

            </div>
          </section>

        </aside>

      </div>

      {/* 3. TIMELINE EVENT DETAIL MODAL */}
      <AnimatePresence>
        {selectedEvent && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 font-mono select-none"
            onClick={() => setSelectedEvent(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 10 }}
              className="bg-[#050714] border border-slate-800 p-5 rounded-xl max-w-sm w-full space-y-4 shadow-2xl relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setSelectedEvent(null)}
                className="absolute right-4 top-4 text-gray-500 hover:text-slate-200 text-xs font-mono"
              >
                X
              </button>

              <div className="border-b border-slate-900 pb-2">
                <span className="text-[7.5px] text-cyber-blue uppercase font-bold tracking-widest block">Timeline Task Details</span>
                <h3 className="text-xs font-black text-slate-100 uppercase tracking-wider mt-1">{selectedEvent.activity}</h3>
              </div>

              <div className="space-y-2 text-[9px] text-gray-400">
                <div className="flex justify-between border-b border-slate-950 pb-1">
                  <span className="text-gray-500 uppercase">Window Duration:</span>
                  <strong className="text-slate-200">{selectedEvent.time}</strong>
                </div>
                <div className="flex justify-between border-b border-slate-950 pb-1">
                  <span className="text-gray-500 uppercase">Station Visibility:</span>
                  <strong className="text-cyber-green uppercase">{selectedEvent.gsVisibility}</strong>
                </div>
                <div className="flex justify-between border-b border-slate-950 pb-1">
                  <span className="text-gray-500 uppercase">Delta-V Fuel Cost:</span>
                  <strong className="text-cyber-orange">{selectedEvent.fuelCost > 0 ? `${selectedEvent.fuelCost} kg` : '0 kg (Reaction Wheels)'}</strong>
                </div>
                <div className="flex justify-between border-b border-slate-950 pb-1">
                  <span className="text-gray-500 uppercase">Power Consumption:</span>
                  <strong className={selectedEvent.powerCost > 0 ? "text-cyber-yellow" : "text-cyber-green"}>
                    {selectedEvent.powerCost > 0 ? `${selectedEvent.powerCost} Watts` : `+${Math.abs(selectedEvent.powerCost)} Watts (Solar)`}
                  </strong>
                </div>
              </div>

              <div className="bg-slate-950/80 p-2.5 border border-slate-900 rounded text-[8.5px] text-gray-500 font-sans leading-relaxed">
                <strong>Subsystem Rationale:</strong> Onboard command execution completes autonomously. Overlapping telemetry events are rescheduled during next ground communication visibility loop.
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};
