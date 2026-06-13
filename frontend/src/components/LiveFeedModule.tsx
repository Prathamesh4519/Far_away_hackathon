import React, { useState, useEffect } from 'react';
import { Search, Eye, AlertCircle, Camera, RefreshCw, ZoomIn, ZoomOut, Activity, ShieldCheck, MapPin } from 'lucide-react';
import io from 'socket.io-client';

const socket = io('http://localhost:5000');

interface Satellite {
  id: string;
  name: string;
  norad_id: string;
  fuel_budget: number;
  risk_status: string;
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
  
  // Telemetry state
  const [telemetry, setTelemetry] = useState({
    battery: 84,
    altitude: 420,
    velocity: "7.66",
    signal: 95,
    connection: "stable"
  });

  // Zoom state
  const [zoomScale, setZoomScale] = useState(1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);
  
  // Capture states
  const [captureStatus, setCaptureStatus] = useState<string | null>(null);
  const [captureProgress, setCaptureProgress] = useState(0);

  const fetchSatellites = async () => {
    try {
      const res = await fetch('/api/satellites');
      const data = await res.json();
      setSatellites(data);
    } catch (err) {
      console.error(err);
    }
  };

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

  useEffect(() => {
    fetchSatellites();
  }, []);

  useEffect(() => {
    if (selectedSatId) {
      fetchLatestImage(selectedSatId);
      fetchTelemetry(selectedSatId);
      setAnalysisText(null);
      setZoomScale(1);
      setCaptureStatus(null);
      setCaptureProgress(0);
    }
  }, [selectedSatId]);

  useEffect(() => {
    // Socket events for image capture
    socket.on('capture_progress', (data: { satelliteId: string; progress: number; status: string }) => {
      if (data.satelliteId === selectedSatId) {
        setCaptureStatus(data.status);
        setCaptureProgress(data.progress);
      }
    });

    socket.on('capture_complete', (newImg: SatelliteImage) => {
      if (newImg.satelliteId === selectedSatId) {
        setLatestImage(newImg);
        setCaptureStatus(null);
        setCaptureProgress(0);
      }
    });

    return () => {
      socket.off('capture_progress');
      socket.off('complete');
    };
  }, [selectedSatId]);

