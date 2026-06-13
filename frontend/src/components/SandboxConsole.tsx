import React, { useState } from 'react';
import { Terminal, Play, AlertCircle, Send, BarChart2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface SandboxConsoleProps {
  conjunction: any | null;
  onRunWhatIf: (scenario: string) => Promise<any>;
  onSendCommand: (command: string) => Promise<any>;
  whatIfResult: any | null;
  isSimulating: boolean;
  mode?: 'both' | 'whatif' | 'terminal';
}

export const SandboxConsole: React.FC<SandboxConsoleProps> = ({
  conjunction,
  onRunWhatIf,
  onSendCommand,
  whatIfResult,
  isSimulating,
  mode = 'both'
}) => {
  const [command, setCommand] = useState('');
  const [consoleLogs, setConsoleLogs] = useState<Array<{ type: 'input' | 'output' | 'error'; text: string; confidence?: number }>>([
    { type: 'output', text: 'S.A.M.S. Command Terminal v1.4.2 initialized. Ready for operations.' },
    { type: 'output', text: 'Try commands like: "prioritise telemetry pass", "cancel maneuver", "explain schedule".' }
  ]);
  const [isExecutingCommand, setIsExecutingCommand] = useState(false);

  const handleCommandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;

    const userCmd = command;
    setCommand('');
    setConsoleLogs(prev => [...prev, { type: 'input', text: `> ${userCmd}` }]);
    setIsExecutingCommand(true);

    try {
      const result = await onSendCommand(userCmd);
      if (result.success || result.response) {
        setConsoleLogs(prev => [
          ...prev,
          {
            type: 'output',
            text: result.response,
            confidence: result.confidence
          }
        ]);
      } else {
        setConsoleLogs(prev => [...prev, { type: 'error', text: 'Command unrecognized or execution failed.' }]);
      }
    } catch (err) {
      setConsoleLogs(prev => [...prev, { type: 'error', text: 'Server communication failure.' }]);
    } finally {
      setIsExecutingCommand(false);
    }
  };

  const handleRunSimulation = () => {
    if (!conjunction) return;
    onRunWhatIf("Zero-Action Collision Track");
  };

  const renderWhatIf = () => (
    <div className="glass-panel rounded-xl border border-slate-800/80 p-4 flex flex-col justify-between h-full">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-cyber-blue" />
            <h3 className="text-xs font-semibold text-slate-200 tracking-wider">WHAT-IF SIMULATION SANDBOX</h3>
          </div>
          <span className="text-[10px] text-gray-500">72-HOUR CASCADE MODEL</span>
        </div>

        {!conjunction ? (
          <div className="h-44 flex flex-col items-center justify-center text-center text-slate-500 py-4">
            <AlertCircle className="w-8 h-8 mb-2 text-slate-600" />
            <p>No active conjunction threat to simulate.</p>
            <p className="text-[10px] mt-1">First load or trigger a Conjunction Alert.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-slate-900/40 p-2.5 rounded border border-slate-800/40">
              <div>
                <div className="text-[10px] text-gray-400">ACTIVE THREAT TARGET</div>
                <div className="text-slate-200 font-semibold mt-0.5">STARLINK-32012 / HUBBLE Conjunction</div>
              </div>
              <button
                onClick={handleRunSimulation}
                disabled={isSimulating}
                className="flex items-center gap-1.5 bg-cyber-red/20 text-cyber-red border border-cyber-red/30 hover:bg-cyber-red/35 px-3 py-1.5 rounded transition-all duration-300 font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                {isSimulating ? 'PROPAGATING...' : 'RUN NO-BURN FORK'}
              </button>
            </div>

            {/* Simulation Result display */}
            <AnimatePresence mode="wait">
              {whatIfResult && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {/* Debris cascade meter & Risk Timeline */}
                  <div className="grid grid-cols-5 gap-3">
                    {/* Gauge */}
                    <div className="col-span-2 bg-[#ff0055]/5 border border-[#ff0055]/20 p-2.5 rounded flex flex-col justify-center items-center text-center">
                      <span className="text-[9px] text-gray-400">DEBRIS CASCADE</span>
                      <span className="text-xl font-black text-cyber-red mt-1 animate-pulse">
                        {whatIfResult.debris_probability}%
                      </span>
                      <span className="text-[8px] text-cyber-red/80 mt-0.5 tracking-tighter">CATACLYSMIC PROB</span>
                    </div>

                    {/* SVG Bar Chart */}
                    <div className="col-span-3 bg-slate-900/50 border border-slate-800/60 p-2 rounded flex flex-col justify-between">
                      <span className="text-[9px] text-gray-400 mb-1">COLLISION RISK PATH</span>
                      <div className="flex items-end justify-between h-12 px-1">
                        {whatIfResult.risk_timeline.map((point: any, idx: number) => {
                          const height = Math.round(point.risk * 100);
                          return (
                            <div key={idx} className="flex flex-col items-center gap-0.5 w-full">
                              <div className="text-[7px] text-gray-500 scale-90">{point.risk.toFixed(2)}</div>
                              <div
                                className={`w-3.5 rounded-t-sm transition-all duration-1000 ${
                                  point.time.includes("closest")
                                    ? 'bg-cyber-red shadow-[0_0_8px_#ff0055]'
                                    : point.risk > 0.05
                                    ? 'bg-cyber-orange'
                                    : 'bg-cyber-blue'
                                }`}
                                style={{ height: `${Math.max(4, Math.min(48, height * 48)) }px` }}
                              />
                              <span className="text-[7px] text-gray-500 scale-75 mt-0.5">{point.time}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Recommendation box */}
                  <div className="p-2.5 bg-slate-950/60 border border-slate-800 rounded text-[10px] text-gray-400 leading-relaxed font-sans">
                    <div className="text-cyber-red font-semibold mb-1 flex items-center gap-1 font-mono uppercase tracking-wider">
                      <AlertCircle className="w-3.5 h-3.5" />
                      CASCADE PROJECTION ANALYSIS
                    </div>
                    {whatIfResult.recommendation}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );

  const renderTerminal = () => (
    <div className="glass-panel rounded-xl border border-slate-800/80 p-4 flex flex-col justify-between h-full">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-cyber-blue" />
            <h3 className="text-xs font-semibold text-slate-200 tracking-wider">OPERATIONAL COMMAND TERMINAL</h3>
          </div>
          <span className="text-[10px] text-gray-500">NL COMMAND PARSER</span>
        </div>

        {/* Console feed */}
        <div className="bg-slate-950/65 border border-slate-800/80 rounded p-3 h-32 overflow-y-auto font-mono text-[10px] text-gray-300 space-y-2">
          {consoleLogs.map((log, index) => (
            <div key={index}>
              <span
                className={
                  log.type === 'input'
                    ? 'text-gray-400'
                    : log.type === 'error'
                    ? 'text-cyber-red'
                    : 'text-cyber-blue'
                }
              >
                {log.text}
              </span>
              {log.confidence !== undefined && (
                <span className="text-gray-500 ml-2 scale-90 inline-block font-sans">
                  [CONFIDENCE: {(log.confidence * 100).toFixed(0)}%]
                </span>
              )}
            </div>
          ))}
          {isExecutingCommand && (
            <div className="text-cyber-yellow animate-pulse">Running semantic parsing...</div>
          )}
        </div>
      </div>

      {/* Input box */}
      <form onSubmit={handleCommandSubmit} className="flex gap-2 mt-3 pt-2">
        <input
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          disabled={isExecutingCommand}
          placeholder="Type operations command (e.g. prioritize ocean scan)..."
          className="flex-1 bg-slate-900 border border-slate-850 hover:border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2 px-3 placeholder-slate-600 focus:shadow-glow-blue transition-all duration-300 font-mono text-xs"
        />
        <button
          type="submit"
          disabled={isExecutingCommand}
          className="bg-cyber-blue/20 hover:bg-cyber-blue/35 text-cyber-blue border border-cyber-blue/35 px-4 rounded transition-all duration-300 flex items-center justify-center"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );

  if (mode === 'whatif') {
    return <div className="font-mono text-xs h-full">{renderWhatIf()}</div>;
  }
  if (mode === 'terminal') {
    return <div className="font-mono text-xs h-full">{renderTerminal()}</div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs h-full">
      {renderWhatIf()}
      {renderTerminal()}
    </div>
  );
};
