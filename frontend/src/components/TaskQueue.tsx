import React from 'react';
import { Calendar, AlertTriangle, CheckCircle, Fuel, Sparkles, Clock } from 'lucide-react';

interface Task {
  id: string;
  satellite_id: string;
  task_name: string;
  window_start: number;
  window_end: number;
  priority: number;
  fuel_cost: number;
  status: string;
}

interface Satellite {
  id: string;
  name: string;
  fuel_budget: number;
}

interface TaskQueueProps {
  tasks: Task[];
  satellites: Satellite[];
}

export const TaskQueue: React.FC<TaskQueueProps> = ({ tasks, satellites }) => {
  
  // Helper to find satellite name
  const getSatName = (id: string) => {
    return satellites.find(s => s.id === id)?.name || id;
  };

  // Helper to render priority bars
  const renderPriority = (p: number) => {
    const total = 5;
    return (
      <div className="flex gap-0.5 items-center">
        {Array.from({ length: total }).map((_, i) => (
          <span
            key={i}
            className={`w-1 h-3 rounded-sm ${
              i < p
                ? p === 10
                  ? 'bg-cyber-red shadow-[0_0_6px_#ff0055]'
                  : p >= 4
                  ? 'bg-cyber-orange'
                  : 'bg-cyber-blue'
                : 'bg-slate-700'
            }`}
          />
        ))}
      </div>
    );
  };

  // Helper to render status badges
  const renderStatus = (status: string) => {
    switch (status) {
      case 'scheduled':
        return (
          <span className="flex items-center gap-1 text-[10px] text-cyber-green bg-cyber-green/5 border border-cyber-green/20 px-2 py-0.5 rounded font-mono">
            <CheckCircle className="w-3 h-3" />
            SCHEDULED
          </span>
        );
      case 'conflict':
        return (
          <span className="flex items-center gap-1 text-[10px] text-cyber-yellow bg-cyber-yellow/5 border border-cyber-yellow/20 px-2 py-0.5 rounded font-mono">
            <AlertTriangle className="w-3 h-3" />
            CONFLICT (DEFERRED)
          </span>
        );
      case 'insufficient_fuel':
        return (
          <span className="flex items-center gap-1 text-[10px] text-cyber-red bg-cyber-red/5 border border-cyber-red/20 px-2 py-0.5 rounded font-mono">
            <Fuel className="w-3 h-3" />
            INSUFFICIENT FUEL
          </span>
        );
      default:
        return (
          <span className="text-[10px] text-gray-400 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded font-mono">
            {status.toUpperCase()}
          </span>
        );
    }
  };

  return (
    <div className="glass-panel rounded-xl border border-slate-800/80 p-4 font-mono h-full flex flex-col">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4.5 h-4.5 text-cyber-blue" />
          <h3 className="text-xs font-semibold text-slate-200 tracking-wider">MISSION CONTROL SCHEDULER QUEUE</h3>
        </div>
        <div className="text-[10px] text-gray-500">SORT ORDER: PRIORITY &gt; WINDOW_START</div>
      </div>

      {/* Main Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-4 overflow-hidden min-h-0">
        
        {/* Left Column: Satellites Fuel Budgets */}
        <div className="col-span-1 border-r border-slate-800/50 pr-4 flex flex-col space-y-3.5 overflow-y-auto">
          <div className="text-[10px] font-semibold text-gray-400 tracking-wider mb-1 flex items-center gap-1.5">
            <Fuel className="w-3 h-3 text-cyber-blue" />
            PROPULSION FUEL BUDGETS
          </div>

          {satellites.map(sat => {
            const maxFuel = 450; // Reference max budget
            const percent = (sat.fuel_budget / maxFuel) * 100;
            const isCritical = sat.fuel_budget < 100;

            return (
              <div key={sat.id} className="bg-slate-900/40 p-2.5 rounded border border-slate-800/40">
                <div className="flex justify-between items-center text-[10px] mb-1.5">
                  <span className="text-gray-300 font-semibold">{sat.name}</span>
                  <span className={isCritical ? 'text-cyber-red font-bold animate-pulse' : 'text-cyber-blue'}>
                    {sat.fuel_budget.toFixed(1)} m/s
                  </span>
                </div>
                {/* Fuel gauge bar */}
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-1000 ${
                      isCritical
                        ? 'bg-cyber-red shadow-[0_0_6px_#ff0055]'
                        : 'bg-gradient-to-r from-cyber-blue to-emerald-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: Task Queue Rows */}
        <div className="col-span-1 lg:col-span-3 flex flex-col overflow-y-auto pr-1">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-gray-500 border-b border-slate-800 text-[10px] uppercase">
                  <th className="pb-2 font-medium">Task / Operation</th>
                  <th className="pb-2 font-medium">Satellite</th>
                  <th className="pb-2 font-medium">Window (T+)</th>
                  <th className="pb-2 font-medium text-center">Priority</th>
                  <th className="pb-2 font-medium text-center">Fuel Cost</th>
                  <th className="pb-2 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/30">
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-gray-500 font-sans">
                      No active operational tasks in current planning horizon.
                    </td>
                  </tr>
                ) : (
                  tasks.map((task) => {
                    const isManeuver = task.task_name.includes("Maneuver") || task.task_name.includes("CAM");
                    const isConflict = task.status === 'conflict' || task.status === 'insufficient_fuel';

                    return (
                      <tr
                        key={task.id}
                        className={`hover:bg-slate-900/20 transition-colors ${
                          isConflict ? 'opacity-40' : ''
                        } ${isManeuver ? 'bg-cyber-red/5' : ''}`}
                      >
                        <td className="py-2.5 pr-2 font-semibold">
                          <div className="flex items-center gap-1.5">
                            {isManeuver ? (
                              <Sparkles className="w-3.5 h-3.5 text-cyber-red animate-pulse" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-slate-500" />
                            )}
                            <span className={isManeuver ? 'text-cyber-red' : 'text-slate-200'}>
                              {task.task_name}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 text-gray-400">{getSatName(task.satellite_id)}</td>
                        <td className="py-2.5 text-gray-400">
                          {task.window_start}h - {task.window_end}h
                        </td>
                        <td className="py-2.5 flex justify-center">{renderPriority(isManeuver ? 10 : task.priority)}</td>
                        <td className="py-2.5 text-center text-gray-300">
                          {task.fuel_cost > 0 ? `${task.fuel_cost} m/s` : '0'}
                        </td>
                        <td className="py-2.5 text-right">{renderStatus(task.status)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
};
