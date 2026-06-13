import React, { useState } from 'react';
import {
  Clock,
  Fuel,
  PlusCircle,
  AlertTriangle,
  Trash2,
  ListOrdered
} from 'lucide-react';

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

interface SchedulingModuleProps {
  tasks: Task[];
  satellites: Satellite[];
  onAddTask: (task: Omit<Task, 'id' | 'status'>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onRerankTasks: () => Promise<void>;
}

export const SchedulingModule: React.FC<SchedulingModuleProps> = ({
  tasks,
  satellites,
  onAddTask,
  onDeleteTask,
  onRerankTasks
}) => {
  // Form state
  const [taskName, setTaskName] = useState('');
  const [selectedSatId, setSelectedSatId] = useState(satellites[0]?.id || '');
  const [startHour, setStartHour] = useState('2');
  const [endHour, setEndHour] = useState('5');
  const [priority, setPriority] = useState('3');
  const [fuelCost, setFuelCost] = useState('0');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Handle scheduling submit
  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!taskName || !selectedSatId) {
      setErrorMsg('Task name and target satellite are required.');
      return;
    }
    const start = Number(startHour);
    const end = Number(endHour);
    if (start >= end) {
      setErrorMsg('Start hour must be strictly before end hour.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddTask({
        satellite_id: selectedSatId,
        task_name: taskName,
        window_start: start,
        window_end: end,
        priority: Number(priority),
        fuel_cost: Number(fuelCost)
      });
      setTaskName('');
      setFuelCost('0');
    } catch (err) {
      setErrorMsg('Failed to schedule operation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getSatName = (id: string) => {
    return satellites.find(s => s.id === id)?.name || id;
  };

  const renderPriority = (p: number) => {
    return (
      <div className="flex gap-0.5 items-center justify-center">
        {Array.from({ length: 5 }).map((_, i) => (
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

  // Build horizontal Gantt timeline grid
  // Grid range: Hour 0 to Hour 18
  const HOURS_COUNT = 18;
  const hoursArray = Array.from({ length: HOURS_COUNT }).map((_, i) => i);

  return (
    <div className="flex-1 p-4 grid grid-cols-1 xl:grid-cols-5 gap-6 max-w-7xl w-full mx-auto overflow-hidden">
      
      {/* Left Column: Fuel and Launch Slots Config (col-span-2) */}
      <div className="xl:col-span-2 flex flex-col space-y-6 h-full overflow-y-auto pr-1">
        
        {/* Propulsion Fuel Budgets */}
        <div className="glass-panel rounded-xl border border-slate-800/80 p-4 font-mono">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Fuel className="w-4 h-4 text-cyber-blue" />
              <h3 className="text-xs font-semibold text-slate-200 tracking-wider">PROPULSION FUEL BUDGETS</h3>
            </div>
            <span className="text-[10px] text-gray-500">REAL-TIME INJECTORS</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {satellites.map(sat => {
              const maxFuel = 450;
              const percent = (sat.fuel_budget / maxFuel) * 100;
              const isCritical = sat.fuel_budget < 100;

              return (
                <div key={sat.id} className="bg-slate-900/40 p-3 rounded-lg border border-slate-850">
                  <div className="flex justify-between items-center text-[10px] mb-1.5">
                    <span className="text-gray-300 font-bold">{sat.name}</span>
                    <span className={isCritical ? 'text-cyber-red font-bold animate-pulse' : 'text-cyber-blue'}>
                      {sat.fuel_budget.toFixed(1)} m/s
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ${
                        isCritical
                          ? 'bg-cyber-red shadow-[0_0_8px_#ff0055]'
                          : 'bg-gradient-to-r from-cyber-blue to-emerald-400'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Schedule Launch Event Form */}
        <div className="glass-panel rounded-xl border border-slate-800/80 p-4 font-mono">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3 mb-4">
            <PlusCircle className="w-4 h-4 text-cyber-blue" />
            <h3 className="text-xs font-semibold text-slate-200 tracking-wider">SCHEDULE NEW OPERATION Burn</h3>
          </div>

          {errorMsg && (
            <div className="mb-4 p-2 bg-cyber-red/10 border border-cyber-red/20 text-cyber-red text-[10px] rounded flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleScheduleSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block text-[9px] text-gray-500 uppercase mb-1">Operation / Task Name</label>
              <input
                type="text"
                value={taskName}
                onChange={(e) => setTaskName(e.target.value)}
                placeholder="e.g. Atmosphere Density Science Scan"
                className="w-full bg-slate-900 border border-slate-850 hover:border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2 text-xs transition-all duration-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] text-gray-500 uppercase mb-1">Target Satellite</label>
                <select
                  value={selectedSatId}
                  onChange={(e) => setSelectedSatId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-850 focus:border-cyber-blue outline-none text-slate-200 rounded p-2 text-xs transition-all duration-300"
                >
                  {satellites.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[9px] text-gray-500 uppercase mb-1">Priority (1-5)</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-850 focus:border-cyber-blue outline-none text-slate-200 rounded p-2 text-xs transition-all duration-300"
                >
                  <option value="1">1 (Routine)</option>
                  <option value="2">2 (Secondary)</option>
                  <option value="3">3 (Normal)</option>
                  <option value="4">4 (High Priority)</option>
                  <option value="5">5 (Critical Mission)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[9px] text-gray-500 uppercase mb-1">Start (T+ Hour)</label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  value={startHour}
                  onChange={(e) => setStartHour(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-850 hover:border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2 text-xs transition-all duration-300"
                />
              </div>
              <div>
                <label className="block text-[9px] text-gray-500 uppercase mb-1">End (T+ Hour)</label>
                <input
                  type="number"
                  min="0"
                  max="24"
                  value={endHour}
                  onChange={(e) => setEndHour(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-850 hover:border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2 text-xs transition-all duration-300"
                />
              </div>
              <div>
                <label className="block text-[9px] text-gray-500 uppercase mb-1">Fuel Cost (m/s)</label>
                <input
                  type="number"
                  min="0"
                  value={fuelCost}
                  onChange={(e) => setFuelCost(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-850 hover:border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2 text-xs transition-all duration-300"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 flex items-center justify-center gap-1.5 bg-cyber-blue text-slate-950 font-bold p-2.5 rounded hover:bg-cyber-blue/80 transition-all duration-300 uppercase tracking-widest text-[9px] shadow-glow-blue"
              >
                Schedule Task
              </button>
              <button
                type="button"
                onClick={onRerankTasks}
                className="flex items-center gap-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 p-2 px-3 rounded text-[9px] text-gray-400 font-bold"
              >
                <ListOrdered className="w-3.5 h-3.5 text-cyber-blue" />
                RERANK QUEUE
              </button>
            </div>
          </form>
        </div>

      </div>

      {/* Right Column: Interactive Gantt + Operations Table (col-span-3) */}
      <div className="xl:col-span-3 flex flex-col space-y-6 h-full overflow-hidden">
        
        {/* Interactive Gantt Timeline */}
        <div className="glass-panel rounded-xl border border-slate-800/80 p-4 font-mono flex-1 flex flex-col overflow-hidden min-h-[300px]">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4.5 h-4.5 text-cyber-blue" />
              <h3 className="text-xs font-semibold text-slate-200 tracking-wider">LEO MISSION OPERATION GANNT</h3>
            </div>
            <div className="text-[9px] text-gray-500">24-HOUR HORIZON PREDICTIVE GRID</div>
          </div>

          {/* Gantt Matrix Chart */}
          <div className="flex-1 overflow-x-auto overflow-y-auto min-h-0 pr-1">
            <div className="min-w-[550px] space-y-3.5 select-none">
              
              {/* Timeline Header Row */}
              <div className="grid grid-cols-12 border-b border-slate-800/40 pb-2 text-[9px] text-slate-500 font-bold text-center">
                <div className="col-span-3 text-left pl-2">SATELLITE</div>
                <div className="col-span-9 grid grid-cols-18 gap-0.5">
                  {hoursArray.map(h => (
                    <div key={h}>{h}h</div>
                  ))}
                </div>
              </div>

              {/* Rows */}
              {satellites.map(sat => {
                const satTasks = tasks.filter(t => t.satellite_id === sat.id);

                return (
                  <div key={sat.id} className="grid grid-cols-12 items-center py-2.5 border-b border-slate-800/10 last:border-b-0 hover:bg-slate-900/10 transition-colors">
                    <div className="col-span-3 text-xs font-extrabold text-slate-300 pl-2">
                      {sat.name}
                    </div>

                    <div className="col-span-9 grid grid-cols-18 gap-0.5 h-7 relative bg-slate-900/20 rounded border border-slate-850/40">
                      {/* Hours dividers */}
                      {hoursArray.map(h => (
                        <div key={h} className="border-r border-slate-850/30 h-full last:border-0" />
                      ))}

                      {/* Render scheduled tasks onto absolute bar wrappers */}
                      {satTasks.map(task => {
                        const start = Math.max(0, task.window_start);
                        const end = Math.min(HOURS_COUNT, task.window_end);
                        if (start >= HOURS_COUNT) return null;

                        const span = end - start;
                        const isManeuver = task.task_name.includes("Maneuver") || task.task_name.includes("CAM");
                        const isConflict = task.status === 'conflict' || task.status === 'insufficient_fuel';

                        // Calculate grid percentages
                        const leftPct = (start / HOURS_COUNT) * 100;
                        const widthPct = (span / HOURS_COUNT) * 100;

                        let colorClass = 'bg-cyber-blue/25 border-cyber-blue text-cyber-blue';
                        if (isManeuver) colorClass = 'bg-cyber-red/30 border-cyber-red text-cyber-red shadow-[0_0_6px_rgba(255,0,85,0.2)] animate-pulse-slow';
                        if (isConflict) colorClass = 'bg-cyber-yellow/10 border-dashed border-cyber-yellow/40 text-cyber-yellow/60 opacity-60';

                        return (
                          <div
                            key={task.id}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            className={`absolute top-1 bottom-1 border rounded px-1 flex items-center justify-center overflow-hidden transition-all duration-500 cursor-help ${colorClass}`}
                            title={`${task.task_name} (${task.window_start}h - ${task.window_end}h)`}
                          >
                            <span className="text-[8px] font-sans truncate tracking-tighter">
                              {task.task_name}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

            </div>
          </div>
        </div>

        {/* Detailed Operations Log list */}
        <div className="glass-panel rounded-xl border border-slate-800/80 p-4 font-mono h-[220px] overflow-hidden flex flex-col">
          <div className="text-[10px] font-semibold text-gray-400 border-b border-slate-800 pb-2 mb-2 uppercase flex justify-between">
            <span>OPERATIONAL TASKS CATALOG LOG</span>
            <span className="text-gray-600">CLICK TRASH TO REMOVE</span>
          </div>

          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-left text-[10.5px]">
              <thead>
                <tr className="text-gray-500 uppercase text-[9px] border-b border-slate-850">
                  <th className="pb-1.5 font-medium">Task</th>
                  <th className="pb-1.5 font-medium">Satellite</th>
                  <th className="pb-1.5 font-medium">Window</th>
                  <th className="pb-1.5 font-medium text-center">Priority</th>
                  <th className="pb-1.5 font-medium text-center">Fuel</th>
                  <th className="pb-1.5 font-medium text-center">Status</th>
                  <th className="pb-1.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850/40">
                {tasks.map(task => {
                  const isConflict = task.status === 'conflict' || task.status === 'insufficient_fuel';
                  return (
                    <tr key={task.id} className={`hover:bg-slate-900/10 ${isConflict ? 'opacity-50' : ''}`}>
                      <td className="py-2 font-bold text-slate-200 truncate max-w-[150px]">{task.task_name}</td>
                      <td className="py-2 text-gray-400">{getSatName(task.satellite_id)}</td>
                      <td className="py-2 text-gray-400">{task.window_start}h - {task.window_end}h</td>
                      <td className="py-2">{renderPriority(task.task_name.includes("CAM") ? 10 : task.priority)}</td>
                      <td className="py-2 text-center">{task.fuel_cost} m/s</td>
                      <td className="py-2 text-center">
                        <span className={`text-[8.5px] px-1 py-0.5 border rounded uppercase ${
                          task.status === 'scheduled'
                            ? 'text-cyber-green border-cyber-green/20 bg-cyber-green/5'
                            : 'text-cyber-yellow border-cyber-yellow/20 bg-cyber-yellow/5'
                        }`}>
                          {task.status}
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        <button
                          onClick={() => onDeleteTask(task.id)}
                          className="text-gray-500 hover:text-cyber-red p-1 transition-all duration-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>
      
    </div>
  );
};
