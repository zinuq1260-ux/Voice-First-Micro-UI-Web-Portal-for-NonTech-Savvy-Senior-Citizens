import React, { useState, useRef, useEffect } from 'react';
import {
  HeartPulse,
  ShieldAlert,
  Users,
  Settings,
  Globe,
  Brain,
  LogIn,
  LogOut,
  Menu,
  X,
  ChevronRight,
  User as UserIcon,
  Type,
  UserCheck,
  Clock,
  Sun,
  Moon,
  Accessibility,
  ShieldCheck
} from 'lucide-react';
import { Language, User, UserRole, VoiceGender, UserProfile } from '../../types';
import { userStorage } from '../../services/api';

interface HeaderProps {
  role: UserRole;
  setRole: (role: UserRole) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  textSize: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra';
  setTextSize: (size: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra') => void;
  voiceVolume: number;
  highContrast: boolean;
  setHighContrast: (hc: boolean) => void;
  darkMode?: boolean;
  setDarkMode?: (dark: boolean) => void;
  voiceGender: VoiceGender;
  setVoiceGender: (gender: VoiceGender) => void;
  user: User | null;
  medicalProfile?: UserProfile | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenSOS: () => void;
  onOpenVoice: () => void;
  onOpenMemory: () => void;
  onOpenSettings: () => void;
  onOpenProfile: () => void;
  hasActiveEmergency?: boolean;
  isAdmin?: boolean;
  showAdminView?: boolean;
  onToggleAdminView?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  role,
  setRole,
  language,
  setLanguage,
  textSize,
  setTextSize,
  highContrast,
  setHighContrast,
  darkMode = false,
  setDarkMode,
  voiceGender,
  setVoiceGender,
  user,
  medicalProfile,
  onOpenAuth,
  onLogout,
  onOpenSOS,
  onOpenMemory,
  onOpenSettings,
  onOpenProfile,
  hasActiveEmergency,
  isAdmin = false,
  showAdminView = false,
  onToggleAdminView
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const [localProfile, setLocalProfile] = useState<UserProfile | null>(() => {
    return userStorage.getItem<UserProfile>(user ? user.id : null, 'user_profile_data', null);
  });

  useEffect(() => {
    const syncProfile = () => {
      const saved = userStorage.getItem<UserProfile>(user ? user.id : null, 'user_profile_data', null);
      setLocalProfile(saved);
    };
    syncProfile();
    window.addEventListener('user_profile_updated', syncProfile);
    return () => window.removeEventListener('user_profile_updated', syncProfile);
  }, [user]);

  const userProfile = medicalProfile || localProfile;

  const isSenior = role === 'senior';
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  useEffect(() => {
    const clockTimer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(clockTimer);
  }, []);

  const toBanglaDigits = (str: string) => {
    const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return str.replace(/[0-9]/g, (w) => bnDigits[parseInt(w, 10)]);
  };

  const formatTime = (date: Date) => {
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
    const timeStr = `${displayHours}:${displayMinutes} ${ampm}`;
    return language === 'bn' ? toBanglaDigits(timeStr) : timeStr;
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMenuOpen]);

