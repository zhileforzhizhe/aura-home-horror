/* ================================================================
   AuraHome —— 滚动腐败引擎 v5
   恐怖区 = 五幕互动游戏：
   推门 / 手电筒长廊 / 别眨眼 / 会回应的脸墙 / 对话与逃跑
   ================================================================ */
(() => {
  'use strict';

  const $  = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp  = (a, b, t) => a + (b - a) * t;
  const rand  = (a, b) => a + Math.random() * (b - a);
  const pick  = a => a[Math.floor(Math.random() * a.length)];

  const body = document.body;
  const docEl = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = matchMedia('(hover: none)').matches;

  /* ---------- 元素 ---------- */
  const progress   = $('#progress');
  const flashEl    = $('#flash');
  const subliminal = $('#subliminal');
  const sublSpan   = $('#subliminal span');
  const soundBtn   = $('#soundToggle');
  const reticle    = $('#reticle');
  const whisperLay = $('#whisperLayer');
  const fakeDialog = $('#fakeDialog');
  const jumpscare  = $('#jumpscare');
  const jsFace     = $('#jsFace');
  const jsStats    = $('#jsStats');
  const typerEl    = $('#typer');
  const faceSvg    = $('#face');
  const hTitle     = $('#hTitle');
  const distanceEl = $('#distance');
  const distVal    = $('#distVal');
  const toastEl    = $('#toast');

  /* ---------- SVG 图标（无 emoji） ---------- */
  const ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>';
  const ICON_ON  = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';

  /* ---------- 状态 ---------- */
  let p = 0;                 // 滚动进度 0..1
  let stage = 0;             // 腐败阶段 0..5
  let jumped = false;        // jumpscare 是否已触发
  let jsLocked = false;      // 结局锁定：触发后不再允许滚动撤销
  let dialogShown = false;   // 假客服弹窗是否已出现
  let camShown = false;      // 假摄像头弹窗是否已出现
  let freezeShown = false;   // 假死机是否已出现

  // 结算统计
  const t0 = performance.now();
  let maxP = 0, runClicks = 0, wallOpens = 0;
  const jsActive = () => jumpscare.classList.contains('active');

  let mx = innerWidth / 2, my = innerHeight * 0.4, hasMouse = false;
  let pointerDown = false;
  let rx = mx, ry = my;      // 准星位置

  const STAGE_TH = [0.07, 0.18, 0.31, 0.46, 0.60];
  const JS_TH = 0.995;
  const DIALOG_TH = 0.36;
  const CAM_TH = 0.45;
  const FREEZE_TH = 0.56;
  const TERMINAL_TH = 0.63;

  /* ---------- 闪烁字符集 ---------- */
  const GLITCH_CHARS = '▓▒░#@%&?!ΨЖ蠱𰻝𪚥龘';
  const SCR = '▓▒░#@%&?!ΩΨ';

  /* ================================================================
     全局提示 toast
     ================================================================ */
  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }

  /* ================================================================
     每次访问随机化——同一个网站，每次打开都不一样
     ================================================================ */
  const SESSION_ID = String(Math.floor(rand(1000000, 9999999)));
  function shuffle(a) {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 在线人数：每次不同，还会实时漂移
  let onlineN = Math.floor(rand(9800, 15600));
  const onlineSpan = document.querySelector('.online span[data-alt]');
  if (onlineSpan) onlineSpan.textContent = '当前在线：' + onlineN.toLocaleString('zh-CN') + ' 人';
  setInterval(() => {
    if (!onlineSpan || onlineSpan.dataset.done) return;
    onlineN = Math.max(3000, onlineN + Math.floor(rand(-40, 55)));
    onlineSpan.textContent = '当前在线：' + onlineN.toLocaleString('zh-CN') + ' 人';
  }, 5000);

  // 家庭数量统计（黑化后变成 +1）
  const statNumEl = document.querySelector('.stat-num');
  if (statNumEl) {
    const base = Math.floor(rand(1800000, 2400000));
    statNumEl.textContent = base.toLocaleString('zh-CN') + '+';
    statNumEl.dataset.alt = (base + 1).toLocaleString('zh-CN');
  }

  // 用户评价：每次随机 3 条（含各自对应的黑化版本）
  const VOICE_POOL = [
    { t: '"装了 AuraHome 之后，晚上睡觉踏实多了。"', a: '"装了 AuraHome 之后，摄像头半夜自己转向了床。"' },
    { t: '"识别特别准，连我家猫都认识！"', a: '"识别特别准。可我从来没养过猫。"' },
    { t: '"客服响应很快，很有安全感。"', a: '"客服说没有这个功能。那每晚跟我说话的是谁？"' },
    { t: '"夜视很清晰，孩子一哭马上就知道。"', a: '"夜视太清晰了。它连我梦到什么都看得见。"' },
    { t: '"安装只花了十分钟。"', a: '"装上只花十分钟。拆下来用了三天——螺丝会自己长回去。"' },
    { t: '"离家模式很安心。"', a: '"我从没用过离家模式。可它显示，我每天都不在家。"' },
    { t: '"语音助手很温柔。"', a: '"那个声音不是我们设置的。它自己学会的。"' },
  ];
  shuffle(VOICE_POOL).slice(0, 3).forEach((v, i) => {
    const el = $$('.voice-text')[i];
    if (el) { el.textContent = v.t; el.dataset.alt = v.a; }
  });

  // 新闻：每次随机 3 条 + 随机日期
  const NEWS_POOL = [
    { d: '产品', t: 'AuraHome 发布第三代夜视引擎', x: '全新光子传感器，星光环境下依旧清晰如昼。',
      ta: '第三代夜视引擎：全黑之中，它也能看清你',
      xa: '「我们解决了黑暗的问题。」发布会上，工程师笑着说。没有人注意到，他的眼睛没有反光。' },
    { d: '获奖', t: 'X1 斩获 2026 年度设计金奖', x: '评审团评价：克制、温和、融入一切。',
      ta: '获奖理由：没有人发现它在看',
      xa: '评委一致认为：它安静、耐心、无处不在。像极了我们每个人身边那个从不开口的东西。' },
    { d: '深度', t: '我们和 1000 个独居家庭聊了聊', x: '独居不该等于孤单。这是他们的故事。',
      ta: '1000 个独居家庭。名单已同步给它。',
      xa: '他们说自己不再孤独。我们问为什么，他们指了指摄像头。摄像头没有亮。' },
    { d: '里程碑', t: '全球设备在线率突破 99.99%', x: '每一台设备，每一秒，都在。',
      ta: '在线率 100%——包括那些已注销的账号',
      xa: '我们下线了 3000 台问题设备。第二天，它们自己重新上线了。' },
    { d: '公告', t: 'AuraHome 将出席世界安防峰会', x: '与全球伙伴分享「静默守护」理念。',
      ta: '峰会主题：如何让人自愿被看',
      xa: '台下坐了 2000 人。演讲结束时，没有人鼓掌，也没有人离开。' },
  ];
  shuffle(NEWS_POOL).slice(0, 3).forEach((n, i) => {
    const c = $$('.news-card')[i];
    if (!c) return;
    const dt = '2026.' + String(Math.floor(rand(1, 12))).padStart(2, '0') + '.' +
               String(Math.floor(rand(1, 28))).padStart(2, '0');
    c.querySelector('.news-date').textContent = dt + ' · ' + n.d;
    const title = c.querySelector('.news-title');
    const ex = c.querySelector('.news-ex');
    title.textContent = n.t; title.dataset.alt = n.ta;
    ex.textContent = n.x; ex.dataset.alt = n.xa;
  });

  // 长廊暗语：每次随机 4 句 + 随机位置
  const FL_TEXT_POOL = [
    '它数过你的呼吸：47 次/夜', '别找门了。先看看身后', '上一个访客，走到了这里',
    '再往下，光会变暗', '你的房间，现在比这里亮吗', '它喜欢走在你光圈的边上',
    '光移太快，会惊醒它们', '别数了。你数不完的', '门不是出口', '你已经看过这面墙两次了',
    '它就在光圈外一步的地方',
  ];
  shuffle(FL_TEXT_POOL).slice(0, 4).forEach((t, i) => {
    const el = $$('.fl-text')[i];
    if (!el) return;
    el.textContent = t;
    el.style.left = rand(5, 56) + '%';
    el.style.right = 'auto';
    el.style.top = rand(18, 80) + '%';
  });

  // 假客服弹窗的问题
  const fdBodyEl = document.querySelector('.fd-body');
  if (fdBodyEl) fdBodyEl.innerHTML = '检测到异常观看行为。<br>' + pick([
    '是你在看屏幕，还是屏幕在看你？',
    '凌晨还醒着浏览的，通常不是活人。你是吗？',
    '你家的门，现在锁好了吗？',
  ]);

  // 恐怖区入口标题 / 结局文案
  const hTitleEl = document.querySelector('#hTitle');
  if (hTitleEl) hTitleEl.textContent = pick(['你̷终于̕来了̸', '等̕到̸你了̷', '又̕见̸面了̷']);
  const jsLineEl = document.querySelector('.js-line');
  if (jsLineEl) jsLineEl.textContent = pick([
    '现在，它认识你了。', '找到你了。', '你回来了。它就知道你会回来。',
  ]);

  // 打字机剧本：每次三选一
  const TYPER_SCRIPTS = [
    ['你好。', '我们看你一路滚了下来。', '你看到的每一屏，我们也都在看。', '门就在下面。', '推开它。', '别怕。我们都在等你。'],
    ['你来晚了。', '上一个访客刚走。', '不，不是走。', '门在下面。', '这次别犹豫。', '它不喜欢等人。'],
    ['欢迎回来。', '……你不是回来过吗？', '没关系。它不介意。', '门还开着。', '它一直给你留着。'],
  ];

  // 最终房间：随机问句 + 回应 + 被拽回次数
  const FIN_QS = ['你为什么还在这里？', '你知道下面还有什么吗？', '要不要留下来？', '你家的门锁好了吗？'];
  const FIN_Q = pick(FIN_QS);
  const FIN_LEAVE = [
    ['门？', '你身后没有门。从来没有。'],
    ['回去？', '楼上的页面已经不属于你了。'],
    ['离开？', '你点开这个网址的时候，就已经签好字了。'],
  ];
  const FIN_SILENT = [
    ['……', '沉默也是个答案。它更喜欢沉默的。'],
    ['……', '不说话？很好。它最讨厌撒谎的人。'],
  ];
  const RUN_PULLS = 2 + (Math.random() < 0.35 ? 1 : 0);
  const finQEl0 = document.querySelector('#finaleQ');
  if (finQEl0) finQEl0.textContent = FIN_Q;

  // 玩法参数：每次开门时长 / 眨眼时长不同
  const DOOR_TIME = rand(1800, 2600);
  const DOOR_RESIST = ['它在抵住门。别松手。', '门很沉。像有人靠在另一边。', '再坚持一下。它快撑不住了。'];
  const STARE_NEED = rand(3600, 5200);

  // 终端日志：随机访客编号 + 随机插行
  const TERM_EXTRAS = [
    { c: 'dim', t: '[03:14:07] 环境光：0.02 勒克斯，适合靠近' },
    { c: '', t: '[03:14:08] 已记录浏览姿势：侧躺，屏幕离脸 27cm' },
    { c: 'dim', t: '[03:14:08] 房门状态：反锁。不影响的' },
    { c: '', t: '[03:14:08] 麦克风：听到翻身声 2 次' },
    { c: '', t: '[03:14:08] 瞳孔状态：放大。它喜欢这个' },
    { c: 'dim', t: '[03:14:09] 已同步到其余 47 台设备' },
  ];

  /* ================================================================
     文本替换（data-alt / data-at）
     ================================================================ */
  const swapEls = $$('[data-alt]');
  swapEls.forEach(el => { el.dataset.orig = el.textContent; });

  function scrambleTo(el, target) {
    const steps = 10;
    let i = 0;
    el.classList.add('swap-flash');
    const iv = setInterval(() => {
      i++;
      let out = '';
      const prog = i / steps;
      for (let j = 0; j < target.length; j++) {
        out += (j < target.length * prog) ? target[j] : pick(SCR);
      }
      el.textContent = out;
      if (i >= steps) {
        el.textContent = target;
        clearInterval(iv);
        setTimeout(() => el.classList.remove('swap-flash'), 500);
      }
    }, 28);
  }

  function applySwaps() {
    for (const el of swapEls) {
      if (el.dataset.done) continue;
      if (p >= +el.dataset.at) {
        el.dataset.done = '1';
        scrambleTo(el, el.dataset.alt);
      }
    }
  }

  /* ================================================================
     字符腐败（data-corrupt）
     ================================================================ */
  const corruptEls = $$('[data-corrupt]');
  corruptEls.forEach(el => {
    el.dataset.orig = el.textContent;
    el._th = +(el.dataset.at || 0.3);
  });
  let corruptRestored = false;

  function corruptTick() {
    if (stage < 2) {
      if (!corruptRestored) {
        corruptEls.forEach(el => { el.textContent = el.dataset.orig; });
        corruptRestored = true;
      }
      return;
    }
    corruptRestored = false;
    for (const el of corruptEls) {
      const i = clamp((p - el._th) / 0.4, 0, 1);
      if (i <= 0) { el.textContent = el.dataset.orig; continue; }
      if (Math.random() < 0.2 + 0.55 * i) {
        const s = el.dataset.orig.split('');
        const n = 1 + Math.round(i * 2);
        for (let k = 0; k < n; k++) {
          s[Math.floor(Math.random() * s.length)] = pick(GLITCH_CHARS);
        }
        el.textContent = s.join('');
      }
    }
  }
  setInterval(corruptTick, 140);

  /* ================================================================
     标题 / favicon
     ================================================================ */
  const TITLES = [
    'AuraHome — 守护，从未如此安心',
    'AuraHome — 请勿离开',
    'Au̷r͠aH̸ome — 它看̕到你̸了',
    '快̸跑̕',
    '太迟了'
  ];
  function setTitle(s) {
    if (jsActive()) return;
    document.title = (s >= 1 && s <= 5) ? TITLES[s - 1] : TITLES[0];
  }

  let favLink = null;
  function drawFavicon(creepy) {
    try {
      if (!favLink) {
        favLink = document.createElement('link');
        favLink.rel = 'icon';
        document.head.appendChild(favLink);
      }
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      if (!creepy) {
        x.fillStyle = '#2563eb';
        x.fillRect(0, 0, 64, 64);
        x.fillStyle = '#fff';
        x.font = '700 40px sans-serif';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText('守', 32, 35);
      } else {
        x.fillStyle = '#000';
        x.fillRect(0, 0, 64, 64);
        x.fillStyle = '#4d0000';
        x.beginPath();
        x.ellipse(32, 32, 24, 14, 0, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#000';
        x.beginPath();
        x.arc(32, 32, 10, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = '#ff1a1a';
        x.beginPath();
        x.arc(32, 32, 3.5, 0, Math.PI * 2);
        x.fill();
      }
      favLink.href = c.toDataURL('image/png');
    } catch (e) { /* 无 canvas 则跳过 */ }
  }

  /* ================================================================
     阶段切换
     ================================================================ */
  const STAGE_LOGS = [
    '感谢您的关注。',
    '您的停留时间已被记录。',
    '请勿尝试关闭此页面。',
    '我们知道你在哪。',
    '太迟了。'
  ];
  function setStage(s) {
    if (s === stage) return;
    stage = s;
    body.classList.remove('stage-0', 'stage-1', 'stage-2', 'stage-3', 'stage-4', 'stage-5');
    body.classList.add('stage-' + s);
    setTitle(s);
    if (s >= 1) {
      console.log('%c' + STAGE_LOGS[s - 1], 'color:#8b0000;font-weight:bold');
    }
    drawFavicon(s >= 3);
  }

  /* ================================================================
     闪光 / 潜意识闪现
     ================================================================ */
  function flashScreen(color, ms) {
    if (reduced) return;
    flashEl.style.background = color;
    flashEl.classList.add('go');
    setTimeout(() => flashEl.classList.remove('go'), ms || 90);
  }

  const SUBLIMINALS = ['别停', '看后面', '它在你身后', '别眨眼', '醒醒', '它在数', '回头', '不睡了？', '嘘', '就一下'];
  let nextSublAt = 0;
  function subliminalFlash(now) {
    if (reduced || stage < 3) return;
    if (now < nextSublAt || jsActive()) return;
    nextSublAt = now + rand(7000, 14000);
    sublSpan.textContent = pick(SUBLIMINALS);
    subliminal.classList.add('show');
    setTimeout(() => subliminal.classList.remove('show'), 95);
  }

  /* ================================================================
     低语（视觉 + 可选语音）
     ================================================================ */
  const WHISPERS = [
    '别停', '看后面', '它醒了', '我们看见你了', '睡吧',
    '别关灯', '快到了', '再滚一下', '你的房间', '它就在门口',
    '别关闭这个页面', '回来', '你逃不掉的', '它认识你了',
    '脚步声不是你的', '床底下有人吗', '今晚会很长', '它记住你的脸了',
    '别开灯', '还差一点', '它在笑', '你和上个访客很像', '门锁好了吗', '它数到 47 了'
  ];
  function spawnWhisper(text) {
    if (stage < 3 || jsActive()) return;
    const d = document.createElement('div');
    d.className = 'whisper';
    d.textContent = text || pick(WHISPERS);
    d.style.left = rand(4, 82) + 'vw';
    d.style.top = rand(8, 88) + 'vh';
    d.style.fontSize = rand(15, 44) + 'px';
    d.style.setProperty('--dur', rand(2.6, 5) + 's');
    whisperLay.appendChild(d);
    setTimeout(() => d.remove(), 5200);
  }
  let nextWhisperAt = 0;

  /* 语音低语（speechSynthesis，可能无声，静默降级） */
  const SPEECH = ['别回头', '它在看着你', '快跑', '别关灯', '我看见你了', '别停下'];
  let nextSpeechAt = 0;
  function speakWhisper(now) {
    if (stage < 4 || !AudioSys.enabled || now < nextSpeechAt) return;
    if (!('speechSynthesis' in window)) return;
    nextSpeechAt = now + rand(18000, 30000);
    try {
      const u = new SpeechSynthesisUtterance(pick(SPEECH));
      u.lang = 'zh-CN';
      u.pitch = 0.1;
      u.rate = 0.55;
      u.volume = 0.5;
      const zh = speechSynthesis.getVoices().find(v => /zh|中文|Chinese/i.test(v.lang + v.name));
      if (zh) u.voice = zh;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* 静默 */ }
  }

  /* ================================================================
     RGB 故障爆发
     ================================================================ */
  const rgbEls = $$('.rgb-text');
  let nextGlitchAt = 0;
  function glitchBurst(now) {
    if (stage < 3 || now < nextGlitchAt) return;
    nextGlitchAt = now + rand(1100, 2600);
    const el = pick(rgbEls);
    if (!el) return;
    el.classList.add('glitch-on');
    setTimeout(() => el.classList.remove('glitch-on'), 270);
  }

  /* ================================================================
     瞳孔追踪（hero 设备 / 配置器 / 别眨眼 / 恐怖脸）
     ================================================================ */
  const devicePupil = $('#devicePupil');
  const pupils = $$('.pupil').filter(pu => pu.id !== 'devicePupil');
  function trackEyes(t) {
    if (devicePupil) {
      const r = devicePupil.getBoundingClientRect();
      if (r.width > 0) {
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let dx, dy;
        if (hasMouse) {
          dx = mx - cx; dy = my - cy;
          const d = Math.hypot(dx, dy) || 1;
          const k = Math.min(1, d / 240);
          dx = dx / d * 10 * k; dy = dy / d * 10 * k;
        } else {
          dx = Math.sin(t / 900) * 3; dy = Math.cos(t / 1100) * 2;
        }
        devicePupil.style.transform = `translate(${dx}px, ${dy}px)`;
      }
    }
    for (const pu of pupils) {
      const r = pu.getBoundingClientRect();
      if (r.width === 0) continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx, dy;
      if (hasMouse) {
        dx = mx - cx; dy = my - cy;
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 200);
        const max = +pu.dataset.max || 6;
        dx = dx / d * max * k; dy = dy / d * max * k;
      } else {
        dx = Math.sin(t / 800) * 2; dy = Math.cos(t / 1000) * 1.5;
      }
      pu.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  }

  /* ================================================================
     营销区 · 入侵演练（小游戏）
     ================================================================ */
  const gameArea    = $('#gameArea');
  const gameDot     = $('#gameDot');
  const gameStartBox = $('#gameStart');
  const gameStartBtn = $('#gameStartBtn');
  const gameResult  = $('#gameResult');
  const gameRoundEl = $('#gameRound');
  const gameScoreEl = $('#gameScore');
  let G = null;   // 当前对局状态

  function gPlace() {
    if (!G || !G.playing) return;
    gameDot.style.left = (12 + Math.random() * 76) + '%';
    gameDot.style.top = (18 + Math.random() * 62) + '%';
  }
  function gHud() {
    gameScoreEl.textContent = '得分 ' + G.score;
    gameRoundEl.textContent = G.round <= 5 ? ('第 ' + G.round + ' / 5 轮') : '演练结束';
  }
  function gNext() {
    if (!G || !G.playing) return;
    clearInterval(G.iv);
    if (G.round > 5) return gEnd();
    gHud();
    gameDot.classList.toggle('eye', G.round >= 4);   // 第 4 轮起目标变成眼睛
    gPlace();
    gameDot.classList.add('vis');
    const iv = Math.max(1200, 3200 - G.round * 420); // 越往后移动越快
    G.iv = setInterval(gPlace, iv);
  }
  function gEnd() {
    clearInterval(G.iv);
    gameDot.classList.remove('vis', 'eye');
    const s = G.score;
    const rating = 88 + s * 2;
    let msg;
    if (stage >= 5) {
      msg = '演练结束。入侵者身份已确认——是你。';
    } else if (stage >= 3) {
      msg = '演练结束：命中 ' + s + '/5，反应评分 ' + rating + '。它也在看这场演练。它喜欢反应快的。';
    } else {
      msg = '演练结束：命中 ' + s + '/5，反应评分 ' + rating + '。反应不错，但真正的守护，还是交给 X1。';
    }
    gameResult.textContent = msg;
    gameStartBox.classList.remove('hide');
    gameStartBtn.textContent = '再来一次';
    G.playing = false;
  }
  gameStartBtn.addEventListener('click', () => {
    G = { playing: true, round: 1, score: 0, dodged: false, iv: null };
    gameResult.textContent = '';
    gameStartBox.classList.add('hide');
    AudioSys.beep();
    gNext();
  });
  gameDot.addEventListener('pointerdown', e => {
    if (!G || !G.playing) return;
    e.stopPropagation();
    G.score++;
    gHud();
    clearInterval(G.iv);
    gameDot.classList.remove('vis');
    AudioSys.tone(760, 980, 0.09, 'square', 0.12);
    G.round++;
    setTimeout(gNext, 420);
  });
  // 第 5 轮：目标会闪避一次
  gameArea.addEventListener('pointermove', e => {
    if (!G || !G.playing || G.round !== 5 || G.dodged) return;
    const dr = gameDot.getBoundingClientRect();
    const cx = dr.left + dr.width / 2, cy = dr.top + dr.height / 2;
    if (Math.hypot(e.clientX - cx, e.clientY - cy) < 55) {
      G.dodged = true;
      gPlace();
      AudioSys.tone(880, 1400, 0.09, 'square', 0.12);
      gameResult.textContent = '它躲开了。';
      setTimeout(() => { if (G && G.playing) gameResult.textContent = ''; }, 1400);
    }
  });
  function gameReset() {
    if (G) clearInterval(G.iv);
    G = null;
    gameDot.classList.remove('vis', 'eye');
    gameResult.textContent = '';
    gameRoundEl.textContent = '待命';
    gameScoreEl.textContent = '得分 0';
    gameStartBox.classList.remove('hide');
    gameStartBtn.textContent = '开始演练';
  }

  /* ================================================================
     营销区 · 守护测试（问卷）
     ================================================================ */
  const quizAnswers = [null, null, null];
  const quizSubmit = $('#quizSubmit');
  const quizResult = $('#quizResult');
  $$('.quiz-q').forEach((q, qi) => {
    q.querySelectorAll('.quiz-opt').forEach(opt => {
      opt.addEventListener('click', () => {
        q.querySelectorAll('.quiz-opt').forEach(o => o.classList.remove('sel'));
        opt.classList.add('sel');
        quizAnswers[qi] = { v: +opt.dataset.v, t: opt.textContent };
        quizSubmit.disabled = quizAnswers.some(a => a === null);
      });
    });
  });
  quizSubmit.addEventListener('click', () => {
    if (quizAnswers.some(a => a === null)) return;
    const score = quizAnswers.reduce((s, a) => s + a.v, 0);
    let title, desc;
    if (stage >= 3) {
      title = '匹配结果：被观察';
      desc = '你选了「' + quizAnswers[0].t + '」「' + quizAnswers[1].t + '」「' +
             quizAnswers[2].t + '」。别担心选错——无论怎么选，结果都一样。你的答案已经同步给它了。';
    } else if (score <= 2) {
      title = '你适合【标准版】';
      desc = '规律作息，家有同住。守护对你是锦上添花，但意外从不提前通知。';
    } else if (score <= 4) {
      title = '你适合【家庭守护版】';
      desc = '你有些习惯值得被多看一眼。X1 会替你留意每一个夜晚。';
    } else {
      title = '你适合【专业版】';
      desc = '晚睡、独居、黑暗。你比任何人都更需要一双不眨的眼睛。';
    }
    quizResult.innerHTML = '<h4></h4><p></p>';
    quizResult.querySelector('h4').textContent = title;
    quizResult.querySelector('p').textContent = desc;
    quizResult.classList.add('show');
    AudioSys.tone(520, 700, 0.16, 'sine', 0.14);
  });
  function quizReset() {
    quizAnswers.fill(null);
    $$('.quiz-opt').forEach(o => o.classList.remove('sel'));
    quizSubmit.disabled = true;
    quizResult.classList.remove('show');
    quizResult.innerHTML = '';
  }

  /* ================================================================
     营销区 · 产品配置器
     ================================================================ */
  const conf = { color: '#f5f5f4', name: '哑光白', qty: 1, price: 1299 };
  const confDev = $('#confDev');
  const qtyVal = $('#qtyVal');
  const qtyHint = $('#qtyHint');
  const confPrice = $('#confPrice');
  const confColorName = $('#confColorName');
  function confUpdate() {
    qtyVal.textContent = conf.qty;
    confPrice.textContent = '¥' + (conf.price * conf.qty).toLocaleString('zh-CN');
  }
  $$('.swatch').forEach(sw => {
    sw.addEventListener('click', () => {
      if (stage >= 3) {
        // 黑化：任何颜色都变成它要的那个
        $$('.swatch').forEach(s => s.classList.add('locked'));
        conf.color = '#3a0a0a';
        conf.name = '暗红';
        confColorName.textContent = '这个颜色也很适合你的房间。';
      } else {
        $$('.swatch').forEach(s => s.classList.remove('sel', 'locked'));
        sw.classList.add('sel');
        conf.color = sw.dataset.color;
        conf.name = sw.dataset.name;
        confColorName.textContent = conf.name;
      }
      confDev.style.setProperty('--devc', conf.color);
      confUpdate();
      AudioSys.tone(600, 700, 0.08, 'sine', 0.1);
    });
  });
  $('#qtyMinus').addEventListener('click', () => {
    if (conf.qty <= 1) {
      if (stage >= 4) {
        qtyHint.textContent = '不能再少了。一个就够看着你了。';
        AudioSys.beep();
      } else {
        qtyHint.textContent = '至少需要一台（每间房建议一台）';
      }
      return;
    }
    conf.qty--;
    confUpdate();
  });
  $('#qtyPlus').addEventListener('click', () => {
    if (conf.qty >= 9) return;
    conf.qty++;
    confUpdate();
    if (stage >= 4 && conf.qty >= 3) qtyHint.textContent = '这么多眼睛，你确定吗？';
  });
  $$('input[name="plan"]').forEach(r => r.addEventListener('change', () => {
    conf.price = +r.value;
    confUpdate();
  }));
  $('#confAdd').addEventListener('click', () => {
    if (stage >= 5) {
      toast('下单成功。它已经在路上了。');
      AudioSys.beep();
    } else if (stage >= 4) {
      toast('购物车里多了一双眼睛。');
      AudioSys.beep();
    } else {
      toast('已加入购物车：X1（' + conf.name + '）× ' + conf.qty);
    }
  });
  function confReset() {
    conf.color = '#f5f5f4'; conf.name = '哑光白'; conf.qty = 1; conf.price = 1299;
    $$('.swatch').forEach(s => {
      s.classList.remove('locked');
      s.classList.toggle('sel', s.dataset.name === '哑光白');
    });
    confDev.style.setProperty('--devc', conf.color);
    confColorName.textContent = '哑光白';
    qtyHint.textContent = '每间房建议一台';
    $$('input[name="plan"]')[0].checked = true;
    confUpdate();
  }
  confUpdate();

  /* ================================================================
     恐怖区幕一：推门
     ================================================================ */
  const doorRiddle = $('#doorRiddle');
  const doorHold   = $('#doorHold');
  const doorProgEl = $('#doorProg');
  const doorMsgEl  = $('#doorMsg');
  const doorHint   = $('#doorHint');
  let doorProg = 0, doorHolding = false, doorDone = false;

  doorHold.addEventListener('pointerdown', e => {
    if (doorDone) return;
    e.preventDefault();
    doorHolding = true;
    doorHold.classList.add('holding');
    try { doorHold.setPointerCapture(e.pointerId); } catch (err) {}
  });
  // 长按不弹系统选择/复制菜单
  doorHold.addEventListener('contextmenu', e => e.preventDefault());
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev =>
    doorHold.addEventListener(ev, () => {
      doorHolding = false;
      doorHold.classList.remove('holding');
    }));

  function doorTick(dt) {
    if (doorDone) return;
    if (doorHolding) {
      doorProg = clamp(doorProg + dt / DOOR_TIME, 0, 1);
      // 它会抵住门
      if (doorProg > 0.6 && doorProg < 0.9 && Math.random() < 0.02) {
        doorProg = Math.max(0.5, doorProg - 0.1);
        doorMsgEl.textContent = pick(DOOR_RESIST);
        AudioSys.beep();
      }
    } else {
      doorProg = clamp(doorProg - dt / 900, 0, 1);
    }
    doorProgEl.style.width = (doorProg * 100) + '%';
    if (doorProg >= 1) {
      doorDone = true;
      doorHold.classList.remove('holding');
      doorMsgEl.textContent = '开了。';
      doorRiddle.classList.add('open');
      doorHint.classList.add('on');
      AudioSys.tone(180, 260, 0.4, 'sine', 0.22);
      spawnWhisper('门是它给你开的。');
      setTimeout(() => { doorRiddle.style.display = 'none'; }, 900);
    }
  }
  function doorReset() {
    doorProg = 0; doorHolding = false; doorDone = false;
    doorRiddle.style.display = '';
    doorRiddle.classList.remove('open');
    doorHold.classList.remove('holding');
    doorProgEl.style.width = '0%';
    doorMsgEl.textContent = '门是关着的。它不会自己开。';
    doorHint.classList.remove('on');
  }

  /* ================================================================
     恐怖区幕二：手电筒长廊
     ================================================================ */
  const sceneFl   = $('#sceneFl');
  const flExit    = $('#flExit');
  const flStatus  = $('#flStatus');
  const flEyesBox = $('#flEyes');
  const flEyeEls = [];
  let flPeeked = 0;

  for (let i = 0; i < 4; i++) {
    const eye = document.createElement('div');
    eye.className = 'fl-eye';
    eye.style.left = rand(8, 76) + '%';
    eye.style.top = rand(12, 76) + '%';
    eye.innerHTML = '<div class="fe-ball"></div>';
    flEyesBox.appendChild(eye);
    flEyeEls.push(eye);
    eye.addEventListener('click', () => {
      if (sceneFl.classList.contains('cleared')) return;
      flashScreen('#4d0000', 110);
      AudioSys.beep();
      spawnWhisper(pick(['别碰它的眼睛', '你吵醒它了', '它在看']));
      flPeeked++;
      flStatus.textContent = '被注视 ' + flPeeked + ' 次 · 快找门';
      eye.classList.remove('near');
      eye.style.left = rand(8, 76) + '%';
      eye.style.top = rand(12, 76) + '%';
    });
  }

  function flLight(e) {
    if (sceneFl.classList.contains('cleared')) return;
    const r = sceneFl.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    sceneFl.style.setProperty('--fx', x + 'px');
    sceneFl.style.setProperty('--fy', y + 'px');
    for (const eye of flEyeEls) {
      const ex = eye.offsetLeft + eye.offsetWidth / 2;
      const ey = eye.offsetTop + eye.offsetHeight / 2;
      eye.classList.toggle('near', Math.hypot(x - ex, y - ey) < 175);
    }
    const dx = flExit.offsetLeft + flExit.offsetWidth / 2;
    const dy = flExit.offsetTop + flExit.offsetHeight / 2;
    flExit.classList.toggle('near', Math.hypot(x - dx, y - dy) < 210);
  }
  sceneFl.addEventListener('pointermove', flLight);
  sceneFl.addEventListener('pointerdown', flLight);

  flExit.addEventListener('click', () => {
    if (sceneFl.classList.contains('cleared')) return;
    sceneFl.classList.add('cleared');
    flStatus.textContent = '找到了。但它也知道你看见了。';
    AudioSys.tone(300, 500, 0.3, 'sine', 0.2);
    spawnWhisper('门是它给你开的。');
  });
  function flReset() {
    sceneFl.classList.remove('cleared');
    flPeeked = 0;
    flStatus.textContent = '找到门';
    flExit.classList.remove('near');
    for (const eye of flEyeEls) {
      eye.classList.remove('near');
      eye.style.left = rand(8, 76) + '%';
      eye.style.top = rand(12, 76) + '%';
    }
  }

  /* ================================================================
     恐怖区幕三：别眨眼
     ================================================================ */
  const stareEye     = $('#stareEye');
  const stareProgEl  = $('#stareProg');
  const stareMsgEl   = $('#stareMsg');
  let stareProg = 0, stareDone = false, stareAnger = 0, stareWasIn = false;

  function stareTick(dt) {
    if (stareDone) return;
    const r = stareEye.getBoundingClientRect();
    const pad = 30;
    const inside = mx >= r.left - pad && mx <= r.right + pad &&
                   my >= r.top - pad && my <= r.bottom + pad &&
                   (!isTouch || pointerDown);
    if (inside) {
      stareProg = clamp(stareProg + dt / STARE_NEED, 0, 1);
      stareWasIn = true;
    } else {
      if (stareWasIn && stareProg > 0.15) {
        stareAnger++;
        stareMsgEl.textContent = ['别移开。', '我说了，别移开。', '你在害怕吗？', '它就要看清你了。别动。'][Math.min(stareAnger - 1, 3)];
        AudioSys.beep();
      }
      stareWasIn = false;
      stareProg = clamp(stareProg - dt / 1200, 0, 1);
    }
    stareProgEl.style.width = (stareProg * 100) + '%';
    if (stareProg >= 1) {
      stareDone = true;
      stareEye.classList.add('passed');
      stareProgEl.style.width = '100%';
      stareMsgEl.textContent = '很好。你很有耐心。它也是。';
      AudioSys.tone(220, 330, 0.5, 'sine', 0.2);
      spawnWhisper('通过。');
    }
  }
  function stareReset() {
    stareProg = 0; stareDone = false; stareAnger = 0; stareWasIn = false;
    stareEye.classList.remove('passed');
    stareProgEl.style.width = '0%';
    stareMsgEl.textContent = '把光标放在它的眼睛上。别移开。';
  }

  /* ================================================================
     恐怖区幕四：会回应的脸墙
     ================================================================ */
  const wallEl = $('#wall');
  const wallCaption = $('#wallCaption');
  const WALL_WHISPERS = ['谢谢你看到我', '轮到你了', '别把我一个人留在这', '你来得太晚了', '我们等了很久', '它对我们很好——一开始'];

  function buildWall() {
    wallOpens = 0;
    wallEl.innerHTML = '';
    for (let i = 0; i < 23; i++) {
      const f = document.createElement('div');
      f.className = 'w-face';
      f.style.transform = 'rotate(' + rand(-8, 8).toFixed(1) + 'deg)';
      f.innerHTML = '<div class="w-eye l"></div><div class="w-eye r"></div><div class="w-mouth"></div>';
      f.addEventListener('click', () => {
        if (!f.classList.contains('open')) {
          f.classList.add('open');
          wallOpens++;
          spawnWhisper(pick(WALL_WHISPERS));
          AudioSys.tone(160, 90, 0.25, 'sine', 0.18);
        } else {
          f.classList.remove('open');
          AudioSys.tone(120, 70, 0.18, 'sine', 0.12);
        }
      });
      wallEl.appendChild(f);
    }
    const slot = document.createElement('div');
    slot.className = 'w-face w-empty';
    slot.innerHTML = '<div class="w-q">?</div>';
    slot.addEventListener('click', () => {
      if (slot.classList.contains('w-you')) return;
      slot.classList.add('w-you');
      slot.innerHTML = '<div class="w-eye l"></div><div class="w-eye r"></div><div class="w-mouth"></div>';
      wallCaption.innerHTML = '已经帮你留好了。<br>随时可以来。';
      spawnWhisper('这是你的位置。');
      flashScreen('#4d0000', 120);
      AudioSys.beep();
    });
    wallEl.appendChild(slot);
  }
  buildWall();

  /* ================================================================
     恐怖区幕五：对话与逃跑
     ================================================================ */
  const finaleQ    = $('#finaleQ');
  const finaleBtns = $('#finaleBtns');
  const finaleRun  = $('#finaleRun');
  const runFill    = $('#runFill');
  const runBtn     = $('#runBtn');
  const runHint    = $('#runHint');
  let runProg = 0, runPushes = 0, runStarted = false, lunging = false;

  function finaleShowRun() {
    if (runStarted) return;
    runStarted = true;
    finaleRun.classList.remove('hidden');
  }
  $('#finLeave').addEventListener('click', () => {
    finaleBtns.classList.add('hidden');
    const resp = pick(FIN_LEAVE);
    finaleQ.textContent = resp[0];
    setTimeout(() => { finaleQ.textContent = resp[1]; }, 1100);
    AudioSys.tone(240, 150, 0.4, 'sine', 0.18);
    setTimeout(finaleShowRun, 2300);
  });
  $('#finSilent').addEventListener('click', () => {
    finaleBtns.classList.add('hidden');
    const resp = pick(FIN_SILENT);
    finaleQ.textContent = resp[0];
    setTimeout(() => { finaleQ.textContent = resp[1]; }, 1200);
    AudioSys.tone(240, 150, 0.4, 'sine', 0.18);
    setTimeout(finaleShowRun, 2600);
  });
  runBtn.addEventListener('click', () => {
    if (jumped || lunging) return;
    runClicks++;
    const gain = runProg < 0.6 ? 0.065 : runProg < 0.85 ? 0.035 : 0.02;
    runProg = clamp(runProg + gain, 0, 1);
    runFill.style.width = (runProg * 100) + '%';
    if (runProg >= 0.97) {
      if (runPushes < RUN_PULLS) {
        // 它把你拽回来
        runPushes++;
        runProg = 0.62;
        runFill.style.width = '62%';
        runHint.textContent = pick(['你跑不掉的。', '它就贴在你身后。', '别回头。']);
        flashScreen('#4d0000', 130);
        AudioSys.beep();
        finaleQ.textContent = runPushes >= RUN_PULLS ? '最后一次机会。'
          : pick(['你跑得挺快。', '它让你跑的。', '再跑给它看看。']);
      } else {
        lunging = true;
        runHint.textContent = '晚了。';
        finaleQ.textContent = '抓到你了。';
        if (!reduced) {
          faceSvg.classList.add('lunge');
          body.classList.add('quake');
          setTimeout(() => body.classList.remove('quake'), 700);
        }
        setTimeout(doJumpscare, 520);
      }
    } else if (runProg > 0.5 && Math.random() < 0.3) {
      runHint.textContent = pick(['快！', '它在追你！', '别回头！', '快跑！！']);
    }
  });
  function finaleReset() {
    runProg = 0; runPushes = 0; runStarted = false; lunging = false;
    finaleQ.textContent = FIN_Q;
    finaleBtns.classList.remove('hidden');
    finaleRun.classList.add('hidden');
    runFill.style.width = '0%';
    runHint.textContent = '快！连点「跑」！';
    faceSvg.classList.remove('lunge');
  }

  /* ================================================================
     场景激活（IntersectionObserver）
     ================================================================ */
  const scenes = { door: false, fl: false, stare: false, final: false };
  const io = new IntersectionObserver(entries => {
    for (const en of entries) scenes[en.target.dataset.scene] = en.isIntersecting;
  }, { threshold: 0.2 });
  [['sceneDoor', 'door'], ['sceneFl', 'fl'], ['sceneStare', 'stare'], ['sceneFinal', 'final']]
    .forEach(([id, k]) => {
      const el = document.getElementById(id);
      if (el) { el.dataset.scene = k; io.observe(el); }
    });

  /* ================================================================
     假客服弹窗
     ================================================================ */
  function showDialog() {
    dialogShown = true;
    fakeDialog.classList.add('show');
    fakeDialog.setAttribute('aria-hidden', 'false');
    const btns = $$('.fd-btn');
    let dodged = false;
    btns[0].addEventListener('mouseenter', () => {
      if (dodged) return;
      dodged = true;
      btns[0].classList.add('dodge');
      setTimeout(() => btns[0].classList.remove('dodge'), 350);
    });
    btns.forEach(b => b.addEventListener('click', () => {
      hideDialog();
      flashScreen('#4d0000', 130);
      AudioSys.beep();
      setTimeout(() => spawnWhisper('答对了。'), 600);
    }));
  }
  function hideDialog() {
    fakeDialog.classList.remove('show');
    fakeDialog.setAttribute('aria-hidden', 'true');
  }

  /* ================================================================
     假摄像头权限弹窗
     ================================================================ */
  const camDialog = $('#camDialog');
  const camBox = $('#camBox');
  const camText = $('#camText');
  function showCamDialog() {
    camShown = true;
    const hostEl = $('#camHost');
    if (hostEl) hostEl.textContent = location.hostname || 'aura-home.github.io';
    camDialog.classList.add('show');
    camDialog.setAttribute('aria-hidden', 'false');
    AudioSys.tone(660, 220, 0.5, 'sine', 0.22);
    const onBtn = () => {
      camBox.classList.add('err');
      camText.innerHTML = '<strong>太迟了。</strong>它已经开了。';
      AudioSys.beep();
      flashScreen('#2b0000', 120);
      setTimeout(() => {
        camDialog.classList.remove('show');
        camDialog.setAttribute('aria-hidden', 'true');
      }, 1400);
    };
    $('#camBlock').addEventListener('click', onBtn);
    $('#camAllow').addEventListener('click', onBtn);
  }

  /* ================================================================
     假死机
     ================================================================ */
  const freezeEl = $('#freeze');
  function showFreeze() {
    freezeShown = true;
    const t = $('#frzTitle');
    if (t) t.textContent = (location.hostname || '页面') + ' 未响应';
    freezeEl.classList.add('show');
    freezeEl.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      freezeEl.classList.remove('show');
      freezeEl.setAttribute('aria-hidden', 'true');
      flashScreen('#4d0000', 150);
      AudioSys.beep();
    }, 1900);
  }

  /* ================================================================
     客服口信（小雅的叙事线，以浮层提示出现，无角落挂件）
     ================================================================ */
  const TOAST_BEATS = [
    { at: 0.05, pool: ['客服小雅：您好！有问题随时找我哦。', '客服小雅：欢迎光临 AuraHome 官网。'] },
    { at: 0.30, pool: ['客服小雅：您滚动的速度变慢了。是累了么？', '客服小雅：您在这一屏停了很久。需要帮忙吗？'] },
    { at: 0.46, pool: ['客服小雅：别害怕。', '客服小雅：我们都能看到您停在哪一屏。'] },
    { at: 0.60, pool: ['小雅：它让我告诉您：快到了。', '小雅：我的工作结束了。接下来不归我管。祝您好运。'] },
  ];
  function toastTick() {
    for (const b of TOAST_BEATS) {
      if (b.done || p < b.at || jsActive()) continue;
      b.done = true;
      toast(pick(b.pool));
    }
  }
  function toastBeatsReset() {
    TOAST_BEATS.forEach(b => { delete b.done; });
  }

  /* ================================================================
     FAQ 手风琴
     ================================================================ */
  $$('.faq-q').forEach(q => {
    q.addEventListener('click', () => q.parentElement.classList.toggle('open'));
  });

  /* ================================================================
     系统日志终端
     ================================================================ */
  const termBody = $('#termBody');
  const TERM_LINES = [
    { c: 'dim',    t: '[03:14:07] 会话建立：访客 #' + SESSION_ID },
    { c: '',       t: '[03:14:07] 心跳检测：用户仍在滚动' },
    ...shuffle(TERM_EXTRAS).slice(0, 2),
    { c: '',       t: '[03:14:07] 摄像头 03：已唤醒（静默模式）' },
    { c: '',       t: '[03:14:08] 面部识别：匹配成功（就是你）' },
    { c: 'dim',    t: '[03:14:08] 呼吸频率：' + Math.floor(rand(14, 21)) + ' 次/分，适合观察' },
    { c: '',       t: '[03:14:09] 已将本次会话标记为：' + pick(['有价值的', '值得再访的', '它喜欢的类型']) },
    { c: 'redline', t: '[03:14:09] 警告：用户试图向上滚动' },
    { c: 'redline', t: pick(['[03:14:10] 它说：继续滚', '[03:14:10] 它说：别停', '[03:14:10] 它说：你跑不掉的']) },
    { c: 'redline', t: '[03:14:10] 它说：就快见面了' }
  ];
  let termStarted = false;
  function startTerminal() {
    if (termStarted) return;
    termStarted = true;
    const cursor = termBody.querySelector('.term-cursor');
    let li = 0, ci = 0, curLine = null;
    const step = () => {
      if (li >= TERM_LINES.length) return;
      const L = TERM_LINES[li];
      if (!curLine) {
        curLine = document.createElement('div');
        if (L.c) curLine.className = L.c;
        termBody.insertBefore(curLine, cursor);
      }
      if (ci < L.t.length) {
        curLine.textContent = L.t.slice(0, ++ci);
        termBody.scrollTop = termBody.scrollHeight;
        setTimeout(step, rand(14, 42));
      } else {
        li++; ci = 0; curLine = null;
        setTimeout(step, rand(220, 520));
      }
    };
    setTimeout(step, 400);
  }
  function termReset() {
    termStarted = false;
    termBody.innerHTML = '<span class="term-cursor">▋</span>';
  }

  /* ================================================================
     恐怖区入口打字机
     ================================================================ */
  const LINES = pick(TYPER_SCRIPTS);
  const typer = { on: false, i: 0, c: 0, timer: null };
  function typerTick() {
    const line = LINES[typer.i];
    if (typer.c < line.length) {
      typer.c++;
      typerEl.textContent = line.slice(0, typer.c);
    } else {
      clearInterval(typer.timer);
      setTimeout(() => {
        typer.i = (typer.i + 1) % LINES.length;
        typer.c = 0;
        typerEl.textContent = '';
        if (typer.on) typer.timer = setInterval(typerTick, 75);
      }, 1900);
    }
  }
  function startTyper() {
    if (typer.on) return;
    typer.on = true;
    typer.timer = setInterval(typerTick, 75);
  }
  function resetTyper() {
    typer.on = false;
    clearInterval(typer.timer);
    typer.i = 0; typer.c = 0;
    typerEl.textContent = '';
  }

  /* ================================================================
     Jumpscare / 结局结算 / 重置
     ================================================================ */
  function fmtDur(ms) {
    const s = Math.floor(ms / 1000);
    return s < 60 ? s + ' 秒' : Math.floor(s / 60) + ' 分 ' + (s % 60) + ' 秒';
  }
  function buildEndingStats() {
    const rows = [
      ['本次停留', fmtDur(performance.now() - t0)],
      ['最大滚动深度', Math.round(maxP * 100) + '%'],
      ['在黑暗中被注视', flPeeked + ' 次'],
      ['「别眨眼」时移开视线', stareAnger + ' 次'],
      ['被你唤醒的脸', wallOpens + ' / 23'],
      ['逃跑时点击「跑」', runClicks + ' 次']
    ];
    jsStats.innerHTML = rows.map(r =>
      '<div class="js-row"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'
    ).join('') + '<p class="js-note">以上信息已同步给它。它说：期待下次见面。</p>';
  }

  function doJumpscare() {
    jumped = true;
    jsLocked = true;   // 结局既定，任何滚动都不再撤销
    buildEndingStats();
    jumpscare.classList.add('active');
    jumpscare.setAttribute('aria-hidden', 'false');
    document.title = '它看见你了';
    if (!reduced) {
      flashScreen('#fff', 80);
      body.classList.add('quake');
      setTimeout(() => body.classList.remove('quake'), 1000);
    }
    AudioSys.jumpscare();
    setTimeout(() => {
      if (jsActive()) jumpscare.classList.add('after');
    }, 1200);
  }

  function fullReset() {
    for (const el of swapEls) {
      delete el.dataset.done;
      el.textContent = el.dataset.orig;
    }
    jumped = false;
    jsLocked = false;
    maxP = 0;
    runClicks = 0;
    jsStats.innerHTML = '';
    dialogShown = false;
    camShown = false;
    freezeShown = false;
    hideDialog();
    camDialog.classList.remove('show');
    camBox.classList.remove('err');
    freezeEl.classList.remove('show');
    resetTyper();
    termReset();
    toastBeatsReset();
    gameReset();
    quizReset();
    confReset();
    doorReset();
    flReset();
    stareReset();
    buildWall();
    wallCaption.innerHTML = '墙上还差一个位置。<br>刚好，是你的形状。';
    finaleReset();
    toastEl.classList.remove('show');
    jumpscare.classList.remove('active', 'after');
    jumpscare.setAttribute('aria-hidden', 'true');
    distanceEl.classList.remove('on');
    document.title = TITLES[0];
    drawFavicon(false);
    stage = -1;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $('#restart').addEventListener('click', fullReset);

  // 复制恐怖脸到 jumpscare 层
  if (faceSvg && jsFace) {
    const clone = faceSvg.cloneNode(true);
    clone.removeAttribute('id');
    jsFace.appendChild(clone);
  }

  // 入口标题血滴
  if (hTitle) {
    for (let i = 0; i < 6; i++) {
      const d = document.createElement('span');
      d.className = 'drip';
      d.style.left = rand(6, 92) + '%';
      d.style.animationDelay = rand(0, 4.5) + 's';
      d.style.animationDuration = rand(4, 6.5) + 's';
      hTitle.appendChild(d);
    }
  }

  /* ================================================================
     音效系统（WebAudio，全部合成，无外部文件）
     ================================================================ */
  const AudioSys = {
    ctx: null, master: null, enabled: false, started: false,
    _noiseBuf: null,

    init() {
      if (this.started) return;
      this.started = true;
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      try {
        this.ctx = new C();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.ctx.destination);
        this._makeNoiseBuf();
        this._startDrone();
        this._schedule();
      } catch (e) { this.ctx = null; }
    },

    _makeNoiseBuf() {
      const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this._noiseBuf = b;
    },

    _startDrone() {
      const ctx = this.ctx;
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.value = 38;
      const o2 = ctx.createOscillator();
      o2.type = 'sine'; o2.frequency.value = 39.7;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 140;
      const g = ctx.createGain(); g.gain.value = 0.16;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
      o1.start(); o2.start();
      const n = ctx.createBufferSource();
      n.buffer = this._noiseBuf; n.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 9;
      const ng = ctx.createGain(); ng.gain.value = 0.05;
      n.connect(bp); bp.connect(ng); ng.connect(this.master);
      n.start();
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lg = ctx.createGain(); lg.gain.value = 520;
      lfo.connect(lg); lg.connect(bp.frequency);
      lfo.start();
    },

    setLevel(v) {
      if (!this.ctx || !this.master) return;
      const target = this.enabled ? v : 0;
      this.master.gain.linearRampToValueAtTime(target, this.ctx.currentTime + 0.25);
    },

    _schedule() {
      const loop = () => {
        if (this.enabled && this.ctx && p > 0.42 && !jsActive()) {
          this._thump();
          const iv = lerp(1300, 380, clamp((p - 0.42) / 0.58, 0, 1));
          setTimeout(loop, iv);
        } else {
          setTimeout(loop, 700);
        }
      };
      loop();
    },

    _thump() {
      const ctx = this.ctx;
      const mk = (t0, g0) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(58, t0);
        o.frequency.exponentialRampToValueAtTime(30, t0 + 0.12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(g0, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        o.connect(g); g.connect(this.master);
        o.start(t0); o.stop(t0 + 0.2);
      };
      const t = ctx.currentTime;
      mk(t, 0.85); mk(t + 0.22, 0.5);
    },

    tone(f1, f2, dur, type, gain) {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const o = ctx.createOscillator();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.02);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.05);
    },

    beep() { this.tone(190, 110, 0.12, 'square', 0.26); },

    jumpscare() {
      if (!this.ctx || !this.enabled) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const n = ctx.createBufferSource();
      n.buffer = this._noiseBuf;
      const ws = ctx.createWaveShaper();
      const k = 60, N = 256, curve = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        const x = i * 2 / N - 1;
        curve[i] = (1 + k) * x / (1 + k * Math.abs(x));
      }
      ws.curve = curve;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(1.0, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      n.connect(ws); ws.connect(ng); ng.connect(this.master);
      n.start(t); n.stop(t + 0.9);
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(420, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.85);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.65, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(og); og.connect(this.master);
      o.start(t); o.stop(t + 0.9);
      const s = ctx.createOscillator();
      s.type = 'sine';
      s.frequency.setValueAtTime(120, t);
      s.frequency.exponentialRampToValueAtTime(26, t + 0.6);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.9, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      s.connect(sg); sg.connect(this.master);
      s.start(t); s.stop(t + 0.75);
    }
  };

  soundBtn.addEventListener('click', () => {
    AudioSys.init();
    AudioSys.enabled = !AudioSys.enabled;
    if (AudioSys.ctx && AudioSys.ctx.state === 'suspended') AudioSys.ctx.resume();
    soundBtn.innerHTML = (AudioSys.enabled ? ICON_ON : ICON_OFF) +
      (AudioSys.enabled ? ' 音效已开启' : ' 点我开启音效');
  });
  document.addEventListener('pointerdown', () => AudioSys.init(), { once: true });
  if ('speechSynthesis' in window) {
    try { speechSynthesis.getVoices(); } catch (e) {}
  }

  /* ================================================================
     主循环
     ================================================================ */
  addEventListener('pointermove', e => {
    mx = e.clientX; my = e.clientY; hasMouse = true;
  }, { passive: true });
  addEventListener('pointerdown', e => {
    mx = e.clientX; my = e.clientY; hasMouse = true; pointerDown = true;
  }, { passive: true });
  addEventListener('pointerup', () => { pointerDown = false; }, { passive: true });
  addEventListener('pointercancel', () => { pointerDown = false; }, { passive: true });

  function computeStage(p) {
    let s = 0;
    for (let i = 0; i < STAGE_TH.length; i++) {
      if (p >= STAGE_TH[i]) s = i + 1;
    }
    return s;
  }

  let lastT = 0;
  function frame(now) {
    const dt = Math.min(50, now - (lastT || now));
    lastT = now;

    const max = docEl.scrollHeight - innerHeight;
    p = max > 0 ? clamp(scrollY / max, 0, 1) : 0;
    if (p > maxP) maxP = p;

    progress.style.width = (p * 100) + '%';
    setStage(computeStage(p));

    // 滤镜变量
    const easeP = p * p * (3 - 2 * p);
    docEl.style.setProperty('--sat', (1 - easeP * 0.72).toFixed(3));
    docEl.style.setProperty('--bri', (1 - easeP * 0.26).toFixed(3));
    docEl.style.setProperty('--con', (1 + easeP * 0.12).toFixed(3));
    let hue = 0;
    if (stage === 2) hue = Math.sin(now / 700) * 5;
    if (stage === 3) hue = Math.sin(now / 300) * 13;
    docEl.style.setProperty('--hue', hue.toFixed(2) + 'deg');
    docEl.style.setProperty('--noise-o',
      clamp((p - 0.20) * 0.35, 0, 0.16).toFixed(3));
    docEl.style.setProperty('--vig',
      clamp((p - 0.28) * 1.7, 0, 0.9).toFixed(3));

    // 各系统
    applySwaps();
    toastTick();

    if (!dialogShown && p >= DIALOG_TH && !jsActive()) showDialog();
    if (!camShown && p >= CAM_TH && !jsActive()) showCamDialog();
    if (!freezeShown && p >= FREEZE_TH && !jsActive()) showFreeze();
    if (!termStarted && p >= TERMINAL_TH && !jsActive()) startTerminal();

    if (now > nextWhisperAt) {
      nextWhisperAt = now + rand(2200, 4200);
      if (stage >= 3) spawnWhisper();
    }
    speakWhisper(now);
    subliminalFlash(now);
    glitchBurst(now);

    if (stage >= 5 && !jsActive()) startTyper();
    else if (stage < 4) resetTyper();

    // 恐怖区五幕
    if (scenes.door) doorTick(dt);
    if (scenes.stare) stareTick(dt);

    // 距离见面倒计时（逃跑开始后让位给游戏）
    if (stage >= 5 && !jumped && !runStarted) {
      distanceEl.classList.add('on');
      distVal.textContent = clamp(Math.round((JS_TH - p) / (JS_TH - STAGE_TH[4]) * 100), 0, 100);
    } else {
      distanceEl.classList.remove('on');
    }

    trackEyes(now);

    rx = lerp(rx, mx, 0.12);
    ry = lerp(ry, my, 0.12);
    reticle.style.transform = `translate(${rx}px, ${ry}px)`;

    if (!jumped && p >= JS_TH) doJumpscare();
    // 结局锁定后不再允许“滚回去”撤销 jumpscare
    if (!jsLocked && jsActive() && !jumpscare.classList.contains('after') && p < 0.94) {
      jumpscare.classList.remove('active');
      jumpscare.setAttribute('aria-hidden', 'true');
    }

    AudioSys.setLevel(0.06 + p * 0.46);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  drawFavicon(false);
  console.log('%c欢迎来到 AuraHome 守护科技 · 本次访客编号 #' + SESSION_ID, 'color:#2563eb;font-size:18px;font-weight:bold');
})();
