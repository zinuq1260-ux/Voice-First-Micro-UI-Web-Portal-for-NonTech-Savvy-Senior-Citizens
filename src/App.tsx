import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { SeniorDashboard } from './components/SeniorDashboard';
import { FamilyPortal } from './components/FamilyPortal';
import { VoiceCompanionModal } from './components/VoiceCompanionModal';
import { EmergencyModal } from './components/EmergencyModal';
import { AIMemoryModal } from './components/AIMemoryModal';
import { AuthModal } from './components/AuthModal';
import { SettingsModal } from './components/SettingsModal';
import { MedicineAlarmAlert } from './components/MedicineAlarmAlert';
import { FloatingVoiceButton } from './components/FloatingVoiceButton';
import { useWelcomeSpeech } from './hooks/useWelcomeSpeech';
import { Language, UserRole, User, Medicine, Reminder, Contact, EmergencyLog, VoiceGender, LocationRecord } from './types';

export default function App() {
  const [role, setRole] = useState<UserRole>('senior');
  const [language, setLanguage] = useState<Language>('en');
  
  // Voice Gender preference ('female' | 'male')
  const [voiceGender, setVoiceGenderState] = useState<VoiceGender>(() => {
    return (localStorage.getItem('carevoice_voice_gender') as VoiceGender) || 'female';
  });

  const setVoiceGender = (gender: VoiceGender) => {
    setVoiceGenderState(gender);
    localStorage.setItem('carevoice_voice_gender', gender);
  };

  // Accessibility & Settings State
  const [textSize, setTextSizeState] = useState<'low' | 'normal' | 'large' | 'xlarge' | 'ultra'>(() => {
    return (localStorage.getItem('carevoice_text_size') as any) || 'large';
  });
  
  const [voiceVolume, setVoiceVolumeState] = useState<number>(() => {
    return parseFloat(localStorage.getItem('carevoice_voice_volume') || '1.5');
  });

  const [speechRate, setSpeechRateState] = useState<number>(() => {
    return parseFloat(localStorage.getItem('carevoice_speech_rate') || '1.0');
  });

  // Welcome speech hook on app first load
  useWelcomeSpeech({
    language,
    voiceGender,
    voiceVolume,
    speechRate,
    enabled: true
  });

  const [highContrast, setHighContrast] = useState(false);

  // Setters with LocalStorage persistence
  const setTextSize = (size: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra') => {
    setTextSizeState(size);
    localStorage.setItem('carevoice_text_size', size);
  };

  const setVoiceVolume = (vol: number) => {
    setVoiceVolumeState(vol);
    localStorage.setItem('carevoice_voice_volume', vol.toString());
  };

  const setSpeechRate = (rate: number) => {
    setSpeechRateState(rate);
    localStorage.setItem('carevoice_speech_rate', rate.toString());
  };

  // User Auth State
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('carevoice_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [authToken, setAuthToken] = useState<string | null>(() => {
    return localStorage.getItem('carevoice_token') || null;
  });

  // App Data
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [emergencyLogs, setEmergencyLogs] = useState<EmergencyLog[]>([]);
  const [activeEmergencyAlert, setActiveEmergencyAlert] = useState<EmergencyLog | null>(null);
  const [locationRecord, setLocationRecord] = useState<LocationRecord | null>(null);

  // Modals
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isSOSOpen, setIsSOSOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const getAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }
    return headers;
  };

  const checkEmergencyStatus = async () => {
    try {
      const res = await fetch('/api/emergency/status', { headers: getAuthHeaders() });
      if (!res.ok) return;
      const data = await res.json();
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
      const res = await fetch('/api/emergency/acknowledge', {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (!res.ok) return;
      const data = await res.json();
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
      const res = await fetch('/api/emergency/trigger', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          trigger: '🚨 Family Portal Test Emergency SOS Alert',
          timestamp: new Date().toISOString()
        })
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.id) {
        setActiveEmergencyAlert(data);
        checkEmergencyStatus();
      }
    } catch {
      // Gracefully handle error
    }
  };

  const loadUserData = (tokenToUse?: string) => {
    const headers: Record<string, string> = {};
    const tok = tokenToUse || authToken;
    if (tok) {
      headers['Authorization'] = `Bearer ${tok}`;
    }

    Promise.all([
      fetch('/api/medicines', { headers }).then(res => res.ok ? res.json() : []),
      fetch('/api/reminders', { headers }).then(res => res.ok ? res.json() : []),
      fetch('/api/contacts', { headers }).then(res => res.ok ? res.json() : []),
      fetch('/api/emergency/logs', { headers }).then(res => res.ok ? res.json() : [])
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
      const headers: Record<string, string> = { ...getAuthHeaders(), 'x-family-access': 'true' };
      const res = await fetch('/api/location/last-known', { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.success && data.location) {
        setLocationRecord(data.location);
      }
    } catch {
      // Handle gracefully
    }
  };

  const updateSeniorLocation = () => {
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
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
          } catch (e) {
            // fallback gracefully
          }

          try {
            const res = await fetch('/api/location/update', {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({
                latitude: lat,
                longitude: lng,
                accuracy,
                address,
                addressBn
              })
            });
            const data = await res.json();
            if (data.success && data.location) {
              setLocationRecord(data.location);
            }
          } catch (err) {
            console.error("Failed to post location update:", err);
          }
        },
        (error) => {
          console.warn("Geolocation positioning:", error.message);
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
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
    }, 45000);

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
    localStorage.setItem('carevoice_user', JSON.stringify(loggedInUser));
    localStorage.setItem('carevoice_token', token);
    loadUserData(token);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error(err);
    }
    setUser(null);
    setAuthToken(null);
    localStorage.removeItem('carevoice_user');
    localStorage.removeItem('carevoice_token');
    setMedicines([]);
    setReminders([]);
    setContacts([]);
    setEmergencyLogs([]);
  };

  const handleToggleMedicine = async (id: string, taken: boolean) => {
    try {
      const res = await fetch(`/api/medicines/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ taken })
      });
      const updated = await res.json();
      setMedicines(prev => prev.map(m => m.id === id ? updated : m));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddMedicine = async (med: Partial<Medicine>) => {
    try {
      const res = await fetch('/api/medicines', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(med)
      });
      const newMed = await res.json();
      setMedicines(prev => [...prev, newMed]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    try {
      await fetch(`/api/medicines/${id}`, { 
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      setMedicines(prev => prev.filter(m => m.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddContact = async (contact: Partial<Contact>) => {
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(contact)
      });
      const newContact = await res.json();
      setContacts(prev => [...prev, newContact]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteContact = async (id: string) => {
    try {
      await fetch(`/api/contacts/${id}`, { 
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      setContacts(prev => prev.filter(c => c.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddReminder = async (reminder: Partial<Reminder>) => {
    try {
      const res = await fetch('/api/reminders', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(reminder)
      });
      const newRem = await res.json();
      setReminders(prev => [...prev, newRem]);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      await fetch(`/api/reminders/${id}`, { 
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      setReminders(prev => prev.filter(r => r.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearAllData = async () => {
    try {
      await fetch('/api/data/all', { 
        method: 'DELETE',
        headers: getAuthHeaders()
      });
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
    <div className={`min-h-screen transition-colors ${highContrast ? 'bg-black text-yellow-300' : 'bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100'}`}>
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
            onRefreshLocation={fetchLastKnownLocation}
            onAddMedicine={handleAddMedicine}
            onDeleteMedicine={handleDeleteMedicine}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
            onAddReminder={handleAddReminder}
            onDeleteReminder={handleDeleteReminder}
            onClearAllData={handleClearAllData}
          />
        )}
      </main>

      {/* Persistent Big Floating AI Voice Button */}
      {role === 'senior' && (
        <FloatingVoiceButton
          onOpenVoice={() => setIsVoiceOpen(true)}
          language={language}
        />
      )}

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

