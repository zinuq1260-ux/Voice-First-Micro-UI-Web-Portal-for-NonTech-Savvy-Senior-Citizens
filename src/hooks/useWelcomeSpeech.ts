import { useEffect, useRef } from 'react';
import { Language, VoiceGender } from '../types';

interface UseWelcomeSpeechOptions {
  language: Language;
  voiceGender?: VoiceGender;
  voiceVolume?: number;
  speechRate?: number;
  enabled?: boolean;
}

export function useWelcomeSpeech({
  language,
  voiceGender = 'female',
  voiceVolume = 1.0,
  speechRate = 1.0,
  enabled = true
}: UseWelcomeSpeechOptions) {
  const hasSpokenRef = useRef(false);

  useEffect(() => {
    if (!enabled || hasSpokenRef.current) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const speakWelcome = () => {
      if (hasSpokenRef.current) return;
      hasSpokenRef.current = true;

      try {
        window.speechSynthesis.cancel();

        const text = language === 'bn'
          ? 'আসসালামু আলাইকুম। কেয়ারভয়েস এআই-তে আপনাকে স্বাগতম। আমি আপনার ভার্চুয়াল স্বাস্থ্য সেবক।'
          : 'Welcome to CareVoice AI. I am your virtual healthcare companion.';

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language === 'bn' ? 'bn-BD' : 'en-US';
        utterance.volume = Math.min(voiceVolume, 1.0);
        utterance.rate = speechRate;
        utterance.pitch = voiceGender === 'female' ? 1.1 : 0.85;

        const voices = window.speechSynthesis.getVoices();
        const langPrefix = language === 'bn' ? 'bn' : 'en';
        const langVoices = voices.filter(v => v.lang.toLowerCase().startsWith(langPrefix));

        if (voiceGender === 'female') {
          const fVoice = langVoices.find(v => 
            v.name.toLowerCase().includes('female') || 
            v.name.toLowerCase().includes('google bangla') || 
            v.name.toLowerCase().includes('zira') || 
            v.name.toLowerCase().includes('heera') ||
            v.name.toLowerCase().includes('samantha')
          ) || langVoices[0];
          if (fVoice) utterance.voice = fVoice;
        } else {
          const mVoice = langVoices.find(v => 
            v.name.toLowerCase().includes('male') || 
            v.name.toLowerCase().includes('david') || 
            v.name.toLowerCase().includes('ravi') || 
            v.name.toLowerCase().includes('hemant')
          ) || langVoices[1] || langVoices[0];
          if (mVoice) utterance.voice = mVoice;
        }

        window.speechSynthesis.speak(utterance);
      } catch (err) {
        console.warn('Welcome speech synthesis error:', err);
      }
    };

    // Attempt direct welcome speech if voices are loaded
    if (window.speechSynthesis.getVoices().length > 0) {
      speakWelcome();
    } else {
      window.speechSynthesis.onvoiceschanged = () => {
        speakWelcome();
      };
    }

    // User interaction listener in case browser blocks unprompted autoplay audio
    const handleFirstInteraction = () => {
      speakWelcome();
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
    };

    window.addEventListener('click', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    window.addEventListener('touchstart', handleFirstInteraction, { once: true });

    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
      window.removeEventListener('touchstart', handleFirstInteraction);
    };
  }, [language, voiceGender, voiceVolume, speechRate, enabled]);
}
