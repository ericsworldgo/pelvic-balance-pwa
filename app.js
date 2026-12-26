(() => {
  const DATA = window.PELVIC_DATA;
  const STORAGE_KEY = 'pelvic-balance-state-v1';

  const DAY_MAP = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const DAY_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTodayDayKey() {
    return DAY_MAP[new Date().getDay()];
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn('Failed to load saved state', e);
    }
    return {
      dailyDone: {},
      microResets: {},
      weekly: {}
    };
  }

  let state = loadState();
  let activeTab = 'daytime';
  let microDetailsOpen = false;
  let expandedCards = {}; // exerciseId -> boolean (reset to first card expanded on load/tab switch)

  function resetExpandedForTab(tab) {
    expandedCards = {};
    const routine = DATA.routines[tab];
    if (routine && routine.exercises && routine.exercises.length > 0) {
      expandedCards[routine.exercises[0].id] = true;
    }
  }
  let activeVideoIndex = {}; // exerciseId -> index
  let loadedVideos = {}; // `${exerciseId}:${index}` -> true
  let timers = {}; // timerId -> { remaining, initial, intervalId }
  let deferredInstallPrompt = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save state', e);
    }
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function playGentleChime() {
    try {
      if (navigator.vibrate) {
        navigator.vibrate([40, 60, 40]);
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);
        gain.gain.setValueAtTime(0.001, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.46);
      });
    } catch (e) {
      // Ignore audio restrictions
    }
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function getDayDoneList(routineId) {
    const key = `${getTodayKey()}:${routineId}`;
    return state.dailyDone[key] || [];
  }

  function toggleExerciseDone(routineId, exerciseId) {
    const key = `${getTodayKey()}:${routineId}`;
    const list = new Set(state.dailyDone[key] || []);
    if (list.has(exerciseId)) {
      list.delete(exerciseId);
    } else {
      list.add(exerciseId);
    }
    state.dailyDone[key] = Array.from(list);

    // Sync today's routine completion with weekly tracker automatically
    const routine = DATA.routines[routineId];
    const allDone = routine.exercises.every((ex) => list.has(ex.id));
    const dayKey = getTodayDayKey();
    if (!state.weekly[dayKey]) state.weekly[dayKey] = {};
    if (allDone) {
      state.weekly[dayKey][routineId] = true;
      showToast(routineId === 'daytime' ? '太棒了！今日日間護腰課表已完成' : '辛苦了！今日睡前放鬆課表已完成，祝好眠');
    }

    saveState();
    render();
  }

  function getTodayMicroCount() {
    return state.microResets[getTodayKey()] || 0;
  }

  function setTodayMicroCount(idx) {
    const current = getTodayMicroCount();
    const next = current === idx ? idx - 1 : idx;
    state.microResets[getTodayKey()] = next;
    const dayKey = getTodayDayKey();
    if (!state.weekly[dayKey]) state.weekly[dayKey] = {};
    state.weekly[dayKey].microReset = next >= 3;
    saveState();
    if (next === 3) {
      showToast('今日 3 次久坐微重設達成！');
    }
    render();
  }

  function stopAllTimers() {
    Object.keys(timers).forEach((id) => {
      if (timers[id] && timers[id].intervalId) {
        clearInterval(timers[id].intervalId);
        timers[id].intervalId = null;
      }
    });
  }

  function getTimerPct(t) {
    if (!t || !t.initial) return 0;
    const elapsed = Math.max(0, t.initial - t.remaining);
    return Math.min(100, Math.round((elapsed / t.initial) * 100));
  }

  function updateTimerDOM(timerId) {
    const clock = document.querySelector(`[data-timer-clock="${timerId}"]`);
    const btn = document.querySelector(`[data-timer-toggle="${timerId}"]`);
    const bar = document.querySelector(`[data-timer-progress="${timerId}"]`);
    const t = timers[timerId];
    if (!clock || !t) return;
    clock.textContent = formatTime(t.remaining);
    clock.classList.toggle('running', Boolean(t.intervalId));
    if (bar) {
      bar.style.width = `${getTimerPct(t)}%`;
    }
    if (btn) {
      btn.textContent = t.intervalId ? '暫停' : (t.remaining === 0 ? '重來' : '開始計時');
    }
  }

  function toggleTimer(timerId, defaultSec) {
    if (!timers[timerId]) {
      timers[timerId] = { remaining: defaultSec, initial: defaultSec, intervalId: null };
    }
    const t = timers[timerId];
    if (t.intervalId) {
      clearInterval(t.intervalId);
      t.intervalId = null;
      updateTimerDOM(timerId);
      return;
    }
    if (t.remaining <= 0) {
      t.remaining = t.initial;
    }
    t.intervalId = setInterval(() => {
      t.remaining -= 1;
      if (t.remaining <= 0) {
        t.remaining = 0;
        clearInterval(t.intervalId);
        t.intervalId = null;
        playGentleChime();
        showToast('計時完成！');
      }
      updateTimerDOM(timerId);
    }, 1000);
    updateTimerDOM(timerId);
  }

  function resetTimer(timerId, defaultSec) {
    if (timers[timerId] && timers[timerId].intervalId) {
      clearInterval(timers[timerId].intervalId);
    }
    timers[timerId] = { remaining: defaultSec, initial: defaultSec, intervalId: null };
    updateTimerDOM(timerId);
  }

  function addTimerSeconds(timerId, defaultSec, delta) {
    if (!timers[timerId]) {
      timers[timerId] = { remaining: defaultSec, initial: defaultSec, intervalId: null };
    }
    timers[timerId].remaining += delta;
    if (timers[timerId].remaining > timers[timerId].initial) {
      timers[timerId].initial = timers[timerId].remaining;
    }
    updateTimerDOM(timerId);
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getPainSeverityClass(val) {
    if (val <= 3) return 'sev-low';
    if (val <= 6) return 'sev-mid';
    return 'sev-high';
  }

  function renderVideoStage(ex, vIdx) {
    const video = ex.videos[vIdx];
    if (!video) return '';

    const loadKey = `${ex.id}:${vIdx}`;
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
            <span class="video-tag">${escapeHTML(video.tag || '教學影片')}</span>
            <span>${escapeHTML(video.title)}${video.channel ? ` · ${escapeHTML(video.channel)}` : ''}</span>
          </div>
          <a class="video-ext-link" href="${watchUrl}" target="_blank" rel="noopener noreferrer">YouTube 開啟 ↗</a>
        </div>
      `;
    }

    if (video.instagramId) {
      const reelUrl = video.url || `https://www.instagram.com/reel/${encodeURIComponent(video.instagramId)}/`;
      const embedUrl = `https://www.instagram.com/reel/${encodeURIComponent(video.instagramId)}/embed/`;

      return `
        <div class="video-stage ${isLoaded ? 'is-reel-loaded' : 'is-reel-card'}">
          ${
            isLoaded
              ? `<iframe src="${embedUrl}" title="${escapeHTML(video.title)}" allowtransparency="true" allowfullscreen scrolling="no"></iframe>`
              : `<div class="reel-preview-card">
                  <div class="reel-badge-row">
                    <span class="reel-pill">★ 自訂影片 · IG Reel</span>
                    ${video.channel ? `<span class="reel-creator">${escapeHTML(video.channel)}</span>` : ''}
                  </div>
                  <h4 class="reel-title">${escapeHTML(video.title)}</h4>
                  ${video.summary ? `<p class="reel-summary">${escapeHTML(video.summary)}</p>` : ''}
                  <div class="reel-actions">
                    <button type="button" class="btn-sm primary" data-load-video="${escapeHTML(loadKey)}">▶ 在此嵌入播放</button>
                    <a class="btn-sm reel-ext-btn" href="${escapeHTML(reelUrl)}" target="_blank" rel="noopener noreferrer">在 Instagram 開啟 ↗</a>
                  </div>
                </div>`
          }
        </div>
        <div class="video-meta-bar">
          <div class="video-title-text">
            <span class="video-tag is-custom">${escapeHTML(video.tag || '自訂影片')}</span>
            <span>${escapeHTML(video.title)}${video.channel ? ` · ${escapeHTML(video.channel)}` : ''}</span>
          </div>
          <a class="video-ext-link" href="${escapeHTML(reelUrl)}" target="_blank" rel="noopener noreferrer">IG 開啟 ↗</a>
        </div>
      `;
    }

    const safeUrl = escapeHTML(video.url || '#');
    const isDirectVideo = /\.(mp4|webm|mov)(\?|$)/i.test(video.url || '');
    return `
      <div class="video-stage">
        ${
          isDirectVideo
            ? `<video controls playsinline preload="metadata" src="${safeUrl}"></video>`
            : `<div class="video-external-card">
                <strong>${escapeHTML(video.title)}</strong>
                <span style="font-size:0.84rem;opacity:0.8;">點擊下方按鈕開啟外部影片教學</span>
                <a class="btn-sm primary" href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">開啟教學影片 ↗</a>
              </div>`
        }
      </div>
      <div class="video-meta-bar">
        <div class="video-title-text">
          <span class="video-tag">${escapeHTML(video.tag || '自訂影片')}</span>
          <span>${escapeHTML(video.title)}</span>
        </div>
        <a class="video-ext-link" href="${safeUrl}" target="_blank" rel="noopener noreferrer">開啟連結 ↗</a>
      </div>
    `;
  }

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
      <nav class="jump-strip" aria-label="動作快速跳轉">
        <button type="button" class="jump-chip toggle-all-chip" data-toggle-all="${escapeHTML(routineId)}">
          <span>${allExpanded ? '▲ 全部收起' : '▼ 展開全部'}</span>
        </button>
        ${routine.exercises
          .map((ex) => {
            const isDone = doneList.includes(ex.id);
            const shortName = ex.name.replace(/（.*?）/g, '').split('／')[0];
            return `
              <button type="button" class="jump-chip ${isDone ? 'is-done' : ''}" data-jump-to="card-${escapeHTML(ex.id)}">
                <span class="jump-num">${isDone ? '✓' : `#${ex.order}`}</span>
                <span>${escapeHTML(shortName)}</span>
              </button>`;
          })
          .join('')}
      </nav>
    `;

    let microHtml = '';
    if (routine.microReset) {
      const mCount = getTodayMicroCount();
      const mrTimerId = 'micro-reset';
      const mrState = timers[mrTimerId];
      const mrRem = mrState ? mrState.remaining : routine.microReset.timerSeconds;
      const mrPct = getTimerPct(mrState);
      const mrPseudoEx = { id: 'micro-reset', videos: routine.microReset.videos || [] };
      const mrVideoHtml = mrPseudoEx.videos.length
        ? `<div class="video-section" style="margin-top:12px;">
            <div class="video-header-row">
              <span class="video-section-label">站姿靠牆歸位示範（★ 自訂影片）</span>
            </div>
            ${renderVideoStage(mrPseudoEx, 0)}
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
          <button type="button" class="text-toggle-btn" id="toggle-micro-details">
            ${microDetailsOpen ? '收合微重設動作、影片與計時器 ▲' : '展開辦公室 3 步驟、靠牆示範影片與 30 秒計時器 ▼'}
          </button>
          ${
            microDetailsOpen
              ? `<div class="micro-reset-details">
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
                  <div class="timer-bar" style="margin-bottom:0;">
                    <div class="timer-readout">
                      <span class="timer-label">單側伸展計時</span>
                      <span class="timer-clock" data-timer-clock="${mrTimerId}">${formatTime(mrRem)}</span>
                    </div>
                    <div class="timer-controls">
                      <button type="button" class="btn-sm primary" data-timer-toggle="${mrTimerId}" data-timer-default="${routine.microReset.timerSeconds}">開始計時</button>
                      <button type="button" class="btn-sm" data-timer-reset="${mrTimerId}" data-timer-default="${routine.microReset.timerSeconds}">重設</button>
                    </div>
                    <div class="timer-progress-line" data-timer-progress="${mrTimerId}" style="width:${mrPct}%"></div>
                  </div>
                  ${mrVideoHtml}
                </div>`
              : ''
          }
        </section>
      `;
    }

    const exercisesHtml = routine.exercises
      .map((ex) => {
        const isDone = doneList.includes(ex.id);
        const isCollapsed = !expandedCards[ex.id];
        const vIdx = activeVideoIndex[ex.id] || 0;
        const timerId = `ex-${ex.id}`;
        const tState = timers[timerId];
        const remaining = tState ? tState.remaining : ex.timerSeconds;
        const isRunning = Boolean(tState && tState.intervalId);
        const timerPct = getTimerPct(tState);

        const thumbHtml = ex.image
          ? `<button type="button" class="ex-thumb-btn" data-preview-img="${escapeHTML(ex.image)}" data-preview-title="${escapeHTML(ex.name)}" data-preview-sub="目標：${escapeHTML(ex.target)}" aria-label="放大檢視 ${escapeHTML(ex.name)} 動作示意圖">
              <img src="${escapeHTML(ex.image)}" alt="${escapeHTML(ex.name)} 動作示意圖" loading="lazy" />
              <span class="thumb-zoom-badge" aria-hidden="true">⤢</span>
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
          : '';

        const videoTabsHtml =
          ex.videos.length > 1
            ? `<div class="video-tabs">
                ${ex.videos
                  .map(
                    (v, i) => `
                    <button type="button" class="video-tab-btn ${i === vIdx ? 'active' : ''}" data-switch-video="${escapeHTML(ex.id)}" data-video-idx="${i}">
                      ${v.instagramId ? '★ IG ' : '▶ YT '}${i + 1}
                    </button>`
                  )
                  .join('')}
              </div>`
            : '';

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
                <button type="button" class="collapse-icon-btn" data-toggle-collapse="${escapeHTML(ex.id)}" aria-expanded="${String(!isCollapsed)}" aria-label="${isCollapsed ? '展開動作詳情' : '收合動作詳情'}" title="${isCollapsed ? '展開詳情' : '收合卡片'}">
                  ${isCollapsed ? '▼' : '▲'}
                </button>
              </div>
            </div>

            <div class="ex-body">
              ${figureHtml}
              <div class="back-care-box">
                <strong>護腰提醒：</strong>${escapeHTML(ex.backCareNote)}
              </div>

              <ol class="ex-steps">
                ${ex.steps.map((step) => `<li>${escapeHTML(step)}</li>`).join('')}
              </ol>

              <div class="timer-bar">
                <div class="timer-readout">
                  <span class="timer-label">動作計時</span>
                  <span class="timer-clock ${isRunning ? 'running' : ''}" data-timer-clock="${timerId}">${formatTime(remaining)}</span>
                </div>
                <div class="timer-controls">
                  <button type="button" class="btn-sm primary" data-timer-toggle="${timerId}" data-timer-default="${ex.timerSeconds}">
                    ${isRunning ? '暫停' : '開始計時'}
                  </button>
                  <button type="button" class="btn-sm" data-timer-add="${timerId}" data-timer-default="${ex.timerSeconds}">+15s</button>
                  <button type="button" class="btn-sm" data-timer-reset="${timerId}" data-timer-default="${ex.timerSeconds}">重設</button>
                </div>
                <div class="timer-progress-line" data-timer-progress="${timerId}" style="width:${timerPct}%"></div>
              </div>

              <div class="video-section">
                <div class="video-header-row">
                  <span class="video-section-label">動作教學影片（共 ${ex.videos.length} 支）</span>
                  ${videoTabsHtml}
                </div>
                ${renderVideoStage(ex, vIdx)}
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
      </section>
      ${jumpStripHtml}
      ${microHtml}
      <section class="exercise-list" aria-label="動作列表">
        ${exercisesHtml}
      </section>
    `;
  }

  function renderSorenessTrendSVG() {
    const scores = DATA.weeklySchedule.map((d) => {
      const rec = state.weekly[d.dayKey];
      return rec && typeof rec.pain === 'number' ? rec.pain : null;
    });

    const w = 600;
    const h = 80;
    const padX = 28;
    const padY = 16;
    const stepX = (w - padX * 2) / 6;

    const points = [];
    const circles = scores
      .map((val, i) => {
        const x = padX + i * stepX;
        const label = DATA.weeklySchedule[i].label.replace('週', '');
        if (val === null) {
          return `<text x="${x}" y="${h - 2}" text-anchor="middle" font-size="11" fill="var(--ink-muted)">${label}</text>`;
        }
        const y = padY + ((10 - val) / 10) * (h - padY * 2 - 12);
        points.push(`${x},${y}`);
        return `
          <circle cx="${x}" cy="${y}" r="4.8" fill="var(--accent)" />
          <text x="${x}" y="${y - 9}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--ink)">${val}</text>
          <text x="${x}" y="${h - 2}" text-anchor="middle" font-size="11" fill="var(--ink-secondary)">${label}</text>
        `;
      })
      .join('');

    const line =
      points.length > 1
        ? `<polyline fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${points.join(' ')}" />`
        : '';

    return `
      <svg class="trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="本週下背痠痛趨勢圖">
        <line x1="${padX}" y1="${h - 18}" x2="${w - padX}" y2="${h - 18}" stroke="var(--border-strong)" stroke-dasharray="3 3" />
        ${line}
        ${circles}
      </svg>
    `;
  }

  function renderWeekly() {
    const todayKey = getTodayDayKey();
    const completedDays = DATA.weeklySchedule.filter((d) => {
      const rec = state.weekly[d.dayKey] || {};
      return rec.daytime || rec.bedtime;
    }).length;

    const rowsHtml = DATA.weeklySchedule
      .map((d) => {
        const rec = state.weekly[d.dayKey] || {};
        const isToday = d.dayKey === todayKey;
        const painSet = typeof rec.pain === 'number';
        const painVal = painSet ? rec.pain : 0;
        const sevClass = painSet ? getPainSeverityClass(painVal) : '';

        const checks = [
          { field: 'microReset', label: '久坐 2 分鐘微重設 ×3' },
          { field: 'daytime', label: '日間護腰墊上訓練' },
          { field: 'bedtime', label: '睡前床上放鬆課表' },
          { field: 'pillow', label: '睡姿枕頭輔助' }
        ];

        return `
          <article class="day-row-card ${isToday ? 'is-today' : ''}">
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
              ${checks
                .map((c) => {
                  const checked = Boolean(rec[c.field]);
                  return `
                    <label class="check-pill ${checked ? 'checked' : ''}">
                      <input type="checkbox" data-week-day="${d.dayKey}" data-week-field="${c.field}" ${checked ? 'checked' : ''} />
                      <span>${c.label}</span>
                    </label>
                  `;
                })
                .join('')}
            </div>

            <div class="pain-slider-row">
              <span>下背痠痛</span>
              <input type="range" min="0" max="10" step="1" value="${painVal}" data-week-pain="${d.dayKey}" data-unset="${String(!painSet)}" aria-label="${d.label}下背痠痛分數" />
              <span class="pain-score-val ${sevClass}" data-pain-badge="${d.dayKey}">${painSet ? `${painVal} / 10` : '未紀錄'}</span>
            </div>
          </article>
        `;
      })
      .join('');

    return `
      <section class="weekly-summary-card">
        <div class="weekly-summary-top">
          <div>
            <h2>本週護腰打卡與痠痛追蹤</h2>
            <p>4 天強化＋3 天伸展恢復，搭配每日睡前床上放鬆。本週已運動 <strong>${completedDays} / 7 天</strong>。</p>
          </div>
          <button type="button" class="btn-sm" id="reset-week-btn">重置本週</button>
        </div>
        <div class="trend-box">
          <div class="trend-caption">
            <span>下背痠痛分數趨勢（0 無感 → 10 極度痠痛）</span>
            <span>滑動下方評分條即時更新</span>
          </div>
          <div id="weekly-trend-container">${renderSorenessTrendSVG()}</div>
        </div>
      </section>
      <section class="week-day-list" aria-label="每週七天打卡列表">
        ${rowsHtml}
      </section>
    `;
  }

  function applyTheme(tab) {
    const theme = tab === 'bedtime' ? 'bedtime' : 'daytime';
    document.body.setAttribute('data-theme', theme);
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'bedtime' ? '#12171D' : '#366657');
    }
  }

  function render() {
    applyTheme(activeTab);
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const isActive = btn.dataset.tab === activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    const main = document.getElementById('app-main');
    if (!main) return;

    if (activeTab === 'daytime' || activeTab === 'bedtime') {
      main.innerHTML = renderRoutine(activeTab);
    } else {
      main.innerHTML = renderWeekly();
    }
  }

  function openLightbox(src, title, sub) {
    const modal = document.getElementById('lightbox-modal');
    const img = document.getElementById('lightbox-img');
    const titleEl = document.getElementById('lightbox-title');
    const subEl = document.getElementById('lightbox-sub');
    if (!modal || !img || !titleEl || !subEl) return;
    img.src = src;
    img.alt = `${title} 動作示意圖`;
    titleEl.textContent = title;
    subEl.textContent = sub || '';
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    const modal = document.getElementById('lightbox-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeLightbox();
    }
  });

  // Event Delegation
  document.addEventListener('click', (e) => {
    const previewBtn = e.target.closest('[data-preview-img]');
    if (previewBtn) {
      openLightbox(
        previewBtn.dataset.previewImg,
        previewBtn.dataset.previewTitle || '',
        previewBtn.dataset.previewSub || ''
      );
      return;
    }

    if (e.target.closest('[data-close-lightbox]')) {
      closeLightbox();
      return;
    }

    const tabBtn = e.target.closest('.tab-btn');
    if (tabBtn) {
      const nextTab = tabBtn.dataset.tab;
      if (nextTab !== activeTab) {
        stopAllTimers();
        activeTab = nextTab;
        microDetailsOpen = false;
        resetExpandedForTab(activeTab);
        render();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const jumpBtn = e.target.closest('[data-jump-to]');
    if (jumpBtn) {
      const target = document.getElementById(jumpBtn.dataset.jumpTo);
      if (target) {
        const exId = jumpBtn.dataset.jumpTo.replace(/^card-/, '');
        if (!expandedCards[exId]) {
          expandedCards[exId] = true;
          render();
          const refreshed = document.getElementById(jumpBtn.dataset.jumpTo);
          if (refreshed) refreshed.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      return;
    }

    const toggleAllBtn = e.target.closest('[data-toggle-all]');
    if (toggleAllBtn) {
      const rId = toggleAllBtn.dataset.toggleAll;
      const r = DATA.routines[rId];
      if (r) {
        const allExp = r.exercises.every((ex) => Boolean(expandedCards[ex.id]));
        r.exercises.forEach((ex) => {
          expandedCards[ex.id] = !allExp;
        });
        render();
      }
      return;
    }

    const collapseBtn = e.target.closest('[data-toggle-collapse]');
    if (collapseBtn) {
      const exId = collapseBtn.dataset.toggleCollapse;
      expandedCards[exId] = !expandedCards[exId];
      render();
      return;
    }

    const doneBtn = e.target.closest('[data-toggle-done]');
    if (doneBtn) {
      toggleExerciseDone(doneBtn.dataset.routine, doneBtn.dataset.toggleDone);
      return;
    }

    const microDot = e.target.closest('[data-micro-dot]');
    if (microDot) {
      setTodayMicroCount(Number(microDot.dataset.microDot));
      return;
    }

    if (e.target.id === 'toggle-micro-details') {
      microDetailsOpen = !microDetailsOpen;
      render();
      return;
    }

    const loadVideoBtn = e.target.closest('[data-load-video]');
    if (loadVideoBtn) {
      loadedVideos[loadVideoBtn.dataset.loadVideo] = true;
      render();
      return;
    }

    const switchVideoBtn = e.target.closest('[data-switch-video]');
    if (switchVideoBtn) {
      activeVideoIndex[switchVideoBtn.dataset.switchVideo] = Number(switchVideoBtn.dataset.videoIdx);
      render();
      return;
    }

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

    if (e.target.id === 'reset-week-btn') {
      if (confirm('確定要清空本週的打卡與下背痠痛紀錄嗎？')) {
        state.weekly = {};
        saveState();
        showToast('已重置本週紀錄');
        render();
      }
      return;
    }

    if (e.target.closest('#install-pwa-btn') && deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(() => {
        deferredInstallPrompt = null;
        document.getElementById('install-pwa-btn').classList.add('hidden');
      });
    }
  });

  document.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-week-day][data-week-field]');
    if (cb) {
      const day = cb.dataset.weekDay;
      const field = cb.dataset.weekField;
      if (!state.weekly[day]) state.weekly[day] = {};
      state.weekly[day][field] = cb.checked;
      saveState();
      render();
      return;
    }
  });

  // In-place smooth update on soreness slider drag (no DOM rebuild while dragging!)
  document.addEventListener('input', (e) => {
    const slider = e.target.closest('[data-week-pain]');
    if (slider) {
      const day = slider.dataset.weekPain;
      const val = Number(slider.value);
      if (!state.weekly[day]) state.weekly[day] = {};
      state.weekly[day].pain = val;
      slider.setAttribute('data-unset', 'false');
      saveState();

      const badge = document.querySelector(`[data-pain-badge="${day}"]`);
      if (badge) {
        badge.textContent = `${val} / 10`;
        badge.className = `pain-score-val ${getPainSeverityClass(val)}`;
      }
      const trendBox = document.getElementById('weekly-trend-container');
      if (trendBox) {
        trendBox.innerHTML = renderSorenessTrendSVG();
      }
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

  resetExpandedForTab(activeTab);
  render();
})();
