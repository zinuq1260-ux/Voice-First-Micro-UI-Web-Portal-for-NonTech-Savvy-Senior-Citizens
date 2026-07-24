import React, { useState } from 'react';
import { LogIn, UserPlus, X, User as UserIcon, Mail, Lock, ShieldCheck, Heart, Sparkles } from 'lucide-react';
import { Language, User, UserRole } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  onLoginSuccess: (user: User, token: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  language,
  onLoginSuccess
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('senior');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const payload = mode === 'register' ? { name, email, password, role } : { email, password };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || (language === 'bn' ? 'ব্যর্থ হয়েছে! আবার চেষ্টা করুন।' : 'Failed! Please try again.'));
        setLoading(false);
        return;
      }

      onLoginSuccess(data.user, data.token);
      onClose();
    } catch (err: any) {
      setError(language === 'bn' ? 'সার্ভারের সাথে সংযোগ স্থাপন করা সম্ভব হয়নি।' : 'Could not connect to server.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (demoRole: UserRole) => {
    setError('');
    setLoading(true);
    const demoEmail = demoRole === 'senior' ? 'senior.demo@carevoice.ai' : 'family.demo@carevoice.ai';
    const demoName = demoRole === 'senior' ? 'Rahim Uddin' : 'Tanvir Hasan';
    const demoPass = 'password123';

    try {
      // First try login
      let res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoEmail, password: demoPass })
      });

      let data = await res.json();

      if (!res.ok || !data.success) {
        // Register demo user
        res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: demoName, email: demoEmail, password: demoPass, role: demoRole })
        });
        data = await res.json();
      }

      if (data.success) {
        onLoginSuccess(data.user, data.token);
        onClose();
      } else {
        setError(data.error || 'Demo login failed');
      }
    } catch (err) {
      setError('Connection error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden relative">
        {/* Top Gradient Banner */}
        <div className="bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-700 p-6 text-white text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/20 hover:bg-black/40 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 shadow-inner">
            <Heart className="w-8 h-8 text-white animate-pulse" />
          </div>

          <h3 className="text-2xl font-black tracking-tight">
            {mode === 'login' 
              ? (language === 'bn' ? 'একাউন্টে লগইন করুন' : 'Log In to CareVoice')
              : (language === 'bn' ? 'নতুন একাউন্ট খুলুন' : 'Create New Account')}
          </h3>
          <p className="text-xs text-teal-100 mt-1">
            {language === 'bn' ? 'আপনার তথ্য ডাটাবেসে সম্পূর্ণ সুরক্ষিত থাকবে' : 'Your data is securely isolated in the database'}
          </p>
        </div>

        {/* Toggle Mode Buttons */}
        <div className="flex border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-2 gap-2">
          <button
            onClick={() => { setMode('login'); setError(''); }}
            className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
              mode === 'login'
                ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-400 shadow-md'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>{language === 'bn' ? 'লগইন' : 'Log In'}</span>
          </button>
          <button
            onClick={() => { setMode('register'); setError(''); }}
            className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
              mode === 'register'
                ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-400 shadow-md'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>{language === 'bn' ? 'একাউন্ট তৈরি' : 'Create Account'}</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-100 text-red-800 text-xs font-bold border border-red-200">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'bn' ? 'আপনার নাম' : 'Full Name'}
              </label>
              <div className="relative">
                <UserIcon className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder={language === 'bn' ? 'যেমন: আবদুর রহিম' : 'e.g. Rahim Uddin'}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-900 dark:text-white font-medium text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              {language === 'bn' ? 'ইমেইল অ্যাড্রেস' : 'Email Address'}
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-900 dark:text-white font-medium text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              {language === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 dark:bg-slate-900 dark:text-white font-medium text-sm"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'bn' ? 'একাউন্টের ভূমিকা' : 'Account Role'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRole('senior')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    role === 'senior'
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600'
                  }`}
                >
                  👵 {language === 'bn' ? 'সিনিয়র নাগরিক' : 'Senior Citizen'}
                </button>
                <button
                  type="button"
                  onClick={() => setRole('family')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    role === 'family'
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600'
                  }`}
                >
                  👨‍👩‍👧 {language === 'bn' ? 'পরিবার সদস্য' : 'Family Member'}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-bold shadow-lg shadow-teal-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <span className="animate-spin font-bold">⌛</span>
            ) : mode === 'login' ? (
              <>
                <LogIn className="w-5 h-5" />
                <span>{language === 'bn' ? 'লগইন করুন' : 'Log In'}</span>
              </>
            ) : (
              <>
                <UserPlus className="w-5 h-5" />
                <span>{language === 'bn' ? 'একাউন্ট খুলুন' : 'Create Account'}</span>
              </>
            )}
          </button>
        </form>

        {/* Quick Demo Login Option */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-100 dark:border-slate-700 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>{language === 'bn' ? 'দ্রুত ডেমো লগইন:' : 'Quick Demo One-Tap Login:'}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemo('senior')}
              className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
            >
              👴 Senior Demo
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemo('family')}
              className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
            >
              👨‍👩‍👦 Family Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
