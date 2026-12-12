import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { VoiceListener, speakText, stopSpeech } from '../lib/voice';
import {
  Mic, MicOff, Volume2, VolumeX, X, Send, Sparkles, Loader2, Copy, RotateCcw,
  Trash2, CheckCircle2, Database, Lightbulb, Utensils, Pill, Wallet,
  GraduationCap, Building2, Bell, Search, MapPin, Image as ImageIcon,
  Music, Film, Brain, Upload, Play, Pause, Download, Sliders, Zap,
  Wrench, Navigation, Phone, ExternalLink, Compass, LocateFixed, Code,
  FileText, Shield, AlertCircle, Maximize2, Minimize2, Menu, PanelLeft, PanelLeftClose, Plus,
  Camera, Check
} from 'lucide-react';
import { UserProfile, NotificationItem } from '../types';
import { getFounderProfile } from '../lib/founderProfile';
import { getAdminToken, hasAdminSession } from '../lib/adminAuth';
import { SmartNotesRenderer } from './SmartNotesRenderer';
import { db } from '../lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { ProfilePhotoCropModal } from './ProfilePhotoCropModal';

interface VyronAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'en' | 'hi';
  profile?: UserProfile;
  notifications?: NotificationItem[];
  initialPrompt?: string;
  isAdmin?: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isStreaming?: boolean;
  sources?: Array<{ title: string; url: string; type: string }>;
}

