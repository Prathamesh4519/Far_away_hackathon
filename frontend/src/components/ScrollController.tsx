import React, { useEffect } from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';
import { scrollState } from '../utils/scrollState.ts';

export const ScrollController: React.FC = () => {
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    // Sync framer-motion scroll progress with our WebGL scrollState target
    const unsubscribe = scrollYProgress.on('change', (latest) => {
      scrollState.target = latest;
    });
    return () => unsubscribe();
  }, [scrollYProgress]);

  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  return (
    <motion.div
      style={{
        scaleX,
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '3px',
        background: 'linear-gradient(90deg, #0055ff, #00f5ff)',
        transformOrigin: '0%',
        zIndex: 9999,
        boxShadow: '0 0 10px rgba(0, 245, 255, 0.8)'
      }}
    />
  );
};
