import React, { useState } from 'react';
import { Lock, Mail, ShieldAlert, Cpu } from 'lucide-react';

interface LoginProps {
  onLoginSuccess: (token: string, user: any) => void;
  onNavigateToSignup: () => void;
  onNavigateHome: () => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess, onNavigateToSignup, onNavigateHome }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Login failed.');
      }

      if (rememberMe) {
        localStorage.setItem('cortex_token', data.token);
        localStorage.setItem('cortex_user', JSON.stringify(data.user));
      }
      onLoginSuccess(data.token, data.user);
    } catch (err: any) {
      setError(err.message || 'Server connection failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-space-950 flex flex-col justify-center items-center p-4 relative overflow-hidden font-mono">
      {/* Abstract space orbits visual background */}
      <div className="absolute w-[500px] h-[500px] rounded-full border border-cyber-blue/10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin duration-1000 z-0 pointer-events-none" />
      <div className="absolute w-[800px] h-[800px] rounded-full border border-purple-500/5 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin duration-[3000ms] z-0 pointer-events-none" />

      {/* Login Card */}
      <div className="glass-panel border border-slate-800/80 p-8 rounded-2xl max-w-md w-full z-10 space-y-6 bg-gradient-to-b from-slate-950/90 to-slate-900/60 shadow-glow-blue relative">
        <div className="text-center space-y-2">
          <div className="bg-cyber-blue/10 border border-cyber-blue/40 p-3 rounded-2xl w-fit mx-auto shadow-glow-blue cursor-pointer" onClick={onNavigateHome}>
            <ShieldAlert className="w-8 h-8 text-cyber-blue animate-pulse" />
          </div>
          <h2 className="text-2xl font-black tracking-widest text-slate-100 uppercase mt-4">
            CORTEX SECURE GATE
          </h2>
          <p className="text-[10px] text-cyber-blue uppercase tracking-widest">
            TS//SCI MISSION CONTROL GATEWAY
          </p>
        </div>

        {error && (
          <div className="bg-cyber-red/10 border border-cyber-red/30 p-3 rounded-lg text-cyber-red text-xs text-center flex items-center justify-center gap-2">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] text-gray-500 block uppercase">Operator Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 w-4 h-4 text-gray-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@cortex.esa"
                className="w-full bg-slate-900 border border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2.5 pl-10 text-xs transition-all duration-300 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-gray-500 block uppercase">Access Credentials</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 w-4 h-4 text-gray-500" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-slate-900 border border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2.5 pl-10 text-xs transition-all duration-300 font-mono"
              />
            </div>
          </div>

          <div className="flex justify-between items-center text-[10px] pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer text-gray-400 select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded bg-slate-900 border-slate-800 text-cyber-blue focus:ring-0 focus:ring-offset-0"
              />
              <span>RETAIN SECURE TOKEN</span>
            </label>
            <span className="text-gray-500 hover:text-slate-300 cursor-pointer">FORGOT TOKEN?</span>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 bg-cyber-blue hover:bg-cyber-blue/80 text-slate-950 font-black p-3 rounded-lg transition-all duration-300 uppercase tracking-widest text-xs mt-6 shadow-glow-blue"
          >
            <Cpu className="w-4 h-4" />
            {isLoading ? 'ESTABLISHING HANDSHAKE...' : 'ESTABLISH LINK'}
          </button>
        </form>

        <div className="text-center pt-2 text-[10px] text-gray-500">
          <span>NO LINK PORT? </span>
          <button onClick={onNavigateToSignup} className="text-cyber-blue hover:underline font-bold uppercase">
            REGISTER SECURITY LINK
          </button>
        </div>
      </div>
    </div>
  );
};