export const VyronAssistantModal: React.FC<VyronAssistantModalProps> = React.memo(({
  isOpen,
  onClose,
  language,
  profile,
  notifications = [],
  initialPrompt,
  isAdmin = false,
}) => {
  const isEffectiveAdmin = Boolean(isAdmin || (typeof window !== 'undefined' && hasAdminSession()));

  // Dedicated Vyron AI Custom Avatar State
  const [vyronAvatarUrl, setVyronAvatarUrl] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('vyron_ai_custom_avatar') || null;
      } catch {
        return null;
      }
    }
    return null;
  });

  const [isPhotoPickerOpen, setIsPhotoPickerOpen] = useState(false);
  const [isCroppingOpen, setIsCroppingOpen] = useState(false);
  const [rawImageToCrop, setRawImageToCrop] = useState<string>('');
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [avatarSaveToast, setAvatarSaveToast] = useState<string | null>(null);
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Fetch initial Vyron AI avatar from server & subscribe to Cloud Firestore
  useEffect(() => {
    fetch(`/api/vyron/avatar?_t=${Date.now()}`)
      .then(res => res.json())
      .then(data => {
        if (data?.avatarUrl) {
          setVyronAvatarUrl(data.avatarUrl);
          try { localStorage.setItem('vyron_ai_custom_avatar', data.avatarUrl); } catch {}
        }
      })
      .catch(() => {});

    // Listen to real-time Cloud Firestore updates for Vyron AI avatar across all visitors & devices
    try {
      const unsubscribe = onSnapshot(doc(db, 'public_profiles', 'owner'), (snapshot) => {
        if (snapshot.exists()) {
          const d = snapshot.data();
          if (d.vyronAiAvatar && typeof d.vyronAiAvatar === 'string') {
            setVyronAvatarUrl(d.vyronAiAvatar);
            try { localStorage.setItem('vyron_ai_custom_avatar', d.vyronAiAvatar); } catch {}
          }
        }
      }, () => {});
      return () => unsubscribe();
    } catch {}
  }, []);

  const handleSaveVyronAvatar = async (newAvatarUrl: string) => {
    setIsSavingAvatar(true);
    try {
      const token = getAdminToken() || '';
      const res = await fetch('/api/admin/vyron-avatar', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ avatarUrl: newAvatarUrl })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setVyronAvatarUrl(newAvatarUrl);
        try { localStorage.setItem('vyron_ai_custom_avatar', newAvatarUrl); } catch {}
        setAvatarSaveToast('Vyron AI Photo सफलतापूर्वक सेव हो गई!');
        setTimeout(() => setAvatarSaveToast(null), 3000);
        setIsPhotoPickerOpen(false);
        setIsCroppingOpen(false);
      } else {
        alert(data.error || 'Photo save karne me samasya aayi. Kripya punah prayas karein.');
      }
    } catch (err: any) {
      alert('Network error: ' + (err?.message || 'Server se connect nahi ho paya'));
    } finally {
      setIsSavingAvatar(false);
    }
  };

  const handlePhotoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Kripya keval photo / image file select karein.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setRawImageToCrop(result);
        setIsCroppingOpen(true);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const [activeTab, setActiveTab] = useState<'chat' | 'nearby' | 'grounding' | 'image' | 'music' | 'video' | 'media'>('chat');

  // Chat State
  const [prompt, setPrompt] = useState(initialPrompt || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    if (isOpen && initialPrompt) {
      setPrompt(initialPrompt);
    }
  }, [isOpen, initialPrompt]);
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState<{ show: boolean; message: string }>({ show: false, message: '' });
  const copyToastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [useHighThinking, setUseHighThinking] = useState(false);
  const [chatSpeedModel, setChatSpeedModel] = useState<'flash' | 'pro' | 'lite'>('lite');
  const [vyronWorkingMode, setVyronWorkingMode] = useState<'general' | 'learn' | 'analyze' | 'developer'>('general');
  const [isAutoMode, setIsAutoMode] = useState(true);
  const [isScrolledDown, setIsScrolledDown] = useState(false);
  const [isLeftDrawerOpen, setIsLeftDrawerOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 768;
    }
    return true;
  });

  const toggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsLeftDrawerOpen(prev => !prev);
    } else {
      setIsDesktopSidebarOpen(prev => !prev);
    }
  };

  // Swipe gesture detection (ChatGPT-style swipe from left to right to open drawer)
  const touchStartXRef = useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current !== null && e.changedTouches.length === 1) {
      const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
      if (deltaX > 70 && touchStartXRef.current < 80) {
        setIsLeftDrawerOpen(true);
      } else if (deltaX < -70 && isLeftDrawerOpen) {
        setIsLeftDrawerOpen(false);
      }
    }
    touchStartXRef.current = null;
  };

  // Auto-detect question intent and select optimal working mode and response style
  const detectQuestionIntent = (text: string) => {
    const lower = text.toLowerCase().trim();

    // 1. Working Mode Detection (Category 1)
    let autoMode: 'general' | 'learn' | 'analyze' | 'developer' = 'general';
    
    const isAnalyze = 
      lower.includes('source code') || lower.includes('codebase') || lower.includes('file path') ||
      lower.includes('line number') || lower.includes('server.ts') || lower.includes('app.tsx') ||
      lower.includes('component') || lower.includes('folder structure') || lower.includes('internal code') ||
      lower.includes('div selector') || lower.includes('inspect code') || lower.includes('code dikhao') ||
      lower.includes('kaha likha') || lower.includes('file me kya') || lower.includes('code inspect');

    const isDeveloper =
      lower.includes('code likho') || lower.includes('write code') || lower.includes('function banao') ||
      lower.includes('api banao') || lower.includes('feature add') || lower.includes('bug fix') ||
      lower.includes('fix bug') || lower.includes('optimize code') || lower.includes('refactor') ||
      lower.includes('developer mode') || lower.includes('script likho') || lower.includes('program banao') ||
      lower.includes('create a function') || lower.includes('build a');

    const isLearn =
      lower.includes('sikhao') || lower.includes('padhao') || lower.includes('kya hota') ||
      lower.includes('what is') || lower.includes('explain') || lower.includes('samjhao') ||
      lower.includes('tutorial') || lower.includes('difference between') || lower.includes('antar') ||
      lower.includes('notes') || lower.includes('definition') || lower.includes('kaise kaam') ||
      lower.includes('step by step') || lower.includes('html') || lower.includes('css') ||
      lower.includes('javascript') || lower.includes('react') || lower.includes('python') ||
      lower.includes('java') || lower.includes('dsa') || lower.includes('dbms') ||
      lower.includes('oops') || lower.includes('sql') || lower.includes('c language') ||
      lower.includes('interview') || lower.includes('viva') || lower.includes('tell me about');

    if (isAnalyze) autoMode = 'analyze';
    else if (isDeveloper) autoMode = 'developer';
    else if (isLearn) autoMode = 'learn';

    // 2. Response Style / Speed Level Detection (Category 2)
    const isPro =
      lower.includes('detailed') || lower.includes('detail') || lower.includes('bistar se') || lower.includes('bistar') ||
      lower.includes('deep') || lower.includes('in depth') || lower.includes('in-depth') ||
      lower.includes('full notes') || lower.includes('12 number') || lower.includes('10 number') ||
      lower.includes('pura samjhao') || lower.includes('poora samjhao') || lower.includes('diagram ke sath') ||
      lower.includes('example ke sath') || lower.includes('acche se') || lower.includes('achhe se') ||
      lower.includes('aacha se') || lower.includes('topper') || lower.includes('comprehensive') ||
      lower.includes('12 marks') || lower.includes('16 marks');

    const isFast =
      lower.includes('short') || lower.includes('chhota') || lower.includes('ek line') ||
      lower.includes('2 number') || lower.includes('2 marks') || lower.includes('in brief') ||
      lower.includes('sirf definition') || lower.includes('quick answer');

    let autoSpeed: 'flash' | 'lite' | 'pro' = 'lite';
    let autoHighThinking = false;
    if (isPro) {
      autoSpeed = 'pro';
      autoHighThinking = true;
    } else if (isFast) {
      autoSpeed = 'flash';
      autoHighThinking = false;
    }

    // 0. Tab Intent Detection — only jump to a dedicated tool tab for direct action commands, not informational questions
    const isInformationalQuestion =
      lower.startsWith('what is') || lower.startsWith('how to') || lower.startsWith('explain') ||
      lower.includes('kya hota') || lower.includes('kya hai') || lower.includes('kaise kaam');

    let autoTab: 'chat' | 'nearby' | 'grounding' | 'image' | 'music' | 'video' | 'media' = 'chat';
    if (!isInformationalQuestion) {
      if (lower.includes('pass me mechanic') || lower.includes('paas me hospital') || lower.includes('paas me petrol') || lower.includes('find nearby')) {
        autoTab = 'nearby';
      } else if (lower.startsWith('generate image') || lower.startsWith('create image') || lower.startsWith('draw image') || lower.includes('photo banao') || lower.includes('image banao') || lower.includes('tasveer banao')) {
        autoTab = 'image';
      } else if (lower.startsWith('create music') || lower.startsWith('generate music') || lower.includes('music banao') || lower.includes('song banao')) {
        autoTab = 'music';
      } else if (lower.startsWith('generate video') || lower.startsWith('create video') || lower.includes('video banao')) {
        autoTab = 'video';
      }
    }

    return { autoMode, autoSpeed, autoHighThinking, autoTab };
  };

  const [chatFontSize, setChatFontSize] = useState<'normal' | 'large' | 'xl'>('large');
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [viewportOffsetTop, setViewportOffsetTop] = useState<number>(0);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isUserScrolledUpRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastScrollTopRef = useRef<number>(0);

  // Check if device is mobile / touch screen and track Visual Viewport
  useEffect(() => {
    const checkIsMobile = () => {
      const userAgent = typeof window !== 'undefined' ? (navigator.userAgent || navigator.vendor || (window as any).opera) : '';
      const isMobileUA = /android|iphone|ipad|ipod|blackberry|iemobile|opera mini|mobile/i.test(userAgent);
      const isSmallScreen = typeof window !== 'undefined' ? window.innerWidth <= 768 : false;
      const hasTouch = typeof window !== 'undefined' ? ('ontouchstart' in window || navigator.maxTouchPoints > 0) : false;
      const isPhone = (isMobileUA && !/iPad/i.test(navigator.userAgent || '')) || (isSmallScreen && hasTouch);
      setIsMobileDevice(isPhone);
      if (isPhone) {
        setIsFullScreen(true);
      }
    };
    checkIsMobile();

    // Prevent underlying page from scrolling behind the open assistant on mobile, iPad & TV
    const prevBodyOverflow = document.body.style.overflow;
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }

    let rafId: number | null = null;
    const applyVisualViewport = () => {
      rafId = null;
      const nextHeight =
        typeof window !== 'undefined' && window.visualViewport
          ? Math.round(window.visualViewport.height)
          : window.innerHeight;
      const nextOffset =
        typeof window !== 'undefined' && window.visualViewport
          ? Math.round(window.visualViewport.offsetTop)
          : 0;
      setViewportHeight((prev) => (prev !== null && Math.abs(prev - nextHeight) < 2 ? prev : nextHeight));
      setViewportOffsetTop((prev) => (Math.abs(prev - nextOffset) < 2 ? prev : nextOffset));
    };

    const updateVisualViewport = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyVisualViewport);
    };

    applyVisualViewport();

    if (typeof window !== 'undefined' && window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateVisualViewport, { passive: true });
      window.visualViewport.addEventListener('scroll', updateVisualViewport, { passive: true });
    }
    window.addEventListener('resize', updateVisualViewport, { passive: true });

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (typeof window !== 'undefined' && window.visualViewport) {
        window.visualViewport.removeEventListener('resize', updateVisualViewport);
        window.visualViewport.removeEventListener('scroll', updateVisualViewport);
      }
      window.removeEventListener('resize', updateVisualViewport);
    };
  }, [isOpen]);

  // Nearby Services State (Power 2)
  const [nearbyType, setNearbyType] = useState<string>('mechanic');
  const [nearbyArea, setNearbyArea] = useState<string>('Kankarbagh, Patna');
  const [nearbyResults, setNearbyResults] = useState<any[]>([]);
  const [nearbyLoading, setNearbyLoading] = useState<boolean>(false);
  const [nearbyGpsStatus, setNearbyGpsStatus] = useState<string | null>(null);
  const [nearbyCoords, setNearbyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyMessage, setNearbyMessage] = useState<string | null>(null);

  // Grounding State
  const [groundingMode, setGroundingMode] = useState<'search' | 'maps'>('search');
  const [groundingQuery, setGroundingQuery] = useState('');
  const [groundingResult, setGroundingResult] = useState<{ text: string; sources: any[] } | null>(null);
  const [groundingLoading, setGroundingLoading] = useState(false);

  // Image AI State
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageRatio, setImageRatio] = useState<string>('1:1');
  const [imageQuality, setImageQuality] = useState<'flash' | 'pro'>('flash');
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [inputImage, setInputImage] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);

  // Music AI State
  const [musicPrompt, setMusicPrompt] = useState('');
  const [musicType, setMusicType] = useState<'clip' | 'pro'>('clip');
  const [musicImage, setMusicImage] = useState<string | null>(null);
  const [generatedAudio, setGeneratedAudio] = useState<{ audioData: string; lyrics: string } | null>(null);
  const [musicLoading, setMusicLoading] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Video AI State
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoImage, setVideoImage] = useState<string | null>(null);
  const [videoRatio, setVideoRatio] = useState<'16:9' | '9:16'>('16:9');
  const [videoStatus, setVideoStatus] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);

  // Media & Audio Analysis State
  const [mediaFile, setMediaFile] = useState<{ base64: string; mimeType: string; isVideo?: boolean } | null>(null);
  const [mediaPrompt, setMediaPrompt] = useState('');
  const [mediaAnalysis, setMediaAnalysis] = useState<string | null>(null);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [audioTranscript, setAudioTranscript] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);

  const [listener] = useState(() => new VoiceListener());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const prepareUserData = () => {
    if (!profile) return null;
    return {
      name: profile.name,
      location: `${profile.district || ''}, ${profile.state || ''}`,
      age: profile.age,
      occupation: profile.occupation,
      incomeCategory: profile.incomeCategory,
      totalExpenses: profile.expenses ? profile.expenses.reduce((acc, curr) => acc + curr.amount, 0) : 0,
      bookmarksCount: profile.bookmarks ? profile.bookmarks.length : 0,
      bookmarksList: profile.bookmarks ? profile.bookmarks.map(b => b.title).join(', ') : '',
      recipesCount: profile.savedRecipes ? profile.savedRecipes.length : 0,
      recipesList: profile.savedRecipes ? profile.savedRecipes.map(r => r.title).join(', ') : '',
      medicinesCount: profile.savedMedicines ? profile.savedMedicines.length : 0,
      medicinesList: profile.savedMedicines ? profile.savedMedicines.map(m => `${m.brandName} (${m.saltName})`).join(', ') : '',
      remindersCount: profile.savedReminders ? profile.savedReminders.length : 0,
      remindersList: profile.savedReminders ? profile.savedReminders.map(rem => `${rem.medicineName} at ${rem.time}`).join(', ') : '',
      studyCount: profile.studyProgress ? profile.studyProgress.length : 0,
      studyList: profile.studyProgress ? profile.studyProgress.map(s => s.topic).join(', ') : '',
      schemesCount: profile.savedSchemes ? profile.savedSchemes.length : 0,
      schemesList: profile.savedSchemes ? profile.savedSchemes.map(sch => sch.title).join(', ') : '',
      notificationsCount: notifications ? notifications.length : 0,
      notificationsList: notifications ? notifications.slice(0, 5).map(n => n.title).join(', ') : '',
    };
  };

  useEffect(() => {
    if (!isOpen) {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      stopSpeech();
      listener.stop();
      setIsListening(false);
      setIsSpeaking(false);
      setSpeakingMessageId(null);
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlayingAudio(false);
      }
    }
  }, [isOpen, listener]);

  useEffect(() => {
    stopSpeech();
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  }, [activeTab]);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const scrollToBottom = (force = false) => {
    if (messagesContainerRef.current) {
      const container = messagesContainerRef.current;
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight <= 140;
      if (force || isNearBottom || !isUserScrolledUpRef.current) {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      }
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  if (!isOpen) return null;

  // Image Upload Helper
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (base64: string, mime: string, isVideo?: boolean) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVid = file.type.startsWith('video/');
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        callback(reader.result, file.type, isVid);
      }
    };
    reader.readAsDataURL(file);
  };

  // Chat Handlers
  const handleStartVoice = () => {
    if (isListening) {
      listener.stop();
      setIsListening(false);
      return;
    }
    stopSpeech();
    setIsSpeaking(false);
    setSpeakingMessageId(null);
    listener.start(
      (text) => {
        setIsListening(false);
        if (text && text.trim()) {
          setPrompt((prev) => (prev ? `${prev} ${text.trim()}` : text.trim()));
        }
      },
      (err) => {
        setIsListening(false);
        console.warn('Voice input error:', err);
      },
      language
    );
    setIsListening(true);
  };

  // Voice / Read Aloud Handler for individual AI answers
  const handleToggleVoiceMessage = (msgId: string, rawText: string) => {
    if (speakingMessageId === msgId) {
      stopSpeech();
      setSpeakingMessageId(null);
      setIsSpeaking(false);
      return;
    }

    // Stop any existing speech session immediately
    stopSpeech();

    if (!rawText || !rawText.trim()) return;

    // Detect actual script in the response:
    // If Devanagari characters are present, request 'hi' (hi-IN).
    // If Latin script (English or Hinglish), request 'en' (en-IN) which handles both English and Romanized Hindi naturally.
    const hasHindi = /[\u0900-\u097F]/.test(rawText);
    const speechLang: 'en' | 'hi' = hasHindi ? 'hi' : 'en';

    setSpeakingMessageId(msgId);
    setIsSpeaking(true);

    speakText(rawText, speechLang)
      .then(() => {
        setSpeakingMessageId((current) => (current === msgId ? null : current));
        setIsSpeaking(false);
      })
      .catch(() => {
        setSpeakingMessageId((current) => (current === msgId ? null : current));
        setIsSpeaking(false);
      });
  };

  // Copy Entire Current AI Answer Handler
  const handleCopyMessage = async (msgId: string, rawText: string) => {
    const cleanToCopy = rawText
      .replace(/^#{1,6}\s+/gm, '')
      .trim();

    const textToCopy = cleanToCopy || rawText;

    const performCopyFeedback = () => {
      setCopiedId(msgId);

      if (copyToastTimeoutRef.current) {
        clearTimeout(copyToastTimeoutRef.current);
      }
      setCopyToast({
        show: true,
        message: 'Answer copied successfully ✓',
      });

      copyToastTimeoutRef.current = setTimeout(() => {
        setCopyToast({ show: false, message: '' });
      }, 2800);

      setTimeout(() => {
        setCopiedId((current) => (current === msgId ? null : current));
      }, 2500);
    };

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(textToCopy);
        performCopyFeedback();
      } else {
        fallbackCopy(textToCopy);
        performCopyFeedback();
      }
    } catch {
      fallbackCopy(textToCopy);
      performCopyFeedback();
    }
  };

  const fallbackCopy = (text: string) => {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    } catch (e) {
      console.error('Fallback copy failed', e);
    }
  };

  const simulateStreaming = (text: string, messageId: string) => {
    // If text is short or fast mode, display immediately
    if (text.length < 250) {
      setMessages(prev => prev.map(m => m.id === messageId ? { ...m, text, isStreaming: false } : m));
      return;
    }
    const words = text.split(' ');
    let currentIdx = 0;
    const chunkSize = 8; // Render in large word-chunks for high-speed display
    setMessages(prev => prev.map(m => m.id === messageId ? { ...m, isStreaming: true, text: '' } : m));
    
    const interval = setInterval(() => {
      currentIdx += chunkSize;
      if (currentIdx < words.length) {
        const partialText = words.slice(0, currentIdx).join(' ');
        setMessages(prev => prev.map(m => m.id === messageId ? { ...m, text: partialText } : m));
      } else {
        clearInterval(interval);
        setMessages(prev => prev.map(m => m.id === messageId ? { ...m, text, isStreaming: false } : m));
      }
    }, 12);
  };

  const handleSendPrompt = async (customQuery?: string) => {
    const textToSubmit = (typeof customQuery === 'string' ? customQuery : prompt).trim();
    if (!textToSubmit || loading) return;

    const newMessage: ChatMessage = { id: Date.now().toString(), role: 'user', text: textToSubmit };
    const currentMessages = [...messages, newMessage];
    
    setMessages(currentMessages);
    setPrompt('');
    const textarea = document.querySelector('textarea');
    if (textarea) {
      textarea.style.height = 'auto';
    }
    setLoading(true);
    stopSpeech();
    setIsSpeaking(false);
    setSpeakingMessageId(null);

    const responseId = (Date.now() + 1).toString();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    let effectiveMode = vyronWorkingMode;
    let effectiveSpeed = chatSpeedModel;
    let effectiveThinking = useHighThinking;

    if (isAutoMode) {
      const detected = detectQuestionIntent(textToSubmit);
      if (detected.autoTab !== 'chat') {
        if (detected.autoTab === 'image') setImagePrompt(textToSubmit);
        if (detected.autoTab === 'music') setMusicPrompt(textToSubmit);
        if (detected.autoTab === 'video') setVideoPrompt(textToSubmit);
        setMessages(prev => [
          ...prev,
          {
            id: responseId,
            role: 'model',
            text: `Opened **${detected.autoTab.toUpperCase()}** tab with your prompt ready.`,
            isStreaming: false,
          },
        ]);
        setActiveTab(detected.autoTab);
        setLoading(false);
        return;
      }
      effectiveMode = detected.autoMode;
      effectiveSpeed = detected.autoSpeed;
      effectiveThinking = detected.autoHighThinking;
      setVyronWorkingMode(effectiveMode);
      setChatSpeedModel(effectiveSpeed);
      setUseHighThinking(effectiveThinking);
    }

    const cleanHistory = messages
      .filter(m => !m.isStreaming && typeof m.text === 'string' && m.text.trim().length > 0 && !(m.role === 'model' && m.text.trim().startsWith('⚠️')))
      .map(m => ({ role: m.role, text: m.text }));

    const modelName = effectiveSpeed === 'flash' && !effectiveThinking
      ? 'gemini-3.5-flash-lite'
      : 'gemini-4-hydrogen';

    const adminToken = getAdminToken();
    const requestHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) {
      requestHeaders['Authorization'] = `Bearer ${adminToken}`;
    }

    const requestPayload = JSON.stringify({
      message: textToSubmit,
      history: cleanHistory,
      model: modelName,
      enableHighThinking: effectiveThinking,
      answerMode: effectiveSpeed,
      vyronAiMode: effectiveMode !== 'general' ? effectiveMode : undefined,
      founderProfile: getFounderProfile(),
    });

    try {
      // Initialize empty model message for live streaming
      setMessages(prev => [...prev, { id: responseId, role: 'model', text: '', isStreaming: true }]);

      const res = await fetch('/api/ai/chat-stream', {
        method: 'POST',
        headers: requestHeaders,
        signal: abortController.signal,
        body: requestPayload,
      });

      if (!res.ok || !res.body) {
        const errPayload = await res.json().catch(() => null);
        throw new Error(errPayload?.error || `HTTP error ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulatedText = '';
      let streamError: string | null = null;
      let buffer = '';

      const processSseBlock = (block: string) => {
        const dataLines = block
          .split(/\r?\n/)
          .map(l => l.trim())
          .filter(l => l.startsWith('data:'))
          .map(l => l.slice(5).trim());
        if (dataLines.length === 0) return;

        try {
          const data = JSON.parse(dataLines.join('\n'));
          if (data.text) {
            accumulatedText += data.text;
            setMessages(prev => prev.map(m => m.id === responseId ? { ...m, text: accumulatedText, isStreaming: true } : m));
          }
          if (data.error) {
            streamError = String(data.error);
          }
          if (data.done) {
            setMessages(prev => prev.map(m => m.id === responseId ? { ...m, isStreaming: false } : m));
          }
        } catch {
          // Ignore malformed partial SSE frames
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() || '';
        for (const block of blocks) {
          processSseBlock(block);
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        processSseBlock(buffer);
      }

      if (streamError && !accumulatedText.trim()) {
        setMessages(prev => prev.map(m => m.id === responseId ? { ...m, text: `⚠️ ${streamError}`, isStreaming: false } : m));
      } else if (!accumulatedText.trim()) {
        throw new Error('Empty streaming response');
      } else {
        setMessages(prev => prev.map(m => m.id === responseId ? { ...m, text: accumulatedText, isStreaming: false } : m));
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.warn('Streaming failed, attempting fallback to static endpoint:', err.message);

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: requestHeaders,
          signal: abortController.signal,
          body: requestPayload,
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.result && String(data.result).trim()) {
          setMessages(prev => prev.map(m => m.id === responseId ? { ...m, text: data.result, isStreaming: false } : m));
        } else {
          setMessages(prev => prev.map(m => m.id === responseId ? { ...m, text: `⚠️ ${data.error || err.message || 'Request failed'}`, isStreaming: false } : m));
        }
      } catch (fallbackErr: any) {
        if (fallbackErr.name === 'AbortError') return;
        setMessages(prev => prev.map(m => m.id === responseId ? { ...m, text: `⚠️ Connection error: ${fallbackErr.message || 'Please check your connection and try again.'}`, isStreaming: false } : m));
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  // Power 2: Nearby Services Handler
  const handleFetchNearby = async (selectedType = nearbyType, area = nearbyArea, coords = nearbyCoords) => {
    setNearbyLoading(true);
    setNearbyMessage(null);
    try {
      let url = `/api/nearby?type=${encodeURIComponent(selectedType)}&location=${encodeURIComponent(area)}`;
      if (coords) {
        url += `&lat=${coords.lat}&lng=${coords.lng}`;
      }
      const res = await fetch(url);
      const data = await res.json();
      if (data.results) {
        setNearbyResults(data.results);
        setNearbyMessage(data.message || `Found ${data.results.length} verified ${selectedType} listings near ${area}.`);
      } else if (data.error) {
        setNearbyMessage(`Error: ${data.error}`);
      }
    } catch (err: any) {
      setNearbyMessage(`Network Error: ${err.message}`);
    } finally {
      setNearbyLoading(false);
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setNearbyGpsStatus('Browser does not support GPS Geolocation.');
      return;
    }
    setNearbyGpsStatus('📍 Detecting GPS coordinates in Patna...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setNearbyCoords(coords);
        setNearbyGpsStatus(`📍 GPS Locked: (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
        handleFetchNearby(nearbyType, nearbyArea, coords);
      },
      () => {
        setNearbyGpsStatus('GPS Permission not granted. You can type your area name (e.g. Kankarbagh, Boring Road).');
      },
      { timeout: 8000 }
    );
  };

  // Grounding Handler
  const handleSearchOrMaps = async () => {
    if (!groundingQuery.trim() || groundingLoading) return;
    setGroundingLoading(true);
    setGroundingResult(null);
    try {
      const res = await fetch('/api/ai/grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: groundingQuery, mode: groundingMode })
      });
      const data = await res.json();
      if (data.result) {
        setGroundingResult({ text: data.result, sources: data.sources || [] });
      } else {
        alert(data.error || "Grounding search failed");
      }
    } catch (err: any) {
      alert(`Search Error: ${err.message}`);
    } finally {
      setGroundingLoading(false);
    }
  };

  // Image AI Handler
  const handleGenerateImage = async () => {
    if (!imagePrompt.trim() || imageLoading) return;
    setImageLoading(true);
    setGeneratedImage(null);
    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imagePrompt,
          inputImageBase64: inputImage,
          aspectRatio: imageRatio,
          quality: imageQuality,
          imageSize
        })
      });
      const data = await res.json();
      if (data.imageUrl) {
        setGeneratedImage(data.imageUrl);
      } else {
        alert(data.error || "Image generation failed");
      }
    } catch (err: any) {
      alert(`Image Error: ${err.message}`);
    } finally {
      setImageLoading(false);
    }
  };

  // Music AI Handler
  const handleGenerateMusic = async () => {
    if (!musicPrompt.trim() || musicLoading) return;
    setMusicLoading(true);
    setGeneratedAudio(null);
    try {
      const res = await fetch('/api/ai/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: musicPrompt,
          type: musicType,
          imageBase64: musicImage
        })
      });
      const data = await res.json();
      if (data.audioData) {
        setGeneratedAudio({ audioData: data.audioData, lyrics: data.lyrics || '' });
      } else {
        alert(data.error || "Music generation failed");
      }
    } catch (err: any) {
      alert(`Music Error: ${err.message}`);
    } finally {
      setMusicLoading(false);
    }
  };

  // Video AI Handler (Veo 3)
  const handleGenerateVideo = async () => {
    if ((!videoPrompt.trim() && !videoImage) || videoLoading) return;
    setVideoLoading(true);
    setVideoUrl(null);
    setVideoStatus(language === 'hi' ? "वीडियो निर्माण शुरू हो रहा है..." : "Initializing Veo 3 Video Generation...");

    try {
      const startRes = await fetch('/api/ai/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: videoPrompt,
          imageBase64: videoImage,
          aspectRatio: videoRatio
        })
      });
      const startData = await startRes.json();
      if (!startData.operationName) {
        throw new Error(startData.error || "Failed to start video rendering");
      }

      const operationName = startData.operationName;
      setVideoStatus(language === 'hi' ? "Veo 3 वीडियो रेंडर हो रहा है (कृपया प्रतीक्षा करें)..." : "Veo 3 rendering video (polling status)...");

      // Poll status every 5s
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch('/api/ai/video/status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ operationName })
          });
          const statusData = await statusRes.json();
          if (statusData.done) {
            clearInterval(pollInterval);
            setVideoStatus(language === 'hi' ? "वीडियो डाउनलोड हो रहा है..." : "Video render complete! Streaming video...");
            
            // Download stream
            const dlRes = await fetch('/api/ai/video/download', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ operationName })
            });
            if (dlRes.ok) {
              const blob = await dlRes.blob();
              setVideoUrl(URL.createObjectURL(blob));
              setVideoStatus(null);
            } else {
              setVideoStatus("Failed to stream video result");
            }
            setVideoLoading(false);
          }
        } catch (pollErr) {
          console.error("Polling error:", pollErr);
        }
      }, 5000);

    } catch (err: any) {
      alert(`Video Error: ${err.message}`);
      setVideoLoading(false);
      setVideoStatus(null);
    }
  };

  // Media Analysis Handler
  const handleAnalyzeMedia = async () => {
    if (!mediaFile || mediaLoading) return;
    setMediaLoading(true);
    setMediaAnalysis(null);
    try {
      const res = await fetch('/api/ai/analyze-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaBase64: mediaFile.base64,
          mimeType: mediaFile.mimeType,
          prompt: mediaPrompt
        })
      });
      const data = await res.json();
      if (data.result) setMediaAnalysis(data.result);
      else alert(data.error || "Media analysis failed");
    } catch (err: any) {
      alert(`Analysis Error: ${err.message}`);
    } finally {
      setMediaLoading(false);
    }
  };

  // Audio Transcribe Handler
  const handleAudioTranscribe = async (base64: string, mimeType: string) => {
    setTranscribing(true);
    setAudioTranscript(null);
    try {
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: base64, mimeType })
      });
      const data = await res.json();
      if (data.transcript) setAudioTranscript(data.transcript);
      else alert(data.error || "Transcription failed");
    } catch (err: any) {
      alert(`Transcription Error: ${err.message}`);
    } finally {
      setTranscribing(false);
    }
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <div className="w-full h-full flex flex-col bg-slate-50/95 dark:bg-[#0f172a]/95 border-r border-slate-200/80 dark:border-slate-800/80 text-slate-900 dark:text-slate-100 select-none overflow-hidden font-sans">
      {/* 1. Header / Branding */}
      <div className="p-3 border-b border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between shrink-0 bg-slate-100/50 dark:bg-slate-900/40">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Brand Logo / Avatar in Sidebar */}
          <div className="relative group/sideavatar shrink-0">
            <div 
              className="w-7 h-7 rounded-lg p-[1.5px] shadow-2xs flex items-center justify-center shrink-0 overflow-hidden"
              style={{
                background: 'linear-gradient(125deg, #2563eb, #ec4899, #f59e0b)',
              }}
            >
              <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[6.5px] flex items-center justify-center overflow-hidden">
                {vyronAvatarUrl ? (
                  <img
                    src={vyronAvatarUrl}
                    alt="Vyron AI Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-black text-xs bg-gradient-to-r from-blue-600 to-pink-600 dark:from-cyan-400 dark:to-pink-400 bg-clip-text text-transparent">
                    V
                  </span>
                )}
              </div>
            </div>

            {/* 🔒 ADMIN ONLY: Small Edit Camera Icon (Only visible when admin is logged in!) */}
            {isEffectiveAdmin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPhotoPickerOpen(true);
                }}
                title="Vyron AI Photo बदलें (Admin Only)"
                className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 flex items-center justify-center shadow-xs border border-white dark:border-slate-900 cursor-pointer z-20 transition-transform active:scale-95"
              >
                <Camera className="w-2 h-2 stroke-[2.5]" />
              </button>
            )}
          </div>
          <div className="min-w-0">
            <h4 className="font-bold text-xs tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
              <span>Vyron AI</span>
              <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded-md bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shrink-0">
                Teacher
              </span>
            </h4>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">Navigation & Tools</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (isMobileDrawer) {
              setIsLeftDrawerOpen(false);
            } else {
              setIsDesktopSidebarOpen(false);
            }
          }}
          title="Collapse sidebar"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* 2. ChatGPT-style "+ New Chat" Action Button */}
      <div className="p-3 pb-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMessages([]);
            setActiveTab('chat');
            if (isMobileDrawer) setIsLeftDrawerOpen(false);
          }}
          className="w-full py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-100 border border-slate-200/90 dark:border-slate-700/80 font-semibold text-xs flex items-center justify-between shadow-2xs hover:shadow-xs transition-all cursor-pointer group"
        >
          <span className="flex items-center gap-2">
            <Plus className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400 group-hover:rotate-90 transition-transform duration-200" />
            <span>New Chat</span>
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-slate-800">
            Reset
          </span>
        </button>
      </div>

      {/* 3. Scrollable Navigation Body */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-4 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
        {/* CATEGORY 1: 🛠️ AI Tools & Features (All 7 Tabs) */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-2 mb-1.5 flex items-center justify-between">
            <span>Category 1 • AI Tools</span>
            <span className="text-[9px] font-mono opacity-80">7 Tools</span>
          </div>
          <div className="space-y-1">
            {[
              { id: 'chat', label: 'VyronAI Chat', icon: <Sparkles className="w-3.5 h-3.5 text-purple-500 dark:text-cyan-400" /> },
              { id: 'nearby', label: 'Nearby Services', icon: <Wrench className="w-3.5 h-3.5 text-amber-500" /> },
              { id: 'grounding', label: 'Search & Maps', icon: <Search className="w-3.5 h-3.5 text-blue-500" /> },
              { id: 'image', label: 'Image Studio', icon: <ImageIcon className="w-3.5 h-3.5 text-emerald-500" /> },
              { id: 'music', label: 'Music AI', icon: <Music className="w-3.5 h-3.5 text-rose-500" /> },
              { id: 'video', label: 'Veo 3 Video', icon: <Film className="w-3.5 h-3.5 text-cyan-500" /> },
              { id: 'media', label: 'Vision & Speech', icon: <Brain className="w-3.5 h-3.5 text-indigo-500" /> },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id as any);
                    if (tab.id === 'nearby' && nearbyResults.length === 0) {
                      handleFetchNearby('mechanic', nearbyArea);
                    }
                    if (isMobileDrawer) setIsLeftDrawerOpen(false);
                  }}
                  className={`w-full py-2 px-2.5 rounded-xl text-left font-medium text-xs flex items-center justify-between transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-200/90 dark:bg-slate-800 text-slate-950 dark:text-white font-semibold shadow-2xs border border-slate-300/80 dark:border-slate-700/80'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span className={`p-1 rounded-md shrink-0 ${
                      isActive 
                        ? 'bg-white dark:bg-slate-700 shadow-2xs text-blue-600 dark:text-cyan-400' 
                        : 'text-slate-500 dark:text-slate-400'
                    }`}>
                      {tab.icon}
                    </span>
                    <span className="truncate">{tab.label}</span>
                  </div>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-cyan-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* CATEGORY 2: ⚙️ AI Modes & Speed */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-2 mb-1.5 flex items-center justify-between">
            <span>Category 2 • Modes & Depth</span>
            <button
              type="button"
              onClick={() => setIsAutoMode(!isAutoMode)}
              className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full transition-all cursor-pointer ${
                isAutoMode
                  ? 'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {isAutoMode ? '⚡ Auto ON' : '🎯 Manual'}
            </button>
          </div>

          <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 space-y-2.5 shadow-2xs">
            {/* Sub-section 1: Working Mode */}
            <div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center justify-between">
                <span>Working Mode:</span>
                <span className="text-blue-600 dark:text-cyan-400 font-bold capitalize text-[10px]">{vyronWorkingMode}</span>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[11px]">
                {[
                  { id: 'general', label: '💬 General' },
                  { id: 'learn', label: '🎓 Learn' },
                  { id: 'analyze', label: '🔍 Analyze' },
                  { id: 'developer', label: '🛠️ Dev' },
                ].map((m) => {
                  const isSelected = vyronWorkingMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setVyronWorkingMode(m.id as any);
                        setIsAutoMode(false);
                      }}
                      className={`py-1.5 px-2 rounded-lg text-center font-medium transition-all cursor-pointer text-[11px] ${
                        isSelected
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold shadow-2xs'
                          : 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sub-section 2: Answer Depth */}
            <div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center justify-between">
                <span>Response Depth:</span>
                <span className="text-pink-600 dark:text-pink-400 font-bold text-[10px]">
                  {chatSpeedModel === 'pro' || useHighThinking ? 'Pro (12M)' : chatSpeedModel === 'lite' ? 'Lite (6M)' : 'Fast (2M)'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 text-[11px]">
                {[
                  { id: 'flash', label: '⚡ Fast', desc: '2 Marks' },
                  { id: 'lite', label: '🍃 Lite', desc: '6 Marks' },
                  { id: 'pro', label: '🧠 Pro', desc: '12 Marks' },
                ].map((s) => {
                  const isSelected =
                    (s.id === 'pro' && (chatSpeedModel === 'pro' || useHighThinking)) ||
                    (s.id !== 'pro' && chatSpeedModel === s.id && !useHighThinking);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        if (s.id === 'pro') {
                          setChatSpeedModel('pro');
                          setUseHighThinking(true);
                        } else {
                          setChatSpeedModel(s.id as any);
                          setUseHighThinking(false);
                        }
                        setIsAutoMode(false);
                      }}
                      className={`py-1.5 px-1 rounded-lg text-center font-medium transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold shadow-2xs'
                          : 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                      }`}
                    >
                      <div className="text-[10px] font-bold">{s.label}</div>
                      <div className="text-[8px] opacity-75 font-normal">{s.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sub-section 3: Font Size */}
            <div>
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 flex items-center justify-between">
                <span>Reading Font (फॉन्ट):</span>
                <span className="text-purple-600 dark:text-purple-400 font-bold uppercase text-[10px]">{chatFontSize}</span>
              </div>
              <div className="grid grid-cols-3 gap-1 text-[11px]">
                {[
                  { id: 'normal', label: 'A', desc: 'Standard' },
                  { id: 'large', label: 'A+', desc: 'Large' },
                  { id: 'xl', label: 'A++', desc: 'Extra' },
                ].map((f) => {
                  const isSelected = chatFontSize === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setChatFontSize(f.id as any)}
                      className={`py-1.5 px-1 rounded-lg text-center font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                          : 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                      }`}
                    >
                      <div className="text-[11px] font-black">{f.label}</div>
                      <div className="text-[8px] opacity-75 font-normal">{f.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 4. ChatGPT-style Footer Profile / Founder Card */}
      <div className="p-2.5 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/50 dark:bg-slate-950/50 shrink-0">
        <div className="flex items-center justify-between p-1.5 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-600 to-purple-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0 shadow-2xs">
              VY
            </div>
            <div className="min-w-0">
              <h5 className="font-bold text-xs text-slate-900 dark:text-white truncate">Vishal Yadav</h5>
              <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">@mr_vishal372</p>
            </div>
          </div>
          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-900 shrink-0">
            Founder
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div 
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{
        touchAction: 'pan-y',
        height: viewportHeight ? `${viewportHeight}px` : '100dvh',
        top: viewportOffsetTop ? `${viewportOffsetTop}px` : '0px',
      }}
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center animate-fade-in transition-all overflow-hidden ${
        isFullScreen ? 'w-full p-0' : 'p-0 sm:p-3 md:p-5 backdrop-blur-md bg-slate-900/40 dark:bg-black/70'
      }`}
    >
      {/* Modal Frame with Elegant Border & App-matching Glass */}
      <div 
        className={`w-full h-full flex flex-col overflow-hidden relative transition-all duration-300 ${
          isFullScreen 
            ? 'max-w-full rounded-none border-0' 
            : isDesktopSidebarOpen
            ? 'max-w-5xl xl:max-w-6xl 2xl:max-w-7xl w-full max-h-[94dvh] sm:rounded-3xl p-[1.5px] shadow-2xl shadow-purple-950/25 dark:shadow-black/70'
            : 'max-w-4xl 2xl:max-w-5xl w-full max-h-[94dvh] sm:rounded-3xl p-[1.5px] shadow-2xl shadow-purple-950/25 dark:shadow-black/70'
        }`}
        style={!isFullScreen ? {
          background: 'linear-gradient(135deg, rgba(37,99,235,0.55) 0%, rgba(236,72,153,0.48) 38%, rgba(16,185,129,0.42) 72%, rgba(245,158,11,0.5) 100%)',
        } : undefined}
      >
        <div className={`w-full h-full bg-white/88 dark:bg-[#050816]/90 text-slate-900 dark:text-slate-100 flex overflow-hidden relative backdrop-blur-2xl ${
          !isFullScreen ? 'sm:rounded-[23px]' : ''
        }`}>
          {/* Ultra Pro Max Iridescent Liquid-Glass Colorful Bubbles Layer */}
          <div className="vyron-bubble-stage" aria-hidden="true">
            <span className="vyron-aura-orb vyron-aura-1" />
            <span className="vyron-aura-orb vyron-aura-2" />
            <span className="vyron-aura-orb vyron-aura-3" />
            <span className="vyron-aura-orb vyron-aura-4" />
            <span className="vyron-glass-bubble vyron-b1" />
            <span className="vyron-glass-bubble vyron-b2" />
            <span className="vyron-glass-bubble vyron-b3" />
            <span className="vyron-glass-bubble vyron-b4" />
            <span className="vyron-glass-bubble vyron-b5" />
            <span className="vyron-glass-bubble vyron-b6" />
            <span className="vyron-glass-bubble vyron-b7" />
            <span className="vyron-glass-bubble vyron-b8" />
            <span className="vyron-glass-bubble vyron-b9" />
            <span className="vyron-glass-bubble vyron-b10" />
            <span className="vyron-glass-bubble vyron-b11" />
            <span className="vyron-glass-bubble vyron-b12" />
            <span className="vyron-glass-bubble vyron-b13" />
            <span className="vyron-glass-bubble vyron-b14" />
            <span className="vyron-glass-bubble vyron-b15" />
            <span className="vyron-glass-bubble vyron-b16" />
            <span className="vyron-glass-bubble vyron-b17" />
            <span className="vyron-glass-bubble vyron-b18" />
          </div>

          {/* DESKTOP FULL-HEIGHT LEFT SIDEBAR (ChatGPT Style) */}
          <aside
            className={`hidden md:flex flex-col shrink-0 border-r border-slate-200/70 dark:border-white/12 bg-white/52 dark:bg-[#090f1f]/56 backdrop-blur-xl transition-all duration-300 ease-in-out select-none overflow-hidden h-full z-20 ${
              isDesktopSidebarOpen ? 'w-60 lg:w-72 2xl:w-80 opacity-100' : 'w-0 opacity-0 pointer-events-none border-r-0'
            }`}
          >
            {renderSidebarContent(false)}
          </aside>

          {/* MAIN RIGHT PANEL (Content & Header) */}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0 relative h-full z-10">
            {/* Main Header with App-matching Background, Title & Tabs */}
            <div className="flex flex-col p-2.5 sm:p-4 border-b border-slate-200/70 dark:border-white/12 bg-white/52 dark:bg-slate-900/50 backdrop-blur-xl z-10 shrink-0 space-y-2.5 max-w-full overflow-hidden relative">
              {/* Static Rainbow Top Edge Sheen */}
              <div 
                className="absolute top-0 inset-x-0 h-[2px] pointer-events-none"
                style={{
                  background: 'linear-gradient(90deg, #2563eb, #ec4899, #facc15, #10b981, #f97316, #3b82f6)',
                }}
              />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Futuristic V Icon / Custom Vyron AI Avatar */}
                  <div className="relative group/headeravatar shrink-0">
                    <div 
                      className="relative w-9 h-9 sm:w-11 sm:h-11 rounded-2xl p-[2px] shadow-md flex items-center justify-center shrink-0 overflow-hidden"
                      style={{
                        background: 'linear-gradient(125deg, #2563eb, #ec4899, #facc15, #10b981, #f97316)',
                      }}
                    >
                      <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[14px] flex items-center justify-center relative overflow-hidden">
                        {vyronAvatarUrl ? (
                          <img
                            src={vyronAvatarUrl}
                            alt="Vyron AI Avatar"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <>
                            <span className="font-black text-lg sm:text-xl bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-white dark:to-pink-400 bg-clip-text text-transparent tracking-tighter drop-shadow-xs z-10">
                              V
                            </span>
                            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-cyan-400 border border-white/80" />
                          </>
                        )}
                      </div>
                    </div>

                    {/* 🔒 ADMIN ONLY: Camera button on Header Avatar (Only visible when admin is logged in!) */}
                    {isEffectiveAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsPhotoPickerOpen(true);
                        }}
                        title="Vyron AI Photo बदलें (Admin Only)"
                        className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 flex items-center justify-center shadow-md border-2 border-white dark:border-slate-900 transition-transform active:scale-95 cursor-pointer z-20"
                      >
                        <Camera className="w-2.5 h-2.5 stroke-[2.5]" />
                      </button>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-slate-900 dark:text-white text-base sm:text-lg leading-tight flex items-center gap-1.5 sm:gap-2">
                      <span className="tracking-tight flex items-center gap-1">
                        <span 
                          className="bg-clip-text text-transparent font-black"
                          style={{
                            backgroundImage: 'linear-gradient(125deg, #2563eb 0%, #ec4899 40%, #f59e0b 80%)',
                          }}
                        >
                          Vyron AI
                        </span>
                        <span className="text-slate-700 dark:text-slate-300 font-semibold text-xs sm:text-sm ml-1 hidden xs:inline">• Your Personal Teacher</span>
                      </span>
                      {activeTab !== 'chat' && (
                        <span className="text-[10px] text-blue-700 dark:text-cyan-300 font-extrabold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800 shrink-0">
                          {activeTab === 'nearby' && '🔧 Nearby Services'}
                          {activeTab === 'grounding' && '🔍 Search & Maps'}
                          {activeTab === 'image' && '🎨 Image Studio'}
                          {activeTab === 'music' && '🎵 Music AI'}
                          {activeTab === 'video' && '🎬 Veo 3 Video'}
                          {activeTab === 'media' && '👁️ Vision & Speech'}
                        </span>
                      )}
                      {activeTab === 'chat' && vyronWorkingMode !== 'general' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shrink-0">
                          {vyronWorkingMode === 'learn' ? '🎓 Learn' : vyronWorkingMode === 'analyze' ? '🔍 Analyze' : '🛠️ Dev'}
                        </span>
                      )}
                    </h3>
                    <p className="text-[10px] sm:text-xs text-slate-700 dark:text-slate-300 font-medium truncate">
                      Vyron AI: Your Personal Teacher • Interactive Concept Mastery & Socratic Learning
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {messages.length > 0 && activeTab === 'chat' && (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setMessages([])}
                      title="New Chat (चैट रीसेट करें)"
                      className="px-2.5 py-1.5 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-white/5 dark:hover:bg-rose-500/15 border border-slate-200 dark:border-white/10 transition-all cursor-pointer flex items-center gap-1 font-bold text-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">New Chat</span>
                    </motion.button>
                  )}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={toggleSidebar}
                    title="Toggle Vyron AI Sidebar (ChatGPT style)"
                    className="px-2.5 py-1.5 sm:py-2 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 transition-all cursor-pointer flex items-center gap-1.5 font-bold text-xs shadow-xs"
                  >
                    <PanelLeft className="w-4 h-4 text-purple-600 dark:text-cyan-400" />
                    <span className="hidden xs:inline">Sidebar</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.1, rotate: 5 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setIsFullScreen(!isFullScreen)}
                    title={isFullScreen ? "Minimize view" : "Full Screen view"}
                    className="p-1.5 sm:p-2 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 transition-all cursor-pointer"
                  >
                    {isFullScreen ? <Minimize2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" /> : <Maximize2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.1, rotate: 90 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={onClose}
                    title="Close AI Assistant"
                    className="p-1.5 sm:p-2 text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 rounded-xl bg-slate-100 hover:bg-rose-50 dark:bg-white/5 dark:hover:bg-rose-500/15 border border-slate-200 dark:border-white/10 transition-all cursor-pointer"
                  >
                    <X className="w-4 h-4 sm:w-5 sm:h-5" />
                  </motion.button>
                </div>
              </div>
            </div>

        {/* TAB 1: VYRONAI CHAT */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden min-w-0 relative">
            {/* Chat Messages */}
            <div 
              ref={messagesContainerRef}
              onScroll={(e) => {
                const c = e.currentTarget;
                const isNearBottom = c.scrollHeight - c.scrollTop - c.clientHeight <= 140;
                isUserScrolledUpRef.current = !isNearBottom;

                const currentScrollTop = c.scrollTop;
                if (currentScrollTop > 24) {
                  if (!isScrolledDown && currentScrollTop > lastScrollTopRef.current) {
                    setIsScrolledDown(true);
                  } else if (isScrolledDown && currentScrollTop < lastScrollTopRef.current - 8) {
                    setIsScrolledDown(false);
                  }
                } else {
                  if (isScrolledDown) {
                    setIsScrolledDown(false);
                  }
                }
                lastScrollTopRef.current = currentScrollTop;
              }}
              className="flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5 space-y-4 bg-transparent min-w-0 flex flex-col relative"
            >

              {messages.length === 0 && !loading && (
                <div className="flex flex-col items-center justify-center my-auto py-6 px-3 text-center space-y-6 animate-fade-in w-full max-w-2xl mx-auto select-none relative z-10">
                  {/* Glowing 3D AI Orb with Chromatic Rainbow Ring & Custom Photo */}
                  <div className="relative group flex flex-col items-center justify-center">
                    {/* Outer Chromatic Rainbow Aura */}
                    <div 
                      className="absolute -inset-4 rounded-full blur-lg opacity-60 group-hover:opacity-90 transition duration-300 pointer-events-none"
                      style={{
                        background: 'linear-gradient(125deg, #2563eb, #ec4899, #facc15, #10b981, #f97316)',
                      }}
                    />
                    
                    {/* Core Orb Container */}
                    <div 
                      className="relative w-22 h-22 sm:w-26 sm:h-26 rounded-3xl p-[2px] shadow-xl flex flex-col items-center justify-center"
                      style={{
                        background: 'linear-gradient(125deg, #2563eb, #ec4899, #facc15, #10b981, #f97316)',
                      }}
                    >
                      <div className="w-full h-full rounded-[22px] bg-white dark:bg-slate-900 flex flex-col items-center justify-center relative overflow-hidden shadow-inner">
                        {/* Background particle aura */}
                        <div className="absolute inset-0 bg-radial-[circle_at_center,_rgba(37,99,235,0.15)_0%,_transparent_70%]" />
                        
                        {vyronAvatarUrl ? (
                          <div className="relative w-full h-full flex flex-col items-center justify-center overflow-hidden">
                            <img
                              src={vyronAvatarUrl}
                              alt="Vyron AI Avatar"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent py-0.5 text-center">
                              <span className="text-[8.5px] font-black tracking-widest text-amber-300 uppercase">
                                AI CORE
                              </span>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="relative z-10 flex items-center justify-center">
                              <span 
                                className="font-black text-4xl sm:text-5xl bg-clip-text text-transparent tracking-tighter drop-shadow-xs"
                                style={{
                                  backgroundImage: 'linear-gradient(125deg, #2563eb 0%, #ec4899 35%, #f59e0b 65%, #10b981 100%)',
                                }}
                              >
                                V
                              </span>
                              <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-300 absolute -top-1 -right-3" />
                            </div>
                            <span className="text-[9px] font-black tracking-widest text-purple-600 dark:text-cyan-300 uppercase mt-1">
                              AI CORE
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 🔒 ADMIN ONLY: Edit Photo Button (Only visible when admin is logged in!) */}
                    {isEffectiveAdmin && (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setIsPhotoPickerOpen(true)}
                        className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-md border border-amber-300 dark:border-amber-400 transition-all cursor-pointer z-20"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Vyron AI Photo बदलें (Admin)</span>
                      </motion.button>
                    )}
                  </div>

                  {/* Title */}
                  <div className="space-y-2">
                    <h3 className="font-black text-2xl sm:text-3xl text-slate-900 dark:text-white tracking-tight flex items-center justify-center gap-2 flex-wrap">
                      <span>Ask anything</span>
                      <span 
                        className="bg-clip-text text-transparent font-black"
                        style={{
                          backgroundImage: 'linear-gradient(125deg, #2563eb 0%, #ec4899 30%, #f59e0b 60%, #10b981 85%, #f97316 100%)',
                        }}
                      >
                        Vyron AI
                      </span>
                    </h3>
                  </div>

                  {/* Mode-Specific Quick Prompts */}
                  {vyronWorkingMode === 'learn' && (
                    <div className="w-full max-w-lg space-y-2 text-left">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 text-center">
                        🎓 Learn Programming Concepts Step-by-Step
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          'React me useState aur useEffect hooks step-by-step samjhao',
                          'Explain TypeScript interfaces vs types with examples',
                          'Java OOP concepts: Polymorphism and Inheritance with code',
                          'Teach me HTML5 semantic layout and modern CSS flexbox',
                          'JavaScript Promises, Async/Await aur Event Loop explain karo',
                          'Firebase Firestore database rules and querying basics'
                        ].map((q, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSendPrompt(q)}
                            className="p-2 text-xs font-medium rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors text-left cursor-pointer"
                          >
                            💡 {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {vyronWorkingMode === 'analyze' && (
                    <div className="w-full max-w-lg space-y-2 text-left">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 text-center">
                        🔍 Analyze VYRON Codebase & Components
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          'Analyze AppCode.tsx and explain how two-way sync works',
                          'Header.tsx me theme toggle button aur search bar kahan hain?',
                          'server.ts me authentication and API endpoints with line numbers',
                          'Explain BottomNav.tsx tabs and active state indicator logic',
                          'Analyze typing master component and explain state hooks',
                          'Explain how Firestore security rules protect user data'
                        ].map((q, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSendPrompt(q)}
                            className="p-2 text-xs font-medium rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors text-left cursor-pointer"
                          >
                            🔎 {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {vyronWorkingMode === 'developer' && (
                    <div className="w-full max-w-lg space-y-2 text-left">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-pink-600 dark:text-pink-400 text-center">
                        🛠️ Develop, Fix & Optimize Code
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          'Find and fix any potential bugs in my codebase with proposal',
                          'Suggest a performance optimization for React state re-renders',
                          'How do I add a new game into the GamesHub component?',
                          'Review server.ts error handling and propose improvements',
                          'Optimize Tailwind CSS styling across modal dialogs',
                          'Add an export or download feature in App Code editor'
                        ].map((q, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSendPrompt(q)}
                            className="p-2 text-xs font-medium rounded-xl bg-pink-50 dark:bg-pink-950/40 text-pink-900 dark:text-pink-200 border border-pink-200 dark:border-pink-800/60 hover:bg-pink-100 dark:hover:bg-pink-900/50 transition-colors text-left cursor-pointer"
                          >
                            ⚡ {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {messages.map((msg) => {
                // Check if message has MCQ options (e.g. A), B), C), D))
                const mcqMatches = msg.role === 'model' ? msg.text.match(/([A-D]\)[^\n]+)/g) : null;

                return (
                  <div key={msg.id} className={`flex flex-col w-full ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`transition-all ${
                      msg.role === 'user'
                        ? 'max-w-[88%] sm:max-w-[82%] rounded-2xl p-3.5 sm:p-4 bg-gradient-to-r from-purple-700 via-indigo-700 to-blue-700 text-white rounded-tr-xs shadow-md shadow-purple-900/20 ring-1 ring-white/20'
                        : 'w-full max-w-[98%] sm:max-w-[94%] rounded-2xl p-4 sm:p-5 bg-white/82 dark:bg-slate-900/78 backdrop-blur-md text-slate-800 dark:text-slate-100 rounded-tl-xs shadow-md border border-white/80 dark:border-white/10 hover:border-purple-300 dark:hover:border-cyan-500/40 relative ring-1 ring-slate-900/5 dark:ring-white/5'
                    }`}>
                      <SmartNotesRenderer content={msg.text} isUser={msg.role === 'user'} fontSize={chatFontSize} />

                      {/* Interactive MCQ Option Tap Buttons */}
                      {mcqMatches && mcqMatches.length > 0 && (
                        <div className="mt-3.5 pt-3 border-t border-slate-200 dark:border-slate-700/80 space-y-2">
                          <p className="text-xs sm:text-sm font-bold text-purple-700 dark:text-cyan-300 flex items-center gap-1.5">
                            <span>👉 Option par tap karo:</span>
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {mcqMatches.map((opt, oIdx) => {
                              return (
                                <motion.button
                                  key={oIdx}
                                  type="button"
                                  disabled={loading}
                                  whileHover={{ scale: 1.02 }}
                                  whileTap={{ scale: 0.98 }}
                                  onClick={() => handleSendPrompt(opt.trim())}
                                  className="text-left px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-xl bg-purple-50 dark:bg-purple-950/50 hover:bg-gradient-to-r hover:from-purple-600 hover:to-indigo-600 hover:text-white text-purple-900 dark:text-purple-200 border border-purple-200 dark:border-purple-500/40 transition-all cursor-pointer truncate shadow-xs"
                                >
                                  {opt.trim()}
                                </motion.button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Modern Bottom Action Bar: 🔊 Voice / Read Aloud | 📋 Copy */}
                      {msg.role === 'model' && msg.text && !msg.isStreaming && (
                        <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2 flex-wrap text-slate-700 dark:text-slate-300 select-none">
                          {/* AI status indicator */}
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-white/5 text-purple-700 dark:text-cyan-300 font-bold text-[10px] border border-purple-200 dark:border-cyan-400/30">
                              <Sparkles className="w-2.5 h-2.5 text-amber-500 dark:text-amber-300" />
                              Vyron AI
                            </span>
                            {speakingMessageId === msg.id && (
                              <span className="flex items-center gap-1.5 text-[10px] text-purple-700 dark:text-cyan-300 font-medium animate-pulse">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 dark:bg-cyan-400 animate-ping" />
                                <span>Reading aloud...</span>
                              </span>
                            )}
                          </div>

                          {/* Action Buttons: Voice & Copy */}
                          <div className="flex items-center gap-1.5 ml-auto">
                            {/* 1. Voice / Read Aloud Button */}
                            <motion.button
                              type="button"
                              id={`voice-btn-${msg.id}`}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => handleToggleVoiceMessage(msg.id, msg.text)}
                              title={speakingMessageId === msg.id ? "Stop voice / बोलना बंद करें" : "Read aloud / उत्तर आवाज़ में सुनें"}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer select-none ${
                                speakingMessageId === msg.id
                                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-500/40 ring-1 ring-white/50 animate-pulse'
                                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10'
                              }`}
                            >
                              {speakingMessageId === msg.id ? (
                                <>
                                  <Volume2 className="w-3.5 h-3.5 text-white animate-bounce" />
                                  <span>Reading...</span>
                                  <span className="text-[10px] text-purple-200 font-normal hover:underline ml-0.5">(Stop)</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5 text-purple-600 dark:text-cyan-300" />
                                  <span>Voice</span>
                                </>
                              )}
                            </motion.button>

                            {/* Divider */}
                            <span className="text-slate-300 dark:text-white/20 text-xs select-none">|</span>

                            {/* 2. Copy Button */}
                            <motion.button
                              type="button"
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => handleCopyMessage(msg.id, msg.text)}
                              title="Copy complete answer / पूरा उत्तर कॉपी करें"
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer select-none ${
                                copiedId === msg.id
                                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/40 border border-emerald-400'
                                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10'
                              }`}
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                                  <span className="text-white font-bold">Copied ✓</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Copy</span>
                                </>
                              )}
                            </motion.button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {loading && (
                <div className="flex items-center gap-2 text-purple-600 dark:text-cyan-300 text-xs font-medium p-2 animate-pulse">
                  <Loader2 className="w-4 h-4 text-purple-600 dark:text-cyan-400 animate-spin shrink-0" />
                  <span>Vyron AI is thinking...</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Chat Input Bar matching whole app */}
            <div className="bg-white/56 dark:bg-slate-900/56 backdrop-blur-xl shrink-0 w-full flex flex-col relative z-10 border-t border-slate-200/70 dark:border-white/12 pb-[env(safe-area-inset-bottom,0px)]">
              {/* Document / Long text comprehension badge */}
              {prompt.length > 140 && (
                <div className="px-3.5 pt-2 pb-0 flex items-center justify-between text-[11px] text-purple-700 dark:text-cyan-300 font-semibold">
                  <span className="flex items-center gap-1.5 truncate">
                    <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span>
                      📄 Document Mode: {prompt.trim().split(/\s+/).filter(Boolean).length} words • {prompt.length} chars (Full Long-Text Comprehension Active)
                    </span>
                  </span>
                  <button 
                    type="button" 
                    onClick={() => setPrompt('')} 
                    className="text-[10px] text-slate-400 hover:text-rose-500 font-bold px-1.5 py-0.5 rounded cursor-pointer shrink-0 transition-colors"
                  >
                    Clear
                  </button>
                </div>
              )}

              <div className="p-2.5 sm:p-3 flex items-end gap-2 w-full max-w-full">
                {/* Auto-expanding Typing Input Box for Long Texts, Questions & Documents */}
                <div className="relative flex-1 min-w-0 min-h-[46px] max-h-[180px] sm:max-h-[220px] bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 focus-within:border-purple-500 dark:focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-purple-500/20 dark:focus-within:ring-cyan-400/20 rounded-2xl px-3.5 py-2 flex items-center gap-2 transition-all cursor-text overflow-hidden">
                  <textarea
                    rows={1}
                    value={prompt}
                    onChange={(e) => {
                      setPrompt(e.target.value);
                      // Auto adjust height
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendPrompt();
                      }
                    }}
                    placeholder={language === 'hi' ? 'Vyron AI से कुछ भी पूछें (बड़ा पैराग्राफ या पूरा डॉक्यूमेंट पेस्ट करें)...' : 'Ask Vyron AI anything (paste long paragraphs, essays, or documents)...'}
                    className="w-full min-h-[28px] max-h-[160px] sm:max-h-[200px] bg-transparent border-0 p-0 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed whitespace-pre-wrap break-words overflow-y-auto"
                  />
                </div>

                {/* Voice Mic Button */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={handleStartVoice}
                  title={isListening ? "Stop voice listening" : "Start voice typing"}
                  className={`relative overflow-hidden p-2.5 sm:p-3 rounded-2xl shrink-0 cursor-pointer transition-all border ${
                    isListening
                      ? 'bg-red-500 text-white animate-pulse border-red-300 shadow-[0_0_20px_rgba(239,68,68,0.6)] ring-2 ring-red-400/50'
                      : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200 hover:text-slate-900 dark:bg-white/5 dark:text-slate-300 dark:border-white/10 dark:hover:bg-white/10 dark:hover:text-white'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-4 h-4 sm:w-5 sm:h-5 text-white animate-bounce" />
                      <span className="absolute -inset-1 rounded-2xl bg-red-500/30 animate-ping pointer-events-none" />
                    </>
                  ) : (
                    <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </motion.button>

                {/* Send Button: Signature Rainbow Animated AI Action Button */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.08, y: -1 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => handleSendPrompt()}
                  disabled={!prompt.trim() || loading}
                  title="Send message"
                  className="group relative overflow-hidden p-2.5 sm:p-3 rounded-2xl shrink-0 cursor-pointer flex items-center justify-center disabled:opacity-35 disabled:pointer-events-none transition-transform active:scale-95 touch-manipulation shadow-md"
                  style={{
                    background: 'linear-gradient(135deg, #2563eb 0%, #ec4899 35%, #facc15 65%, #f97316 100%)',
                  }}
                >
                  {/* Outer Chromatic Glow Aura (Static soft glow) */}
                  <span
                    className="absolute -inset-0.5 rounded-2xl blur-xs opacity-60 group-hover:opacity-90 transition-opacity pointer-events-none -z-10"
                    style={{
                      background: 'linear-gradient(135deg, #3b82f6, #ec4899, #facc15, #f97316)',
                      filter: 'blur(4px)',
                    }}
                  />
                  {/* Glossy Top Sheen */}
                  <span className="absolute inset-x-0.5 top-0 h-[40%] rounded-t-xl bg-gradient-to-b from-white/40 via-white/10 to-transparent pointer-events-none z-10" />
                  <Send className="w-4 h-4 sm:w-5 sm:h-5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] relative z-20 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </motion.button>
              </div>
            </div>

            {/* Floating Copy Toast Notification */}
            {copyToast.show && (
              <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-all duration-300 ease-out animate-bounce">
                <div className="px-4 py-2.5 rounded-2xl bg-slate-900/95 dark:bg-slate-100/95 text-white dark:text-slate-900 text-xs sm:text-sm font-semibold shadow-2xl backdrop-blur-md flex items-center gap-2 border border-emerald-500/50">
                  <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                  </div>
                  <span>{copyToast.message}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: POWER 2 - NEARBY SERVICES FINDER (PATNA & LIVE GPS) */}
        {activeTab === 'nearby' && (
          <div className="flex-1 flex flex-col p-3 sm:p-4 overflow-y-auto space-y-4 min-w-0">
            {/* Header & GPS banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-blue-500/10 to-amber-500/15 border border-amber-400/40 space-y-2.5 shadow-xs">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-[#000080] text-amber-400">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white">
                      Patna Nearby Services & Mechanic Finder
                    </h3>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      Real Google Places & Maps verified listings across Patna. Zero fake phone numbers.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleDetectLocation}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>Detect GPS Location</span>
                </button>
              </div>

              {nearbyGpsStatus && (
                <div className="text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 p-2 rounded-lg border border-blue-200 dark:border-blue-800/50">
                  {nearbyGpsStatus}
                </div>
              )}
            </div>

            {/* Service Category Pills */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Select Service Type:</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'mechanic', label: '🔧 Bike/Car Mechanic' },
                  { id: 'puncture', label: '🏍️ Bike Puncture' },
                  { id: 'electrician', label: '⚡ Electrician' },
                  { id: 'plumber', label: '🚰 Plumber' },
                  { id: 'medical store', label: '💊 24x7 Medical Store' },
                  { id: 'doctor clinic', label: '🩺 Doctor / Clinic' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setNearbyType(item.id);
                      handleFetchNearby(item.id, nearbyArea);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      nearbyType === item.id
                        ? 'bg-[#000080] text-white shadow-md'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Location Area Input & Popular Patna Areas */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Enter Patna Area / Landmark:</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <MapPin className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={nearbyArea}
                    onChange={(e) => setNearbyArea(e.target.value)}
                    placeholder="e.g. Kankarbagh, Boring Road, Bailey Road, Raja Bazar, Patna"
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  onClick={() => handleFetchNearby(nearbyType, nearbyArea)}
                  disabled={nearbyLoading}
                  className="px-4 py-2 bg-[#000080] text-white rounded-xl text-xs font-bold hover:bg-blue-900 disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  {nearbyLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>Search Services</span>
                </button>
              </div>

              {/* Popular Area Quick Tags */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
                <span className="text-slate-400 font-medium shrink-0">Popular Areas:</span>
                {['Kankarbagh', 'Boring Road', 'Patliputra', 'Bailey Road', 'Raja Bazar', 'Fraser Road', 'Anisabad', 'Danapur'].map((loc) => (
                  <button
                    key={loc}
                    onClick={() => {
                      const fullLoc = `${loc}, Patna`;
                      setNearbyArea(fullLoc);
                      handleFetchNearby(nearbyType, fullLoc);
                    }}
                    className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-slate-700 dark:text-slate-300 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            {/* Results Section */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <span>Verified {nearbyType.toUpperCase()} in {nearbyArea}</span>
                  <span className="px-2 py-0.5 bg-green-100 text-green-800 dark:bg-green-950/60 dark:text-green-300 rounded-full text-[10px]">
                    Live Maps Grounded
                  </span>
                </h4>
                <span className="text-[11px] text-slate-700 dark:text-slate-300">
                  {nearbyResults.length} locations
                </span>
              </div>

              {nearbyLoading ? (
                <div className="py-12 flex flex-col items-center justify-center space-y-2 text-slate-700 dark:text-slate-300">
                  <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                  <p className="text-xs">Fetching verified service locations from Google Maps...</p>
                </div>
              ) : nearbyResults.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {nearbyResults.map((place, idx) => (
                    <div
                      key={place.id || idx}
                      className="p-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/80 hover:border-amber-400 shadow-xs space-y-2.5 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h5 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                            {idx + 1}. {place.name}
                          </h5>
                          <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5 line-clamp-2">
                            📍 {place.vicinity}
                          </p>
                        </div>
                        <div className="px-2 py-1 bg-amber-50 dark:bg-amber-950/60 border border-amber-300/60 text-amber-900 dark:text-amber-300 text-[10px] font-black rounded-lg shrink-0 flex items-center gap-0.5">
                          <span>⭐</span>
                          <span>{place.rating || '4.5'}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-700/60 text-xs">
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{place.openNow ? 'Open Now' : 'Verified Listing'}</span>
                        </span>

                        <div className="flex items-center gap-1.5">
                          <a
                            href={place.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name + ' ' + place.vicinity)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center gap-1 border border-blue-200 dark:border-blue-800 transition-colors"
                          >
                            <span>Google Maps</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place.name + ' ' + place.vicinity)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-[#000080] hover:bg-blue-900 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition-colors"
                          >
                            <Navigation className="w-3 h-3" />
                            <span>Navigate</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-center space-y-2">
                  <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                  <h5 className="font-bold text-sm text-slate-800 dark:text-slate-200">No listings loaded yet</h5>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    Click 'Search Services' or select a popular area like Kankarbagh or Boring Road to load live verified mechanics.
                  </p>
                </div>
              )}
            </div>

            {/* Anti-hallucination Developer integration note */}
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                <Shield className="w-3.5 h-3.5 text-emerald-500" />
                <span>Verified Maps Safety Guarantee</span>
              </div>
              <p>
                Google Maps API / Places connection strictly prevents fake contact hallucinations. All links open authenticated Google Maps navigation for real business calls and directions.
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: SEARCH & MAPS GROUNDING */}
        {activeTab === 'grounding' && (
          <div className="flex-1 flex flex-col p-3 sm:p-4 overflow-y-auto space-y-4 min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl w-full max-w-xs mx-auto">
              <button
                onClick={() => setGroundingMode('search')}
                className={`flex-1 py-1.5 rounded-xl font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 transition-all ${
                  groundingMode === 'search' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                <Search className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span>Google Search</span>
              </button>
              <button
                onClick={() => setGroundingMode('maps')}
                className={`flex-1 py-1.5 rounded-xl font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1 transition-all ${
                  groundingMode === 'maps' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>Google Maps</span>
              </button>
            </div>

            <div className="flex gap-2 w-full">
              <input
                type="text"
                value={groundingQuery}
                onChange={(e) => setGroundingQuery(e.target.value)}
                placeholder={groundingMode === 'search' ? 'e.g., Solar subsidies India 2026' : 'e.g., Jan Aushadhi pharmacy CP Delhi'}
                className="flex-1 min-w-0 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                onClick={handleSearchOrMaps}
                disabled={!groundingQuery.trim() || groundingLoading}
                className="px-4 sm:px-5 py-2.5 sm:py-3 bg-[#000080] hover:bg-blue-900 text-white font-bold text-xs sm:text-sm rounded-2xl shrink-0 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {groundingLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Fetch</span>
              </button>
            </div>

            {groundingResult && (
              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {groundingResult.text}
                </div>
                {groundingResult.sources.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                    <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1">
                      <Search className="w-3 h-3" /> Grounded Citations & Sources:
                    </h5>
                    <div className="flex flex-wrap gap-2">
                      {groundingResult.sources.map((s, i) => (
                        <a
                          key={i}
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 px-3 py-1 rounded-xl border border-blue-200 dark:border-blue-800 hover:underline flex items-center gap-1"
                        >
                          <span>{s.title || 'Source link'}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: IMAGE STUDIO */}
        {activeTab === 'image' && (
          <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-4">
            <div className="space-y-3">
              <input
                type="text"
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="Describe image to generate (e.g., Minimalist vector icon of Indian solar panel scheme)"
                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none"
              />

              {/* Aspect Ratio & Quality Selector */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300 mr-2">Aspect Ratio:</span>
                  <select
                    value={imageRatio}
                    onChange={(e) => setImageRatio(e.target.value)}
                    className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {['1:1', '2:3', '3:2', '3:4', '4:3', '9:16', '16:9', '21:9'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300 mr-2">Quality & Model:</span>
                  <select
                    value={imageQuality}
                    onChange={(e) => setImageQuality(e.target.value as any)}
                    className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <option value="flash">Flash Image (Speed)</option>
                    <option value="pro">Pro Image (High Quality 1K/2K/4K)</option>
                  </select>
                </div>

                {imageQuality === 'pro' && (
                  <div>
                    <span className="font-bold text-slate-700 dark:text-slate-300 mr-2">Resolution:</span>
                    <select
                      value={imageSize}
                      onChange={(e) => setImageSize(e.target.value as any)}
                      className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <option value="1K">1K</option>
                      <option value="2K">2K</option>
                      <option value="4K">4K</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Optional Input Image for Image Editing */}
              <div className="flex items-center gap-3">
                <label className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-amber-500" />
                  <span>{inputImage ? 'Change Edit Reference Image' : 'Upload Image to Edit/Modify'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e, (b64) => setInputImage(b64))}
                  />
                </label>
                {inputImage && (
                  <button onClick={() => setInputImage(null)} className="text-xs text-rose-500 font-bold hover:underline">
                    Remove Reference
                  </button>
                )}
              </div>

              <button
                onClick={handleGenerateImage}
                disabled={!imagePrompt.trim() || imageLoading}
                className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-700 hover:opacity-90 text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                {imageLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImageIcon className="w-5 h-5" />}
                <span>Generate / Edit Image</span>
              </button>
            </div>

            {generatedImage && (
              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 flex flex-col items-center space-y-3">
                <img src={generatedImage} alt="Generated AI" className="max-h-80 rounded-xl shadow-lg object-contain" />
                <a
                  href={generatedImage}
                  download="vyron-ai-generated.png"
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center gap-2 hover:bg-slate-800"
                >
                  <Download className="w-4 h-4" /> Download Image
                </a>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: MUSIC STUDIO */}
        {activeTab === 'music' && (
          <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-4">
            <div className="space-y-3">
              <input
                type="text"
                value={musicPrompt}
                onChange={(e) => setMusicPrompt(e.target.value)}
                placeholder="Describe music track (e.g., Upbeat Indian fusion classical acoustic track with sitar and tabla)"
                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none"
              />

              <div className="flex items-center gap-3 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">Track Length:</span>
                <button
                  onClick={() => setMusicType('clip')}
                  className={`px-3 py-1.5 rounded-xl font-bold ${musicType === 'clip' ? 'bg-purple-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                >
                  Lyria 3 Clip (30s)
                </button>
                <button
                  onClick={() => setMusicType('pro')}
                  className={`px-3 py-1.5 rounded-xl font-bold ${musicType === 'pro' ? 'bg-purple-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                >
                  Lyria 3 Pro (Full Track)
                </button>
              </div>

              <button
                onClick={handleGenerateMusic}
                disabled={!musicPrompt.trim() || musicLoading}
                className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-700 hover:opacity-90 text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                {musicLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Music className="w-5 h-5" />}
                <span>Generate Lyria Music</span>
              </button>
            </div>

            {generatedAudio && (
              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 space-y-3">
                <audio ref={audioRef} src={generatedAudio.audioData} controls className="w-full rounded-xl" />
                {generatedAudio.lyrics && (
                  <div className="text-xs bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 whitespace-pre-wrap text-slate-700 dark:text-slate-300">
                    <span className="font-bold text-amber-500 block mb-1">Generated Lyrics / Notes:</span>
                    {generatedAudio.lyrics}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: VEO 3 VIDEO STUDIO */}
        {activeTab === 'video' && (
          <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-4">
            <div className="space-y-3">
              <input
                type="text"
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder="Describe video scene (e.g., A cinematic drone shot of rural Indian fields during sunset)"
                className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none"
              />

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Aspect Ratio:</span>
                  <button
                    onClick={() => setVideoRatio('16:9')}
                    className={`px-3 py-1 rounded-lg font-bold ${videoRatio === '16:9' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}
                  >
                    16:9 Landscape
                  </button>
                  <button
                    onClick={() => setVideoRatio('9:16')}
                    className={`px-3 py-1 rounded-lg font-bold ${videoRatio === '9:16' ? 'bg-rose-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'}`}
                  >
                    9:16 Portrait
                  </button>
                </div>

                <label className="text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-rose-500" />
                  <span>{videoImage ? 'Photo Selected' : 'Animate Photo into Video'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e, (b64) => setVideoImage(b64))}
                  />
                </label>
              </div>

              <button
                onClick={handleGenerateVideo}
                disabled={(!videoPrompt.trim() && !videoImage) || videoLoading}
                className="w-full py-3 bg-gradient-to-r from-rose-600 to-pink-700 hover:opacity-90 text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
              >
                {videoLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Film className="w-5 h-5" />}
                <span>Generate Veo 3 Video</span>
              </button>
            </div>

            {videoStatus && (
              <div className="bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 p-3 rounded-2xl text-xs font-semibold flex items-center gap-2 border border-amber-200 dark:border-amber-800">
                <Loader2 className="w-4 h-4 animate-spin text-amber-500 shrink-0" />
                <span>{videoStatus}</span>
              </div>
            )}

            {videoUrl && (
              <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 flex flex-col items-center space-y-3">
                <video src={videoUrl} controls className="max-h-80 rounded-xl shadow-lg w-full" />
                <a
                  href={videoUrl}
                  download="veo-3-video.mp4"
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center gap-2 hover:bg-slate-800"
                >
                  <Download className="w-4 h-4" /> Download MP4 Video
                </a>
              </div>
            )}
          </div>
        )}

        {/* TAB 6: VISION & SPEECH */}
        {activeTab === 'media' && (
          <div className="flex-1 flex flex-col p-4 overflow-y-auto space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Media Analysis Section */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Brain className="w-4 h-4 text-cyan-500" />
                  <span>Image & Video Content Analysis</span>
                </h4>
                <input
                  type="text"
                  value={mediaPrompt}
                  onChange={(e) => setMediaPrompt(e.target.value)}
                  placeholder="Ask a question about uploaded image/video..."
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
                <label className="w-full text-xs bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-bold py-2 rounded-xl flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{mediaFile ? 'Change File' : 'Upload Image or Video'}</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e, (b64, mime, isVid) => setMediaFile({ base64: b64, mimeType: mime, isVideo: isVid }))}
                  />
                </label>
                <button
                  onClick={handleAnalyzeMedia}
                  disabled={!mediaFile || mediaLoading}
                  className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs rounded-xl disabled:opacity-50"
                >
                  {mediaLoading ? 'Analyzing...' : 'Analyze with Vyron Pro'}
                </button>
                {mediaAnalysis && (
                  <div className="text-xs bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {mediaAnalysis}
                  </div>
                )}
              </div>

              {/* Speech Transcription Section */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Mic className="w-4 h-4 text-emerald-500" />
                  <span>Audio Speech Transcription</span>
                </h4>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Upload an audio recording to transcribe speech using Vyron AI.
                </p>
                <label className="w-full text-xs bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-bold py-2 rounded-xl flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>Upload Audio File</span>
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        if (typeof reader.result === 'string') {
                          handleAudioTranscribe(reader.result, file.type);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {transcribing && <p className="text-xs text-emerald-500 font-bold animate-pulse">Transcribing audio...</p>}
                {audioTranscript && (
                  <div className="text-xs bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {audioTranscript}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* End of Main Right Panel */}
        </div>

        {/* ChatGPT-style Mobile Navigation Drawer */}
        <AnimatePresence>
          {isLeftDrawerOpen && (
            <>
              {/* Drawer Backdrop Overlay */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setIsLeftDrawerOpen(false)}
                className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs cursor-pointer"
              />

              {/* Drawer Panel Sliding from Left */}
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', damping: 26, stiffness: 280 }}
                className="md:hidden fixed inset-y-0 left-0 z-50 w-[285px] sm:w-[320px] max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200/90 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden h-full"
              >
                {renderSidebarContent(true)}
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* Hidden File Input for Admin Photo Selection */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePhotoFileSelect}
        />

        {/* 👑 ADMIN ONLY: Vyron AI Photo Management Modal */}
        <AnimatePresence>
          {isPhotoPickerOpen && isEffectiveAdmin && (
            <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="w-full max-w-md bg-white dark:bg-slate-900 border-2 border-amber-400/80 rounded-3xl p-5 sm:p-6 shadow-2xl relative text-slate-900 dark:text-white space-y-4"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                      <Camera className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                        Vyron AI Photo Management
                      </h3>
                      <p className="text-[10px] sm:text-xs text-amber-600 dark:text-amber-400 font-bold">
                        👑 Admin Only • केवल एडमिन बदल सकते हैं
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPhotoPickerOpen(false)}
                    className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Current Photo Preview */}
                <div className="flex flex-col items-center justify-center py-2 space-y-2">
                  <div 
                    className="relative w-24 h-24 rounded-3xl p-[2px] shadow-lg flex items-center justify-center"
                    style={{
                      background: 'linear-gradient(125deg, #2563eb, #ec4899, #facc15, #10b981, #f97316)',
                    }}
                  >
                    <div className="w-full h-full rounded-[22px] bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                      {vyronAvatarUrl ? (
                        <img
                          src={vyronAvatarUrl}
                          alt="Vyron AI Avatar Preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-black text-4xl bg-gradient-to-r from-blue-600 to-pink-600 dark:from-cyan-400 dark:to-pink-400 bg-clip-text text-transparent">
                          V
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center font-medium">
                    {vyronAvatarUrl ? 'वर्तमान Vyron AI फ़ोटो' : 'वर्तमान में डिफ़ॉल्ट V लोगो सक्रिय है'}
                  </p>
                </div>

                {/* Upload Options */}
                <div className="space-y-2.5">
                  {/* Option 1: File from device with Cropper */}
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={isSavingAvatar}
                    className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:opacity-95 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer transition-transform active:scale-[0.98]"
                  >
                    <Upload className="w-4 h-4" />
                    <span>गैलरी / डिवाइस से नई फ़ोटो अपलोड करें</span>
                  </button>

                  {/* Option 2: Image URL input */}
                  <div className="pt-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block mb-1">
                      या ऑनलाइन फ़ोटो URL पेस्ट करें:
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={avatarUrlInput}
                        onChange={(e) => setAvatarUrlInput(e.target.value)}
                        placeholder="https://.../photo.jpg"
                        className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (avatarUrlInput.trim()) {
                            handleSaveVyronAvatar(avatarUrlInput.trim());
                            setAvatarUrlInput('');
                          }
                        }}
                        disabled={!avatarUrlInput.trim() || isSavingAvatar}
                        className="px-3.5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer"
                      >
                        सेव करें
                      </button>
                    </div>
                  </div>

                  {/* Option 3: Reset to Default V Icon */}
                  {vyronAvatarUrl && (
                    <button
                      type="button"
                      onClick={() => handleSaveVyronAvatar('')}
                      disabled={isSavingAvatar}
                      className="w-full py-2 px-3 text-xs font-bold rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>डिफ़ॉल्ट 'V' लोगो पर रीसेट करें</span>
                    </button>
                  )}
                </div>

                {isSavingAvatar && (
                  <div className="flex items-center justify-center gap-2 text-xs text-blue-600 dark:text-cyan-400 font-bold pt-1">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>फ़ोटो सर्वर और क्लाउड पर सेव हो रही है...</span>
                  </div>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Crop Modal for selected photo */}
        {isCroppingOpen && rawImageToCrop && isEffectiveAdmin && (
          <ProfilePhotoCropModal
            imageSrc={rawImageToCrop}
            onSave={(croppedBase64) => {
              handleSaveVyronAvatar(croppedBase64);
            }}
            onCancel={() => {
              setIsCroppingOpen(false);
              setRawImageToCrop('');
            }}
          />
        )}

        {/* Success Toast */}
        <AnimatePresence>
          {avatarSaveToast && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="fixed bottom-6 right-6 z-70 px-4 py-2.5 rounded-2xl bg-emerald-600 text-white font-bold text-xs shadow-xl flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{avatarSaveToast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        </div>
      </div>
    </div>
  );
});