  const handleRequestCapture = async () => {
    if (!token) return;
    try {
      setCaptureStatus("Queuing command script...");
      setCaptureProgress(5);
      await fetch(`/api/satellites/${selectedSatId}/request-capture`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
    } catch (err) {
      setCaptureStatus("Uplink failed.");
    }
  };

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
    } catch (err) {
      setAnalysisText("Analysis service timed out.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const filteredSats = satellites.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedSat = satellites.find(s => s.id === selectedSatId);

  return (
    <div className="flex-1 p-4 flex flex-col space-y-4 max-w-7xl w-full mx-auto overflow-hidden font-mono text-xs">
      
      {/* 3-Column Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 flex-1 min-h-0">
        
        {/* Left Column: Satellite Selector & Live Telemetry */}
        <div className="lg:col-span-1 flex flex-col space-y-4 h-full overflow-y-auto">
          {/* Selector Card */}
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex flex-col">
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
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {filteredSats.map(sat => (
                <div
                  key={sat.id}
                  onClick={() => setSelectedSatId(sat.id)}
                  className={`p-2 rounded border cursor-pointer transition-all duration-300 flex items-center justify-between ${
                    selectedSatId === sat.id
                      ? 'bg-cyber-blue/10 border-cyber-blue text-cyber-blue shadow-glow-blue'
                      : 'bg-slate-950/20 border-slate-900 text-gray-400 hover:text-slate-200 hover:border-slate-800'
                  }`}
                >
                  <span className="font-bold">{sat.name}</span>
                  <span className={`text-[9px] px-1 py-0.2 rounded border ${
                    sat.risk_status === 'critical'
                      ? 'text-cyber-red border-cyber-red/20 bg-cyber-red/5'
                      : 'text-cyber-green border-cyber-green/20 bg-cyber-green/5'
                  }`}>
                    {sat.risk_status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Telemetry Card */}
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-bold text-slate-200 tracking-wider">LIVE TELEMETRY FEED</h3>
              <Activity className="w-4 h-4 text-cyber-blue animate-pulse" />
            </div>

            {selectedSat ? (
              <div className="space-y-3.5">
                {/* Battery */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-gray-500 uppercase">Battery Reserve</span>
                    <span className="text-slate-200 font-bold">{telemetry.battery}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-850">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        telemetry.battery > 50 ? 'bg-cyber-green shadow-glow-green' : 'bg-cyber-yellow'
                      }`}
                      style={{ width: `${telemetry.battery}%` }}
                    />
                  </div>
                </div>

                {/* Grid Info */}
                <div className="bg-slate-950/30 border border-slate-900 p-2.5 rounded space-y-2 text-[10px]">
                  <div className="flex justify-between">
                    <span className="text-gray-500">NORAD ID:</span>
                    <span className="text-slate-200 font-bold">{selectedSat.norad_id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">ORBIT HEIGHT:</span>
                    <span className="text-slate-200 font-bold">{telemetry.altitude} km</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">VELOCITY:</span>
                    <span className="text-slate-200 font-bold">{telemetry.velocity} km/s</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">SIGNAL GAIN:</span>
                    <span className="text-slate-200 font-bold">{telemetry.signal} dBW</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">UPLINK STATUS:</span>
                    <span className="text-cyber-green font-bold uppercase">{telemetry.connection}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-gray-500">Select a satellite.</p>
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
                  {latestImage ? `${latestImage.imageType} - RESOLVED CAPTURE` : 'NO ACTIVE CAPTURE'}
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
            <div className="flex-1 bg-black rounded-lg border border-slate-900 overflow-hidden relative flex items-center justify-center min-h-[280px]">
              {captureStatus ? (
                /* Capture progress overlay */
                <div className="absolute inset-0 bg-slate-950/80 z-20 flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <Camera className="w-8 h-8 text-cyber-blue animate-bounce" />
                  <div className="space-y-1.5 w-48">
                    <span className="text-[10px] text-gray-400 font-bold block uppercase animate-pulse">{captureStatus}</span>
                    <div className="h-1.5 w-full bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                      <div className="h-full bg-cyber-blue shadow-glow-blue transition-all duration-300" style={{ width: `${captureProgress}%` }} />
                    </div>
                  </div>
                </div>
              ) : null}

              {latestImage ? (
                <div
                  className="transition-transform duration-300 cursor-grab active:cursor-grabbing max-w-full max-h-full"
                  style={{ transform: `scale(${zoomScale})` }}
                >
                  <img
                    src={latestImage.imageUrl}
                    alt="Satellite Observation capture"
                    className="max-h-[350px] object-contain rounded"
                  />
                </div>
              ) : (
                <div className="text-center text-slate-600 space-y-2 p-6">
                  <AlertCircle className="w-10 h-10 mx-auto text-slate-700" />
                  <p>No telemetry snapshot captured yet.</p>
                  <p className="text-[10px]">Execute a capture command to resolve orbital imagery.</p>
                </div>
              )}

              {/* Viewport overlay telemetry watermark */}
              {latestImage && (
                <div className="absolute bottom-2.5 left-2.5 bg-slate-950/75 border border-slate-850 p-2 rounded text-[8px] text-gray-500 space-y-0.5 pointer-events-none font-mono">
                  <div>LAT/LON: {latestImage.location}</div>
                  <div>RESOLVED: {new Date(latestImage.capturedAt).toLocaleString()}</div>
                  <div>CAM ID: {latestImage.satelliteId.toUpperCase()}</div>
                  <div className="text-cyber-green">SCAN STATUS: SECURE</div>
                </div>
              )}
            </div>

            {/* Viewport Controls */}
            <div className="flex gap-2 mt-4">
              <button
                onClick={handleRequestCapture}
                disabled={!!captureStatus}
                className="flex-1 flex items-center justify-center gap-1.5 bg-cyber-blue text-slate-950 hover:bg-cyber-blue/80 font-bold p-2.5 rounded transition-all duration-300 uppercase tracking-wider text-[10px]"
              >
                <Camera className="w-4 h-4" />
                Capture Live Image
              </button>
              <button
                onClick={handleAnalyzeImage}
                disabled={!latestImage || isAnalyzing}
                className="flex-1 flex items-center justify-center gap-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 font-bold p-2.5 rounded transition-all duration-300 uppercase tracking-wider text-[10px]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                Run AI Spectral Scan
              </button>
            </div>

          </div>
        </div>

        {/* Right Column: AI Analytics & Orbit Footprint */}
        <div className="lg:col-span-1 flex flex-col space-y-4 h-full">
          {/* Target & Footprint Info */}
          <div className="glass-panel border border-slate-800/80 p-4 rounded-xl flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
                <h3 className="font-bold text-slate-200 tracking-wider">TARGET TRACK FOOTPRINT</h3>
                <MapPin className="w-4 h-4 text-cyber-blue" />
              </div>

              {latestImage ? (
                <div className="space-y-3">
                  <div className="bg-slate-900/40 p-2.5 rounded border border-slate-850 space-y-1">
                    <span className="text-[9px] text-gray-500 uppercase block">TARGET LOCATION</span>
                    <span className="text-slate-200 font-bold text-xs">{latestImage.location}</span>
                  </div>

                  {/* Mock Radar footprint layout */}
                  <div className="aspect-square bg-slate-950 border border-slate-900 rounded-lg relative overflow-hidden flex items-center justify-center">
                    {/* Concentric radar circles */}
                    <div className="absolute w-3/4 h-3/4 rounded-full border border-cyber-blue/5 animate-pulse" />
                    <div className="absolute w-1/2 h-1/2 rounded-full border border-cyber-blue/10" />
                    <div className="absolute w-1/4 h-1/4 rounded-full border border-cyber-blue/20" />
                    
                    {/* Rotating radar line */}
                    <div className="absolute w-[2px] h-[100px] bg-gradient-to-t from-cyber-blue/0 to-cyber-blue/40 origin-bottom bottom-1/2 left-1/2 rotate-45 animate-spin duration-[4000ms]" />

                    {/* Satellite target pin */}
                    <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-cyber-blue animate-ping absolute" />
                      <div className="w-2.5 h-2.5 rounded-full bg-cyber-blue border border-white z-10" />
                      <span className="text-[8px] bg-slate-900 text-cyber-blue p-0.5 px-1 border border-cyber-blue/35 rounded mt-1.5 font-bold">L-BAND FOOTPRINT</span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-gray-500">Telemetry captures show observation footpaths here.</p>
              )}
            </div>

            {/* AI Diagnostics details */}
            <div className="mt-4">
              <div className="flex items-center gap-1.5 border-t border-slate-900 pt-3 text-[10px] text-cyber-blue uppercase font-bold tracking-wider mb-2">
                <ShieldCheck className="w-4 h-4 text-cyber-blue" />
                <span>AI Spectral Diagnosis</span>
              </div>
              <div className="bg-slate-950 border border-slate-850 p-2.5 rounded text-[10px] text-gray-400 leading-relaxed font-sans max-h-24 overflow-y-auto">
                {analysisText ? (
                  <p className="animate-fade-in">{analysisText}</p>
                ) : latestImage ? (
                  <p>{latestImage.aiSummary}</p>
                ) : (
                  <p className="text-slate-600 italic">Uplink image telemetry to run diagnostics.</p>
                )}
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
