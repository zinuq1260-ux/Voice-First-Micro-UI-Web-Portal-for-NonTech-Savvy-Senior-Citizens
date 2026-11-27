import React, { useState, useEffect, useRef, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Header } from './components/common/Header';
import { SeniorDashboard } from './components/dashboard/SeniorDashboard';
import { FamilyPortal } from './components/dashboard/FamilyPortal';
import { AdminDashboard } from './components/dashboard/AdminDashboard';
import { VoiceCompanionModal } from './components/ai/VoiceCompanionModal';
import { EmergencyModal } from './components/dashboard/EmergencyModal';
import { AIMemoryModal } from './components/ai/AIMemoryModal';
import { AuthModal } from './components/common/AuthModal';
import { SettingsModal } from './components/common/SettingsModal';
import { UserProfileModal } from './components/common/UserProfileModal';
import { MedicineAlarmAlert } from './components/dashboard/MedicineAlarmAlert';
import { useWelcomeSpeech } from './hooks/useWelcomeSpeech';
import { useBengaliTTS } from './hooks/useBengaliTTS';
import {
  Language,
  UserRole,
  User,
  UserProfile,
  Medicine,
  Reminder,
  Contact,
  AIMemory,
  EmergencyLog,
  VoiceGender,
  LocationRecord,
  VoiceMessage,
  MoodTrend,
} from './types';
import { api, userStorage } from './services/api';
import { auth } from './firebase';
import { firestoreCareService, isAdminUser } from './services/firestoreCareService';