  const isBn = language === 'bn';

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors duration-200 ${
        highContrast
          ? 'bg-black text-yellow-300 border-yellow-400'
          : 'bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Menu Drawer Trigger + Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMenuOpen(!isMenuOpen);
            }}
            aria-label={isBn ? 'মেনু খুলুন' : 'Open navigation menu'}
            className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
              highContrast
                ? 'border-yellow-400 text-yellow-300 hover:bg-yellow-400/10'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            onClick={() => setRole('senior')}
            className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0 group"
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                highContrast
                  ? 'bg-yellow-400 text-black'
                  : isSenior
                  ? 'bg-teal-700 text-white'
                  : 'bg-indigo-700 text-white'
              }`}
            >
              <HeartPulse className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
              CareVoice
            </span>
          </button>
        </div>

        {/* Zone 2: Primary Portal Switcher & Core Tools (Desktop) */}
        <nav className="hidden lg:flex items-center gap-6">
          <div
            className={`flex items-center p-1 rounded-xl border ${
              highContrast
                ? 'bg-black border-yellow-400'
                : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700'
            }`}
          >
            <button
              onClick={() => setRole('senior')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                role === 'senior'
                  ? highContrast
                    ? 'bg-yellow-400 text-black'
                    : 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isBn ? 'সিনিয়র পোর্টাল' : 'Senior Portal'}
            </button>
            <button
              onClick={() => setRole('family')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                role === 'family'
                  ? highContrast
                    ? 'bg-yellow-400 text-black'
                    : 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isBn ? 'পরিবার পোর্টাল' : 'Family Portal'}
            </button>
          </div>

          <div className="flex items-center gap-5 text-sm font-medium">
            <button
              onClick={onOpenMemory}
              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isBn ? 'এআই মেমোরি' : 'AI Memory'}
            </button>
            <button
              onClick={onOpenSettings}
              className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isBn ? 'সেটিংস' : 'Settings'}
            </button>
            {isAdmin && onToggleAdminView && (
              <button
                onClick={onToggleAdminView}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showAdminView
                    ? 'bg-indigo-600 text-white'
                    : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isBn ? 'অ্যাডমিন' : 'Admin'}</span>
              </button>
            )}
          </div>
        </nav>

        {/* Zone 3: Clock, Language, Account, Primary SOS Action */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-semibold tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0"
            title={isBn ? 'বর্তমান সময়' : 'Current Time'}
          >
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{formatTime(currentTime)}</span>
          </div>

          <button
            onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
            className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              highContrast
                ? 'border-yellow-400 text-yellow-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
            title={isBn ? 'ভাষা পরিবর্তন' : 'Switch Language'}
          >
            <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>{language === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>

          {setDarkMode && (
            <button
              onClick={() => setDarkMode(!darkMode)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className={`hidden sm:flex w-9 h-9 rounded-lg border items-center justify-center transition-colors cursor-pointer ${
                highContrast
                  ? 'border-yellow-400 text-yellow-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          )}

          <button
            onClick={onOpenProfile}
            className={`w-9 h-9 rounded-full border overflow-hidden transition-colors flex items-center justify-center shrink-0 cursor-pointer ${
              highContrast
                ? 'border-yellow-400 bg-black text-yellow-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-600'
            }`}
            title={isBn ? 'আমার মেডিকেল প্রোফাইল' : 'Medical Profile'}
          >
            {userProfile?.avatarUrl ? (
              <img src={userProfile.avatarUrl} alt="User Avatar" className="w-full h-full object-cover" />
            ) : user?.name || userProfile?.name ? (
              <span className="font-bold text-xs">
                {(userProfile?.name || user?.name || 'U').charAt(0).toUpperCase()}
              </span>
            ) : (
              <UserIcon className="w-4 h-4" />
            )}
          </button>

          <button
            onClick={onOpenSOS}
            className={`px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hasActiveEmergency ? 'ring-4 ring-red-500/40 animate-pulse' : ''
            }`}
            title={isBn ? 'জরুরি সাহায্য (SOS)' : 'Emergency Help (SOS)'}
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{isBn ? 'SOS জরুরি' : 'SOS Help'}</span>
          </button>
        </div>
      </div>

      {/* Slide-Over Navigation & Accessibility Drawer */}
      {isMenuOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-50"
            onClick={() => setIsMenuOpen(false)}
          />

          <div
            ref={menuRef}
            className="fixed top-3 left-3 sm:left-6 z-50 w-[calc(100vw-1.5rem)] sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
          >
            {/* Account Header */}
            <div
              onClick={() => {
                setIsMenuOpen(false);
                onOpenProfile();
              }}
              className="p-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 cursor-pointer hover:bg-slate-800/90 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-teal-700/40 border border-teal-500/40 overflow-hidden flex items-center justify-center shrink-0">
                  {userProfile?.avatarUrl ? (
                    <img src={userProfile.avatarUrl} alt="User Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-bold text-base text-teal-200">
                      {(userProfile?.name || user?.name || 'C').charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-white truncate">
                    {userProfile?.name || user?.name || (isBn ? 'আমার মেডিকেল প্রোফাইল' : 'Medical Profile')}
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
                    <span>{isBn ? 'রক্ত:' : 'Blood:'} {userProfile?.bloodGroup || 'O+'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-teal-300 underline">
                      {isBn ? 'প্রোফাইল দেখুন' : 'Edit Profile'}
                    </span>
                  </p>
                </div>
              </div>

              {user ? (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMenuOpen(false);
                    onLogout();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-200 text-xs font-semibold flex items-center gap-1.5 border border-red-500/30 shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isBn ? 'লগআউট' : 'Logout'}</span>
                </button>
              ) : (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMenuOpen(false);
                    onOpenAuth();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{isBn ? 'লগইন' : 'Sign In'}</span>
                </button>
              )}
            </div>

            {/* Scrollable Body */}
            <div className="p-4 space-y-4 overflow-y-auto custom-scrollbar text-slate-800 dark:text-slate-100">
              {/* Portal Mode */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                  {isBn ? 'পোর্টাল নির্বাচন করুন' : 'Switch Workspace'}
                </p>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  <button
                    onClick={() => {
                      setRole('senior');
                      setIsMenuOpen(false);
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      role === 'senior'
                        ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <HeartPulse className="w-3.5 h-3.5" />
                    <span>{isBn ? 'সিনিয়র ভিউ' : 'Senior Portal'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setRole('family');
                      setIsMenuOpen(false);
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      role === 'family'
                        ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{isBn ? 'পরিবার পোর্টাল' : 'Family Portal'}</span>
                  </button>
                </div>
              </div>

              {/* Navigation Links */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="w-full p-3.5 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/70 flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                      <Settings className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {isBn ? 'সেটিংস ও ভয়েস কন্ট্রোল' : 'Settings & Voice Assistance'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isBn ? 'ভলিউম বুস্ট, ফন্ট ও সাউন্ড' : 'Volume boost, text scale & speed'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>

                <button
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenMemory();
                  }}
                  className="w-full p-3.5 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/70 flex items-center justify-between transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                      <Brain className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {isBn ? 'এআই মেমোরি ও স্মারক' : 'AI Companion Memory'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isBn ? 'সংরক্ষিত স্বাস্থ্য তথ্য ও পছন্দ' : 'Saved health context & notes'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>

                {isAdmin && onToggleAdminView && (
                  <button
                    onClick={() => {
                      setIsMenuOpen(false);
                      onToggleAdminView();
                    }}
                    className="w-full p-3.5 bg-indigo-50/60 hover:bg-indigo-100/70 dark:bg-indigo-950/30 dark:hover:bg-indigo-950/60 flex items-center justify-between transition-colors cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {isBn ? 'অ্যাডমিন ও ইউজার ড্যাশবোর্ড' : 'Admin & Users Dashboard'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {isBn ? 'সকল ইউজার ও ডেটা তালিকা দেখুন' : 'View all users, totals & exports'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-indigo-500" />
                  </button>
                )}
              </div>

              {/* Quick Accessibility Controls */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Globe className="w-4 h-4 text-slate-500" />
                    {isBn ? 'অ্যাপের ভাষা' : 'Language'}
                  </span>
                  <button
                    onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    {language === 'en' ? 'বাংলা করুন' : 'Switch to English'}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <UserCheck className="w-4 h-4 text-slate-500" />
                    {isBn ? 'ভয়েস কন্ঠ' : 'Voice Persona'}
                  </span>
                  <div className="flex bg-slate-200/80 dark:bg-slate-900 p-0.5 rounded-lg text-xs font-semibold">
                    <button
                      onClick={() => setVoiceGender('female')}
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        voiceGender === 'female'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isBn ? 'নারী' : 'Female'}
                    </button>
                    <button
                      onClick={() => setVoiceGender('male')}
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        voiceGender === 'male'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isBn ? 'পুরুষ' : 'Male'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Type className="w-4 h-4 text-slate-500" />
                    {isBn ? 'টেক্সট সাইজ' : 'Font Scale'}
                  </span>
                  <div className="flex bg-slate-200/80 dark:bg-slate-900 p-0.5 rounded-lg text-xs font-semibold">
                    {[
                      { key: 'low', label: 'A-' },
                      { key: 'normal', label: 'A' },
                      { key: 'large', label: 'A+' },
                      { key: 'ultra', label: 'A++' }
                    ].map((item) => (
                      <button
                        key={item.key}
                        onClick={() => setTextSize(item.key as any)}
                        className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                          textSize === item.key
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Accessibility className="w-4 h-4 text-slate-500" />
                    {isBn ? 'হাই কনট্রাস্ট' : 'High Contrast'}
                  </span>
                  <button
                    onClick={() => setHighContrast(!highContrast)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      highContrast
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {highContrast ? (isBn ? 'চালু' : 'On') : (isBn ? 'বন্ধ' : 'Off')}
                  </button>
                </div>

                {setDarkMode && (
                  <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
                    <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {darkMode ? <Moon className="w-4 h-4 text-slate-500" /> : <Sun className="w-4 h-4 text-slate-500" />}
                      {isBn ? 'ডার্ক থিম' : 'Dark Mode'}
                    </span>
                    <button
                      onClick={() => setDarkMode(!darkMode)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        darkMode
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {darkMode ? (isBn ? 'চালু' : 'On') : (isBn ? 'বন্ধ' : 'Off')}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 dark:bg-slate-950 text-center text-xs text-slate-500 border-t border-slate-200 dark:border-slate-800 shrink-0">
              CareVoice AI · {isBn ? 'জ্যেষ্ঠ নাগরিক স্বাস্থ্য ও সুরক্ষা সেবা' : 'Senior Healthcare & Family Care'}
            </div>
          </div>
        </>
      )}
    </header>
  );
};
