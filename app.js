(() => {
  'use strict';

  const DATA = window.PELVIC_DATA;
  const STORAGE_KEY = 'pelvic-balance-state-v1';

  const DAY_MAP = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const DAY_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  const PREP_SECONDS = 5;
  const ZH_NUMS = ['', '一', '二', '三', '四', '五'];
  const FOCUS_RING_R = 96;
  const FOCUS_RING_CIRCUMFERENCE = 2 * Math.PI * FOCUS_RING_R;

  const HABIT_FIELDS = [
    { field: 'microReset', name: '久坐微重設', checkLabel: '久坐 2 分鐘微重設 ×3' },
    { field: 'daytime', name: '日間護腰', checkLabel: '日間護腰墊上訓練' },
    { field: 'bedtime', name: '睡前床上', checkLabel: '睡前床上放鬆課表' },
    { field: 'pillow', name: '睡姿枕頭', checkLabel: '睡姿枕頭輔助' }
  ];

  // ---------- Date & ISO Week Helpers ----------
  function formatDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTodayKey() {
    return formatDateKey(new Date());
  }

  function getTodayDayKey() {
    return DAY_MAP[new Date().getDay()];
  }

  function formatShortMD(d) {
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  function getIsoWeekKey(dateInput) {
    const src = dateInput instanceof Date ? dateInput : new Date(dateInput);
    const utc = new Date(Date.UTC(src.getFullYear(), src.getMonth(), src.getDate()));
    const dayNum = utc.getUTCDay() || 7; // Mon=1..Sun=7
    utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
    return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  function getIsoWeekDates(weekKey) {
    const match = /^(\d{4})-W(\d{2})$/.exec(String(weekKey || ''));
    const fallback = getIsoWeekKey(new Date());
    const [, yStr, wStr] = match || /^(\d{4})-W(\d{2})$/.exec(fallback);
    const year = Number(yStr);
    const week = Number(wStr);
    // Jan 4 is always in ISO week 1
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const jan4Day = jan4.getUTCDay() || 7;
    const mondayUtc = new Date(jan4);
    mondayUtc.setUTCDate(jan4.getUTCDate() - jan4Day + 1 + (week - 1) * 7);

    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(mondayUtc);
      d.setUTCDate(mondayUtc.getUTCDate() + i);
      days.push(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    }
    return {
      start: days[0],
      end: days[6],
      days
    };
  }

  function shiftIsoWeekKey(weekKey, deltaWeeks) {
    const { start } = getIsoWeekDates(weekKey);
    const shifted = new Date(start.getFullYear(), start.getMonth(), start.getDate() + deltaWeeks * 7);
    return getIsoWeekKey(shifted);
  }

  function formatWeekRange(weekKey) {
    const { start, end } = getIsoWeekDates(weekKey);
    return `${formatShortMD(start)}–${formatShortMD(end)}`;
  }

  // ---------- Security & URL Helpers ----------
  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeHttpUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return false;
    const trimmed = rawUrl.trim();
    if (!trimmed) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (e) {
      return false;
    }
  }

  function sanitizeUrl(rawUrl) {
    return isSafeHttpUrl(rawUrl) ? rawUrl.trim() : '#';
  }

  function extractYouTubeId(rawUrl) {
    if (!isSafeHttpUrl(rawUrl)) return null;
    try {
      const u = new URL(rawUrl.trim());
      const host = u.hostname.replace(/^www\./i, '').toLowerCase();
      let candidate = null;
      if (host === 'youtu.be') {
        candidate = u.pathname.replace(/^\/+/, '').split('/')[0];
      } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
        if (u.pathname === '/watch') {
          candidate = u.searchParams.get('v');
        } else {
          const m = /^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/.exec(u.pathname);
          if (m) candidate = m[1];
        }
      }
      return candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate) ? candidate : null;
    } catch (e) {
      return null;
    }
  }

  function extractInstagramReelId(rawUrl) {
    if (!isSafeHttpUrl(rawUrl)) return null;
    try {
      const u = new URL(rawUrl.trim());
      const host = u.hostname.replace(/^www\./i, '').toLowerCase();
      if (host !== 'instagram.com' && host !== 'm.instagram.com') return null;
      const m = /^\/(?:reels?|p)\/([A-Za-z0-9_-]{5,30})(?:\/|$)/i.exec(u.pathname);
      return m ? m[1] : null;
    } catch (e) {
      return null;
    }
  }

  function getShortExerciseName(ex) {
    if (!ex || !ex.name) return '';
    return ex.name.replace(/（.*?）/g, '').split('／')[0].trim();
  }

  function getFirstCueSentence(text) {
    if (!text) return '';
    const cleaned = String(text).trim();
    const parts = cleaned.split(/(?<=[。！!；;])/);
    return (parts[0] || cleaned).trim();
  }

  function getPainSeverityClass(val) {
    if (val <= 3) return 'sev-low';
    if (val <= 6) return 'sev-mid';
    return 'sev-high';
  }

  // ---------- Minimalist Custom SVG Pose Badges (UI-8) ----------
  const POSE_SVGS = {
    'cat-cow': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="16" y1="74" x2="104" y2="74" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <path d="M36 74 L36 48 Q60 22 84 48 L84 74" />
        <path d="M36 48 Q60 60 84 48" stroke="var(--warm-highlight)" stroke-width="2.2" stroke-dasharray="4 4" opacity="0.88" />
        <circle cx="94" cy="40" r="6.5" />
        <path d="M24 74 L36 74" />
      </svg>`,
    'hip-lift': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="14" y1="72" x2="96" y2="72" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <line x1="96" y1="14" x2="96" y2="72" stroke="currentColor" opacity="0.28" stroke-width="2.5" />
        <circle cx="23" cy="64" r="6" />
        <path d="M30 69 Q46 70 59 64 L59 38 L95 38" />
        <path d="M59 56 L59 48" stroke="var(--warm-highlight)" stroke-width="2.4" />
        <polyline points="55,51 59,46 63,51" stroke="var(--warm-highlight)" stroke-width="2.2" />
      </svg>`,
    'cook-bridge': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="14" y1="72" x2="106" y2="72" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <circle cx="23" cy="63" r="6" />
        <path d="M30 68 L62 56 L82 40 L96 72" />
        <path d="M62 56 L46 38 L32 52" stroke="var(--warm-highlight)" stroke-width="2.8" />
        <path d="M38 66 Q45 55 46 44" stroke="var(--warm-highlight)" stroke-width="2" opacity="0.8" />
        <line x1="88" y1="72" x2="102" y2="72" />
      </svg>`,
    'clamshell': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="16" y1="72" x2="104" y2="72" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <circle cx="24" cy="57" r="6" />
        <path d="M31 61 L64 62 L86 67 L78 55" />
        <path d="M64 62 L80 34 L94 58" stroke="var(--warm-highlight)" stroke-width="3" />
        <path d="M64 62 L84 56 L94 58" opacity="0.7" />
        <path d="M77 25 A18 18 0 0 1 90 31" stroke="var(--warm-highlight)" stroke-width="2" />
        <polyline points="86,26 91,31 85,33" stroke="var(--warm-highlight)" stroke-width="2" />
      </svg>`,
    'hip-hinge': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="20" y1="78" x2="102" y2="78" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <path d="M56 78 L62 58 L46 44" />
        <line x1="46" y1="44" x2="84" y2="28" />
        <circle cx="91" cy="24" r="6" />
        <path d="M56 44 L44 38" stroke="var(--warm-highlight)" stroke-width="2.2" />
        <polyline points="47,35 42,38 45,42" stroke="var(--warm-highlight)" stroke-width="2.2" />
        <path d="M54 50 A10 10 0 0 0 60 40" stroke="var(--warm-highlight)" stroke-width="2" opacity="0.85" />
      </svg>`,
    'trunk-rotation': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="16" y1="72" x2="104" y2="72" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <circle cx="60" cy="22" r="6" />
        <line x1="30" y1="36" x2="90" y2="36" stroke="currentColor" opacity="0.8" />
        <line x1="60" y1="30" x2="60" y2="54" />
        <path d="M60 54 L86 64 L96 52" stroke="var(--warm-highlight)" stroke-width="3" />
        <path d="M60 54 L34 64 L24 52" opacity="0.32" stroke-dasharray="4 4" />
        <path d="M44 72 Q60 66 76 72" stroke="var(--warm-highlight)" stroke-width="2" />
      </svg>`,
    'single-knee': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="14" y1="72" x2="106" y2="72" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <circle cx="24" cy="63" r="6" />
        <path d="M31 68 L62 68 L100 68" />
        <path d="M62 68 L48 39 L34 56" stroke="var(--warm-highlight)" stroke-width="3" />
        <path d="M36 65 Q42 52 46 46" stroke="currentColor" stroke-width="2.2" />
        <line x1="100" y1="68" x2="103" y2="60" />
      </svg>`,
    'figure-4': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="14" y1="72" x2="106" y2="72" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <circle cx="24" cy="63" r="6" />
        <path d="M31 68 L62 68 L74 39 L94 72" />
        <path d="M62 68 L78 52 L73 43" stroke="var(--warm-highlight)" stroke-width="3" />
        <circle cx="78" cy="52" r="2.6" fill="var(--warm-highlight)" stroke="none" />
        <line x1="88" y1="72" x2="100" y2="72" />
      </svg>`,
    'glute-bridge': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="14" y1="72" x2="106" y2="72" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <circle cx="23" cy="63" r="6" />
        <path d="M30 68 L82 40 L94 72" />
        <path d="M30 68 L82 40" stroke="var(--warm-highlight)" stroke-width="3.2" />
        <path d="M58 63 L58 55" stroke="var(--warm-highlight)" stroke-width="2" stroke-dasharray="2 2" />
        <line x1="86" y1="72" x2="102" y2="72" />
      </svg>`,
    'breathing': `
      <svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <line x1="14" y1="74" x2="106" y2="74" stroke="currentColor" opacity="0.22" stroke-width="2" />
        <circle cx="24" cy="65" r="6" />
        <path d="M31 70 L66 70 L82 48 L96 74" />
        <path d="M40 54 Q52 44 64 54" stroke="var(--warm-highlight)" stroke-width="2.5" />
        <path d="M35 45 Q52 31 69 45" stroke="var(--warm-highlight)" stroke-width="2" opacity="0.65" />
        <path d="M45 61 Q52 55 59 61" stroke="currentColor" stroke-width="2" opacity="0.7" />
      </svg>`
  };

  function getPoseSvg(iconKey) {
    return POSE_SVGS[iconKey] || POSE_SVGS['cat-cow'];
  }

  // ---------- State & Migration ----------
  function createDefaultState() {
    return {
      dailyDone: {},
      microResets: {},
      weekly: {},
      weeklyByWeek: {},
      weeklyMigrated: false,
      soundEnabled: true,
      themeMode: 'auto',
      custom: {
        durations: {},
        notes: {},
        videos: {}
      }
    };
  }

  function loadState() {
    let parsed = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (e) {
      console.warn('Failed to load saved state', e);
    }
    const base = createDefaultState();
    const s = parsed && typeof parsed === 'object' ? { ...base, ...parsed } : base;

    s.dailyDone = s.dailyDone && typeof s.dailyDone === 'object' ? s.dailyDone : {};
    s.microResets = s.microResets && typeof s.microResets === 'object' ? s.microResets : {};
    s.weekly = s.weekly && typeof s.weekly === 'object' ? s.weekly : {};
    s.weeklyByWeek = s.weeklyByWeek && typeof s.weeklyByWeek === 'object' ? s.weeklyByWeek : {};
    s.soundEnabled = s.soundEnabled !== false;
    s.themeMode = ['auto', 'daytime', 'bedtime'].includes(s.themeMode) ? s.themeMode : 'auto';
    s.custom = s.custom && typeof s.custom === 'object' ? s.custom : {};
    s.custom.durations = s.custom.durations && typeof s.custom.durations === 'object' ? s.custom.durations : {};
    s.custom.notes = s.custom.notes && typeof s.custom.notes === 'object' ? s.custom.notes : {};
    s.custom.videos = s.custom.videos && typeof s.custom.videos === 'object' ? s.custom.videos : {};

    // Seamless migration from legacy state.weekly -> state.weeklyByWeek[currentIsoWeek]
    if (!s.weeklyMigrated && Object.keys(s.weekly).length > 0) {
      const curWk = getIsoWeekKey(new Date());
      if (!s.weeklyByWeek[curWk]) {
        s.weeklyByWeek[curWk] = {
          days: JSON.parse(JSON.stringify(s.weekly)),
          notes: { bestExercise: '', nextWeekPlan: '' }
        };
      }
      s.weeklyMigrated = true;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
      } catch (e) {
        // Ignore quota errors
      }
    }

    return s;
  }

  let state = loadState();
  let activeTab = 'daytime';
  let lastRoutineTheme = 'daytime';
  let microDetailsOpen = false;
  let expandedCards = {};
  let activeVideoIndex = {};
  let loadedVideos = {};
  let timers = {}; // timerId -> { remaining, initial, phase, prepRemaining, intervalId }
  let activeTimerId = null;
  let miniTimerVisible = false;
  let focusModalOpen = false;
  let lastFocusTrigger = null;
  let lastLightboxTrigger = null;
  let deferredInstallPrompt = null;

  // Weekly view UI state
  let selectedWeekKey = getIsoWeekKey(new Date());
  let selectedWeekDayKey = getTodayDayKey();
  let showAllWeekDays = false;
  let trendMode = 'week'; // 'week' | '8w'

  // Breathing pacer state (QW-1)
  const breathing = {
    exId: 'diaphragmatic-breathing',
    modeId: '4-6',
    phase: 'idle', // 'idle' | 'prep' | 'inhale' | 'exhale' | 'done'
    remaining: 0,
    round: 0,
    totalRounds: 8,
    intervalId: null
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save state', e);
    }
  }

  function ensureWeekRecord(weekKey) {
    if (!state.weeklyByWeek[weekKey] || typeof state.weeklyByWeek[weekKey] !== 'object') {
      state.weeklyByWeek[weekKey] = {
        days: {},
        notes: { bestExercise: '', nextWeekPlan: '' }
      };
    }
    const wk = state.weeklyByWeek[weekKey];
    if (!wk.days || typeof wk.days !== 'object') wk.days = {};
    if (!wk.notes || typeof wk.notes !== 'object') {
      wk.notes = { bestExercise: '', nextWeekPlan: '' };
    }
    return wk;
  }

  function getWeekDayRecord(weekKey, dayKey) {
    const wk = state.weeklyByWeek[weekKey];
    return (wk && wk.days && wk.days[dayKey]) || {};
  }

  function resetExpandedForTab(tab) {
    expandedCards = {};
    const routine = DATA.routines[tab];
    if (routine && routine.exercises && routine.exercises.length > 0) {
      expandedCards[routine.exercises[0].id] = true;
    }
  }

  function findExercise(exId) {
    for (const rId of ['daytime', 'bedtime']) {
      const r = DATA.routines[rId];
      if (!r) continue;
      const ex = r.exercises.find((item) => item.id === exId);
      if (ex) return { routineId: rId, ex };
    }
    return null;
  }

  function getEffectiveDuration(ex) {
    if (!ex) return 30;
    const customSec = state.custom.durations[ex.id];
    if (typeof customSec === 'number' && Number.isFinite(customSec) && customSec >= 10 && customSec <= 300) {
      return Math.round(customSec);
    }
    return ex.timerSeconds || 30;
  }

  function getCustomVideos(exId) {
    const arr = state.custom.videos[exId];
    return Array.isArray(arr) ? arr : [];
  }

  function getEffectiveVideos(ex) {
    if (!ex) return [];
    const custom = getCustomVideos(ex.id).map((v) => ({ ...v, isUserCustom: true }));
    const builtIn = Array.isArray(ex.videos) ? ex.videos : [];
    return custom.concat(builtIn);
  }

  function getCustomNote(exId) {
    const note = state.custom.notes[exId];
    return typeof note === 'string' ? note.trim() : '';
  }

  // ---------- Toast ----------
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  // ---------- Theme Control (UI-3 Zero White Flash) ----------
  function getEffectiveTheme() {
    if (state.themeMode === 'daytime') return 'daytime';
    if (state.themeMode === 'bedtime') return 'bedtime';
    if (activeTab === 'bedtime') return 'bedtime';
    if (activeTab === 'daytime') return 'daytime';
    return lastRoutineTheme;
  }

  function applyTheme() {
    const theme = getEffectiveTheme();
    document.body.setAttribute('data-theme', theme);
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'bedtime' ? '#12171D' : '#366657');
    }
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      const isNight = theme === 'bedtime';
      btn.classList.toggle('is-bedtime', isNight);
      btn.setAttribute('aria-pressed', String(isNight));
      const icon = btn.querySelector('.theme-icon');
      const text = btn.querySelector('.theme-text');
      if (icon) icon.textContent = isNight ? '🌙' : '☀️';
      if (text) text.textContent = isNight ? '夜間' : '日間';
    }
  }

  // ---------- Shared AudioContext & zh-TW Speech ----------
  let sharedAudioCtx = null;
  let cachedZhVoice = null;

  function isSoundEnabled() {
    return state.soundEnabled !== false;
  }

  function syncSoundBtnUI() {
    const btn = document.getElementById('sound-toggle-btn');
    if (!btn) return;
    const enabled = isSoundEnabled();
    btn.setAttribute('aria-pressed', String(enabled));
    btn.classList.toggle('is-muted', !enabled);
    const icon = btn.querySelector('.sound-icon');
    const text = btn.querySelector('.sound-text');
    if (icon) icon.textContent = enabled ? '🔊' : '🔇';
    if (text) text.textContent = enabled ? '音效開' : '靜音';
  }

  function getAudioCtx() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
      }
      if (sharedAudioCtx.state === 'suspended') {
        sharedAudioCtx.resume().catch(() => {});
      }
      return sharedAudioCtx;
    } catch (e) {
      return null;
    }
  }

  function resolveZhVoice() {
    try {
      if (!('speechSynthesis' in window)) return null;
      const voices = window.speechSynthesis.getVoices();
      if (!voices || !voices.length) return null;
      cachedZhVoice =
        voices.find((v) => /^zh[-_]tw/i.test(v.lang)) ||
        voices.find((v) => /^zh[-_]hant/i.test(v.lang)) ||
        voices.find((v) => /^zh/i.test(v.lang)) ||
        null;
      return cachedZhVoice;
    } catch (e) {
      return null;
    }
  }

  if ('speechSynthesis' in window) {
    resolveZhVoice();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', resolveZhVoice);
    }
  }

  function cancelSpeech() {
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (e) {
      // Ignore speech restrictions
    }
  }

  function speakZh(text, opts = {}) {
    if (!isSoundEnabled() || !('speechSynthesis' in window)) return false;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-TW';
      utter.rate = opts.rate || 1.05;
      utter.pitch = 1.0;
      utter.volume = opts.volume ?? 1.0;
      const voice = cachedZhVoice || resolveZhVoice();
      if (voice) utter.voice = voice;
      window.speechSynthesis.speak(utter);
      return true;
    } catch (e) {
      return false;
    }
  }

  function unlockAudioOnGesture(withSpeech = true) {
    if (!isSoundEnabled()) return;
    getAudioCtx();
    if (withSpeech && 'speechSynthesis' in window) {
      speakZh('準備', { rate: 1.08 });
    }
  }

  function playPrepTap() {
    if (!isSoundEnabled()) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.063);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch (e) {
      // Ignore audio errors
    }
  }

  function playStartCue() {
    if (!isSoundEnabled()) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [660, 880].forEach((freq, idx) => {
        const t = now + idx * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.15, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.15);
      });
    } catch (e) {
      // Ignore audio errors
    }
  }

  function playTickSound(isOddSecond, isSubtle = false) {
    if (!isSoundEnabled()) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isOddSecond ? 1040 : 820, now);
      const peak = isSubtle ? 0.045 : 0.14;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } catch (e) {
      // Ignore audio errors
    }
  }

  function playFinalBeepFallback() {
    if (!isSoundEnabled()) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch (e) {
      // Ignore audio errors
    }
  }

  function playGentleChime(withSpeech = true) {
    try {
      if (navigator.vibrate) {
        navigator.vibrate([40, 60, 40]);
      }
      if (!isSoundEnabled()) return;
      const ctx = getAudioCtx();
      if (ctx) {
        const now = ctx.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.14);
          gain.gain.setValueAtTime(0.001, now + idx * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.14);
          osc.stop(now + idx * 0.14 + 0.46);
        });
      }
      if (withSpeech) speakZh('完成', { rate: 1.0 });
    } catch (e) {
      // Ignore audio errors
    }
  }

  // Gentle dual-tone breath transition cue (no harsh tick-tock)
  function playBreathCue(type) {
    if (!isSoundEnabled()) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      if (type === 'inhale') {
        osc.frequency.setValueAtTime(261.63, now);
        osc.frequency.exponentialRampToValueAtTime(329.63, now + 0.48);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.055, now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.58);
      } else if (type === 'exhale') {
        osc.frequency.setValueAtTime(329.63, now);
        osc.frequency.exponentialRampToValueAtTime(220.0, now + 0.62);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.05, now + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.74);
      }
    } catch (e) {
      // Ignore audio errors
    }
  }

  function formatTime(sec) {
    const safe = Math.max(0, Math.round(sec));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // ---------- Routine Progress & Partial DOM Updates (UI-1, UI-4, UI-8) ----------
  function getDayDoneList(routineId) {
    const key = `${getTodayKey()}:${routineId}`;
    return state.dailyDone[key] || [];
  }

  function renderCompletionBannerHTML(routineId, doneCount, total) {
    if (!total || doneCount < total) return '';
    const title =
      routineId === 'daytime'
        ? '太棒了！今日日間護腰課表 100% 完成'
        : '辛苦了！今日睡前放鬆課表已完成';
    const sub =
      routineId === 'daytime'
        ? '記得今晚睡前再做舒緩放鬆，讓腰椎一整天都保持輕鬆。'
        : '別忘了膝下墊枕或雙膝夾枕睡姿，祝你一夜好眠。';
    return `
      <div class="completion-banner">
        <div class="completion-banner-text">
          <p class="completion-banner-title">${title}</p>
          <p class="completion-banner-sub">${sub}</p>
        </div>
        <button type="button" class="completion-cta-btn" data-goto-weekly-today>
          前往記錄今日下背痠痛 →
        </button>
      </div>
    `;
  }

  function syncToggleAllChipText(routineId) {
    const r = DATA.routines[routineId];
    if (!r) return;
    const allExpanded = r.exercises.every((ex) => Boolean(expandedCards[ex.id]));
    const chip = document.querySelector(`.toggle-all-chip[data-toggle-all="${routineId}"] span`);
    if (chip) chip.textContent = allExpanded ? '▲ 全部收起' : '▼ 展開全部';
  }

  function setCardExpanded(exId, isExpanded) {
    expandedCards[exId] = Boolean(isExpanded);
    const card = document.getElementById(`card-${exId}`);
    if (card) {
      card.classList.toggle('is-collapsed', !isExpanded);
      const btn = card.querySelector('.collapse-icon-btn[data-toggle-collapse]');
      if (btn) {
        btn.classList.toggle('is-expand-cta', !isExpanded);
        btn.classList.toggle('is-collapse-state', isExpanded);
        btn.setAttribute('aria-expanded', String(isExpanded));
        btn.setAttribute('aria-label', isExpanded ? '收起動作步驟與教學影片' : '展開動作步驟與教學影片');
        btn.setAttribute('title', isExpanded ? '收起卡片' : '展開詳情');
        const txt = btn.querySelector('.collapse-btn-text');
        if (txt) txt.textContent = isExpanded ? '收起' : '展開詳情';
      }
    }
    const found = findExercise(exId);
    if (found) syncToggleAllChipText(found.routineId);
  }

  function updateRoutineProgressDOM(routineId) {
    const routine = DATA.routines[routineId];
    if (!routine) return;
    const doneList = getDayDoneList(routineId);
    const total = routine.exercises.length;
    const doneCount = routine.exercises.filter((ex) => doneList.includes(ex.id)).length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    const numEl = document.querySelector('.routine-hero .progress-num');
    if (numEl) numEl.textContent = `${doneCount} / ${total}`;
    const fillEl = document.querySelector('.routine-hero .progress-fill');
    if (fillEl) fillEl.style.width = `${pct}%`;
    const trackEl = document.querySelector('.routine-hero .progress-track');
    if (trackEl) trackEl.setAttribute('aria-valuenow', String(pct));

    const bannerSlot = document.getElementById('completion-banner-slot');
    if (bannerSlot) {
      bannerSlot.innerHTML = renderCompletionBannerHTML(routineId, doneCount, total);
    }

    routine.exercises.forEach((ex) => {
      const isDone = doneList.includes(ex.id);
      const chip = document.querySelector(`.jump-chip[data-jump-to="card-${ex.id}"]`);
      if (chip) {
        chip.classList.toggle('is-done', isDone);
        const jNum = chip.querySelector('.jump-num');
        if (jNum) jNum.textContent = isDone ? '✓' : `#${ex.order}`;
      }
    });
  }

  function findNextIncompleteExercise(routineId, fromExId) {
    const routine = DATA.routines[routineId];
    if (!routine) return null;
    const doneSet = new Set(getDayDoneList(routineId));
    const list = routine.exercises;
    const idx = list.findIndex((ex) => ex.id === fromExId);
    for (let offset = 1; offset < list.length; offset += 1) {
      const candidate = list[(idx + offset) % list.length];
      if (!doneSet.has(candidate.id)) return candidate;
    }
    return null;
  }

  function markExerciseDone(routineId, exerciseId, forceDone = null, shouldAutoAdvance = true) {
    const key = `${getTodayKey()}:${routineId}`;
    const list = new Set(state.dailyDone[key] || []);
    const wasDone = list.has(exerciseId);
    const nextDone = forceDone === null ? !wasDone : Boolean(forceDone);
    if (nextDone === wasDone) return nextDone;

    if (nextDone) {
      list.add(exerciseId);
    } else {
      list.delete(exerciseId);
    }
    state.dailyDone[key] = Array.from(list);

    const routine = DATA.routines[routineId];
    const allDone = routine && routine.exercises.every((ex) => list.has(ex.id));
    const curWk = getIsoWeekKey(new Date());
    const dayKey = getTodayDayKey();
    const wkRec = ensureWeekRecord(curWk);
    if (!wkRec.days[dayKey]) wkRec.days[dayKey] = {};
    if (allDone) {
      wkRec.days[dayKey][routineId] = true;
      showToast(
        routineId === 'daytime'
          ? '太棒了！今日日間護腰課表已完成'
          : '辛苦了！今日睡前放鬆課表已完成，祝好眠'
      );
    } else if (!nextDone && wkRec.days[dayKey][routineId]) {
      // Keep manual weekly overrides respectful; do not forcibly clear unless desired
    }

    saveState();

    // Partial DOM update (never destroy iframes!)
    const card = document.getElementById(`card-${exerciseId}`);
    if (card) {
      card.classList.toggle('completed', nextDone);
      const doneBtn = card.querySelector('.complete-btn[data-toggle-done]');
      if (doneBtn) {
        doneBtn.classList.toggle('is-done', nextDone);
        const span = doneBtn.querySelector('span');
        if (span) span.textContent = nextDone ? '✓ 已完成' : '標記完成';
      }
    }
    updateRoutineProgressDOM(routineId);

    // Auto-advance only when transitioning from incomplete -> complete
    if (nextDone && shouldAutoAdvance && activeTab === routineId) {
      const nextEx = findNextIncompleteExercise(routineId, exerciseId);
      if (nextEx) {
        setCardExpanded(exerciseId, false);
        setCardExpanded(nextEx.id, true);
        setTimeout(() => {
          const nextCard = document.getElementById(`card-${nextEx.id}`);
          if (nextCard) {
            nextCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 220);
      }
    }

    return nextDone;
  }

  function getTodayMicroCount() {
    return state.microResets[getTodayKey()] || 0;
  }

  function setTodayMicroCount(idx) {
    const current = getTodayMicroCount();
    const next = current === idx ? idx - 1 : idx;
    state.microResets[getTodayKey()] = next;
    const wkRec = ensureWeekRecord(getIsoWeekKey(new Date()));
    const dayKey = getTodayDayKey();
    if (!wkRec.days[dayKey]) wkRec.days[dayKey] = {};
    wkRec.days[dayKey].microReset = next >= 3;
    saveState();

    // Partial DOM update for dots only (preserve micro-reset iframe!)
    document.querySelectorAll('[data-micro-dot]').forEach((btn) => {
      const n = Number(btn.dataset.microDot);
      const done = next >= n;
      btn.classList.toggle('done', done);
      btn.textContent = done ? '✓' : String(n);
    });

    if (next === 3) {
      showToast('今日 3 次久坐微重設達成！');
    }
  }

  // ---------- Timers, Mini Timer Bar & Focus Modal (UI-2) ----------
  function getTimerMeta(timerId) {
    if (timerId === 'micro-reset') {
      const mr = DATA.routines.daytime.microReset;
      return {
        timerId,
        exId: 'micro-reset',
        routineId: 'daytime',
        title: '久坐 2 分鐘微重設',
        subtitle: '站姿靠牆歸位・單側伸展計時',
        cue: '微屈膝背靠牆，將重心溫和後移，下背自然貼近牆面勿硬折腰。',
        bilateral: Boolean(mr.bilateral),
        image: mr.image || null,
        svgIcon: null,
        defaultSec: mr.timerSeconds
      };
    }
    const exId = timerId.replace(/^ex-/, '');
    const found = findExercise(exId);
    if (!found) {
      return {
        timerId,
        exId,
        routineId: null,
        title: '動作計時',
        subtitle: '',
        cue: '',
        bilateral: false,
        image: null,
        svgIcon: null,
        defaultSec: 30
      };
    }
    const { routineId, ex } = found;
    return {
      timerId,
      exId: ex.id,
      routineId,
      title: ex.name,
      subtitle: `${ex.category} · ${ex.dosage}`,
      cue: getFirstCueSentence(ex.backCareNote),
      bilateral: Boolean(ex.bilateral),
      image: ex.image || null,
      svgIcon: ex.svgIcon || null,
      defaultSec: getEffectiveDuration(ex)
    };
  }

  function ensureTimer(timerId, defaultSec) {
    if (!timers[timerId]) {
      timers[timerId] = {
        remaining: defaultSec,
        initial: defaultSec,
        phase: 'idle',
        prepRemaining: 0,
        intervalId: null
      };
    }
    return timers[timerId];
  }

  function getTimerPct(t) {
    if (!t || !t.initial) return 0;
    const elapsed = Math.max(0, t.initial - t.remaining);
    return Math.min(100, Math.round((elapsed / t.initial) * 100));
  }

  function getPrepPct(t) {
    if (!t || t.phase !== 'prep') return 0;
    return Math.min(100, Math.round(((PREP_SECONDS - t.prepRemaining) / PREP_SECONDS) * 100));
  }

  function stopOtherTimers(exceptId) {
    Object.keys(timers).forEach((id) => {
      if (id === exceptId) return;
      const t = timers[id];
      if (!t) return;
      if (t.intervalId) {
        clearInterval(t.intervalId);
        t.intervalId = null;
      }
      if (t.phase !== 'idle') {
        t.phase = 'idle';
        t.prepRemaining = 0;
        updateTimerDOM(id);
      }
    });
  }

  function stopAllTimers(hideMini = true) {
    Object.keys(timers).forEach((id) => {
      const t = timers[id];
      if (!t) return;
      if (t.intervalId) {
        clearInterval(t.intervalId);
        t.intervalId = null;
      }
      if (t.phase !== 'idle') {
        t.phase = 'idle';
        t.prepRemaining = 0;
        updateTimerDOM(id);
      }
    });
    cancelSpeech();
    if (hideMini) {
      miniTimerVisible = false;
      activeTimerId = null;
      closeFocusModal(false);
      syncMiniTimerDOM();
    }
  }

  function syncMiniTimerDOM() {
    const bar = document.getElementById('mini-timer-bar');
    if (!bar) return;
    if (!miniTimerVisible || !activeTimerId || !timers[activeTimerId]) {
      bar.classList.add('hidden');
      document.body.classList.remove('has-mini-timer');
      return;
    }

    const t = timers[activeTimerId];
    const meta = getTimerMeta(activeTimerId);
    const isPrep = t.phase === 'prep';
    const isRunning = t.phase === 'running';
    const isFinal = isRunning && t.remaining >= 1 && t.remaining <= 5;
    const isFinished = t.phase === 'idle' && t.remaining === 0;
    const isPaused = t.phase === 'idle' && t.remaining > 0;

    bar.classList.remove('hidden');
    document.body.classList.add('has-mini-timer');
    bar.classList.toggle('is-prep', isPrep);
    bar.classList.toggle('is-final', isFinal);
    bar.classList.toggle('is-paused', isPaused);

    const nameEl = document.getElementById('mini-timer-name');
    const phaseEl = document.getElementById('mini-timer-phase');
    const clockEl = document.getElementById('mini-timer-clock');
    const toggleEl = document.getElementById('mini-timer-toggle-btn');
    const fillEl = document.getElementById('mini-timer-progress-fill');

    if (nameEl) nameEl.textContent = meta.title;
    if (phaseEl) {
      if (isPrep) phaseEl.textContent = '準備緩衝 · 點擊展開專注面板';
      else if (isFinal) phaseEl.textContent = '最後倒數！點擊展開面板';
      else if (isRunning) phaseEl.textContent = '進行中 · 點擊展開專注面板';
      else if (isFinished) phaseEl.textContent = '已完成！點擊選擇下一步';
      else phaseEl.textContent = '已暫停 · 點擊展開專注面板';
    }
    if (clockEl) {
      clockEl.textContent = isPrep ? `準備 ${t.prepRemaining}s` : formatTime(t.remaining);
    }
    if (toggleEl) {
      toggleEl.textContent = isPrep || isRunning ? '暫停' : (isFinished ? '重來' : '繼續');
    }
    if (fillEl) {
      const pct = isPrep ? getPrepPct(t) : getTimerPct(t);
      fillEl.style.width = `${pct}%`;
    }
  }

  function syncFocusModalDOM() {
    const modal = document.getElementById('focus-timer-modal');
    if (!modal || !focusModalOpen || !activeTimerId || !timers[activeTimerId]) return;

    const t = timers[activeTimerId];
    const meta = getTimerMeta(activeTimerId);
    const isPrep = t.phase === 'prep';
    const isRunning = t.phase === 'running';
    const isFinal = isRunning && t.remaining >= 1 && t.remaining <= 5;
    const isFinished = t.phase === 'idle' && t.remaining === 0;

    const titleEl = document.getElementById('focus-title');
    const subEl = document.getElementById('focus-subtitle');
    const phaseEl = document.getElementById('focus-phase');
    const timeEl = document.getElementById('focus-time');
    const ringEl = document.getElementById('focus-ring-progress');
    const cueEl = document.getElementById('focus-cue');
    const figWrap = document.getElementById('focus-figure-wrap');
    const toggleBtn = document.getElementById('focus-toggle-btn');
    const repeatBtn = document.getElementById('focus-repeat-btn');
    const nextBtn = document.getElementById('focus-next-btn');

    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;
    if (cueEl) cueEl.textContent = meta.cue ? `護腰提示：${meta.cue}` : '';

    if (figWrap) {
      if (meta.image) {
        figWrap.classList.remove('hidden');
        if (figWrap.dataset.renderedKey !== meta.image) {
          figWrap.dataset.renderedKey = meta.image;
          figWrap.innerHTML = `<img src="${escapeHTML(meta.image)}" alt="${escapeHTML(meta.title)} 動作示意圖" />`;
        }
      } else if (meta.svgIcon) {
        figWrap.classList.remove('hidden');
        if (figWrap.dataset.renderedKey !== `svg:${meta.svgIcon}`) {
          figWrap.dataset.renderedKey = `svg:${meta.svgIcon}`;
          figWrap.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;padding:18px;color:var(--accent);background:linear-gradient(155deg,var(--accent-soft),var(--surface-subtle));aspect-ratio:16/9;">${getPoseSvg(meta.svgIcon).replace('<svg ', '<svg style="width:110px;height:82px;display:block;" ')}</div>`;
        }
      } else {
        figWrap.classList.add('hidden');
        figWrap.dataset.renderedKey = '';
        figWrap.innerHTML = '';
      }
    }

    if (phaseEl) {
      phaseEl.classList.toggle('is-prep', isPrep);
      phaseEl.classList.toggle('is-final', isFinal);
      if (isPrep) phaseEl.textContent = '準備緩衝';
      else if (isFinal) phaseEl.textContent = '最後倒數';
      else if (isRunning) phaseEl.textContent = '穩定保持';
      else if (isFinished) phaseEl.textContent = '計時完成';
      else phaseEl.textContent = '已暫停';
    }

    if (timeEl) {
      timeEl.textContent = isPrep ? `${t.prepRemaining}s` : formatTime(t.remaining);
    }

    if (ringEl) {
      ringEl.setAttribute('stroke-dasharray', String(FOCUS_RING_CIRCUMFERENCE));
      const frac = isPrep
        ? (PREP_SECONDS - t.prepRemaining) / PREP_SECONDS
        : t.initial > 0
          ? Math.min(1, Math.max(0, (t.initial - t.remaining) / t.initial))
          : 0;
      const offset = FOCUS_RING_CIRCUMFERENCE * (1 - frac);
      ringEl.style.strokeDashoffset = String(offset);
      ringEl.classList.toggle('is-prep', isPrep);
      ringEl.classList.toggle('is-final', isFinal);
    }

    if (toggleBtn) {
      toggleBtn.textContent = isPrep || isRunning ? '暫停' : (isFinished ? '再來一次' : '繼續');
    }

    if (repeatBtn) {
      repeatBtn.textContent = meta.bilateral ? '換邊再計一組' : '再計一組';
    }

    if (nextBtn) {
      if (meta.exId === 'micro-reset') {
        nextBtn.textContent = '完成 1 次微重設';
      } else if (meta.routineId) {
        const nextEx = findNextIncompleteExercise(meta.routineId, meta.exId);
        if (nextEx) {
          nextBtn.textContent = '標記完成並下一動作';
        } else {
          nextBtn.textContent = '完成！回週表記錄痠痛';
        }
      } else {
        nextBtn.textContent = '關閉面板';
      }
    }
  }

  function openFocusModal() {
    if (!activeTimerId || !timers[activeTimerId]) return;
    const modal = document.getElementById('focus-timer-modal');
    if (!modal) return;
    lastFocusTrigger = document.activeElement;
    focusModalOpen = true;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    syncFocusModalDOM();
    const closeBtn = modal.querySelector('.focus-close-btn');
    if (closeBtn) closeBtn.focus();
  }

  function closeFocusModal(restoreFocus = true) {
    const modal = document.getElementById('focus-timer-modal');
    if (!modal || modal.classList.contains('hidden')) {
      focusModalOpen = false;
      return;
    }
    focusModalOpen = false;
    modal.classList.add('hidden');
    const lightbox = document.getElementById('lightbox-modal');
    if (!lightbox || lightbox.classList.contains('hidden')) {
      document.body.style.overflow = '';
    }
    if (restoreFocus && lastFocusTrigger && typeof lastFocusTrigger.focus === 'function') {
      lastFocusTrigger.focus();
    }
    lastFocusTrigger = null;
  }

  function updateTimerDOM(timerId) {
    const clock = document.querySelector(`[data-timer-clock="${timerId}"]`);
    const label = document.querySelector(`[data-timer-label="${timerId}"]`);
    const btn = document.querySelector(`[data-timer-toggle="${timerId}"]`);
    const bar = document.querySelector(`[data-timer-progress="${timerId}"]`);
    const timerContainer = clock ? clock.closest('.timer-bar') : null;
    const t = timers[timerId];
    if (!t) return;

    const isPrep = t.phase === 'prep';
    const isRunning = t.phase === 'running';
    const isFinal = isRunning && t.remaining >= 1 && t.remaining <= 5;
    const isActive = isPrep || isRunning;

    if (timerContainer) {
      timerContainer.classList.toggle('is-active', isActive);
      timerContainer.classList.toggle('is-prep', isPrep);
      timerContainer.classList.toggle('is-final', isFinal);
    }

    if (clock) {
      const defaultLabel = (label && label.dataset.defaultLabel) || '動作計時';
      if (isPrep) {
        if (label) {
          label.textContent = '準備緩衝';
          label.classList.add('is-prep');
        }
        clock.textContent = `準備 ${t.prepRemaining}s`;
        clock.classList.add('prep');
        clock.classList.remove('running', 'final-countdown');
        if (bar) {
          bar.style.width = `${getPrepPct(t)}%`;
          bar.classList.add('is-prep');
          bar.classList.remove('is-final');
        }
        if (btn) btn.textContent = '暫停';
      } else if (isRunning) {
        if (label) {
          label.textContent = defaultLabel;
          label.classList.remove('is-prep');
        }
        clock.textContent = formatTime(t.remaining);
        clock.classList.add('running');
        clock.classList.remove('prep');
        clock.classList.toggle('final-countdown', isFinal);
        if (bar) {
          bar.style.width = `${getTimerPct(t)}%`;
          bar.classList.remove('is-prep');
          bar.classList.toggle('is-final', isFinal);
        }
        if (btn) btn.textContent = '暫停';
      } else {
        if (label) {
          label.textContent = defaultLabel;
          label.classList.remove('is-prep');
        }
        clock.textContent = formatTime(t.remaining);
        clock.classList.remove('running', 'prep', 'final-countdown');
        if (bar) {
          bar.style.width = `${getTimerPct(t)}%`;
          bar.classList.remove('is-prep', 'is-final');
        }
        if (btn) {
          btn.textContent = t.remaining === 0 ? '重來' : (t.remaining < t.initial ? '繼續' : '開始計時');
        }
      }
    }

    if (activeTimerId === timerId) {
      syncMiniTimerDOM();
      syncFocusModalDOM();
    }
  }

  function startTimer(timerId, defaultSec, forceRestart = false) {
    stopBreathing();
    const t = ensureTimer(timerId, defaultSec);
    if (t.intervalId) {
      clearInterval(t.intervalId);
      t.intervalId = null;
    }
    stopOtherTimers(timerId);
    if (forceRestart || t.remaining <= 0) {
      t.remaining = t.initial;
    }

    activeTimerId = timerId;
    miniTimerVisible = true;
    t.phase = 'prep';
    t.prepRemaining = PREP_SECONDS;
    unlockAudioOnGesture(true);
    playPrepTap();
    updateTimerDOM(timerId);

    t.intervalId = setInterval(() => {
      if (t.phase === 'prep') {
        t.prepRemaining -= 1;
        if (t.prepRemaining > 0) {
          playPrepTap();
        } else {
          t.phase = 'running';
          t.prepRemaining = 0;
          playStartCue();
          if (t.remaining >= 1 && t.remaining <= 5) {
            const spoke = speakZh(ZH_NUMS[t.remaining]);
            if (!spoke) playFinalBeepFallback();
          }
        }
        updateTimerDOM(timerId);
        return;
      }

      if (t.phase === 'running') {
        t.remaining -= 1;
        if (t.remaining <= 0) {
          t.remaining = 0;
          clearInterval(t.intervalId);
          t.intervalId = null;
          t.phase = 'idle';
          playGentleChime(true);
          showToast('計時完成！');
        } else if (t.remaining <= 5) {
          playTickSound(t.remaining % 2 === 1, true);
          const spoke = speakZh(ZH_NUMS[t.remaining]);
          if (!spoke) playFinalBeepFallback();
        } else {
          playTickSound(t.remaining % 2 === 1, false);
        }
        updateTimerDOM(timerId);
      }
    }, 1000);
  }

  function toggleTimer(timerId, defaultSec) {
    const t = ensureTimer(timerId, defaultSec);
    if (t.intervalId) {
      clearInterval(t.intervalId);
      t.intervalId = null;
      t.phase = 'idle';
      t.prepRemaining = 0;
      cancelSpeech();
      updateTimerDOM(timerId);
      return;
    }
    startTimer(timerId, defaultSec, false);
  }

  function resetTimer(timerId, defaultSec) {
    if (timers[timerId] && timers[timerId].intervalId) {
      clearInterval(timers[timerId].intervalId);
    }
    cancelSpeech();
    timers[timerId] = {
      remaining: defaultSec,
      initial: defaultSec,
      phase: 'idle',
      prepRemaining: 0,
      intervalId: null
    };
    updateTimerDOM(timerId);
  }

  function addTimerSeconds(timerId, defaultSec, delta) {
    const t = ensureTimer(timerId, defaultSec);
    t.remaining += delta;
    if (t.remaining > t.initial) {
      t.initial = t.remaining;
    }
    updateTimerDOM(timerId);
  }

  // ---------- 90/90 Diaphragmatic Breathing Pacer (QW-1) ----------
  function getBreathingConfig() {
    const found = findExercise(breathing.exId);
    return found && found.ex && found.ex.breathingConfig
      ? found.ex.breathingConfig
      : {
          defaultMode: '4-6',
          modes: [
            { id: '4-6', label: '新手 4-6', inhale: 4, exhale: 6, rounds: 8 },
            { id: '4-8', label: '助眠 4-8', inhale: 4, exhale: 8, rounds: 8 }
          ]
        };
  }

  function getActiveBreathMode() {
    const cfg = getBreathingConfig();
    return cfg.modes.find((m) => m.id === breathing.modeId) || cfg.modes[0];
  }

  function syncBreathingDOM() {
    const mode = getActiveBreathMode();
    const orb = document.getElementById('breathing-orb');
    const phaseEl = document.getElementById('breathing-phase-text');
    const countEl = document.getElementById('breathing-count-text');
    const roundEl = document.getElementById('breathing-round-pill');
    const hintEl = document.getElementById('breathing-guide-hint');
    const toggleBtn = document.getElementById('breathing-toggle-btn');

    const sumLabel = document.querySelector(`[data-breath-summary-label="${breathing.exId}"]`);
    const sumClock = document.querySelector(`[data-breath-summary-clock="${breathing.exId}"]`);
    const sumBtn = document.querySelector(`[data-breath-summary-btn="${breathing.exId}"]`);

    document.querySelectorAll('[data-breath-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.breathMode === mode.id);
    });

    if (orb) {
      orb.classList.remove('idle', 'inhale', 'hold', 'exhale');
      if (breathing.phase === 'inhale') {
        orb.style.setProperty('--breath-duration', `${mode.inhale}s`);
        orb.classList.add('inhale');
      } else if (breathing.phase === 'exhale') {
        orb.style.setProperty('--breath-duration', `${mode.exhale}s`);
        orb.classList.add('exhale');
      } else {
        orb.style.setProperty('--breath-duration', '0.6s');
        orb.classList.add('idle');
      }
    }

    let phaseLabel = '準備';
    let countText = '—';
    let summaryText = `${mode.inhale}-${mode.exhale} 呼吸`;
    if (breathing.phase === 'prep') {
      phaseLabel = '準備';
      countText = String(breathing.remaining);
      summaryText = `準備 ${breathing.remaining}s`;
    } else if (breathing.phase === 'inhale') {
      phaseLabel = '鼻吸';
      countText = String(breathing.remaining);
      summaryText = `鼻吸 ${breathing.remaining}s`;
    } else if (breathing.phase === 'exhale') {
      phaseLabel = '嘴吐（收肋骨）';
      countText = String(breathing.remaining);
      summaryText = `嘴吐 ${breathing.remaining}s`;
    } else if (breathing.phase === 'done') {
      phaseLabel = '完成';
      countText = '✓';
      summaryText = '已完成';
    }

    if (phaseEl) phaseEl.textContent = phaseLabel;
    if (countEl) countEl.textContent = countText;
    if (roundEl) {
      roundEl.textContent =
        breathing.phase === 'done'
          ? `完成 ${mode.rounds} / ${mode.rounds} 輪`
          : `第 ${breathing.round} / ${mode.rounds} 輪`;
    }
    if (hintEl) {
      hintEl.textContent = `跟隨圓球柔和擴縮：鼻吸 ${mode.inhale} 秒、嘴長吐 ${mode.exhale} 秒（輕柔雙音提示）`;
    }
    if (toggleBtn) {
      const isActive = Boolean(
        breathing.intervalId ||
        breathing.phase === 'prep' ||
        breathing.phase === 'inhale' ||
        breathing.phase === 'exhale'
      );
      if (isActive) toggleBtn.textContent = '暫停';
      else if (breathing.phase === 'done') toggleBtn.textContent = '再做 8 輪';
      else toggleBtn.textContent = '開始呼吸';
    }

    if (sumLabel) sumLabel.textContent = `呼吸節拍器 · ${mode.label}`;
    if (sumClock) sumClock.textContent = summaryText;
    if (sumBtn) {
      const isActive = Boolean(
        breathing.intervalId ||
        breathing.phase === 'prep' ||
        breathing.phase === 'inhale' ||
        breathing.phase === 'exhale'
      );
      sumBtn.textContent = isActive ? '暫停' : '開始呼吸';
    }
  }

  function stopBreathing(resetToIdle = false) {
    if (breathing.intervalId) {
      clearInterval(breathing.intervalId);
      breathing.intervalId = null;
    }
    if (resetToIdle) {
      const mode = getActiveBreathMode();
      breathing.phase = 'idle';
      breathing.round = 0;
      breathing.totalRounds = mode.rounds;
      breathing.remaining = 0;
    } else if (breathing.phase !== 'done') {
      breathing.phase = 'idle';
      breathing.remaining = 0;
    }
    syncBreathingDOM();
  }

  function toggleBreathing() {
    if (breathing.intervalId) {
      stopBreathing(false);
      return;
    }

    stopAllTimers(true);
    const mode = getActiveBreathMode();
    breathing.totalRounds = mode.rounds;
    if (breathing.phase === 'done' || breathing.round === 0) {
      breathing.round = 1;
    }
    breathing.phase = 'prep';
    breathing.remaining = 3;
    unlockAudioOnGesture(false);
    playBreathCue('inhale');

    breathing.intervalId = setInterval(() => {
      breathing.remaining -= 1;
      if (breathing.remaining > 0) {
        syncBreathingDOM();
        return;
      }

      if (breathing.phase === 'prep') {
        breathing.phase = 'inhale';
        breathing.remaining = mode.inhale;
        playBreathCue('inhale');
        syncBreathingDOM();
        return;
      }

      if (breathing.phase === 'inhale') {
        breathing.phase = 'exhale';
        breathing.remaining = mode.exhale;
        playBreathCue('exhale');
        syncBreathingDOM();
        return;
      }

      if (breathing.phase === 'exhale') {
        if (breathing.round >= mode.rounds) {
          clearInterval(breathing.intervalId);
          breathing.intervalId = null;
          breathing.phase = 'done';
          breathing.remaining = 0;
          syncBreathingDOM();
          playGentleChime(false);
          markExerciseDone('bedtime', breathing.exId, true, false);
          showToast('90/90 腹式呼吸 8 輪完成，晚安好眠！');
        } else {
          breathing.round += 1;
          breathing.phase = 'inhale';
          breathing.remaining = mode.inhale;
          playBreathCue('inhale');
          syncBreathingDOM();
        }
      }
    }, 1000);
    syncBreathingDOM();
  }

  function setBreathingMode(modeId) {
    const cfg = getBreathingConfig();
    if (!cfg.modes.some((m) => m.id === modeId)) return;
    breathing.modeId = modeId;
    stopBreathing(true);
  }

  function renderBreathingWidget(ex) {
    const cfg = ex.breathingConfig || getBreathingConfig();
    const mode = cfg.modes.find((m) => m.id === breathing.modeId) || cfg.modes[0];
    return `
      <div class="breathing-widget" id="breathing-widget" aria-label="90/90 腹式呼吸視覺節拍器">
        <div class="breathing-modes" role="group" aria-label="呼吸節奏模式">
          ${cfg.modes
            .map(
              (m) => `
              <button type="button" class="breathing-mode-btn ${m.id === mode.id ? 'active' : ''}" data-breath-mode="${escapeHTML(m.id)}">
                ${escapeHTML(m.label)}
              </button>`
            )
            .join('')}
        </div>

        <div class="breathing-ring-wrap">
          <div class="breathing-orb idle" id="breathing-orb" style="--breath-duration:${mode.inhale}s;"></div>
          <div class="breathing-orb-core">
            <span class="breathing-phase-text" id="breathing-phase-text">準備</span>
            <span class="breathing-count-text" id="breathing-count-text">—</span>
          </div>
        </div>

        <span class="breathing-round-pill" id="breathing-round-pill">第 ${breathing.round} / ${mode.rounds} 輪</span>
        <p class="breathing-guide-hint" id="breathing-guide-hint">跟隨圓球柔和擴縮：鼻吸 ${mode.inhale} 秒、嘴長吐 ${mode.exhale} 秒（輕柔雙音提示）</p>

        <div class="breathing-controls">
          <button type="button" class="btn-sm primary" id="breathing-toggle-btn">${breathing.intervalId ? '暫停' : '開始呼吸'}</button>
          <button type="button" class="btn-sm" id="breathing-reset-btn">重設</button>
        </div>
      </div>
    `;
  }

  // ---------- Video Rendering (UI-5: Semantic Tabs + IG Anti-Scroll-Trap) ----------
  function getVideoTabLabel(v, i) {
    const shortRaw = v.shortLabel || (v.title ? v.title.slice(0, 6) : `影片${i + 1}`);
    const shortText = escapeHTML(shortRaw);
    if (v.isUserCustom) return `★ 自訂｜${shortText}`;
    if (v.instagramId) return `★ IG｜${shortText}`;
    if (v.youtubeId) return `▶ YT｜${shortText}`;
    return `↗ 連結｜${shortText}`;
  }

  function renderVideoStage(ownerId, videos, vIdx) {
    const video = videos[vIdx];
    if (!video) return '';

    const loadKey = `${ownerId}:${vIdx}`;
    const isLoaded = Boolean(loadedVideos[loadKey]);

    if (video.youtubeId) {
      const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(video.youtubeId)}`;
      const embedUrl = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?autoplay=1&rel=0`;
      const thumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(video.youtubeId)}/hqdefault.jpg`;

      return `
        <div class="video-stage">
          ${
            isLoaded
              ? `<iframe src="${embedUrl}" title="${escapeHTML(video.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`
              : `<button type="button" class="video-poster" data-load-video="${escapeHTML(loadKey)}" aria-label="播放影片：${escapeHTML(video.title)}">
                  <img src="${thumbUrl}" alt="${escapeHTML(video.title)}" loading="lazy" />
                  <span class="video-play-circle" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                  </span>
                </button>`
          }
        </div>
        <div class="video-meta-bar">
          <div class="video-title-text">
            <span class="video-tag ${video.isUserCustom ? 'is-custom' : ''}">${escapeHTML(video.tag || '教學影片')}</span>
            <span>${escapeHTML(video.title)}${video.channel ? ` · ${escapeHTML(video.channel)}` : ''}</span>
          </div>
          <a class="video-ext-link" href="${watchUrl}" target="_blank" rel="noopener noreferrer">YouTube 開啟 ↗</a>
        </div>
      `;
    }

    if (video.instagramId) {
      const reelUrl = isSafeHttpUrl(video.url)
        ? video.url.trim()
        : `https://www.instagram.com/reel/${encodeURIComponent(video.instagramId)}/`;
      const embedUrl = `https://www.instagram.com/reel/${encodeURIComponent(video.instagramId)}/embed/`;

      if (isLoaded) {
        return `
          <div class="reel-toolbar">
            <span class="reel-toolbar-title">${escapeHTML(video.channel || video.shortLabel || video.title)}</span>
            <div class="reel-toolbar-actions">
              <button type="button" class="reel-toolbar-btn" data-close-reel="${escapeHTML(loadKey)}">收起播放器</button>
              <a class="reel-toolbar-btn" href="${escapeHTML(reelUrl)}" target="_blank" rel="noopener noreferrer">在 IG 開啟 ↗</a>
            </div>
          </div>
          <div class="video-stage is-reel-loaded">
            <iframe src="${embedUrl}" title="${escapeHTML(video.title)}" allowtransparency="true" allowfullscreen scrolling="no"></iframe>
          </div>
        `;
      }

      // Unloaded IG Reel: concise preview card with NO duplicate .video-meta-bar below
      return `
        <div class="video-stage is-reel-card">
          <div class="reel-preview-card">
            <div class="reel-badge-row">
              <span class="reel-pill">${video.isUserCustom ? '★ 自訂影片 · IG Reel' : '★ IG Reel'}</span>
              ${video.channel ? `<span class="reel-creator">${escapeHTML(video.channel)}</span>` : ''}
            </div>
            <h4 class="reel-title">${escapeHTML(video.title)}</h4>
            ${video.summary ? `<p class="reel-summary">${escapeHTML(video.summary)}</p>` : ''}
            <div class="reel-actions">
              <button type="button" class="btn-sm primary" data-load-video="${escapeHTML(loadKey)}">▶ 在此嵌入播放</button>
              <a class="btn-sm reel-ext-btn" href="${escapeHTML(reelUrl)}" target="_blank" rel="noopener noreferrer">在 Instagram 開啟 ↗</a>
            </div>
          </div>
        </div>
      `;
    }

    const safeUrl = sanitizeUrl(video.url);
    const isDirectVideo = safeUrl !== '#' && /\.(mp4|webm|mov)(\?|$)/i.test(safeUrl);
    return `
      <div class="video-stage">
        ${
          isDirectVideo
            ? `<video controls playsinline preload="metadata" src="${escapeHTML(safeUrl)}"></video>`
            : `<div class="video-external-card">
                <strong>${escapeHTML(video.title)}</strong>
                <span style="font-size:0.84rem;opacity:0.8;">點擊下方按鈕開啟外部影片教學</span>
                <a class="btn-sm primary" href="${escapeHTML(safeUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">開啟教學影片 ↗</a>
              </div>`
        }
      </div>
      <div class="video-meta-bar">
        <div class="video-title-text">
          <span class="video-tag ${video.isUserCustom ? 'is-custom' : ''}">${escapeHTML(video.tag || '自訂影片')}</span>
          <span>${escapeHTML(video.title)}</span>
        </div>
        <a class="video-ext-link" href="${escapeHTML(safeUrl)}" target="_blank" rel="noopener noreferrer">開啟連結 ↗</a>
      </div>
    `;
  }

  function renderVideoSectionInner(ownerId, videos, vIdx, sectionTitle = null) {
    const safeIdx = vIdx >= 0 && vIdx < videos.length ? vIdx : 0;
    const headerLabel = sectionTitle || `動作教學影片（共 ${videos.length} 支）`;
    const videoTabsHtml =
      videos.length > 1
        ? `<div class="video-tabs" role="tablist" aria-label="教學影片切換">
            ${videos
              .map(
                (v, i) => `
                <button type="button" class="video-tab-btn ${i === safeIdx ? 'active' : ''}" role="tab" aria-selected="${String(i === safeIdx)}" data-switch-video="${escapeHTML(ownerId)}" data-video-idx="${i}">
                  ${getVideoTabLabel(v, i)}
                </button>`
              )
              .join('')}
          </div>`
        : '';

    return `
      <div class="video-header-row">
        <span class="video-section-label">${escapeHTML(headerLabel)}</span>
        ${videoTabsHtml}
      </div>
      ${renderVideoStage(ownerId, videos, safeIdx)}
    `;
  }

  function refreshVideoSectionDOM(ownerId) {
    const section = document.querySelector(`[data-video-section="${ownerId}"]`);
    if (!section) return;
    if (ownerId === 'micro-reset') {
      const mrVideos = DATA.routines.daytime.microReset.videos || [];
      const vIdx = activeVideoIndex['micro-reset'] || 0;
      section.innerHTML = renderVideoSectionInner('micro-reset', mrVideos, vIdx, '站姿靠牆歸位與靠牆天使示範');
      return;
    }
    const found = findExercise(ownerId);
    if (!found) return;
    const videos = getEffectiveVideos(found.ex);
    const vIdx = activeVideoIndex[ownerId] || 0;
    section.innerHTML = renderVideoSectionInner(ownerId, videos, vIdx);
  }

  // ---------- Custom Settings Helpers (CU-3) ----------
  function renderCustomNoteHTML(exId) {
    const note = getCustomNote(exId);
    if (!note) return '';
    return `
      <div class="custom-note-box">
        <div><strong>我的筆記：</strong>${escapeHTML(note)}</div>
      </div>
    `;
  }

  function renderCustomVideoListHTML(exId) {
    const list = getCustomVideos(exId);
    if (!list.length) return '';
    return list
      .map(
        (v) => `
        <div class="custom-video-item">
          <div class="custom-video-meta">
            <span class="custom-video-title">${escapeHTML(v.title)}</span>
            <span class="custom-video-url">${escapeHTML(v.url)}</span>
          </div>
          <button type="button" class="custom-del-btn" data-delete-custom-video="${escapeHTML(exId)}" data-video-id="${escapeHTML(v.id)}" aria-label="刪除此自訂影片">刪除</button>
        </div>
      `
      )
      .join('');
  }

  function clearLoadedVideoKeysForOwner(ownerId) {
    const prefix = `${ownerId}:`;
    Object.keys(loadedVideos).forEach((k) => {
      if (k.startsWith(prefix)) delete loadedVideos[k];
    });
  }

  // ---------- Render Routine View ----------
  function renderRoutine(routineId) {
    const routine = DATA.routines[routineId];
    const doneList = getDayDoneList(routineId);
    const total = routine.exercises.length;
    const doneCount = routine.exercises.filter((ex) => doneList.includes(ex.id)).length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    const sleepPillsHtml =
      routineId === 'bedtime'
        ? `<div class="sleep-pills-row" aria-label="護腰睡姿建議">
            <span class="sleep-pill">仰睡 · 膝下墊枕</span>
            <span class="sleep-pill">側睡 · 雙膝夾枕</span>
            <span class="sleep-pill">避免趴睡壓迫腰椎</span>
          </div>`
        : '';

    const allExpanded = routine.exercises.every((ex) => Boolean(expandedCards[ex.id]));

    const jumpStripHtml = `
      <div class="jump-strip-wrap">
        <nav class="jump-strip" aria-label="動作快速跳轉">
          <button type="button" class="jump-chip toggle-all-chip" data-toggle-all="${escapeHTML(routineId)}">
            <span>${allExpanded ? '▲ 全部收起' : '▼ 展開全部'}</span>
          </button>
          ${routine.exercises
            .map((ex) => {
              const isDone = doneList.includes(ex.id);
              const shortName = getShortExerciseName(ex);
              return `
                <button type="button" class="jump-chip ${isDone ? 'is-done' : ''}" data-jump-to="card-${escapeHTML(ex.id)}">
                  <span class="jump-num">${isDone ? '✓' : `#${ex.order}`}</span>
                  <span>${escapeHTML(shortName)}</span>
                </button>`;
            })
            .join('')}
        </nav>
      </div>
    `;

    let microHtml = '';
    if (routine.microReset) {
      const mCount = getTodayMicroCount();
      const mrTimerId = 'micro-reset';
      const mrState = timers[mrTimerId];
      const mrPhase = mrState ? mrState.phase : 'idle';
      const mrRem = mrState ? mrState.remaining : routine.microReset.timerSeconds;
      const mrIsPrep = mrPhase === 'prep';
      const mrIsRunning = mrPhase === 'running';
      const mrIsFinal = mrIsRunning && mrRem >= 1 && mrRem <= 5;
      const mrPct = mrIsPrep ? getPrepPct(mrState) : getTimerPct(mrState);
      const mrLabelText = mrIsPrep ? '準備緩衝' : '單側伸展計時';
      const mrClockText = mrIsPrep ? `準備 ${mrState.prepRemaining}s` : formatTime(mrRem);
      const mrBtnText =
        mrIsPrep || mrIsRunning
          ? '暫停'
          : mrRem === 0
            ? '重來'
            : mrState && mrRem < mrState.initial
              ? '繼續'
              : '開始計時';
      const mrClockCls = mrIsPrep
        ? 'prep'
        : mrIsRunning
          ? `running${mrIsFinal ? ' final-countdown' : ''}`
          : '';
      const mrVideos = routine.microReset.videos || [];
      const mrVIdx = activeVideoIndex['micro-reset'] || 0;
      const mrVideoHtml = mrVideos.length
        ? `<div class="video-section" data-video-section="micro-reset" style="margin-top:12px;">
            ${renderVideoSectionInner('micro-reset', mrVideos, mrVIdx, '站姿靠牆歸位與靠牆天使示範')}
          </div>`
        : '';

      microHtml = `
        <section class="micro-reset-card" aria-label="久坐 2 分鐘微重設">
          <div class="micro-reset-header">
            <div class="micro-reset-title">
              <h3>${escapeHTML(routine.microReset.title)}</h3>
              <p>${escapeHTML(routine.microReset.subtitle)}</p>
            </div>
            <div class="micro-dots" role="group" aria-label="今日微重設次數">
              ${[1, 2, 3]
                .map(
                  (n) => `
                  <button type="button" class="micro-dot-btn ${mCount >= n ? 'done' : ''}" data-micro-dot="${n}" aria-label="完成第 ${n} 次久坐微重設">
                    ${mCount >= n ? '✓' : n}
                  </button>`
                )
                .join('')}
            </div>
          </div>
          <div class="timer-bar micro-timer-bar ${mrIsPrep || mrIsRunning ? `is-active${mrIsPrep ? ' is-prep' : ''}${mrIsFinal ? ' is-final' : ''}` : ''}">
            <div class="timer-readout">
              <span class="timer-label ${mrIsPrep ? 'is-prep' : ''}" data-timer-label="${mrTimerId}" data-default-label="單側伸展計時">${mrLabelText}</span>
              <span class="timer-clock ${mrClockCls}" data-timer-clock="${mrTimerId}">${mrClockText}</span>
            </div>
            <div class="timer-controls">
              <button type="button" class="btn-sm primary" data-timer-toggle="${mrTimerId}" data-timer-default="${routine.microReset.timerSeconds}">${mrBtnText}</button>
              <button type="button" class="btn-sm" data-timer-reset="${mrTimerId}" data-timer-default="${routine.microReset.timerSeconds}">重設</button>
            </div>
            <div class="timer-progress-line ${mrIsPrep ? 'is-prep' : ''}${mrIsFinal ? ' is-final' : ''}" data-timer-progress="${mrTimerId}" style="width:${mrPct}%"></div>
          </div>
          <button type="button" class="collapse-icon-btn micro-toggle-btn ${microDetailsOpen ? 'is-collapse-state' : 'is-expand-cta'}" id="toggle-micro-details" aria-expanded="${String(microDetailsOpen)}">
            <span class="collapse-btn-text">${microDetailsOpen ? '收起步驟與示範影片' : '展開辦公室 4 步驟與靠牆示範影片'}</span>
            <svg class="collapse-chevron" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="5 8 10 13 15 8"></polyline>
            </svg>
          </button>
          <div class="micro-reset-details ${microDetailsOpen ? '' : 'hidden'}" id="micro-reset-details">
            ${
              routine.microReset.image
                ? `<figure class="ex-figure-card">
                    <button type="button" class="ex-figure-btn" data-preview-img="${escapeHTML(routine.microReset.image)}" data-preview-title="靠牆站姿重心後移歸位" data-preview-sub="久坐 2 分鐘微重設 · 站姿歸位示範" aria-label="放大檢視靠牆站姿重心後移歸位示意圖">
                      <img src="${escapeHTML(routine.microReset.image)}" alt="靠牆站姿重心後移歸位示意圖" loading="lazy" />
                      <span class="figure-zoom-hint">⤢ 點擊放大</span>
                    </button>
                    <figcaption class="muscle-legend">
                      <span class="legend-item"><span class="legend-dot stretch"></span>珊瑚橘：伸展放鬆肌群</span>
                      <span class="legend-item"><span class="legend-dot active"></span>鼠尾草綠：發力穩定肌群</span>
                    </figcaption>
                  </figure>`
                : ''
            }
            <ol>${routine.microReset.steps.map((s) => `<li>${escapeHTML(s)}</li>`).join('')}</ol>
            ${mrVideoHtml}
          </div>
        </section>
      `;
    }

    const exercisesHtml = routine.exercises
      .map((ex) => {
        const isDone = doneList.includes(ex.id);
        const isCollapsed = !expandedCards[ex.id];
        const isBreathing = ex.timerMode === 'breathing' && Boolean(ex.breathingConfig);
        const effectiveSec = getEffectiveDuration(ex);
        const videos = getEffectiveVideos(ex);
        const vIdx = activeVideoIndex[ex.id] || 0;
        const timerId = `ex-${ex.id}`;
        const tState = timers[timerId];
        const phase = tState ? tState.phase : 'idle';
        const remaining = tState ? tState.remaining : effectiveSec;
        const isPrep = phase === 'prep';
        const isRunning = phase === 'running';
        const isFinal = isRunning && remaining >= 1 && remaining <= 5;
        const timerPct = isPrep ? getPrepPct(tState) : getTimerPct(tState);
        const timerLabelText = isPrep ? '準備緩衝' : '動作計時';
        const timerClockText = isPrep ? `準備 ${tState.prepRemaining}s` : formatTime(remaining);
        const timerBtnText =
          isPrep || isRunning
            ? '暫停'
            : remaining === 0
              ? '重來'
              : tState && remaining < tState.initial
                ? '繼續'
                : '開始計時';
        const timerClockCls = isPrep
          ? 'prep'
          : isRunning
            ? `running${isFinal ? ' final-countdown' : ''}`
            : '';

        const thumbHtml = ex.image
          ? `<button type="button" class="ex-thumb-btn" data-preview-img="${escapeHTML(ex.image)}" data-preview-title="${escapeHTML(ex.name)}" data-preview-sub="目標：${escapeHTML(ex.target)}" aria-label="放大檢視 ${escapeHTML(ex.name)} 動作示意圖">
              <img src="${escapeHTML(ex.image)}" alt="${escapeHTML(ex.name)} 動作示意圖" loading="lazy" />
              <span class="thumb-zoom-badge" aria-hidden="true">⤢</span>
            </button>`
          : ex.svgIcon
            ? `<button type="button" class="ex-svg-thumb" data-preview-svg="${escapeHTML(ex.svgIcon)}" data-preview-title="${escapeHTML(ex.name)}" data-preview-sub="${escapeHTML(ex.category)} · ${escapeHTML(ex.target)}" aria-label="放大檢視 ${escapeHTML(ex.name)} 姿勢示意徽章" style="cursor:zoom-in;">
                ${getPoseSvg(ex.svgIcon)}
              </button>`
            : '';

        const figureHtml = ex.image
          ? `<figure class="ex-figure-card">
              <button type="button" class="ex-figure-btn" data-preview-img="${escapeHTML(ex.image)}" data-preview-title="${escapeHTML(ex.name)}" data-preview-sub="目標：${escapeHTML(ex.target)}" aria-label="放大檢視 ${escapeHTML(ex.name)} 動作示意圖">
                <img src="${escapeHTML(ex.image)}" alt="${escapeHTML(ex.name)} 動作示意圖" loading="lazy" />
                <span class="figure-zoom-hint">⤢ 點擊放大</span>
              </button>
              <figcaption class="muscle-legend">
                <span class="legend-item"><span class="legend-dot stretch"></span>珊瑚橘：伸展放鬆肌群</span>
                <span class="legend-item"><span class="legend-dot active"></span>鼠尾草綠：發力穩定肌群</span>
              </figcaption>
            </figure>`
          : ex.svgIcon
            ? `<button type="button" class="ex-svg-figure" data-preview-svg="${escapeHTML(ex.svgIcon)}" data-preview-title="${escapeHTML(ex.name)}" data-preview-sub="${escapeHTML(ex.category)} · ${escapeHTML(ex.target)}" style="width:100%;cursor:zoom-in;font-family:inherit;" aria-label="放大檢視 ${escapeHTML(ex.name)} 姿勢簡圖">
                ${getPoseSvg(ex.svgIcon)}
                <span class="ex-svg-figure-caption">${escapeHTML(ex.category)} · 點擊放大示意</span>
              </button>`
            : '';

        const timerBarHtml = isBreathing
          ? `<div class="timer-bar">
              <div class="timer-readout">
                <span class="timer-label" data-breath-summary-label="${escapeHTML(ex.id)}">呼吸節拍器 · ${escapeHTML(getActiveBreathMode().label)}</span>
                <span class="timer-clock" data-breath-summary-clock="${escapeHTML(ex.id)}">${escapeHTML(
                  `${getActiveBreathMode().inhale}-${getActiveBreathMode().exhale} 呼吸`
                )}</span>
              </div>
              <div class="timer-controls">
                <button type="button" class="btn-sm primary" data-breath-summary-btn="${escapeHTML(ex.id)}" data-start-breath-expand="${escapeHTML(ex.id)}">開始呼吸</button>
              </div>
            </div>`
          : `<div class="timer-bar ${isPrep || isRunning ? `is-active${isPrep ? ' is-prep' : ''}${isFinal ? ' is-final' : ''}` : ''}">
              <div class="timer-readout">
                <span class="timer-label ${isPrep ? 'is-prep' : ''}" data-timer-label="${timerId}" data-default-label="動作計時">${timerLabelText}</span>
                <span class="timer-clock ${timerClockCls}" data-timer-clock="${timerId}">${timerClockText}</span>
              </div>
              <div class="timer-controls">
                <button type="button" class="btn-sm primary" data-timer-toggle="${timerId}" data-timer-default="${effectiveSec}">
                  ${timerBtnText}
                </button>
                <button type="button" class="btn-sm" data-timer-add="${timerId}" data-timer-default="${effectiveSec}">+15s</button>
                <button type="button" class="btn-sm" data-timer-reset="${timerId}" data-timer-default="${effectiveSec}">重設</button>
              </div>
              <div class="timer-progress-line ${isPrep ? 'is-prep' : ''}${isFinal ? ' is-final' : ''}" data-timer-progress="${timerId}" style="width:${timerPct}%"></div>
            </div>`;

        const customNoteVal = getCustomNote(ex.id);
        const customSettingsHtml = `
          <details class="custom-settings">
            <summary class="custom-settings-toggle">
              <span>個人化設定（預設秒數、筆記、自訂影片）</span>
              <svg class="custom-settings-chevron" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="5 8 10 13 15 8"></polyline>
              </svg>
            </summary>
            <div class="custom-settings-body">
              ${
                !isBreathing
                  ? `<div class="custom-field-group">
                      <label class="custom-field-label" for="dur-input-${escapeHTML(ex.id)}">個人預設秒數（10–300 秒，目前 ${effectiveSec}s）</label>
                      <div class="custom-field-row">
                        <input id="dur-input-${escapeHTML(ex.id)}" class="custom-input" type="number" min="10" max="300" step="5" value="${effectiveSec}" />
                        <button type="button" class="btn-sm primary" data-save-duration="${escapeHTML(ex.id)}">儲存秒數</button>
                      </div>
                    </div>`
                  : ''
              }
              <div class="custom-field-group">
                <label class="custom-field-label" for="note-input-${escapeHTML(ex.id)}">個人動作備忘錄</label>
                <div class="custom-field-row">
                  <input id="note-input-${escapeHTML(ex.id)}" class="custom-input" type="text" maxlength="300" placeholder="例如：右膝下方墊厚毛巾更舒服…" value="${escapeHTML(customNoteVal)}" />
                  <button type="button" class="btn-sm primary" data-save-note="${escapeHTML(ex.id)}">儲存筆記</button>
                </div>
              </div>
              <div class="custom-field-group">
                <span class="custom-field-label">新增自訂教學影片（支援 YouTube / IG Reel / https 連結）</span>
                <div class="custom-video-form">
                  <input id="vid-title-${escapeHTML(ex.id)}" class="custom-input" type="text" maxlength="60" placeholder="標題（選填）" />
                  <input id="vid-url-${escapeHTML(ex.id)}" class="custom-input" type="url" placeholder="https://youtu.be/... 或 IG Reel" />
                  <button type="button" class="btn-sm primary" data-add-custom-video="${escapeHTML(ex.id)}">新增</button>
                </div>
                <div class="custom-video-list" data-custom-video-list="${escapeHTML(ex.id)}">
                  ${renderCustomVideoListHTML(ex.id)}
                </div>
              </div>
            </div>
          </details>
        `;

        return `
          <article class="exercise-card ${isDone ? 'completed' : ''} ${isCollapsed ? 'is-collapsed' : ''}" id="card-${escapeHTML(ex.id)}">
            <div class="ex-header">
              <div class="ex-title-row">
                <div class="ex-title-group" data-toggle-collapse="${escapeHTML(ex.id)}">
                  <div class="ex-num">${ex.order}</div>
                  <div class="ex-names">
                    <h3>${escapeHTML(ex.name)}</h3>
                    <div class="ex-en">${escapeHTML(ex.enName)}</div>
                    <div class="ex-meta">
                      <span class="meta-chip dosage">${escapeHTML(ex.dosage)}</span>
                      <span class="meta-chip">${escapeHTML(ex.category)}</span>
                      <span class="meta-chip">目標：${escapeHTML(ex.target)}</span>
                    </div>
                  </div>
                </div>
                ${thumbHtml}
              </div>
              <div class="ex-header-actions">
                <button type="button" class="complete-btn ${isDone ? 'is-done' : ''}" data-toggle-done="${escapeHTML(ex.id)}" data-routine="${escapeHTML(routineId)}">
                  <span>${isDone ? '✓ 已完成' : '標記完成'}</span>
                </button>
                <button type="button" class="collapse-icon-btn ${isCollapsed ? 'is-expand-cta' : 'is-collapse-state'}" data-toggle-collapse="${escapeHTML(ex.id)}" aria-expanded="${String(!isCollapsed)}" aria-label="${isCollapsed ? '展開動作步驟與教學影片' : '收起動作步驟與教學影片'}" title="${isCollapsed ? '展開詳情' : '收起卡片'}">
                  <span class="collapse-btn-text">${isCollapsed ? '展開詳情' : '收起'}</span>
                  <svg class="collapse-chevron" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="5 8 10 13 15 8"></polyline>
                  </svg>
                </button>
              </div>
            </div>

            ${timerBarHtml}

            <div class="ex-body-wrap">
              <div class="ex-body-inner">
                <div class="ex-body">
                  <div class="ex-body-grid">
                    <div class="ex-body-left">
                      ${isBreathing ? renderBreathingWidget(ex) : ''}
                      <div class="back-care-box">
                        <strong>護腰提醒：</strong>${escapeHTML(ex.backCareNote)}
                      </div>
                      <div class="custom-note-slot" data-custom-note-slot="${escapeHTML(ex.id)}">
                        ${renderCustomNoteHTML(ex.id)}
                      </div>
                      <ol class="ex-steps">
                        ${ex.steps.map((step) => `<li>${escapeHTML(step)}</li>`).join('')}
                      </ol>
                      ${customSettingsHtml}
                    </div>
                    <div class="ex-body-right">
                      ${figureHtml}
                      <div class="video-section" data-video-section="${escapeHTML(ex.id)}">
                        ${renderVideoSectionInner(ex.id, videos, vIdx)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    return `
      <section class="routine-hero">
        <div class="hero-top">
          <div>
            <span class="hero-kicker">${escapeHTML(routine.badge)} · ${escapeHTML(routine.duration)}</span>
            <h2>${escapeHTML(routine.title)}</h2>
            <p class="hero-sub">${escapeHTML(routine.subtitle)}</p>
          </div>
          <div class="progress-pill">
            <span class="progress-num">${doneCount} / ${total}</span>
            <span class="progress-label">今日完成</span>
          </div>
        </div>
        <div class="progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
        <p class="surface-tip">${escapeHTML(routine.surfaceTip)}</p>
        ${sleepPillsHtml}
        <div id="completion-banner-slot">${renderCompletionBannerHTML(routineId, doneCount, total)}</div>
      </section>
      ${jumpStripHtml}
      ${microHtml}
      <section class="exercise-list" aria-label="動作列表">
        ${exercisesHtml}
      </section>
    `;
  }

  // ---------- Weekly Stats, Streak & Dual Trend Charts (UI-6 + AD-1) ----------
  function computeWeekMetrics(weekKey) {
    let completedDays = 0;
    const painScores = [];
    DATA.weeklySchedule.forEach((d) => {
      const rec = getWeekDayRecord(weekKey, d.dayKey);
      if (rec.daytime || rec.bedtime) completedDays += 1;
      if (typeof rec.pain === 'number' && Number.isFinite(rec.pain)) {
        painScores.push(rec.pain);
      }
    });
    const avgPain = painScores.length
      ? painScores.reduce((acc, v) => acc + v, 0) / painScores.length
      : null;
    return { completedDays, avgPain, painCount: painScores.length };
  }

  function computeStreakDays() {
    const today = new Date();
    let streak = 0;
    for (let i = 0; i < 365; i += 1) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const wk = getIsoWeekKey(d);
      const dayKey = DAY_MAP[d.getDay()];
      const rec = getWeekDayRecord(wk, dayKey);
      const active = Boolean(rec.daytime || rec.bedtime);
      if (active) {
        streak += 1;
      } else if (i === 0) {
        // Allow today to be unlogged without breaking yesterday's active streak
        continue;
      } else {
        break;
      }
    }
    return streak;
  }

  function renderWeeklyDailyTrendSVG(weekKey) {
    const scores = DATA.weeklySchedule.map((d) => {
      const rec = getWeekDayRecord(weekKey, d.dayKey);
      return typeof rec.pain === 'number' && Number.isFinite(rec.pain) ? rec.pain : null;
    });

    if (scores.every((v) => v === null)) {
      return '<div class="trend-empty">尚未記錄本週下背痠痛分數，點選下方 0–10 按鈕即可繪製趨勢。</div>';
    }

    const w = 360;
    const h = 138;
    const padL = 28;
    const padR = 14;
    const padT = 14;
    const padB = 24;
    const chartW = w - padL - padR;
    const chartH = h - padT - padB;
    const stepX = chartW / 6;

    const yForVal = (val) => padT + ((10 - val) / 10) * chartH;

    // 3 soft horizontal severity bands: 7-10 high, 4-6 mid, 0-3 low
    const bands = `
      <rect x="${padL}" y="${yForVal(10)}" width="${chartW}" height="${yForVal(6.5) - yForVal(10)}" fill="var(--sev-high-bg)" opacity="0.65" />
      <rect x="${padL}" y="${yForVal(6.5)}" width="${chartW}" height="${yForVal(3.5) - yForVal(6.5)}" fill="var(--sev-mid-bg)" opacity="0.65" />
      <rect x="${padL}" y="${yForVal(3.5)}" width="${chartW}" height="${yForVal(0) - yForVal(3.5)}" fill="var(--sev-low-bg)" opacity="0.7" />
    `;

    const axisLabels = [10, 6, 3, 0]
      .map(
        (v) => `
        <line x1="${padL}" y1="${yForVal(v)}" x2="${w - padR}" y2="${yForVal(v)}" stroke="var(--border-strong)" stroke-width="0.8" stroke-dasharray="${v === 0 ? '' : '3 3'}" opacity="0.7" />
        <text x="${padL - 5}" y="${yForVal(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink-muted)">${v}</text>
      `
      )
      .join('');

    const pts = [];
    scores.forEach((val, i) => {
      if (val !== null) {
        pts.push({ x: padL + i * stepX, y: yForVal(val), val });
      }
    });

    const areaPath =
      pts.length > 1
        ? `<path d="M ${pts[0].x} ${yForVal(0)} ${pts.map((p) => `L ${p.x} ${p.y}`).join(' ')} L ${pts[pts.length - 1].x} ${yForVal(0)} Z" fill="url(#pain-area-grad)" />`
        : '';

    const polyline =
      pts.length > 1
        ? `<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((p) => `${p.x},${p.y}`).join(' ')}" />`
        : '';

    const nodes = scores
      .map((val, i) => {
        const x = padL + i * stepX;
        const label = DATA.weeklySchedule[i].label.replace('週', '');
        if (val === null) {
          return `<text x="${x}" y="${h - 5}" text-anchor="middle" font-size="11.5" fill="var(--ink-muted)">${label}</text>`;
        }
        const y = yForVal(val);
        const dotColor =
          val <= 3 ? 'var(--sev-low-ink)' : val <= 6 ? 'var(--sev-mid-ink)' : 'var(--sev-high-ink)';
        const textY = y < padT + 14 ? y + 16 : y - 9;
        return `
          <circle cx="${x}" cy="${y}" r="4.8" fill="${dotColor}" stroke="var(--surface)" stroke-width="1.6" />
          <text x="${x}" y="${textY}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${val}</text>
          <text x="${x}" y="${h - 5}" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--ink-secondary)">${label}</text>
        `;
      })
      .join('');

    return `
      <svg class="trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="本週下背痠痛分數趨勢圖">
        <defs>
          <linearGradient id="pain-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.28" />
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        ${bands}
        ${axisLabels}
        ${areaPath}
        ${polyline}
        ${nodes}
      </svg>
    `;
  }

  function renderEightWeekTrendSVG(anchorWeekKey) {
    const weeks = [];
    for (let i = -7; i <= 0; i += 1) {
      const wk = shiftIsoWeekKey(anchorWeekKey, i);
      const metrics = computeWeekMetrics(wk);
      weeks.push({
        weekKey: wk,
        shortLabel: wk.split('-')[1] || wk,
        completedDays: metrics.completedDays,
        avgPain: metrics.avgPain
      });
    }

    const hasAnyData = weeks.some((wk) => wk.completedDays > 0 || wk.avgPain !== null);
    if (!hasAnyData) {
      return '<div class="trend-empty">近 8 週尚無紀錄，完成每日課表並記錄腰痠後將顯示運動×腰痠關聯趨勢。</div>';
    }

    const w = 360;
    const h = 138;
    const padL = 26;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const chartW = w - padL - padR;
    const chartH = h - padT - padB;
    const slotW = chartW / 8;

    const yPain = (val) => padT + ((10 - val) / 10) * chartH;
    const yDays = (d) => padT + ((7 - d) / 7) * chartH;

    const guide = `
      <line x1="${padL}" y1="${yPain(10)}" x2="${w - padR}" y2="${yPain(10)}" stroke="var(--border-strong)" stroke-width="0.7" stroke-dasharray="3 3" />
      <line x1="${padL}" y1="${yPain(5)}" x2="${w - padR}" y2="${yPain(5)}" stroke="var(--border-strong)" stroke-width="0.7" stroke-dasharray="3 3" />
      <line x1="${padL}" y1="${yPain(0)}" x2="${w - padR}" y2="${yPain(0)}" stroke="var(--border-strong)" stroke-width="0.9" />
      <text x="${padL - 5}" y="${yPain(10) + 4}" text-anchor="end" font-size="10.5" fill="var(--ink-muted)">10</text>
      <text x="${padL - 5}" y="${yPain(5) + 4}" text-anchor="end" font-size="10.5" fill="var(--ink-muted)">5</text>
      <text x="${padL - 5}" y="${yPain(0) + 4}" text-anchor="end" font-size="10.5" fill="var(--ink-muted)">0</text>
    `;

    const bars = weeks
      .map((wk, idx) => {
        const cx = padL + idx * slotW + slotW / 2;
        const barW = Math.min(20, slotW * 0.56);
        const top = yDays(wk.completedDays);
        const barH = Math.max(0, yPain(0) - top);
        return `
          <rect x="${cx - barW / 2}" y="${top}" width="${barW}" height="${barH}" rx="4" fill="var(--accent)" opacity="${wk.weekKey === anchorWeekKey ? '0.38' : '0.22'}" />
          <text x="${cx}" y="${h - 6}" text-anchor="middle" font-size="10.5" font-weight="${wk.weekKey === anchorWeekKey ? '700' : '500'}" fill="${wk.weekKey === anchorWeekKey ? 'var(--ink)' : 'var(--ink-muted)'}">${escapeHTML(wk.shortLabel)}</text>
        `;
      })
      .join('');

    const painPts = [];
    weeks.forEach((wk, idx) => {
      if (wk.avgPain !== null) {
        painPts.push({
          x: padL + idx * slotW + slotW / 2,
          y: yPain(wk.avgPain),
          val: wk.avgPain
        });
      }
    });

    const line =
      painPts.length > 1
        ? `<polyline fill="none" stroke="var(--care-ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${painPts.map((p) => `${p.x},${p.y}`).join(' ')}" />`
        : '';

    const dots = painPts
      .map((p) => {
        const labelY = p.y < padT + 14 ? p.y + 15 : p.y - 8;
        return `
          <circle cx="${p.x}" cy="${p.y}" r="4.2" fill="var(--care-ink)" stroke="var(--surface)" stroke-width="1.5" />
          <text x="${p.x}" y="${labelY}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--care-ink)">${p.val.toFixed(1)}</text>
        `;
      })
      .join('');

    return `
      <svg class="trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="近 8 週運動天數與平均下背痠痛趨勢圖">
        ${guide}
        ${bars}
        ${line}
        ${dots}
      </svg>
    `;
  }

  function renderWeeklyStatsAndHabitDOM() {
    const currentWeekKey = getIsoWeekKey(new Date());
    const todayDayKey = getTodayDayKey();
    const isCurrentWeek = selectedWeekKey === currentWeekKey;
    const prevWeekKey = shiftIsoWeekKey(selectedWeekKey, -1);

    const cur = computeWeekMetrics(selectedWeekKey);
    const prev = computeWeekMetrics(prevWeekKey);
    const streak = computeStreakDays();

    let deltaHtml = '<span class="stat-delta">尚無上週基準</span>';
    if (cur.avgPain !== null && prev.avgPain !== null) {
      const diff = cur.avgPain - prev.avgPain;
      const absStr = Math.abs(diff).toFixed(1);
      if (diff < -0.05) {
        deltaHtml = `<span class="stat-delta is-good">較上週 ↓ ${absStr}</span>`;
      } else if (diff > 0.05) {
        deltaHtml = `<span class="stat-delta is-warn">較上週 ↑ ${absStr}</span>`;
      } else {
        deltaHtml = '<span class="stat-delta">與上週持平</span>';
      }
    } else if (cur.avgPain !== null) {
      deltaHtml = `<span class="stat-delta">已記 ${cur.painCount} 天</span>`;
    }

    const statsEl = document.getElementById('streak-stats-grid');
    if (statsEl) {
      statsEl.innerHTML = `
        <div class="stat-card">
          <span class="stat-value">${streak} 天</span>
          <span class="stat-label">連續護腰</span>
          <span class="stat-delta">${streak > 0 ? '持續穩定累積' : '今日開始累積'}</span>
        </div>
        <div class="stat-card">
          <span class="stat-value">${cur.completedDays} / 7</span>
          <span class="stat-label">本週運動天數</span>
          <span class="stat-delta">${cur.completedDays >= 5 ? '表現超棒' : '目標 4–7 天'}</span>
        </div>
        <div class="stat-card">
          <span class="stat-value">${cur.avgPain !== null ? cur.avgPain.toFixed(1) : '—'}</span>
          <span class="stat-label">平均腰痠</span>
          ${deltaHtml}
        </div>
      `;
    }

    const matrixEl = document.getElementById('habit-matrix');
    if (matrixEl) {
      matrixEl.innerHTML = `
        <div class="habit-matrix-title">本週 4 大習慣達成矩陣（一～日）</div>
        ${HABIT_FIELDS.map((h) => {
          let doneTotal = 0;
          const dots = DATA.weeklySchedule
            .map((d) => {
              const rec = getWeekDayRecord(selectedWeekKey, d.dayKey);
              const done = Boolean(rec[h.field]);
              if (done) doneTotal += 1;
              const todayCls = isCurrentWeek && d.dayKey === todayDayKey ? ' is-today' : '';
              return `<span class="habit-dot${done ? ' done' : ''}${todayCls}" title="${d.label}：${done ? '已完成' : '未完成'}"></span>`;
            })
            .join('');
          return `
            <div class="habit-row">
              <span class="habit-name">${escapeHTML(h.name)}</span>
              <div class="habit-dots">${dots}</div>
              <span class="habit-count">${doneTotal}/7</span>
            </div>
          `;
        }).join('')}
      `;
    }

    const trendBox = document.getElementById('weekly-trend-container');
    if (trendBox) {
      trendBox.innerHTML =
        trendMode === '8w'
          ? renderEightWeekTrendSVG(selectedWeekKey)
          : renderWeeklyDailyTrendSVG(selectedWeekKey);
    }

    const trendCaption = document.getElementById('trend-caption');
    if (trendCaption) {
      trendCaption.innerHTML =
        trendMode === '8w'
          ? '<span>柱狀：各週運動天數（0–7）</span><span>折線：各週平均腰痠（0–10）</span>'
          : '<span>色帶：0–3 舒緩 · 4–6 注意 · 7–10 偏高</span><span>點擊下方數字即更新</span>';
    }

    // Update jump pill done indicators
    DATA.weeklySchedule.forEach((d) => {
      const rec = getWeekDayRecord(selectedWeekKey, d.dayKey);
      const hasDone = Boolean(rec.daytime || rec.bedtime || rec.microReset || rec.pillow);
      const pill = document.querySelector(`.day-jump-pill[data-select-week-day="${d.dayKey}"]`);
      if (pill) pill.classList.toggle('has-done', hasDone);
    });
  }

  function renderWeekly() {
    const currentWeekKey = getIsoWeekKey(new Date());
    const todayDayKey = getTodayDayKey();
    const isCurrentWeek = selectedWeekKey === currentWeekKey;
    const wkRecord = ensureWeekRecord(selectedWeekKey);
    const notes = wkRecord.notes || { bestExercise: '', nextWeekPlan: '' };

    const dayPillsHtml = DATA.weeklySchedule
      .map((d) => {
        const rec = getWeekDayRecord(selectedWeekKey, d.dayKey);
        const hasDone = Boolean(rec.daytime || rec.bedtime || rec.microReset || rec.pillow);
        const isToday = isCurrentWeek && d.dayKey === todayDayKey;
        const isActive = !showAllWeekDays && selectedWeekDayKey === d.dayKey;
        return `
          <button type="button" class="day-jump-pill ${isToday ? 'is-today' : ''} ${hasDone ? 'has-done' : ''} ${isActive ? 'active' : ''}" data-select-week-day="${d.dayKey}">
            ${escapeHTML(d.label.replace('週', ''))}
          </button>
        `;
      })
      .join('');

    const rowsHtml = DATA.weeklySchedule
      .map((d) => {
        const rec = getWeekDayRecord(selectedWeekKey, d.dayKey);
        const isToday = isCurrentWeek && d.dayKey === todayDayKey;
        const isHidden = !showAllWeekDays && selectedWeekDayKey !== d.dayKey;
        const painSet = typeof rec.pain === 'number' && Number.isFinite(rec.pain);
        const painVal = painSet ? rec.pain : null;
        const sevClass = painSet ? getPainSeverityClass(painVal) : '';

        return `
          <article class="day-row-card ${isToday ? 'is-today' : ''} ${isHidden ? 'is-hidden-day' : ''}" data-day-card="${d.dayKey}">
            <div class="day-row-head">
              <div>
                <div class="day-name-wrap">
                  <span class="day-name">${d.label}</span>
                  <span class="day-theme">${escapeHTML(d.theme)}</span>
                  ${isToday ? '<span class="today-badge">今天</span>' : ''}
                </div>
                <div class="day-plan-text">${escapeHTML(d.plan)}</div>
              </div>
            </div>

            <div class="day-checks-grid">
              ${HABIT_FIELDS.map((c) => {
                const checked = Boolean(rec[c.field]);
                return `
                  <label class="check-pill ${checked ? 'checked' : ''}">
                    <input type="checkbox" data-week-day="${d.dayKey}" data-week-field="${c.field}" ${checked ? 'checked' : ''} />
                    <span>${c.checkLabel}</span>
                  </label>
                `;
              }).join('')}
            </div>

            <div class="pain-section">
              <div class="pain-section-head">
                <span>下背痠痛（0 無感 → 10 極度痠痛）</span>
                <div style="display:flex;align-items:center;gap:6px;">
                  <span class="pain-score-val ${sevClass}" data-pain-badge="${d.dayKey}">${painSet ? `${painVal} / 10` : '未紀錄'}</span>
                  <button type="button" class="pain-clear-btn" data-clear-pain="${d.dayKey}" ${painSet ? '' : 'disabled'}>清除</button>
                </div>
              </div>
              <div class="pain-btn-grid" role="group" aria-label="${d.label}下背痠痛 0 至 10 分">
                ${Array.from({ length: 11 }, (_, n) => {
                  const active = painSet && painVal === n;
                  return `<button type="button" class="pain-chip ${getPainSeverityClass(n)} ${active ? 'active' : ''}" data-set-pain="${d.dayKey}" data-pain-val="${n}" aria-pressed="${String(active)}">${n}</button>`;
                }).join('')}
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    const html = `
      <section class="weekly-summary-card">
        <div class="weekly-summary-top">
          <div>
            <h2>每週護腰打卡與痠痛追蹤</h2>
            <p>跨週歷史自動保留，專注紀錄今天並觀察運動與腰痠的長期變化。</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${!isCurrentWeek ? '<button type="button" class="btn-sm primary" id="jump-this-week-btn">回本週</button>' : ''}
            <button type="button" class="btn-sm" id="reset-week-btn">重置此週</button>
          </div>
        </div>

        <div class="week-nav-row" aria-label="切換週次">
          <button type="button" class="week-nav-btn" data-week-shift="-1">◀ 上週</button>
          <div class="week-nav-label">
            <span class="week-nav-title">${escapeHTML(selectedWeekKey)}${isCurrentWeek ? ' · 本週' : ''}</span>
            <span class="week-nav-range">${escapeHTML(formatWeekRange(selectedWeekKey))}</span>
          </div>
          <button type="button" class="week-nav-btn" data-week-shift="1" ${isCurrentWeek ? 'disabled' : ''}>下週 ▶</button>
        </div>

        <div class="streak-stats-grid" id="streak-stats-grid"></div>
        <div class="habit-matrix" id="habit-matrix"></div>

        <div class="trend-box">
          <div class="trend-tabs" role="tablist" aria-label="趨勢圖模式切換">
            <button type="button" class="trend-tab-btn ${trendMode === 'week' ? 'active' : ''}" role="tab" aria-selected="${String(trendMode === 'week')}" data-trend-mode="week">本週每日</button>
            <button type="button" class="trend-tab-btn ${trendMode === '8w' ? 'active' : ''}" role="tab" aria-selected="${String(trendMode === '8w')}" data-trend-mode="8w">近 8 週趨勢</button>
          </div>
          <div class="trend-caption" id="trend-caption"></div>
          <div id="weekly-trend-container"></div>
        </div>
      </section>

      <div class="day-jump-pills" role="group" aria-label="選擇檢視日期">
        ${dayPillsHtml}
        <button type="button" class="day-jump-pill show-all-pill" id="toggle-show-all-days">
          ${showAllWeekDays ? '只看單日' : '展開整週'}
        </button>
      </div>

      <section class="week-day-list ${showAllWeekDays ? 'show-all-days' : ''}" id="week-day-list" aria-label="每週七天打卡列表">
        ${rowsHtml}
      </section>

      <section class="week-notes-card" aria-label="週末檢核筆記">
        <label class="week-notes-label" for="week-note-best">本週最有感動作</label>
        <p class="week-notes-hint">記下哪 1–2 個動作讓腰部最舒緩或臀肌最有感（自動隨 ${escapeHTML(selectedWeekKey)} 儲存）。</p>
        <textarea id="week-note-best" class="week-notes-input" data-week-note="bestExercise" placeholder="例如：睡前 90/90 腹式呼吸搭配雨刷式後隔天起床明顯較不僵硬…">${escapeHTML(notes.bestExercise || '')}</textarea>

        <label class="week-notes-label" for="week-note-plan" style="margin-top:14px;">下週調整備註</label>
        <p class="week-notes-hint">記錄需要調整組數、秒數或久坐提醒頻率的地方。</p>
        <textarea id="week-note-plan" class="week-notes-input" data-week-note="nextWeekPlan" placeholder="例如：上班日下午 3 點加一次靠牆天使微重設…">${escapeHTML(notes.nextWeekPlan || '')}</textarea>
      </section>
    `;

    return html;
  }

  // ---------- Main Render ----------
  function render() {
    if (activeTab === 'daytime' || activeTab === 'bedtime') {
      lastRoutineTheme = activeTab;
    }
    applyTheme();

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const isActive = btn.dataset.tab === activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    const main = document.getElementById('app-main');
    if (!main) return;

    if (activeTab === 'daytime' || activeTab === 'bedtime') {
      main.innerHTML = renderRoutine(activeTab);
      if (activeTab === 'bedtime') syncBreathingDOM();
    } else {
      main.innerHTML = renderWeekly();
      renderWeeklyStatsAndHabitDOM();
    }
  }

  function switchTab(nextTab, opts = {}) {
    if (nextTab === activeTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    stopAllTimers(true);
    stopBreathing(false);
    activeTab = nextTab;
    microDetailsOpen = false;
    if (nextTab === 'daytime' || nextTab === 'bedtime') {
      lastRoutineTheme = nextTab;
      resetExpandedForTab(nextTab);
    }
    if (nextTab === 'weekly' && opts.focusToday) {
      selectedWeekKey = getIsoWeekKey(new Date());
      selectedWeekDayKey = getTodayDayKey();
      showAllWeekDays = false;
    }
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- Lightbox (Image + SVG, with Focus Restoration) ----------
  function openLightbox({ imgSrc = null, svgKey = null, title = '', sub = '' }) {
    const modal = document.getElementById('lightbox-modal');
    const img = document.getElementById('lightbox-img');
    const svgWrap = document.getElementById('lightbox-svg-wrap');
    const legend = document.getElementById('lightbox-legend');
    const titleEl = document.getElementById('lightbox-title');
    const subEl = document.getElementById('lightbox-sub');
    if (!modal || !img || !titleEl || !subEl) return;

    lastLightboxTrigger = document.activeElement;
    titleEl.textContent = title;
    subEl.textContent = sub || '';

    if (imgSrc) {
      img.classList.remove('hidden');
      img.src = imgSrc;
      img.alt = `${title} 動作示意圖`;
      if (svgWrap) {
        svgWrap.classList.add('hidden');
        svgWrap.innerHTML = '';
      }
      if (legend) legend.classList.remove('hidden');
    } else if (svgKey && svgWrap) {
      img.classList.add('hidden');
      img.removeAttribute('src');
      svgWrap.classList.remove('hidden');
      svgWrap.innerHTML = getPoseSvg(svgKey).replace(
        '<svg ',
        '<svg style="width:min(280px,72vw);height:auto;display:block;" '
      );
      if (legend) legend.classList.add('hidden');
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    const closeBtn = modal.querySelector('.lightbox-close-btn');
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    const modal = document.getElementById('lightbox-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    if (!focusModalOpen) {
      document.body.style.overflow = '';
    }
    if (lastLightboxTrigger && typeof lastLightboxTrigger.focus === 'function') {
      lastLightboxTrigger.focus();
    }
    lastLightboxTrigger = null;
  }

  // ---------- Keyboard Accessibility ----------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (focusModalOpen) {
        closeFocusModal(true);
      } else {
        closeLightbox();
      }
    }
  });

  // ---------- Event Delegation ----------
  document.addEventListener('click', (e) => {
    // Lightbox image preview
    const previewImgBtn = e.target.closest('[data-preview-img]');
    if (previewImgBtn) {
      openLightbox({
        imgSrc: previewImgBtn.dataset.previewImg,
        title: previewImgBtn.dataset.previewTitle || '',
        sub: previewImgBtn.dataset.previewSub || ''
      });
      return;
    }

    // Lightbox SVG pose badge preview
    const previewSvgBtn = e.target.closest('[data-preview-svg]');
    if (previewSvgBtn) {
      openLightbox({
        svgKey: previewSvgBtn.dataset.previewSvg,
        title: previewSvgBtn.dataset.previewTitle || '',
        sub: previewSvgBtn.dataset.previewSub || ''
      });
      return;
    }

    if (e.target.closest('[data-close-lightbox]')) {
      closeLightbox();
      return;
    }

    // Focus timer modal controls
    if (e.target.closest('#mini-timer-expand-btn')) {
      openFocusModal();
      return;
    }

    if (e.target.closest('[data-close-focus]')) {
      closeFocusModal(true);
      return;
    }

    if (e.target.closest('#mini-timer-toggle-btn') || e.target.closest('#focus-toggle-btn')) {
      if (activeTimerId && timers[activeTimerId]) {
        const meta = getTimerMeta(activeTimerId);
        toggleTimer(activeTimerId, meta.defaultSec);
      }
      return;
    }

    if (e.target.closest('#mini-timer-close-btn')) {
      stopAllTimers(true);
      return;
    }

    if (e.target.closest('#focus-add-btn')) {
      if (activeTimerId && timers[activeTimerId]) {
        const meta = getTimerMeta(activeTimerId);
        addTimerSeconds(activeTimerId, meta.defaultSec, 15);
      }
      return;
    }

    if (e.target.closest('#focus-reset-btn')) {
      if (activeTimerId && timers[activeTimerId]) {
        const meta = getTimerMeta(activeTimerId);
        resetTimer(activeTimerId, meta.defaultSec);
      }
      return;
    }

    if (e.target.closest('#focus-repeat-btn')) {
      if (activeTimerId && timers[activeTimerId]) {
        const meta = getTimerMeta(activeTimerId);
        startTimer(activeTimerId, meta.defaultSec, true);
      }
      return;
    }

    if (e.target.closest('#focus-next-btn')) {
      if (!activeTimerId) return;
      const meta = getTimerMeta(activeTimerId);
      closeFocusModal(false);
      stopAllTimers(true);
      if (meta.exId === 'micro-reset') {
        const nextDot = Math.min(3, getTodayMicroCount() + 1);
        setTodayMicroCount(nextDot);
      } else if (meta.routineId) {
        const nextEx = findNextIncompleteExercise(meta.routineId, meta.exId);
        markExerciseDone(meta.routineId, meta.exId, true, Boolean(nextEx));
        if (!nextEx) {
          switchTab('weekly', { focusToday: true });
        }
      }
      return;
    }

    // Completion banner CTA -> weekly today
    if (e.target.closest('[data-goto-weekly-today]')) {
      switchTab('weekly', { focusToday: true });
      return;
    }

    // Top theme toggle (manual daytime / bedtime switch)
    if (e.target.closest('#theme-toggle-btn')) {
      const current = getEffectiveTheme();
      state.themeMode = current === 'bedtime' ? 'daytime' : 'bedtime';
      saveState();
      applyTheme();
      showToast(state.themeMode === 'bedtime' ? '已切換至護眼深色主題' : '已切換至明亮日間主題');
      return;
    }

    // Sound toggle
    if (e.target.closest('#sound-toggle-btn')) {
      state.soundEnabled = !isSoundEnabled();
      if (!isSoundEnabled()) {
        cancelSpeech();
      } else {
        getAudioCtx();
      }
      saveState();
      syncSoundBtnUI();
      showToast(isSoundEnabled() ? '已開啟計時音效與語音倒數' : '已靜音計時音效');
      return;
    }

    // Install PWA button
    if (e.target.closest('#install-pwa-btn') && deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(() => {
        deferredInstallPrompt = null;
        const btn = document.getElementById('install-pwa-btn');
        if (btn) btn.classList.add('hidden');
      });
      return;
    }

    // Routine / Weekly tab switch
    const tabBtn = e.target.closest('.tab-btn');
    if (tabBtn) {
      switchTab(tabBtn.dataset.tab);
      return;
    }

    // Jump strip chip (partial accordion update)
    const jumpBtn = e.target.closest('[data-jump-to]');
    if (jumpBtn) {
      const targetId = jumpBtn.dataset.jumpTo;
      const exId = targetId.replace(/^card-/, '');
      if (!expandedCards[exId]) {
        setCardExpanded(exId, true);
      }
      const target = document.getElementById(targetId);
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      }
      return;
    }

    // Expand / Collapse all (partial DOM update, preserves iframes)
    const toggleAllBtn = e.target.closest('[data-toggle-all]');
    if (toggleAllBtn) {
      const rId = toggleAllBtn.dataset.toggleAll;
      const r = DATA.routines[rId];
      if (r) {
        const allExp = r.exercises.every((ex) => Boolean(expandedCards[ex.id]));
        r.exercises.forEach((ex) => setCardExpanded(ex.id, !allExp));
      }
      return;
    }

    // Single card collapse toggle (partial DOM update)
    const collapseBtn = e.target.closest('[data-toggle-collapse]');
    if (collapseBtn) {
      const exId = collapseBtn.dataset.toggleCollapse;
      setCardExpanded(exId, !expandedCards[exId]);
      return;
    }

    // Complete exercise toggle (partial DOM update + auto-advance)
    const doneBtn = e.target.closest('[data-toggle-done]');
    if (doneBtn) {
      markExerciseDone(doneBtn.dataset.routine, doneBtn.dataset.toggleDone, null, true);
      return;
    }

    // Micro-reset dots (partial DOM update)
    const microDot = e.target.closest('[data-micro-dot]');
    if (microDot) {
      setTodayMicroCount(Number(microDot.dataset.microDot));
      return;
    }

    // Micro-reset details toggle (partial DOM update, preserves iframe)
    if (e.target.closest('#toggle-micro-details')) {
      microDetailsOpen = !microDetailsOpen;
      const details = document.getElementById('micro-reset-details');
      const btn = document.getElementById('toggle-micro-details');
      if (details) details.classList.toggle('hidden', !microDetailsOpen);
      if (btn) {
        btn.classList.toggle('is-collapse-state', microDetailsOpen);
        btn.classList.toggle('is-expand-cta', !microDetailsOpen);
        btn.setAttribute('aria-expanded', String(microDetailsOpen));
        const txt = btn.querySelector('.collapse-btn-text');
        if (txt) txt.textContent = microDetailsOpen ? '收起步驟與示範影片' : '展開辦公室 4 步驟與靠牆示範影片';
      }
      return;
    }

    // Breathing pacer controls (QW-1)
    const startBreathExpand = e.target.closest('[data-start-breath-expand]');
    if (startBreathExpand) {
      const exId = startBreathExpand.dataset.startBreathExpand;
      if (!expandedCards[exId]) setCardExpanded(exId, true);
      toggleBreathing();
      return;
    }

    const breathModeBtn = e.target.closest('[data-breath-mode]');
    if (breathModeBtn) {
      setBreathingMode(breathModeBtn.dataset.breathMode);
      return;
    }

    if (e.target.closest('#breathing-toggle-btn')) {
      toggleBreathing();
      return;
    }

    if (e.target.closest('#breathing-reset-btn')) {
      stopBreathing(true);
      return;
    }

    // Video load / switch / collapse IG Reel (UI-5 partial update)
    const loadVideoBtn = e.target.closest('[data-load-video]');
    if (loadVideoBtn) {
      const loadKey = loadVideoBtn.dataset.loadVideo;
      loadedVideos[loadKey] = true;
      const ownerId = loadKey.split(':')[0];
      refreshVideoSectionDOM(ownerId);
      return;
    }

    const closeReelBtn = e.target.closest('[data-close-reel]');
    if (closeReelBtn) {
      const loadKey = closeReelBtn.dataset.closeReel;
      loadedVideos[loadKey] = false;
      const ownerId = loadKey.split(':')[0];
      refreshVideoSectionDOM(ownerId);
      return;
    }

    const switchVideoBtn = e.target.closest('[data-switch-video]');
    if (switchVideoBtn) {
      const ownerId = switchVideoBtn.dataset.switchVideo;
      activeVideoIndex[ownerId] = Number(switchVideoBtn.dataset.videoIdx);
      refreshVideoSectionDOM(ownerId);
      return;
    }

    // Exercise & micro-reset timer buttons
    const timerToggle = e.target.closest('[data-timer-toggle]');
    if (timerToggle) {
      toggleTimer(timerToggle.dataset.timerToggle, Number(timerToggle.dataset.timerDefault));
      return;
    }

    const timerReset = e.target.closest('[data-timer-reset]');
    if (timerReset) {
      resetTimer(timerReset.dataset.timerReset, Number(timerReset.dataset.timerDefault));
      return;
    }

    const timerAdd = e.target.closest('[data-timer-add]');
    if (timerAdd) {
      addTimerSeconds(timerAdd.dataset.timerAdd, Number(timerAdd.dataset.timerDefault), 15);
      return;
    }

    // Custom Settings (CU-3)
    const saveDurBtn = e.target.closest('[data-save-duration]');
    if (saveDurBtn) {
      const exId = saveDurBtn.dataset.saveDuration;
      const input = document.getElementById(`dur-input-${exId}`);
      if (!input) return;
      const raw = Number(input.value);
      if (!Number.isFinite(raw) || raw < 10 || raw > 300) {
        showToast('請輸入 10 至 300 秒之間的值');
        return;
      }
      const sec = Math.round(raw);
      input.value = String(sec);
      state.custom.durations[exId] = sec;
      saveState();

      const timerId = `ex-${exId}`;
      document.querySelectorAll(`[data-timer-toggle="${timerId}"], [data-timer-add="${timerId}"], [data-timer-reset="${timerId}"]`).forEach((btn) => {
        btn.setAttribute('data-timer-default', String(sec));
      });
      resetTimer(timerId, sec);
      const label = document.querySelector(`label[for="dur-input-${exId}"]`);
      if (label) label.textContent = `個人預設秒數（10–300 秒，目前 ${sec}s）`;
      showToast(`已更新預設秒數為 ${sec} 秒`);
      return;
    }

    const saveNoteBtn = e.target.closest('[data-save-note]');
    if (saveNoteBtn) {
      const exId = saveNoteBtn.dataset.saveNote;
      const input = document.getElementById(`note-input-${exId}`);
      if (!input) return;
      const text = input.value.trim().slice(0, 300);
      if (text) {
        state.custom.notes[exId] = text;
      } else {
        delete state.custom.notes[exId];
      }
      saveState();
      const slot = document.querySelector(`[data-custom-note-slot="${exId}"]`);
      if (slot) slot.innerHTML = renderCustomNoteHTML(exId);
      showToast(text ? '已儲存個人動作備忘錄' : '已清除備忘錄');
      return;
    }

    const addVidBtn = e.target.closest('[data-add-custom-video]');
    if (addVidBtn) {
      const exId = addVidBtn.dataset.addCustomVideo;
      const titleInput = document.getElementById(`vid-title-${exId}`);
      const urlInput = document.getElementById(`vid-url-${exId}`);
      if (!urlInput) return;

      const rawUrl = urlInput.value.trim();
      if (!isSafeHttpUrl(rawUrl)) {
        showToast('請輸入有效的 https:// 或 http:// 影片網址');
        urlInput.focus();
        return;
      }

      const ytId = extractYouTubeId(rawUrl);
      const igId = ytId ? null : extractInstagramReelId(rawUrl);
      const rawTitle = titleInput ? titleInput.value.trim().slice(0, 60) : '';
      const defaultTitle = ytId ? '自訂 YouTube 教學' : igId ? '自訂 IG Reel 教學' : '自訂外部教學影片';
      const title = rawTitle || defaultTitle;
      const shortLabel = rawTitle ? rawTitle.slice(0, 6) : ytId ? 'YT' : igId ? 'IG' : '連結';

      const item = {
        id: `cv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        url: rawUrl,
        title,
        shortLabel,
        tag: '自訂影片'
      };
      if (ytId) item.youtubeId = ytId;
      if (igId) item.instagramId = igId;

      if (!Array.isArray(state.custom.videos[exId])) state.custom.videos[exId] = [];
      state.custom.videos[exId].unshift(item);
      clearLoadedVideoKeysForOwner(exId);
      activeVideoIndex[exId] = 0;
      saveState();

      if (titleInput) titleInput.value = '';
      urlInput.value = '';
      const listEl = document.querySelector(`[data-custom-video-list="${exId}"]`);
      if (listEl) listEl.innerHTML = renderCustomVideoListHTML(exId);
      refreshVideoSectionDOM(exId);
      showToast('已新增自訂教學影片並置頂');
      return;
    }

    const delVidBtn = e.target.closest('[data-delete-custom-video]');
    if (delVidBtn) {
      const exId = delVidBtn.dataset.deleteCustomVideo;
      const vidId = delVidBtn.dataset.videoId;
      if (Array.isArray(state.custom.videos[exId])) {
        state.custom.videos[exId] = state.custom.videos[exId].filter((v) => v.id !== vidId);
        if (!state.custom.videos[exId].length) delete state.custom.videos[exId];
      }
      clearLoadedVideoKeysForOwner(exId);
      activeVideoIndex[exId] = 0;
      saveState();

      const listEl = document.querySelector(`[data-custom-video-list="${exId}"]`);
      if (listEl) listEl.innerHTML = renderCustomVideoListHTML(exId);
      refreshVideoSectionDOM(exId);
      showToast('已刪除自訂影片');
      return;
    }

    // Weekly navigator & controls (UI-6 + AD-1)
    const weekShiftBtn = e.target.closest('[data-week-shift]');
    if (weekShiftBtn) {
      const delta = Number(weekShiftBtn.dataset.weekShift);
      const nextWk = shiftIsoWeekKey(selectedWeekKey, delta);
      const curWk = getIsoWeekKey(new Date());
      if (nextWk > curWk) return;
      selectedWeekKey = nextWk;
      selectedWeekDayKey = nextWk === curWk ? getTodayDayKey() : 'mon';
      render();
      return;
    }

    if (e.target.closest('#jump-this-week-btn')) {
      selectedWeekKey = getIsoWeekKey(new Date());
      selectedWeekDayKey = getTodayDayKey();
      showAllWeekDays = false;
      render();
      return;
    }

    if (e.target.closest('#reset-week-btn')) {
      if (confirm(`確定要清空 ${selectedWeekKey} 這一週的打卡、痠痛分數與筆記嗎？`)) {
        delete state.weeklyByWeek[selectedWeekKey];
        saveState();
        showToast(`已重置 ${selectedWeekKey} 紀錄`);
        render();
      }
      return;
    }

    const trendTab = e.target.closest('[data-trend-mode]');
    if (trendTab) {
      trendMode = trendTab.dataset.trendMode === '8w' ? '8w' : 'week';
      document.querySelectorAll('[data-trend-mode]').forEach((btn) => {
        const isAct = btn.dataset.trendMode === trendMode;
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-selected', String(isAct));
      });
      renderWeeklyStatsAndHabitDOM();
      return;
    }

    const dayPill = e.target.closest('[data-select-week-day]');
    if (dayPill) {
      selectedWeekDayKey = dayPill.dataset.selectWeekDay;
      showAllWeekDays = false;
      const listEl = document.getElementById('week-day-list');
      if (listEl) listEl.classList.remove('show-all-days');
      const toggleAllDaysBtn = document.getElementById('toggle-show-all-days');
      if (toggleAllDaysBtn) toggleAllDaysBtn.textContent = '展開整週';

      document.querySelectorAll('[data-select-week-day]').forEach((p) => {
        p.classList.toggle('active', p.dataset.selectWeekDay === selectedWeekDayKey);
      });
      document.querySelectorAll('[data-day-card]').forEach((card) => {
        card.classList.toggle('is-hidden-day', card.dataset.dayCard !== selectedWeekDayKey);
      });
      return;
    }

    if (e.target.closest('#toggle-show-all-days')) {
      showAllWeekDays = !showAllWeekDays;
      const listEl = document.getElementById('week-day-list');
      if (listEl) listEl.classList.toggle('show-all-days', showAllWeekDays);
      const btn = document.getElementById('toggle-show-all-days');
      if (btn) btn.textContent = showAllWeekDays ? '只看單日' : '展開整週';
      document.querySelectorAll('[data-select-week-day]').forEach((p) => {
        p.classList.toggle('active', !showAllWeekDays && p.dataset.selectWeekDay === selectedWeekDayKey);
      });
      document.querySelectorAll('[data-day-card]').forEach((card) => {
        card.classList.toggle('is-hidden-day', !showAllWeekDays && card.dataset.dayCard !== selectedWeekDayKey);
      });
      return;
    }

    // 0-10 pain tap buttons (UI-6 partial DOM update)
    const painChip = e.target.closest('[data-set-pain]');
    if (painChip) {
      const day = painChip.dataset.setPain;
      const val = Number(painChip.dataset.painVal);
      if (!Number.isFinite(val) || val < 0 || val > 10) return;

      const wkRec = ensureWeekRecord(selectedWeekKey);
      if (!wkRec.days[day]) wkRec.days[day] = {};
      wkRec.days[day].pain = val;
      saveState();

      document.querySelectorAll(`[data-set-pain="${day}"]`).forEach((btn) => {
        const active = Number(btn.dataset.painVal) === val;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      const badge = document.querySelector(`[data-pain-badge="${day}"]`);
      if (badge) {
        badge.textContent = `${val} / 10`;
        badge.className = `pain-score-val ${getPainSeverityClass(val)}`;
      }
      const clearBtn = document.querySelector(`[data-clear-pain="${day}"]`);
      if (clearBtn) clearBtn.disabled = false;

      renderWeeklyStatsAndHabitDOM();
      return;
    }

    const clearPainBtn = e.target.closest('[data-clear-pain]');
    if (clearPainBtn) {
      const day = clearPainBtn.dataset.clearPain;
      const wkRec = ensureWeekRecord(selectedWeekKey);
      if (wkRec.days[day]) {
        delete wkRec.days[day].pain;
        saveState();
      }

      document.querySelectorAll(`[data-set-pain="${day}"]`).forEach((btn) => {
        btn.classList.remove('active');
        btn.setAttribute('aria-pressed', 'false');
      });
      const badge = document.querySelector(`[data-pain-badge="${day}"]`);
      if (badge) {
        badge.textContent = '未紀錄';
        badge.className = 'pain-score-val';
      }
      clearPainBtn.disabled = true;
      renderWeeklyStatsAndHabitDOM();
    }
  });

  // Weekly habit checkboxes (partial DOM update)
  document.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-week-day][data-week-field]');
    if (cb) {
      const day = cb.dataset.weekDay;
      const field = cb.dataset.weekField;
      const wkRec = ensureWeekRecord(selectedWeekKey);
      if (!wkRec.days[day]) wkRec.days[day] = {};
      wkRec.days[day][field] = cb.checked;
      saveState();

      const pill = cb.closest('.check-pill');
      if (pill) pill.classList.toggle('checked', cb.checked);
      renderWeeklyStatsAndHabitDOM();
    }
  });

  // Weekly review notes auto-save
  document.addEventListener('input', (e) => {
    const noteEl = e.target.closest('[data-week-note]');
    if (noteEl) {
      const field = noteEl.dataset.weekNote;
      const wkRec = ensureWeekRecord(selectedWeekKey);
      wkRec.notes[field] = noteEl.value.slice(0, 1000);
      saveState();
    }
  });

  // Initialize Date Label
  const now = new Date();
  const dateLabel = document.getElementById('today-date-label');
  if (dateLabel) {
    dateLabel.textContent = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · ${DAY_ZH[now.getDay()]}`;
  }

  // PWA Install Prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById('install-pwa-btn');
    if (btn) btn.classList.remove('hidden');
  });

  // Register Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    });
  }

  // Init
  syncSoundBtnUI();
  resetExpandedForTab(activeTab);
  render();
})();
