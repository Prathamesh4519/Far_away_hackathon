import React from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';

export const LoaderSection: React.FC = () => {
  const { scrollYProgress } = useScroll();

  // Spring physics for smooth header movement
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 80,
    damping: 25,
    restDelta: 0.001
  });

  // Map the bottom constraint to slide the flexbox wrapper height to the top
  const headerBottom = useTransform(smoothScroll, [0.2, 0.7], ['0%', '64%'], { clamp: true });
  
  // Map the font scale from large down to a header size
  const titleScale = useTransform(smoothScroll, [0.2, 0.7], [1.0, 0.46], { clamp: true });

  // Fade out laser scan line and scroll prompt as scroll progress increases
  const scanOpacity = useTransform(scrollYProgress, [0.0, 0.22], [0.75, 0.0], { clamp: true });
  const promptOpacity = useTransform(scrollYProgress, [0.0, 0.18], [0.8, 0.0], { clamp: true });

  return (
    <div className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 100 }}>
      {/* 1. Electric-cyan Laser Scan Line */}
      <motion.div
        style={{
          opacity: scanOpacity,
          position: 'fixed',
          left: 0,
          right: 0,
          height: '2px',
          background: 'linear-gradient(90deg, transparent, #00f5ff, transparent)',
          boxShadow: '0 0 12px #00f5ff, 0 0 20px rgba(0, 245, 255, 0.5)',
          zIndex: 105,
        }}
        animate={{ top: ['0%', '100%'] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: 'linear' }}
      />

      {/* 2. CORTEX Heading Center-to-Header Transition */}
      <motion.div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          top: '0%',
          bottom: headerBottom,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 110,
        }}
      >
        <motion.div
          style={{ scale: titleScale }}
          className="flex flex-col items-center justify-center"
        >
          <h1
            style={{
              background: 'linear-gradient(90deg, #ffffff 10%, #00f5ff 60%, #0055ff 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              textShadow: '0 0 20px rgba(0, 245, 255, 0.15)',
              letterSpacing: '0.28em',
            }}
            className="text-6xl md:text-8xl font-black tracking-widest text-center select-none uppercase font-mono leading-none"
          >
            CORTEX
          </h1>
          <motion.span
            style={{
              opacity: useTransform(scrollYProgress, [0.0, 0.25], [1.0, 0.0], { clamp: true }),
              letterSpacing: '0.5em',
            }}
            className="text-[9px] md:text-[11px] text-cyber-blue font-bold tracking-widest uppercase mt-4 select-none font-mono text-center pl-2"
          >
            Tactical Operations System
          </motion.span>
        </motion.div>
      </motion.div>

      {/* 3. Scroll hint prompt */}
      <motion.div
        style={{
          opacity: promptOpacity,
          position: 'fixed',
          bottom: '8%',
          left: 0,
          right: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px',
          zIndex: 102,
        }}
      >
        <span className="text-[9px] tracking-[0.4em] text-slate-400 font-bold uppercase select-none font-mono">
          Scroll to Initialize
        </span>
        
        {/* Animated Chevron Indicator */}
        <div className="relative w-5 h-8 border border-slate-700 rounded-full flex items-start justify-center p-1">
          <motion.div
            style={{ width: '3px', height: '6px', backgroundColor: '#00f5ff', borderRadius: '1.5px' }}
            animate={{ y: [0, 14, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
      </motion.div>
    </div>
  );
};
