import React, { useState } from 'react';
import { X, Heart, ShieldCheck, Copy, Check, Link2, Sparkles, ArrowLeftRight, User as UserIcon, Users } from 'lucide-react';
import { Language, User, UserRole } from '../../types';
import { firestoreCareService } from '../../services/firestoreCareService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  currentUser?: User | null;
  onLoginSuccess: (user: User, token: string) => void;
  onSpaceChanged?: (spaceId: string, role: UserRole) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  language,
  currentUser,
  onLoginSuccess,
  onSpaceChanged
}) => {
  const [role, setRole] = useState<UserRole>(currentUser?.role || 'senior');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [linkSuccess, setLinkSuccess] = useState('');

  if (!isOpen) return null;

  const isBn = language === 'bn';

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const signedInUser = await firestoreCareService.signInWithGoogle(
        role,
        role === 'family' && inviteCode.trim() ? inviteCode.trim() : undefined
      );
      onLoginSuccess(signedInUser, signedInUser.id);
      onClose();
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg === 'INVALID_CARE_CODE') {
        setError(
          isBn
            ? 'প্রদত্ত কেয়ার লিঙ্ক কোডটি সঠিক নয় বা নিষ্ক্রিয়।'
            : 'The Care Link Code is invalid or inactive. Please check with the senior.'
        );
      } else if (msg.includes('popup-closed-by-user')) {
        setError(isBn ? 'গুগল সাইন-ইন পপআপ বন্ধ করা হয়েছে।' : 'Google sign-in popup was closed.');
      } else {
        setError(
          isBn
            ? 'গুগল সাইন-ইন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।'
            : 'Google sign-in failed. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLinkSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !inviteCode.trim()) return;
    setError('');
    setLinkSuccess('');
    setLoading(true);
    try {
      const targetSpaceId = await firestoreCareService.joinCareSpaceByCode(
        currentUser.id,
        currentUser.name,
        inviteCode.trim()
      );
      if (onSpaceChanged) {
        onSpaceChanged(targetSpaceId, 'family');
      }
      setLinkSuccess(
        isBn
          ? 'সিনিয়রের কেয়ার স্পেসের সাথে সফলভাবে যুক্ত হয়েছে!'
          : 'Successfully linked to senior care space!'
      );
      setInviteCode('');
    } catch (err: any) {
      if (err?.message === 'INVALID_CARE_CODE') {
        setError(
          isBn
            ? 'কেয়ার লিঙ্ক কোডটি সঠিক নয়। সিনিয়রের প্রোফাইল থেকে কোডটি যাচাই করুন।'
            : 'Invalid Care Link Code. Please verify the code from the senior account.'
        );
      } else {
        setError(isBn ? 'লিঙ্ক করতে সমস্যা হয়েছে।' : 'Failed to link care space.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchBackToOwn = async () => {
    if (!currentUser) return;
    setError('');
    setLoading(true);
    try {
      await firestoreCareService.switchActiveSpaceToOwn(currentUser.id, 'senior');
      if (onSpaceChanged) {
        onSpaceChanged(currentUser.id, 'senior');
      }
      onClose();
    } catch {
      setError(isBn ? 'নিজস্ব স্পেসে ফিরতে সমস্যা হয়েছে।' : 'Failed to switch back to personal space.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = () => {
    if (!currentUser?.careLinkCode) return;
    navigator.clipboard.writeText(currentUser.careLinkCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden relative flex flex-col max-h-[95vh]">
        {/* Header */}
        <div className="p-6 pb-4 relative border-b border-slate-100 dark:border-slate-800 shrink-0">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mt-1">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center border border-teal-100 dark:border-teal-900 shadow-sm">
              <Heart className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {currentUser
                  ? isBn
                    ? 'অ্যাকাউন্ট ও কেয়ার লিঙ্ক'
                    : 'Account & Care Space'
                  : isBn
                  ? 'কেয়ারভয়েস ক্লাউড সাইন-ইন'
                  : 'Sign in to CareVoice'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isBn
                  ? 'নিরাপদ ফায়ারবেস ক্লাউড সিঙ্ক ও রিয়েল-টাইম সুরক্ষা'
                  : 'Real-time cloud sync across Senior & Family portals'}
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-5 custom-scrollbar">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 text-xs font-bold border border-red-200 dark:border-red-900/50">
              {error}
            </div>
          )}

          {linkSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-900/50">
              {linkSuccess}
            </div>
          )}

          {currentUser ? (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {isBn ? 'সংযুক্ত গুগল অ্যাকাউন্ট' : 'Connected Google Account'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300 text-[11px] font-bold uppercase">
                    {currentUser.role}
                  </span>
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white">{currentUser.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{currentUser.email}</p>
              </div>

              {currentUser.careLinkCode && (
                <div className="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      {isBn ? 'আপনার ফ্যামিলি লিঙ্ক কোড' : 'Your Senior Care Link Code'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-xl border border-teal-200 dark:border-teal-800">
                    <span className="font-mono text-lg font-black tracking-widest text-teal-700 dark:text-teal-300">
                      {currentUser.careLinkCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'কপি' : 'Copy')}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-teal-700/90 dark:text-teal-300/80">
                    {isBn
                      ? 'পরিবারের সদস্যরা তাদের ফোনে লগইন করে এই কোড দিয়ে আপনার ওষুধ, SOS ও লোকেশন দেখতে পারবেন।'
                      : 'Share this code with family members so they can connect to your real-time care space.'}
                  </p>
                </div>
              )}

              <form onSubmit={handleLinkSpace} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  {isBn ? 'অন্য সিনিয়রের কেয়ার স্পেসে যুক্ত হন (কোড দিয়ে)' : 'Link to a Senior Care Space (Family Member)'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. CV8K2M9P"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                  <button
                    type="submit"
                    disabled={loading || !inviteCode.trim()}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Link2 className="w-4 h-4" />
                    <span>{isBn ? 'যুক্ত হন' : 'Link'}</span>
                  </button>
                </div>
              </form>

              {currentUser.activeSpaceId && currentUser.activeSpaceId !== currentUser.id && (
                <button
                  type="button"
                  onClick={handleSwitchBackToOwn}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>{isBn ? 'নিজের ব্যক্তিগত কেয়ার স্পেসে ফিরে যান' : 'Switch Back to My Own Care Space'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Role Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-600 dark:text-slate-400">
                  {isBn ? 'আপনার পোর্টাল ভূমিকা নির্বাচন করুন' : 'Select Your Role'}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('senior')}
                    className={`p-3.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                      role === 'senior'
                        ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <UserIcon className="w-6 h-6" />
                    <span>{isBn ? 'সিনিয়র সিটিজেন' : 'Senior Citizen'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('family')}
                    className={`p-3.5 rounded-2xl border text-xs font-bold transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                      role === 'family'
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 shadow-xs'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Users className="w-6 h-6" />
                    <span>{isBn ? 'পরিবার সদস্য' : 'Family Member'}</span>
                  </button>
                </div>
              </div>

              {role === 'family' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-extrabold text-slate-600 dark:text-slate-400">
                    {isBn ? 'সিনিয়রের কেয়ার লিঙ্ক কোড (ঐচ্ছিক)' : 'Senior Care Link Code (Optional)'}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. CV8K2M9P"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal">
                    {isBn
                      ? 'সিনিয়রের প্রোফাইলে থাকা কোডটি দিলে সরাসরি তার রিয়েল-টাইম ডেটার সাথে যুক্ত হবেন।'
                      : 'Enter the senior’s Care Link Code to sync with their schedule, SOS alerts, and GPS.'}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-2xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-sm shadow-lg transition-all flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>{isBn ? 'Google দিয়ে সাইন-ইন করুন' : 'Continue with Google'}</span>
                  </>
                )}
              </button>

              <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-900/50 flex items-start gap-2.5 text-xs text-teal-800 dark:text-teal-300">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {isBn
                    ? 'লগইন করলে আপনার ওষুধ, রিমাইন্ডার, মেডিকেল প্রোফাইল, ভয়েস মেসেজ এবং লোকেশন নিরাপদে ক্লাউড ডাটাবেজে সংরক্ষিত থাকবে।'
                    : 'Signing in securely stores your medical profile, schedules, AI memories, SOS logs, and voice messages in Cloud Firestore.'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
