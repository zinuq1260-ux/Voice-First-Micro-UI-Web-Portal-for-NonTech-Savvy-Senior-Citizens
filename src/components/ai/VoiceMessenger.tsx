import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Play, Check, CheckCheck, Clock, Send, Volume2, AlertCircle, RefreshCw, Sparkles, Trash2, Archive, ArchiveRestore } from 'lucide-react';
import { VoiceMessage, Language } from '../../types';

interface VoiceMessengerProps {
  role: 'senior' | 'family';
  language: Language;
}

export const VoiceMessenger: React.FC<VoiceMessengerProps> = ({ role, language }) => {
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [failedMessages, setFailedMessages] = useState<{id: string, audioData: string, timestamp: string, errorMsg: string}[]>([]);
  const [errorLog, setErrorLog] = useState<string | null>(null);

  const [summary, setSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);

  const generateSummary = async () => {
    try {
      setIsSummarizing(true);
      setErrorLog(null);
      const token = localStorage.getItem('carevoice_token');
      const res = await fetch('/api/voice-messages/summary', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error("Failed to fetch summary");
      const data = await res.json();
      setSummary(data.summary);
    } catch (err: any) {
      setErrorLog(err.message || "Failed to summarize messages");
    } finally {
      setIsSummarizing(false);
    }
  };

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchMessages = () => {
    const token = localStorage.getItem('carevoice_token');
    fetch('/api/voice-messages', {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setMessages(data);
        }
      })
      .catch(err => {
        console.error(err);
      });
  };

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 4000); // Polling for new messages
    return () => clearInterval(interval);
  }, []);

  const startRecording = async () => {
    try {
      setErrorLog(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(language === 'bn' ? 'আপনার ব্রাউজারে মাইক্রোফোন সাপোর্ট নেই।' : 'Microphone audio recording is not supported on this browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      let options: MediaRecorderOptions = {};
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          options = { mimeType: 'audio/webm;codecs=opus' };
        } else if (MediaRecorder.isTypeSupported('audio/webm')) {
          options = { mimeType: 'audio/webm' };
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          options = { mimeType: 'audio/mp4' };
        } else if (MediaRecorder.isTypeSupported('audio/aac')) {
          options = { mimeType: 'audio/aac' };
        }
      }

      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const mimeType = mediaRecorder.mimeType || (chunksRef.current[0] && chunksRef.current[0].type) || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        
        if (blob.size === 0) {
          setErrorLog(language === 'bn' ? "কোনো অডিও রেকর্ড হয়নি (অডিও খালি)। আবার চেষ্টা করুন।" : "No audio captured. Please try recording again.");
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
          const base64AudioMessage = reader.result as string;
          if (!base64AudioMessage || base64AudioMessage.length < 50) {
            setErrorLog(language === 'bn' ? "অডিও রেকর্ড করতে ব্যর্থ হয়েছে।" : "Audio encoding failed.");
          } else {
            sendVoiceMessage(base64AudioMessage);
          }
        };
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start(200); // collect chunks every 200ms
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error("Error accessing microphone:", err);
      const errMsg = err?.message || String(err);
      if (err?.name === 'NotAllowedError' || errMsg.toLowerCase().includes('permission') || errMsg.toLowerCase().includes('denied')) {
        setErrorLog(language === 'bn' 
          ? "মাইক্রোফোনের অনুমতি দেওয়া হয়নি। অনুগ্রহ করে ব্রাউজারে মাইক্রোফোনের অনুমতি (Permission) দিন।" 
          : "Microphone permission denied. Please allow microphone access in your browser settings.");
      } else {
        setErrorLog(language === 'bn' ? "মাইক্রোফোন সমস্যা: " + errMsg : "Microphone error: " + errMsg);
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(timerRef.current);
    }
  };

  const sendVoiceMessage = async (audioData: string) => {
    try {
      setErrorLog(null);
      if (!audioData) throw new Error("Audio data is empty");
      
      const token = localStorage.getItem('carevoice_token');
      const res = await fetch('/api/voice-messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ audioData, sender: role })
      });
      
      if (!res.ok) {
        let errMsg = `HTTP Error ${res.status}`;
        try {
           const errData = await res.json();
           if (errData.error) errMsg = errData.error;
        } catch(e) {}
        throw new Error(errMsg);
      }
      
      setFailedMessages(prev => prev.filter(m => m.audioData !== audioData));
      fetchMessages();
    } catch (err: any) {
      console.error("Send error:", err);
      const msg = err.message || (language === 'bn' ? 'নেটওয়ার্ক সংযোগে ব্যর্থ' : 'Network error');
      setErrorLog(msg);
      setFailedMessages(prev => {
        if (prev.find(m => m.audioData === audioData)) return prev;
        return [...prev, {
          id: 'failed-' + Date.now(),
          audioData,
          timestamp: new Date().toISOString(),
          errorMsg: msg
        }];
      });
    }
  };

  const markAsRead = async (id: string) => {
    try {
      const token = localStorage.getItem('carevoice_token');
      await fetch(`/api/voice-messages/${id}/read`, {
        method: 'PUT',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      fetchMessages();
    } catch (err) {
      console.error(err);
    }
  };


  
  const archiveMessage = async (id: string, archive: boolean) => {
    try {
      const token = localStorage.getItem('carevoice_token');
      await fetch(`/api/voice-messages/${id}/${archive ? 'archive' : 'unarchive'}`, {
        method: 'PUT',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      fetchMessages();
    } catch (err) {
      console.error(err);
    }
  };

  const deleteMessage = async (id: string) => {
    try {
      const token = localStorage.getItem('carevoice_token');
      await fetch(`/api/voice-messages/${id}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      fetchMessages();
    } catch (err) {
      console.error(err);
    }
  };

  const playMessage = (msg: VoiceMessage) => {
    try {
      if (playingId === msg.id && currentAudioRef.current) {
        currentAudioRef.current.pause();
        setPlayingId(null);
        return;
      }

      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
      }

      const audio = new Audio(msg.audioData);
      currentAudioRef.current = audio;
      setPlayingId(msg.id);

      audio.onended = () => {
        setPlayingId(null);
      };
      audio.onerror = () => {
        setPlayingId(null);
        setErrorLog(language === 'bn' ? "অডিও প্লে করতে সমস্যা হয়েছে।" : "Failed to play audio message.");
      };

      audio.play().catch(err => {
        console.error("Audio playback error:", err);
        setPlayingId(null);
      });

      if (!msg.read && msg.sender !== role) {
        markAsRead(msg.id);
      }
    } catch (err: any) {
      console.error(err);
      setPlayingId(null);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const isSenior = role === 'senior';
  const displayedMessages = messages.filter(m => viewMode === 'archived' ? m.archived : !m.archived);

  return (
    <div className={`flex flex-col h-full bg-white dark:bg-slate-900 rounded-3xl overflow-hidden ${isSenior ? 'shadow-lg border-4 border-teal-500' : 'border border-slate-200 dark:border-slate-800'}`}>
      {/* Header */}
      <div className={`p-4 sm:p-5 ${isSenior ? 'bg-teal-600' : 'bg-slate-50 dark:bg-slate-800'} border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isSenior ? 'bg-white/20' : 'bg-teal-100 text-teal-600 dark:bg-teal-900/50 dark:text-teal-400'}`}>
            <Volume2 className="w-5 h-5 text-current" />
          </div>
          <h3 className={`font-bold text-lg sm:text-xl ${isSenior ? 'text-white' : 'text-slate-800 dark:text-white'}`}>
            {language === 'bn' 
              ? (isSenior ? 'ভয়েস মেসেজ' : 'Family Voice Inbox') 
              : 'Voice Messages'}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {/* Tabs for Active / Archived */}
          <div className="flex bg-black/10 dark:bg-white/10 p-1 rounded-xl">
            <button
              onClick={() => setViewMode('active')}
              className={`px-3 py-1.5 text-sm font-bold rounded-lg transition-colors ${viewMode === 'active' ? (isSenior ? 'bg-white text-teal-600 shadow-sm' : 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm') : (isSenior ? 'text-white hover:bg-white/10' : 'text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-slate-800')}`}
            >
              {language === 'bn' ? 'অ্যাক্টিভ' : 'Active'}
            </button>
            <button
              onClick={() => setViewMode('archived')}
              className={`px-3 py-1.5 text-sm font-bold rounded-lg transition-colors flex items-center gap-1 ${viewMode === 'archived' ? (isSenior ? 'bg-white text-teal-600 shadow-sm' : 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm') : (isSenior ? 'text-white hover:bg-white/10' : 'text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-slate-800')}`}
            >
              <Archive className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'bn' ? 'আর্কাইভ' : 'Archived'}</span>
            </button>
          </div>
          
          <button
            onClick={generateSummary}
            disabled={isSummarizing || messages.length === 0}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl font-bold text-sm transition-all ${
              isSenior 
                ? 'bg-white/20 hover:bg-white/30 text-white'
                : 'bg-indigo-100 hover:bg-indigo-200 text-indigo-700 dark:bg-indigo-900/50 dark:hover:bg-indigo-900/80 dark:text-indigo-300'
            } ${(isSummarizing || messages.length === 0) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer active:scale-95'}`}
          >
            <Sparkles className={`w-4 h-4 ${isSummarizing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">
              {language === 'bn' ? (isSummarizing ? 'সারসংক্ষেপ...' : 'সারসংক্ষেপ') : (isSummarizing ? 'Summarizing...' : 'Summarize')}
            </span>
          </button>
        </div>
      </div>

      {/* Summary Box */}
      {summary && (
        <div className="mx-4 mt-4 p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-100 relative">
          <div className="flex items-center justify-between mb-2">
             <div className="flex items-center gap-2 font-bold">
               <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
               <span>{language === 'bn' ? 'এআই সারসংক্ষেপ' : 'AI Summary'}</span>
             </div>
             <button onClick={() => setSummary(null)} className="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer">
               {language === 'bn' ? 'বন্ধ করুন' : 'Close'}
             </button>
          </div>
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{summary}</p>
        </div>
      )}

      
      {/* Error Log */}
      {errorLog && (
        <div className="mx-4 mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-sm font-medium flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1">
             <p>{language === 'bn' ? 'সমস্যা হয়েছে:' : 'Error:'} {errorLog}</p>
             <button onClick={() => setErrorLog(null)} className="text-xs font-bold underline mt-1 cursor-pointer hover:text-red-800">{language === 'bn' ? 'বন্ধ করুন' : 'Dismiss'}</button>
          </div>
        </div>
      )}
      
      {/* Message List */}

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {displayedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <Mic className="w-12 h-12 mb-3 opacity-20" />
            <p className="text-lg font-medium">
              {language === 'bn' ? 'কোনো মেসেজ নেই' : 'No messages yet'}
            </p>
          </div>
        ) : (
          displayedMessages.map(msg => {
            const isMine = msg.sender === role;
            return (
              <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] sm:max-w-[70%] p-3 rounded-2xl ${
                  isMine 
                    ? (isSenior ? 'bg-teal-100 dark:bg-teal-900/40 text-teal-900 dark:text-teal-100' : 'bg-blue-100 dark:bg-blue-900/40 text-blue-900 dark:text-blue-100')
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                }`}>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => playMessage(msg)}
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-sm cursor-pointer hover:scale-105 transition-transform ${
                        playingId === msg.id
                          ? 'bg-teal-500 text-white dark:bg-teal-600'
                          : (!isMine && !msg.read 
                            ? 'bg-amber-400 text-amber-950 animate-pulse' 
                            : 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white')
                      }`}
                    >
                      {playingId === msg.id ? (
                        <Square className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-5 h-5 ml-1" />
                      )}
                    </button>
                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm font-bold opacity-80">
                          {isMine ? (language === 'bn' ? 'আমি' : 'Me') : (msg.sender === 'senior' ? (language === 'bn' ? 'সিনিয়র' : 'Senior') : (language === 'bn' ? 'পরিবার' : 'Family'))}
                        </span>
                        <span className="text-xs opacity-60 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="w-32 h-6 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden flex items-center px-2">
                        {/* Fake waveform */}
                        <div className="w-full h-1 bg-current opacity-30 rounded-full relative">
                          <div className="absolute left-0 top-0 bottom-0 w-1/3 bg-current rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-2 border-t border-black/5 dark:border-white/5 pt-1 gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => archiveMessage(msg.id, !msg.archived)}
                        className="flex items-center gap-1 text-[10px] font-bold opacity-60 hover:opacity-100 hover:text-indigo-500 transition-colors"
                      >
                        {msg.archived ? <ArchiveRestore className="w-3 h-3" /> : <Archive className="w-3 h-3" />}
                        {language === 'bn' ? (msg.archived ? 'আনআর্কাইভ' : 'আর্কাইভ') : (msg.archived ? 'Unarchive' : 'Archive')}
                      </button>
                      <button
                        onClick={() => deleteMessage(msg.id)}
                        className="flex items-center gap-1 text-[10px] font-bold opacity-60 hover:opacity-100 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                        {isMine ? (language === 'bn' ? 'আনসেন্ড করুন' : 'Unsend') : (language === 'bn' ? 'ডিলিট করুন' : 'Delete')}
                      </button>
                    </div>
                    <div className="flex items-center">
                      {isMine && (
                        msg.read ? <CheckCheck className="w-4 h-4 text-blue-500" /> : <Check className="w-4 h-4 opacity-50" />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        
        {failedMessages.map(msg => (
          <div key={msg.id} className="flex justify-end opacity-80">
            <div className="max-w-[85%] sm:max-w-[70%] p-3 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-100">
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => {
                    const audio = new Audio(msg.audioData);
                    audio.play();
                  }}
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 shadow-sm cursor-pointer hover:scale-105 transition-transform bg-white dark:bg-slate-700 text-red-600"
                >
                  <Play className="w-5 h-5 ml-1" />
                </button>
                <div className="flex-1">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-bold text-red-700 dark:text-red-400">
                      {language === 'bn' ? 'পাঠানো ব্যর্থ হয়েছে' : 'Failed to send'}
                    </span>
                  </div>
                  <div className="text-xs opacity-70 mb-2 truncate max-w-[120px]">{msg.errorMsg}</div>
                </div>
              </div>
              <div className="flex justify-end mt-1 border-t border-red-200 dark:border-red-800/50 pt-2">
                <button 
                  onClick={() => sendVoiceMessage(msg.audioData)}
                  className="flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {language === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'}
                </button>
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />

      </div>

      {/* Record Controls */}
      <div className={`p-4 ${isSenior ? 'bg-teal-50 dark:bg-slate-800/80' : 'bg-slate-50 dark:bg-slate-800'} border-t border-slate-200 dark:border-slate-700`}>
        {isRecording ? (
          <div className="flex items-center gap-3">
            <div className="flex-1 h-14 rounded-full bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-900 flex items-center px-4 justify-between animate-pulse">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400 font-bold">
                <div className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
                <span>{language === 'bn' ? 'রেকর্ডিং হচ্ছে...' : 'Recording...'}</span>
              </div>
              <span className="font-mono text-red-600 dark:text-red-400 font-bold">
                {formatTime(recordingTime)}
              </span>
            </div>
            <button 
              onClick={stopRecording}
              className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95 shrink-0"
            >
              <Send className="w-6 h-6 ml-1" />
            </button>
          </div>
        ) : (
          <button 
            onClick={startRecording}
            className={`w-full h-14 sm:h-16 rounded-full flex items-center justify-center gap-3 shadow-lg transition-transform active:scale-95 text-lg font-bold ${
              isSenior 
                ? 'bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white' 
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <Mic className="w-6 h-6 sm:w-7 sm:h-7" />
            {language === 'bn' 
              ? (isSenior ? 'ভয়েস মেসেজ পাঠাতে চাপুন' : 'ভয়েস রেকর্ড করুন') 
              : 'Tap to Record Voice Message'}
          </button>
        )}
      </div>
    </div>
  );
};
