import React, { useState, useEffect } from 'react';
import { Header } from './components/common/Header';
import { SeniorDashboard } from './components/dashboard/SeniorDashboard';
import { FamilyPortal } from './components/dashboard/FamilyPortal';
import { VoiceCompanionModal } from './components/ai/VoiceCompanionModal';
import { EmergencyModal } from './components/dashboard/EmergencyModal';
import { AIMemoryModal } from './components/ai/AIMemoryModal';
import { AuthModal } from './components/common/AuthModal';
import { SettingsModal } from './components/common/SettingsModal';
import { UserProfileModal } from './components/common/UserProfileModal';
import { MedicineAlarmAlert } from './components/dashboard/MedicineAlarmAlert';
import { useWelcomeSpeech } from './hooks/useWelcomeSpeech';
import { useBengaliTTS } from './hooks/useBengaliTTS';
import { Language, UserRole, User, Medicine, Reminder, Contact, EmergencyLog, VoiceGender, LocationRecord } from './types';
import { api, authStorage } from './services/api';

export default function App() {
  const [role, setRole] = useState<UserRole>('senior');
  const [language, setLanguage] = useState<Language>('en');

  // User Auth State
  const [user, setUser] = useState<User | null>(() => authStorage.getUser());
  const [authToken, setAuthToken] = useState<string | null>(() => authStorage.getToken());

  // Sync API Credentials
  useEffect(() => {
    api.setCredentials(authToken, user ? user.id : null);
  }, [authToken, user]);
  
  // Voice Gender preference ('female' | 'male')
  const [voiceGender, setVoiceGenderState] = useState<VoiceGender>(() => {
    const activeUser = authStorage.getUser();
    return api.getVoiceGender(activeUser ? activeUser.id : null);
  });

  const setVoiceGender = (gender: VoiceGender) => {
    setVoiceGenderState(gender);
    api.setVoiceGender(gender, user ? user.id : null);
  };

  // Accessibility & Settings State
  const [textSize, setTextSizeState] = useState<'low' | 'normal' | 'large' | 'xlarge' | 'ultra'>(() => {
    const activeUser = authStorage.getUser();
    return api.getTextSize(activeUser ? activeUser.id : null);
  });
  
  const [voiceVolume, setVoiceVolumeState] = useState<number>(() => {
    const activeUser = authStorage.getUser();
    return api.getVoiceVolume(activeUser ? activeUser.id : null);
  });

  const [speechRate, setSpeechRateState] = useState<number>(() => {
    const activeUser = authStorage.getUser();
    return api.getSpeechRate(activeUser ? activeUser.id : null);
  });

  // Welcome speech hook on app first load
  useWelcomeSpeech({
    language,
    voiceGender,
    voiceVolume,
    speechRate,
    enabled: true
  });

  // Global Bengali Voice Feedback for clickable UI elements
  useBengaliTTS({
    enabled: true,
    rate: speechRate,
    language: language === 'bn' ? 'bn-BD' : 'en-US'
  });

  const [highContrast, setHighContrast] = useState(false);

  // Setters with LocalStorage persistence
  const setTextSize = (size: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra') => {
    setTextSizeState(size);
    api.setTextSize(size, user ? user.id : null);
  };

  const setVoiceVolume = (vol: number) => {
    setVoiceVolumeState(vol);
    api.setVoiceVolume(vol, user ? user.id : null);
  };

  const setSpeechRate = (rate: number) => {
    setSpeechRateState(rate);
    api.setSpeechRate(rate, user ? user.id : null);
  };

  // App Data
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [emergencyLogs, setEmergencyLogs] = useState<EmergencyLog[]>([]);
  const [activeEmergencyAlert, setActiveEmergencyAlert] = useState<EmergencyLog | null>(null);
  const [locationRecord, setLocationRecord] = useState<LocationRecord | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [unreadVoiceCount, setUnreadVoiceCount] = useState(0);

  useEffect(() => {
    let lastUnreadIds: string[] = [];
    let isInitialFetch = true;

    const checkVoiceMessages = async () => {
      if (!authToken) return;
      try {
        const data = await api.fetchVoiceMessages();
        if (Array.isArray(data)) {
          const unreadMsgs = data.filter(m => !m.read && m.sender !== role);
          setUnreadVoiceCount(unreadMsgs.length);
          
          const currentUnreadIds = unreadMsgs.map(m => m.id);
          const newIds = currentUnreadIds.filter(id => !lastUnreadIds.includes(id));
          
          if (!isInitialFetch && newIds.length > 0) {
             const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
             audio.play().catch(e => console.log('Audio play failed', e));
          }
          lastUnreadIds = currentUnreadIds;
          isInitialFetch = false;
        }
      } catch (err) {}
    };

    checkVoiceMessages();
    const interval = setInterval(checkVoiceMessages, 3000);
    return () => clearInterval(interval);
  }, [role, authToken]);


  // Modals
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isSOSOpen, setIsSOSOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const checkEmergencyStatus = async () => {
    if (!authToken) return;
    try {
      const data = await api.checkEmergencyStatus();
      if (data && data.hasActiveEmergency && data.activeLog) {
        setActiveEmergencyAlert(data.activeLog);
      } else {
        setActiveEmergencyAlert(null);
      }
      if (data && Array.isArray(data.logs)) {
        setEmergencyLogs(data.logs);
      }
    } catch {
      // Ignore network errors during background polling
    }
  };

  const handleAcknowledgeEmergency = async () => {
    try {
      const data = await api.acknowledgeEmergency();
      if (data && data.success) {
        setActiveEmergencyAlert(null);
        if (Array.isArray(data.logs)) setEmergencyLogs(data.logs);
      }
    } catch {
      // Gracefully handle error
    }
  };

  const handleTriggerTestSOS = async () => {
    try {
      const data = await api.triggerEmergency('🚨 Family Portal Test Emergency SOS Alert');
      if (data && data.id) {
        setActiveEmergencyAlert(data);
        checkEmergencyStatus();
      }
    } catch {
      // Gracefully handle error
    }
  };

  const loadUserData = (tokenToUse?: string) => {
    if (!tokenToUse && !authToken) return;
    const tok = tokenToUse || authToken;
    if (tok) {
      api.setCredentials(tok, user ? user.id : null);
    }

    Promise.all([
      api.fetchMedicines(),
      api.fetchReminders(),
      api.fetchContacts(),
      api.fetchEmergencyLogs()
    ])
      .then(([meds, rems, conts, logs]) => {
        setMedicines(Array.isArray(meds) ? meds : []);
        setReminders(Array.isArray(rems) ? rems : []);
        setContacts(Array.isArray(conts) ? conts : []);
        setEmergencyLogs(Array.isArray(logs) ? logs : []);
      })
      .catch(() => {
        // Handle fetch failure silently
      });
  };

  const fetchLastKnownLocation = async () => {
    try {
      const location = await api.fetchLastKnownLocation();
      setLocationRecord(location);
    } catch {
      setLocationRecord(null);
    }
  };

  const updateSeniorLocation = () => {
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const accuracy = position.coords.accuracy;
          
          console.log(`[Location] Got new coordinates: ${lat}, ${lng} (Accuracy: ${accuracy}m)`);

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
          } catch (e) {
            console.warn("Geocoding failed, using coordinates", e);
          }

          try {
            const location = await api.updateLocation(lat, lng, accuracy, address, addressBn);
            if (location) {
              setLocationRecord(location);
            }
          } catch (err) {
            console.error("Failed to update location to server", err);
          }
        },
        (error) => {
          if (error.code === 1) {
            setLocationError("Location access denied. Please enable location permissions in your browser settings to track the senior citizen.");
          } else {
            console.error("Geolocation error (code: " + error.code + "):", error.message);
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }
  };

  useEffect(() => {
    loadUserData();
    fetchLastKnownLocation();
    updateSeniorLocation();
    checkEmergencyStatus();

    const emergencyInterval = setInterval(() => {
      checkEmergencyStatus();
    }, 4000);

    const locationInterval = setInterval(() => {
      updateSeniorLocation();
    }, 30000);

    const handleSosEvent = () => {
      checkEmergencyStatus();
    };

    window.addEventListener('emergency-sos-triggered', handleSosEvent);

    return () => {
      clearInterval(emergencyInterval);
      clearInterval(locationInterval);
      window.removeEventListener('emergency-sos-triggered', handleSosEvent);
    };
  }, [authToken]);

  const handleLoginSuccess = (loggedInUser: User, token: string) => {
    setUser(loggedInUser);
    setAuthToken(token);
    setRole(loggedInUser.role);
    authStorage.setSession(loggedInUser, token);
    api.setCredentials(token, loggedInUser.id);

    // Switch state to namespaced preferences
    setVoiceGenderState(api.getVoiceGender(loggedInUser.id));
    setTextSizeState(api.getTextSize(loggedInUser.id));
    setVoiceVolumeState(api.getVoiceVolume(loggedInUser.id));
    setSpeechRateState(api.getSpeechRate(loggedInUser.id));

    loadUserData(token);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch (err) {
      console.error(err);
    }
    setUser(null);
    setAuthToken(null);
    authStorage.clearSession();
    api.setCredentials(null, null);

    // Revert state to guest namespaced preferences
    setVoiceGenderState(api.getVoiceGender(null));
    setTextSizeState(api.getTextSize(null));
    setVoiceVolumeState(api.getVoiceVolume(null));
    setSpeechRateState(api.getSpeechRate(null));

    setMedicines([]);
    setReminders([]);
    setContacts([]);
    setEmergencyLogs([]);
    setUnreadVoiceCount(0);
    setActiveEmergencyAlert(null);
    setLocationError(null);
    setLocationRecord(null);
  };

  const handleToggleMedicine = async (id: string, taken: boolean) => {
    try {
      const updated = await api.updateMedicine(id, taken);
      setMedicines(prev => prev.map(m => m.id === id ? updated : m));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddMedicine = async (med: Partial<Medicine>) => {
    try {
      const newMed = await api.addMedicine(med);
      setMedicines(prev => [...prev, newMed]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    try {
      await api.deleteMedicine(id);
      setMedicines(prev => prev.filter(m => m.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddContact = async (contact: Partial<Contact>) => {
    try {
      const newContact = await api.addContact(contact);
      setContacts(prev => [...prev, newContact]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteContact = async (id: string) => {
    try {
      await api.deleteContact(id);
      setContacts(prev => prev.filter(c => c.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddReminder = async (reminder: Partial<Reminder>) => {
    try {
      const newRem = await api.addReminder(reminder);
      setReminders(prev => [...prev, newRem]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      await api.deleteReminder(id);
      setReminders(prev => prev.filter(r => r.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearAllData = async () => {
    try {
      await api.clearAllData();
      setMedicines([]);
      setReminders([]);
      setContacts([]);
      setEmergencyLogs([]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCallContact = (contact: Contact) => {
    window.location.href = `tel:${contact.phone}`;
  };

  return (
    <div className={`min-h-screen transition-colors ${
      highContrast 
        ? 'bg-black text-yellow-300' 
        : role === 'senior' 
          ? 'bg-[#F9FBFB] bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(20,184,166,0.06),rgba(255,255,255,0))] dark:bg-slate-950 text-slate-800 dark:text-slate-100'
          : 'bg-[#F8FAFC] bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(79,70,229,0.06),rgba(255,255,255,0))] dark:bg-slate-900 text-slate-800 dark:text-slate-100'
    }`}>
      <Header
        role={role}
        setRole={setRole}
        language={language}
        setLanguage={setLanguage}
        textSize={textSize}
        setTextSize={setTextSize}
        voiceVolume={voiceVolume}
        highContrast={highContrast}
        setHighContrast={setHighContrast}
        voiceGender={voiceGender}
        setVoiceGender={setVoiceGender}
        user={user}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={handleLogout}
        onOpenSOS={() => setIsSOSOpen(true)}
        onOpenVoice={() => setIsVoiceOpen(true)}
        onOpenMemory={() => setIsMemoryOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenProfile={() => setIsProfileOpen(true)}
        hasActiveEmergency={!!activeEmergencyAlert}
      />

      <main className="transition-all">
        {role === 'senior' ? (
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
            onRefreshLocation={fetchLastKnownLocation}
            onAddMedicine={handleAddMedicine}
            onDeleteMedicine={handleDeleteMedicine}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
            onAddReminder={handleAddReminder}
            onDeleteReminder={handleDeleteReminder}
            onClearAllData={handleClearAllData}
            unreadVoiceCount={unreadVoiceCount}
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
      />

      <AIMemoryModal
        isOpen={isMemoryOpen}
        onClose={() => setIsMemoryOpen(false)}
        language={language}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        language={language}
        onLoginSuccess={handleLoginSuccess}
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
        voiceGender={voiceGender}
        setVoiceGender={setVoiceGender}
      />

      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        language={language}
        user={user}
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

