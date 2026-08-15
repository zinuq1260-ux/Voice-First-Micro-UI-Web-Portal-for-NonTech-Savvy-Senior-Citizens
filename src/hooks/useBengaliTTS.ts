import { useEffect, useState, useRef, useCallback } from 'react';

interface UseBengaliTTSOptions {
  enabled?: boolean;
  rate?: number;
  pitch?: number;
  language?: 'bn-BD' | 'bn-IN' | 'en-US';
}

// Helper to completely strip emojis, symbols, and pictographs from speech text
function stripEmojis(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2300}-\u{23FF}\u{200D}\u{FE0F}]/gu, '')
    .replace(/[\u2022\u2023\u25E6\u2043\u204F\u2190-\u21FF\u2B00-\u2BFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Common UI English-to-Bengali translation dictionary for voice feedback
const BENGALI_TRANSLATIONS: Record<string, string> = {
  'today medicines': 'আজকের ওষুধপত্র',
  'today medication schedule': 'আজকের ওষুধ তালিকা',
  'view medicines': 'ওষুধ তালিকা দেখুন',
  'listen & view medicines': 'ওষুধ তালিকা শুনুন এবং দেখুন',
  'emergency': 'জরুরী সাহায্য',
  'emergency alert': 'জরুরী অ্যালার্ট',
  'settings': 'সেটিংস',
  'voice companion': 'ভয়েস সঙ্গিনী',
  'ai memory': 'এআই মেমোরি',
  'reminders': 'স্মারক',
  'medicine': 'ওষুধের তালিকা',
  'family portal': 'ফ্যামিলি পোর্টাল',
  'logout': 'লগআউট',
  'login': 'লগইন',
  'register': 'রেজিস্টার',
  'save': 'সংরক্ষণ করুন',
  'cancel': 'বাতিল করুন',
  'delete': 'মুছে ফেলুন',
  'edit': 'সম্পাদনা করুন',
  'add': 'যোগ করুন',
  'add contact': 'যোগাযোগ নম্বর যোগ করুন',
  'call': 'কল করুন',
  'play': 'চালু করুন',
  'stop': 'থামান',
  'send': 'পাঠান',
  'voice guidance': 'ভয়েস গাইডেন্স',
  'close': 'বন্ধ করুন',
  'back': 'ফিরে যান'
};

export function useBengaliTTS(options: UseBengaliTTSOptions = {}) {
  const [isEnabled, setIsEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('carevoice_bengali_voice_enabled');
    return saved !== null ? JSON.parse(saved) : true;
  });

  const [speechRate, setSpeechRate] = useState<number>(() => {
    const saved = localStorage.getItem('carevoice_tts_rate');
    return saved ? parseFloat(saved) : (options.rate || 1.0);
  });

  const [speechPitch, setSpeechPitch] = useState<number>(() => {
    const saved = localStorage.getItem('carevoice_tts_pitch');
    return saved ? parseFloat(saved) : (options.pitch || 1.0);
  });

  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [hasBengaliVoice, setHasBengaliVoice] = useState<boolean>(true);
  const lastSpokenTextRef = useRef<string>('');
  const lastSpokenTimeRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Toggle state persistence
  const toggleTTS = useCallback((state?: boolean) => {
    setIsEnabled(prev => {
      const next = state !== undefined ? state : !prev;
      localStorage.setItem('carevoice_bengali_voice_enabled', JSON.stringify(next));
      if (!next) {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
        if (audioRef.current) {
          audioRef.current.pause();
        }
      }
      return next;
    });
  }, []);

  const updateRate = useCallback((newRate: number) => {
    setSpeechRate(newRate);
    localStorage.setItem('carevoice_tts_rate', newRate.toString());
  }, []);

  const updatePitch = useCallback((newPitch: number) => {
    setSpeechPitch(newPitch);
    localStorage.setItem('carevoice_tts_pitch', newPitch.toString());
  }, []);

  // Voice speech engine (Hybrid: Browser Web Speech API + High-Quality Online Audio Fallback)
  const speakText = useCallback((text: string) => {
    if (!isEnabled || !text) return;
    
    let cleanText = stripEmojis(text);
    if (!cleanText) return;

    // Translate English terms to Bengali if matched
    const lower = cleanText.toLowerCase();
    if (BENGALI_TRANSLATIONS[lower]) {
      cleanText = BENGALI_TRANSLATIONS[lower];
    }

    // Prevent duplicate rapid speech within 800ms
    const now = Date.now();
    if (lastSpokenTextRef.current === cleanText && now - lastSpokenTimeRef.current < 800) {
      return;
    }

    lastSpokenTextRef.current = cleanText;
    lastSpokenTimeRef.current = now;

    // Check if browser has native Bengali TTS
    let spokeViaBrowser = false;
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const voices = window.speechSynthesis.getVoices();
        const bnVoice = voices.find(v => v.lang.toLowerCase().startsWith('bn'));

        if (bnVoice) {
          const utterance = new SpeechSynthesisUtterance(cleanText);
          utterance.voice = bnVoice;
          utterance.lang = bnVoice.lang;
          utterance.rate = speechRate;
          utterance.pitch = speechPitch;
          window.speechSynthesis.speak(utterance);
          spokeViaBrowser = true;
        }
      } catch (e) {
        console.warn("Browser SpeechSynthesis failed, using server fallback:", e);
      }
    }

    // High-Quality Fallback via /api/tts?text=...&lang=bn
    if (!spokeViaBrowser) {
      try {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        const ttsUrl = `/api/tts?text=${encodeURIComponent(cleanText)}&lang=bn`;
        const audio = new Audio(ttsUrl);
        audio.playbackRate = speechRate;
        audioRef.current = audio;
        audio.play().catch(err => {
          console.error("Audio TTS playback error:", err);
        });
      } catch (e) {
        console.error("Fallback TTS error:", e);
      }
    }
  }, [isEnabled, speechRate, speechPitch]);

  // Initial check & voice loading + storage listener
  useEffect(() => {
    const syncSettings = () => {
      const savedEnabled = localStorage.getItem('carevoice_bengali_voice_enabled');
      if (savedEnabled !== null) {
        setIsEnabled(JSON.parse(savedEnabled));
      }
      const savedRate = localStorage.getItem('carevoice_tts_rate');
      if (savedRate) {
        setSpeechRate(parseFloat(savedRate));
      }
      const savedPitch = localStorage.getItem('carevoice_tts_pitch');
      if (savedPitch) {
        setSpeechPitch(parseFloat(savedPitch));
      }
    };

    window.addEventListener('storage', syncSettings);

    if (!('speechSynthesis' in window)) {
      setIsSupported(false);
      setHasBengaliVoice(false);
      return () => window.removeEventListener('storage', syncSettings);
    }

    const checkVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      const bnVoice = voices.find(v => v.lang.toLowerCase().startsWith('bn'));
      setHasBengaliVoice(!!bnVoice);
    };

    checkVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = checkVoices;
    }

    return () => {
      window.removeEventListener('storage', syncSettings);
    };
  }, []);

  // Global click listener to speak interactive elements
  useEffect(() => {
    const handleGlobalClick = (event: MouseEvent) => {
      let target = event.target as HTMLElement | null;

      // Check if click is inside Family Portal
      let isInFamilyPortal = false;
      let curr: HTMLElement | null = target;
      while (curr && curr !== document.body) {
        if (curr.getAttribute('data-family-portal') === 'true' || curr.id === 'family-portal-container') {
          isInFamilyPortal = true;
          break;
        }
        curr = curr.parentElement;
      }

      // Check specific setting for Family Portal vs Global
      if (isInFamilyPortal) {
        const familyVoiceSaved = localStorage.getItem('carevoice_family_voice_enabled');
        const familyEnabled = familyVoiceSaved !== null ? JSON.parse(familyVoiceSaved) : true;
        if (!familyEnabled) return;
      } else {
        if (!isEnabled) return;
      }
      
      // Traverse up to find clickable element
      while (target && target !== document.body) {
        const tagName = target.tagName.toLowerCase();
        const role = target.getAttribute('role');
        const isInteractive = 
          tagName === 'button' || 
          tagName === 'a' || 
          tagName === 'input' || 
          tagName === 'select' || 
          role === 'button' || 
          role === 'tab' || 
          role === 'menuitem' || 
          role === 'option' ||
          target.onclick !== null ||
          target.classList.contains('cursor-pointer') ||
          target.hasAttribute('data-speak');

        if (isInteractive) {
          // Get visible text or contentDescription/aria-label
          let label = 
            target.getAttribute('aria-label') || 
            target.getAttribute('title') || 
            target.getAttribute('data-speak') ||
            target.getAttribute('placeholder') ||
            (target as HTMLInputElement).value ||
            target.innerText || 
            target.textContent || 
            '';

          // Clean up label (strip emojis and excess spaces)
          label = stripEmojis(label.replace(/\s+/g, ' '));

          if (label && label.length <= 100) {
            speakText(label);
          }
          break;
        }
        target = target.parentElement;
      }
    };

    document.addEventListener('click', handleGlobalClick, true);
    return () => {
      document.removeEventListener('click', handleGlobalClick, true);
    };
  }, [isEnabled, speakText]);

  return {
    isEnabled,
    toggleTTS,
    speakText,
    speechRate,
    updateRate,
    speechPitch,
    updatePitch,
    isSupported,
    hasBengaliVoice
  };
}
