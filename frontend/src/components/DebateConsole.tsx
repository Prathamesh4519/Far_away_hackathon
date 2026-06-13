import React, { useEffect, useState } from 'react';
import { Shield, Coins, Satellite, Scale, CheckCircle2, MessageSquare, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Debate {
  id: string;
  conjunction_id: string;
  agent_a_response: string;
  agent_b_response: string;
  agent_c_response: string;
  judge_verdict: string;
  confidence_score: number;
}

interface DebateConsoleProps {
  debate: Debate | null;
  isDebating: boolean;
}

export const DebateConsole: React.FC<DebateConsoleProps> = ({ debate, isDebating }) => {
  const [messages, setMessages] = useState<Array<{ sender: string; text: string; role: string; icon: any; color: string }>>([]);
  const [showVerdict, setShowVerdict] = useState(false);

  // Trigger simulated delayed printouts when a new debate arrives
  useEffect(() => {
    if (!debate) {
      setMessages([]);
      setShowVerdict(false);
      return;
    }

    setShowVerdict(false);
    setMessages([]);

    const fullMessages = [
      {
        sender: "AGENT A: FUEL CONSERVATIVE",
        role: "fuel",
        text: debate.agent_a_response,
        icon: Coins,
        color: "text-cyber-blue border-cyber-blue/20 bg-cyber-blue/5"
      },
      {
        sender: "AGENT B: RISK AVERSE",
        role: "risk",
        text: debate.agent_b_response,
        icon: Shield,
        color: "text-cyber-red border-cyber-red/20 bg-cyber-red/5"
      },
      {
        sender: "AGENT C: MISSION DEPLOYMENT",
        role: "mission",
        text: debate.agent_c_response,
        icon: Satellite,
        color: "text-cyber-orange border-cyber-orange/20 bg-cyber-orange/5"
      }
    ];

    // Stagger printouts
    let timer1 = setTimeout(() => {
      setMessages(prev => [...prev, fullMessages[0]]);
    }, 400);

    let timer2 = setTimeout(() => {
      setMessages(prev => [...prev, fullMessages[1]]);
    }, 1500);

    let timer3 = setTimeout(() => {
      setMessages(prev => [...prev, fullMessages[2]]);
    }, 2600);

    let timer4 = setTimeout(() => {
      setShowVerdict(true);
    }, 3800);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
    };
  }, [debate]);

  return (
    <div className="flex flex-col h-full glass-panel rounded-xl border border-slate-800/80 overflow-hidden font-mono">
      {/* Header */}
      <div className="bg-[#0b0f19]/80 border-b border-slate-800 p-3 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-cyber-blue" />
          <span className="text-xs font-semibold text-slate-200 tracking-wider">AI MANEUVER DEBATE CONSOLE</span>
        </div>
        {isDebating && (
          <span className="text-[10px] text-cyber-yellow animate-pulse flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyber-yellow animate-ping"></span>
            ORCHESTRATING AGENTS...
          </span>
        )}
      </div>

      {/* Screen Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        <AnimatePresence>
          {/* Empty State */}
          {!debate && !isDebating && (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 py-12">
              <AlertCircle className="w-8 h-8 mb-2 text-slate-600" />
              <p>No active debate log loaded.</p>
              <p className="text-[10px] mt-1">Trigger a Conjunction Alert or run Demo Mode to engage AI systems.</p>
            </div>
          )}

          {/* Loading state */}
          {isDebating && messages.length === 0 && (
            <div className="space-y-3">
              <div className="h-6 w-48 bg-slate-800 animate-pulse rounded"></div>
              <div className="h-16 w-full bg-slate-800/50 animate-pulse rounded"></div>
              <div className="h-6 w-36 bg-slate-800 animate-pulse rounded"></div>
              <div className="h-16 w-full bg-slate-800/50 animate-pulse rounded"></div>
            </div>
          )}

          {/* Messages */}
          {messages.map((msg, index) => {
            const Icon = msg.icon;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className={`p-3 rounded border ${msg.color}`}
              >
                <div className="flex items-center gap-2 mb-1.5 font-semibold text-[10px] tracking-wider">
                  <Icon className="w-3.5 h-3.5" />
                  <span>{msg.sender}</span>
                </div>
                <p className="leading-relaxed text-gray-300 font-sans">{msg.text}</p>
              </motion.div>
            );
          })}

          {/* Judge Verdict Box */}
          {showVerdict && debate && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
              className="p-4 rounded border border-cyber-green/30 bg-cyber-green/5 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-cyber-green/20 pb-2">
                <div className="flex items-center gap-2 text-cyber-green font-semibold tracking-wider text-[11px]">
                  <Scale className="w-4 h-4" />
                  <span>JUDGE: MISSION DIRECTORY AI</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-gray-400">CONFIDENCE:</span>
                  <span className="text-cyber-green font-bold">{(debate.confidence_score * 100).toFixed(0)}%</span>
                </div>
              </div>

              <p className="leading-relaxed text-slate-200 font-sans text-xs">
                {debate.judge_verdict}
              </p>

              <div className="flex items-center gap-1 text-[10px] text-cyber-green/80 bg-cyber-green/10 p-1 px-2 rounded w-fit">
                <CheckCircle2 className="w-3 h-3" />
                <span>Verdict Approved - CAM burn plan generated</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
