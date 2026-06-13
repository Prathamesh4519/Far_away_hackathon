import React, { useState, useEffect } from 'react';
import { ShieldAlert, Activity, BarChart2, Cpu, Fuel, CheckCircle, Network } from 'lucide-react';
import io from 'socket.io-client';

const socket = io('http://localhost:5000');

interface DashboardStats {
  satellitesCount: number;
  activeMissionsCount: number;
  conflictsCount: number;
  operationsEfficiency: number;
}

interface AuditLog {
  timestamp: string;
  source: string;
  message: string;
}

export const DashboardModule: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats>({
    satellitesCount: 6,
    activeMissionsCount: 1,
    conflictsCount: 0,
    operationsEfficiency: 100
  });

  const [alerts, setAlerts] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/dashboard');
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAlerts = async () => {
    try {
      const res = await fetch('/api/dashboard/alerts');
      const data = await res.json();
      setAlerts(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await fetch('/api/dashboard/events');
      const data = await res.json();
      setAuditLogs(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchAlerts();
    fetchAuditLogs();

    // Listen to real-time events to push into audit log feed
    socket.on('orbit_update', (data: any) => {
      // Add a periodic debug tick for coordinates
      if (Math.random() < 0.1) {
        pushAuditLog("SYS", `Telemetry footprint broadcast completed for ${data.satellites.length} LEO targets.`);
      }
    });

    socket.on('conjunction_alert', (data: any) => {
      fetchAlerts();
      fetchStats();
      const status = data.status === 'mitigated' ? 'MITIGATED' : 'CRITICAL';
      pushAuditLog("CORTEX", `ALERT: Close approach vector ${data.id} changed status to ${status}.`);
    });

    socket.on('schedule_updated', (data: any) => {
      fetchStats();
      pushAuditLog("SCHED", `Mission schedule updated: Re-ranked ${data.length} constraints windows.`);
    });

    socket.on('fuel_remaining', (data: any) => {
      pushAuditLog(data.satellite_id.toUpperCase(), `Maneuver burn complete. Remaining fuel budget: ${data.fuel_budget.toFixed(1)} m/s.`);
    });

    return () => {
      socket.off('orbit_update');
      socket.off('conjunction_alert');
      socket.off('schedule_updated');
      socket.off('fuel_remaining');
    };
  }, []);

  const pushAuditLog = (source: string, message: string) => {
    const newLog: AuditLog = {
      timestamp: new Date().toISOString(),
      source,
      message
    };
    setAuditLogs(prev => [newLog, ...prev.slice(0, 19)]);
  };

  return (
    <div className="flex-1 p-4 flex flex-col space-y-4 max-w-7xl w-full mx-auto overflow-hidden font-mono text-xs">
      
      {/* 1. Dashboard HUD Grid Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Satellites Online */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[9px] text-gray-500 block uppercase">ONLINE CONSTELLATION</span>
            <div className="text-xl font-black text-cyber-blue glow-text-blue">{stats.satellitesCount} ACTIVE</div>
            <span className="text-[8px] text-gray-500 block">Telemetry links verified</span>
          </div>
          <div className="p-2.5 bg-cyber-blue/10 border border-cyber-blue/30 text-cyber-blue rounded-lg">
            <Network className="w-5 h-5" />
          </div>
        </div>

        {/* Active Plans */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[9px] text-gray-500 block uppercase">ACTIVE MISSIONS</span>
            <div className="text-xl font-black text-slate-100">{stats.activeMissionsCount} RUNNING</div>
            <span className="text-[8px] text-gray-500 block">Target pathways active</span>
          </div>
          <div className="p-2.5 bg-slate-900 border border-slate-800 text-slate-400 rounded-lg">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>

        {/* Active Conjunctions */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[9px] text-gray-500 block uppercase">ACTIVE COGNITIVE WARNINGS</span>
            <div className={`text-xl font-black ${alerts.length > 0 ? 'text-cyber-red glow-text-red animate-pulse' : 'text-cyber-green glow-text-green'}`}>
              {alerts.length} ALARMS
            </div>
            <span className="text-[8px] text-gray-500 block">{alerts.length > 0 ? 'Conjunction path traced' : 'Nominal LEO orbits'}</span>
          </div>
          <div className={`p-2.5 rounded-lg ${alerts.length > 0 ? 'bg-cyber-red/10 border border-cyber-red/30 text-cyber-red' : 'bg-cyber-green/10 border border-cyber-green/30 text-cyber-green'}`}>
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>

        {/* Operational Efficiency */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[9px] text-gray-500 block uppercase">OPERATIONS EFFICIENCY</span>
            <div className="text-xl font-black text-cyber-green glow-text-green">{stats.operationsEfficiency}%</div>
            <span className="text-[8px] text-gray-500 block">Conflict-free time slots</span>
          </div>
          <div className="p-2.5 bg-cyber-green/10 border border-cyber-green/30 text-cyber-green rounded-lg">
            <BarChart2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2. Custom Aerospace Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Chart: Fuel Consumption Depletion (SVG Line Chart) */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between min-h-[200px]">
          <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-3">
            <h4 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1">
              <Fuel className="w-4 h-4 text-cyber-blue" />
              Delta-V Fuel Depletion Curve
            </h4>
            <span className="text-[8px] text-gray-500">PAST 7 DAYS</span>
          </div>
          
          {/* Custom SVG Line Chart */}
          <div className="flex-1 w-full h-32 flex items-center justify-center relative">
            <svg className="w-full h-full" viewBox="0 0 500 100" preserveAspectRatio="none">
              <defs>
                <linearGradient id="fuelGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.25"/>
                  <stop offset="100%" stopColor="#00f0ff" stopOpacity="0"/>
                </linearGradient>
              </defs>
              {/* Background Grid */}
              <line x1="0" y1="20" x2="500" y2="20" stroke="#1e293b" strokeDasharray="3" strokeWidth="0.5"/>
              <line x1="0" y1="50" x2="500" y2="50" stroke="#1e293b" strokeDasharray="3" strokeWidth="0.5"/>
              <line x1="0" y1="80" x2="500" y2="80" stroke="#1e293b" strokeDasharray="3" strokeWidth="0.5"/>

              {/* Area path */}
              <path d="M 0,20 Q 100,25 200,45 T 400,60 L 500,90 L 500,100 L 0,100 Z" fill="url(#fuelGlow)" />
              {/* Line path */}
              <path d="M 0,20 Q 100,25 200,45 T 400,60 L 500,90" fill="none" stroke="#00f0ff" strokeWidth="1.5" className="filter drop-shadow-[0_0_4px_#00f0ff]" />
              
              {/* Dots */}
              <circle cx="0" cy="20" r="3" fill="#00f0ff"/>
              <circle cx="200" cy="45" r="3" fill="#00f0ff"/>
              <circle cx="500" cy="90" r="3" fill="#00f0ff"/>
            </svg>
            <div className="absolute top-2 left-4 text-[8px] text-gray-500">100% Budget</div>
            <div className="absolute bottom-2 left-4 text-[8px] text-gray-500">0% Critical</div>
          </div>
        </div>

        {/* Right Chart: Observation Success rate (SVG Bar Chart) */}
        <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col justify-between min-h-[200px]">
          <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-3">
            <h4 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1">
              <Activity className="w-4 h-4 text-cyber-green" />
              Target Observation Success
            </h4>
            <span className="text-[8px] text-gray-500">BY SAT ID</span>
          </div>

          {/* Custom SVG Bar Chart */}
          <div className="flex-1 w-full h-32 flex items-end justify-around pb-2 relative">
            <div className="absolute left-2.5 top-0 text-[8px] text-gray-500 uppercase h-full flex flex-col justify-between pointer-events-none">
              <span>90%</span>
              <span>60%</span>
              <span>30%</span>
            </div>
            
            {/* Bar 1 */}
            <div className="flex flex-col items-center space-y-1.5 w-1/8">
              <div className="w-4 bg-cyber-blue shadow-[0_0_8px_rgba(0,240,255,0.2)] rounded-t-sm" style={{ height: '70px' }} />
              <span className="text-[8px] text-gray-500">ISS</span>
            </div>

            {/* Bar 2 */}
            <div className="flex flex-col items-center space-y-1.5 w-1/8">
              <div className="w-4 bg-cyber-blue shadow-[0_0_8px_rgba(0,240,255,0.2)] rounded-t-sm" style={{ height: '85px' }} />
              <span className="text-[8px] text-gray-500">SL-32</span>
            </div>

            {/* Bar 3 */}
            <div className="flex flex-col items-center space-y-1.5 w-1/8">
              <div className="w-4 bg-cyber-blue shadow-[0_0_8px_rgba(0,240,255,0.2)] rounded-t-sm" style={{ height: '50px' }} />
              <span className="text-[8px] text-gray-500">HST</span>
            </div>

            {/* Bar 4 */}
            <div className="flex flex-col items-center space-y-1.5 w-1/8">
              <div className="w-4 bg-cyber-blue shadow-[0_0_8px_rgba(0,240,255,0.2)] rounded-t-sm" style={{ height: '90px' }} />
              <span className="text-[8px] text-gray-500">NOAA</span>
            </div>

            {/* Bar 5 */}
            <div className="flex flex-col items-center space-y-1.5 w-1/8">
              <div className="w-4 bg-cyber-blue shadow-[0_0_8px_rgba(0,240,255,0.2)] rounded-t-sm" style={{ height: '78px' }} />
              <span className="text-[8px] text-gray-500">SENT</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Bottom Panel: Live WebSockets Audit Log Feed */}
      <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex-1 flex flex-col min-h-[220px] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
          <h4 className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
            <Cpu className="w-4 h-4 text-cyber-blue" />
            Live Constellation Operation Audit Logs
          </h4>
          <span className="flex items-center gap-1 text-[9px] text-cyber-green animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-cyber-green" />
            TELEMETRY LINK ACTIVE
          </span>
        </div>

        {/* Audit Feed */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
          {auditLogs.length === 0 ? (
            <p className="text-slate-600 italic py-6 text-center">Awaiting socket transmission feeds...</p>
          ) : (
            auditLogs.map((log, i) => (
              <div key={i} className="flex justify-between items-start gap-4 p-2 bg-slate-900/30 border border-slate-850 rounded hover:border-slate-800 transition-all duration-300 font-mono text-[10px]">
                <div className="flex items-start gap-2.5">
                  <span className="text-gray-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                  <span className={`font-bold uppercase px-1 rounded ${
                    log.source === 'CORTEX'
                      ? 'text-cyber-red bg-cyber-red/10 border border-cyber-red/20'
                      : log.source === 'SCHED'
                      ? 'text-cyber-blue bg-cyber-blue/10 border border-cyber-blue/20'
                      : 'text-gray-400 bg-slate-800/40 border border-slate-800'
                  }`}>
                    {log.source}
                  </span>
                  <span className="text-slate-300">{log.message}</span>
                </div>
                <span className="text-slate-600 text-[8px] select-none">RESOLVED</span>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
};
