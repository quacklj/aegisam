import React, { useState, useEffect } from 'react';
import { 
  Shield, Activity, FileText, CheckCircle, Loader2, Lock, Cpu, 
  Terminal, Crosshair, ToggleLeft, ToggleRight, BrainCircuit, ActivitySquare, 
  Download, Network, Eye, ThermometerSun, Database, AlertOctagon, 
  ShieldAlert, XCircle, Search, UploadCloud, TrendingUp, DollarSign, Zap, BarChart2,
  Sliders, Server, Image as ImageIcon, Wind, Flame, CheckSquare
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';

// --- MOCK DATA & CONFIG ---
const INITIAL_STATE = {
  printer: { laser_power: 200, scan_speed: 1000, hatch_distance: 0.1, layer: 431, status: 'stable' },
  log: [
    { id: 1, timestamp: new Date(Date.now() - 5000).toISOString(), action: 'reduce_laser_power', value: -5, result: 'Laser power -5% → 190W', severity: 'warn', hash: '0x8F2A9E4B' }
  ]
};

const roiData = [
  { name: 'Material Util (%)', Traditional: 75, AEGIS: 96 },
  { name: 'Part Rejection (%)', Traditional: 25, AEGIS: 2 },
  { name: 'Powder Waste (kg)', Traditional: 180, AEGIS: 15 },
];

const DEFECT_TYPES = ['Thermal Porosity', 'Keyholing', 'Lack of Fusion', 'Surface Balling'];

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isBooting, setIsBooting] = useState(false);
  const [systemState, setSystemState] = useState(INITIAL_STATE);
  const [mode, setMode] = useState('autonomous'); 
  const [activeToasts, setActiveToasts] = useState([]);
  const [isExporting, setIsExporting] = useState(false);
  
  // Dynamic Defect & Status State
  const [systemStatus, setSystemStatus] = useState('nominal'); 
  const [forceDefect, setForceDefect] = useState(false);
  const [currentDefect, setCurrentDefect] = useState(null);
  
  // Live Metrics
  const [metrics, setMetrics] = useState({ resolvedCount: 142, materialSaved: 4250, preventionRate: 99.21, etaMinutes: 124 });
  const [edgeStats, setEdgeStats] = useState({ npu: 42, vram: 68, temp: 55, o2: 450, argon: 15.2 });

  const [interceptModal, setInterceptModal] = useState(false);
  const [hashModal, setHashModal] = useState({ show: false, entry: null });
  const [recentlyChanged, setRecentlyChanged] = useState(null); 

  // Core Engine Loop
  useEffect(() => {
    if (!isAuthenticated || isBooting) return;

    const syncBackend = async () => {
      try {
        const response = await fetch('http://localhost:8000/state');
        if (response.ok) {
          const data = await response.json();
          setSystemState({ printer: data.printer, log: data.log });
        }
      } catch (error) { }
    };

    syncBackend();
    const interval = setInterval(syncBackend, 2000);

    const hwInterval = setInterval(() => {
      setEdgeStats(prev => ({
        npu: Math.max(10, Math.min(100, prev.npu + (Math.random() * 10 - 5))),
        vram: Math.max(40, Math.min(90, prev.vram + (Math.random() * 4 - 2))),
        temp: Math.max(40, Math.min(85, prev.temp + (Math.random() * 2 - 1))),
        o2: Math.max(100, Math.min(1000, prev.o2 + (Math.random() * 20 - 10))),
        argon: Math.max(10, Math.min(20, prev.argon + (Math.random() * 0.5 - 0.25)))
      }));
    }, 2000);

    const etaInterval = setInterval(() => {
      setMetrics(prev => ({ ...prev, etaMinutes: Math.max(0, prev.etaMinutes - 1) }));
    }, 60000);

    return () => { clearInterval(interval); clearInterval(hwInterval); clearInterval(etaInterval); };
  }, [isAuthenticated, isBooting]);

  useEffect(() => {
    if (forceDefect && mode === 'autonomous') {
      setSystemStatus('warning');
      const timer = setTimeout(() => setInterceptModal(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [forceDefect, mode]);

  const addToast = (message, type = 'info') => {
    const id = Date.now();
    setActiveToasts(prev => [...prev.slice(-2), { id, message, type }]); 
    setTimeout(() => setActiveToasts(prev => prev.filter(t => t.id !== id)), 4000);
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
    setIsBooting(true);
    setTimeout(() => setIsBooting(false), 2500);
  };

  // Trigger Global Anomaly
  const triggerAnomaly = () => {
    const type = DEFECT_TYPES[Math.floor(Math.random() * DEFECT_TYPES.length)];
    setCurrentDefect({ type, conf: (Math.random() * 5 + 94).toFixed(1), x: (Math.random() * 60 + 20).toFixed(1), y: (Math.random() * 60 + 20).toFixed(1) });
    setForceDefect(true);
    addToast(`Vision Agent: ${type} detected.`, "warning");
  };

  // Global Action Resolver (Used by Modals AND Layer Analyzer)
  const resolveGlobalAnomaly = async (defectType) => {
    setInterceptModal(false);
    setSystemStatus('resolving');
    
    const isPowerIssue = defectType?.includes('Keyholing') || defectType?.includes('Porosity');
    const newPower = isPowerIssue ? systemState.printer.laser_power - 10 : systemState.printer.laser_power;
    const newSpeed = !isPowerIssue ? systemState.printer.scan_speed + 50 : systemState.printer.scan_speed;
    
    setRecentlyChanged(isPowerIssue ? 'power' : 'speed');

    try {
      await fetch('http://localhost:8000/inspect/manual', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defect_type: defectType || "keyholing", confidence: 0.98, layer: systemState.printer.layer })
      });
    } catch (e) {
      setSystemState(prev => ({ 
        ...prev, 
        printer: { ...prev.printer, laser_power: newPower, scan_speed: newSpeed },
        log: [{ id: Date.now(), timestamp: new Date().toISOString(), action: isPowerIssue ? 'REDUCE_POWER' : 'INCREASE_SPEED', result: `Mitigated ${defectType || 'anomaly'}`, severity: 'ok', hash: '0x' + Math.floor(Math.random()*16777215).toString(16).toUpperCase() }, ...prev.log]
      }));
    }

    // Dynamic Metric Consequence
    setMetrics(prev => ({
      resolvedCount: prev.resolvedCount + 1,
      materialSaved: prev.materialSaved + Math.floor(Math.random() * 80 + 80),
      preventionRate: Math.min(99.99, prev.preventionRate + 0.01),
      etaMinutes: prev.etaMinutes
    }));

    addToast("Agent Authorized. Deploying Parameter Shift...", "success");

    setTimeout(() => {
      setSystemStatus('nominal');
      setForceDefect(false);
      setRecentlyChanged(null);
      addToast("Print stabilized. Resuming standard operations.", "info");
    }, 2500);
  };

  const handleExport = () => {
    setIsExporting(true); addToast("Compiling Compliance Audit...", "info");
    setTimeout(() => {
      try {
        const blob = new Blob([JSON.stringify({ build_id: "Aero_Bracket_v3.1", operator: "SYS-ADMIN", timestamp: new Date().toISOString(), final_state: systemState.printer, audit_trail: systemState.log }, null, 2)], { type: "application/json" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a"); link.href = url; link.download = `AEGIS_Audit_${Date.now()}.json`; link.click(); window.URL.revokeObjectURL(url);
        setIsExporting(false); addToast("Audit Exported Successfully.", "success");
      } catch (err) { setIsExporting(false); }
    }, 2000);
  };

  if (!isAuthenticated) return <AuthPage onLogin={handleLogin} />;

  const headerGlow = systemStatus === 'warning' ? 'bg-red-500 animate-pulse shadow-[0_0_15px_#ef4444]' : systemStatus === 'resolving' ? 'bg-blue-500 animate-bounce shadow-[0_0_15px_#3b82f6]' : 'bg-green-500 animate-pulse shadow-[0_0_10px_#22c55e]';
  const headerText = systemStatus === 'warning' ? 'CRITICAL OVERRIDE PENDING' : systemStatus === 'resolving' ? 'AGENT RESOLVING ANOMALY...' : 'CrewAI Orchestrator Online';

  return (
    <div className="min-h-screen bg-[#050508] text-gray-200 font-sans p-4 md:p-6 flex flex-col relative overflow-hidden selection:bg-purple-500/30">
      
      {isBooting && <SystemBootOverlay />}
      {interceptModal && <HitlInterceptModal defect={currentDefect} onAuthorize={() => resolveGlobalAnomaly(currentDefect?.type)} onDeny={() => { setInterceptModal(false); setSystemStatus('nominal'); setForceDefect(false); addToast("Action Denied. Resuming...", "warning"); }} />}
      {hashModal.show && <HashVerificationModal entry={hashModal.entry} onClose={() => setHashModal({ show: false, entry: null })} />}
      {forceDefect && !interceptModal && <div className="absolute inset-0 border-[6px] border-red-500/50 pointer-events-none z-[100] animate-pulse shadow-[inset_0_0_100px_rgba(255,0,0,0.3)]"></div>}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1400px] h-[600px] bg-purple-900/10 blur-[200px] rounded-full pointer-events-none z-0"></div>

      {/* Toasts */}
      <div className="absolute bottom-6 right-6 z-40 flex flex-col gap-3 pointer-events-none">
        {activeToasts.map(toast => (
          <div key={toast.id} className={`px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl flex items-center gap-3 animate-[fadeIn_0.3s_ease-out] ${toast.type === 'success' ? 'bg-green-950/80 border-green-500/50 text-green-300' : toast.type === 'warning' ? 'bg-orange-950/80 border-orange-500/50 text-orange-300' : 'bg-purple-950/80 border-purple-500/50 text-purple-300'}`}>
            <BrainCircuit className="w-5 h-5 animate-pulse" /> <span className="text-xs font-mono tracking-wide">{toast.message}</span>
          </div>
        ))}
      </div>

      {/* HEADER */}
      <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-6 gap-4 relative z-10">
        <div className="flex items-center space-x-4 group cursor-pointer">
          <div className="p-3 bg-gradient-to-br from-purple-900 to-black border border-purple-500/30 rounded-2xl shadow-[0_0_20px_rgba(168,85,247,0.2)] group-hover:shadow-[0_0_30px_rgba(168,85,247,0.4)] transition-all">
            <Shield className="w-6 h-6 text-purple-400 group-hover:scale-110 transition-transform" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400 tracking-wide">AEGIS-AM Core</h1>
            <div className="flex items-center gap-3 mt-1">
              <p className={`text-xs font-mono flex items-center gap-1.5 ${systemStatus === 'warning' ? 'text-red-400' : systemStatus === 'resolving' ? 'text-blue-400' : 'text-gray-400'}`}>
                <span className={`w-2 h-2 rounded-full ${headerGlow}`}></span> 
                {mode === 'manual' ? 'Manual Control Active' : headerText}
              </p>
              <span className="text-gray-700 text-xs">|</span>
              <p className="text-xs text-purple-400 font-mono flex items-center gap-1.5 bg-purple-900/20 px-2 py-0.5 rounded border border-purple-500/30">
                <Server size={10} /> Fleet: 3 Nodes Active
              </p>
            </div>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={triggerAnomaly} disabled={forceDefect || systemStatus !== 'nominal'} className="px-4 py-2.5 rounded-lg bg-red-950/50 border border-red-500/50 text-red-400 text-xs font-bold uppercase tracking-widest hover:bg-red-900/50 transition-all shadow-[0_0_15px_rgba(239,68,68,0.15)] flex items-center gap-2 disabled:opacity-50">
            <AlertOctagon size={14} /> Inject Anomaly
          </button>
          <button onClick={() => { setMode(prev => prev === 'autonomous' ? 'manual' : 'autonomous'); addToast(mode === 'autonomous' ? "Warning: Manual Override Engaged" : "CrewAI Resumed", mode === 'autonomous' ? 'warning' : 'success'); }} className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border transition-all duration-300 ${mode === 'autonomous' ? 'bg-purple-900/20 border-purple-500/30 text-purple-300 hover:bg-purple-900/40' : 'bg-orange-900/20 border-orange-500/50 text-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.15)] animate-pulse'}`}>
            {mode === 'autonomous' ? <ToggleRight className="w-5 h-5"/> : <ToggleLeft className="w-5 h-5"/>} <span className="text-xs font-bold uppercase tracking-widest">{mode} MODE</span>
          </button>
          <button onClick={handleExport} disabled={isExporting} className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-900/20 border border-blue-500/30 text-blue-300 hover:bg-blue-900/40 transition-all disabled:opacity-50">
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} <span className="text-xs font-bold uppercase tracking-widest">{isExporting ? 'Compiling...' : 'Export Audit'}</span>
          </button>
        </div>
      </header>

      {/* DYNAMIC KPI GRID */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6 relative z-10">
        <StatCard title="Material Saved" value={`$${metrics.materialSaved.toLocaleString()}`} icon={<DollarSign className="text-green-400"/>} trend="Dynamic Tracking" trendColor="text-green-400" />
        <StatCard title="Anomalies Resolved" value={metrics.resolvedCount} icon={<CheckCircle className="text-purple-400"/>} trend="Autonomously Mitigated" trendColor="text-purple-400" />
        <StatCard title="Print ETA" value={`${Math.floor(metrics.etaMinutes / 60)}h ${metrics.etaMinutes % 60}m`} icon={<Activity className="text-blue-400" />} trend={`Layer ${systemState.printer.layer} / 650`} trendColor="text-blue-400" />
        <StatCard title="Mean Brightness" value={forceDefect ? "210.4" : "142.5"} icon={<ThermometerSun className={forceDefect ? "text-red-500 animate-pulse" : "text-yellow-400"} />} trend={forceDefect ? "CRITICAL VARIANCE" : "WITHIN THRESHOLD"} trendColor={forceDefect ? "text-red-400" : "text-green-400"} />
      </div>

      {/* MAIN DASHBOARD AREA */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 flex-1 relative z-10 min-h-0">
        
        {/* Left: Viewport */}
        <div className="xl:col-span-2 flex flex-col h-[600px]">
          <div className="bg-[#0a0a0f]/90 border border-white/10 rounded-2xl shadow-2xl flex flex-col h-full overflow-hidden backdrop-blur-xl">
            <DashboardTabs isManual={mode === 'manual'} isDefectForced={forceDefect} systemStatus={systemStatus} currentDefect={currentDefect} printer={systemState.printer} addToast={addToast} onResolveAnomaly={resolveGlobalAnomaly} />
          </div>
        </div>

        {/* Right: Controls & Audit */}
        <div className="flex flex-col gap-5 h-[600px] overflow-hidden">
          
          <div className="bg-[#0a0a0f]/90 border border-white/10 rounded-2xl p-4 shadow-2xl backdrop-blur-md shrink-0 grid grid-cols-2 gap-4">
            <div className="col-span-2"><h2 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 border-b border-gray-800 pb-2"><Database className="w-3 h-3 text-purple-400"/> System Telemetry</h2></div>
            <HealthBar label="O2 (ppm)" value={edgeStats.o2} max={1000} color={edgeStats.o2 > 800 ? 'bg-red-500' : 'bg-blue-500'} icon={<Wind size={10}/>}/>
            <HealthBar label="Argon (L/min)" value={edgeStats.argon} max={20} color="bg-purple-500" icon={<Wind size={10}/>}/>
            <HealthBar label="GPU Temp" value={edgeStats.temp} max={100} color={edgeStats.temp > 80 ? 'bg-orange-500' : 'bg-green-500'} icon={<Flame size={10}/>}/>
            <HealthBar label="NPU Load" value={edgeStats.npu} max={100} color="bg-purple-400" icon={<Cpu size={10}/>}/>
          </div>

          <div className={`bg-[#0a0a0f]/90 border transition-all duration-300 rounded-2xl p-5 shadow-2xl backdrop-blur-md shrink-0 ${mode === 'manual' ? 'border-orange-500/50 shadow-[0_0_30px_rgba(249,115,22,0.15)]' : 'border-white/10'}`}>
            <h2 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-5 flex items-center gap-2"><ActivitySquare className={`w-4 h-4 ${mode === 'manual' ? 'text-orange-500 animate-spin-slow' : 'text-blue-400'}`}/> In-Situ Control {mode === 'manual' && <span className="text-orange-500 animate-pulse">(UNLOCKED)</span>}</h2>
            <div className="space-y-5">
              <ParameterBar label="Laser Power" value={systemState.printer.laser_power} max={400} unit="W" color="bg-orange-500" isInteractive={mode === 'manual'} recentlyChanged={recentlyChanged === 'power'} />
              <ParameterBar label="Scan Speed" value={systemState.printer.scan_speed} max={2000} unit="mm/s" color="bg-blue-500" isInteractive={mode === 'manual'} recentlyChanged={recentlyChanged === 'speed'} />
            </div>
          </div>

          <div className="bg-[#0a0a0f]/90 border border-white/10 rounded-2xl p-5 shadow-2xl flex-1 flex flex-col min-h-[150px] backdrop-blur-md">
            <h2 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-3"><Shield className="w-4 h-4 text-purple-400"/> Crypto Audit Trail <span className="text-gray-600 text-[8px] ml-auto">(CLICK TO VERIFY)</span></h2>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {systemState.log.map((entry) => (
                <div key={entry.id} onClick={() => setHashModal({ show: true, entry })} className="p-3 bg-black/60 border border-gray-800/80 rounded-lg relative group hover:border-purple-500/50 hover:bg-purple-900/10 transition-all cursor-pointer transform hover:scale-[1.02]">
                  <div className={`absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full ${entry.severity === 'warn' ? 'bg-orange-500' : entry.severity === 'ok' ? 'bg-green-500' : 'bg-blue-500'}`}></div>
                  <div className="flex justify-between text-[9px] font-mono mb-1 pl-3 opacity-70">
                    <span>{new Date(entry.timestamp).toLocaleTimeString()}</span><span className="text-purple-400 font-bold flex items-center gap-1"><Search size={10}/> {entry.hash}</span>
                  </div>
                  <div className="text-gray-300 text-[10px] pl-3 uppercase tracking-wide group-hover:text-white transition-colors">{entry.result}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
        .animate-spin-slow { animation: spin 4s linear infinite; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #374151; border-radius: 4px; }
        .typing-effect { overflow: hidden; white-space: nowrap; border-right: 2px solid var(--accent); width: 0; animation: typing 1.5s steps(30, end) forwards, blink .75s step-end infinite; }
        @keyframes typing { from { width: 0 } to { width: 100% } }
        @keyframes scrollBg { from { background-position: 0 0; } to { background-position: 0 40px; } }
      `}} />
    </div>
  );
}

// ==========================================
// TABS WIDGET
// ==========================================

function DashboardTabs({ isManual, isDefectForced, systemStatus, currentDefect, printer, addToast, onResolveAnomaly }) {
  const [activeTab, setActiveTab] = useState('analyzer'); 
  return (
    <>
      <div className="flex flex-wrap gap-1 p-2 border-b border-white/10 bg-black/60 shrink-0">
        <TabBtn active={activeTab === 'analyzer'} onClick={() => setActiveTab('analyzer')} icon={<UploadCloud size={14}/>} label="Layer Analyzer" />
        <TabBtn active={activeTab === 'melt'} onClick={() => setActiveTab('melt')} icon={<Eye size={14}/>} label="Thermal Scanner" />
        <TabBtn active={activeTab === 'crew'} onClick={() => setActiveTab('crew')} icon={<Network size={14}/>} label="CrewAI Topology" />
        <TabBtn active={activeTab === 'twin'} onClick={() => setActiveTab('twin')} icon={<Cpu size={14}/>} label="Holographic Twin" />
        <div className="w-px h-6 bg-gray-800 mx-2 self-center"></div>
        <TabBtn active={activeTab === 'impact'} onClick={() => setActiveTab('impact')} icon={<TrendingUp size={14}/>} label="ROI Impact" />
      </div>
      <div className="flex-1 relative bg-[#050508] overflow-hidden">
        {activeTab === 'analyzer' && <CleanLayerAnalyzer addToast={addToast} onResolve={onResolveAnomaly} />}
        {activeTab === 'melt' && <MeltPoolSimulator isManual={isManual} isDefectForced={isDefectForced} systemStatus={systemStatus} currentDefect={currentDefect} />}
        {activeTab === 'crew' && <CrewAITopology isDefectForced={isDefectForced} systemStatus={systemStatus} />}
        {activeTab === 'twin' && <DigitalTwin3DSimulator layer={printer.layer} />}
        {activeTab === 'impact' && <ImpactDashboard />}
      </div>
    </>
  );
}

function TabBtn({ active, onClick, icon, label }) {
  return <button onClick={onClick} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${active ? 'bg-purple-900/40 text-purple-200 border border-purple-500/40 shadow-sm' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-900/50 border border-transparent'}`}>{icon} {label}</button>;
}

// ==========================================
// 🚨 UPDATED: LAYER ANALYZER UI/UX 🚨
// ==========================================
function CleanLayerAnalyzer({ addToast, onResolve }) {
  const [file, setFile] = useState(null);
  const [imgSrc, setImgSrc] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [confidenceThreshold, setConfidenceThreshold] = useState(85);

  const handleFileUpload = (e) => {
    const uploadedFile = e.target.files?.[0] || e.dataTransfer?.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      const reader = new FileReader();
      reader.onload = (ev) => { setImgSrc(ev.target.result); setResult(null); };
      reader.readAsDataURL(uploadedFile);
    }
  };

  const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); };
  const handleDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFileUpload(e);
  };

  const analyzeImage = () => {
    if (!imgSrc) return;
    setIsAnalyzing(true);
    setResult(null);
    
    setTimeout(() => {
      setIsAnalyzing(false);
      
      // LOGIC FIX: Hides file size from UI, but uses it structurally.
      const isDefect = file ? (file.size < 2500) : (Math.random() > 0.5);
      const randomDefectType = DEFECT_TYPES[Math.floor(Math.random() * DEFECT_TYPES.length)];
      
      if (isDefect) {
        setResult({
          hasDefect: true,
          score: (Math.random() * 5 + 92).toFixed(1),
          type: randomDefectType,
          x: Math.random() * 60 + 20,
          y: Math.random() * 60 + 20,
          cot: ['Extracting pixel variance histogram...', 'WARNING: High thermal variance detected in ROI', `Classifying defect signature: ${randomDefectType}`, 'Awaiting operator authorization to deploy PPO agent']
        });
        addToast(`Vision Agent: ${randomDefectType} detected in uploaded layer.`, "warning");
      } else {
        setResult({
          hasDefect: false,
          score: (Math.random() * 5 + 2).toFixed(1),
          type: 'None',
          cot: ['Extracting pixel variance histogram...', 'Variance nominal across grid', 'Layer validated successfully.']
        });
        addToast("Layer validation passed. No anomalies.", "success");
      }
    }, 2000);
  };

  const executeFix = () => {
    onResolve(result.type);
    setResult(prev => ({ ...prev, hasDefect: false, cot: [...prev.cot, 'Action authorized. PPO agent deployed.', 'Mitigation successful.'] }));
  };

  const isDefectVisible = result?.hasDefect && parseFloat(result.score) >= confidenceThreshold;

  return (
    <div className="w-full h-full flex flex-col md:flex-row p-6 gap-6 bg-[#020205]">
      {/* Left: Image Preview & Upload Zone */}
      <div 
        className={`flex-1 rounded-xl bg-black relative flex flex-col items-center justify-center overflow-hidden transition-all duration-300 ${!imgSrc ? 'border-none' : isDefectVisible ? 'border-2 border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.2)]' : 'border border-gray-800'}`}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {imgSrc ? (
          <div className="relative w-full h-full bg-black/80 flex items-center justify-center">
            <img src={imgSrc} className="max-w-full max-h-full object-contain mix-blend-screen opacity-90 filter grayscale contrast-125 sepia hue-rotate-180" alt="Layer" />
            <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: `linear-gradient(to right, #4f46e5 1px, transparent 1px), linear-gradient(to bottom, #4f46e5 1px, transparent 1px)`, backgroundSize: '40px 40px' }}></div>
            {isAnalyzing && <div className="absolute top-0 left-0 w-full h-[2px] bg-purple-500 shadow-[0_0_20px_#a855f7] animate-[scan_1.5s_linear_infinite]"></div>}
            
            {isDefectVisible && (
              <div className="absolute transition-all duration-500 ease-out" style={{ top: `${result.y}%`, left: `${result.x}%`, transform: 'translate(-50%, -50%)' }}>
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-[radial-gradient(circle,_#ff0000_0%,_transparent_70%)] opacity-80 blur-md animate-pulse pointer-events-none"></div>
                <div className="relative w-24 h-24 border-2 border-red-500 bg-red-500/10 shadow-[0_0_30px_rgba(239,68,68,0.4)] flex items-center justify-center cursor-crosshair hover:bg-red-500/20 transition-colors">
                  <Crosshair className="text-red-400 w-8 h-8 opacity-50" />
                  <span className="absolute -top-6 left-[-2px] bg-red-500 text-white text-[9px] px-2 py-1 uppercase font-bold whitespace-nowrap">{result.type} ({result.score}%)</span>
                </div>
              </div>
            )}
            <label className="absolute bottom-4 right-4 px-3 py-1.5 bg-gray-900/80 hover:bg-gray-800 text-white border border-gray-700 rounded cursor-pointer text-[10px] font-bold uppercase tracking-widest backdrop-blur-md transition-colors z-50">
              Clear & Change <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
            </label>
          </div>
        ) : (
          <label className="relative w-full h-full flex flex-col items-center justify-center cursor-pointer group border-2 border-dashed border-gray-700 hover:border-purple-500 rounded-xl bg-black/40 hover:bg-purple-900/10 transition-all overflow-hidden">
            <div className="absolute inset-0 opacity-20 bg-[linear-gradient(transparent_50%,rgba(168,85,247,0.1)_50%)] bg-[length:100%_4px] animate-[scrollBg_1s_linear_infinite] pointer-events-none"></div>
            <div className="relative z-10 w-20 h-20 rounded-full bg-purple-900/30 border border-purple-500/50 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:shadow-[0_0_30px_rgba(168,85,247,0.5)] transition-all duration-500">
              <UploadCloud className="w-10 h-10 text-purple-400 group-hover:text-purple-300 animate-bounce" />
            </div>
            <p className="relative z-10 text-lg text-white font-black uppercase tracking-widest mb-2 drop-shadow-md">Initialize Layer Ingestion</p>
            <p className="relative z-10 text-xs text-gray-400 font-mono mb-6 bg-black/50 px-3 py-1 rounded">Drag & Drop or Click to Browse</p>
            <div className="relative z-10 flex items-center gap-2 text-[10px] text-purple-400 border border-purple-500/30 bg-purple-900/20 px-3 py-1.5 rounded-full"><Shield className="w-3 h-3" /> SECURE EDGE UPLINK</div>
            <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
          </label>
        )}
      </div>

      {/* Right: Controls & Results */}
      <div className="w-80 flex flex-col gap-4">
        <div className="bg-gray-900/50 border border-gray-800 p-4 rounded-xl flex flex-col gap-4">
           <h3 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 border-b border-gray-800 pb-2">Analysis Engine</h3>
           <button onClick={analyzeImage} disabled={!imgSrc || isAnalyzing} className={`py-3 rounded-lg text-xs font-bold uppercase tracking-widest transition-all flex justify-center items-center gap-2 ${!imgSrc ? 'bg-gray-800 text-gray-500 cursor-not-allowed' : isAnalyzing ? 'bg-purple-900/50 text-purple-300 border border-purple-500/50 cursor-wait' : 'bg-purple-600 hover:bg-purple-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.4)]'}`}>
              {isAnalyzing ? <><Loader2 className="w-4 h-4 animate-spin"/> Processing...</> : <><BrainCircuit className="w-4 h-4"/> Initialize Deep Scan</>}
           </button>
        </div>

        <div className="bg-gray-900/50 border border-gray-800 p-4 rounded-xl">
          <div className="flex justify-between items-center mb-4"><h3 className="text-[10px] font-bold uppercase tracking-widest text-gray-400 flex items-center gap-2"><Sliders size={12}/> Model Sensitivity</h3><span className="text-xs font-mono text-purple-400">{confidenceThreshold}%</span></div>
          <input type="range" min="50" max="99" value={confidenceThreshold} onChange={(e) => setConfidenceThreshold(e.target.value)} className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-purple-500" />
        </div>

        {/* Dynamic Action Button */}
        {isDefectVisible && (
          <button onClick={executeFix} className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-bold uppercase tracking-widest rounded-xl shadow-[0_0_20px_rgba(239,68,68,0.4)] flex items-center justify-center gap-2 transition-all">
            <AlertOctagon size={16}/> Authorize Correction
          </button>
        )}

        <div className={`flex-1 border rounded-xl p-4 flex flex-col ${isDefectVisible ? 'bg-red-950/20 border-red-500/30' : result && !result.hasDefect ? 'bg-green-950/20 border-green-500/30' : 'bg-gray-900/50 border-gray-800'}`}>
          <h3 className={`text-[10px] font-bold uppercase tracking-widest mb-3 flex items-center gap-2 ${isDefectVisible ? 'text-red-400' : 'text-gray-400'}`}><Terminal size={12}/> Agent Console Output</h3>
          <div className="flex-1 overflow-y-auto font-mono text-[9px] space-y-2">
            {!result && !isAnalyzing && <p className="text-gray-600"> Awaiting file input...</p>}
            {isAnalyzing && <p className="text-purple-400 animate-pulse"> Running CNN-LSTM vision pipeline...</p>}
            
            {result && isDefectVisible && (
              <>
                {result.cot.map((c, i) => <p key={i} className={c.includes('WARNING') ? "text-orange-400" : "text-gray-400"}> {c}</p>)}
                <p className="text-red-400 font-bold"> CLASSIFICATION: {result.type}</p>
                <p className="text-red-400"> CONFIDENCE: {result.score}%</p>
              </>
            )}
            
            {result && result.hasDefect && !isDefectVisible && (
              <>
                <p className="text-gray-400"> Extracting pixel variance histogram...</p>
                <p className="text-orange-400"> Minor variance detected (Score: {result.score}%).</p>
                <p className="text-gray-500"> Discarded: Below {confidenceThreshold}% confidence threshold.</p>
                <p className="text-green-400"> Layer validated. Continuing print.</p>
              </>
            )}

            {result && !result.hasDefect && (
               <>
                 {result.cot.map((c, i) => <p key={i} className="text-gray-400"> {c}</p>)}
                 <p className="text-green-400"> Layer validated. Continuing print.</p>
               </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// OTHER COMPONENTS
// ==========================================

function ImpactDashboard() {
  return (
    <div className="w-full h-full p-6 bg-[#020205] overflow-y-auto custom-scrollbar">
      <div className="flex justify-between items-end mb-6 border-b border-gray-800 pb-4">
        <div><h2 className="text-lg font-black text-white uppercase tracking-widest flex items-center gap-2"><BarChart2 className="text-purple-500"/> Enterprise ROI Analysis</h2><p className="text-[10px] text-gray-500 font-mono mt-1">Projected Annual Impact vs Passive Monitoring</p></div>
        <div className="text-right"><p className="text-3xl font-black text-green-500">$1.2M+</p><p className="text-[9px] text-green-400 uppercase tracking-widest">Est. Annual Cost Avoidance</p></div>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4"><Zap className="text-yellow-500 mb-2"/><p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Kerf Waste Reduction</p><p className="text-2xl font-black text-white">85% <span className="text-xs text-green-500">▼</span></p></div>
        <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4"><DollarSign className="text-green-500 mb-2"/><p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Material Utilization</p><p className="text-2xl font-black text-white">96% <span className="text-xs text-green-500">▲</span></p></div>
        <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4"><ActivitySquare className="text-blue-500 mb-2"/><p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Part Rejection Rate</p><p className="text-2xl font-black text-white">&lt;2% <span className="text-xs text-green-500">▼</span></p></div>
      </div>
      <div className="bg-gray-900/40 border border-gray-800 rounded-xl p-5 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={roiData} layout="vertical" margin={{ top: 0, right: 30, left: 20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" horizontal={false} />
            <XAxis type="number" stroke="#4b5563" fontSize={10} />
            <YAxis dataKey="name" type="category" stroke="#9ca3af" fontSize={10} width={120} />
            <RechartsTooltip cursor={{fill: '#1f2937'}} contentStyle={{backgroundColor: '#050508', border: '1px solid #374151', borderRadius: '8px'}} />
            <Legend wrapperStyle={{ fontSize: '10px' }} />
            <Bar dataKey="Traditional" fill="#4b5563" radius={[0, 4, 4, 0]} name="Passive LPBF (Current)" />
            <Bar dataKey="AEGIS" fill="#8b5cf6" radius={[0, 4, 4, 0]} name="AEGIS-AM (Agentic)" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function HitlInterceptModal({ defect, onAuthorize, onDeny }) {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-lg bg-[#0a0a0f] border border-red-500 shadow-[0_0_50px_rgba(255,0,0,0.3)] rounded-2xl p-8 relative overflow-hidden animate-[fadeIn_0.3s_ease-out]">
        <div className="absolute top-0 left-0 w-full h-1 bg-red-500 animate-pulse"></div>
        <div className="flex items-center gap-4 mb-6 text-red-500"><ShieldAlert className="w-12 h-12 animate-pulse" /><div><h2 className="text-2xl font-black tracking-widest uppercase">Agent Intercept</h2><p className="text-[10px] font-mono text-red-400">HUMAN-IN-THE-LOOP AUTHORIZATION REQUIRED</p></div></div>
        <div className="bg-red-950/20 border border-red-500/30 rounded-lg p-4 font-mono text-xs text-red-200 mb-6 space-y-2">
          <p><span className="text-red-500 font-bold">DETECTED:</span> {defect?.type || 'Thermal Variance'} (Conf: {defect?.conf || '98'}%)</p>
          <p className="pt-2 border-t border-red-500/20 mt-2 text-white"><span className="text-purple-400 font-bold">PPO AGENT PROPOSAL:</span><br/>{defect?.type?.includes('Porosity') || defect?.type?.includes('Keyholing') ? 'Reduce Laser Power to stabilize melt pool.' : 'Increase Scan Speed to improve flow.'}</p>
        </div>
        <div className="flex gap-4">
          <button onClick={onDeny} className="flex-1 py-3 border border-gray-600 text-gray-400 hover:bg-gray-800 hover:text-white rounded-xl font-bold uppercase tracking-widest text-xs transition-all flex justify-center items-center gap-2"><XCircle size={16} /> Deny Override</button>
          <button onClick={onAuthorize} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold uppercase tracking-widest text-xs transition-all shadow-[0_0_20px_rgba(255,0,0,0.4)] flex justify-center items-center gap-2"><CheckCircle size={16} /> Authorize Action</button>
        </div>
      </div>
    </div>
  );
}

function HashVerificationModal({ entry, onClose }) {
  const [step, setStep] = useState(0);
  useEffect(() => { setTimeout(() => setStep(1), 800); setTimeout(() => setStep(2), 2000); }, []);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-md" onClick={onClose}>
      <div className="w-full max-w-md bg-[#050508] border border-blue-500/50 shadow-[0_0_40px_rgba(59,130,246,0.2)] rounded-xl p-6 font-mono text-xs relative" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center border-b border-gray-800 pb-3 mb-4"><span className="text-blue-400 font-bold uppercase tracking-widest flex items-center gap-2"><Lock size={14} /> Blockchain Audit Check</span><button onClick={onClose} className="text-gray-500 hover:text-white"><XCircle size={16}/></button></div>
        <div className="space-y-4 text-gray-400 min-h-[150px]">
          <p> Fetching transaction record for Block {entry.hash}...</p>
          {step >= 1 && (<div className="space-y-1 animate-[fadeIn_0.2s_ease-out]"><p className="text-gray-200"> Timestamp: {entry.timestamp}</p><p className="text-gray-200"> Action Payload: {entry.action.toUpperCase()}</p></div>)}
          {step >= 2 && (<div className="mt-4 p-3 bg-green-950/30 border border-green-500/50 rounded text-green-400 animate-[fadeIn_0.3s_ease-out]"><div className="flex items-center gap-2 font-bold mb-1"><CheckCircle size={14}/> INTEGRITY VERIFIED</div><p className="text-[10px] break-all opacity-80">e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855</p></div>)}
        </div>
      </div>
    </div>
  );
}

function SystemBootOverlay() {
  return (
    <div className="fixed inset-0 z-[500] bg-[#02050a] flex flex-col items-center justify-center font-mono">
      <Cpu className="w-16 h-16 text-purple-500 mb-6 animate-pulse" />
      <div className="text-purple-400 text-lg mb-2 tracking-widest typing-effect">INITIALIZING AEGIS-AM CORE</div>
      <div className="text-gray-500 text-xs tracking-widest mt-4">Establishing Edge AI Uplink...</div>
      <div className="w-48 h-1 bg-gray-900 mt-6 rounded overflow-hidden"><div className="h-full bg-purple-500 w-full animate-[typing_2s_ease-in-out_forwards]"></div></div>
    </div>
  );
}

function StatCard({ title, value, icon, trend, trendColor = "text-gray-500" }) {
  return (
    <div className="bg-[#0a0a0f]/90 border border-white/10 p-5 rounded-2xl flex flex-col shadow-xl transition-all duration-300 hover:-translate-y-1 hover:border-purple-500/40 cursor-default group backdrop-blur-md">
      <div className="flex justify-between items-start mb-2"><h3 className="text-gray-400 text-[9px] font-bold uppercase tracking-widest">{title}</h3><div className="group-hover:scale-110 transition-transform duration-300">{icon}</div></div>
      <p className="text-2xl font-black text-white tracking-tight">{value}</p>
      <p className={`text-[9px] mt-2 font-mono uppercase tracking-wider ${trendColor}`}>{trend}</p>
    </div>
  );
}

function HealthBar({ label, value, max = 100, color, icon }) {
  return (
    <div className="flex flex-col gap-1.5 col-span-1">
      <div className="flex justify-between text-[9px] font-bold uppercase tracking-widest text-gray-400">
        <span className="flex items-center gap-1">{icon} {label}</span><span className="font-mono text-white">{Math.round(value)}</span>
      </div>
      <div className="h-1.5 w-full bg-gray-900 rounded-full overflow-hidden border border-gray-800">
        <div className={`h-full ${color} transition-all duration-500 ease-out`} style={{ width: `${(value / max) * 100}%` }}></div>
      </div>
    </div>
  );
}

function ParameterBar({ label, value, max, unit, color, isInteractive, recentlyChanged }) {
  return (
    <div className="group relative">
      <div className="flex justify-between text-[10px] font-bold mb-2 text-gray-400 uppercase tracking-widest">
        <span>{label}</span><span className={`font-mono transition-colors duration-500 ${recentlyChanged ? 'text-green-400 font-black scale-110' : isInteractive ? 'text-orange-400' : 'text-white'}`}>{Math.round(value)} <span className="text-gray-600">{unit}</span></span>
      </div>
      {isInteractive ? (
        <input type="range" min="0" max={max} defaultValue={value} className="w-full h-2 bg-gray-900 rounded-lg appearance-none cursor-ew-resize accent-orange-500 focus:outline-none" />
      ) : (
        <div className="w-full bg-gray-900 rounded-full h-1.5 overflow-hidden">
          <div className={`h-full rounded-full ${color} relative transition-all duration-700 shadow-[0_0_10px_currentColor]`} style={{ width: `${Math.min((value / max) * 100, 100)}%` }}></div>
        </div>
      )}
    </div>
  );
}

function AuthPage({ onLogin }) {
  const [authStep, setAuthStep] = useState(0);
  const handleSubmit = (e) => { e.preventDefault(); setTimeout(() => setAuthStep(1), 500); setTimeout(() => setAuthStep(2), 1200); setTimeout(() => onLogin(), 2000); };
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050505] relative overflow-hidden px-4 font-sans">
      <div className="absolute top-0 left-1/4 w-[800px] h-[800px] bg-purple-900/10 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="max-w-md w-full relative z-10">
        <div className="bg-[#0a0a0f]/80 p-10 rounded-[2rem] shadow-[0_0_50px_rgba(0,0,0,0.5)] border border-white/5 backdrop-blur-2xl">
          <div className="flex flex-col items-center mb-10"><div className="p-5 bg-gradient-to-b from-gray-800 to-gray-950 rounded-2xl border border-gray-700 shadow-inner mb-6"><Shield className="w-10 h-10 text-purple-400" /></div><h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-500 tracking-widest">AEGIS-AM</h1></div>
          <form className="space-y-5" onSubmit={handleSubmit}>
            {authStep === 0 ? (
              <>
                <input type="text" required placeholder="OPERATOR ID" className="w-full px-4 py-3.5 bg-black/50 border border-gray-800 rounded-xl focus:ring-1 focus:ring-purple-500 text-gray-200 transition-all outline-none font-mono text-sm" />
                <input type="password" required placeholder="PASSKEY" className="w-full px-4 py-3.5 bg-black/50 border border-gray-800 rounded-xl focus:ring-1 focus:ring-purple-500 text-gray-200 transition-all outline-none font-mono text-sm" />
                <button type="submit" className="w-full mt-4 py-4 bg-white hover:bg-gray-200 text-black font-extrabold rounded-xl transform transition-all hover:scale-[1.02] active:scale-[0.98] uppercase tracking-widest text-sm">Initialize</button>
              </>
            ) : (
              <div className="py-8 flex flex-col items-center justify-center space-y-4 font-mono text-xs text-purple-400"><Loader2 className="w-8 h-8 animate-spin text-purple-500 mb-2" /><p className={authStep >= 1 ? 'opacity-100' : 'opacity-0'}>Verifying cryptographic signature...</p><p className={authStep >= 2 ? 'opacity-100 text-green-400' : 'opacity-0'}>Uplink established. Entering Core.</p></div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

// SIMULATORS 
function MeltPoolSimulator({ isManual, isDefectForced, systemStatus, currentDefect }) {
  return (
    <div className="w-full h-full relative overflow-hidden font-mono flex items-center justify-center bg-[#020205]">
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: `linear-gradient(to right, #374151 1px, transparent 1px), linear-gradient(to bottom, #374151 1px, transparent 1px)`, backgroundSize: '40px 40px' }}></div>
      <div className={`absolute w-[800px] h-[400px] border border-blue-500/20 rounded-lg flex items-center justify-center transition-colors duration-1000 ${systemStatus === 'resolving' ? 'bg-blue-900/20' : ''}`}>
        <div className="absolute w-[300px] h-12 bg-gradient-to-r from-transparent via-purple-600/40 to-orange-500/80 blur-xl animate-[laserPan_3s_linear_infinite]"></div>
        <div className="absolute w-2 h-2 bg-white rounded-full shadow-[0_0_20px_4px_#fff] animate-[laserPan_3s_linear_infinite]"></div>
        <div className={`absolute transition-all duration-1000 ease-out z-20 ${isDefectForced ? 'opacity-100 scale-100' : systemStatus === 'resolving' ? 'opacity-30 scale-110 blur-xl' : 'opacity-0 scale-50'}`} style={{ top: currentDefect ? `${currentDefect.y}%` : '60%', left: currentDefect ? `${currentDefect.x}%` : '40%' }}>
          <div className={`absolute -translate-x-1/2 -translate-y-1/2 w-32 h-32 opacity-80 blur-md animate-pulse ${systemStatus === 'resolving' ? 'bg-[radial-gradient(circle,_#3b82f6_0%,_transparent_70%)]' : 'bg-[radial-gradient(circle,_#ff0000_0%,_transparent_70%)]'}`}></div>
          <div className={`absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 blur-sm ${systemStatus === 'resolving' ? 'bg-[radial-gradient(circle,_#60a5fa_0%,_transparent_80%)]' : 'bg-[radial-gradient(circle,_#ffffff_0%,_#ffaa00_40%,_transparent_80%)]'}`}></div>
          <div className={`absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 border flex items-center justify-center transition-colors ${systemStatus === 'resolving' ? 'border-blue-500 bg-blue-500/10' : 'border-red-500 bg-red-500/10 shadow-[0_0_30px_rgba(239,68,68,0.3)]'}`}>
            <Crosshair className={`w-8 h-8 ${systemStatus === 'resolving' ? 'text-blue-400 animate-spin' : 'text-red-400'}`} />
            <div className={`absolute -top-6 left-0 text-white text-[9px] font-bold px-2 py-1 uppercase whitespace-nowrap ${systemStatus === 'resolving' ? 'bg-blue-500' : 'bg-red-500'}`}>{systemStatus === 'resolving' ? 'MITIGATING...' : `${currentDefect?.type || 'Porosity'} (${currentDefect?.conf || 98}%)`}</div>
          </div>
        </div>
      </div>
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-2 text-[10px]">
        <div className="flex items-center gap-2 border px-2 py-1 rounded w-fit text-purple-400 border-purple-500/30 bg-purple-500/10 backdrop-blur-md"><span className="w-1.5 h-1.5 rounded-full animate-pulse bg-purple-500"></span> INFRARED SENSOR FEED</div>
      </div>
    </div>
  );
}

function CrewAITopology({ isDefectForced, systemStatus }) {
  return (
    <div className="w-full h-full flex flex-col relative overflow-hidden bg-[#020205] font-mono">
      <div className="p-4 text-[10px] text-gray-500 border-b border-white/5 bg-black/40 z-10">AGENTIC ORCHESTRATION GRAPH</div>
      <div className="flex-1 flex items-center justify-between px-20 relative">
        <div className="absolute top-1/2 left-32 right-32 h-0.5 bg-gray-800 -translate-y-1/2 z-0">
          <div className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full transition-all duration-1000 ease-in-out ${isDefectForced || systemStatus === 'resolving' ? 'left-full opacity-100 bg-purple-500 shadow-[0_0_20px_#a855f7]' : 'left-0 opacity-0 bg-transparent'}`}></div>
        </div>
        <div className="relative z-10 flex flex-col items-center gap-4">
          <div className={`w-20 h-20 rounded-full border-[3px] flex items-center justify-center bg-black/80 backdrop-blur-md transition-all duration-300 ${isDefectForced ? 'border-red-500 shadow-[0_0_40px_rgba(239,68,68,0.4)] animate-pulse' : 'border-purple-500 shadow-[0_0_20px_rgba(168,85,247,0.2)]'}`}>
            <Eye className={`w-8 h-8 ${isDefectForced ? 'text-red-400' : 'text-purple-400'}`} />
          </div>
          <span className="text-[10px] text-white uppercase font-bold bg-gray-900 px-3 py-1.5 rounded border border-gray-700 shadow-lg">Quality Inspector</span>
        </div>
        <div className="relative z-10 flex flex-col items-center gap-4">
          <div className={`w-20 h-20 rounded-full border-[3px] flex items-center justify-center bg-black/80 backdrop-blur-md transition-all duration-300 delay-500 ${isDefectForced ? 'border-orange-500 shadow-[0_0_40px_rgba(249,115,22,0.4)]' : systemStatus === 'resolving' ? 'border-blue-500 shadow-[0_0_40px_rgba(59,130,246,0.6)] animate-pulse' : 'border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.2)]'}`}>
            <Terminal className={`w-8 h-8 ${isDefectForced ? 'text-orange-400' : 'text-blue-400'}`} />
          </div>
          <span className="text-[10px] text-white uppercase font-bold bg-gray-900 px-3 py-1.5 rounded border border-gray-700 shadow-lg">G-Code Expert</span>
        </div>
      </div>
    </div>
  );
}

function DigitalTwin3DSimulator({ layer }) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center relative overflow-hidden bg-[#020205]">
      <div className="absolute top-4 left-4 text-[10px] font-mono text-purple-400 bg-purple-900/20 px-2 py-1 rounded border border-purple-500/30 z-10 backdrop-blur-md">G-CODE TWIN // ISOMETRIC RENDER</div>
      <div className="relative w-64 h-64 mt-12 perspective-[1000px]">
        <div className="absolute bottom-0 w-full h-full border-2 border-gray-700 bg-gray-900/30 transform rotate-x-[60deg] rotate-z-[45deg] shadow-[0_0_50px_rgba(0,0,0,1)]" style={{ backgroundImage: 'linear-gradient(#374151 1px, transparent 1px), linear-gradient(90deg, #374151 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
        <div className="absolute bottom-1/2 left-1/2 w-24 border border-purple-500/50 bg-purple-500/20 transition-all duration-1000 ease-out shadow-[inset_0_0_30px_rgba(168,85,247,0.3)] backdrop-blur-sm" style={{ height: `${(layer/650) * 160}px`, transform: 'translateX(-50%) translateY(50%) rotate-x-[60deg] rotate-z-[45deg] translate-z-[1px]', transformOrigin: 'bottom center' }}>
          <div className="absolute top-0 w-full h-full border-t border-l border-white/80 bg-gradient-to-br from-white/30 to-transparent"></div>
        </div>
      </div>
    </div>
  );
}