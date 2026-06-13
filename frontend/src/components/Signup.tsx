import React, { useState } from 'react';
import { Lock, Mail, User, ShieldCheck, Briefcase } from 'lucide-react';

interface SignupProps {
  onSignupSuccess: (token: string, user: any) => void;
  onNavigateToLogin: () => void;
  onNavigateHome: () => void;
}

export const Signup: React.FC<SignupProps> = ({ onSignupSuccess, onNavigateToLogin, onNavigateHome }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organization, setOrganization] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password || !organization) {
      setError('Please fill in all fields.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, organization })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Signup failed.');
      }

      onSignupSuccess(data.token, data.user);
    } catch (err: any) {
      setError(err.message || 'Server connection failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-space-950 flex flex-col justify-center items-center p-4 relative overflow-hidden font-mono">
      <div className="absolute w-[500px] h-[500px] rounded-full border border-cyber-blue/10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin z-0 pointer-events-none" />
      
      {/* Signup Card */}
      <div className="glass-panel border border-slate-800/80 p-8 rounded-2xl max-w-md w-full z-10 space-y-6 bg-gradient-to-b from-slate-950/90 to-slate-900/60 shadow-glow-blue">
        <div className="text-center space-y-2">
          <div className="bg-cyber-blue/10 border border-cyber-blue/40 p-3 rounded-2xl w-fit mx-auto shadow-glow-blue cursor-pointer" onClick={onNavigateHome}>
            <ShieldCheck className="w-8 h-8 text-cyber-blue animate-pulse" />
          </div>
          <h2 className="text-2xl font-black tracking-widest text-slate-100 uppercase mt-4">
            CREATE COGNITIVE NODE
          </h2>
          <p className="text-[10px] text-cyber-blue uppercase tracking-widest">
            REGISTER FLIGHT OPERATIONS COMMAND
          </p>
        </div>

        {error && (
          <div className="bg-cyber-red/10 border border-cyber-red/30 p-3 rounded-lg text-cyber-red text-xs text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] text-gray-500 block uppercase">Officer Name</label>
            <div className="relative">
              <User className="absolute left-3 top-3 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Gene Kranz"
                className="w-full bg-slate-900 border border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2.5 pl-10 text-xs transition-all duration-300 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-gray-500 block uppercase">Organization</label>
            <div className="relative">
              <Briefcase className="absolute left-3 top-3 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="ESA / NASA / SpaceX"
                className="w-full bg-slate-900 border border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2.5 pl-10 text-xs transition-all duration-300 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-gray-500 block uppercase">Secure Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 w-4 h-4 text-gray-500" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="officer@cortex.esa"
                className="w-full bg-slate-900 border border-slate-800 focus:border-cyber-blue outline-none text-slate-200 rounded p-2.5 pl-10 text-xs transition-all duration-300 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] text-gray-500 block uppercase">Set Password</label>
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

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 bg-cyber-blue hover:bg-cyber-blue/80 text-slate-950 font-black p-3 rounded-lg transition-all duration-300 uppercase tracking-widest text-xs mt-6 shadow-glow-blue"
          >
            <ShieldCheck className="w-4 h-4" />
            {isLoading ? 'ENCRYPTING NODE...' : 'CREATE SECURE LINK'}
          </button>
        </form>

        <div className="text-center pt-2 text-[10px] text-gray-500">
          <span>ALREADY LOGGED LINK? </span>
          <button onClick={onNavigateToLogin} className="text-cyber-blue hover:underline font-bold uppercase">
            SIGN IN LINK
          </button>
        </div>
      </div>
    </div>
  );
};
