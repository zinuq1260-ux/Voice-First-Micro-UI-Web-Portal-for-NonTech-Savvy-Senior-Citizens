import React, { useState, useEffect, useRef } from 'react';
import { X, Mic, MicOff, Volume2, Send, Sparkles, Heart, Bot, User, Radio, Activity, Zap, Phone, PhoneCall, AlertTriangle, RotateCw, MessageSquare, Pill, Clock } from 'lucide-react';
import { ChatMessage, Language, Contact, VoiceGender, Medicine, Reminder, AIMemory, MoodTrend } from '../../types';

interface VoiceCompanionModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  contacts?: Contact[];
  medicines?: Medicine[];
  reminders?: Reminder[];
  memories?: AIMemory[];
  onSaveMood?: (sentiment: MoodTrend['sentiment'], score: number) => Promise<void> | void;
  voiceVolume?: number;
  speechRate?: number;
  textSize?: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra';
  voiceGender?: VoiceGender;
}

export const VoiceCompanionModal: React.FC<VoiceCompanionModalProps> = ({
  isOpen,
  onClose,
  language,
  contacts = [],
  medicines = [],
  reminders = [],
  memories = [],
  onSaveMood,
  voiceVolume = 1.5,
  speechRate = 1.0,
  textSize = 'large',
  voiceGender = 'female'
}) => {
  const [activeTab, setActiveTab] = useState<'live' | 'chat'>('live');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'ai',
      text: language === 'bn' 
        ? 'আসসালামু আলাইকুম! আমি আপনার কেয়ারভয়েস এআই সেবক। আজ আপনাকে কীভাবে সাহায্য করতে পারি বলুন?'
        : 'Hello! I am your CareVoice AI companion. How can I help you take care of your health today?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activePhoneCall, setActivePhoneCall] = useState<{ name: string; phone: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Live API States
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveStreaming, setLiveStreaming] = useState(false);
  const [liveSpeaking, setLiveSpeaking] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [audioNeedsUnlock, setAudioNeedsUnlock] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [liveUserTranscript, setLiveUserTranscript] = useState<string>('');

  // WebSocket & Audio Refs
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const stopAllLivePlayback = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    });
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setLiveSpeaking(false);
  };

  // Clean up Live API resources
  const stopLiveSession = () => {
    stopAllLivePlayback();
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (gainNodeRef.current) {
      gainNodeRef.current.disconnect();
      gainNodeRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    nextStartTimeRef.current = 0;
    setLiveConnected(false);
    setLiveStreaming(false);
    setLiveSpeaking(false);
    setAudioNeedsUnlock(false);
  };

  // Resample Float32 audio from hardware sampleRate to 16000Hz if needed
  const resampleTo16kHz = (inputData: Float32Array, sourceSampleRate: number): Float32Array => {
    if (sourceSampleRate === 16000) return inputData;
    const ratio = sourceSampleRate / 16000;
    const newLength = Math.max(1, Math.round(inputData.length / ratio));
    const result = new Float32Array(newLength);
    for (let i = 0; i < newLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s0 = inputData[idx] ?? 0;
      const s1 = inputData[Math.min(idx + 1, inputData.length - 1)] ?? s0;
      result[i] = s0 + (s1 - s0) * frac;
    }
    return result;
  };

  // Convert Float32Array to 16-bit PCM little-endian Base64
  const float32ToPCM16Base64 = (float32Array: Float32Array): string => {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const ensureOutputAudioResumed = async () => {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!outputCtxRef.current || outputCtxRef.current.state === 'closed') {
      outputCtxRef.current = new AudioCtx({ sampleRate: 24000 });
    }
    if (outputCtxRef.current.state === 'suspended') {
      try {
        await outputCtxRef.current.resume();
      } catch {
        // Browsers may require direct click gesture
      }
    }
    setAudioNeedsUnlock(outputCtxRef.current.state === 'suspended');
    return outputCtxRef.current;
  };

  // Playback received 24kHz PCM chunk
  const playLiveAudioChunk = async (base64PCM: string) => {
    try {
      const audioCtx = await ensureOutputAudioResumed();

      const binary = atob(base64PCM);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const view = new DataView(bytes.buffer);
      const numSamples = Math.floor(bytes.length / 2);
      if (numSamples === 0) return;

      const float32Array = new Float32Array(numSamples);
      for (let i = 0; i < numSamples; i++) {
        const int16 = view.getInt16(i * 2, true);
        float32Array[i] = int16 / (int16 < 0 ? 32768 : 32767);
      }

      const audioBuffer = audioCtx.createBuffer(1, float32Array.length, 24000);
      audioBuffer.getChannelData(0).set(float32Array);

      const source = audioCtx.createBufferSource();
      source.buffer = audioBuffer;

      // Create GainNode to boost audio volume for hearing-impaired seniors
      const gainNode = audioCtx.createGain();
      gainNode.gain.setValueAtTime(Math.max(0.1, Math.min(2.0, voiceVolume)), audioCtx.currentTime);

      source.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      const now = audioCtx.currentTime;
      const startTime = Math.max(now + 0.01, nextStartTimeRef.current);
      nextStartTimeRef.current = startTime + audioBuffer.duration;

      activeSourcesRef.current.push(source);
      setLiveSpeaking(true);

      source.onended = () => {
        activeSourcesRef.current = activeSourcesRef.current.filter(s => s !== source);
        if (activeSourcesRef.current.length === 0) {
          setLiveSpeaking(false);
        }
      };

      source.start(startTime);
    } catch (err) {
      console.error("Error playing live audio chunk:", err);
    }
  };

  // Start Gemini Live API Real-Time Audio Streaming
  const startLiveSession = async () => {
    stopLiveSession();
    setLiveError(null);
    setLiveTranscript('');
    setLiveUserTranscript('');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const token = localStorage.getItem('carevoice_token');
    const wsUrl = `${protocol}//${window.location.host}/api/live-ws?token=${encodeURIComponent(token || '')}&language=${encodeURIComponent(language)}&voiceGender=${encodeURIComponent(voiceGender)}`;

    try {
      // 0. Initialize 24kHz Output AudioContext right away so playback is ready
      await ensureOutputAudioResumed();

      // 1. Request microphone permission first
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(language === 'bn' ? 'আপনার ব্রাউজারে মাইক্রোফোন সাপোর্ট নেই।' : 'Microphone audio recording is not supported on this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        }
      });
      mediaStreamRef.current = stream;

      // 2. Create WebSocket connection
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setLiveConnected(true);
        // Send initial voice configuration and user context to server
        ws.send(JSON.stringify({
          type: 'config',
          voiceGender,
          language,
          medicines: medicines.slice(0, 20),
          reminders: reminders.slice(0, 20),
          contacts: contacts.slice(0, 20),
          memories: memories.slice(0, 15)
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.connected) {
            setLiveConnected(true);
          }
          if (data.audio) {
            playLiveAudioChunk(data.audio);
          }
          if (data.outputTranscript) {
            setLiveTranscript(prev => (prev ? `${prev}${data.outputTranscript}` : data.outputTranscript));
          }
          if (data.inputTranscript) {
            setLiveUserTranscript(data.inputTranscript);
            setLiveTranscript('');
          }
          if (data.interrupted) {
            stopAllLivePlayback();
          }
          if (data.moodLogged && onSaveMood) {
            Promise.resolve(
              onSaveMood(data.moodLogged.sentiment || 'Neutral', Number(data.moodLogged.score) || 50)
            ).catch(err => console.error('Failed to persist live mood:', err));
          }
          if (data.error) {
            setLiveError(data.error);
          }
        } catch (e) {
          console.error("Error parsing WebSocket message:", e);
        }
      };

      ws.onerror = (err) => {
        console.error("WebSocket error:", err);
        setLiveError(language === 'bn' ? "লাইভ এপিআই সার্ভারে সংযোগ করতে ব্যর্থ হয়েছে।" : "Failed to connect to Live API server.");
      };

      ws.onclose = () => {
        setLiveConnected(false);
        setLiveStreaming(false);
      };

      // 3. Audio context processor setup (16kHz target PCM)
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume().catch(() => {});
      }
      inputCtxRef.current = inputCtx;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      // Zero-gain node prevents local mic loopback while keeping ScriptProcessor active
      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;
      gainNodeRef.current = silentGain;

      processor.onaudioprocess = (e) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          const rawInput = e.inputBuffer.getChannelData(0);
          const resampled = resampleTo16kHz(rawInput, inputCtx.sampleRate);
          const pcmBase64 = float32ToPCM16Base64(resampled);
          wsRef.current.send(JSON.stringify({ audio: pcmBase64 }));
        }
      };

      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);
      setLiveStreaming(true);

    } catch (err: any) {
      const errName = err?.name || '';
      const errMsg = err?.message || String(err);
      const fullErr = (errName + ' ' + errMsg).toLowerCase();

      if (errName === 'NotAllowedError' || fullErr.includes('permission') || fullErr.includes('denied') || fullErr.includes('notallowed')) {
        console.warn("Microphone permission was denied or is not available:", err);
        setLiveError(language === 'bn' 
          ? 'মাইক্রোফোনের অনুমতি বাতিল করা হয়েছে (Permission Denied)। অনুগ্রহ করে ব্রাউজারের অ্যাড্রেস বারের লক আইকনে ক্লিক করে মাইক্রোফোনের অনুমতি দিন।' 
          : "Microphone permission was denied. Please allow microphone access in your browser settings (click the lock icon in the address bar).");
      } else {
        console.error("Failed to start Live API session:", err);
        setLiveError(errMsg || "Microphone access or Live API connection failed.");
      }
    }
  };

  // Speech Synthesis helper for standard chat
  const speakAIResponse = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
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

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  // Speech Recognition setup
  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = language === 'bn' ? 'bn-BD' : 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);

      recognition.onresult = (event: any) => {
        const speechResult = event.results[0][0].transcript;
        setInputText(speechResult);
        handleSendMessage(speechResult);
      };

      recognition.start();
    } catch (err) {
      console.error("Speech recognition error:", err);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'live') {
      startLiveSession();
    } else {
      stopLiveSession();
      if (!isOpen && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
    return () => {
      stopLiveSession();
    };
  }, [isOpen, activeTab]);

  const checkForPhoneCall = (text: string, userQuery?: string) => {
    if (!text && !userQuery) return null;

    // 1. Check for explicit [CALL: number | name] tag
    const callTagMatch = text.match(/\[CALL:\s*([+0-9\s-]+)\s*\|\s*([^\]]+)\]/i);
    if (callTagMatch) {
      return { phone: callTagMatch[1].trim(), name: callTagMatch[2].trim() };
    }

    const queryStr = (userQuery ? `${userQuery} ${text}` : text).toLowerCase();

    // 2. Check for emergency helplines
    if (queryStr.includes('999') || queryStr.includes('৯৯৯') || queryStr.includes('পুলিশ') || queryStr.includes('অ্যাম্বুলেন্স')) {
      return { phone: '999', name: language === 'bn' ? '৯৯৯ জাতীয় জরুরী সেবা' : '999 National Emergency Service' };
    }
    if (queryStr.includes('16263') || queryStr.includes('১৬২৬৩') || queryStr.includes('স্বাস্থ্য বাতায়ন')) {
      return { phone: '16263', name: language === 'bn' ? '১৬২৬৩ স্বাস্থ্য বাতায়ন' : '16263 Health Helpline' };
    }

    // 3. Check for phone numbers directly in text
    const phoneMatch = text.match(/(?:\+?880|01)[0-9]{8,9}|999|16263|109|333|1090/);
    if (phoneMatch) {
      const matchedNum = phoneMatch[0];
      let matchedName = language === 'bn' ? 'ফোন নম্বর' : 'Phone Contact';
      const foundContact = contacts.find(c => c.phone.includes(matchedNum) || matchedNum.includes(c.phone.replace(/[\+\s-]/g, '')));
      if (foundContact) {
        matchedName = `${foundContact.name} (${foundContact.relationshipBn || foundContact.relationship})`;
      }
      return { phone: matchedNum, name: matchedName };
    }

    // 4. Dynamic Auto-Search across all saved contacts
    if (!contacts || contacts.length === 0) return null;

    // Relationship Synonym Mapping (Bengali & English)
    const synonymGroups = [
      {
        keys: ['son', 'boy', 'ছেলে', 'পোলা', 'পুত্র', 'সন্তান'],
        matches: ['son', 'boy', 'ছেলে', 'পোলা', 'পুত্র', 'সন্তান']
      },
      {
        keys: ['daughter', 'girl', 'মেয়ে', 'মেয়ে', 'কন্যা', 'মাইয়া'],
        matches: ['daughter', 'girl', 'মেয়ে', 'মেয়ে', 'কন্যা', 'মাইয়া']
      },
      {
        keys: ['doctor', 'dr', 'doc', 'ডাক্তার', 'চিকিৎসক', 'ডাঃ', 'ডা.', 'হাসপাতাল', 'মেডিকেল'],
        matches: ['doctor', 'dr', 'doc', 'ডাক্তার', 'চিকিৎসক', 'ডাঃ', 'ডা', 'হাসপাতাল', 'মেডিকেল']
      },
      {
        keys: ['father', 'dad', 'বাবা', 'আব্বু', 'আব্বাজান', 'পিতা', 'শ্বশুর'],
        matches: ['father', 'dad', 'বাবা', 'আব্বু', 'আব্বাজান', 'পিতা', 'শ্বশুর']
      },
      {
        keys: ['mother', 'mom', 'মা', 'আম্মু', 'আম্মাজান', 'মাতা', 'শাশুড়ি', 'শাশুড়ী'],
        matches: ['mother', 'mom', 'মা', 'আম্মু', 'আম্মাজান', 'মাতা', 'শাশুড়ি', 'শাশুড়ী']
      },
      {
        keys: ['brother', 'ভাই', 'দাদা', 'ভাইয়া', 'কাকা'],
        matches: ['brother', 'ভাই', 'দাদা', 'ভাইয়া', 'কাকা']
      },
      {
        keys: ['sister', 'বোন', 'দিদি', 'আপু', 'আপা'],
        matches: ['sister', 'বোন', 'দিদি', 'আপু', 'আপা']
      },
      {
        keys: ['uncle', 'চাচা', 'কাকা', 'মামা', 'খালু', 'ফুফা', 'জেঠা'],
        matches: ['uncle', 'চাচা', 'কাকা', 'মামা', 'খালু', 'ফুফা', 'জেঠা']
      },
      {
        keys: ['aunt', 'ফুফু', 'ফুপি', 'খালা', 'চাচী', 'মামী', 'জেঠি'],
        matches: ['aunt', 'ফুফু', 'ফুপি', 'খালা', 'চাচী', 'মামী', 'জেঠি']
      },
      {
        keys: ['driver', 'ড্রাইভার', 'গাড়ি চালক', 'চালক'],
        matches: ['driver', 'ড্রাইভার', 'গাড়ি চালক', 'চালক']
      },
      {
        keys: ['husband', 'wife', 'spouse', 'স্বামী', 'স্ত্রী', 'বউ', 'হাজবেন্ড', 'ওয়াইফ'],
        matches: ['husband', 'wife', 'spouse', 'স্বামী', 'স্ত্রী', 'বউ', 'হাজবেন্ড', 'ওয়াইফ']
      }
    ];

    // Common English / Bengali Name Transliterations
    const transliterationPairs: [string, string][] = [
      ['tanvir', 'তানভীর'], ['tanvir', 'তানভির'],
      ['nusrat', 'নুসরাত'],
      ['rafiqul', 'রফিকুল'],
      ['rahim', 'রহিম'],
      ['karim', 'করিম'],
      ['masud', 'মাসুদ'],
      ['hasan', 'হাসান'],
      ['hassan', 'হাসান'],
      ['alam', 'আলম'],
      ['kalam', 'কালাম'],
      ['salma', 'সালমা'],
      ['fatema', 'ফাতেমা'],
      ['jasim', 'জসিম'],
      ['kamal', 'কামাল'],
      ['babu', 'বাবু'],
      ['tariq', 'তারেক'],
      ['tarek', 'তারেক'],
      ['rubel', 'রুবেল']
    ];

    for (const c of contacts) {
      const nameLower = c.name.toLowerCase();
      const relLower = c.relationship.toLowerCase();
      const relBnLower = (c.relationshipBn || '').toLowerCase();
      const phoneClean = c.phone.replace(/[^0-9]/g, '');

      // A. Direct Substring Check in Name, Relationship, RelationshipBn, or Phone Number
      if (nameLower && nameLower.length >= 2 && queryStr.includes(nameLower)) {
        return { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
      }
      if (relLower && relLower.length >= 3 && queryStr.includes(relLower)) {
        return { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
      }
      if (relBnLower && relBnLower.length >= 2 && queryStr.includes(relBnLower)) {
        return { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
      }
      if (phoneClean && phoneClean.length >= 5 && queryStr.includes(phoneClean)) {
        return { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
      }

      // B. Word-by-Word Name Tokens & Transliteration Matching
      const nameTokens = nameLower.replace(/[^a-z0-9à-ÿ\u0980-\u09ff]/gi, ' ').split(/\s+/).filter(t => t.length >= 3);
      for (const token of nameTokens) {
        if (queryStr.includes(token)) {
          return { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
        }
        for (const [en, bn] of transliterationPairs) {
          if (token.includes(en) && queryStr.includes(bn)) {
            return { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
          }
          if (token.includes(bn) && queryStr.includes(en)) {
            return { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
          }
        }
      }

      // C. Relationship Synonym Group Matching
      for (const group of synonymGroups) {
        const queryHasGroup = group.keys.some(k => queryStr.includes(k));
        if (queryHasGroup) {
          const contactMatchesGroup = group.matches.some(m => relLower.includes(m) || relBnLower.includes(m) || nameLower.includes(m));
          if (contactMatchesGroup) {
            return { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
          }
        }
      }
    }

    return null;
  };

  const handleSendMessage = async (textToSend?: string) => {
    const query = textToSend || inputText;
    if (!query.trim()) return;

    if (activeTab === 'live' && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ text: query }));
      setInputText('');
      return;
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      language
    };

    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setInputText('');
    setLoading(true);

    // Mood tracking for text interactions
    if (query) {
      try {
        fetch('/api/mood/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: query })
        })
          .then(r => (r.ok ? r.json() : null))
          .then(resData => {
            if (resData?.success && resData?.mood && onSaveMood) {
              return onSaveMood(resData.mood.sentiment, resData.mood.score);
            }
          })
          .catch(err => console.error('Mood analysis failed:', err));
      } catch (e) {}
    }

    // Immediate check on user query for quick response
    const quickCall = checkForPhoneCall(query, query);
    if (quickCall) {
      setActivePhoneCall(quickCall);
      const annText = language === 'bn'
        ? `${quickCall.name}-কে কল দেয়ার জন্য নম্বর স্ক্রিনে দেখানো হয়েছে: ${quickCall.phone}`
        : `Showing phone number for ${quickCall.name} on screen: ${quickCall.phone}`;
      speakAIResponse(annText);
    }

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          language,
          history: messages,
          medicines,
          reminders,
          contacts,
          memories,
          voiceGender
        })
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || `Server error (${res.status})`);
      }
      const aiReply = data.reply || "I am listening and here for you.";

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: aiReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language
      };

      setMessages(prev => [...prev, aiMsg]);
      speakAIResponse(aiReply.replace(/\[CALL:[^\]]+\]/gi, ''));

      // Check if AI reply contains phone call information
      const detectedCall = checkForPhoneCall(aiReply, query);
      if (detectedCall) {
        setActivePhoneCall(detectedCall);
      }

    } catch (err: any) {
      console.error(err);
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: err?.message || (language === 'bn' ? 'সংযোগ করতে সমস্যা হচ্ছে। আবার চেষ্টা করুন।' : 'Connection error. Please try again.'),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="bg-white/95 dark:bg-slate-900/95 w-full max-w-4xl rounded-[24px] sm:rounded-[32px] shadow-[0_0_80px_-20px_rgba(20,184,166,0.3)] border border-white/20 dark:border-slate-700/50 flex flex-col h-[92vh] sm:h-[85vh] max-h-[780px] overflow-hidden animate-in fade-in zoom-in-95 duration-300">
        
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-slate-200/50 dark:border-slate-800/80 bg-white/50 dark:bg-slate-900/50 flex items-center justify-between z-10 relative">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  {language === 'bn' ? 'কেয়ারভয়েস রিয়েল-টাইম এআই' : 'CareVoice AI Live Companion'}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm w-max">
                  <Zap className="w-3 h-3" /> Live API
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>{language === 'bn' ? 'কেয়ারভয়েস লাইভ অ্যাসিস্ট্যান্ট' : 'CareVoice Live Assistant'}</span>
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopLiveSession();
              window.speechSynthesis?.cancel();
              onClose();
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-col sm:flex-row bg-slate-100 dark:bg-slate-800/80 p-2 gap-2 border-b border-slate-200 dark:border-slate-700 shrink-0">
          <button
            onClick={() => setActiveTab('live')}
            className={`flex-1 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              activeTab === 'live'
                ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Radio className="w-3 h-3 sm:w-4 sm:h-4 animate-pulse text-amber-300" />
            <span>{language === 'bn' ? 'রিয়েল-টাইম লাইভ ভয়েস' : 'Live Voice (Realtime)'}</span>
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex-1 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              activeTab === 'chat'
                ? 'bg-teal-600 text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Bot className="w-3 h-3 sm:w-4 sm:h-4" />
            <span>{language === 'bn' ? 'চ্যাট ও মেমোরি' : 'Text & Voice Chat'}</span>
          </button>
        </div>

        {/* Quick Dial Banner */}
        {activePhoneCall && (
          <div className="p-6 bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 text-white border-b-8 border-amber-400 shadow-2xl animate-in slide-in-from-top duration-300 relative z-30">
            <button
              onClick={() => setActivePhoneCall(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/30 hover:bg-black/50 text-white cursor-pointer transition-colors"
              title="Close call card"
            >
              <X className="w-6 h-6" />
            </button>

            <div className="flex flex-col md:flex-row items-center justify-between gap-5 max-w-4xl mx-auto">
              <div className="flex items-center gap-4 text-left w-full md:w-auto">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-xl animate-bounce shrink-0 border-4 border-white">
                  <PhoneCall className="w-10 h-10 sm:w-12 sm:h-12 text-slate-950" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs sm:text-sm font-black uppercase tracking-wider shadow">
                      {language === 'bn' ? 'নম্বর প্রস্তুত | ডায়াল করুন' : 'NUMBER READY TO DIAL'}
                    </span>
                  </div>
                  <h4 className="text-2xl sm:text-3xl font-black text-white mt-1">
                    {activePhoneCall.name}
                  </h4>
                  <p className="text-3xl sm:text-5xl font-black font-mono text-amber-300 tracking-wider my-1 drop-shadow-md">
                    {activePhoneCall.phone}
                  </p>
                </div>
              </div>

              <a
                href={`tel:${activePhoneCall.phone}`}
                onClick={() => {
                  window.location.href = `tel:${activePhoneCall.phone}`;
                }}
                className="w-full md:w-auto px-8 py-4 sm:py-5 rounded-2xl bg-amber-400 hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-black text-xl sm:text-3xl shadow-2xl flex items-center justify-center gap-3 transition-transform hover:scale-105 active:scale-95 cursor-pointer border-4 border-white shrink-0 animate-pulse"
              >
                <Phone className="w-8 h-8 sm:w-10 sm:h-10 text-slate-950 animate-bounce" />
                <span>{language === 'bn' ? 'চাপ দিয়ে কল করুন' : 'TAP TO DIAL NOW'}</span>
              </a>
            </div>
          </div>
        )}

        {/* Content Body */}
        {activeTab === 'live' ? (
          <div className="flex-1 p-6 flex flex-col items-center justify-between bg-slate-900 text-white relative overflow-hidden">
            {/* Background Glow Effects */}
            <div className="absolute -top-24 -left-24 w-72 h-72 bg-teal-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />

            {/* Top Status Indicators */}
            <div className="w-full flex flex-col sm:flex-row items-center justify-between text-[10px] sm:text-xs font-mono bg-slate-800/80 backdrop-blur-md p-2 sm:p-3 rounded-2xl border border-slate-700/80 gap-2">
              <div className="flex items-center gap-2 w-full sm:w-auto justify-center sm:justify-start">
                <span className={`w-2 h-2 sm:w-3 sm:h-3 rounded-full ${liveConnected ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                <span className="font-bold text-slate-200 text-center sm:text-left">
                  {liveConnected 
                    ? (language === 'bn' ? 'কেয়ারভয়েস লাইভ সংযুক্ত' : 'CareVoice Live Connected') 
                    : (language === 'bn' ? 'সংযুক্ত হচ্ছে...' : 'Connecting to Live Voice...')}
                </span>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 text-teal-300 font-bold w-full sm:w-auto justify-center sm:justify-end">
                <Activity className="w-3 h-3 sm:w-4 sm:h-4" />
                <span>16kHz PCM In → 24kHz PCM Out</span>
              </div>
            </div>

            {liveError && (
              <div className="w-full mt-2 p-3 sm:p-4 rounded-2xl bg-red-950/90 border-2 border-red-800 text-red-100 text-xs sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg z-20">
                <div className="flex items-center gap-2 text-center sm:text-left">
                  <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
                  <span>{liveError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => startLiveSession()}
                    className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-black text-xs transition-colors cursor-pointer shadow inline-flex items-center gap-1.5"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{language === 'bn' ? 'অনুমতি আবার দিন' : 'Grant / Retry'}</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('chat')}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-teal-300 font-bold text-xs transition-colors cursor-pointer border border-slate-700 inline-flex items-center gap-1.5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{language === 'bn' ? 'চ্যাট ব্যবহার করুন' : 'Use Text Chat'}</span>
                  </button>
                </div>
              </div>
            )}

            {audioNeedsUnlock && !liveError && (
              <div className="w-full mt-2 p-3 rounded-2xl bg-amber-500/20 border border-amber-400/60 text-amber-100 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 z-20">
                <span>
                  {language === 'bn'
                    ? 'ব্রাউজার অডিও ব্লক করেছে। এআই-এর কথা শুনতে বাটনে চাপ দিন।'
                    : 'Browser paused audio playback. Tap to enable Live AI voice.'}
                </span>
                <button
                  onClick={() => ensureOutputAudioResumed()}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs cursor-pointer shrink-0 inline-flex items-center gap-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'সাউন্ড চালু করুন' : 'Enable Sound'}</span>
                </button>
              </div>
            )}

            {/* Central Animated Orb Visualizer */}
            <div className="my-auto py-2 flex flex-col items-center justify-center text-center relative z-10">
              <div className="relative flex items-center justify-center w-44 h-44 sm:w-56 sm:h-56">
                {/* Advanced Glowing Orbs */}
                <div className={`absolute inset-0 rounded-full bg-teal-500/10 blur-xl transition-opacity duration-1000 ${liveSpeaking ? 'opacity-100 scale-150' : liveStreaming ? 'opacity-50 scale-110' : 'opacity-0 scale-90'}`} />
                <div className={`absolute inset-4 rounded-full bg-emerald-500/20 blur-lg transition-transform duration-700 ${liveSpeaking ? 'scale-125' : liveStreaming ? 'scale-110 animate-pulse' : 'scale-90'}`} />
                
                {/* Central Voice Button */}
                <button
                  onClick={async () => {
                    await ensureOutputAudioResumed();
                    if (liveStreaming) {
                      stopLiveSession();
                    } else {
                      startLiveSession();
                    }
                  }}
                  className={`relative w-32 h-32 sm:w-40 sm:h-40 rounded-full flex flex-col items-center justify-center shadow-2xl transition-all duration-500 cursor-pointer overflow-hidden group ${
                    liveSpeaking 
                      ? 'bg-slate-900 scale-105 shadow-[0_0_50px_rgba(20,184,166,0.5)]' 
                      : liveStreaming 
                        ? 'bg-slate-900 scale-100 hover:scale-105 shadow-[0_0_30px_rgba(20,184,166,0.3)]' 
                        : 'bg-slate-800 hover:scale-105 hover:shadow-[0_0_20px_rgba(20,184,166,0.2)]'
                  }`}
                >
                  {/* Dynamic Gradient Background inside button */}
                  <div className={`absolute inset-0 bg-gradient-to-tr transition-opacity duration-500 ${
                    liveSpeaking ? 'from-teal-600/40 via-emerald-500/40 to-cyan-500/40 opacity-100 animate-pulse' 
                    : liveStreaming ? 'from-teal-600/20 via-emerald-500/20 to-teal-800/20 opacity-100' 
                    : 'opacity-0 group-hover:opacity-10'
                  }`} />
                  
                  {/* Border Glow */}
                  <div className={`absolute inset-0 rounded-full border-2 transition-colors duration-500 ${
                    liveSpeaking ? 'border-teal-400' : liveStreaming ? 'border-emerald-500/50' : 'border-slate-700'
                  }`} />

                  <Mic className={`relative z-10 w-10 h-10 sm:w-12 sm:h-12 transition-colors duration-500 ${
                    liveSpeaking ? 'text-teal-300' : liveStreaming ? 'text-emerald-400' : 'text-slate-400'
                  }`} />
                  <span className={`relative z-10 text-[10px] font-bold uppercase tracking-widest mt-2 transition-colors duration-500 ${
                    liveSpeaking ? 'text-teal-200' : liveStreaming ? 'text-emerald-300' : 'text-slate-400'
                  }`}>
                    {liveStreaming 
                      ? (language === 'bn' ? '১-টেপ বন্ধ' : '1-TAP OFF') 
                      : (language === 'bn' ? '১-টেপ চালু' : '1-TAP ON')}
                  </span>
                </button>
              </div>

              <div className="mt-4 space-y-1.5 relative z-10 max-w-md px-2">
                <h4 className={`text-lg sm:text-xl font-bold tracking-tight transition-colors duration-500 ${
                  liveSpeaking ? 'text-teal-300' : liveStreaming ? 'text-white' : 'text-slate-400'
                }`}>
                  {liveSpeaking 
                    ? (language === 'bn' ? 'এআই উত্তর দিচ্ছে...' : 'AI is speaking...') 
                    : liveStreaming 
                      ? (language === 'bn' ? 'আপনার কথা শুনছি...' : 'I am listening to you...') 
                      : (language === 'bn' ? 'লাইভ সেশন শুরু করুন' : 'Start Live Session')}
                </h4>
                <p className="text-sm text-slate-400 max-w-sm mx-auto font-medium">
                  {language === 'bn' 
                    ? 'আপনার এআই সেবকের সাথে রিয়েল-টাইমে স্বাভাবিকভাবে কথা বলুন।' 
                    : 'Converse naturally in real-time with your AI Care Companion.'}
                </p>
                {(liveUserTranscript || liveTranscript) && (
                  <div className="mt-2 p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 text-xs space-y-1 text-left">
                    {liveUserTranscript && (
                      <p className="text-slate-300">
                        <span className="font-bold text-amber-300">{language === 'bn' ? 'আপনি: ' : 'You: '}</span>
                        {liveUserTranscript}
                      </p>
                    )}
                    {liveTranscript && (
                      <p className="text-teal-200">
                        <span className="font-bold text-emerald-400">{language === 'bn' ? 'কেয়ারভয়েস: ' : 'CareVoice: '}</span>
                        {liveTranscript}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Action Controls & Contact Shortcuts */}
            <div className="w-full space-y-3 pt-4 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-xs font-bold text-slate-400 mr-1 inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'দ্রুত কল:' : 'Quick Dial:'}</span>
                </span>
                {contacts.slice(0, 3).map(c => (
                  <button
                    key={c.id}
                    onClick={() => {
                      const call = { phone: c.phone, name: `${c.name} (${c.relationshipBn || c.relationship})` };
                      setActivePhoneCall(call);
                      const ann = language === 'bn' 
                        ? `${c.name}-কে কল দেয়ার জন্য নম্বর স্ক্রিনে দেখানো হলো: ${c.phone}`
                        : `Showing phone number for ${c.name}: ${c.phone}`;
                      speakAIResponse(ann);
                    }}
                    className="text-xs px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-teal-300 font-bold border border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Phone className="w-3 h-3 text-teal-400" />
                    <span>{c.name} ({c.relationshipBn || c.relationship})</span>
                  </button>
                ))}
                <button
                  onClick={() => {
                    const call = { phone: '999', name: language === 'bn' ? '৯৯৯ জাতীয় জরুরী সেবা' : '999 Emergency' };
                    setActivePhoneCall(call);
                    speakAIResponse(language === 'bn' ? '৯৯৯ জাতীয় জরুরী সেবা নম্বর স্ক্রিনে দেখানো হয়েছে' : 'Showing 999 Emergency helpline on screen');
                  }}
                  className="text-xs px-3 py-1.5 rounded-full bg-red-900/80 hover:bg-red-800 text-white font-black border border-red-700 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Phone className="w-3 h-3 text-red-300 animate-bounce" />
                  <span>{language === 'bn' ? '৯৯৯ জাতীয় সেবা' : '999 Emergency'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={async () => {
                    await ensureOutputAudioResumed();
                    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                      setLiveTranscript('');
                      wsRef.current.send(JSON.stringify({
                        text: language === 'bn'
                          ? 'সালাম! আজকের অবস্থা আর ওষুধের খোঁজ নিয়ে একটি সংক্ষিপ্ত কথা বলুন।'
                          : 'Hello! Please greet me warmly and ask how I am feeling today.'
                      }));
                    } else {
                      startLiveSession();
                    }
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{language === 'bn' ? 'এআই-কে কথা বলতে বলুন' : 'Ask AI to Speak'}</span>
                </button>
                <button
                  onClick={startLiveSession}
                  className="px-5 py-2.5 rounded-2xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-sm shadow-lg flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
                >
                  <Radio className="w-4 h-4" />
                  <span>{language === 'bn' ? 'পুনরায় সংযোগ' : 'Reconnect Live Stream'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Standard Chat Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50 dark:bg-slate-950/50">
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-white shadow ${
                    msg.sender === 'user' ? 'bg-blue-600' : 'bg-teal-600'
                  }`}>
                    {msg.sender === 'user' ? <User className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                  </div>
                  <div className={`max-w-[75%] p-4 rounded-2xl shadow-sm text-lg ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-tr-none'
                      : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-tl-none border border-slate-100 dark:border-slate-700'
                  }`}>
                    <p className="leading-relaxed">{msg.text.replace(/\[CALL:[^\]]+\]/gi, '')}</p>

                    {/* Inline Direct One-Tap Call Button */}
                    {(() => {
                      const call = checkForPhoneCall(msg.text);
                      if (call) {
                        return (
                          <div className="mt-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-800 text-white space-y-3 border-2 border-amber-400 shadow-xl">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black uppercase tracking-wider text-slate-950 bg-amber-400 px-3 py-1 rounded-full shadow">
                                {language === 'bn' ? 'ডায়াল করুন' : 'DIRECT DIAL'}
                              </span>
                              <span className="text-xl sm:text-3xl font-black font-mono text-amber-300 tracking-wider drop-shadow-sm">{call.phone}</span>
                            </div>
                            <h5 className="font-extrabold text-lg text-white">{call.name}</h5>
                            <a
                              href={`tel:${call.phone}`}
                              onClick={() => {
                                window.location.href = `tel:${call.phone}`;
                              }}
                              className="w-full py-3.5 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg sm:text-xl flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-transform active:scale-95 border-2 border-white"
                            >
                              <Phone className="w-6 h-6 text-slate-950 animate-bounce" />
                              <span>{language === 'bn' ? 'চাপ দিন - সরাসরি কল ডায়াল করুন' : 'Tap to Dial Now'}</span>
                            </a>
                          </div>
                        );
                      }
                      return null;
                    })()}

                    <div className={`flex items-center justify-between mt-2 text-xs ${msg.sender === 'user' ? 'text-blue-200' : 'text-slate-400'}`}>
                      <span>{msg.timestamp}</span>
                      {msg.sender === 'ai' && (
                        <button
                          onClick={() => speakAIResponse(msg.text.replace(/\[CALL:[^\]]+\]/gi, ''))}
                          className="flex items-center gap-1 hover:text-teal-600 cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>{language === 'bn' ? 'শুনুন' : 'Read'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
                    <Bot className="w-5 h-5 animate-spin" />
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 text-slate-500 italic">
                    {language === 'bn' ? 'এআই চিন্তা করছে...' : 'CareVoice AI is thinking...'}
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Quick Suggestions Chips */}
            <div className="px-6 py-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
              <button
                onClick={() => handleSendMessage(language === 'bn' ? 'আজ আমার কি কি ওষুধ খাওয়ার আছে?' : 'What medicines should I take today?')}
                className="text-xs px-3 py-1.5 rounded-full bg-teal-50 hover:bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200 font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Pill className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'আমার আজকের ওষুধগুলো কি?' : 'What medicines do I take today?'}</span>
              </button>
              <button
                onClick={() => handleSendMessage(language === 'bn' ? 'আমার ছেলেকে কল করো' : 'Call my son')}
                className="text-xs px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200 font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'আমার ছেলেকে কল করো' : 'Call my son'}</span>
              </button>
              <button
                onClick={() => handleSendMessage(language === 'bn' ? 'আজকের রিমাইন্ডারগুলো কি কি?' : 'Read today reminders')}
                className="text-xs px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'আজকের রিমাইন্ডার' : 'Read reminders'}</span>
              </button>
            </div>
          </>
        )}

        {/* Input & Giant Microphone Bar (Only shown for Text Chat, hidden in Live Voice mode to maximize screen space) */}
        {activeTab === 'chat' && (
          <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-4 shrink-0">
            <button
              onClick={startListening}
              className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg transition-transform active:scale-95 cursor-pointer ${
                isListening ? 'bg-red-600 animate-pulse' : 'bg-teal-600 hover:bg-teal-700'
              }`}
              title="Tap to speak"
            >
              <Mic className="w-7 h-7" />
            </button>

            <input
              type="text"
              placeholder={language === 'bn' ? 'এখানে টাইপ করুন...' : 'Type your message...'}
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
              className="flex-1 px-5 py-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white text-lg focus:outline-none focus:border-teal-500"
            />

            <button
              onClick={() => handleSendMessage()}
              className="px-6 py-4 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-lg shadow-lg flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-6 h-6" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        )}

      </div>
    </div>
  );
};

