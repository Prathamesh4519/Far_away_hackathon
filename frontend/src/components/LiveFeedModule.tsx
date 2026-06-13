import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, Eye, AlertCircle, Camera, RefreshCw, ZoomIn, ZoomOut, 
  Activity, ShieldCheck, MapPin, AlertTriangle, CheckCircle, Wifi, Terminal
} from 'lucide-react';
import io from 'socket.io-client';

const socket = io('http://localhost:5000');

interface Satellite {
  id: string;
  satelliteId?: string;
  name: string;
  norad_id: string;
  fuel_budget: number;
  risk_status: string;
  orbitType?: string;
  missionType?: string;
}

interface SatelliteImage {
  satelliteId: string;
  imageUrl: string;
  capturedAt: string;
  location: string;
  imageType: string;
  status: string;
  aiSummary: string;
}

interface LiveFeedModuleProps {
  token: string | null;
}

export const LiveFeedModule: React.FC<LiveFeedModuleProps> = ({ token }) => {
  const [satellites, setSatellites] = useState<Satellite[]>([]);
  const [selectedSatId, setSelectedSatId] = useState<string>('sat-1');
  const [searchQuery, setSearchQuery] = useState('');
  const [latestImage, setLatestImage] = useState<SatelliteImage | null>(null);
  
  // Custom states for telemetry fluctuations
  const [telemetryOffsets, setTelemetryOffsets] = useState({
    battery: 0,
    solar: 0,
    temp: 0,
    alt: 0,
    vel: 0,
    signal: 0,
  });

  // Base telemetry from server
  const [telemetry, setTelemetry] = useState({
    battery: 84,
    altitude: 420,
    velocity: "7.66",
    signal: 95,
    connection: "stable"
  });

  // Zoom and AI status
  const [zoomScale, setZoomScale] = useState(1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);
  
  // Capture Pipeline states
  const [captureStatus, setCaptureStatus] = useState<string | null>(null);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [pipelineStage, setPipelineStage] = useState<number>(-1);

  // Live Terminal Log state
  const [eventLogs, setEventLogs] = useState<string[]>([]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Fetch all satellites
  const fetchSatellites = async () => {
    try {
      const res = await fetch('/api/satellites');
      if (res.ok) {
        const data = await res.json();
        setSatellites(data);
      }
    } catch (err) {
      console.error("Error fetching satellites in LiveFeed:", err);
    }
  };

  // Fetch image snapshot
  const fetchLatestImage = async (satId: string) => {
    try {
      const res = await fetch(`/api/satellites/${satId}/latest-image`);
      if (res.ok) {
        const data = await res.json();
        setLatestImage(data);
      } else {
        setLatestImage(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Fetch telemetry packet
  const fetchTelemetry = async (satId: string) => {
    try {
      const res = await fetch(`/api/satellites/${satId}/telemetry`);
      if (res.ok) {
        const data = await res.json();
        setTelemetry({
          battery: data.battery,
          altitude: data.altitude,
          velocity: data.velocity,
          signal: data.signal,
          connection: data.connection
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  // 1. Centralized updates sync on Mount & Periodically
  useEffect(() => {
    fetchSatellites();

    // Listen to live orbit updates from the propagator
    socket.on('orbit_update', (data: { simTimeSec: number; satellites: Satellite[] }) => {
      if (data.satellites && data.satellites.length > 0) {
        setSatellites(prev => {
          const map = new Map(data.satellites.map(s => [s.id || s.satelliteId, s]));
          return prev.map(s => {
            const updated = map.get(s.id || s.satelliteId);
            return updated ? { ...s, ...updated } : s;
          });
        });
      }
    });

    // Listen to fuel changes
    socket.on('fuel_remaining', (data: { satellite_id: string; fuel_budget: number }) => {
      setSatellites(prev => prev.map(s => {
        if ((s.id || s.satelliteId) === data.satellite_id) {
          return { ...s, fuel_budget: data.fuel_budget };
        }
        return s;
      }));
    });

    // Listen to conjunction threats to auto-select and flag
    socket.on('conjunction_alert', (newConj: any) => {
      // Refresh satellites
      fetchSatellites();

      // If threat is active, append to terminal logs and auto-select
      if (newConj.status === 'active') {
        const timestamp = new Date().toLocaleTimeString();
        setEventLogs(prev => [...prev, 
          `[${timestamp}] ⚠️ CORTEX ALERT: Collision risk detected between ${newConj.satellite_a} & ${newConj.satellite_b}!`,
          `[${timestamp}] ⚠️ Close approach: ${newConj.distance_km} km. Probability: ${(newConj.probability * 100).toFixed(4)}%`
        ]);
        
        // Auto-select if matches either satellite
        if (selectedSatId !== newConj.satellite_a && selectedSatId !== newConj.satellite_b) {
          setSelectedSatId(newConj.satellite_a);
        }
      } else if (newConj.status === 'mitigated') {
        const timestamp = new Date().toLocaleTimeString();
        setEventLogs(prev => [...prev, 
          `[${timestamp}] ✅ CORTEX MITIGATION: Trajectory cleared for conjunction event ${newConj.id}.`
        ]);
      }
    });

    // Clean up
    return () => {
      socket.off('orbit_update');
      socket.off('fuel_remaining');
      socket.off('conjunction_alert');
    };
  }, [selectedSatId]);

  // Sync selected satellite triggers
  useEffect(() => {
    if (selectedSatId) {
      fetchLatestImage(selectedSatId);
      fetchTelemetry(selectedSatId);
      setAnalysisText(null);
      setZoomScale(1);
      setCaptureStatus(null);
      setCaptureProgress(0);
      setPipelineStage(-1);
    }
  }, [selectedSatId]);

  // Capture progress listener
  useEffect(() => {
    socket.on('capture_progress', (data: { satelliteId: string; progress: number; status: string }) => {
      if (data.satelliteId === selectedSatId) {
        setCaptureStatus(data.status);
        setCaptureProgress(data.progress);
        
        // Map progress percentage to pipeline stages
        if (data.progress < 15) setPipelineStage(0); // RAW CAPTURE
        else if (data.progress < 30) setPipelineStage(1); // IMAGE STABILIZATION
        else if (data.progress < 45) setPipelineStage(2); // NOISE REDUCTION
        else if (data.progress < 60) setPipelineStage(3); // SPECTRAL ANALYSIS
        else if (data.progress < 75) setPipelineStage(4); // OBJECT DETECTION
        else setPipelineStage(5); // THREAT CLASSIFICATION
      }
    });

    socket.on('capture_complete', (newImg: SatelliteImage) => {
      if (newImg.satelliteId === selectedSatId) {
        setPipelineStage(6); // MISSION READY FEED
        setCaptureProgress(100);
        
        setTimeout(() => {
          setLatestImage(newImg);
          setCaptureStatus(null);
          setCaptureProgress(0);
          setPipelineStage(-1);
        }, 1000);

        const timestamp = new Date().toLocaleTimeString();
        setEventLogs(prev => [...prev, `[${timestamp}] 📷 Telemetry snapshot resolved successfully for ${selectedSatId.toUpperCase()}`]);
      }
    });

    return () => {
      socket.off('capture_progress');
      socket.off('capture_complete');
    };
  }, [selectedSatId]);

  // Terminal scroll handler
  useEffect(() => {
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [eventLogs]);

  // Telemetry fluctuations simulator
  useEffect(() => {
    const interval = setInterval(() => {
      setTelemetryOffsets(() => ({
        battery: Math.sin(Date.now() * 0.001) * 0.3,
        solar: (Math.random() - 0.5) * 20,
        temp: (Math.random() - 0.5) * 0.5,
        alt: Math.sin(Date.now() * 0.0002) * 1.2,
        vel: (Math.random() - 0.5) * 0.003,
        signal: (Math.random() - 0.5) * 0.6
      }));
    }, 1200);
    return () => clearInterval(interval);
  }, []);

  // Event stream logs builder
  useEffect(() => {
    const initialLogs = [
      `[${new Date(Date.now() - 300000).toLocaleTimeString()}] System initializing: Live Feed Module Online`,
      `[${new Date(Date.now() - 240000).toLocaleTimeString()}] Secure operator link established on Port 5000`,
      `[${new Date(Date.now() - 180000).toLocaleTimeString()}] Telemetry packets resolved for constellation`,
      `[${new Date(Date.now() - 120000).toLocaleTimeString()}] AI Spectral Pipeline standby`,
      `[${new Date(Date.now() - 60000).toLocaleTimeString()}] Awaiting telemetry snap commands`
    ];
    setEventLogs(initialLogs);

    const logsList = [
      "Telemetry packet received successfully.",
      "Carrier signal lock verified nominal.",
      "Attitude control system checked.",
      "Downlink transfer band optimized to L-Band.",
      "Payload CCD sensor core temp: -42°C.",
      "L-Band antenna footprint sweep complete.",
      "OBC flight computer telemetry echo verified.",
      "Solar array panel articulation aligned.",
      "Battery charge state delta: +0.02%.",
      "GPS triangulation locked on 8 nodes."
    ];

    const randomLogInterval = setInterval(() => {
      const randomMsg = logsList[Math.floor(Math.random() * logsList.length)];
      const ts = new Date().toLocaleTimeString();
      setEventLogs(prev => [...prev.slice(-30), `[${ts}] ${randomMsg}`]);
    }, 5000);

    return () => clearInterval(randomLogInterval);
  }, []);

  // Satellite profiles lookup helper
  const satMetadata = useMemo(() => {
    const list = satellites;
    const metadataMap: Record<string, any> = {};
    
    list.forEach(sat => {
      const id = sat.id || sat.satelliteId || 'sat-1';
      let threatLevel = "LOW";
      let statusText = "SAFE";
      let health = 100;

      if (sat.risk_status === 'critical') {
        threatLevel = "CRITICAL";
        statusText = "THREAT DETECTED";
        health = 68;
      } else if (sat.risk_status === 'mitigated') {
        threatLevel = "MONITORING";
        statusText = "MANEUVERING";
        health = 92;
      }

      let org = "NASA / ESA";
      let orbit = "LEO (Low Earth)";
      let type = "Earth Observation";

      if (id === 'sat-1') {
        org = "NASA / ESA / JAXA";
        orbit = "LEO (Low Earth)";
        type = "Space Station";
        health = sat.risk_status === 'critical' ? 68 : 98;
      } else if (id === 'sat-2') {
        org = "SPACEX";
        orbit = "LEO (Constellation)";
        type = "Communication";
        health = sat.risk_status === 'critical' ? 64 : 95;
      } else if (id === 'sat-3') {
        org = "NASA / STSCI";
        orbit = "LEO (Astronomical)";
        type = "Space Telescope";
        health = sat.risk_status === 'critical' ? 70 : 91;
      } else if (id === 'sat-4') {
        org = "NOAA";
        orbit = "SSO (Sun-Synch)";
        type = "Weather Scanner";
        health = sat.risk_status === 'critical' ? 62 : 89;
      } else if (id === 'sat-5') {
        org = "ESA / COPERNICUS";
        orbit = "SSO (Polar)";
        type = "Earth Observation";
        health = sat.risk_status === 'critical' ? 72 : 97;
      } else {
        org = "COMMERCIAL COMSAT";
        orbit = "GEO (Geostationary)";
        type = "Telecommunications";
        health = sat.risk_status === 'critical' ? 65 : 93;
      }

      metadataMap[id] = { org, orbit, type, health, state: statusText, threatLevel };
    });

    return metadataMap;
  }, [satellites]);

  // Selected satellite object & meta
  const selectedSat = satellites.find(s => (s.id || s.satelliteId) === selectedSatId);
  const selectedMeta = satMetadata[selectedSatId] || {
    org: "NASA / ESA",
    orbit: "LEO (Low Earth)",
    type: "Earth Observation",
    health: 98,
    state: "SAFE",
    threatLevel: "LOW"
  };

  // Trigger snapshot capture via API
  const handleRequestCapture = async () => {
    if (!token) return;
    try {
      setCaptureStatus("Queuing command script...");
      setCaptureProgress(5);
      setPipelineStage(0);
      await fetch(`/api/satellites/${selectedSatId}/request-capture`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const ts = new Date().toLocaleTimeString();
      setEventLogs(prev => [...prev, `[${ts}] 📡 UPLINK SENT: Snap command dispatched to payload on ${selectedSatId.toUpperCase()}`]);
    } catch (err) {
      setCaptureStatus("Uplink failed.");
      setPipelineStage(-1);
    }
  };

  // Run AI analysis
  const handleAnalyzeImage = async () => {
    if (!token || !latestImage) return;
    setIsAnalyzing(true);
    try {
      const res = await fetch(`/api/satellites/${selectedSatId}/analyze-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      setAnalysisText(data.analysis);
      
      const ts = new Date().toLocaleTimeString();
      setEventLogs(prev => [...prev, `[${ts}] 🧠 AI SPECTRUM: Diagnostic analysis compiled for ${selectedSatId.toUpperCase()}`]);
    } catch (err) {
      setAnalysisText("Analysis service timed out.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Search filter
  const filteredSats = satellites.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.id || s.satelliteId || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  // 2. Animated HTML5 Canvas Viewport Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let time = 0;

    canvas.width = 720;
    canvas.height = 405;

    const drawEarthLimb = (cCtx: CanvasRenderingContext2D, t: number, dx: number, dy: number) => {
      const grad = cCtx.createRadialGradient(360, 950 + dy, 700, 360, 950 + dy, 820);
      grad.addColorStop(0, '#020b1e');
      grad.addColorStop(0.7, '#041c3e');
      grad.addColorStop(0.92, '#0c4785');
      grad.addColorStop(0.97, '#00c3ff');
      grad.addColorStop(1.0, '#010307');
      
      cCtx.fillStyle = grad;
      cCtx.beginPath();
      cCtx.arc(360, 950 + dy, 810, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 180 + t * 5 + dx) % 900) - 100;
        const cy = 190 + Math.sin(t * 0.04 + i) * 20 + dy;
        cCtx.beginPath();
        cCtx.ellipse(cx, cy, 100, 15, 0.08, 0, Math.PI * 2);
        cCtx.fill();
      }
    };

    const drawISSOverlay = (cCtx: CanvasRenderingContext2D) => {
      cCtx.strokeStyle = 'rgba(0, 245, 255, 0.32)';
      cCtx.lineWidth = 1;
      
      cCtx.beginPath();
      cCtx.moveTo(100, 60);
      cCtx.lineTo(220, 80);
      cCtx.stroke();

      cCtx.fillStyle = 'rgba(0, 85, 255, 0.1)';
      for (let i = 0; i < 4; i++) {
        const ox = 110 + i * 24;
        const oy = 62 + i * 4;
        cCtx.beginPath();
        cCtx.rect(ox, oy - 16, 12, 32);
        cCtx.fill();
        cCtx.stroke();
      }

      cCtx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      cCtx.beginPath();
      cCtx.arc(220, 80, 10, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.stroke();
    };

    const drawConstellationGlobe = (cCtx: CanvasRenderingContext2D, t: number, dx: number, dy: number) => {
      const cx = 360 + dx;
      const cy = 202 + dy;
      const r = 120;

      const bgGrad = cCtx.createRadialGradient(cx, cy, 0, cx, cy, r + 15);
      bgGrad.addColorStop(0, 'rgba(0, 136, 255, 0.1)');
      bgGrad.addColorStop(0.8, 'rgba(0, 136, 255, 0.02)');
      bgGrad.addColorStop(1, 'rgba(0, 136, 255, 0)');
      cCtx.fillStyle = bgGrad;
      cCtx.beginPath();
      cCtx.arc(cx, cy, r + 15, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.strokeStyle = 'rgba(0, 136, 255, 0.35)';
      cCtx.lineWidth = 1;
      cCtx.beginPath();
      cCtx.arc(cx, cy, r, 0, Math.PI * 2);
      cCtx.stroke();

      const spin = t * 0.04;

      cCtx.strokeStyle = 'rgba(0, 136, 255, 0.1)';
      for (let i = 0; i < 6; i++) {
        const angle = spin + (i / 6) * Math.PI;
        const rx = r * Math.abs(Math.sin(angle));
        cCtx.beginPath();
        cCtx.ellipse(cx, cy, rx, r, 0, 0, Math.PI * 2);
        cCtx.stroke();
      }

      for (let i = 1; i < 5; i++) {
        const latH = r * Math.sin((i / 5) * Math.PI - Math.PI / 2);
        const latW = r * Math.cos((i / 5) * Math.PI - Math.PI / 2);
        cCtx.beginPath();
        cCtx.ellipse(cx, cy + latH, latW, latW * 0.12, 0, 0, Math.PI * 2);
        cCtx.stroke();
      }

      const nodes: {x: number, y: number}[] = [];
      for (let i = 0; i < 12; i++) {
        const nodeAngle = spin + (i / 12) * Math.PI * 2.0;
        const nodeLat = Math.sin(i * 1.5) * 0.75;
        const nx = cx + r * Math.cos(nodeLat) * Math.cos(nodeAngle);
        const ny = cy + r * Math.sin(nodeLat);
        
        if (Math.cos(nodeAngle) > -0.25) {
          nodes.push({ x: nx, y: ny });
          cCtx.fillStyle = '#00ff88';
          cCtx.beginPath();
          cCtx.arc(nx, ny, 2.5, 0, Math.PI * 2);
          cCtx.fill();
        }
      }

      cCtx.strokeStyle = 'rgba(0, 245, 255, 0.15)';
      cCtx.lineWidth = 0.6;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const ddx = nodes[i].x - nodes[j].x;
          const ddy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(ddx * ddx + ddy * ddy);
          if (dist < 90) {
            cCtx.beginPath();
            cCtx.moveTo(nodes[i].x, nodes[i].y);
            cCtx.lineTo(nodes[j].x, nodes[j].y);
            cCtx.stroke();
          }
        }
      }
    };

    const drawNebulaView = (cCtx: CanvasRenderingContext2D, t: number, dx: number, dy: number) => {
      const nebulas = [
        { c: 'rgba(99, 102, 241, 0.1)', x: 260, y: 150, r: 200 },
        { c: 'rgba(236, 72, 153, 0.06)', x: 420, y: 220, r: 160 },
        { c: 'rgba(6, 182, 212, 0.08)', x: 380, y: 120, r: 240 }
      ];
      
      nebulas.forEach(neb => {
        const nx = neb.x + Math.sin(t * 0.08 + neb.x) * 15 + dx;
        const ny = neb.y + Math.cos(t * 0.08 + neb.y) * 15 + dy;
        const grad = cCtx.createRadialGradient(nx, ny, 0, nx, ny, neb.r);
        grad.addColorStop(0, neb.c);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        cCtx.fillStyle = grad;
        cCtx.beginPath();
        cCtx.arc(nx, ny, neb.r, 0, Math.PI * 2);
        cCtx.fill();
      });

      const bx = 360 + dx;
      const by = 202 + dy;
      cCtx.strokeStyle = 'rgba(0, 245, 255, 0.3)';
      cCtx.lineWidth = 1;
      cCtx.strokeRect(bx - 60, by - 60, 120, 120);
      
      cCtx.beginPath();
      cCtx.moveTo(bx - 70, by - 50); cCtx.lineTo(bx - 70, by - 70); cCtx.lineTo(bx - 50, by - 70);
      cCtx.moveTo(bx + 70, by - 50); cCtx.lineTo(bx + 70, by - 70); cCtx.lineTo(bx + 50, by - 70);
      cCtx.moveTo(bx - 70, by + 50); cCtx.lineTo(bx - 70, by + 70); cCtx.lineTo(bx - 50, by + 70);
      cCtx.moveTo(bx + 70, by + 50); cCtx.lineTo(bx + 70, by + 70); cCtx.lineTo(bx + 50, by + 70);
      cCtx.stroke();

      cCtx.fillStyle = 'rgba(0, 245, 255, 0.8)';
      cCtx.font = '8px monospace';
      cCtx.fillText("TARGET: NGC-4594 (SOMBRERO GALAXY)", bx - 58, by - 76);
      cCtx.fillText("LOCK: DEEP FIELD STEADY", bx - 58, by + 82);
    };

    const drawWeatherStormView = (cCtx: CanvasRenderingContext2D, t: number, dx: number, dy: number) => {
      const cx = 360 + dx;
      const cy = 202 + dy;
      
      const grad = cCtx.createRadialGradient(cx - 20, cy + 15, 10, cx, cy, 220);
      grad.addColorStop(0, '#001326');
      grad.addColorStop(0.35, '#072b43');
      grad.addColorStop(0.65, '#22608a');
      grad.addColorStop(0.85, '#074254');
      grad.addColorStop(1, '#010307');
      cCtx.fillStyle = grad;
      cCtx.fillRect(0, 0, 720, 405);

      cCtx.strokeStyle = 'rgba(0, 255, 136, 0.2)';
      cCtx.lineWidth = 2;
      const numSpokes = 8;
      for (let i = 0; i < numSpokes; i++) {
        const startAngle = (i / numSpokes) * Math.PI * 2 + t * 0.12;
        cCtx.beginPath();
        for (let d = 0; d < 100; d += 5) {
          const angle = startAngle + d * 0.024;
          const dist = d + Math.sin(t + d * 0.12) * 2;
          const sx = cx + Math.cos(angle) * dist;
          const sy = cy + Math.sin(angle) * dist;
          if (d === 0) cCtx.moveTo(sx, sy);
          else cCtx.lineTo(sx, sy);
        }
        cCtx.stroke();
      }

      cCtx.strokeStyle = 'rgba(255, 0, 85, 0.35)';
      cCtx.lineWidth = 1;
      cCtx.strokeRect(cx - 35, cy - 35, 70, 70);
      cCtx.fillStyle = '#ff0055';
      cCtx.font = '7.5px monospace';
      cCtx.fillText("CYCLONE ALFA", cx - 30, cy - 40);
      cCtx.fillText("BARO: 942 hPa", cx - 30, cy + 45);
    };

    const drawEarthSweepView = (cCtx: CanvasRenderingContext2D, t: number, dx: number, dy: number) => {
      cCtx.fillStyle = '#01050d';
      cCtx.fillRect(0, 0, 720, 405);

      cCtx.strokeStyle = 'rgba(0, 245, 255, 0.18)';
      cCtx.lineWidth = 1;
      
      const drawIsland = (ix: number, iy: number, pts: number[][]) => {
        cCtx.beginPath();
        cCtx.moveTo(ix + pts[0][0] + dx, iy + pts[0][1] + dy);
        for (let i = 1; i < pts.length; i++) {
          cCtx.lineTo(ix + pts[i][0] + dx, iy + pts[i][1] + dy);
        }
        cCtx.closePath();
        cCtx.stroke();
        cCtx.fillStyle = 'rgba(0, 136, 255, 0.02)';
        cCtx.fill();
      };

      const islandA = [[0,0], [80,-15], [140,25], [200, 8], [170,80], [70,60], [20,90]];
      const islandB = [[0,0], [90,30], [60,90], [8,50]];

      drawIsland(90, 80, islandA);
      drawIsland(420, 160, islandB);

      const sweepY = (t * 36) % 405;
      cCtx.strokeStyle = 'rgba(0, 245, 255, 0.55)';
      cCtx.lineWidth = 1;
      cCtx.beginPath();
      cCtx.moveTo(0, sweepY);
      cCtx.lineTo(720, sweepY);
      cCtx.stroke();

      const sweepGrad = cCtx.createLinearGradient(0, sweepY - 25, 0, sweepY);
      sweepGrad.addColorStop(0, 'rgba(0, 245, 255, 0.0)');
      sweepGrad.addColorStop(1, 'rgba(0, 245, 255, 0.08)');
      cCtx.fillStyle = sweepGrad;
      cCtx.fillRect(0, sweepY - 25, 720, 25);
    };

    const drawGenericSpaceView = (cCtx: CanvasRenderingContext2D, dx: number, dy: number) => {
      const grad = cCtx.createRadialGradient(-260 + dx, 202 + dy, 260, -260 + dx, 202 + dy, 420);
      grad.addColorStop(0, '#030a17');
      grad.addColorStop(0.8, '#061730');
      grad.addColorStop(0.96, '#009dff');
      grad.addColorStop(1.0, '#010307');

      cCtx.fillStyle = grad;
      cCtx.beginPath();
      cCtx.arc(-260 + dx, 202 + dy, 410, 0, Math.PI * 2);
      cCtx.fill();
    };

    const drawDebrisThreatOverlay = (cCtx: CanvasRenderingContext2D, t: number) => {
      const progress = (t * 0.1) % 1.0;
      const debX = 620 - progress * 360;
      const debY = 60 + progress * 160;

      cCtx.strokeStyle = 'rgba(255, 0, 85, 0.3)';
      cCtx.lineWidth = 1;
      cCtx.setLineDash([3, 3]);
      cCtx.beginPath();
      cCtx.moveTo(620, 60);
      cCtx.lineTo(260, 220);
      cCtx.stroke();
      cCtx.setLineDash([]);

      cCtx.fillStyle = '#ff0055';
      cCtx.beginPath();
      cCtx.arc(debX, debY, 3.5, 0, Math.PI * 2);
      cCtx.fill();

      const blink = Math.sin(t * 5.0) > 0;
      if (blink) {
        cCtx.strokeStyle = '#ff0055';
        cCtx.lineWidth = 1;
        cCtx.strokeRect(debX - 10, debY - 10, 20, 20);

        cCtx.beginPath();
        cCtx.moveTo(debX - 15, debY); cCtx.lineTo(debX - 10, debY);
        cCtx.moveTo(debX + 15, debY); cCtx.lineTo(debX + 10, debY);
        cCtx.moveTo(debX, debY - 15); cCtx.lineTo(debX, debY - 10);
        cCtx.moveTo(debX, debY + 15); cCtx.lineTo(debX, debY + 10);
        cCtx.stroke();

        cCtx.font = '8px monospace';
        cCtx.fillText("COLLISION HAZARD: DEBRIS-9102", debX + 14, debY - 12);
        cCtx.fillText(`T-ENC: ${(4.5 - progress * 3.5).toFixed(2)}h`, debX + 14, debY);
        cCtx.fillText("PROBABILITY: 0.84%", debX + 14, debY + 12);
      }
    };

    const drawHUDOverlays = (cCtx: CanvasRenderingContext2D, t: number) => {
      cCtx.fillStyle = (Math.sin(t * 2) > 0.0) ? '#ff0055' : 'rgba(255, 0, 85, 0.25)';
      cCtx.beginPath();
      cCtx.arc(30, 28, 3.5, 0, Math.PI * 2);
      cCtx.fill();
      
      cCtx.fillStyle = '#64748b';
      cCtx.font = '8px monospace';
      cCtx.fillText("LIVE STREAM", 40, 31);

      cCtx.strokeStyle = 'rgba(30, 41, 59, 0.4)';
      cCtx.lineWidth = 1;
      cCtx.strokeRect(10, 10, 700, 385);

      cCtx.strokeStyle = 'rgba(0, 245, 255, 0.28)';
      cCtx.lineWidth = 1.5;
      
      // Corners
      cCtx.beginPath(); cCtx.moveTo(18, 32); cCtx.lineTo(18, 18); cCtx.lineTo(32, 18); cCtx.stroke();
      cCtx.beginPath(); cCtx.moveTo(702, 32); cCtx.lineTo(702, 18); cCtx.lineTo(688, 18); cCtx.stroke();
      cCtx.beginPath(); cCtx.moveTo(18, 373); cCtx.lineTo(18, 387); cCtx.lineTo(32, 387); cCtx.stroke();
      cCtx.beginPath(); cCtx.moveTo(702, 373); cCtx.lineTo(702, 387); cCtx.lineTo(688, 387); cCtx.stroke();

      cCtx.strokeStyle = 'rgba(0, 245, 255, 0.12)';
      cCtx.lineWidth = 0.6;
      cCtx.beginPath();
      cCtx.moveTo(340, 202.5); cCtx.lineTo(380, 202.5);
      cCtx.moveTo(360, 182.5); cCtx.lineTo(360, 222.5);
      cCtx.stroke();

      cCtx.fillStyle = 'rgba(255, 255, 255, 0.008)';
      for (let y = 15; y < 390; y += 3) {
        cCtx.fillRect(10, y, 700, 1);
      }
    };

    const render = () => {
      time += 0.045;
      ctx.fillStyle = '#010306';
      ctx.fillRect(0, 0, 720, 405);

      const dx = Math.sin(time * 0.26) * 5;
      const dy = Math.cos(time * 0.22) * 3;

      ctx.save();
      ctx.translate(360, 202.5);
      ctx.scale(zoomScale, zoomScale);
      ctx.translate(-360, -202.5);

      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 50; i++) {
        const starX = ((Math.sin(i * 4782.91) + 1) * 360 + dx) % 720;
        const starY = ((Math.cos(i * 1234.98) + 1) * 202.5 + dy) % 405;
        const size = (Math.sin(time * 1.2 + i) > 0.85) ? 1.5 : 0.8;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + Math.sin(time * 1.4 + i) * 0.25})`;
        ctx.fillRect(starX, starY, size, size);
      }

      if (selectedSatId === 'sat-1') {
        drawEarthLimb(ctx, time, dx, dy);
        drawISSOverlay(ctx);
      } else if (selectedSatId === 'sat-2') {
        drawConstellationGlobe(ctx, time, dx, dy);
      } else if (selectedSatId === 'sat-3') {
        drawNebulaView(ctx, time, dx, dy);
      } else if (selectedSatId === 'sat-4') {
        drawWeatherStormView(ctx, time, dx, dy);
      } else if (selectedSatId === 'sat-5') {
        drawEarthSweepView(ctx, time, dx, dy);
      } else {
        drawGenericSpaceView(ctx, dx, dy);
      }

      const isThreat = selectedSat?.risk_status === 'critical';
      if (isThreat) {
        drawDebrisThreatOverlay(ctx, time);
      }

      ctx.restore();
      drawHUDOverlays(ctx, time);

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [selectedSatId, zoomScale, selectedSat]);

  // SVG mini-map drawing helper
  const renderMiniMap = () => {
    const isThreat = selectedSat?.risk_status === 'critical';
    return (
      <svg className="w-full h-full bg-[#02050b] rounded-lg border border-slate-900" viewBox="0 0 200 200">
        <defs>
          <radialGradient id="minimap-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0088ff" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#0088ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        
        {/* Glow center */}
        <circle cx="100" cy="100" r="80" fill="url(#minimap-glow)" />

        {/* Orbit Grid Circles */}
        <circle cx="100" cy="100" r="70" fill="none" stroke="rgba(0, 136, 255, 0.08)" strokeDasharray="3,3" />
        <circle cx="100" cy="100" r="50" fill="none" stroke="rgba(0, 136, 255, 0.12)" />
        <circle cx="100" cy="100" r="30" fill="none" stroke="rgba(0, 136, 255, 0.08)" strokeDasharray="3,3" />

        {/* Orbit Axis Lines */}
        <line x1="100" y1="20" x2="100" y2="180" stroke="rgba(0, 136, 255, 0.06)" />
        <line x1="20" y1="100" x2="180" y2="100" stroke="rgba(0, 136, 255, 0.06)" />

        {/* Earth sphere center represent */}
        <circle cx="100" cy="100" r="15" fill="#040b1a" stroke="#0088ff" strokeWidth="1.2" opacity="0.8" />
        
        {/* Satellite circular track */}
        <circle cx="100" cy="100" r="60" fill="none" stroke="rgba(0, 245, 255, 0.25)" strokeWidth="1.2" />

        {/* Active Satellite Position */}
        <g>
          {/* Pulsing indicator */}
          <circle cx="142" cy="58" r="6" fill="#00f5ff" opacity="0.3">
            <animate attributeName="r" values="3;9;3" dur="2s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.6;0;0.6" dur="2s" repeatCount="indefinite" />
          </circle>
          <circle cx="142" cy="58" r="3.5" fill="#00f5ff" stroke="#ffffff" strokeWidth="0.8" />
          <text x="148" y="55" fill="#00f5ff" fontSize="7" fontWeight="bold" fontFamily="monospace">
            {selectedSatId.toUpperCase()}
          </text>
        </g>

        {/* Debris track and intersection if threatened */}
        {isThreat && (
          <g>
            {/* Debris Orbit Path (intersecting) */}
            <path d="M 50,40 Q 110,90 150,150" fill="none" stroke="#ff0055" strokeWidth="1.2" strokeDasharray="3,2" />
            
            {/* Predicted Encounter Point */}
            <circle cx="116" cy="98" r="5" fill="none" stroke="#ff0055" strokeWidth="1">
              <animate attributeName="r" values="3;8;3" dur="1.5s" repeatCount="indefinite" />
            </circle>
            <circle cx="116" cy="98" r="2" fill="#ff0055" />
            
            <text x="110" y="87" fill="#ff0055" fontSize="7.5" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              ENCOUNTER
            </text>

            {/* Approaching debris dot */}
            <circle cx="70" cy="53" r="3" fill="#ff0055">
              <animate attributeName="cx" values="50;116" dur="5s" repeatCount="indefinite" />
              <animate attributeName="cy" values="40;98" dur="5s" repeatCount="indefinite" />
            </circle>
            <text x="50" y="32" fill="#ff0055" fontSize="7" fontFamily="monospace">
              DEBRIS-9102
            </text>
          </g>
        )}
      </svg>
    );
  };

  return (
    <div className="flex-grow p-4 flex flex-col space-y-4 max-w-7xl w-full mx-auto overflow-hidden font-mono text-xs select-none">
      
      {/* Alert Header if threat exists */}
      {selectedSat?.risk_status === 'critical' && (
        <div className="border border-red-500/40 bg-red-950/20 p-2.5 rounded-xl flex items-center justify-between shadow-glow-red animate-pulse">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-cyber-red" />
            <div>
              <div className="text-[11px] font-bold text-cyber-red">CORTEX REAL-TIME EMERGENCY WARNING</div>
              <div className="text-[9.5px] text-red-400">Collision hazard identified on vector. Miss distance estimated at 1.42 km.</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-bold text-cyber-red">COLLISION RISK: 0.84%</div>
            <div className="text-[8.5px] text-red-400">Avoidance burn decision recommended by AI debate committee.</div>
          </div>
        </div>
      )}

      {/* 3-Column Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 flex-1 min-h-0">
        
        {/* Left Column: Satellite Selector & Live Telemetry */}
        <div className="lg:col-span-1 flex flex-col space-y-4 h-full overflow-y-auto">
          {/* Selector Card */}
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col shrink-0">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
              <h3 className="font-bold text-slate-200 tracking-wider">CONSTELLATION SELECTOR</h3>
              <Eye className="w-4 h-4 text-cyber-blue" />
            </div>
            
            {/* Search */}
            <div className="relative mb-3">
              <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search satellite ID..."
                className="w-full bg-slate-900 border border-slate-850 focus:border-cyber-blue outline-none text-slate-200 rounded p-1.5 pl-8 placeholder-slate-600 font-mono text-[11px]"
              />
            </div>

            {/* List */}
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {filteredSats.map(sat => {
                const meta = satMetadata[sat.id || sat.satelliteId || 'sat-1'] || {
                  org: "NASA / ESA",
                  orbit: "LEO",
                  type: "Observation",
                  health: 98,
                  state: "SAFE"
                };
                return (
                  <div
                    key={sat.id}
                    onClick={() => setSelectedSatId(sat.id)}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all duration-300 flex flex-col space-y-1.5 ${
                      selectedSatId === sat.id
                        ? 'bg-cyber-blue/10 border-cyber-blue text-cyber-blue shadow-glow-blue'
                        : 'bg-slate-950/20 border-slate-900 text-gray-450 hover:text-slate-200 hover:border-slate-800'
                    }`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <span className="font-bold text-[11px]">{sat.name}</span>
                      <span className={`text-[8px] px-1.5 py-0.2 rounded border font-bold ${
                        sat.risk_status === 'critical'
                          ? 'text-cyber-red border-cyber-red/20 bg-cyber-red/5'
                          : sat.risk_status === 'mitigated'
                          ? 'text-cyber-orange border-cyber-orange/20 bg-cyber-orange/5 shadow-[0_0_10px_rgba(245,158,11,0.15)]'
                          : 'text-cyber-green border-cyber-green/20 bg-cyber-green/5'
                      }`}>
                        {sat.risk_status === 'critical' ? 'CRITICAL' : sat.risk_status === 'mitigated' ? 'MANEUVERING' : 'SAFE'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-0.5 text-[8.5px] text-gray-500 font-mono">
                      <div>ORG: {meta.org.split(' ')[0]}</div>
                      <div className="text-right">HEALTH: <span className={meta.health < 80 ? 'text-cyber-red' : 'text-cyber-green'}>{meta.health}%</span></div>
                      <div>ORBIT: {meta.orbit.split(' ')[0]}</div>
                      <div className="text-right text-slate-400">{meta.type}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Telemetry Card */}
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex-1 flex flex-col space-y-3 min-h-0">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-bold text-slate-200 tracking-wider">LIVE TELEMETRY FEED</h3>
              <Activity className="w-4 h-4 text-cyber-blue animate-pulse" />
            </div>

            {selectedSat ? (
              <div className="space-y-3 flex-1 overflow-y-auto pr-1">
                {/* Health Percent */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-500 uppercase">SYS MISSION HEALTH</span>
                    <span className={`font-bold ${selectedMeta.health < 80 ? 'text-cyber-red' : 'text-cyber-green'}`}>
                      {selectedMeta.health}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-850">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        selectedMeta.health < 80 ? 'bg-cyber-red shadow-glow-red' : 'bg-cyber-green shadow-glow-green'
                      }`}
                      style={{ width: `${selectedMeta.health}%` }}
                    />
                  </div>
                </div>

                {/* Battery */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-500 uppercase">Battery Reserve</span>
                    <span className="text-slate-200 font-bold">
                      {Math.min(100, Math.max(0, Math.round(telemetry.battery + telemetryOffsets.battery)))}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-850">
                    <div
                      className="h-full rounded-full bg-cyber-blue shadow-glow-blue transition-all duration-550"
                      style={{ width: `${Math.min(100, Math.max(0, telemetry.battery + telemetryOffsets.battery))}%` }}
                    />
                  </div>
                </div>

                {/* Grid Info */}
                <div className="bg-slate-950/45 border border-slate-900/60 p-2.5 rounded-lg space-y-2 text-[10px]">
                  <div className="flex justify-between">
                    <span className="text-gray-500">NORAD CATALOG:</span>
                    <span className="text-slate-200 font-bold">{selectedSat.norad_id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">ALTITUDE APOGEE:</span>
                    <span className="text-slate-200 font-bold">
                      {((telemetry.altitude || 420) + telemetryOffsets.alt).toFixed(2)} km
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">ORBIT VELOCITY:</span>
                    <span className="text-slate-200 font-bold">
                      {(parseFloat(telemetry.velocity || "7.66") + telemetryOffsets.vel).toFixed(4)} km/s
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">SOLAR ARRAY GEN:</span>
                    <span className="text-cyber-green font-bold">
                      {Math.round(1450 + telemetryOffsets.solar)} W
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">CPU TEMPERATURE:</span>
                    <span className="text-slate-200 font-bold">
                      {(34.2 + telemetryOffsets.temp).toFixed(1)} °C
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">INCLINATION:</span>
                    <span className="text-slate-250">
                      {selectedSatId === 'sat-1' ? '51.64°' : selectedSatId === 'sat-2' ? '53.21°' : selectedSatId === 'sat-4' ? '98.71°' : '98.65°'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">FUEL RESERVES:</span>
                    <span className={`font-bold ${selectedSat.fuel_budget < 50 ? 'text-cyber-red' : 'text-cyber-green'}`}>
                      {selectedSat.fuel_budget.toFixed(1)} L
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">SIGNAL GAIN:</span>
                    <span className="text-slate-200 font-bold">
                      {Math.min(100, Math.max(0, Math.round(telemetry.signal + telemetryOffsets.signal)))} dBW
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">GPS AXIS LOCK:</span>
                    <span className="text-cyber-green font-bold">CONNECTED (8)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">AI COGNITIVE CONF:</span>
                    <span className="text-cyber-blue font-bold">98.24%</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-900 pt-1.5 mt-1.5">
                    <span className="text-gray-500">LINK STATUS:</span>
                    <span className="text-cyber-green font-bold uppercase">{telemetry.connection}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-gray-500 text-center py-6">Select a satellite.</p>
            )}
          </div>
        </div>

        {/* Center: Live Zoomable Viewport */}
        <div className="lg:col-span-2 flex flex-col space-y-4 h-full">
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex-1 flex flex-col justify-between overflow-hidden relative">
            
            {/* Viewport Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3 z-10 relative">
              <div>
                <h3 className="font-bold text-slate-200 tracking-wider">IMAGER RESOLVED VIEWPORT</h3>
                <span className="text-[9px] text-gray-500 uppercase tracking-tighter">
                  {selectedMeta.type} - {selectedMeta.org}
                </span>
              </div>
              
              {/* Zoom Controls */}
              <div className="flex items-center gap-1.5 bg-slate-900/60 p-1 rounded border border-slate-850">
                <button
                  onClick={() => setZoomScale(prev => Math.max(1, prev - 0.25))}
                  className="p-1 text-gray-400 hover:text-slate-200"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[9px] font-bold text-cyber-blue px-1">{Math.round(zoomScale * 100)}%</span>
                <button
                  onClick={() => setZoomScale(prev => Math.min(2.5, prev + 0.25))}
                  className="p-1 text-gray-400 hover:text-slate-200"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Viewport Screen */}
            <div className="flex-1 bg-[#010306] rounded-lg border border-slate-900 overflow-hidden relative flex items-center justify-center min-h-[300px]">
              
              {/* Animated HTML5 Canvas Viewport */}
              <canvas ref={canvasRef} className="w-full h-full object-contain pointer-events-none" />

              {/* AI Processing overlay */}
              {captureStatus ? (
                <div className="absolute inset-0 bg-slate-950/80 z-20 flex flex-col items-center justify-center p-6 text-center space-y-4 font-mono">
                  <Camera className="w-8 h-8 text-cyber-blue animate-bounce" />
                  <div className="space-y-1.5 w-60">
                    <span className="text-[10px] text-gray-400 font-bold block uppercase animate-pulse">{captureStatus}</span>
                    <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                      <div className="h-full bg-cyber-blue shadow-glow-blue transition-all duration-300" style={{ width: `${captureProgress}%` }} />
                    </div>
                  </div>

                  {/* Pipeline stages list */}
                  <div className="space-y-1 w-60 text-left border-t border-slate-900 pt-3">
                    {[
                      "RAW CAPTURE",
                      "IMAGE STABILIZATION",
                      "NOISE REDUCTION",
                      "SPECTRAL ANALYSIS",
                      "OBJECT DETECTION",
                      "THREAT CLASSIFICATION",
                      "MISSION READY FEED"
                    ].map((stage, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[9px]">
                        <span className={pipelineStage === idx ? "text-cyber-blue font-bold" : pipelineStage > idx ? "text-cyber-green" : "text-gray-600"}>
                          {idx + 1}. {stage}
                        </span>
                        <span>
                          {pipelineStage === idx ? (
                            <RefreshCw className="w-3.5 h-3.5 text-cyber-blue animate-spin" />
                          ) : pipelineStage > idx ? (
                            <CheckCircle className="w-3 h-3 text-cyber-green" />
                          ) : (
                            <div className="w-2.5 h-2.5 rounded-full border border-gray-700" />
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Viewport overlay telemetry watermark */}
              <div className="absolute bottom-2.5 left-2.5 bg-slate-950/80 border border-slate-850/80 p-2.5 rounded-lg text-[8.5px] text-gray-500 space-y-0.5 pointer-events-none font-mono">
                <div>TARGET REF: {selectedSatId.toUpperCase()} ({selectedMeta.type.toUpperCase()})</div>
                <div>LAT/LON: {latestImage ? latestImage.location : 'Lat 35.12, Long -120.45'}</div>
                <div>ACQUISITION TIME: {latestImage ? new Date(latestImage.capturedAt).toLocaleString() : new Date().toLocaleString()}</div>
                <div className="text-cyber-blue flex items-center gap-1">
                  <Wifi className="w-3.5 h-3.5" />
                  <span>TRANSMISSION DOWNLINK: SECURE</span>
                </div>
              </div>
            </div>

            {/* Viewport Controls */}
            <div className="flex gap-2 mt-4">
              <button
                onClick={handleRequestCapture}
                disabled={!!captureStatus}
                className="flex-1 flex items-center justify-center gap-1.5 bg-cyber-blue text-slate-950 hover:bg-cyber-blue/80 font-bold p-2.5 rounded-lg transition-all duration-300 uppercase tracking-wider text-[10px] cursor-pointer shadow-glow-blue"
              >
                <Camera className="w-4 h-4" />
                Capture Live Image
              </button>
              <button
                onClick={handleAnalyzeImage}
                disabled={!latestImage || isAnalyzing}
                className="flex-1 flex items-center justify-center gap-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 font-bold p-2.5 rounded-lg transition-all duration-300 uppercase tracking-wider text-[10px] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                Run AI Spectral Scan
              </button>
            </div>

          </div>
        </div>

        {/* Right Column: AI Analytics & Orbit Footprint */}
        <div className="lg:col-span-1 flex flex-col space-y-4 h-full overflow-y-auto">
          {/* Target & Footprint Info */}
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl shrink-0 flex flex-col space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-bold text-slate-200 tracking-wider">TARGET TRACK FOOTPRINT</h3>
              <MapPin className="w-4 h-4 text-cyber-blue" />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[9px]">
              <div className="bg-slate-950/40 p-2 rounded border border-slate-900">
                <div className="text-gray-500">RELATIVE SPEED</div>
                <div className="text-slate-200 font-bold text-[10px] mt-0.5">
                  {selectedSat?.risk_status === 'critical' ? '12.72 km/s' : '7.66 km/s'}
                </div>
              </div>
              <div className="bg-slate-950/40 p-2 rounded border border-slate-900">
                <div className="text-gray-500">APPROACH ANGLE</div>
                <div className="text-slate-200 font-bold text-[10px] mt-0.5">
                  {selectedSat?.risk_status === 'critical' ? '42.85° Incl' : 'None Detected'}
                </div>
              </div>
            </div>

            {/* Minimap Viewport */}
            <div className="aspect-square w-full">
              {renderMiniMap()}
            </div>

            {/* Approach Timeline */}
            <div className="space-y-1.5 border-t border-slate-900 pt-3 text-[9.5px]">
              <span className="text-gray-500 uppercase block font-bold mb-1">Conjunction Timeline</span>
              <div className="flex items-center justify-between text-gray-500">
                <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3 text-cyber-green" /> T - 48 hr</span>
                <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3 text-cyber-green" /> T - 24 hr</span>
              </div>
              <div className="flex items-center justify-between text-gray-500">
                <span className="flex items-center gap-1">
                  {selectedSat?.risk_status === 'critical' ? (
                    <RefreshCw className="w-3 h-3 text-cyber-red animate-spin" />
                  ) : (
                    <CheckCircle className="w-3 h-3 text-cyber-green" />
                  )}
                  T - 6 hr
                </span>
                <span className="flex items-center gap-1">
                  {selectedSat?.risk_status === 'critical' ? (
                    <AlertCircle className="w-3 h-3 text-cyber-red animate-pulse" />
                  ) : (
                    <CheckCircle className="w-3 h-3 text-cyber-green" />
                  )}
                  T - 1 hr
                </span>
              </div>
            </div>
          </div>

          {/* AI Diagnostics details */}
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex-1 flex flex-col space-y-3 min-h-0">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-bold text-slate-200 tracking-wider">AI SPECTRAL DIAGNOSIS</h3>
              <ShieldCheck className="w-4 h-4 text-cyber-blue" />
            </div>

            {/* Diagnostic Parameters */}
            <div className="bg-slate-950/45 border border-slate-900/60 p-2.5 rounded-lg text-[9.5px] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-550">CLASSIFICATION:</span>
                <span className="text-slate-200 font-bold">
                  {selectedSat?.risk_status === 'critical' ? 'L-BAND DEBRIS CLOUD' : selectedSatId === 'sat-4' ? 'CYCLONIC STORM' : 'TERRAIN GEOMARK'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-555">SIZE ESTIMATE:</span>
                <span className="text-slate-200 font-bold">
                  {selectedSat?.risk_status === 'critical' ? '8.4 cm' : selectedSatId === 'sat-4' ? '120 km' : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-555">THREAT SCORE:</span>
                <span className={selectedSat?.risk_status === 'critical' ? 'text-cyber-red font-bold' : 'text-cyber-green font-bold'}>
                  {selectedSat?.risk_status === 'critical' ? '72%' : '0%'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-555">AI CONFIDENCE:</span>
                <span className="text-cyber-blue font-bold">94%</span>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-900 p-2.5 rounded-lg text-[10px] text-gray-400 leading-relaxed font-sans flex-1 overflow-y-auto max-h-24">
              {analysisText ? (
                <p className="animate-fade-in text-slate-200 font-mono text-[9px]">{analysisText}</p>
              ) : latestImage ? (
                <p>{latestImage.aiSummary}</p>
              ) : (
                <p className="text-slate-600 italic text-[9.5px]">No diagnostics resolved. Click Capture Live Image and run AI Spectral Scan to initiate.</p>
              )}
            </div>
          </div>

          {/* Mission Event Stream */}
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex-1 flex flex-col space-y-3 min-h-[160px] max-h-[220px]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-bold text-slate-200 tracking-wider">MISSION EVENT STREAM</h3>
              <Terminal className="w-4 h-4 text-cyber-blue" />
            </div>

            <div className="bg-slate-950 border border-slate-900 p-2.5 rounded-lg flex-1 overflow-y-auto text-[9px] text-slate-400 font-mono space-y-1.5">
              {eventLogs.map((log, idx) => (
                <div key={idx} className="leading-normal border-b border-slate-900/40 pb-0.5 last:border-b-0 break-all">
                  {log.includes('⚠️') ? (
                    <span className="text-cyber-red">{log}</span>
                  ) : log.includes('✅') ? (
                    <span className="text-cyber-green">{log}</span>
                  ) : (
                    log
                  )}
                </div>
              ))}
              <div ref={terminalEndRef} />
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
