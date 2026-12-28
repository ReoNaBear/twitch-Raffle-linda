(() => {
  'use strict';

  const STORAGE_KEY = 'twitch_raffle_linda_v2';

  const DEFAULT_CONFIG = {
    title: '阿熊的抽獎小網ʕ•ᴥ•ʔ',
    welcomeText: '五週年快樂!!',
    emptyText: '身體健康，平安喜樂~',
    fallbackText: '泥泥五週年大快樂!!!~',
    rngMode: 'random_org',
    prizes: [
      { id: 'A', name: '地墊' },
      { id: 'B', name: '飲料提袋' },
      { id: 'C', name: '泥流飄帶' },
      { id: 'D', name: '悠遊卡貼' },
      { id: 'E', name: '摺疊氣囊鏡梳' },
    ],
  };

  function cloneDefaultConfig() {
    return {
      title: DEFAULT_CONFIG.title,
      welcomeText: DEFAULT_CONFIG.welcomeText,
      emptyText: DEFAULT_CONFIG.emptyText,
      fallbackText: DEFAULT_CONFIG.fallbackText,
      rngMode: DEFAULT_CONFIG.rngMode,
      prizes: DEFAULT_CONFIG.prizes.map((p) => ({ ...p })),
    };
  }

  function createInitialState() {
    const config = cloneDefaultConfig();
    return {
      config,
      mode: 'auto',
      autoFilter: true,
      rawInput: '',
      handInput: '',
      selectedPrizeId: config.prizes[0].id,
      winnersByPrize: {},
      drawHistory: [],
    };
  }

  let state = loadState();
  let isPlaying = false;
  let isWinnerEditMode = false;
  let draftPrizes = [];
  let rafId = null;
  let currentDisplayText = state.config.welcomeText;

  // ---------- DOM References ----------
  const el = {
    toastContainer: document.getElementById('toastContainer'),
    siteTitle: document.getElementById('siteTitle'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    openResetBtn: document.getElementById('openResetBtn'),

    rawStatsBadge: document.getElementById('rawStatsBadge'),
    excelInput: document.getElementById('excelInput'),
    convertBtn: document.getElementById('convertBtn'),

    poolTitleText: document.getElementById('poolTitleText'),
    poolStatsBadge: document.getElementById('poolStatsBadge'),
    modeToggleBtn: document.getElementById('modeToggleBtn'),
    modeToggleLabel: document.getElementById('modeToggleLabel'),
    autoPoolPane: document.getElementById('autoPoolPane'),
    autoPoolTextarea: document.getElementById('autoPoolTextarea'),
    copyPoolBtn: document.getElementById('copyPoolBtn'),
    handPoolPane: document.getElementById('handPoolPane'),
    handPoolTextarea: document.getElementById('handPoolTextarea'),
    copyHandPoolBtn: document.getElementById('copyHandPoolBtn'),

    totalWinnersBadge: document.getElementById('totalWinnersBadge'),
    winnerEditToggleBtn: document.getElementById('winnerEditToggleBtn'),
    winnerEditLabel: document.getElementById('winnerEditLabel'),
    winnerHintText: document.getElementById('winnerHintText'),
    prizeBadges: document.getElementById('prizeBadges'),
    winnersStructured: document.getElementById('winnersStructured'),
    winnersEditPane: document.getElementById('winnersEditPane'),
    winnerEditTextarea: document.getElementById('winnerEditTextarea'),
    undoBtn: document.getElementById('undoBtn'),
    autoFilterBtn: document.getElementById('autoFilterBtn'),
    copyWinnersBtn: document.getElementById('copyWinnersBtn'),
    copyWinnerNamesBtn: document.getElementById('copyWinnerNamesBtn'),
    exportWinnersBtn: document.getElementById('exportWinnersBtn'),

    awardSelect: document.getElementById('awardSelect'),
    slotStatusHint: document.getElementById('slotStatusHint'),
    rngBadge: document.getElementById('rngBadge'),
    slotCanvas: document.getElementById('slotCanvas'),
    leverBtn: document.getElementById('leverBtn'),
    leverCaption: document.getElementById('leverCaption'),

    settingsDialog: document.getElementById('settingsDialog'),
    settingsForm: document.getElementById('settingsForm'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    cancelSettingsBtn: document.getElementById('cancelSettingsBtn'),
    restoreDefaultSettingsBtn: document.getElementById('restoreDefaultSettingsBtn'),
    settingTitle: document.getElementById('settingTitle'),
    settingRngMode: document.getElementById('settingRngMode'),
    settingWelcomeText: document.getElementById('settingWelcomeText'),
    settingEmptyText: document.getElementById('settingEmptyText'),
    settingFallbackText: document.getElementById('settingFallbackText'),
    addPrizeBtn: document.getElementById('addPrizeBtn'),
    prizesEditorList: document.getElementById('prizesEditorList'),

    resetDialog: document.getElementById('resetDialog'),
    closeResetBtn: document.getElementById('closeResetBtn'),
    cancelResetBtn: document.getElementById('cancelResetBtn'),
    resetWinnersOnlyBtn: document.getElementById('resetWinnersOnlyBtn'),
    resetAllDataBtn: document.getElementById('resetAllDataBtn'),
  };

  // ---------- Storage ----------
  function loadState() {
    const base = createInitialState();
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return base;
      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object') return base;

      if (parsed.config && typeof parsed.config === 'object') {
        base.config.title = typeof parsed.config.title === 'string' && parsed.config.title.trim()
          ? parsed.config.title
          : DEFAULT_CONFIG.title;
        base.config.welcomeText = typeof parsed.config.welcomeText === 'string' && parsed.config.welcomeText.trim()
          ? parsed.config.welcomeText
          : DEFAULT_CONFIG.welcomeText;
        base.config.emptyText = typeof parsed.config.emptyText === 'string' && parsed.config.emptyText.trim()
          ? parsed.config.emptyText
          : DEFAULT_CONFIG.emptyText;
        base.config.fallbackText = typeof parsed.config.fallbackText === 'string' && parsed.config.fallbackText.trim()
          ? parsed.config.fallbackText
          : DEFAULT_CONFIG.fallbackText;
        base.config.rngMode = parsed.config.rngMode === 'crypto' ? 'crypto' : 'random_org';
        if (Array.isArray(parsed.config.prizes) && parsed.config.prizes.length > 0) {
          const validPrizes = parsed.config.prizes
            .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim())
            .map((p) => ({ id: p.id, name: p.name.trim() }));
          if (validPrizes.length > 0) {
            base.config.prizes = validPrizes;
          }
        }
      }

      base.mode = parsed.mode === 'hand' ? 'hand' : 'auto';
      base.autoFilter = typeof parsed.autoFilter === 'boolean' ? parsed.autoFilter : true;
      base.rawInput = typeof parsed.rawInput === 'string' ? parsed.rawInput : '';
      base.handInput = typeof parsed.handInput === 'string' ? parsed.handInput : '';
      base.winnersByPrize = parsed.winnersByPrize && typeof parsed.winnersByPrize === 'object'
        ? parsed.winnersByPrize
        : {};
      base.drawHistory = Array.isArray(parsed.drawHistory)
        ? parsed.drawHistory.filter((item) => item && typeof item.prizeId === 'string' && typeof item.name === 'string')
        : [];

      const hasSelected = base.config.prizes.some((p) => p.id === parsed.selectedPrizeId);
      base.selectedPrizeId = hasSelected ? parsed.selectedPrizeId : base.config.prizes[0].id;
      return base;
    } catch (_) {
      return base;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota or private-mode errors
    }
  }

  // ---------- Toast ----------
  function showToast(message, type = 'info', duration = 3000) {
    if (!el.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.setAttribute('role', 'status');
    toast.textContent = message;

    const removeToast = () => {
      if (!toast.parentNode) return;
      toast.classList.add('is-leaving');
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 240);
    };

    toast.addEventListener('click', removeToast);
    el.toastContainer.appendChild(toast);
    setTimeout(removeToast, duration);
  }

  // ---------- Clipboard & Download ----------
  async function copyText(text, successMsg) {
    const content = String(text || '');
    if (!content.trim()) {
      showToast('目前沒有可複製的內容', 'warning');
      return false;
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(content);
      } else {
        fallbackCopy(content);
      }
      showToast(successMsg, 'success');
      return true;
    } catch (_) {
      try {
        fallbackCopy(content);
        showToast(successMsg, 'success');
        return true;
      } catch (err) {
        showToast('複製失敗，請手動選取複製', 'error');
        return false;
      }
    }
  }

  function fallbackCopy(text) {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.left = '-9999px';
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(temp);
    if (!ok) {
      throw new Error('execCommand copy failed');
    }
  }

  function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Parsing ----------
  function parseRawParticipants(rawText) {
    const entriesMap = new Map();
    let skippedLines = 0;
    const lines = String(rawText || '').split(/\r?\n/);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      let name = '';
      let countStr = '';

      if (line.includes('\t')) {
        const parts = line.split('\t').map((s) => s.trim()).filter(Boolean);
        if (parts.length >= 2) {
          countStr = parts.pop();
          name = parts.join(' ');
        }
      } else if (line.includes(',')) {
        const parts = line.split(',').map((s) => s.trim()).filter(Boolean);
        if (parts.length >= 2) {
          countStr = parts.pop();
          name = parts.join(', ');
        }
      } else {
        const match = line.match(/^(.+?)\s+(\d+)$/);
        if (match) {
          name = match[1].trim();
          countStr = match[2];
        }
      }

      if (!/^\d+$/.test(countStr)) {
        skippedLines += 1;
        continue;
      }

      const count = parseInt(countStr, 10);
      if (!name || !Number.isFinite(count) || count <= 0) {
        skippedLines += 1;
        continue;
      }

      entriesMap.set(name, (entriesMap.get(name) || 0) + count);
    }

    const entries = Array.from(entriesMap.entries()).map(([name, count]) => ({ name, count }));
    const totalTickets = entries.reduce((sum, item) => sum + item.count, 0);
    return { entries, totalPeople: entries.length, totalTickets, skippedLines };
  }

  function parseManualTickets(rawText) {
    const tickets = [];
    const lines = String(rawText || '').split(/\r?\n/);
    let autoIndex = 1;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const match = line.match(/^(\d+)\s+(.+)$/);
      if (match) {
        tickets.push({ num: match[1], name: match[2].trim() });
      } else {
        tickets.push({ num: String(autoIndex), name: line });
      }
      autoIndex += 1;
    }
    return tickets;
  }

  function getAllWinnerNamesSet() {
    const set = new Set();
    for (const prize of state.config.prizes) {
      const list = state.winnersByPrize[prize.id] || [];
      for (const name of list) {
        set.add(name);
      }
    }
    return set;
  }

  function getTotalWinnerCount() {
    let total = 0;
    for (const prize of state.config.prizes) {
      total += (state.winnersByPrize[prize.id] || []).length;
    }
    return total;
  }

  function getPoolData() {
    const winnersSet = getAllWinnerNamesSet();
    let allTickets = [];

    if (state.mode === 'hand') {
      allTickets = parseManualTickets(state.handInput);
    } else {
      const parsed = parseRawParticipants(state.rawInput);
      for (const entry of parsed.entries) {
        for (let i = 1; i <= entry.count; i += 1) {
          allTickets.push({ num: String(i), name: entry.name });
        }
      }
    }

    const eligibleTickets = state.autoFilter
      ? allTickets.filter((t) => !winnersSet.has(t.name))
      : allTickets;

    const uniqueEligible = new Set(eligibleTickets.map((t) => t.name));
    return {
      allTickets,
      eligibleTickets,
      eligiblePeople: uniqueEligible.size,
      eligibleCount: eligibleTickets.length,
    };
  }

  function formatTicketList(tickets) {
    return tickets.map((t) => `${t.num} ${t.name}`).join('\n');
  }

  // ---------- Winner Serialization / Parsing ----------
  function serializeWinners(includeHeaders = true) {
    const lines = [];
    for (const prize of state.config.prizes) {
      const list = state.winnersByPrize[prize.id] || [];
      if (includeHeaders) {
        if (list.length > 0 || prize.id === state.selectedPrizeId) {
          lines.push(`=====${prize.name}=====`);
          for (const name of list) lines.push(name);
        }
      } else {
        for (const name of list) lines.push(name);
      }
    }
    return lines.join('\n');
  }

  function parseWinnersText(text) {
    const nextWinners = {};
    const addedPrizes = [];
    const nameToPrizeId = new Map(state.config.prizes.map((p) => [p.name.trim(), p.id]));
    let activePrizeId = state.selectedPrizeId;

    const lines = String(text || '').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      const headerMatch = line.match(/^={2,}\s*(.+?)\s*={2,}$/);
      if (headerMatch) {
        const prizeName = headerMatch[1].trim();
        if (!prizeName) continue;
        if (nameToPrizeId.has(prizeName)) {
          activePrizeId = nameToPrizeId.get(prizeName);
        } else {
          const newId = generatePrizeId();
          state.config.prizes.push({ id: newId, name: prizeName });
          nameToPrizeId.set(prizeName, newId);
          activePrizeId = newId;
          addedPrizes.push(prizeName);
        }
        if (!nextWinners[activePrizeId]) {
          nextWinners[activePrizeId] = [];
        }
        continue;
      }

      if (!nextWinners[activePrizeId]) {
        nextWinners[activePrizeId] = [];
      }
      nextWinners[activePrizeId].push(line);
    }

    return { nextWinners, addedPrizes };
  }

  function generatePrizeId() {
    const existing = new Set(state.config.prizes.map((p) => p.id));
    for (let code = 65; code <= 90; code += 1) {
      const letter = String.fromCharCode(code);
      if (!existing.has(letter)) return letter;
    }
    let idx = 1;
    while (existing.has(`P${idx}`)) idx += 1;
    return `P${idx}`;
  }

  // ---------- RNG ----------
  function cryptoRandomInt(max) {
    if (max <= 1) return 0;
    const range = 0x100000000;
    const limit = range - (range % max);
    const buf = new Uint32Array(1);
    let value;
    do {
      crypto.getRandomValues(buf);
      value = buf[0];
    } while (value >= limit);
    return value % max;
  }

  async function pickRandomIndex(max) {
    if (max <= 1) return 0;
    if (state.config.rngMode === 'crypto') {
      return cryptoRandomInt(max);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const url = `https://www.random.org/integers/?num=1&min=1&max=${max}&col=1&base=10&format=plain&rnd=new`;
    try {
      const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = (await res.text()).trim();
      const num = parseInt(text, 10);
      if (!Number.isFinite(num) || num < 1 || num > max) {
        throw new Error('Invalid random.org response');
      }
      return num - 1;
    } catch (_) {
      showToast('random.org 暫時無法連線，已自動改用本機安全亂數', 'warning', 3600);
      return cryptoRandomInt(max);
    } finally {
      clearTimeout(timer);
    }
  }

  // ---------- Fisher-Yates Shuffle ----------
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = cryptoRandomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // ---------- Canvas Slot Machine ----------
  const SPIN_CHARS = 'AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTtUuVvWwXxYyZz0123456789★♥◆●';

  function resizeCanvas() {
    const canvas = el.slotCanvas;
    if (!canvas) return { width: 800, height: 260, ctx: null };
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, Math.floor(rect.width || canvas.clientWidth || 800));
    const height = Math.max(180, Math.floor(rect.height || canvas.clientHeight || 260));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return { width, height, ctx };
  }

  function computeScale(ctx, chars, width, height) {
    const baseMax = Math.min(48, Math.max(26, Math.floor(height * 0.17)));
    const availableW = width - 48;
    let totalUnits = 0;
    for (const ch of chars) {
      totalUnits += ch.charCodeAt(0) > 127 ? 1.12 : 0.72;
    }
    const fitScale = totalUnits > 0 ? Math.floor(availableW / totalUnits) : baseMax;
    const scale = Math.max(16, Math.min(baseMax, fitScale));
    if (ctx) {
      ctx.font = `700 ${scale}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
    }
    return scale;
  }

  function computePositions(chars, scale, width) {
    const widths = chars.map((ch) => (ch.charCodeAt(0) > 127 ? scale * 1.1 : scale * 0.68));
    const totalWidth = widths.reduce((a, b) => a + b, 0);
    let cursor = (width - totalWidth) / 2;
    return widths.map((w) => {
      const center = cursor + w / 2;
      cursor += w;
      return center;
    });
  }

  function drawBand(ctx, width, height, scale) {
    const bandHeight = Math.round(scale * 1.42);
    const bandY = Math.round((height - bandHeight) / 2);

    ctx.fillStyle = '#fdfaff';
    ctx.fillRect(0, 0, width, height);

    const grad = ctx.createLinearGradient(0, bandY, width, bandY + bandHeight);
    grad.addColorStop(0, '#6b3997');
    grad.addColorStop(0.5, '#864bb5');
    grad.addColorStop(1, '#6b3997');
    ctx.fillStyle = grad;
    ctx.fillRect(0, bandY, width, bandHeight);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(0, bandY, width, 2);
    ctx.fillRect(0, bandY + bandHeight - 2, width, 2);
  }

  function stopAnimation() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function renderStaticText(text) {
    stopAnimation();
    currentDisplayText = text;
    const { width, height, ctx } = resizeCanvas();
    if (!ctx) return;

    const chars = Array.from(text);
    const scale = computeScale(ctx, chars, width, height);
    const positions = computePositions(chars, scale, width);

    drawBand(ctx, width, height, scale);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 1;
    ctx.font = `700 ${scale}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;

    for (let i = 0; i < chars.length; i += 1) {
      ctx.fillText(chars[i], positions[i], height / 2 + 1);
    }
  }

  function spinToText(text) {
    stopAnimation();
    currentDisplayText = text;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      renderStaticText(text);
      return Promise.resolve();
    }

    const { width, height, ctx } = resizeCanvas();
    if (!ctx) return Promise.resolve();

    const targetChars = Array.from(text);
    const reel = Array.from(new Set(Array.from(SPIN_CHARS).concat(targetChars)));
    shuffle(reel);

    const charIndexMap = new Map();
    reel.forEach((ch, idx) => charIndexMap.set(ch, idx));

    const scale = computeScale(ctx, targetChars, width, height);
    const positions = computePositions(targetChars, scale, width);
    const breaks = 0.0036;
    const endSpeed = 0.045;
    const firstLetter = 95;
    const delay = Math.max(8, Math.min(20, Math.floor(150 / Math.max(targetChars.length, 1))));

    const offsets = new Array(targetChars.length);
    const velocities = new Array(targetChars.length);
    for (let i = 0; i < targetChars.length; i += 1) {
      const f = firstLetter + delay * i;
      velocities[i] = endSpeed + breaks * f;
      offsets[i] = -((1 + f) * (breaks * f + 2 * endSpeed)) / 2;
    }

    return new Promise((resolve) => {
      const step = () => {
        const size = resizeCanvas();
        const c = size.ctx;
        if (!c) {
          stopAnimation();
          resolve();
          return;
        }
        const curScale = computeScale(c, targetChars, size.width, size.height);
        const curPositions = computePositions(targetChars, curScale, size.width);
        const rowHeight = curScale * 1.25;
        const maxRows = Math.ceil(size.height / 2 / rowHeight);

        drawBand(c, size.width, size.height, curScale);
        c.textBaseline = 'middle';
        c.textAlign = 'center';

        let allSettled = true;

        for (let i = 0; i < targetChars.length; i += 1) {
          let o = offsets[i];
          const settled = velocities[i] === 0 && o === 0;
          if (!settled) allSettled = false;

          let frac = o;
          while (frac < 0) frac += 1;
          frac %= 1;

          const targetIdx = charIndexMap.get(targetChars[i]) || 0;

          for (let j = -maxRows; j <= maxRows; j += 1) {
            let idx = (targetIdx + j - Math.floor(offsets[i])) % reel.length;
            if (idx < 0) idx += reel.length;

            const dist = Math.abs(j + frac);
            const isCenter = j === 0 && settled;
            const alpha = isCenter ? 1 : Math.max(0, 1 - dist / (maxRows + 0.6));
            if (alpha <= 0.04) continue;

            c.globalAlpha = isCenter ? 1 : alpha * 0.65;
            c.fillStyle = isCenter || (j === 0 && dist < 0.35) ? '#ffffff' : '#7b5aa0';
            const fontSize = isCenter ? curScale : Math.max(12, curScale * (0.65 + 0.35 * alpha));
            c.font = `700 ${fontSize}px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`;
            c.fillText(reel[idx], curPositions[i], size.height / 2 + (j + frac) * rowHeight + 1);
          }

          if (!settled) {
            offsets[i] += velocities[i];
            velocities[i] -= breaks;
            if (velocities[i] < endSpeed) {
              offsets[i] = 0;
              velocities[i] = 0;
            }
          }
        }

        c.globalAlpha = 1;

        if (allSettled) {
          stopAnimation();
          renderStaticText(text);
          resolve();
        } else {
          rafId = requestAnimationFrame(step);
        }
      };

      rafId = requestAnimationFrame(step);
    });
  }

  function triggerLeverAnimation() {
    el.leverBtn.classList.remove('is-pulling');
    void el.leverBtn.offsetWidth;
    el.leverBtn.classList.add('is-pulling');
  }

  // ---------- Rendering ----------
  function renderHeader() {
    el.siteTitle.textContent = state.config.title;
    el.rngBadge.textContent = state.config.rngMode === 'crypto'
      ? '本機安全亂數 crypto'
      : 'random.org + 本機備援';
  }

  function renderMode() {
    const isHand = state.mode === 'hand';
    el.autoPoolPane.classList.toggle('is-hidden', isHand);
    el.handPoolPane.classList.toggle('is-hidden', !isHand);
    el.poolTitleText.textContent = isHand ? '待抽獎名單（手動）' : '待抽獎名單';
    el.modeToggleLabel.textContent = isHand ? '切回自動模式' : '手動模式';
    el.modeToggleBtn.classList.toggle('is-active', isHand);
  }

  function renderParticipants() {
    const rawParsed = parseRawParticipants(state.rawInput);
    el.rawStatsBadge.textContent = rawParsed.skippedLines > 0
      ? `${rawParsed.totalPeople} 人 / ${rawParsed.totalTickets} 籤（略過 ${rawParsed.skippedLines} 行）`
      : `${rawParsed.totalPeople} 人 / ${rawParsed.totalTickets} 籤`;

    const pool = getPoolData();
    if (state.mode === 'auto') {
      el.autoPoolTextarea.value = formatTicketList(pool.eligibleTickets);
    }
    el.poolStatsBadge.textContent = `可抽 ${pool.eligiblePeople} 人 / ${pool.eligibleCount} 籤`;
  }

  function renderAwardSelect() {
    el.awardSelect.innerHTML = '';
    for (const prize of state.config.prizes) {
      const opt = document.createElement('option');
      opt.value = prize.id;
      opt.textContent = prize.name;
      if (prize.id === state.selectedPrizeId) opt.selected = true;
      el.awardSelect.appendChild(opt);
    }
  }

  function renderWinners() {
    const total = getTotalWinnerCount();
    el.totalWinnersBadge.textContent = `總計 ${total} 位`;

    // Overview badges
    el.prizeBadges.innerHTML = '';
    for (const prize of state.config.prizes) {
      const count = (state.winnersByPrize[prize.id] || []).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `prize-badge${prize.id === state.selectedPrizeId ? ' is-selected' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(prize.id === state.selectedPrizeId));

      const nameSpan = document.createElement('span');
      nameSpan.textContent = prize.name;
      const countSpan = document.createElement('span');
      countSpan.className = 'prize-badge-count';
      countSpan.textContent = String(count);

      btn.appendChild(nameSpan);
      btn.appendChild(countSpan);
      btn.addEventListener('click', () => {
        state.selectedPrizeId = prize.id;
        saveState();
        renderAwardSelect();
        renderWinners();
      });
      el.prizeBadges.appendChild(btn);
    }

    // Structured list
    el.winnersStructured.innerHTML = '';
    for (const prize of state.config.prizes) {
      const list = state.winnersByPrize[prize.id] || [];
      const group = document.createElement('div');
      group.className = `winner-group${prize.id === state.selectedPrizeId ? ' is-active' : ''}`;

      const head = document.createElement('div');
      head.className = 'winner-group-head';
      const titleSpan = document.createElement('span');
      titleSpan.textContent = prize.name;
      const countSpan = document.createElement('span');
      countSpan.textContent = `${list.length} 位`;
      head.appendChild(titleSpan);
      head.appendChild(countSpan);
      group.appendChild(head);

      if (list.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'winner-group-empty';
        empty.textContent = '尚未抽出';
        group.appendChild(empty);
      } else {
        const pills = document.createElement('div');
        pills.className = 'winner-pills';
        list.forEach((name, idx) => {
          const pill = document.createElement('span');
          pill.className = 'winner-pill';

          const label = document.createElement('span');
          label.textContent = name;

          const removeBtn = document.createElement('button');
          removeBtn.type = 'button';
          removeBtn.className = 'winner-pill-remove';
          removeBtn.setAttribute('aria-label', `移除 ${name}`);
          removeBtn.title = `移除 ${name} 並退回抽獎名單`;
          removeBtn.textContent = '×';
          removeBtn.addEventListener('click', () => removeWinnerAt(prize.id, idx));

          pill.appendChild(label);
          pill.appendChild(removeBtn);
          pills.appendChild(pill);
        });
        group.appendChild(pills);
      }
      el.winnersStructured.appendChild(group);
    }

    // Auto filter button
    el.autoFilterBtn.classList.toggle('is-active', state.autoFilter);
    el.autoFilterBtn.setAttribute('aria-pressed', String(state.autoFilter));
    el.autoFilterBtn.textContent = state.autoFilter ? '自動過濾：開啟' : '自動過濾：關閉';

    // Edit mode toggle
    el.winnersStructured.classList.toggle('is-hidden', isWinnerEditMode);
    el.winnersEditPane.classList.toggle('is-hidden', !isWinnerEditMode);
    el.winnerEditToggleBtn.classList.toggle('is-active', isWinnerEditMode);
    el.winnerEditLabel.textContent = isWinnerEditMode ? '儲存名單' : '文字編輯';
    el.winnerHintText.textContent = isWinnerEditMode
      ? '編輯格式：=====獎項名稱===== 下方每行一位得獎者，完成後按右上角「儲存名單」'
      : '點擊獎項標籤切換當前獎項，點擊名字旁的 × 可單筆移除並退回名單';
  }

  function renderAll() {
    renderHeader();
    el.excelInput.value = state.rawInput;
    el.handPoolTextarea.value = state.handInput;
    renderMode();
    renderAwardSelect();
    renderWinners();
    renderParticipants();
  }

  // ---------- Actions ----------
  function convertParticipants(showNotice = true) {
    state.rawInput = el.excelInput.value;
    const parsed = parseRawParticipants(state.rawInput);
    saveState();
    renderParticipants();
    if (showNotice) {
      if (parsed.totalTickets === 0) {
        showToast('未找到有效名單，請確認格式為「名字 數量」', 'warning');
      } else if (parsed.skippedLines > 0) {
        showToast(`已轉換 ${parsed.totalPeople} 人 / ${parsed.totalTickets} 籤（略過 ${parsed.skippedLines} 行格式不符）`, 'info');
      } else {
        showToast(`已轉換 ${parsed.totalPeople} 人 / ${parsed.totalTickets} 籤`, 'success');
      }
    }
  }

  function addWinner(prizeId, winnerName) {
    if (!state.winnersByPrize[prizeId]) {
      state.winnersByPrize[prizeId] = [];
    }
    state.winnersByPrize[prizeId].push(winnerName);
    state.drawHistory.push({ prizeId, name: winnerName });
    saveState();
    renderWinners();
    renderParticipants();
  }

  function removeWinnerAt(prizeId, index) {
    const list = state.winnersByPrize[prizeId];
    if (!list || index < 0 || index >= list.length) return;
    const [removed] = list.splice(index, 1);

    for (let i = state.drawHistory.length - 1; i >= 0; i -= 1) {
      if (state.drawHistory[i].prizeId === prizeId && state.drawHistory[i].name === removed) {
        state.drawHistory.splice(i, 1);
        break;
      }
    }

    saveState();
    renderWinners();
    renderParticipants();
    showToast(`${removed} 已回到天台 準備開飛`, 'success');
  }

  function undoLastDraw() {
    if (isWinnerEditMode) {
      showToast('請先儲存中獎者名單', 'error');
      return;
    }

    while (state.drawHistory.length > 0) {
      const last = state.drawHistory.pop();
      const list = state.winnersByPrize[last.prizeId] || [];
      const idx = list.lastIndexOf(last.name);
      if (idx !== -1) {
        list.splice(idx, 1);
        state.selectedPrizeId = last.prizeId;
        saveState();
        renderAwardSelect();
        renderWinners();
        renderParticipants();
        showToast(`${last.name} 已回到天台 準備開飛`, 'success');
        return;
      }
    }

    const activeList = state.winnersByPrize[state.selectedPrizeId] || [];
    if (activeList.length > 0) {
      const removed = activeList.pop();
      saveState();
      renderWinners();
      renderParticipants();
      showToast(`${removed} 已回到天台 準備開飛`, 'success');
      return;
    }

    showToast('準備抽出第一位幸運兒', 'info');
  }

  function toggleWinnerEditMode() {
    if (!isWinnerEditMode) {
      isWinnerEditMode = true;
      el.winnerEditTextarea.value = serializeWinners(true);
      renderWinners();
      el.winnerEditTextarea.focus();
      showToast('進入文字編輯模式，修改完成請按「儲存名單」', 'info');
      return;
    }

    const { nextWinners, addedPrizes } = parseWinnersText(el.winnerEditTextarea.value);
    state.winnersByPrize = nextWinners;
    state.drawHistory = [];
    isWinnerEditMode = false;
    saveState();
    renderAwardSelect();
    renderWinners();
    renderParticipants();
    if (addedPrizes.length > 0) {
      showToast(`已儲存名單並自動新增獎項：${addedPrizes.join('、')}`, 'success');
    } else {
      showToast('成功儲存中獎名單', 'success');
    }
  }

  async function play() {
    if (isPlaying) return;
    if (isWinnerEditMode) {
      showToast('請先儲存中獎者名單', 'error');
      return;
    }

    isPlaying = true;
    el.leverBtn.disabled = true;
    el.leverCaption.textContent = '抽獎中...';
    triggerLeverAnimation();

    try {
      const pool = getPoolData();
      if (pool.allTickets.length === 0) {
        showToast('請先輸入抽獎者名單', 'error');
        await spinToText(state.config.emptyText);
        return;
      }
      if (pool.eligibleTickets.length === 0) {
        showToast('所有參與者皆已中獎！', 'warning');
        await spinToText(state.config.fallbackText);
        return;
      }

      const candidates = shuffle([...pool.eligibleTickets]);
      const chosenIdx = await pickRandomIndex(candidates.length);
      const chosen = candidates[chosenIdx];
      const displayLabel = `${chosen.num} ${chosen.name}`;
      const activePrize = state.config.prizes.find((p) => p.id === state.selectedPrizeId);

      await spinToText(displayLabel);
      addWinner(state.selectedPrizeId, chosen.name);
      showToast(`恭喜 ${chosen.name} 獲得「${activePrize ? activePrize.name : ''}」！`, 'success', 3800);
    } finally {
      isPlaying = false;
      el.leverBtn.disabled = false;
      el.leverCaption.textContent = '拉我抽獎';
    }
  }

  // ---------- Modals ----------
  function openModal(dialog) {
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function closeModal(dialog) {
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }

  function renderPrizesEditor() {
    el.prizesEditorList.innerHTML = '';
    draftPrizes.forEach((prize, idx) => {
      const row = document.createElement('div');
      row.className = 'prize-editor-row';

      const indexSpan = document.createElement('span');
      indexSpan.className = 'prize-editor-index';
      indexSpan.textContent = `${idx + 1}.`;

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'field-input';
      input.value = prize.name;
      input.placeholder = '請輸入獎項名稱';
      input.required = true;
      input.addEventListener('input', () => {
        draftPrizes[idx].name = input.value;
      });

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'prize-row-btn';
      upBtn.title = '上移';
      upBtn.textContent = '↑';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', () => {
        [draftPrizes[idx - 1], draftPrizes[idx]] = [draftPrizes[idx], draftPrizes[idx - 1]];
        renderPrizesEditor();
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'prize-row-btn';
      downBtn.title = '下移';
      downBtn.textContent = '↓';
      downBtn.disabled = idx === draftPrizes.length - 1;
      downBtn.addEventListener('click', () => {
        [draftPrizes[idx], draftPrizes[idx + 1]] = [draftPrizes[idx + 1], draftPrizes[idx]];
        renderPrizesEditor();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'prize-row-btn prize-row-btn--danger';
      delBtn.title = '刪除獎項';
      delBtn.textContent = '×';
      delBtn.disabled = draftPrizes.length <= 1;
      delBtn.addEventListener('click', () => {
        draftPrizes.splice(idx, 1);
        renderPrizesEditor();
      });

      row.appendChild(indexSpan);
      row.appendChild(input);
      row.appendChild(upBtn);
      row.appendChild(downBtn);
      row.appendChild(delBtn);
      el.prizesEditorList.appendChild(row);
    });
  }

  function openSettings() {
    el.settingTitle.value = state.config.title;
    el.settingRngMode.value = state.config.rngMode;
    el.settingWelcomeText.value = state.config.welcomeText;
    el.settingEmptyText.value = state.config.emptyText;
    el.settingFallbackText.value = state.config.fallbackText;
    draftPrizes = state.config.prizes.map((p) => ({ ...p }));
    renderPrizesEditor();
    openModal(el.settingsDialog);
  }

  function saveSettings(evt) {
    evt.preventDefault();
    const cleanedPrizes = draftPrizes
      .map((p) => ({ id: p.id, name: p.name.trim() }))
      .filter((p) => p.name);

    if (cleanedPrizes.length === 0) {
      showToast('至少需要保留一個獎項', 'error');
      return;
    }

    const oldWelcome = state.config.welcomeText;
    state.config = {
      title: el.settingTitle.value.trim() || DEFAULT_CONFIG.title,
      rngMode: el.settingRngMode.value === 'crypto' ? 'crypto' : 'random_org',
      welcomeText: el.settingWelcomeText.value.trim() || DEFAULT_CONFIG.welcomeText,
      emptyText: el.settingEmptyText.value.trim() || DEFAULT_CONFIG.emptyText,
      fallbackText: el.settingFallbackText.value.trim() || DEFAULT_CONFIG.fallbackText,
      prizes: cleanedPrizes,
    };

    const validIds = new Set(cleanedPrizes.map((p) => p.id));
    for (const id of Object.keys(state.winnersByPrize)) {
      if (!validIds.has(id)) {
        delete state.winnersByPrize[id];
      }
    }
    state.drawHistory = state.drawHistory.filter((item) => validIds.has(item.prizeId));
    if (!validIds.has(state.selectedPrizeId)) {
      state.selectedPrizeId = cleanedPrizes[0].id;
    }

    saveState();
    renderHeader();
    renderAwardSelect();
    renderWinners();
    renderParticipants();
    if (currentDisplayText === oldWelcome) {
      renderStaticText(state.config.welcomeText);
    }
    closeModal(el.settingsDialog);
    showToast('已儲存活動與獎項設定', 'success');
  }

  function bindEvents() {
    // Converter
    el.convertBtn.addEventListener('click', () => convertParticipants(true));
    el.excelInput.addEventListener('input', () => {
      state.rawInput = el.excelInput.value;
      saveState();
      const parsed = parseRawParticipants(state.rawInput);
      el.rawStatsBadge.textContent = parsed.skippedLines > 0
        ? `${parsed.totalPeople} 人 / ${parsed.totalTickets} 籤（略過 ${parsed.skippedLines} 行）`
        : `${parsed.totalPeople} 人 / ${parsed.totalTickets} 籤`;
    });

    // Pool mode & manual input
    el.modeToggleBtn.addEventListener('click', () => {
      state.mode = state.mode === 'auto' ? 'hand' : 'auto';
      saveState();
      renderMode();
      renderParticipants();
      showToast(state.mode === 'hand' ? '進入手動輸入模式' : '進入自動轉換模式', 'info');
    });
    el.handPoolTextarea.addEventListener('input', () => {
      state.handInput = el.handPoolTextarea.value;
      saveState();
      renderParticipants();
    });
    el.copyPoolBtn.addEventListener('click', () => {
      copyText(el.autoPoolTextarea.value, '成功複製待抽獎名單');
    });
    el.copyHandPoolBtn.addEventListener('click', () => {
      copyText(el.handPoolTextarea.value, '成功複製手動名單');
    });

    // Winners actions
    el.winnerEditToggleBtn.addEventListener('click', toggleWinnerEditMode);
    el.undoBtn.addEventListener('click', undoLastDraw);
    el.autoFilterBtn.addEventListener('click', () => {
      state.autoFilter = !state.autoFilter;
      saveState();
      renderWinners();
      renderParticipants();
      showToast(state.autoFilter ? '自動過濾已中獎者' : '停止自動過濾', 'success');
    });
    el.copyWinnersBtn.addEventListener('click', () => {
      if (isWinnerEditMode) {
        showToast('請先儲存中獎者名單', 'error');
        return;
      }
      copyText(serializeWinners(true), '成功複製中獎名單');
    });
    el.copyWinnerNamesBtn.addEventListener('click', () => {
      if (isWinnerEditMode) {
        showToast('請先儲存中獎者名單', 'error');
        return;
      }
      copyText(serializeWinners(false), '成功複製中獎者名字');
    });
    el.exportWinnersBtn.addEventListener('click', () => {
      if (isWinnerEditMode) {
        showToast('請先儲存中獎者名單', 'error');
        return;
      }
      const content = serializeWinners(true);
      if (!content.trim()) {
        showToast('目前沒有中獎資料可匯出', 'warning');
        return;
      }
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadTextFile(`raffle-winners-${dateStr}.txt`, content);
      showToast('已匯出中獎名單文字檔', 'success');
    });

    // Slot machine
    el.awardSelect.addEventListener('change', () => {
      state.selectedPrizeId = el.awardSelect.value;
      saveState();
      renderWinners();
    });
    el.leverBtn.addEventListener('click', play);

    // Settings dialog
    el.openSettingsBtn.addEventListener('click', openSettings);
    el.closeSettingsBtn.addEventListener('click', () => closeModal(el.settingsDialog));
    el.cancelSettingsBtn.addEventListener('click', () => closeModal(el.settingsDialog));
    el.settingsForm.addEventListener('submit', saveSettings);
    el.addPrizeBtn.addEventListener('click', () => {
      const used = new Set(draftPrizes.map((p) => p.id));
      let nextId = '';
      for (let code = 65; code <= 90; code += 1) {
        const ch = String.fromCharCode(code);
        if (!used.has(ch)) {
          nextId = ch;
          break;
        }
      }
      if (!nextId) {
        let n = 1;
        while (used.has(`P${n}`)) n += 1;
        nextId = `P${n}`;
      }
      draftPrizes.push({ id: nextId, name: '' });
      renderPrizesEditor();
      const inputs = el.prizesEditorList.querySelectorAll('input');
      if (inputs.length > 0) inputs[inputs.length - 1].focus();
    });
    el.restoreDefaultSettingsBtn.addEventListener('click', () => {
      const defaults = cloneDefaultConfig();
      el.settingTitle.value = defaults.title;
      el.settingRngMode.value = defaults.rngMode;
      el.settingWelcomeText.value = defaults.welcomeText;
      el.settingEmptyText.value = defaults.emptyText;
      el.settingFallbackText.value = defaults.fallbackText;
      draftPrizes = defaults.prizes;
      renderPrizesEditor();
      showToast('已帶入五週年預設值，請按「儲存設定」生效', 'info');
    });
    el.settingsDialog.addEventListener('click', (evt) => {
      if (evt.target === el.settingsDialog) closeModal(el.settingsDialog);
    });

    // Reset dialog
    el.openResetBtn.addEventListener('click', () => openModal(el.resetDialog));
    el.closeResetBtn.addEventListener('click', () => closeModal(el.resetDialog));
    el.cancelResetBtn.addEventListener('click', () => closeModal(el.resetDialog));
    el.resetWinnersOnlyBtn.addEventListener('click', () => {
      state.winnersByPrize = {};
      state.drawHistory = [];
      isWinnerEditMode = false;
      saveState();
      renderWinners();
      renderParticipants();
      renderStaticText(state.config.welcomeText);
      closeModal(el.resetDialog);
      showToast('已清空「中獎名單」與抽獎紀錄', 'success');
    });
    el.resetAllDataBtn.addEventListener('click', () => {
      state.rawInput = '';
      state.handInput = '';
      state.winnersByPrize = {};
      state.drawHistory = [];
      isWinnerEditMode = false;
      saveState();
      renderAll();
      renderStaticText(state.config.welcomeText);
      closeModal(el.resetDialog);
      showToast('已清空待抽獎名單與中獎名單', 'success');
    });
    el.resetDialog.addEventListener('click', (evt) => {
      if (evt.target === el.resetDialog) closeModal(el.resetDialog);
    });

    // Responsive canvas resize
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!isPlaying) renderStaticText(currentDisplayText);
      }, 120);
    });
  }

  // ---------- Init ----------
  bindEvents();
  renderAll();
  renderStaticText(state.config.welcomeText);
})();