export default function App() {
  const [role, setRole] = useState<UserRole>('senior');
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('carevoice_language') as Language) || 'en';
  });

  // Firebase Auth User State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Voice Gender preference ('female' | 'male')
  const [voiceGender, setVoiceGenderState] = useState<VoiceGender>(() =>
    api.getVoiceGender(null)
  );

  // Accessibility & Settings State
  const [textSize, setTextSizeState] = useState<'low' | 'normal' | 'large' | 'xlarge' | 'ultra'>(() =>
    api.getTextSize(null)
  );
  const [voiceVolume, setVoiceVolumeState] = useState<number>(() =>
    api.getVoiceVolume(null)
  );
  const [speechRate, setSpeechRateState] = useState<number>(() =>
    api.getSpeechRate(null)
  );
  const [highContrast, setHighContrastState] = useState(false);
  const [darkMode, setDarkModeState] = useState<boolean>(() => {
    return localStorage.getItem('carevoice_dark_mode') === 'true';
  });

  // Welcome speech hook on app first load
  useWelcomeSpeech({
    language,
    voiceGender,
    voiceVolume,
    speechRate,
    enabled: true,
  });

  // Global Bengali Voice Feedback for clickable UI elements
  useBengaliTTS({
    enabled: true,
    rate: speechRate,
    language: language === 'bn' ? 'bn-BD' : 'en-US',
  });

  useEffect(() => {
    localStorage.setItem('carevoice_dark_mode', String(darkMode));
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // App Data (real-time Firestore state)
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [memories, setMemories] = useState<AIMemory[]>([]);
  const [emergencyLogs, setEmergencyLogs] = useState<EmergencyLog[]>([]);
  const [activeEmergencyAlert, setActiveEmergencyAlert] = useState<EmergencyLog | null>(null);
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessage[]>([]);
  const [moodTrends, setMoodTrends] = useState<MoodTrend[]>([]);
  const [locationRecord, setLocationRecord] = useState<LocationRecord | null>(null);
  const [medicalProfile, setMedicalProfile] = useState<UserProfile | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [unreadVoiceCount, setUnreadVoiceCount] = useState(0);

  // Modals & Admin View
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isSOSOpen, setIsSOSOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showAdminView, setShowAdminView] = useState(false);

  // Persist user settings to Firestore + localStorage
  const persistSettings = useCallback(
    (overrides: Partial<{
      language: Language;
      voiceGender: VoiceGender;
      textSize: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra';
      voiceVolume: number;
      speechRate: number;
      darkMode: boolean;
      highContrast: boolean;
    }>) => {
      if (!user?.uid) return;
      const bengaliVoiceSaved = localStorage.getItem('carevoice_bengali_voice_enabled');
      const familyVoiceSaved = localStorage.getItem('carevoice_family_voice_enabled');
      const ttsRateSaved = localStorage.getItem('carevoice_tts_rate');
      const ttsPitchSaved = localStorage.getItem('carevoice_tts_pitch');

      firestoreCareService
        .saveUserSettings(user.uid, {
          language: overrides.language ?? language,
          voiceGender: overrides.voiceGender ?? voiceGender,
          textSize: overrides.textSize ?? textSize,
          voiceVolume: overrides.voiceVolume ?? voiceVolume,
          speechRate: overrides.speechRate ?? speechRate,
          darkMode: overrides.darkMode ?? darkMode,
          highContrast: overrides.highContrast ?? highContrast,
          bengaliVoiceEnabled: bengaliVoiceSaved !== null ? JSON.parse(bengaliVoiceSaved) : true,
          familyVoiceEnabled: familyVoiceSaved !== null ? JSON.parse(familyVoiceSaved) : true,
          ttsRate: ttsRateSaved ? parseFloat(ttsRateSaved) : 1.0,
          ttsPitch: ttsPitchSaved ? parseFloat(ttsPitchSaved) : 1.0,
        })
        .catch((err) => console.error('Failed to sync settings:', err));
    },
    [user?.uid, language, voiceGender, textSize, voiceVolume, speechRate, darkMode, highContrast]
  );

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('carevoice_language', lang);
    persistSettings({ language: lang });
  };

  const setVoiceGender = (gender: VoiceGender) => {
    setVoiceGenderState(gender);
    api.setVoiceGender(gender, user ? user.id : null);
    persistSettings({ voiceGender: gender });
  };

  const setTextSize = (size: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra') => {
    setTextSizeState(size);
    api.setTextSize(size, user ? user.id : null);
    persistSettings({ textSize: size });
  };

  const setVoiceVolume = (vol: number) => {
    setVoiceVolumeState(vol);
    api.setVoiceVolume(vol, user ? user.id : null);
    persistSettings({ voiceVolume: vol });
  };

  const setSpeechRate = (rate: number) => {
    setSpeechRateState(rate);
    api.setSpeechRate(rate, user ? user.id : null);
    persistSettings({ speechRate: rate });
  };

  const setHighContrast = (hc: boolean) => {
    setHighContrastState(hc);
    persistSettings({ highContrast: hc });
  };

  const setDarkMode = (dark: boolean) => {
    setDarkModeState(dark);
    persistSettings({ darkMode: dark });
  };

  // Listen to Firebase Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        api.setCredentials(null, null);
        setVoiceGenderState(api.getVoiceGender(null));
        setTextSizeState(api.getTextSize(null));
        setVoiceVolumeState(api.getVoiceVolume(null));
        setSpeechRateState(api.getSpeechRate(null));

        setMedicines([]);
        setReminders([]);
        setContacts([]);
        setMemories([]);
        setEmergencyLogs([]);
        setVoiceMessages([]);
        setMoodTrends([]);
        setMedicalProfile(null);
        setActiveEmergencyAlert(null);
        setLocationRecord(null);
        setLocationError(null);
        setUnreadVoiceCount(0);
        setShowAdminView(false);
        setAuthReady(true);
        return;
      }

      try {
        const loaded = await firestoreCareService.loadUserAccount(fbUser);
        if (loaded) {
          setUser(loaded);
          setRole(loaded.role);
          api.setCredentials(loaded.id, loaded.id);
        } else {
          // Wait briefly in case AuthModal popup signInWithGoogle is finalizing batch creation
          setTimeout(async () => {
            if (auth.currentUser?.uid === fbUser.uid) {
              const retried = await firestoreCareService.loadUserAccount(fbUser);
              if (retried) {
                setUser(retried);
                setRole(retried.role);
                api.setCredentials(retried.id, retried.id);
              }
            }
          }, 1200);
        }
      } catch (err) {
        console.error('Error loading authenticated user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time CareSpace Firestore subscriptions (only when authenticated)
  useEffect(() => {
    if (!user?.uid || !user?.activeSpaceId) return;

    const unsubscribe = firestoreCareService.subscribeCareSpace(user.activeSpaceId, {
      onMedicines: setMedicines,
      onReminders: setReminders,
      onContacts: setContacts,
      onMemories: setMemories,
      onEmergencyLogs: (logs) => {
        setEmergencyLogs(logs);
        const active = logs.find((l) => l.status === 'ACTIVE EMERGENCY');
        setActiveEmergencyAlert(active || null);
      },
      onVoiceMessages: setVoiceMessages,
      onMoodTrends: setMoodTrends,
      onLocation: setLocationRecord,
      onMedicalProfile: (profile) => {
        setMedicalProfile(profile);
        if (profile && user?.id) {
          userStorage.setItem(user.id, 'user_profile_data', profile);
          window.dispatchEvent(new Event('user_profile_updated'));
        }
      },
    });

    return () => unsubscribe();
  }, [user?.uid, user?.activeSpaceId]);

  // Real-time User Settings Firestore subscription
  useEffect(() => {
    if (!user?.uid) return;

    const unsubscribe = firestoreCareService.subscribeUserSettings(user.uid, (settings) => {
      if (!settings) return;
      if (settings.language) {
        setLanguageState(settings.language);
        localStorage.setItem('carevoice_language', settings.language);
      }
      if (settings.voiceGender) setVoiceGenderState(settings.voiceGender);
      if (settings.textSize) setTextSizeState(settings.textSize);
      if (typeof settings.voiceVolume === 'number') setVoiceVolumeState(settings.voiceVolume);
      if (typeof settings.speechRate === 'number') setSpeechRateState(settings.speechRate);
      if (typeof settings.darkMode === 'boolean') setDarkModeState(settings.darkMode);
      if (typeof settings.highContrast === 'boolean') setHighContrastState(settings.highContrast);
    });

    return () => unsubscribe();
  }, [user?.uid]);

  // Unread voice message counter + notification chime
  const lastUnreadIdsRef = useRef<string[]>([]);
  const isFirstVoiceLoadRef = useRef(true);

  useEffect(() => {
    const unreadMsgs = voiceMessages.filter((m) => !m.read && m.sender !== role);
    setUnreadVoiceCount(unreadMsgs.length);

    const currentUnreadIds = unreadMsgs.map((m) => m.id);
    const hasNew = currentUnreadIds.some((id) => !lastUnreadIdsRef.current.includes(id));

    if (!isFirstVoiceLoadRef.current && hasNew) {
      const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
      audio.play().catch(() => {});
    }

    lastUnreadIdsRef.current = currentUnreadIds;
    isFirstVoiceLoadRef.current = false;
  }, [voiceMessages, role]);

  // Update Senior GPS Location to Firestore when signed in
  const updateSeniorLocation = useCallback(() => {
    if (!user?.uid || !user?.activeSpaceId) return;
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const accuracy = position.coords.accuracy;

        let address = `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`;
        let addressBn = `${lat.toFixed(4)}° উত্তর, ${lng.toFixed(4)}° পূর্ব`;

        try {
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
            { headers: { 'User-Agent': 'CareVoiceAI-SeniorSafety/1.0' } }
          );
          if (geoRes.ok) {
            const geoData = await geoRes.json();
            if (geoData && geoData.display_name) {
              address = geoData.display_name;
              addressBn = geoData.display_name;
            }
          }
        } catch {
          // Fallback to coordinates
        }

        try {
          const loc = await firestoreCareService.updateLocation(
            user.activeSpaceId!,
            user.uid!,
            lat,
            lng,
            accuracy,
            address,
            addressBn
          );
          setLocationRecord(loc);
          setLocationError(null);
        } catch (err) {
          console.error('Failed to save location to Firestore:', err);
        }
      },
      (error) => {
        if (error.code === 1) {
          setLocationError(
            'Location access denied. Please enable location permissions in your browser settings to track the senior citizen.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [user?.uid, user?.activeSpaceId]);

  useEffect(() => {
    if (!user?.uid || !user?.activeSpaceId) return;
    updateSeniorLocation();
    const locationInterval = setInterval(updateSeniorLocation, 30000);
    return () => clearInterval(locationInterval);
  }, [user?.uid, user?.activeSpaceId, updateSeniorLocation]);

  const requireAuthSpace = (): { uid: string; spaceId: string } | null => {
    if (!user?.uid || !user?.activeSpaceId) {
      setIsAuthOpen(true);
      return null;
    }
    return { uid: user.uid, spaceId: user.activeSpaceId };
  };

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
    setRole(loggedInUser.role);
    api.setCredentials(loggedInUser.id, loggedInUser.id);
  };

  const handleSpaceChanged = (spaceId: string, nextRole: UserRole) => {
    setUser((prev) => (prev ? { ...prev, activeSpaceId: spaceId, role: nextRole } : prev));
    setRole(nextRole);
  };

  const handleLogout = async () => {
    try {
      await firestoreCareService.signOutUser();
    } catch (err) {
      console.error(err);
    }
  };

  // CareSpace CRUD Handlers
  const handleToggleMedicine = async (id: string, taken: boolean) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.updateMedicineTaken(authCtx.spaceId, id, taken);
  };

  const handleAddMedicine = async (med: Partial<Medicine>) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.addMedicine(authCtx.spaceId, authCtx.uid, med);
  };

  const handleDeleteMedicine = async (id: string) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.deleteMedicine(authCtx.spaceId, id);
  };

  const handleAddContact = async (contact: Partial<Contact>) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.addContact(authCtx.spaceId, authCtx.uid, contact);
  };

  const handleDeleteContact = async (id: string) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.deleteContact(authCtx.spaceId, id);
  };

  const handleAddReminder = async (reminder: Partial<Reminder>) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.addReminder(authCtx.spaceId, authCtx.uid, reminder);
  };

  const handleDeleteReminder = async (id: string) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.deleteReminder(authCtx.spaceId, id);
  };

  const handleSaveProfile = async (updated: UserProfile) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.saveMedicalProfile(authCtx.spaceId, updated);
    setMedicalProfile(updated);
  };

  const handleAddMemory = async (mem: Pick<AIMemory, 'category' | 'fact' | 'factBn'>) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.addMemory(authCtx.spaceId, authCtx.uid, mem);
  };

  const handleDeleteMemory = async (id: string) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.deleteMemory(authCtx.spaceId, id);
  };

  const handleTriggerSOS = async (trigger: string) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.triggerEmergency(authCtx.spaceId, authCtx.uid, trigger);
  };

  const handleTriggerTestSOS = async () => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.triggerEmergency(
      authCtx.spaceId,
      authCtx.uid,
      '🚨 Family Portal Test Emergency SOS Alert'
    );
  };

  const handleAcknowledgeEmergency = async () => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.acknowledgeAllEmergencies(
      authCtx.spaceId,
      authCtx.uid,
      emergencyLogs
    );
  };

  const handleSendVoiceMessage = async (audioData: string, sender: 'senior' | 'family') => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.sendVoiceMessage(authCtx.spaceId, authCtx.uid, sender, audioData);
  };

  const handleMarkVoiceRead = async (id: string) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.markVoiceMessageRead(authCtx.spaceId, id);
  };

  const handleArchiveVoiceMessage = async (id: string, archive: boolean) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.toggleVoiceMessageArchive(authCtx.spaceId, id, archive);
  };

  const handleDeleteVoiceMessage = async (id: string) => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.deleteVoiceMessage(authCtx.spaceId, id);
  };

  const handleSaveMood = async (sentiment: MoodTrend['sentiment'], score: number) => {
    if (!user?.uid || !user?.activeSpaceId) return;
    await firestoreCareService.saveMoodTrend(user.activeSpaceId, user.uid, sentiment, score);
  };

  const handleClearAllData = async () => {
    const authCtx = requireAuthSpace();
    if (!authCtx) return;
    await firestoreCareService.clearSpaceData(authCtx.spaceId);
  };

  const handleCallContact = (contact: Contact) => {
    window.location.href = `tel:${contact.phone}`;
  };

  const isAuthenticated = Boolean(user?.uid && user?.activeSpaceId);
  const isAdmin = Boolean(isAuthenticated && isAdminUser(user?.email));

  const handleSelectRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setShowAdminView(false);
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        highContrast
          ? 'bg-black text-yellow-300'
          : role === 'senior'
          ? 'bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100'
          : 'bg-[#F6F8FB] dark:bg-[#090D16] text-slate-900 dark:text-slate-100'
      }`}
    >
      <Header
        role={role}
        setRole={handleSelectRole}
        language={language}
        setLanguage={setLanguage}
        textSize={textSize}
        setTextSize={setTextSize}
        voiceVolume={voiceVolume}
        highContrast={highContrast}
        setHighContrast={setHighContrast}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        voiceGender={voiceGender}
        setVoiceGender={setVoiceGender}
        user={user}
        medicalProfile={medicalProfile}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={handleLogout}
        onOpenSOS={() => setIsSOSOpen(true)}
        onOpenVoice={() => setIsVoiceOpen(true)}
        onOpenMemory={() => setIsMemoryOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenProfile={() => setIsProfileOpen(true)}
        hasActiveEmergency={!!activeEmergencyAlert}
        isAdmin={isAdmin}
        showAdminView={showAdminView}
        onToggleAdminView={() => setShowAdminView((prev) => !prev)}
      />

      {authReady && !isAuthenticated && (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4">
          <div className="rounded-2xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-medium text-teal-900 dark:text-teal-200">
              {language === 'bn'
                ? 'আপনার ওষুধ, রিমাইন্ডার, জরুরি কন্টাক্ট ও ভয়েস বার্তা ক্লাউডে সংরক্ষণ ও পরিবারে সিঙ্ক করতে Google দিয়ে সাইন ইন করুন।'
                : 'Sign in with Google to save medications, reminders, contacts, and sync in real time with your family.'}
            </p>
            <button
              onClick={() => setIsAuthOpen(true)}
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              {language === 'bn' ? 'Google দিয়ে সাইন ইন' : 'Sign In with Google'}
            </button>
          </div>
        </div>
      )}

      <main className="transition-all">
        {isAdmin && showAdminView ? (
          <AdminDashboard
            language={language}
            currentUser={user}
            onExitAdmin={() => setShowAdminView(false)}
          />
        ) : role === 'senior' ? (
          <SeniorDashboard
            user={user}
            language={language}
            onToggleLanguage={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
            textSize={textSize}
            voiceVolume={voiceVolume}
            speechRate={speechRate}
            voiceGender={voiceGender}
            medicines={medicines}
            onToggleMedicine={handleToggleMedicine}
            reminders={reminders}
            contacts={contacts}
            onOpenVoice={() => setIsVoiceOpen(true)}
            isVoiceOpen={isVoiceOpen}
            onCloseVoice={() => setIsVoiceOpen(false)}
            onOpenSOS={() => setIsSOSOpen(true)}
            onCallContact={handleCallContact}
            unreadVoiceCount={unreadVoiceCount}
            voiceMessages={voiceMessages}
            onSendVoiceMessage={handleSendVoiceMessage}
            onMarkVoiceRead={handleMarkVoiceRead}
            onArchiveVoiceMessage={handleArchiveVoiceMessage}
            onDeleteVoiceMessage={handleDeleteVoiceMessage}
            isAuthenticated={isAuthenticated}
            onRequireAuth={() => setIsAuthOpen(true)}
            onChangeVoiceGender={setVoiceGender}
            onChangeTextSize={setTextSize}
            onChangeVoiceVolume={setVoiceVolume}
            onChangeSpeechRate={setSpeechRate}
          />
        ) : (
          <FamilyPortal
            language={language}
            medicines={medicines}
            contacts={contacts}
            reminders={reminders}
            emergencyLogs={emergencyLogs}
            activeEmergencyAlert={activeEmergencyAlert}
            onAcknowledgeEmergency={handleAcknowledgeEmergency}
            onTriggerTestSOS={handleTriggerTestSOS}
            locationRecord={locationRecord}
            locationError={locationError}
            onRefreshLocation={updateSeniorLocation}
            onAddMedicine={handleAddMedicine}
            onDeleteMedicine={handleDeleteMedicine}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
            onAddReminder={handleAddReminder}
            onDeleteReminder={handleDeleteReminder}
            onClearAllData={handleClearAllData}
            unreadVoiceCount={unreadVoiceCount}
            moodTrends={moodTrends}
            voiceMessages={voiceMessages}
            onSendVoiceMessage={handleSendVoiceMessage}
            onMarkVoiceRead={handleMarkVoiceRead}
            onArchiveVoiceMessage={handleArchiveVoiceMessage}
            onDeleteVoiceMessage={handleDeleteVoiceMessage}
            isAuthenticated={isAuthenticated}
            onRequireAuth={() => setIsAuthOpen(true)}
            user={user}
          />
        )}
      </main>

      {/* Modals */}
      <VoiceCompanionModal
        isOpen={isVoiceOpen}
        onClose={() => setIsVoiceOpen(false)}
        language={language}
        contacts={contacts}
        medicines={medicines}
        reminders={reminders}
        memories={memories}
        onSaveMood={handleSaveMood}
        voiceVolume={voiceVolume}
        speechRate={speechRate}
        textSize={textSize}
        voiceGender={voiceGender}
      />

      <EmergencyModal
        isOpen={isSOSOpen}
        onClose={() => setIsSOSOpen(false)}
        language={language}
        contacts={contacts}
        voiceVolume={voiceVolume}
        speechRate={speechRate}
        onTriggerSOS={handleTriggerSOS}
      />

      <AIMemoryModal
        isOpen={isMemoryOpen}
        onClose={() => setIsMemoryOpen(false)}
        language={language}
        memories={memories}
        onAddMemory={handleAddMemory}
        onDeleteMemory={handleDeleteMemory}
        isAuthenticated={isAuthenticated}
        onRequireAuth={() => setIsAuthOpen(true)}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        language={language}
        currentUser={user}
        onLoginSuccess={handleLoginSuccess}
        onSpaceChanged={handleSpaceChanged}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        language={language}
        setLanguage={setLanguage}
        textSize={textSize}
        setTextSize={setTextSize}
        voiceVolume={voiceVolume}
        setVoiceVolume={setVoiceVolume}
        speechRate={speechRate}
        setSpeechRate={setSpeechRate}
        highContrast={highContrast}
        setHighContrast={setHighContrast}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        voiceGender={voiceGender}
        setVoiceGender={setVoiceGender}
      />

      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        language={language}
        user={user}
        medicalProfile={medicalProfile}
        onSaveProfile={handleSaveProfile}
      />

      {/* Global Emergency Medicine Alarm System */}
      <MedicineAlarmAlert
        medicines={medicines}
        onToggleMedicine={handleToggleMedicine}
        language={language}
        voiceVolume={voiceVolume}
        speechRate={speechRate}
        voiceGender={voiceGender}
      />
    </div>
  );
}
