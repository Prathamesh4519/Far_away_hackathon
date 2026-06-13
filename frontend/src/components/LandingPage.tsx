import React from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Satellite, Cpu, ArrowUpRight, Camera, BarChart2, Zap, Globe } from 'lucide-react';
import { Canvas } from '@react-three/fiber';
import { SpaceBackground } from './SpaceBackground.tsx';
import { SatelliteScene } from './SatelliteScene.tsx';
import { ScrollController } from './ScrollController.tsx';
import { LoaderSection } from './LoaderSection.tsx';

interface LandingPageProps {
  onNavigate: (page: 'planning' | 'scheduling' | 'cortex' | 'livefeed' | 'dashboard' | 'globalintel') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { scrollYProgress } = useScroll();

  // Map home page opacity and interaction based on scroll progress
  const homeOpacity = useTransform(scrollYProgress, [0.3, 0.75], [0, 1], { clamp: true });
  const homePointerEvents = useTransform(scrollYProgress, (latest) => 
    latest < 0.35 ? 'none' as const : 'auto' as const
  );

  return (
    <div className="relative w-full min-h-[200vh] bg-[#03050a] text-gray-100 font-sans overflow-x-hidden">
      {/* 3D WebGL Background Scene */}
      <div className="fixed inset-0 w-full h-full z-0 bg-[#03050a] pointer-events-none">
        <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
          <SpaceBackground />
          <SatelliteScene />
        </Canvas>
      </div>

      {/* Scroll Progress Bar */}
      <ScrollController />

      {/* Cinematic Loader Overlay */}
      <LoaderSection />

      {/* Home Page Content Wrapper (Fixed overlay that fades in as user scrolls) */}
      <motion.div
        style={{
          opacity: homeOpacity,
          pointerEvents: homePointerEvents,
          position: 'fixed',
          inset: 0,
          zIndex: 20
        }}
        className="flex flex-col justify-between p-6 md:p-8 font-mono select-none"
      >
        {/* Floating Sci-fi HUD Overlays */}
        <div className="flex justify-between items-start w-full pointer-events-none">
          <div>
            <div className="flex items-center gap-2 text-cyber-blue">
              <span className="w-2 h-2 rounded-full bg-cyber-blue animate-pulse" />
              <span className="text-[10px] tracking-widest font-bold">SYSTEM STATUS: LINK STABLE</span>
            </div>
            <h1 className="text-xl md:text-2xl font-black font-sans tracking-wider mt-1 text-slate-100 uppercase">
              Fleet Command Center
            </h1>
          </div>
          <div className="text-right text-[10px] text-slate-400">
            <div>NODE ID: CTX-FC-001</div>
            <div className="text-cyber-green">ONLINE [v1.4.2]</div>
          </div>
        </div>

        {/* Interactive Content (Foreground) */}
        <div className="flex-grow flex flex-col justify-center items-start px-4 md:px-12 lg:px-20 pointer-events-auto w-full">
          {/* 6 Main Navigation Pods - aligned to the left of the screen */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-w-2xl w-full text-left">
            {/* Port 1: Start Mission */}
            <div
              onClick={() => onNavigate('dashboard')}
              className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-blue/50 p-4 rounded-xl flex flex-col justify-between h-34 md:h-38 transition-all duration-500 hover:shadow-glow-blue hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
            >
              <div className="flex justify-between items-start">
                <div className="p-2 bg-cyber-blue/10 border border-cyber-blue/30 rounded-lg text-cyber-blue group-hover:bg-cyber-blue/20 transition-all duration-300">
                  <Zap className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyber-blue group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
              </div>
              <div>
                <span className="text-[8px] font-mono text-cyber-blue tracking-widest block mb-0.5">01 / LINK ESTABLISHMENT</span>
                <h3 className="text-xs md:text-sm font-bold text-slate-100 group-hover:text-cyber-blue tracking-wide transition-colors duration-300">
                  Start Mission
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                  Establish secure operator uplink protocols and launch the flight operations dashboard.
                </p>
              </div>
            </div>

            {/* Port 2: Mission Planner & Scheduler */}
            <div
              onClick={() => onNavigate('planning')}
              className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-blue/50 p-4 rounded-xl flex flex-col justify-between h-34 md:h-38 transition-all duration-500 hover:shadow-glow-blue hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
            >
              <div className="flex justify-between items-start">
                <div className="p-2 bg-cyber-blue/10 border border-cyber-blue/30 rounded-lg text-cyber-blue group-hover:bg-cyber-blue/20 transition-all duration-300">
                  <Satellite className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyber-blue group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
              </div>
              <div>
                <span className="text-[8px] font-mono text-cyber-blue tracking-widest block mb-0.5">02 / MISSION ENGINE</span>
                <h3 className="text-xs md:text-sm font-bold text-slate-100 group-hover:text-cyber-blue tracking-wide transition-colors duration-300">
                  Planner &amp; Scheduler
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                  Transform simple objectives into detailed orbits, payloads, ground segment windows, and dynamic schedules automatically.
                </p>
              </div>
            </div>

            {/* Port 3: Global Intel */}
            <div
              onClick={() => onNavigate('globalintel')}
              className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-emerald-400/50 p-4 rounded-xl flex flex-col justify-between h-34 md:h-38 transition-all duration-500 hover:shadow-[0_0_15px_rgba(16,185,129,0.2)] hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
            >
              <div className="flex justify-between items-start">
                <div className="p-2 bg-emerald-400/10 border border-emerald-400/30 rounded-lg text-emerald-400 group-hover:bg-emerald-400/20 transition-all duration-300">
                  <Globe className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
              </div>
              <div>
                <span className="text-[8px] font-mono text-emerald-400 tracking-widest block mb-0.5">03 / GLOBAL MONITORING</span>
                <h3 className="text-xs md:text-sm font-bold text-slate-100 group-hover:text-emerald-400 tracking-wide transition-colors duration-300">
                  Global Intelligence
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                  Track orbital tracking loops, real-time satellite positions, ground segment links, and international alerts.
                </p>
              </div>
            </div>

            {/* Port 4: Cortex */}
            <div
              onClick={() => onNavigate('cortex')}
              className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-red/50 p-4 rounded-xl flex flex-col justify-between h-34 md:h-38 transition-all duration-500 hover:shadow-glow-red hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
            >
              <div className="flex justify-between items-start">
                <div className="p-2 bg-cyber-red/10 border border-cyber-red/30 rounded-lg text-cyber-red group-hover:bg-cyber-red/20 transition-all duration-300">
                  <Cpu className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyber-red group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
              </div>
              <div>
                <span className="text-[8px] font-mono text-cyber-red tracking-widest block mb-0.5">04 / AI INTELLIGENCE</span>
                <h3 className="text-xs md:text-sm font-bold text-slate-100 group-hover:text-cyber-red tracking-wide transition-colors duration-300">
                  Cortex Intel
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                  Interact with the AI maneuver debate committee, analyze debris cascade sandboxes, and issue command scripts.
                </p>
              </div>
            </div>

            {/* Port 5: Live Feed */}
            <div
              onClick={() => onNavigate('livefeed')}
              className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-blue/50 p-4 rounded-xl flex flex-col justify-between h-34 md:h-38 transition-all duration-500 hover:shadow-glow-blue hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
            >
              <div className="flex justify-between items-start">
                <div className="p-2 bg-cyber-blue/10 border border-cyber-blue/30 rounded-lg text-cyber-blue group-hover:bg-cyber-blue/20 transition-all duration-300">
                  <Camera className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyber-blue group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
              </div>
              <div>
                <span className="text-[8px] font-mono text-cyber-blue tracking-widest block mb-0.5">05 / CAMERA LINK</span>
                <span className="text-xs md:text-sm font-bold text-slate-100 group-hover:text-cyber-blue tracking-wide transition-colors duration-300 block">
                  Live Feed
                </span>
                <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                  Access real-time telemetry details, signal gains, zoom viewport imagery and generate AI spectral scans.
                </p>
              </div>
            </div>

            {/* Port 6: Mission Dashboard */}
            <div
              onClick={() => onNavigate('dashboard')}
              className="group relative cursor-pointer glass-panel border border-slate-800/80 hover:border-cyber-blue/50 p-4 rounded-xl flex flex-col justify-between h-34 md:h-38 transition-all duration-500 hover:shadow-glow-blue hover:-translate-y-1 bg-gradient-to-b from-slate-950/80 to-slate-900/60"
            >
              <div className="flex justify-between items-start">
                <div className="p-2 bg-cyber-blue/10 border border-cyber-blue/30 rounded-lg text-cyber-blue group-hover:bg-cyber-blue/20 transition-all duration-300">
                  <BarChart2 className="w-4 h-4" />
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyber-blue group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-300" />
              </div>
              <div>
                <span className="text-[8px] font-mono text-cyber-blue tracking-widest block mb-0.5">06 / HUD INTERFACE</span>
                <h3 className="text-xs md:text-sm font-bold text-slate-100 group-hover:text-cyber-blue tracking-wide transition-colors duration-300">
                  Mission Control
                </h3>
                <p className="text-[10px] text-gray-400 mt-0.5 leading-relaxed">
                  Monitor unified active orbit counts, delta-V fuel curves, success rates, and live operational audit logs.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom HUD Overlay */}
        <div className="flex justify-between items-end w-full pointer-events-none text-[10px] text-slate-500">
          <div className="max-w-xs leading-relaxed">
            <p>// ORBIT PROJECTION GRID SYSTEM</p>
            <p>// AUTONOMOUS DYNAMIC COLLISION RESOLUTION</p>
          </div>
          <div className="text-right">
            SECURE ACCESS PORT: TS//SCI
          </div>
        </div>
      </motion.div>
    </div>
  );
};
