/* ichaoxing期末复习 — frontend logic (vanilla JS, no external dependencies) */
(function () {
  'use strict';

  // ====================================================================== constants & helpers
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const TYPE_ORDER = ['单选题', '多选题', '判断题', '填空题'];
  const SOURCE_LABEL = { study: '背题模式', exam: '考试模式', manual: '手动添加' };
  const TILE_GRADIENTS = [
    'linear-gradient(135deg,#5365ff,#7e8dff)',
    'linear-gradient(135deg,#0fa392,#48cdb1)',
    'linear-gradient(135deg,#ee8a2b,#ffbd5c)',
    'linear-gradient(135deg,#8654e6,#b58cff)',
    'linear-gradient(135deg,#df5378,#ff8aa5)',
  ];

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(v) {
    return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, (c) => ESC_MAP[c]);
  }
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtDate(ms) {
    if (!ms) return '—';
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  function fmtPct(v) {
    if (v === null || v === undefined) return '—';
    const s = Number(v).toFixed(1);
    return (s.endsWith('.0') ? s.slice(0, -2) : s) + '%';
  }
  function fmtScore(n) {
    const x = Number(n) || 0;
    if (x <= 0) return '';
    return (Number.isInteger(x) ? String(x) : String(x)) + ' 分';
  }
  function fmtTimer(ms) {
    const total = Math.max(0, Math.floor((ms || 0) / 1000));
    const s = total % 60;
    const m = Math.floor(total / 60);
    if (m >= 60) return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}:${pad2(s)}`;
    return `${pad2(m)}:${pad2(s)}`;
  }
  function fmtDuration(ms) {
    const s = Math.max(0, Math.round((ms || 0) / 1000));
    if (s < 60) return `${s} 秒`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    if (m < 60) return r ? `${m} 分 ${r} 秒` : `${m} 分钟`;
    return `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
  }
  function normFill(s) {
    return String(s === null || s === undefined ? '' : s).normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  // ====================================================================== icons
  const ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    bookOpen: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    flag: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3" fill="currentColor" stroke="none"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="M8.3 12.4l2.6 2.6 4.9-5.3"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    alertCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.4v.1"/>',
    alertTriangle: '<path d="M10.3 3.9 2.5 17.4A1.8 1.8 0 0 0 4.1 20h15.8a1.8 1.8 0 0 0 1.6-2.6L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.4v.1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
    rotate: '<path d="M3 12a9 9 0 0 1 15.5-6.3L21 8M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.3L3 16M3 21v-5h5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
    lightbulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V18h6v-1.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.2a2.7 2.7 0 1 1 4.2 2.3c-.9.6-1.6 1.2-1.6 2.2"/><path d="M12 17h.01"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" stroke-width="2.6"/>',
    note: '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  };
  function icon(name, cls) {
    return `<svg${cls ? ` class="${cls}"` : ''} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
  }

  // ====================================================================== app state
  const App = {
    state: null,
    meta: null,
    view: 'home',
    booted: false,
    studyDrafts: {},
    studyAutoTimer: null,
    studySubmitting: false,
    kbCursor: -1,
    examIndex: 0,
    examDraft: null,
    examDraftTimer: null,
    examDirty: new Set(),
    examSaveTimer: null,
    examSaveChain: Promise.resolve(),
    timerId: null,
    wrongBankId: null,
    wrongSearch: '',
    wrongType: 'all',
    wrongExpanded: new Set(),
    importForm: { name: '', path: '', busy: false },
    renameTarget: null,
    addWrong: null,
    ED: null,
    modal: { ctx: null },
  };

  function banks() { return (App.state && App.state.banks) || []; }
  function bankById(id) { return banks().find((b) => b.id === id) || null; }
  function activeBank() { return bankById(App.state && App.state.activeBankId); }
  function wrongEntries(bankId) { return (App.state && App.state.wrongBooks && App.state.wrongBooks[bankId]) || []; }
  function currentExam() { return (App.state && App.state.exam && App.state.exam.current) || null; }
  function studyRec(bankId) { return (App.state && App.state.study && App.state.study[bankId]) || null; }
  function wrongPracticeRec(bankId) { return (App.state && App.state.wrongPractice && App.state.wrongPractice[bankId]) || null; }

  // ====================================================================== API bridge
  async function api(method, ...args) {
    const bridge = window.pywebview && window.pywebview.api;
    if (!bridge || typeof bridge[method] !== 'function') {
      throw new Error('应用桥接尚未就绪，请稍后重试');
    }
    const res = await bridge[method](...args);
    if (!res || res.ok === false) {
      throw new Error((res && res.error) || '操作失败，请重试');
    }
    return res;
  }
  async function reloadState() {
    const res = await api('get_bootstrap');
    App.state = res.state;
    App.meta = res.meta;
  }

  // ====================================================================== toasts & modals
  function toast(msg, type, ms) {
    const box = $('#toasts');
    if (!box) return;
    const kind = type || 'info';
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    const ic = kind === 'success' ? 'checkCircle' : kind === 'error' ? 'alertCircle' : kind === 'warn' ? 'alertTriangle' : 'info';
    el.innerHTML = `${icon(ic)}<div>${esc(msg)}</div>`;
    box.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 230);
    }, ms || 2600);
  }

  function openModal(opts) {
    const root = $('#modal-root');
    const o = opts || {};
    App.modal.ctx = { dismissible: o.dismissible !== false, onClose: o.onClose || null, confirm: null };
    root.innerHTML = `<div class="modal ${o.size || ''}" role="dialog" aria-modal="true">
      <div class="modal-head"><div><div class="modal-title">${esc(o.title || '')}</div>${o.subtitle ? `<div class="modal-sub">${esc(o.subtitle)}</div>` : ''}</div>${o.dismissible !== false ? `<button type="button" class="modal-close" data-action="modal-close" aria-label="关闭">${icon('x')}</button>` : ''}</div>
      <div class="modal-body">${o.body || ''}</div>
      ${o.footer ? `<div class="modal-foot">${o.footer}</div>` : ''}
    </div>`;
    root.classList.add('open');
    if (o.onMount) o.onMount(root);
  }

  function closeModal(force) {
    const ctx = App.modal.ctx;
    if (!ctx) return;
    if (!force && ctx.dismissible === false) return;
    if (ctx.confirm) {
      const resolver = ctx.confirm;
      ctx.confirm = null;
      resolver(false);
    }
    App.modal.ctx = null;
    const root = $('#modal-root');
    root.classList.remove('open');
    root.innerHTML = '';
    if (ctx.onClose) ctx.onClose();
  }

  function confirmDialog(opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      openModal({
        title: o.title || '请确认',
        size: 'sm',
        body: `<div class="confirm-text">${o.html || esc(o.message || '')}</div>`,
        footer: `<button type="button" class="btn btn-ghost" data-action="confirm-cancel">${esc(o.cancelText || '取消')}</button><button type="button" class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-ok">${esc(o.okText || '确定')}</button>`,
        dismissible: true,
      });
      if (App.modal.ctx) App.modal.ctx.confirm = resolve;
    });
  }

  function showModalError(sel, msg) {
    const el = $(sel);
    if (el) {
      el.textContent = msg;
      el.classList.add('show');
      el.scrollIntoView({ block: 'nearest' });
    } else {
      toast(msg, 'error');
    }
  }

  // ====================================================================== question helpers
  function typeClass(type) {
    const t = String(type || '');
    if (t.includes('单选')) return 'tb-single';
    if (t.includes('多选') || t.includes('不定项')) return 'tb-multiple';
    if (t.includes('判断')) return 'tb-judge';
    if (t.includes('填空')) return 'tb-fill';
    return 'tb-subj';
  }
  function typeBadge(type) {
    return `<span class="badge ${typeClass(type)}">${esc(type || '其他题')}</span>`;
  }
  function typeDesc(type) {
    const t = String(type || '');
    if (t.includes('单选')) return '每题只有一个正确答案';
    if (t.includes('多选') || t.includes('不定项')) return '选出全部正确答案，少选、错选均不得分';
    if (t.includes('判断')) return '判断对或错';
    if (t.includes('填空')) return '自动比对文字答案，忽略大小写、全半角与首尾空格';
    return '主观题 · 不自动判分，对照参考答案自评';
  }
  function typeCounts(questions) {
    const counts = new Map();
    (questions || []).forEach((q) => counts.set(q.type, (counts.get(q.type) || 0) + 1));
    const ordered = [];
    TYPE_ORDER.forEach((t) => {
      if (counts.has(t)) { ordered.push({ type: t, count: counts.get(t) }); counts.delete(t); }
    });
    counts.forEach((count, type) => ordered.push({ type, count }));
    return ordered;
  }
  function availableTypes(ids) {
    const counts = new Map();
    const idSet = new Set(ids || []);
    banks().forEach((b) => {
      if (!idSet.has(b.id)) return;
      b.questions.forEach((q) => counts.set(q.type, (counts.get(q.type) || 0) + 1));
    });
    const ordered = [];
    TYPE_ORDER.forEach((t) => {
      if (counts.has(t)) { ordered.push({ type: t, count: counts.get(t) }); counts.delete(t); }
    });
    counts.forEach((count, type) => ordered.push({ type, count }));
    return ordered;
  }
  function optionByKey(q, key) { return (q.options || []).find((o) => o.key === key) || null; }
  function displayOptions(q, optionOrder) {
    const opts = q.options || [];
    if (!opts.length) return [];
    const keys = opts.map((o) => o.key);
    const validOrder = Array.isArray(optionOrder) && optionOrder.length === keys.length && optionOrder.every((k) => keys.includes(k));
    const order = validOrder ? optionOrder : keys;
    return order.map((origKey, i) => {
      const o = optionByKey(q, origKey);
      return { displayKey: LETTERS[i], origKey, text: o ? o.text : '', textHtml: o && o.textHtml ? o.textHtml : '' };
    });
  }
  function correctAnswerText(q, optionOrder) {
    const ot = q.objectiveType;
    if (ot === 'single' || ot === 'multiple' || ot === 'judge') {
      if (ot === 'judge') {
        return (q.answer || []).map((k) => { const o = optionByKey(q, k); return o ? o.text : k; }).join('、');
      }
      const disp = displayOptions(q, optionOrder);
      const map = new Map(disp.map((d) => [d.origKey, d.displayKey]));
      return (q.answer || []).map((k) => map.get(k) || k).sort().join('、');
    }
    if (ot === 'fill') {
      const a = q.answer || [];
      if (a.length <= 1) return a[0] || '';
      return a.map((x, i) => `第${i + 1}空：${x}`).join('；');
    }
    return q.reference || '（未提供参考答案）';
  }
  function userAnswerText(q, response, optionOrder) {
    const ot = q.objectiveType;
    if (ot === 'single' || ot === 'multiple' || ot === 'judge') {
      if (!Array.isArray(response) || !response.length) return '未作答';
      if (ot === 'judge') {
        return response.map((k) => { const o = optionByKey(q, k); return o ? o.text : k; }).join('、');
      }
      const disp = displayOptions(q, optionOrder);
      const map = new Map(disp.map((d) => [d.origKey, d.displayKey]));
      return response.map((k) => map.get(k) || k).sort().join('、');
    }
    if (ot === 'fill') {
      const a = Array.isArray(response) ? response : [];
      if (a.length <= 1) return (a[0] || '').trim() || '（空）';
      return a.map((x, i) => `第${i + 1}空：${String(x || '').trim() || '（空）'}`).join('；');
    }
    const t = String(response === null || response === undefined ? '' : response).trim();
    return t || '（未作答）';
  }
  function staticOptionsHtml(q, selectedKeys, showUserWrong) {
    const opts = q.options || [];
    if (!opts.length) return '';
    const sel = Array.isArray(selectedKeys) ? selectedKeys : [];
    return `<div class="opt-list">${opts.map((o) => {
      const isCorrect = (q.answer || []).includes(o.key);
      const chosen = sel.includes(o.key);
      let cls = 'opt-row locked';
      let mark = '';
      if (isCorrect) {
        cls += ' is-correct';
        mark = `<span class="opt-mark">${icon('check')}正确答案</span>`;
      } else if (showUserWrong && chosen) {
        cls += ' is-wrong';
        mark = `<span class="opt-mark">${icon('x')}你的选择</span>`;
      }
      return `<div class="${cls}"><span class="opt-key">${esc(o.key)}</span><span class="opt-text">${optHtml(o)}</span>${mark}</div>`;
    }).join('')}</div>`;
  }
  function isComposite(q) {
    return !!(q && Array.isArray(q.subQuestions) && q.subQuestions.length);
  }
  function safeHtml(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = String(html || '');
    tpl.content.querySelectorAll('script,style,iframe,object,embed,link,meta,img,canvas,video,audio,form,input,button,textarea,select,noscript,template').forEach((n) => n.remove());
    tpl.content.querySelectorAll('*').forEach((el) => {
      Array.from(el.attributes).forEach((a) => {
        const name = a.name.toLowerCase();
        const val = String(a.value || '');
        if (name.startsWith('on') || name === 'id' || name === 'class') el.removeAttribute(a.name);
        else if (name === 'href' && /^\s*javascript:/i.test(val)) el.removeAttribute(a.name);
        else if (name === 'style' && /url\s*\(|expression\s*\(|javascript:|@import/i.test(val)) el.removeAttribute(a.name);
      });
    });
    return tpl.innerHTML;
  }
  function stemInner(q) {
    const html = q && typeof q.stemHtml === 'string' ? q.stemHtml.trim() : '';
    return html ? `<div class="stem-html">${safeHtml(html)}</div>` : `<div class="stem-plain">${esc((q && q.stem) || '')}</div>`;
  }
  function optHtml(o) {
    const html = o && typeof o.textHtml === 'string' ? o.textHtml.trim() : '';
    return html ? `<span class="opt-html">${safeHtml(html)}</span>` : esc((o && o.text) || '');
  }
  function renderStem(q, cls) {
    return `<div class="${cls || 'stem-wrap'}">${stemInner(q)}</div>`;
  }
  function loadMaterialPanePrefs() {
    try {
      const raw = localStorage.getItem('ichaoxing.materialPane');
      if (raw) {
        const p = JSON.parse(raw);
        return {
          width: clamp(Number(p.width) || 40, 22, 65),
          collapsed: !!p.collapsed,
          subjective: !!p.subjective,
        };
      }
    } catch (e) { /* storage unavailable */ }
    return { width: 40, collapsed: false, subjective: false };
  }
  function saveMaterialPanePrefs() {
    try { localStorage.setItem('ichaoxing.materialPane', JSON.stringify(App.materialPane)); } catch (e) { /* ignore */ }
  }
  function hasStemSidebar(q) {
    return isComposite(q) || q.kind === 'subjective';
  }
  function stemSidebarOn(isComp) {
    if (!App.materialPane) App.materialPane = loadMaterialPanePrefs();
    return isComp ? !App.materialPane.collapsed : !!App.materialPane.subjective;
  }
  function stemSidebarLayout(q, bodyHtml) {
    const isComp = isComposite(q);
    const kind = isComp ? 'composite' : 'subjective';
    if (!App.materialPane) App.materialPane = loadMaterialPanePrefs();
    const mp = App.materialPane;
    const expandLabel = isComp ? '侧边栏显示材料' : '侧边栏显示题目';
    const title = isComp ? '阅读材料' : '题目';
    if (!stemSidebarOn(isComp)) {
      return `<div class="sidebar-off">
        <button type="button" class="btn btn-ghost btn-sm material-expand" data-action="sidebar-toggle" data-kind="${kind}" title="把题目放到左侧侧边栏">${icon('book')}${expandLabel}</button>
        <div class="q-stem">${stemInner(q)}</div>
        ${bodyHtml}
      </div>`;
    }
    return `<div class="composite-layout" style="--material-w:${mp.width}%">
      <aside class="material-pane">
        <div class="material-head">
          <span class="material-title">${title}</span>
          <button type="button" class="material-close" data-action="sidebar-toggle" data-kind="${kind}" title="取消侧边栏，把题目放回作答区上方">${icon('chevronLeft')}取消侧边栏</button>
        </div>
        <div class="material-scroll">${renderStem(q, 'material-body')}</div>
      </aside>
      <div class="pane-resizer" data-resizer title="拖动调整宽度"></div>
      <div class="sub-pane">${bodyHtml}</div>
    </div>`;
  }
  function isObjectiveQ(q) {
    if (!q) return false;
    if (q.objectiveType) return true;
    return isComposite(q) && q.subQuestions.some((s) => !!s.objectiveType);
  }
  function gradeSubLocal(sub, response) {
    const resp = normalizeLocalAnswer(sub, response);
    const ot = sub.objectiveType;
    const answered = isQuestionAnswered(sub, resp);
    if (ot === 'single' || ot === 'multiple' || ot === 'judge') {
      const expected = sub.answer || [];
      const ok = answered && resp.length === expected.length && expected.every((k) => resp.includes(k));
      return { response: resp, answered, status: ok ? 'correct' : 'wrong' };
    }
    if (ot === 'fill') {
      const expected = sub.answer || [];
      const ok = answered && resp.length === expected.length && resp.every((v, i) => normFill(v) === normFill(expected[i]));
      return { response: resp, answered, status: ok ? 'correct' : 'wrong' };
    }
    return { response: resp, answered, status: 'ungraded' };
  }
  function compositeSubHead(sub, i) {
    const score = fmtScore(sub.score) ? `<span class="badge badge-soft">${fmtScore(sub.score)}</span>` : '';
    return `<div class="sub-q-head"><span class="sub-no">(${i + 1})</span>${typeBadge(sub.type)}${score}</div>`;
  }
  function compositeSubsStaticHtml(q, rawResp, opts) {
    const showUser = !opts || opts.showUser !== false;
    const resp = normalizeLocalAnswer(q, rawResp);
    return `<div class="sub-list">${q.subQuestions.map((sub, i) => {
      const g = gradeSubLocal(sub, resp[i]);
      const val = g.response;
      const ot = sub.objectiveType;
      let body = renderStem(sub, 'sub-q-stem');
      if (ot === 'single' || ot === 'multiple' || ot === 'judge') body += staticOptionsHtml(sub, val, showUser);
      if (ot) {
        if (showUser) body += `<div class="rv-user-line"><b>你的作答：</b>${esc(userAnswerText(sub, val))}</div>`;
        body += `<div class="wd-answer-row"><span>正确答案：<span class="good">${esc(correctAnswerText(sub))}</span></span></div>`;
      } else {
        if (showUser) body += `<div class="rv-user-line"><b>你的作答：</b>${esc(userAnswerText(sub, val))}</div>`;
        body += `<div class="reference-box"><div class="rb-label">${icon('book')}参考答案</div><div class="reference-body">${esc(sub.reference || '（未提供参考答案）')}</div></div>`;
      }
      if (sub.analysis) body += `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(sub.analysis)}</div></div>`;
      let badge = '';
      if (showUser) {
        badge = ot
          ? `<span class="badge ${g.status === 'correct' ? 'badge-green' : 'badge-red'}">${g.status === 'correct' ? '正确' : (g.answered ? '错误' : '未作答')}</span>`
          : `<span class="badge badge-blue">主观题 · 不判分</span>`;
      }
      return `<div class="sub-q">${compositeSubHead(sub, i)}${badge}${body}</div>`;
    }).join('')}</div>`;
  }
  function defaultAnswer(q) {
    if (isComposite(q)) return q.subQuestions.map((sub) => defaultAnswer(sub));
    if (q.objectiveType === 'fill') return new Array((q.answer || []).length).fill('');
    if (q.objectiveType) return [];
    return '';
  }
  function normalizeLocalAnswer(q, raw) {
    if (isComposite(q)) {
      const arr = Array.isArray(raw) ? raw : [];
      return q.subQuestions.map((sub, i) => normalizeLocalAnswer(sub, arr[i]));
    }
    if (q.objectiveType === 'fill') {
      const n = (q.answer || []).length;
      const arr = Array.isArray(raw) ? raw : [];
      return Array.from({ length: n }, (_, i) => (arr[i] === null || arr[i] === undefined ? '' : String(arr[i])));
    }
    if (q.objectiveType) return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string') : [];
    return raw === null || raw === undefined ? '' : String(raw);
  }
  function isQuestionAnswered(q, val) {
    if (isComposite(q)) {
      const pairs = q.subQuestions.map((sub, i) => [sub, Array.isArray(val) ? val[i] : undefined]);
      const objPairs = pairs.filter(([sub]) => !!sub.objectiveType);
      if (objPairs.length) return objPairs.every(([sub, v]) => isQuestionAnswered(sub, v));
      return pairs.some(([sub, v]) => isQuestionAnswered(sub, v));
    }
    if (q.objectiveType === 'fill') return Array.isArray(val) && val.some((x) => String(x || '').trim() !== '');
    if (q.objectiveType) return Array.isArray(val) && val.length > 0;
    return String(val || '').trim() !== '';
  }
  function countExamAnswered(exam) {
    return exam.items.filter((it) => isQuestionAnswered(it.question, normalizeLocalAnswer(it.question, exam.answers[it.key]))).length;
  }

  // ====================================================================== navigation & core rendering
  async function go(view) {
    if (App.view === 'exam' && view !== 'exam') {
      try { await flushExamSaves(); } catch (e) { /* ignore */ }
    }
    App.view = view;
    if (view === 'wrong') {
      const b = activeBank();
      if (b && App.wrongBankId !== b.id) {
        App.wrongBankId = b.id;
        App.wrongSearch = '';
        App.wrongType = 'all';
        App.wrongExpanded = new Set();
      }
    }
    render();
  }

  function updateSidebar() {
    const b = activeBank();
    const homeNav = $('#nav-home');
    const wrongNav = $('#nav-wrong');
    const tutorialNav = $('#nav-tutorial');
    const badge = $('#nav-wrong-count');
    const chip = $('#sidebar-bank');
    if (homeNav) homeNav.classList.toggle('active', App.view !== 'wrong' && App.view !== 'wrong_practice' && App.view !== 'tutorial');
    if (wrongNav) wrongNav.classList.toggle('active', App.view === 'wrong' || App.view === 'wrong_practice');
    if (tutorialNav) tutorialNav.classList.toggle('active', App.view === 'tutorial');
    const wc = b ? wrongEntries(b.id).length : 0;
    if (badge) {
      badge.hidden = !(b && wc > 0);
      badge.textContent = wc > 99 ? '99+' : String(wc);
    }
    if (chip) chip.textContent = b ? `当前题库：${b.name}` : '尚未导入题库';
  }

  function render() {
    clearInterval(App.timerId);
    App.timerId = null;
    clearTimeout(App.studyAutoTimer);
    App.studyAutoTimer = null;
    App.kbCursor = -1;
    const viewEl = $('#view');
    if (!viewEl) return;
    const b = activeBank();
    if (['bank', 'study', 'wrong', 'wrong_practice', 'exam_setup'].includes(App.view) && !b) App.view = 'home';
    if (App.view === 'study') {
      const rec = b ? studyRec(b.id) : null;
      if (!rec || !rec.session) App.view = 'bank';
    }
    if (App.view === 'wrong_practice') {
      const rec = b ? wrongPracticeRec(b.id) : null;
      if (!rec || !rec.session || !studyContext()) App.view = b ? 'wrong' : 'home';
    }
    if (App.view === 'exam') {
      const cur = currentExam();
      if (!cur) App.view = b ? 'exam_setup' : 'home';
      else if (cur.status === 'finished') App.view = 'exam_result';
    }
    if (App.view === 'exam_result') {
      const cur = currentExam();
      if (!cur) App.view = b ? 'exam_setup' : 'home';
      else if (cur.status !== 'finished') App.view = 'exam';
    }
    let html = '';
    switch (App.view) {
      case 'bank': html = viewBank(); break;
      case 'study':
      case 'wrong_practice': html = viewStudy(); break;
      case 'exam_setup': html = viewExamSetup(); break;
      case 'exam': html = viewExam(); break;
      case 'exam_result': html = viewExamResult(); break;
      case 'wrong': html = viewWrong(); break;
      case 'tutorial': html = viewTutorial(); break;
      default: App.view = 'home'; html = viewHome(); break;
    }
    updateSidebar();
    viewEl.innerHTML = html;
    viewEl.scrollTop = 0;
    if (App.view === 'wrong') renderWrongList();
    if (App.view === 'exam') startExamTimer();
    if (App.view === 'study' || App.view === 'wrong_practice') updateStudyConfirmState();
    if (App.view === 'exam_setup') updateExamSetupSummary();
  }

  // ====================================================================== home view
  function viewHome() {
    const list = banks();
    const cur = currentExam();
    let pending = '';
    if (cur) {
      const done = cur.status === 'finished';
      const answered = countExamAnswered(cur);
      pending = `<div class="pending-banner">
        <div class="pending-icon">${icon(done ? 'flag' : 'clock')}</div>
        <div class="pending-text">
          <div class="pending-title">${done ? '有一场考试已交卷，等待查看结果' : '有一场考试正在进行中'}</div>
          <div class="pending-sub">${esc(cur.bankNames.join(' + '))} · ${done ? `共 ${cur.items.length} 题，已交卷` : `已答 ${answered} / ${cur.items.length} 题`} · 进度已保存</div>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-action="resume-exam-banner">${done ? '查看结果' : '继续考试'}</button>
        <button type="button" class="btn btn-ghost btn-sm" data-action="discard-exam-banner">放弃</button>
      </div>`;
    }
    const head = `<div class="page-head">
      <div>
        <div class="eyebrow">题库管理</div>
        <h1>我的题库</h1>
        <div class="page-sub">导入学习通导出的 ZIP 压缩包，输入题库名即可自动生成题库；支持背题、考试组卷与错题本。</div>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-ghost btn-lg" data-action="nav-tutorial">${icon('help')}获取题库包教程</button>
        <button type="button" class="btn btn-primary btn-lg" data-action="open-import">${icon('plus')}导入题库</button>
      </div>
    </div>`;

    if (!list.length) {
      return `<div class="page">${head}
        <div class="card empty-state">
          <div class="empty-art">${icon('bookOpen')}</div>
          <h2>还没有题库，先导入一个吧</h2>
          <p>把学习通考试「查看详情」页面（含 _files 文件夹）打包成 ZIP，导入后自动识别单选、多选、判断、填空和各类主观题。</p>
          <div class="empty-steps">
            <div class="empty-step"><span class="step-num">1</span><div><b>输入自定义题库名</b><span>例如「网络安全期末复习」</span></div></div>
            <div class="empty-step"><span class="step-num">2</span><div><b>选择打包好的 ZIP</b><span>页面 HTML 与 _files 文件夹一起压缩</span></div></div>
            <div class="empty-step"><span class="step-num">3</span><div><b>开始背题或考试</b><span>进度、错题本与考试记录自动保存</span></div></div>
          </div>
          <div class="empty-cta">
            <button type="button" class="btn btn-primary btn-lg" data-action="open-import">${icon('upload')}导入第一个题库</button>
            <button type="button" class="btn btn-ghost btn-lg" data-action="nav-tutorial">${icon('help')}如何获取题库包？查看图文教程</button>
          </div>
        </div>
      </div>`;
    }

    const cards = list.map((b, i) => {
      const tc = typeCounts(b.questions);
      const objN = b.questions.filter((q) => q.objectiveType).length;
      const wrongN = wrongEntries(b.id).length;
      const rec = studyRec(b.id) || {};
      const session = rec.session;
      const isActive = b.id === App.state.activeBankId;
      const grad = TILE_GRADIENTS[i % TILE_GRADIENTS.length];
      const initial = (b.name.trim().charAt(0) || '题').toUpperCase();
      const sessAnswered = session ? Object.keys(session.answers || {}).length : 0;
      const lastAcc = rec.lastStudy && rec.lastStudy.accuracy !== null && rec.lastStudy.accuracy !== undefined ? `上次背题正确率 ${fmtPct(rec.lastStudy.accuracy)}` : '';
      return `<div class="card bank-card" data-action="enter-bank" data-id="${b.id}" tabindex="0">
        <div class="bank-top">
          <div class="bank-tile" style="background:${grad}">${esc(initial)}</div>
          <div class="bank-title-wrap">
            <div class="bank-name">${esc(b.name)}</div>
            <div class="bank-meta">
              <span>${fmtDate(b.createdAt)} 导入</span>
              ${isActive ? '<span class="active-pill">当前题库</span>' : ''}
              ${session ? `<span class="study-mini">背题中 ${clamp((session.index || 0) + 1, 1, session.order.length)}/${session.order.length}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="bank-stats">
          <span class="num">${b.questions.length}</span><span class="unit">道题</span>
          <span class="dot-sep">·</span><span class="sub">客观题 ${objN} 道</span>
          <span class="dot-sep">·</span><span class="sub">主观题 ${b.questions.length - objN} 道</span>
        </div>
        <div class="chips">${tc.map((t) => `<span class="chip">${esc(t.type)}<b>${t.count}</b></span>`).join('')}</div>
        <div class="bank-foot">
          <div class="bank-foot-left">${icon('flag')}<span>错题本 <b>${wrongN}</b> 道${lastAcc ? ` · ${lastAcc}` : ''}${session ? ` · 已答 ${sessAnswered} 题` : ''}</span></div>
          <div class="bank-actions">
            <span class="enter-hint">进入${icon('arrowRight')}</span>
            <button type="button" class="icon-btn" data-action="rename-bank" data-id="${b.id}" title="重命名">${icon('edit')}</button>
            <button type="button" class="icon-btn danger" data-action="delete-bank" data-id="${b.id}" title="删除题库">${icon('trash')}</button>
          </div>
        </div>
      </div>`;
    }).join('');

    return `<div class="page">${head}${pending}<div class="bank-grid">${cards}</div></div>`;
  }

  // ====================================================================== tutorial view
  function viewTutorial() {
    const ctaButtons = `<button type="button" class="btn btn-ghost" data-action="go-home">返回我的题库</button><button type="button" class="btn btn-primary btn-lg" data-action="open-import">${icon('upload')}导入题库</button>`;
    return `<div class="page tutorial-page">
      <div class="page-head">
        <div>
          <div class="eyebrow">使用教程</div>
          <h1>如何获取题库包？</h1>
          <div class="page-sub">把学习通里已提交的考试试卷保存成网页，再将两个文件一起压缩成 ZIP，就能在软件里一键生成题库。</div>
        </div>
        <div class="head-actions">
          <button type="button" class="btn btn-ghost" data-action="go-home">${icon('chevronLeft')}返回我的题库</button>
          <button type="button" class="btn btn-primary" data-action="open-import">${icon('upload')}导入题库</button>
        </div>
      </div>
      <div class="tut-overview">
        <span class="tut-overview-item"><b>1</b>进入试卷详情</span>
        <span class="tut-overview-item"><b>2</b>空白处右键「另存为」</span>
        <span class="tut-overview-item"><b>3</b>保存类型选「网页，全部」</span>
        <span class="tut-overview-item"><b>4</b>两个文件一起压缩成 ZIP</span>
      </div>

      <section class="card tut-step">
        <div class="tut-head"><span class="tut-num">1</span><div><div class="tut-title">打开已提交、可查看试卷的考试</div><div class="tut-desc">进入学习通中一场<strong>已提交且允许查看试卷</strong>的考试，在成绩页点击「查看试卷详情」，打开包含全部题目的试卷页面。</div></div></div>
        <figure class="tut-figure narrow"><img src="tutorial/step1.png" alt="在学习通成绩页点击查看试卷详情" draggable="false"></figure>
      </section>

      <section class="card tut-step">
        <div class="tut-head"><span class="tut-num">2</span><div><div class="tut-title">在试卷页面空白处右键，选择「另存为」</div><div class="tut-desc">进入试卷详情后，在页面<strong>空白地方点击鼠标右键</strong>，在弹出的菜单中选择「另存为」（也可以按键盘 <code>Ctrl + S</code>）。</div></div></div>
        <figure class="tut-figure compact"><img src="tutorial/step2.png" alt="在试卷页面空白处右键选择另存为" draggable="false"></figure>
      </section>

      <section class="card tut-step">
        <div class="tut-head"><span class="tut-num">3</span><div><div class="tut-title">保存类型选择「网页，全部」，格式为 HTML</div><div class="tut-desc">在另存为窗口中，把「保存类型」选为 <code>网页，全部 (*.htm;*.html)</code>，文件名保持 <code>查看详情.html</code>，选择好保存位置后点击「保存」。保存完成后，目标文件夹里会出现 <strong>查看详情.html</strong> 和 <strong>查看详情_files 文件夹</strong> 两个项目。</div></div></div>
        <figure class="tut-figure"><img src="tutorial/step3.png" alt="另存为窗口：保存类型选择网页，全部，文件名查看详情.html" draggable="false"></figure>
      </section>

      <section class="card tut-step">
        <div class="tut-head"><span class="tut-num">4</span><div><div class="tut-title">将两个文件一起右键打成压缩包</div><div class="tut-desc">同时选中 <code>查看详情.html</code> 和 <code>查看详情_files</code> 文件夹，点击鼠标右键 →「发送到」→「压缩(zipped)文件夹」，即可得到 ZIP 压缩包。若右键菜单没有该选项，也可以用 7-Zip、Bandizip、WinRAR 等工具选择「添加到压缩文件」。</div></div></div>
        <figure class="tut-figure compact2"><img src="tutorial/step4.png" alt="同时选中两个文件，右键发送到压缩(zipped)文件夹" draggable="false"></figure>
      </section>

      <div class="card tut-tips">
        <div class="tut-tips-title">${icon('alertTriangle')}打包时的注意事项</div>
        <ul>
          <li><b>两个项目必须一起压缩：</b>只压 HTML 或只压 _files 文件夹都会导致题库包不完整。</li>
          <li><b>可以整体压缩：</b>选中「查看详情.html」和「查看详情_files」两项后压缩，压缩包内会直接包含这两个项目；多套一层文件夹也可以，软件会自动查找。</li>
          <li><b>保存位置随意：</b>网页和 ZIP 可以放在 D 盘、E 盘等任意位置，软件只读取你选择的 ZIP 文件，不会修改原文件。</li>
          <li><b>生成题库：</b>回到软件点击「导入题库」，输入自定义题库名称并选择刚才的 ZIP，即可自动生成题库。</li>
        </ul>
      </div>

      <div class="card tut-cta">
        <div><div class="tut-cta-text">已经拿到 ZIP 压缩包了？</div><div class="tut-cta-sub">回到「我的题库」导入，或直接在这里开始导入。</div></div>
        <div class="tut-cta-actions">${ctaButtons}</div>
      </div>
    </div>`;
  }

  // ====================================================================== import / rename / delete
  function importModalBody() {
    const f = App.importForm;
    return `<div class="import-steps">
        <div class="import-step-tag"><b>1</b>输入自定义题库名</div>
        <div class="import-step-tag"><b>2</b>选择打包好的 ZIP</div>
        <div class="import-step-tag"><b>3</b>自动生成题库</div>
      </div>
      <div class="import-tutorial-tip"><span>${icon('help')}不知道怎么获取题库 ZIP？</span><button type="button" class="btn-link" data-action="open-tutorial-from-import">查看图文教程 →</button></div>
      <div class="form-row">
        <div class="form-label">题库名称 <small>必填，之后可以重命名</small></div>
        <input id="import-name" class="text-input" data-input="import-name" maxlength="40" placeholder="例如：网络安全期末复习" value="${esc(f.name)}" autocomplete="off">
      </div>
      <div class="form-row">
        <div class="form-label">ZIP 压缩包 <small>学习通考试「查看详情」页面打包</small></div>
        <div class="file-pick-row">
          <div class="file-path ${f.path ? 'has-file' : ''}" id="import-path" title="${esc(f.path)}"><span>${f.path ? esc(f.path) : '尚未选择文件'}</span></div>
          <button type="button" class="btn btn-soft" data-action="pick-zip">${icon('folder')}选择文件</button>
        </div>
        <div class="form-hint">自动识别单选题、多选题、判断题、填空题、简答题、应用题、名词解释、论述题、案例分析题等题型；题目、答案与解析均保存在本机。</div>
      </div>
      <div class="form-error" id="import-error"></div>`;
  }

  function openImportModal() {
    App.importForm = { name: '', path: '', busy: false };
    openModal({
      title: '导入题库',
      subtitle: '导入学习通考试页面的 ZIP 压缩包，自动识别题型并生成题库',
      size: 'md',
      body: importModalBody(),
      footer: `<button type="button" class="btn btn-ghost" data-action="modal-close">取消</button><button type="button" class="btn btn-primary" id="import-submit" data-action="submit-import">${icon('upload')}导入并生成题库</button>`,
      onClose: () => { App.importForm.busy = false; },
    });
    setTimeout(() => { const el = $('#import-name'); if (el) el.focus(); }, 70);
  }

  function updateImportPathUI() {
    const box = $('#import-path');
    if (!box) return;
    const f = App.importForm;
    box.classList.toggle('has-file', !!f.path);
    box.title = f.path || '';
    box.innerHTML = `<span>${f.path ? esc(f.path) : '尚未选择文件'}</span>`;
  }

  async function pickZip() {
    if (App.importForm.busy) return;
    try {
      const res = await api('choose_zip');
      if (res.path) {
        App.importForm.path = res.path;
        updateImportPathUI();
        const err = $('#import-error');
        if (err) err.classList.remove('show');
        const nameEl = $('#import-name');
        if (nameEl && !App.importForm.name.trim()) nameEl.focus();
      }
    } catch (err) {
      showModalError('#import-error', err.message);
    }
  }

  async function submitImport() {
    if (App.importForm.busy) return;
    const name = App.importForm.name.trim();
    const errEl = $('#import-error');
    const showErr = (m) => { if (errEl) { errEl.textContent = m; errEl.classList.add('show'); } else toast(m, 'error'); };
    if (!name) return showErr('请先输入自定义题库名称');
    if (!App.importForm.path) return showErr('请选择要导入的 ZIP 压缩包');
    if (errEl) errEl.classList.remove('show');
    App.importForm.busy = true;
    const btn = $('#import-submit');
    if (btn) { btn.disabled = true; btn.textContent = '正在解析并生成题库…'; }
    try {
      const res = await api('import_bank', name, App.importForm.path);
      await reloadState();
      App.importForm.busy = false;
      App.examDraft = null;
      closeModal(true);
      App.view = 'home';
      render();
      const total = (res.typeCounts || []).reduce((s, t) => s + t.count, 0);
      const warnings = res.warnings || [];
      if (warnings.length) {
        toast(`已生成题库《${name}》，共 ${total} 题（${warnings.length} 条解析提示）`, 'warn', 4200);
      } else {
        toast(`已生成题库《${name}》，共 ${total} 题`, 'success');
      }
    } catch (err) {
      App.importForm.busy = false;
      if (btn) { btn.disabled = false; btn.innerHTML = `${icon('upload')}导入并生成题库`; }
      if (App.modal.ctx) showModalError('#import-error', err.message); else toast(err.message, 'error');
    }
  }

  function openRenameModal(bankId) {
    const b = bankById(bankId);
    if (!b) return;
    App.renameTarget = b.id;
    openModal({
      title: '重命名题库',
      body: `<div class="form-row"><div class="form-label">新的题库名称</div><input id="rename-input" class="text-input" maxlength="40" value="${esc(b.name)}"></div><div class="form-error" id="rename-error"></div>`,
      footer: `<button type="button" class="btn btn-ghost" data-action="modal-close">取消</button><button type="button" class="btn btn-primary" data-action="submit-rename">保存</button>`,
      onClose: () => { App.renameTarget = null; },
    });
    setTimeout(() => { const el = $('#rename-input'); if (el) { el.focus(); el.select(); } }, 70);
  }

  async function submitRename() {
    const b = bankById(App.renameTarget);
    const input = $('#rename-input');
    if (!b || !input) return;
    try {
      await api('rename_bank', b.id, input.value);
      await reloadState();
      closeModal(true);
      render();
      toast('题库已重命名', 'success');
    } catch (err) {
      showModalError('#rename-error', err.message);
    }
  }

  async function confirmDeleteBank(bankId) {
    const b = bankById(bankId);
    if (!b) return;
    const wrongN = wrongEntries(bankId).length;
    const cur = currentExam();
    const affectsExam = !!(cur && cur.bankIds.includes(bankId));
    const html = `<p>确定删除题库 <b>《${esc(b.name)}》</b> 吗？</p>
      <p style="margin-top:8px">将同时删除其中的 <b>${b.questions.length}</b> 道题、错题本中的 <b>${wrongN}</b> 道错题以及背题进度${affectsExam ? '，并放弃当前引用该题库的考试' : ''}。此操作不可恢复。</p>`;
    const ok = await confirmDialog({ title: '删除题库', html, okText: '删除', danger: true });
    if (!ok) return;
    try {
      const res = await api('delete_bank', bankId);
      await reloadState();
      App.examDraft = null;
      if (App.view === 'bank' || App.view === 'wrong') App.view = 'home';
      render();
      toast(res.exam_discarded ? '题库已删除，相关考试已放弃' : '题库已删除', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function enterBank(bankId) {
    const b = bankById(bankId);
    if (!b) return;
    try {
      if (App.state.activeBankId !== bankId) {
        await api('set_active_bank', bankId);
        await reloadState();
        App.examDraft = null;
        App.studyDrafts = {};
        App.wrongBankId = null;
      }
      App.view = 'bank';
      render();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ====================================================================== bank detail view
  function viewBank() {
    const b = activeBank();
    const rec = studyRec(b.id) || {};
    const settings = rec.settings || { shuffleQuestions: false, shuffleOptions: false };
    const session = rec.session;
    const qs = b.questions;
    const tc = typeCounts(qs);
    const objN = qs.filter((q) => q.objectiveType).length;
    const subN = qs.length - objN;
    const wrongN = wrongEntries(b.id).length;
    const cur = currentExam();
    const hist = (App.state.exam.history || []).filter((h) => (h.bankIds || []).includes(b.id)).slice().reverse();

    let recent = null;
    let recentFrom = '';
    for (const h of hist) {
      if (h.accuracy !== null && h.accuracy !== undefined) { recent = h.accuracy; recentFrom = '来自最近一次考试'; break; }
    }
    if (recent === null && rec.lastStudy && rec.lastStudy.accuracy !== null && rec.lastStudy.accuracy !== undefined) {
      recent = rec.lastStudy.accuracy;
      recentFrom = '来自最近一轮背题';
    }

    const order = session ? (session.order || []).filter((qid) => qs.some((q) => q.id === qid)) : [];
    const sessTotal = order.length;
    const sessIdx = session ? clamp((Number(session.index) || 0) + 1, 1, Math.max(1, sessTotal)) : 0;
    const sessAnswered = session ? order.filter((qid) => session.answers && session.answers[qid]).length : 0;

    const head = `<button type="button" class="back-link" data-action="go-home">${icon('chevronLeft')}全部题库</button>
      <div class="page-head" style="margin-bottom:18px">
        <div>
          <div class="detail-title-row"><h1>${esc(b.name)}</h1></div>
          <div class="detail-meta">
            <span>${icon('clock')}导入于 ${fmtDate(b.createdAt)}</span>
            <span>${icon('fileText')}${esc(b.source || 'ZIP 压缩包')}</span>
            ${(b.importWarnings && b.importWarnings.length) ? `<span title="${esc(b.importWarnings.join('\n'))}" style="color:var(--amber)">${icon('alertTriangle')}${b.importWarnings.length} 条解析提示</span>` : ''}
          </div>
        </div>
        <div class="head-actions">
          <button type="button" class="btn btn-ghost" data-action="rename-bank" data-id="${b.id}">${icon('edit')}重命名</button>
          <button type="button" class="btn btn-ghost" data-action="delete-bank" data-id="${b.id}">${icon('trash')}删除</button>
        </div>
      </div>`;

    const stats = `<div class="stat-row">
      <div class="card stat-card"><div class="stat-label">题目总数</div><div class="stat-value">${qs.length}<small>题</small></div><div class="stat-sub">客观题 ${objN} 道 · 主观题 ${subN} 道</div></div>
      <div class="card stat-card"><div class="stat-label">题型种类</div><div class="stat-value">${tc.length}<small>种</small></div><div class="stat-sub">${esc(tc.map((t) => t.type).join('、'))}</div></div>
      <div class="card stat-card"><div class="stat-label">错题本</div><div class="stat-value" style="color:${wrongN ? 'var(--red)' : 'var(--ink)'}">${wrongN}<small>道</small></div><div class="stat-sub">${wrongN ? '支持增删改查' : '暂无错题'}</div></div>
      <div class="card stat-card"><div class="stat-label">最近正确率</div><div class="stat-value" style="color:${recent === null ? 'var(--muted)' : 'var(--primary)'}">${fmtPct(recent)}</div><div class="stat-sub">${recentFrom || '完成背题或考试后统计'}</div></div>
    </div>`;

    const studyCard = `<div class="card mode-card study">
      <div class="mode-head">
        <div class="mode-icon study">${icon('bookOpen')}</div>
        <div><div class="mode-title">背题模式</div><div class="mode-kicker">STUDY MODE</div></div>
      </div>
      <div class="mode-desc">逐题练习，确认后立即显示对错、正确答案与解析；答对自动进入下一题，答错停留查看解析。主观题核对参考答案、不自动判分。答错的客观题自动收入错题本。</div>
      <div class="switch-panel">
        <label class="switch-row">
          <span class="switch-label"><b>题目乱序</b><span>按题型分组，每轮开始时在组内随机打乱顺序</span></span>
          <span class="switch"><input type="checkbox" data-change="study-toggle-q" ${settings.shuffleQuestions ? 'checked' : ''}><span class="switch-ui"></span></span>
        </label>
        <label class="switch-row">
          <span class="switch-label"><b>选项乱序</b><span>打乱单选题、多选题的选项顺序（判断、填空保持原序）</span></span>
          <span class="switch"><input type="checkbox" data-change="study-toggle-o" ${settings.shuffleOptions ? 'checked' : ''}><span class="switch-ui"></span></span>
        </label>
      </div>
      ${session ? `<div class="resume-box"><div><div class="rb-title">上次背题进行中</div><div class="rb-sub">第 ${sessIdx} / ${sessTotal} 题 · 已确认 ${sessAnswered} 题</div></div><button type="button" class="btn btn-primary btn-sm" data-action="study-continue">继续背题 ${icon('arrowRight')}</button></div>` : ''}
      <div class="mode-actions">
        ${session ? `<button type="button" class="btn btn-ghost" data-action="study-start">${icon('rotate')}放弃进度并重新开始</button>` : `<button type="button" class="btn btn-primary btn-lg" data-action="study-start">${icon('play')}开始背题</button>`}
        ${!session && rec.lastStudy ? `<span class="muted" style="font-size:12.5px">上一轮：正确率 ${fmtPct(rec.lastStudy.accuracy)}${rec.lastStudy.objectiveAnswered ? ` · 答对 ${rec.lastStudy.correct}/${rec.lastStudy.objectiveAnswered}` : ''}</span>` : ''}
      </div>
    </div>`;

    const examCard = `<div class="card mode-card exam">
      <div class="mode-head">
        <div class="mode-icon exam">${icon('fileText')}</div>
        <div><div class="mode-title">考试模式</div><div class="mode-kicker">EXAM MODE</div></div>
      </div>
      <div class="mode-desc">随机抽题组卷，可自定义每个题型的数量，支持多个题库联合组卷。答题时不显示答案，交卷后统一统计正确率，再决定是否把错题加入错题本。</div>
      ${hist.length ? `<div class="exam-last"><span>上次考试：<b>${fmtPct(hist[0].accuracy)}</b> · 答对 ${hist[0].correct}/${hist[0].objectiveTotal} 道客观题</span><span class="muted">${fmtDate(hist[0].finishedAt)}</span></div>` : `<div class="exam-last"><span>还没有考试记录，先来组一套卷吧</span></div>`}
      ${cur ? `<div class="resume-box"><div><div class="rb-title">${cur.status === 'finished' ? '有一场考试待处理' : '有一场考试进行中'}</div><div class="rb-sub">${esc(cur.bankNames.join(' + '))} · ${cur.status === 'finished' ? '已交卷，等待查看结果' : '已答 ' + countExamAnswered(cur) + ' / ' + cur.items.length + ' 题'}</div></div><button type="button" class="btn btn-primary btn-sm" data-action="resume-current-exam">${cur.status === 'finished' ? '查看结果' : '继续考试'}</button></div>` : ''}
      <div class="mode-actions">
        <button type="button" class="btn btn-primary btn-lg" data-action="open-exam-setup">${icon('fileText')}${cur ? '进入考试模式' : '进入考试模式'}</button>
        <span class="muted" style="font-size:12.5px">${banks().length > 1 ? '可切换多个题库联合组卷' : '可调整各题型抽题数量'}</span>
      </div>
    </div>`;

    const wrongStrip = `<div class="card wrong-strip">
      <div class="mode-icon wrong">${icon('flag')}</div>
      <div class="ws-text"><div class="ws-title">错题本 · ${wrongN} 道</div><div class="ws-sub">背题答错的客观题自动收录；考试错题由你决定是否加入；支持错题刷题、添加、编辑、删除与查看。</div></div>
      <button type="button" class="btn btn-ghost" data-action="open-wrong">打开错题本 ${icon('arrowRight')}</button>
    </div>`;

    let history = '';
    if (hist.length) {
      history = `<div class="section-title-row"><div class="section-title">考试记录 <small>最近 ${Math.min(hist.length, 6)} 次</small></div></div>
        <div class="card history-card">
          <div class="history-row history-head"><span>组卷题库</span><span>交卷时间</span><span>题量</span><span>正确率</span><span>错题本</span></div>
          ${hist.slice(0, 6).map((h) => `<div class="history-row">
            <span class="h-name" title="${esc(h.bankNames.join(' + '))}">${esc(h.bankNames.join(' + '))}</span>
            <span class="muted">${fmtDate(h.finishedAt)}</span>
            <span>${h.total} 题</span>
            <span class="h-acc ${h.accuracy === null || h.accuracy === undefined ? 'na' : ''}">${fmtPct(h.accuracy)}</span>
            <span class="muted">${h.wrongCount ? (h.wrongAdded ? `已加入 ${h.wrongCount} 道` : `错 ${h.wrongCount} 道 · 未加入`) : '无错题'}</span>
          </div>`).join('')}
        </div>`;
    }

    return `<div class="page">${head}${stats}<div class="mode-grid">${studyCard}${examCard}</div>${wrongStrip}${history}</div>`;
  }

  async function onStudyToggle(field, checked) {
    const b = activeBank();
    if (!b) return;
    const rec = App.state.study[b.id];
    if (!rec) return;
    const prev = Object.assign({ shuffleQuestions: false, shuffleOptions: false }, rec.settings || {});
    const next = Object.assign({}, prev);
    next[field] = !!checked;
    rec.settings = next;
    try {
      await api('save_study_settings', b.id, next.shuffleQuestions, next.shuffleOptions);
    } catch (err) {
      rec.settings = prev;
      toast(err.message, 'error');
      render();
    }
  }

  async function startStudy(force) {
    const b = activeBank();
    if (!b) return;
    const rec = studyRec(b.id) || {};
    const s = rec.settings || {};
    if (rec.session && !force) {
      const ok = await confirmDialog({
        title: '重新开始背题',
        message: '当前还有未完成的背题进度，重新开始将放弃该进度并按当前乱序设置生成新一轮题目。确定继续吗？',
        okText: '重新开始',
      });
      if (!ok) return;
    }
    try {
      await api('start_study', b.id, !!s.shuffleQuestions, !!s.shuffleOptions);
      await reloadState();
      App.studyDrafts = {};
      App.view = 'study';
      render();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ---- wrong-book practice
  async function onWrongPracticeToggle(field, checked) {
    const b = activeBank();
    if (!b) return;
    const rec = wrongPracticeRec(b.id);
    const prev = Object.assign({ shuffleQuestions: true, shuffleOptions: true }, rec && rec.settings ? rec.settings : {});
    const next = Object.assign({}, prev);
    next[field] = !!checked;
    if (rec) rec.settings = next;
    try {
      await api('save_wrong_practice_settings', b.id, next.shuffleQuestions, next.shuffleOptions);
      await reloadState();
    } catch (err) {
      toast(err.message, 'error');
      render();
    }
  }

  async function startWrongPractice(force) {
    const b = activeBank();
    if (!b) return;
    if (!wrongEntries(b.id).length) { toast('错题本中还没有错题', 'warn'); return; }
    const rec = wrongPracticeRec(b.id) || {};
    const s = Object.assign({ shuffleQuestions: true, shuffleOptions: true }, rec.settings || {});
    if (rec.session && !force) {
      const ok = await confirmDialog({
        title: '重新开始错题刷题',
        message: '当前还有未完成的错题刷题进度，重新开始将放弃该进度并按当前乱序设置生成新一轮题目。确定继续吗？',
        okText: '重新开始',
      });
      if (!ok) return;
    }
    try {
      await api('start_wrong_practice', b.id, !!s.shuffleQuestions, !!s.shuffleOptions);
      await reloadState();
      App.studyDrafts = {};
      App.view = 'wrong_practice';
      render();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ====================================================================== study mode
  function wrongPracticeContext(b) {
    const rec = wrongPracticeRec(b.id);
    const session = rec && rec.session;
    if (!session) return null;
    const byId = new Map();
    wrongEntries(b.id).forEach((e) => { if (e && e.question && e.question.id) byId.set(e.question.id, e.question); });
    const order = (session.order || []).filter((qid) => byId.has(qid));
    if (!order.length) return null;
    if (order.length !== session.order.length) session.order = order;
    const idx = clamp(Number(session.index) || 0, 0, order.length - 1);
    if (session.index !== idx) session.index = idx;
    const qid = order[idx];
    return { kind: 'wrong', bank: b, rec, session, order, idx, qid, q: byId.get(qid), ans: (session.answers && session.answers[qid]) || null };
  }

  function studyContext() {
    const b = activeBank();
    if (!b) return null;
    if (App.view === 'wrong_practice') return wrongPracticeContext(b);
    const rec = studyRec(b.id);
    const session = rec && rec.session;
    if (!session) return null;
    const byId = new Map(b.questions.map((q) => [q.id, q]));
    const order = (session.order || []).filter((qid) => byId.has(qid));
    if (!order.length) return null;
    if (order.length !== session.order.length) session.order = order;
    const idx = clamp(Number(session.index) || 0, 0, order.length - 1);
    if (session.index !== idx) session.index = idx;
    const qid = order[idx];
    return { kind: 'study', bank: b, rec, session, order, idx, qid, q: byId.get(qid), ans: (session.answers && session.answers[qid]) || null };
  }

  function blankStudyInput(q) {
    if (isComposite(q)) return { subs: q.subQuestions.map((sub) => blankStudyInput(sub)) };
    return { selected: [], fill: new Array(q.objectiveType === 'fill' ? (q.answer || []).length : 0).fill(''), text: '' };
  }
  function getStudyInput(q) {
    let d = App.studyDrafts[q.id];
    if (!d) { d = blankStudyInput(q); App.studyDrafts[q.id] = d; }
    return d;
  }
  function studyCanConfirm(q, input) {
    if (isComposite(q)) {
      if (!input || !Array.isArray(input.subs)) return false;
      return q.subQuestions.every((sub, i) => {
        if (!sub.objectiveType) return true;
        return studyCanConfirm(sub, input.subs[i] || blankStudyInput(sub));
      });
    }
    if (!q.objectiveType) return true;
    if (q.objectiveType === 'fill') return Array.isArray(input.fill) && input.fill.length > 0 && input.fill.every((x) => String(x || '').trim() !== '');
    return Array.isArray(input.selected) && input.selected.length > 0;
  }
  function buildStudyResponse(q, input) {
    if (isComposite(q)) {
      return q.subQuestions.map((sub, i) => buildStudyResponse(sub, (input && input.subs && input.subs[i]) || blankStudyInput(sub)));
    }
    if (q.objectiveType === 'fill') return (input.fill || []).map((x) => String(x || '').trim());
    if (q.objectiveType) return (input.selected || []).slice();
    return (input && input.text) || '';
  }

  function compositeStudyInputHtml(q, input) {
    return `<div class="sub-list">${q.subQuestions.map((sub, si) => {
      const subInput = (input && input.subs && input.subs[si]) || blankStudyInput(sub);
      const ot = sub.objectiveType;
      let area = '';
      if (ot === 'single' || ot === 'multiple' || ot === 'judge') {
        const isMulti = ot === 'multiple';
        area = `<div class="opt-list">${displayOptions(sub).map((d) => {
          const sel = (subInput.selected || []).includes(d.origKey);
          return `<div class="opt-row${isMulti ? ' multi' : ''}${sel ? ' selected' : ''}" data-action="study-option" data-sub="${si}" data-orig="${esc(d.origKey)}"><span class="opt-key">${d.displayKey}</span><span class="opt-text">${optHtml(d)}</span></div>`;
        }).join('')}</div>`;
      } else if (ot === 'fill') {
        const blanks = (sub.answer || []).length;
        area = `<div class="fill-list">${Array.from({ length: blanks }, (_, i) => {
          const v = subInput.fill && subInput.fill[i] !== undefined ? subInput.fill[i] : '';
          return `<div class="fill-row"><span class="fill-label">${blanks > 1 ? `第 ${i + 1} 空` : '答案'}</span><input class="text-input" data-input="study-fill" data-sub="${si}" data-idx="${i}" value="${esc(v)}" placeholder="请输入答案" autocomplete="off"></div>`;
        }).join('')}</div>`;
      } else {
        area = `<textarea class="textarea sub-textarea" data-input="study-text" data-sub="${si}" placeholder="可在此写下你的思路（选填），确认后核对参考答案…">${esc(subInput.text || '')}</textarea><div class="subj-hint">${icon('info')}主观题不自动判分，确认后展示参考答案供你自行核对。</div>`;
      }
      return `<div class="sub-q" data-sub="${si}">${compositeSubHead(sub, si)}${renderStem(sub, 'sub-q-stem')}${area}</div>`;
    }).join('')}</div>`;
  }

  function compositeStudyResultHtml(q, ans) {
    const resp = Array.isArray(ans.response) ? ans.response : [];
    const serverSubs = Array.isArray(ans.subResults) ? ans.subResults : null;
    return `<div class="sub-list">${q.subQuestions.map((sub, si) => {
      const server = serverSubs && serverSubs[si];
      const ev = server ? { response: normalizeLocalAnswer(sub, server.response), answered: server.answered, status: server.status } : gradeSubLocal(sub, resp[si]);
      const subVal = ev.response;
      const ot = sub.objectiveType;
      let area = '';
      if (ot === 'single' || ot === 'multiple' || ot === 'judge') {
        area = `<div class="opt-list">${displayOptions(sub).map((d) => {
          const isCorrect = (sub.answer || []).includes(d.origKey);
          const isChosen = Array.isArray(subVal) && subVal.includes(d.origKey);
          let cls = 'opt-row locked';
          let mark = '';
          if (isCorrect) { cls += ' is-correct'; mark = `<span class="opt-mark">${icon('check')}正确答案</span>`; }
          else if (isChosen) { cls += ' is-wrong'; mark = `<span class="opt-mark">${icon('x')}你的选择</span>`; }
          return `<div class="${cls}"><span class="opt-key">${d.displayKey}</span><span class="opt-text">${optHtml(d)}</span>${mark}</div>`;
        }).join('')}</div>`;
      } else if (ot === 'fill') {
        const blanks = (sub.answer || []).length;
        area = `<div class="fill-list">${Array.from({ length: blanks }, (_, i) => {
          const raw = Array.isArray(subVal) ? subVal[i] : '';
          const v = raw === null || raw === undefined ? '' : raw;
          const cls = 'text-input ' + (normFill(v) === normFill((sub.answer || [])[i]) ? 'is-correct' : 'is-wrong');
          return `<div class="fill-row"><span class="fill-label">${blanks > 1 ? `第 ${i + 1} 空` : '答案'}</span><input class="${cls}" value="${esc(v)}" disabled></div>`;
        }).join('')}</div><div class="sub-answer-line">正确答案：<b style="color:var(--green)">${esc(correctAnswerText(sub))}</b></div>`;
      } else {
        const text = typeof subVal === 'string' ? subVal : '';
        area = `<textarea class="textarea sub-textarea" disabled placeholder="未作答">${esc(text)}</textarea><div class="reference-box"><div class="rb-label">${icon('book')}参考答案</div><div class="reference-body">${esc(sub.reference || '（未提供参考答案）')}</div></div>`;
      }
      const badge = ot
        ? `<span class="badge ${ev.status === 'correct' ? 'badge-green' : 'badge-red'}">${ev.status === 'correct' ? '正确' : '错误'}</span>`
        : `<span class="badge badge-blue">主观题 · 不判分</span>`;
      return `<div class="sub-q confirmed" data-sub="${si}">${compositeSubHead(sub, si)}${badge}${renderStem(sub, 'sub-q-stem')}${area}${sub.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(sub.analysis)}</div></div>` : ''}</div>`;
    }).join('')}</div>`;
  }
  function updateStudyConfirmState() {
    const btn = $('#study-confirm');
    if (!btn) return;
    const ctx = studyContext();
    if (!ctx || ctx.ans) return;
    const input = getStudyInput(ctx.q);
    btn.disabled = !studyCanConfirm(ctx.q, input);
  }

  function viewStudy() {
    const ctx = studyContext();
    if (!ctx) return '';
    const { bank: b, session, order, idx, qid, q, ans } = ctx;
    const isWrong = ctx.kind === 'wrong';
    const confirmed = !!ans;
    const optOrder = session.optionOrders ? session.optionOrders[qid] : null;
    const disp = displayOptions(q, optOrder);
    const answeredCount = order.filter((id) => session.answers && session.answers[id]).length;
    const input = confirmed ? null : getStudyInput(q);
    const ot = q.objectiveType;
    const scoreBadge = fmtScore(q.score) ? `<span class="badge badge-soft">${fmtScore(q.score)}</span>` : '';

    const composite = isComposite(q);
    let answerArea = '';
    if (composite) {
      answerArea = confirmed ? compositeStudyResultHtml(q, ans) : compositeStudyInputHtml(q, input);
    } else if (ot === 'single' || ot === 'multiple' || ot === 'judge') {
      const isMulti = ot === 'multiple';
      const selected = confirmed ? (ans.response || []) : input.selected;
      answerArea = `<div class="opt-list">${disp.map((d) => {
        let cls = 'opt-row' + (isMulti ? ' multi' : '');
        let mark = '';
        if (confirmed) {
          cls += ' locked';
          const isCorrect = (q.answer || []).includes(d.origKey);
          const isChosen = selected.includes(d.origKey);
          if (isCorrect) {
            cls += ' is-correct';
            mark = `<span class="opt-mark">${icon('check')}正确答案</span>`;
          } else if (isChosen) {
            cls += ' is-wrong';
            mark = `<span class="opt-mark">${icon('x')}你的选择</span>`;
          }
        } else if (selected.includes(d.origKey)) {
          cls += ' selected';
        }
        return `<div class="${cls}" ${confirmed ? '' : 'data-action="study-option"'} data-orig="${esc(d.origKey)}"><span class="opt-key">${d.displayKey}</span><span class="opt-text">${optHtml(d)}</span>${mark}</div>`;
      }).join('')}</div>`;
    } else if (ot === 'fill') {
      const blanks = (q.answer || []).length;
      const vals = confirmed ? (ans.response || []) : input.fill;
      answerArea = `<div class="fill-list">${Array.from({ length: blanks }, (_, i) => {
        const v = vals[i] === null || vals[i] === undefined ? '' : vals[i];
        let cls = 'text-input';
        if (confirmed) cls += normFill(v) === normFill((q.answer || [])[i]) ? ' is-correct' : ' is-wrong';
        return `<div class="fill-row"><span class="fill-label">${blanks > 1 ? `第 ${i + 1} 空` : '答案'}</span><input class="${cls}" data-input="study-fill" data-idx="${i}" value="${esc(v)}" placeholder="请输入答案" ${confirmed ? 'disabled' : ''} autocomplete="off"></div>`;
      }).join('')}</div>`;
    } else {
      const text = confirmed ? (ans.response || '') : input.text;
      answerArea = `<div style="margin-top:20px"><textarea class="textarea" data-input="study-text" placeholder="可在此写下你的思路（选填），确认后核对参考答案…" ${confirmed ? 'disabled' : ''}>${esc(text)}</textarea><div class="subj-hint">${icon('info')}主观题不自动判分，确认后展示参考答案供你自行核对。</div></div>`;
    }

    let resultArea = '';
    if (confirmed) {
      if (composite) {
        const inWb = wrongEntries(b.id).some((e) => e.questionId === q.id);
        if (isObjectiveQ(q)) {
          const isCorrect = ans.status === 'correct';
          resultArea = `<div class="result-box ${isCorrect ? 'correct' : 'wrong'}">
            <div class="result-head">${isCorrect ? `${icon('checkCircle')}回答正确` : `${icon('alertCircle')}回答错误`}</div>
            <div class="result-note">客观子题已自动判分，主观子题请对照上方参考答案自行核对。</div>
            ${!isCorrect
              ? `<div class="result-note">${inWb ? `${icon('check')}本题已自动加入错题本（可在错题本中查看或删除）` : `${icon('info')}本题答错，可在错题本中手动收录`}</div>`
              : (idx < order.length - 1 ? `<div class="result-note">${icon('arrowRight')}回答正确，即将自动进入下一题…</div>` : '')}
            ${q.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>` : ''}
          </div>`;
        } else {
          const userTexts = (ans.response || []).map((r) => String(r || '').trim()).filter(Boolean);
          resultArea = `<div class="result-box ungraded">
            <div class="result-head">${icon('bookOpen')}已核对参考答案 · 主观题不自动判分</div>
            <div class="result-note">请对照上方各子题的参考答案自行核对把握程度。${inWb ? '本题已加入错题本，可在错题本中查看或删除。' : ''}</div>
            ${userTexts.length ? `<div class="analysis-box"><div class="ab-label">${icon('edit')}我的作答</div><div class="analysis-body">${userTexts.map((t) => esc(t)).join('<br>')}</div></div>` : ''}
            ${q.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>` : ''}
            <div class="result-note" style="margin-top:12px">
              ${inWb
                ? `<span class="badge badge-green">${icon('check')}已加入错题本</span>`
                : `<button type="button" class="btn btn-soft btn-sm" data-action="study-add-wrong">${icon('plus')}加入错题本</button><span>觉得没把握？可以把它加入错题本，之后重点复习。</span>`}
            </div>
          </div>`;
        }
      } else if (!ot) {
        const inWb = wrongEntries(b.id).some((e) => e.questionId === q.id);
        const userText = String(ans.response || '').trim();
        resultArea = `<div class="result-box ungraded">
          <div class="result-head">${icon('bookOpen')}已核对参考答案 · 主观题不自动判分</div>
          <div class="result-note">请对照下方参考答案自行核对把握程度。${inWb ? '本题已加入错题本，可在错题本中查看、编辑或删除。' : ''}</div>
          ${userText ? `<div class="analysis-box"><div class="ab-label">${icon('edit')}我的作答</div><div class="analysis-body">${esc(userText)}</div></div>` : ''}
          <div class="reference-box"><div class="rb-label">${icon('book')}参考答案</div><div class="reference-body">${esc(q.reference || '（未提供参考答案）')}</div></div>
          ${q.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>` : ''}
          <div class="result-note" style="margin-top:12px">
            ${inWb
              ? `<span class="badge badge-green">${icon('check')}已加入错题本</span>`
              : `<button type="button" class="btn btn-soft btn-sm" data-action="study-add-wrong">${icon('plus')}加入错题本</button><span>觉得没把握？可以把它加入错题本，之后重点复习。</span>`}
          </div>
        </div>`;
      } else {
        const isCorrect = ans.status === 'correct';
        const userTxt = userAnswerText(q, ans.response, optOrder);
        const correctTxt = correctAnswerText(q, optOrder);
        const inWb = wrongEntries(b.id).some((e) => e.questionId === q.id);
        resultArea = `<div class="result-box ${isCorrect ? 'correct' : 'wrong'}">
          <div class="result-head">${isCorrect ? `${icon('checkCircle')}回答正确` : `${icon('alertCircle')}回答错误`}</div>
          <div class="result-lines">
            <span>你的答案：${isCorrect ? `<b class="ans-ok">${esc(userTxt)}</b>` : `<b class="ans-bad">${esc(userTxt)}</b>`}</span>
            <span>正确答案：<b style="color:var(--green)">${esc(correctTxt)}</b></span>
          </div>
          ${!isCorrect
            ? `<div class="result-note">${inWb ? `${icon('check')}本题已自动加入错题本（可在错题本中查看、编辑或删除）` : `${icon('info')}本题答错，可在错题本中手动收录`}</div>`
            : (idx < order.length - 1 ? `<div class="result-note">${icon('arrowRight')}回答正确，即将自动进入下一题…</div>` : '')}
          ${q.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>` : ''}
        </div>`;
      }
      if (q.knowledge && q.knowledge.length) {
        resultArea += `<div class="know-row">知识点：${q.knowledge.map((k) => `<span class="chip">${esc(k)}</span>`).join('')}</div>`;
      }
    }

    const prevBtn = `<button type="button" class="btn btn-ghost" data-action="study-prev" ${idx === 0 ? 'disabled' : ''}>${icon('chevronLeft')}上一题</button>`;
    let rightBtn = '';
    if (confirmed) {
      if (idx >= order.length - 1) rightBtn = `<button type="button" class="btn btn-primary btn-lg" data-action="study-next">完成本轮 ${icon('check')}</button>`;
      else rightBtn = `<button type="button" class="btn btn-primary" data-action="study-next">下一题 ${icon('chevronRight')}</button>`;
    } else {
      const can = studyCanConfirm(q, input);
      rightBtn = `<button type="button" class="btn btn-primary btn-lg" id="study-confirm" data-action="study-confirm" ${can ? '' : 'disabled'}>${isObjectiveQ(q) ? '确认答案' : '确认并查看参考答案'} ${icon('check')}</button>`;
    }

    const grid = order.map((id, i) => {
      const a = session.answers && session.answers[id];
      let cls = 'qbtn';
      if (a) cls += a.status === 'correct' ? ' done-correct' : a.status === 'wrong' ? ' done-wrong' : ' done-ungraded';
      if (i === idx) cls += ' current';
      return `<button type="button" class="${cls}" data-action="study-jump" data-index="${i}" title="第 ${i + 1} 题">${i + 1}</button>`;
    }).join('');

    const panel = `<div class="card answer-panel">
      <div class="ap-head"><div class="ap-title">${icon('list')}答题卡</div><div class="ap-count">已确认 ${answeredCount}/${order.length}</div></div>
      <div class="progress"><i style="width:${order.length ? Math.round(answeredCount * 100 / order.length) : 0}%"></i></div>
      <div class="answer-grid">${grid}</div>
      <div class="legend"><span><i class="lg-dot"></i>未答</span><span><i class="lg-dot green"></i>正确</span><span><i class="lg-dot red"></i>错误</span><span><i class="lg-dot blue"></i>主观题</span><span><i class="lg-dot primary"></i>当前</span></div>
      <hr class="ap-divider">
      <button type="button" class="btn btn-ghost btn-block" data-action="study-finish">${icon('flag')}结束本轮</button>
      <div class="auto-save-hint">答题进度自动保存</div>
    </div>`;

    const sideCapable = hasStemSidebar(q);
    return `<div class="focus-wrap${sideCapable ? ' wide' : ''}">
      <div class="focus-top">
        <button type="button" class="btn btn-ghost btn-sm" data-action="${isWrong ? 'wrong-practice-exit' : 'study-exit'}">${icon('chevronLeft')}${isWrong ? '退出刷题' : '退出背题'}</button>
        <div class="focus-title-wrap">
          <div class="focus-title">${isWrong ? '错题刷题' : '背题模式'} · ${esc(b.name)}</div>
          <div class="focus-sub">${session.config.shuffleQuestions ? '题目乱序' : '题目原序'} · ${session.config.shuffleOptions ? '选项乱序' : '选项原序'} · 点击答题卡可跳转</div>
          <div class="focus-keys">快捷键：数字键 1-5 对应 A-E（单选/判断按下即作答，多选用于勾选）· ↑/↓ 移动选项 · Enter 确认 · ←/→ 上一题/下一题</div>
        </div>
        <div style="text-align:right;min-width:140px">
          <div style="font-weight:800;font-size:15px">第 ${idx + 1} <span class="muted" style="font-weight:600">/ ${order.length} 题</span></div>
          <div class="progress" style="width:150px;margin:5px 0 0 0"><i style="width:${Math.round((idx + 1) * 100 / order.length)}%"></i></div>
        </div>
      </div>
      <div class="focus-grid">
        <div class="card question-card${composite ? ' composite-card' : ''}" id="study-card">
          <div class="q-meta">${typeBadge(q.type)}${scoreBadge}<span class="q-no">第 ${idx + 1} 题</span></div>
          ${sideCapable
            ? stemSidebarLayout(q, `${answerArea}${resultArea}`)
            : `<div class="q-stem">${stemInner(q)}</div>${answerArea}${resultArea}`}
          <div class="card-actions">
            <div class="ca-left">${prevBtn}</div>
            <div class="ca-right">${rightBtn}</div>
          </div>
        </div>
        ${panel}
      </div>
    </div>`;
  }

  function refreshStudyOptionDOM() {
    const ctx = studyContext();
    if (!ctx || ctx.ans) return;
    const topInput = getStudyInput(ctx.q);
    $$('#study-card .opt-row[data-orig]').forEach((row, i) => {
      let input = topInput;
      if (row.dataset.sub !== undefined && isComposite(ctx.q)) {
        input = (topInput.subs && topInput.subs[Number(row.dataset.sub)]) || { selected: [] };
      } else {
        row.classList.toggle('kb-cursor', i === App.kbCursor);
      }
      const selected = Array.isArray(input.selected) ? input.selected : [];
      row.classList.toggle('selected', selected.includes(row.dataset.orig));
    });
  }

  function onStudyOption(origKey, subIndex) {
    const ctx = studyContext();
    if (!ctx || ctx.ans) return;
    const topQ = ctx.q;
    let q = topQ;
    let input = getStudyInput(topQ);
    if (subIndex !== null && subIndex !== undefined && isComposite(topQ)) {
      q = topQ.subQuestions[subIndex];
      if (!input.subs[subIndex]) input.subs[subIndex] = blankStudyInput(q);
      input = input.subs[subIndex];
    }
    if (q.objectiveType === 'multiple') {
      if (input.selected.includes(origKey)) input.selected = input.selected.filter((k) => k !== origKey);
      else input.selected = input.selected.concat([origKey]).sort();
    } else {
      input.selected = [origKey];
    }
    refreshStudyOptionDOM();
    updateStudyConfirmState();
  }

  // ---- keyboard shortcuts (study & wrong-book practice)
  function studyDisplayOptions(ctx) {
    const optOrder = ctx.session.optionOrders ? ctx.session.optionOrders[ctx.qid] : null;
    return displayOptions(ctx.q, optOrder);
  }

  function moveStudyCursor(dir) {
    const ctx = studyContext();
    if (!ctx || ctx.ans) return;
    const ot = ctx.q.objectiveType;
    if (ot !== 'single' && ot !== 'multiple' && ot !== 'judge') return;
    const disp = studyDisplayOptions(ctx);
    const n = disp.length;
    if (!n) return;
    // First press (Up or Down) jumps to option A (display position 0); later presses move with wrap-around.
    App.kbCursor = App.kbCursor < 0 || App.kbCursor >= n ? 0 : (App.kbCursor + dir + n) % n;
    if (ot !== 'multiple') {
      getStudyInput(ctx.q).selected = [disp[App.kbCursor].origKey];
      updateStudyConfirmState();
    }
    refreshStudyOptionDOM();
  }

  function handleStudyShortcut(e) {
    if ((App.view !== 'study' && App.view !== 'wrong_practice') || App.modal.ctx) return;
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    const t = e.target;
    const tag = t && t.tagName ? t.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if ((e.key === 'Enter' || e.key === ' ') && tag === 'BUTTON') return;
    const ctx = studyContext();
    if (!ctx || App.studySubmitting) return;
    const key = e.key;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      e.preventDefault();
      if (e.repeat) return;
      if (key === 'ArrowLeft' && ctx.idx > 0) studySetIndex(ctx.idx - 1);
      if (key === 'ArrowRight' && ctx.idx < ctx.order.length - 1) studySetIndex(ctx.idx + 1);
      return;
    }
    if (e.repeat) return;
    const ot = ctx.q.objectiveType;
    const isChoice = ot === 'single' || ot === 'multiple' || ot === 'judge';
    if (!isChoice || ctx.ans || App.studyAutoTimer) return;
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      e.preventDefault();
      moveStudyCursor(key === 'ArrowUp' ? -1 : 1);
      return;
    }
    if (key === 'Enter') {
      e.preventDefault();
      if (studyCanConfirm(ctx.q, getStudyInput(ctx.q))) studyConfirm();
      return;
    }
    if (key === ' ') {
      if (ot !== 'multiple' || App.kbCursor < 0) return;
      const d = studyDisplayOptions(ctx)[App.kbCursor];
      if (!d) return;
      e.preventDefault();
      onStudyOption(d.origKey);
      return;
    }
    if (key.length === 1 && key >= '1' && key <= '5') {
      const disp = studyDisplayOptions(ctx);
      const pos = Number(key) - 1;
      if (pos >= disp.length) return;
      e.preventDefault();
      App.kbCursor = pos;
      if (ot === 'multiple') {
        // Multi-select needs several picks: number keys toggle, Enter confirms.
        onStudyOption(disp[pos].origKey);
      } else {
        getStudyInput(ctx.q).selected = [disp[pos].origKey];
        refreshStudyOptionDOM();
        updateStudyConfirmState();
        studyConfirm();
      }
    }
  }

  async function studySetIndex(newIndex) {
    const ctx = studyContext();
    if (!ctx) return;
    const idx = clamp(newIndex, 0, ctx.order.length - 1);
    ctx.session.index = idx;
    try {
      if (ctx.kind === 'wrong') await api('update_wrong_practice_index', ctx.bank.id, idx);
      else await api('update_study_index', ctx.bank.id, idx);
    } catch (err) {
      toast(err.message, 'error');
    }
    render();
  }

  async function studyConfirm() {
    const ctx = studyContext();
    if (!ctx || ctx.ans || App.studySubmitting) return;
    const q = ctx.q;
    const input = getStudyInput(q);
    if (!studyCanConfirm(q, input)) return;
    const response = buildStudyResponse(q, input);
    const btn = $('#study-confirm');
    if (btn) btn.disabled = true;
    App.studySubmitting = true;
    try {
      const res = ctx.kind === 'wrong'
        ? await api('wrong_practice_submit_answer', ctx.bank.id, q.id, response)
        : await api('study_submit_answer', ctx.bank.id, q.id, response);
      delete App.studyDrafts[q.id];
      await reloadState();
      render();
      // Correct answers auto-advance; wrong answers (and the last question) stay put.
      const status = res && res.answer ? res.answer.status : '';
      if (status === 'correct' && ctx.idx < ctx.order.length - 1) {
        const kind = ctx.kind;
        App.studyAutoTimer = setTimeout(async () => {
          App.studyAutoTimer = null;
          const cur = studyContext();
          if (!cur || cur.kind !== kind || cur.qid !== q.id) return;
          if (cur.idx >= cur.order.length - 1) return;
          await studySetIndex(cur.idx + 1);
        }, 650);
      }
    } catch (err) {
      toast(err.message, 'error');
      updateStudyConfirmState();
    } finally {
      App.studySubmitting = false;
    }
  }

  async function studyAddWrong() {
    const ctx = studyContext();
    if (!ctx) return;
    try {
      const res = await api('add_wrong_from_question', ctx.bank.id, ctx.q.id, 'study');
      await reloadState();
      render();
      toast(res.created ? '已加入错题本' : '该题已在错题本中', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function finishStudy() {
    const ctx = studyContext();
    if (!ctx) return;
    const isWrong = ctx.kind === 'wrong';
    const label = isWrong ? '错题刷题' : '背题';
    const unanswered = ctx.order.length - ctx.order.filter((id) => ctx.session.answers && ctx.session.answers[id]).length;
    const keepNote = isWrong ? '未作答的题目不会计入本轮正确率，错题本内容不会被修改。' : '未作答的题目不会计入本轮正确率，已确认的答题记录和错题本会保留。';
    const html = unanswered > 0
      ? `<p>还有 <b>${unanswered}</b> 题未确认作答，确定结束本轮${label}吗？</p><p style="margin-top:8px" class="muted">${keepNote}</p>`
      : `<p>全部题目都已确认，确定结束本轮${label}吗？</p>`;
    const ok = await confirmDialog({ title: `结束本轮${label}`, html, okText: '结束本轮', cancelText: '继续答题' });
    if (!ok) return;
    try {
      const res = isWrong
        ? await api('finish_wrong_practice', ctx.bank.id)
        : await api('finish_study', ctx.bank.id);
      await reloadState();
      App.studyDrafts = {};
      App.view = isWrong ? 'wrong' : 'bank';
      render();
      openStudySummary(res.summary, isWrong);
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function openStudySummary(s, isWrong) {
    const acc = s.accuracy === null || s.accuracy === undefined ? '—' : fmtPct(s.accuracy);
    const p = s.accuracy === null || s.accuracy === undefined ? 0 : clamp(s.accuracy, 0, 100);
    openModal({
      title: isWrong ? '本轮错题刷题完成' : '本轮背题完成',
      subtitle: isWrong ? '进度已保存，错题本中的题目不会被自动移除' : '进度已保存，答错的客观题已自动收入错题本',
      size: 'md',
      dismissible: false,
      body: `<div class="result-summary-mini" style="padding:18px 20px;margin-bottom:0">
        <div class="ring" style="--p:${p};width:104px;height:104px;flex:0 0 104px"><div class="ring-inner" style="width:82px;height:82px"><div class="ring-value" style="font-size:20px">${acc}</div><div class="ring-label">正确率</div></div></div>
        <div style="flex:1;min-width:180px">
          <div style="font-size:16px;font-weight:800">已确认 ${s.answered} / ${s.total} 题</div>
          <div class="muted" style="font-size:13.5px;margin-top:5px">答对 ${s.correct} 题 · 答错 ${s.wrong} 题 · 主观题 ${s.ungraded} 题${s.unanswered ? ` · 未作答 ${s.unanswered} 题` : ''}</div>
          <div class="muted" style="font-size:12.5px;margin-top:3px">正确率仅统计已确认的客观题，主观题不参与自动判分。</div>
        </div>
      </div>`,
      footer: isWrong
        ? `<button type="button" class="btn btn-ghost" data-action="wrong-practice-summary-back">返回错题本</button><button type="button" class="btn btn-primary" data-action="wrong-practice-again">${icon('rotate')}再刷一轮</button>`
        : `<button type="button" class="btn btn-ghost" data-action="study-summary-back">返回题库</button><button type="button" class="btn btn-primary" data-action="study-summary-again">${icon('rotate')}再背一轮</button>`,
    });
  }

  // ====================================================================== exam setup
  function ensureExamDraft() {
    const activeId = App.state.activeBankId;
    const saved = App.state.exam && App.state.exam.draft;
    if (!App.examDraft) {
      let ids = saved && Array.isArray(saved.bankIds) ? saved.bankIds.filter((id) => bankById(id)) : [];
      if (ids.length && activeId && !ids.includes(activeId)) ids = [];
      if (!ids.length && activeId) ids = [activeId];
      const avail = availableTypes(ids);
      const counts = {};
      avail.forEach((a) => {
        let n = a.count;
        if (saved && saved.counts && Number.isFinite(Number(saved.counts[a.type]))) {
          n = clamp(Math.floor(Number(saved.counts[a.type])), 0, a.count);
        }
        counts[a.type] = n;
      });
      App.examDraft = { bankIds: ids, counts };
    } else {
      App.examDraft.bankIds = App.examDraft.bankIds.filter((id) => bankById(id));
      const avail = availableTypes(App.examDraft.bankIds);
      const counts = {};
      avail.forEach((a) => {
        const prev = App.examDraft.counts[a.type];
        counts[a.type] = Number.isFinite(prev) ? clamp(prev, 0, a.count) : a.count;
      });
      App.examDraft.counts = counts;
    }
  }

  function saveExamDraftDebounced(delay) {
    clearTimeout(App.examDraftTimer);
    const d = App.examDraft;
    if (!d) return;
    if (App.state && App.state.exam) App.state.exam.draft = { bankIds: d.bankIds.slice(), counts: Object.assign({}, d.counts) };
    App.examDraftTimer = setTimeout(async () => {
      if (!App.examDraft) return;
      try { await api('save_exam_draft', App.examDraft.bankIds, App.examDraft.counts); } catch (e) { /* draft saving is best-effort */ }
    }, delay === undefined ? 220 : delay);
  }

  function updateExamSetupSummary() {
    const d = App.examDraft;
    if (!d) return;
    const avail = availableTypes(d.bankIds);
    const totalAvail = avail.reduce((s, a) => s + a.count, 0);
    const total = avail.reduce((s, a) => s + (Number(d.counts[a.type]) || 0), 0);
    const totalEl = $('#setup-sum-total');
    const availEl = $('#setup-sum-avail');
    const btn = $('#exam-start-btn');
    if (totalEl) totalEl.textContent = String(total);
    if (availEl) availEl.textContent = String(totalAvail);
    if (btn) btn.disabled = total <= 0;
    $$('.count-input').forEach((input) => {
      const a = avail.find((x) => x.type === input.dataset.type);
      if (a) input.classList.toggle('at-max', (Number(d.counts[a.type]) || 0) >= a.count);
    });
  }

  function viewExamSetup() {
    const b = activeBank();
    const cur = currentExam();
    const head = `<button type="button" class="back-link" data-action="go-bank">${icon('chevronLeft')}返回题库</button>
      <div class="page-head" style="margin-bottom:18px">
        <div><div class="eyebrow">考试模式</div><h1>随机组卷</h1><div class="page-sub">选择要抽题的题库，自定义每个题型的数量（默认全部抽取），系统随机抽题组卷。</div></div>
      </div>`;
    if (cur) {
      const finished = cur.status === 'finished';
      const answered = countExamAnswered(cur);
      return `<div class="page">${head}
        <div class="card resume-card">
          <div class="rc-head">
            <div class="rc-badge">${icon(finished ? 'flag' : 'clock')}</div>
            <div><div class="rc-title">${finished ? '本场考试已交卷' : '有一场考试正在进行中'}</div><div class="rc-sub">${esc(cur.bankNames.join(' + '))} · ${fmtDate(cur.createdAt)}</div></div>
          </div>
          <div class="rc-body">${finished ? '考试结果已经生成，请查看成绩并选择是否把错题加入错题本。' : `已作答 ${answered} / ${cur.items.length} 题。作答进度已自动保存，可以随时继续。`} 如需开始新的考试，请先放弃本场考试。</div>
          <div class="mode-actions">
            <button type="button" class="btn btn-primary btn-lg" data-action="resume-current-exam">${icon(finished ? 'eye' : 'play')}${finished ? '查看考试结果' : '继续考试'}</button>
            <button type="button" class="btn btn-ghost btn-lg" data-action="discard-current-exam">${icon('trash')}放弃本场考试</button>
          </div>
        </div>
      </div>`;
    }
    ensureExamDraft();
    const d = App.examDraft;
    const tc = availableTypes(d.bankIds);
    const selSet = new Set(d.bankIds);
    const totalSelected = tc.reduce((s, a) => s + (Number(d.counts[a.type]) || 0), 0);
    const totalAvail = tc.reduce((s, a) => s + a.count, 0);
    return `<div class="page">${head}
      <div class="card setup-card">
        <div class="setup-head">
          <div class="setup-title"><span class="setup-step">1</span>选择题库 <small class="muted" style="font-weight:500;font-size:12.5px">可多选，联合组卷</small></div>
          <div class="setup-tools">
            <button type="button" class="btn btn-ghost btn-sm" data-action="exam-bank-preset" data-preset="current">仅当前题库</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="exam-bank-preset" data-preset="all">全选题库</button>
          </div>
        </div>
        <div class="bank-pick-list">
          ${banks().map((bk) => `<label class="bank-pick ${selSet.has(bk.id) ? 'checked' : ''}">
            <input type="checkbox" data-change="exam-bank-toggle" data-bank-id="${bk.id}" ${selSet.has(bk.id) ? 'checked' : ''}>
            <span class="pick-box">${icon('check')}</span>
            <span class="bank-pick-name">${esc(bk.name)}</span>
            <span class="bank-pick-count">${bk.questions.length} 题</span>
          </label>`).join('')}
        </div>
      </div>
      <div class="card setup-card">
        <div class="setup-head">
          <div class="setup-title"><span class="setup-step">2</span>各题型抽题数量</div>
          <div class="setup-tools">
            <button type="button" class="btn btn-ghost btn-sm" data-action="exam-count-all">全部取满</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="exam-count-zero">全部清零</button>
          </div>
        </div>
        <div class="setup-desc">默认抽取所选题库中的全部题目；可自由调整每个题型的数量，系统将在对应题池中随机抽取。</div>
        ${tc.length ? `<div class="type-table">${tc.map((a) => `<div class="type-row">
          <div class="tr-name">${typeBadge(a.type)}<span class="muted" style="font-size:12.5px">${typeDesc(a.type)}</span></div>
          <div class="tr-avail">题库共 ${a.count} 道</div>
          <input class="count-input ${(Number(d.counts[a.type]) || 0) >= a.count ? 'at-max' : ''}" type="number" min="0" max="${a.count}" step="1" value="${Number(d.counts[a.type]) || 0}" data-input="exam-count" data-change="exam-count" data-type="${esc(a.type)}" aria-label="${esc(a.type)}抽题数量">
          <span class="tr-unit">题</span>
        </div>`).join('')}</div>` : `<div class="type-empty">${d.bankIds.length ? '所选题库暂时没有题目' : '请至少选择一个题库'}</div>`}
      </div>
      <div class="setup-summary">
        <div class="sum-text">已抽取 <b id="setup-sum-total">${totalSelected}</b> 题<span class="sum-sub">/ 可选 <span id="setup-sum-avail">${totalAvail}</span> 题 · 随机抽题，交卷后统一判分</span></div>
        <button type="button" class="btn btn-primary btn-lg" id="exam-start-btn" data-action="exam-start" ${totalSelected <= 0 ? 'disabled' : ''}>${icon('shuffle')}随机组卷并开始考试</button>
      </div>
    </div>`;
  }

  function toggleExamBank(bankId, checked) {
    const d = App.examDraft;
    if (!d) return;
    const prevAvail = new Map(availableTypes(d.bankIds).map((a) => [a.type, a.count]));
    if (checked) {
      if (!d.bankIds.includes(bankId)) d.bankIds = d.bankIds.concat([bankId]);
    } else {
      d.bankIds = d.bankIds.filter((id) => id !== bankId);
    }
    reconcileCounts(prevAvail);
    saveExamDraftDebounced(0);
    render();
  }

  function reconcileCounts(prevAvailMap) {
    const d = App.examDraft;
    const nextAvail = availableTypes(d.bankIds);
    const nextCounts = {};
    nextAvail.forEach(({ type, count }) => {
      const oldAvail = prevAvailMap.get(type) || 0;
      const oldCount = d.counts[type];
      if (oldAvail === 0 || oldCount === undefined) nextCounts[type] = count;
      else if (oldCount >= oldAvail) nextCounts[type] = count;
      else nextCounts[type] = Math.min(oldCount, count);
    });
    d.counts = nextCounts;
  }

  function setExamBanks(ids) {
    const d = App.examDraft;
    if (!d) return;
    const prevAvail = new Map(availableTypes(d.bankIds).map((a) => [a.type, a.count]));
    const uniq = [];
    (ids || []).forEach((id) => { if (bankById(id) && !uniq.includes(id)) uniq.push(id); });
    d.bankIds = uniq;
    reconcileCounts(prevAvail);
    saveExamDraftDebounced(0);
    render();
  }

  function setAllExamCounts(mode) {
    const d = App.examDraft;
    if (!d) return;
    const avail = availableTypes(d.bankIds);
    avail.forEach((a) => { d.counts[a.type] = mode === 'all' ? a.count : 0; });
    saveExamDraftDebounced(0);
    render();
  }

  function onExamCountInput(input) {
    const d = App.examDraft;
    if (!d) return;
    const type = input.dataset.type;
    const avail = availableTypes(d.bankIds).find((a) => a.type === type);
    if (!avail) return;
    const raw = input.value.replace(/[^\d]/g, '');
    if (raw === '') { d.counts[type] = 0; updateExamSetupSummary(); saveExamDraftDebounced(); return; }
    let n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n < 0) n = 0;
    if (n > avail.count) { n = avail.count; input.value = String(n); }
    d.counts[type] = n;
    updateExamSetupSummary();
    saveExamDraftDebounced();
  }

  function onExamCountChange(input) {
    const d = App.examDraft;
    if (!d) return;
    const type = input.dataset.type;
    const avail = availableTypes(d.bankIds).find((a) => a.type === type);
    if (!avail) return;
    const raw = String(input.value).trim();
    let n = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(n)) n = 0;
    n = clamp(Math.floor(n), 0, avail.count);
    d.counts[type] = n;
    input.value = String(n);
    updateExamSetupSummary();
    saveExamDraftDebounced(0);
  }

  async function startExam() {
    const d = App.examDraft;
    if (!d) return;
    if (!d.bankIds.length) { toast('请至少选择一个题库', 'warn'); return; }
    const total = Object.values(d.counts).reduce((s, n) => s + (Number(n) || 0), 0);
    if (total <= 0) { toast('请至少抽取一道题', 'warn'); return; }
    const btn = $('#exam-start-btn');
    if (btn) btn.disabled = true;
    try {
      clearTimeout(App.examDraftTimer);
      await api('create_exam', d.bankIds, d.counts);
      await reloadState();
      App.examDraft = null;
      App.examIndex = 0;
      App.examDirty.clear();
      App.view = 'exam';
      render();
    } catch (err) {
      toast(err.message, 'error');
      if (btn) btn.disabled = false;
    }
  }

  async function discardCurrentExam() {
    const ok = await confirmDialog({ title: '放弃本场考试', message: '确定放弃当前这场考试吗？已作答的内容和考试结果都不会保留。', okText: '放弃考试', danger: true });
    if (!ok) return;
    try {
      await api('discard_exam');
      await reloadState();
      App.examDirty.clear();
      App.examIndex = 0;
      App.examDraft = null;
      toast('已放弃本场考试', 'success');
      render();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function resumeCurrentExam() {
    const cur = currentExam();
    if (!cur) return;
    if (cur.status === 'finished') { App.view = 'exam_result'; render(); return; }
    const first = cur.items.findIndex((it) => !isQuestionAnswered(it.question, normalizeLocalAnswer(it.question, cur.answers[it.key])));
    App.examIndex = first >= 0 ? first : 0;
    App.view = 'exam';
    render();
  }

  // ====================================================================== exam taking
  function examContext() {
    const exam = currentExam();
    if (!exam || exam.status !== 'ongoing' || !exam.items.length) return null;
    App.examIndex = clamp(Number(App.examIndex) || 0, 0, exam.items.length - 1);
    const item = exam.items[App.examIndex];
    return { exam, idx: App.examIndex, item, q: item.question };
  }

  function compositeExamInputHtml(q, val) {
    const resp = Array.isArray(val) ? val : [];
    return `<div class="sub-list">${q.subQuestions.map((sub, si) => {
      const subVal = normalizeLocalAnswer(sub, resp[si]);
      const ot = sub.objectiveType;
      let area = '';
      if (ot === 'single' || ot === 'multiple' || ot === 'judge') {
        const isMulti = ot === 'multiple';
        area = `<div class="opt-list">${displayOptions(sub).map((d) => `<div class="opt-row${isMulti ? ' multi' : ''}${subVal.includes(d.origKey) ? ' selected' : ''}" data-action="exam-option" data-sub="${si}" data-key="${esc(d.origKey)}"><span class="opt-key">${d.displayKey}</span><span class="opt-text">${optHtml(d)}</span></div>`).join('')}</div>`;
      } else if (ot === 'fill') {
        const blanks = (sub.answer || []).length;
        area = `<div class="fill-list">${Array.from({ length: blanks }, (_, i) => `<div class="fill-row"><span class="fill-label">${blanks > 1 ? `第 ${i + 1} 空` : '答案'}</span><input class="text-input" data-input="exam-fill" data-sub="${si}" data-idx="${i}" value="${esc(subVal[i] || '')}" placeholder="请输入答案" autocomplete="off"></div>`).join('')}</div>`;
      } else {
        area = `<textarea class="textarea sub-textarea" data-input="exam-text" data-sub="${si}" placeholder="请在此作答（选填）…">${esc(typeof subVal === 'string' ? subVal : '')}</textarea>`;
      }
      return `<div class="sub-q" data-sub="${si}">${compositeSubHead(sub, si)}${renderStem(sub, 'sub-q-stem')}${area}</div>`;
    }).join('')}</div>`;
  }

  function viewExam() {
    const ctx = examContext();
    if (!ctx) return '';
    const { exam, idx, item, q } = ctx;
    const val = normalizeLocalAnswer(q, exam.answers[item.key]);
    const ot = q.objectiveType;
    const scoreBadge = fmtScore(q.score) ? `<span class="badge badge-soft">${fmtScore(q.score)}</span>` : '';
    let answerArea = '';
    if (isComposite(q)) {
      answerArea = compositeExamInputHtml(q, val);
    } else if (ot === 'single' || ot === 'multiple' || ot === 'judge') {
      const isMulti = ot === 'multiple';
      const selected = val;
      answerArea = `<div class="opt-list">${displayOptions(q).map((d) => `<div class="opt-row${isMulti ? ' multi' : ''}${selected.includes(d.origKey) ? ' selected' : ''}" data-action="exam-option" data-key="${esc(d.origKey)}"><span class="opt-key">${d.displayKey}</span><span class="opt-text">${optHtml(d)}</span></div>`).join('')}</div>`;
    } else if (ot === 'fill') {
      const blanks = (q.answer || []).length;
      answerArea = `<div class="fill-list">${Array.from({ length: blanks }, (_, i) => `<div class="fill-row"><span class="fill-label">${blanks > 1 ? `第 ${i + 1} 空` : '答案'}</span><input class="text-input" data-input="exam-fill" data-idx="${i}" value="${esc(val[i] || '')}" placeholder="请输入答案" autocomplete="off"></div>`).join('')}</div>`;
    } else {
      answerArea = `<div style="margin-top:20px"><textarea class="textarea" data-input="exam-text" placeholder="请在此作答（选填）…">${esc(val)}</textarea></div>`;
    }
    const grid = exam.items.map((it, i) => {
      const answered = isQuestionAnswered(it.question, normalizeLocalAnswer(it.question, exam.answers[it.key]));
      return `<button type="button" class="qbtn${answered ? ' answered' : ''}${i === idx ? ' current' : ''}" data-action="exam-jump" data-index="${i}" title="第 ${i + 1} 题">${i + 1}</button>`;
    }).join('');
    const answeredCount = countExamAnswered(exam);
    const isLast = idx === exam.items.length - 1;
    const rightBtn = isLast
      ? `<button type="button" class="btn btn-primary btn-lg" data-action="exam-submit">${icon('check')}交卷</button>`
      : `<button type="button" class="btn btn-primary" data-action="exam-next">下一题 ${icon('chevronRight')}</button>`;
    const sideCapable = hasStemSidebar(q);
    return `<div class="focus-wrap${sideCapable ? ' wide' : ''}">
      <div class="focus-top">
        <button type="button" class="btn btn-ghost btn-sm" data-action="exam-exit">${icon('chevronLeft')}保存并退出</button>
        <div class="focus-title-wrap">
          <div class="focus-title">考试模式 · ${esc(exam.bankNames.join(' + '))}</div>
          <div class="focus-sub">共 ${exam.items.length} 题 · 答题过程中不显示答案 · 作答自动保存</div>
        </div>
        <span class="badge badge-amber">${icon('clock')}考试进行中</span>
      </div>
      <div class="focus-grid">
        <div class="card question-card exam-card${isComposite(q) ? ' composite-card' : ''}">
          <div class="q-meta">${typeBadge(q.type)}${scoreBadge}${exam.bankIds.length > 1 ? `<span class="badge badge-soft">${esc(item.bankName)}</span>` : ''}<span class="q-no">第 ${idx + 1} / ${exam.items.length} 题</span></div>
          ${sideCapable
            ? stemSidebarLayout(q, answerArea)
            : `<div class="q-stem">${stemInner(q)}</div>${answerArea}`}
          <div class="card-actions">
            <div class="ca-left"><button type="button" class="btn btn-ghost" data-action="exam-prev" ${idx === 0 ? 'disabled' : ''}>${icon('chevronLeft')}上一题</button></div>
            <div class="ca-right">${rightBtn}</div>
          </div>
        </div>
        <div class="card answer-panel">
          <div class="exam-timer-box"><span class="et-label">${icon('clock')}已用时</span><span class="exam-timer" id="exam-timer">00:00</span></div>
          <div class="ap-head"><div class="ap-title">${icon('list')}答题卡</div><div class="ap-count" id="exam-answered-count">已答 ${answeredCount}/${exam.items.length}</div></div>
          <div class="progress"><i id="exam-progress" style="width:${Math.round(answeredCount * 100 / exam.items.length)}%"></i></div>
          <div class="answer-grid" id="exam-grid">${grid}</div>
          <div class="legend"><span><i class="lg-dot"></i>未答</span><span><i class="lg-dot primary"></i>已答</span><span><i class="lg-dot" style="outline:1.5px solid var(--primary);outline-offset:0"></i>当前</span></div>
          <hr class="ap-divider">
          <button type="button" class="btn btn-primary btn-block btn-lg" data-action="exam-submit">${icon('check')}交卷并查看结果</button>
          <div class="auto-save-hint">作答自动保存，可随时退出后继续</div>
        </div>
      </div>
    </div>`;
  }

  function startExamTimer() {
    clearInterval(App.timerId);
    const tick = () => {
      const exam = currentExam();
      const el = $('#exam-timer');
      if (!exam || !el) { clearInterval(App.timerId); App.timerId = null; return; }
      el.textContent = fmtTimer(Date.now() - (Number(exam.startedAt) || Date.now()));
    };
    tick();
    App.timerId = setInterval(tick, 1000);
  }

  function refreshExamOptionDOM() {
    const ctx = examContext();
    if (!ctx) return;
    const q = ctx.q;
    const val = normalizeLocalAnswer(q, ctx.exam.answers[ctx.item.key]);
    $$('.exam-card .opt-row[data-key]').forEach((row) => {
      let selected = false;
      if (row.dataset.sub !== undefined && isComposite(q)) {
        const si = Number(row.dataset.sub);
        const subVal = normalizeLocalAnswer(q.subQuestions[si], val[si]);
        selected = Array.isArray(subVal) && subVal.includes(row.dataset.key);
      } else {
        selected = Array.isArray(val) && val.includes(row.dataset.key);
      }
      row.classList.toggle('selected', selected);
    });
  }

  function updateExamNavDOM() {
    const exam = currentExam();
    if (!exam || exam.status !== 'ongoing') return;
    let answered = 0;
    $$('#exam-grid .qbtn').forEach((btn, i) => {
      const it = exam.items[i];
      if (!it) return;
      const ok = isQuestionAnswered(it.question, normalizeLocalAnswer(it.question, exam.answers[it.key]));
      if (ok) answered += 1;
      btn.classList.toggle('answered', ok);
      btn.classList.toggle('current', i === App.examIndex);
    });
    const cnt = $('#exam-answered-count');
    if (cnt) cnt.textContent = `已答 ${answered}/${exam.items.length}`;
    const bar = $('#exam-progress');
    if (bar) bar.style.width = `${Math.round(answered * 100 / exam.items.length)}%`;
  }

  function selectExamOption(key, subIndex) {
    const ctx = examContext();
    if (!ctx) return;
    const { exam, item, q } = ctx;
    let cur = normalizeLocalAnswer(q, exam.answers[item.key]);
    if (subIndex !== null && subIndex !== undefined && isComposite(q)) {
      const sub = q.subQuestions[subIndex];
      let subCur = normalizeLocalAnswer(sub, cur[subIndex]);
      if (sub.objectiveType === 'multiple') {
        subCur = subCur.includes(key) ? subCur.filter((k) => k !== key) : subCur.concat([key]).sort();
      } else {
        subCur = [key];
      }
      cur[subIndex] = subCur;
    } else if (q.objectiveType === 'multiple') {
      cur = cur.includes(key) ? cur.filter((k) => k !== key) : cur.concat([key]).sort();
    } else {
      cur = [key];
    }
    exam.answers[item.key] = cur;
    scheduleExamSave(item.key, 120);
    refreshExamOptionDOM();
    updateExamNavDOM();
  }

  function onExamFillInput(input) {
    const ctx = examContext();
    if (!ctx) return;
    const idx = Number(input.dataset.idx) || 0;
    let cur = normalizeLocalAnswer(ctx.q, ctx.exam.answers[ctx.item.key]);
    if (input.dataset.sub !== undefined && isComposite(ctx.q)) {
      const si = Number(input.dataset.sub);
      const sub = ctx.q.subQuestions[si];
      const subCur = normalizeLocalAnswer(sub, cur[si]);
      subCur[idx] = input.value;
      cur[si] = subCur;
    } else {
      cur[idx] = input.value;
    }
    ctx.exam.answers[ctx.item.key] = cur;
    scheduleExamSave(ctx.item.key, 350);
    updateExamNavDOM();
  }

  function onExamTextInput(textarea) {
    const ctx = examContext();
    if (!ctx) return;
    if (textarea.dataset.sub !== undefined && isComposite(ctx.q)) {
      const si = Number(textarea.dataset.sub);
      const cur = normalizeLocalAnswer(ctx.q, ctx.exam.answers[ctx.item.key]);
      cur[si] = textarea.value;
      ctx.exam.answers[ctx.item.key] = cur;
    } else {
      ctx.exam.answers[ctx.item.key] = textarea.value;
    }
    scheduleExamSave(ctx.item.key, 350);
    updateExamNavDOM();
  }

  function scheduleExamSave(key, delay) {
    App.examDirty.add(key);
    clearTimeout(App.examSaveTimer);
    App.examSaveTimer = setTimeout(() => { saveExamDirty(); }, delay === undefined ? 350 : delay);
  }

  function saveExamDirty() {
    clearTimeout(App.examSaveTimer);
    App.examSaveTimer = null;
    if (!App.examDirty.size) return App.examSaveChain || Promise.resolve();
    const keys = Array.from(App.examDirty);
    App.examDirty.clear();
    App.examSaveChain = (App.examSaveChain || Promise.resolve()).then(async () => {
      const exam = currentExam();
      if (!exam || exam.status !== 'ongoing') return;
      for (const key of keys) {
        const item = exam.items.find((it) => it.key === key);
        if (!item) continue;
        const val = exam.answers[key] !== undefined ? exam.answers[key] : defaultAnswer(item.question);
        try {
          await api('save_exam_answer', key, val);
        } catch (err) {
          toast(err.message, 'error');
        }
      }
    });
    return App.examSaveChain;
  }

  async function flushExamSaves() {
    clearTimeout(App.examSaveTimer);
    App.examSaveTimer = null;
    if (App.examDirty.size) saveExamDirty();
    await (App.examSaveChain || Promise.resolve());
    if (App.examDirty.size) {
      saveExamDirty();
      await (App.examSaveChain || Promise.resolve());
    }
  }

  function goExamIndex(index) {
    const exam = currentExam();
    if (!exam) return;
    App.examIndex = clamp(index, 0, exam.items.length - 1);
    render();
  }

  async function submitExamFlow() {
    const exam = currentExam();
    if (!exam || exam.status !== 'ongoing') return;
    await flushExamSaves();
    const unanswered = exam.items.filter((it) => !isQuestionAnswered(it.question, normalizeLocalAnswer(it.question, exam.answers[it.key]))).length;
    const html = unanswered > 0
      ? `<p>还有 <b>${unanswered}</b> 题未作答。未作答的客观题将按错误计分，主观题不参与自动判分。</p><p style="margin-top:8px">确定现在交卷吗？</p>`
      : `<p>全部 <b>${exam.items.length}</b> 题均已作答，确定交卷吗？</p><p style="margin-top:8px" class="muted">交卷后将统一判分并显示正确率、答案与解析。</p>`;
    const ok = await confirmDialog({ title: '确认交卷', html, okText: '确认交卷', cancelText: '再检查一下' });
    if (!ok) return;
    try {
      await api('submit_exam');
      await reloadState();
      App.examIndex = 0;
      App.view = 'exam_result';
      render();
      toast('已交卷，成绩已生成', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ====================================================================== exam result
  function renderReviewItem(item, rawResp, index, wrongSet) {
    const q = item.question;
    const exam = currentExam();
    const showBank = exam && exam.bankIds.length > 1;
    const val = normalizeLocalAnswer(q, rawResp);
    const answered = isQuestionAnswered(q, val);
    const isObj = isObjectiveQ(q);
    let statusBadge;
    if (isObj) statusBadge = wrongSet.has(item.key) ? `<span class="badge badge-red">${answered ? '错误' : '未作答'}</span>` : `<span class="badge badge-green">正确</span>`;
    else statusBadge = `<span class="badge badge-blue">主观题 · 不判分</span>`;
    const userTxt = isObj ? userAnswerText(q, val) : (String(val || '').trim() || '（未作答）');
    let body = `<div class="q-stem" style="font-size:15.5px">${stemInner(q)}</div>`;
    if (isComposite(q)) {
      body += compositeSubsStaticHtml(q, rawResp);
      if (q.analysis) body += `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>`;
    } else {
      if (q.options && q.options.length) body += staticOptionsHtml(q, isObj ? val : [], true);
      if (isObj) {
        body += `<div class="rv-user-line"><b>你的作答：</b>${esc(userTxt)}</div>`;
        body += `<div class="wd-answer-row"><span>正确答案：<span class="good">${esc(correctAnswerText(q))}</span></span></div>`;
      } else {
        body += `<div class="rv-user-line"><b>你的作答：</b>${esc(userTxt)}</div>`;
        body += `<div class="reference-box"><div class="rb-label">${icon('book')}参考答案</div><div class="reference-body">${esc(q.reference || '（未提供参考答案）')}</div></div>`;
      }
      if (q.analysis) body += `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>`;
    }
    return `<details class="review-item">
      <summary><span class="rv-num">${index + 1}</span>${typeBadge(q.type)}${statusBadge}${showBank ? `<span class="badge badge-soft">${esc(item.bankName)}</span>` : ''}<span class="rv-summary-text">${esc(q.stem)}</span>${icon('chevronRight', 'rv-chevron')}</summary>
      <div class="review-item-body">${body}</div>
    </details>`;
  }

  function viewExamResult() {
    const exam = currentExam();
    if (!exam) return '';
    const r = exam.result || {};
    const items = exam.items;
    const wrongKeys = exam.wrongKeys || [];
    const wrongSet = new Set(wrongKeys);
    const choice = exam.wrongChoice;
    const pending = wrongKeys.length > 0 && !choice;
    const acc = r.accuracy === null || r.accuracy === undefined ? null : r.accuracy;
    const pct = acc === null ? 0 : clamp(acc, 0, 100);

    const hero = `<div class="result-hero">
      <div class="ring-wrap">
        <div class="ring" style="--p:${pct}"><div class="ring-inner"><div class="ring-value ${acc === null ? 'na' : ''}">${acc === null ? '—' : fmtPct(acc)}</div><div class="ring-label">${acc === null ? '均为主观题' : '客观题正确率'}</div></div></div>
      </div>
      <div class="hero-info">
        <div class="hero-kicker">EXAM RESULT</div>
        <div class="hero-title">${esc(exam.bankNames.join(' + '))}</div>
        <div class="hero-meta"><span>${icon('clock')}交卷于 ${fmtDate(exam.finishedAt)}</span><span>${icon('target')}用时 ${fmtDuration(r.durationMs || 0)}</span></div>
        <div class="hero-stats">
          <div class="hs-item"><div class="hs-num green">${r.correct || 0}</div><div class="hs-label">答对客观题</div></div>
          <div class="hs-item"><div class="hs-num red">${r.wrong || 0}</div><div class="hs-label">答错 / 未答客观题</div></div>
          <div class="hs-item"><div class="hs-num blue">${r.subjectiveTotal || 0}</div><div class="hs-label">主观题（不判分）</div></div>
          <div class="hs-item"><div class="hs-num">${r.total || items.length}</div><div class="hs-label">总题数</div></div>
        </div>
        ${(r.subjectiveTotal || 0) > 0 ? `<div class="hero-note">${icon('info')} 共 ${r.subjectiveTotal} 道主观题不参与自动判分，请在下方对照参考答案自行核对。</div>` : ''}
      </div>
    </div>`;

    const breakdown = `<div class="card breakdown-card">
      <div class="setup-head" style="margin-bottom:10px"><div class="setup-title">分题型统计</div></div>
      <div class="breakdown-grid">${(r.byType || []).map((bt) => {
        const isSub = !bt.objective;
        const cls = bt.accuracy === null || bt.accuracy === undefined ? '' : bt.accuracy >= 80 ? '' : bt.accuracy >= 60 ? 'mid' : 'low';
        return `<div class="bd-item">
          <div class="bd-top"><span>${typeBadge(bt.type)}</span><span class="bd-right">${isSub ? `${bt.total} 题 · 主观题不判分` : `答对 <b>${bt.correct}</b> / ${bt.objective} · <b>${fmtPct(bt.accuracy)}</b>`}</span></div>
          ${isSub ? '' : `<div class="bd-bar"><i class="${cls}" style="width:${clamp(bt.accuracy || 0, 0, 100)}%"></i></div>`}
        </div>`;
      }).join('')}</div>
    </div>`;

    const wrongItems = wrongKeys.map((k) => items.find((it) => it.key === k)).filter(Boolean);
    const wrongCard = `<div class="card review-card">
      <div class="setup-head"><div class="setup-title">错题回顾 ${wrongKeys.length ? `<span class="badge badge-red">${wrongKeys.length} 道</span>` : ''}</div></div>
      ${wrongKeys.length ? wrongKeys.map((k) => {
        const item = items.find((it) => it.key === k);
        if (!item) return '';
        const q = item.question;
        const val = normalizeLocalAnswer(q, exam.answers[item.key]);
        const answered = isQuestionAnswered(q, val);
        if (isComposite(q)) {
          return `<div class="wrong-review-item">
            <div class="wri-head">${typeBadge(q.type)}${exam.bankIds.length > 1 ? `<span class="badge badge-soft">${esc(item.bankName)}</span>` : ''}${answered ? '' : '<span class="badge badge-amber">未作答</span>'}</div>
            <div class="wri-stem">${stemInner(q)}</div>
            ${compositeSubsStaticHtml(q, exam.answers[item.key])}
            ${q.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>` : ''}
          </div>`;
        }
        return `<div class="wrong-review-item">
          <div class="wri-head">${typeBadge(q.type)}${exam.bankIds.length > 1 ? `<span class="badge badge-soft">${esc(item.bankName)}</span>` : ''}${answered ? '' : '<span class="badge badge-amber">未作答</span>'}</div>
          <div class="wri-stem">${stemInner(q)}</div>
          ${staticOptionsHtml(q, val, true)}
          <div class="wri-answer-line">
            <span>你的答案：<span class="bad">${esc(userAnswerText(q, val))}</span></span>
            <span>正确答案：<span class="good">${esc(correctAnswerText(q))}</span></span>
          </div>
          ${q.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>` : ''}
        </div>`;
      }).join('') : `<div class="empty-good">${icon('checkCircle')}${r.objectiveTotal ? '客观题全部答对，没有错题！' : '本次没有可自动判分的客观题，因此没有错题。'}</div>`}
    </div>`;

    let decision = '';
    if (wrongKeys.length) {
      const srcBanks = new Set(wrongKeys.map((k) => { const it = items.find((x) => x.key === k); return it ? it.bankId : ''; }).filter(Boolean));
      const multi = srcBanks.size > 1;
      if (choice === 'added') {
        decision = `<div class="decision-card done">
          <div class="decision-head">
            <div class="decision-icon green">${icon('checkCircle')}</div>
            <div><div class="decision-title">已将 ${wrongKeys.length} 道错题加入错题本</div><div class="decision-sub">${multi ? '这些错题已按来源分别加入对应题库的错题本。' : '可在当前题库的错题本中查看、编辑或删除。'}</div></div>
          </div>
        </div>`;
      } else if (choice === 'skipped') {
        decision = `<div class="decision-card done">
          <div class="decision-head">
            <div class="decision-icon gray">${icon('info')}</div>
            <div style="flex:1"><div class="decision-title">已选择不加入错题本</div><div class="decision-sub">本次 ${wrongKeys.length} 道错题不会进入错题本，你仍然可以在上方错题回顾中查看。</div></div>
            <button type="button" class="btn btn-soft btn-sm" data-action="result-add-wrong">${icon('plus')}仍要加入错题本</button>
          </div>
        </div>`;
      } else {
        decision = `<div class="decision-card">
          <div class="decision-head">
            <div class="decision-icon">${icon('flag')}</div>
            <div><div class="decision-title">要把这 ${wrongKeys.length} 道错题加入错题本吗？</div><div class="decision-sub">${multi ? '这些错题来自多个题库，将分别加入各自题库的错题本。' : '加入后可在错题本中查看、编辑、删除，也可以手动添加其他错题。'} 请先做出选择，再结束本场考试。</div></div>
          </div>
          <div class="decision-actions">
            <button type="button" class="btn btn-primary" data-action="result-add-wrong">${icon('plus')}加入错题本</button>
            <button type="button" class="btn btn-ghost" data-action="result-skip-wrong">不加入</button>
          </div>
        </div>`;
      }
    }

    const review = `<div class="card review-card">
      <div class="setup-head"><div class="setup-title">全部题目与参考答案 <small class="muted" style="font-weight:500;font-size:12.5px">点击题目展开</small></div></div>
      ${items.map((it, i) => renderReviewItem(it, exam.answers[it.key], i, wrongSet)).join('')}
    </div>`;

    const hint = pending ? '请先在上方选择是否将错题加入错题本，再结束本场考试。' : '本场考试结束后将记入考试记录。';
    const actions = `<div class="result-actions">
      <div class="ra-left"><span class="action-hint">${hint}</span></div>
      <div class="ra-right">
        <button type="button" class="btn btn-ghost" data-action="result-view-wrong" ${pending ? 'disabled' : ''}>查看错题本</button>
        <button type="button" class="btn btn-ghost btn-lg" data-action="result-exam-again" ${pending ? 'disabled' : ''}>${icon('rotate')}再考一次</button>
        <button type="button" class="btn btn-primary btn-lg" data-action="result-finish-home" ${pending ? 'disabled' : ''}>完成并返回题库 ${icon('arrowRight')}</button>
      </div>
    </div>`;

    return `<div class="page">
      <div class="page-head" style="margin-bottom:16px">
        <div><div class="eyebrow">考试结果</div><h1>成绩与答题回顾</h1><div class="page-sub">客观题自动判分并统计正确率；主观题展示参考答案，请自行核对。</div></div>
        <div class="head-actions"><button type="button" class="btn btn-ghost" data-action="result-exam-again" ${pending ? 'disabled' : ''}>${icon('rotate')}再考一次</button></div>
      </div>
      ${hero}${breakdown}${wrongCard}${decision}${review}${actions}
    </div>`;
  }

  async function resolveExamWrongs(add) {
    try {
      const res = await api('resolve_exam_wrongs', !!add);
      await reloadState();
      render();
      if (add) toast(res.added ? `已将 ${res.added} 道错题加入错题本` : '错题已在错题本中', 'success');
      else toast('已选择不加入错题本', 'info');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function finishExamTo(kind) {
    try {
      await api('finish_exam');
      await reloadState();
      App.examIndex = 0;
      App.examDirty.clear();
      if (kind === 'again') {
        App.examDraft = null;
        App.view = 'exam_setup';
        render();
        toast('考试记录已保存，可以重新组卷了', 'success');
      } else if (kind === 'wrong') {
        await go('wrong');
        toast('考试记录已保存', 'success');
      } else {
        await go('bank');
        toast('考试已完成，记录已保存', 'success');
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ====================================================================== wrong book
  function viewWrong() {
    const b = activeBank();
    const entries = wrongEntries(b.id);
    const types = [];
    entries.forEach((e) => { if (!types.includes(e.question.type)) types.push(e.question.type); });
    if (App.wrongType !== 'all' && !types.includes(App.wrongType)) App.wrongType = 'all';
    const head = `<div class="page-head">
      <div>
        <div class="eyebrow">错题本</div>
        <h1>${esc(b.name)} · 错题本</h1>
        <div class="page-sub">共 ${entries.length} 道错题。背题答错的客观题会自动收录；你可以在这里刷错题、添加、编辑、删除和查看错题。</div>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-ghost" data-action="go-bank">${icon('chevronLeft')}返回题库</button>
        <button type="button" class="btn btn-primary" data-action="wrong-open-add">${icon('plus')}添加错题</button>
      </div>
    </div>`;
    let practiceCard = '';
    if (entries.length) {
      const wpRec = wrongPracticeRec(b.id) || {};
      const wpSettings = Object.assign({ shuffleQuestions: true, shuffleOptions: true }, wpRec.settings || {});
      const wpIdSet = new Set(entries.map((e) => e.question.id));
      const rawSession = wpRec.session;
      const wpOrder = rawSession ? (rawSession.order || []).filter((id) => wpIdSet.has(id)) : [];
      const wpSession = rawSession && wpOrder.length ? rawSession : null;
      const wpIdx = wpSession ? clamp((Number(wpSession.index) || 0) + 1, 1, Math.max(1, wpOrder.length)) : 0;
      const wpAnswered = wpSession ? wpOrder.filter((id) => wpSession.answers && wpSession.answers[id]).length : 0;
      const lastAcc = !wpSession && wpRec.lastPractice && wpRec.lastPractice.accuracy !== null && wpRec.lastPractice.accuracy !== undefined
        ? `上一轮：正确率 ${fmtPct(wpRec.lastPractice.accuracy)}${wpRec.lastPractice.objectiveAnswered ? ` · 答对 ${wpRec.lastPractice.correct}/${wpRec.lastPractice.objectiveAnswered}` : ''}`
        : '';
      practiceCard = `<div class="card mode-card wp-card">
        <div class="mode-head">
          <div class="mode-icon wrong">${icon('target')}</div>
          <div><div class="mode-title">错题刷题</div><div class="mode-kicker">WRONG REVIEW</div></div>
        </div>
        <div class="mode-desc">只刷错题本中的题目，默认「题目乱序 + 选项乱序」；答对自动进入下一题，答错停留查看解析。适合对薄弱错题进行定向复习，刷题不会改动错题本内容。</div>
        <div class="switch-panel">
          <label class="switch-row">
            <span class="switch-label"><b>题目乱序</b><span>按题型分组，组内随机打乱错题顺序</span></span>
            <span class="switch"><input type="checkbox" data-change="wp-toggle-q" ${wpSettings.shuffleQuestions ? 'checked' : ''}><span class="switch-ui"></span></span>
          </label>
          <label class="switch-row">
            <span class="switch-label"><b>选项乱序</b><span>打乱单选题、多选题的选项顺序（判断、填空保持原序）</span></span>
            <span class="switch"><input type="checkbox" data-change="wp-toggle-o" ${wpSettings.shuffleOptions ? 'checked' : ''}><span class="switch-ui"></span></span>
          </label>
        </div>
        ${wpSession ? `<div class="resume-box"><div><div class="rb-title">上次错题刷题进行中</div><div class="rb-sub">第 ${wpIdx} / ${wpOrder.length} 题 · 已确认 ${wpAnswered} 题</div></div><div class="wp-resume-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="wrong-practice-restart">${icon('rotate')}重新开始</button><button type="button" class="btn btn-primary btn-sm" data-action="wrong-practice-continue">继续刷题 ${icon('arrowRight')}</button></div></div>` : ''}
        <div class="mode-actions">
          ${!wpSession ? `<button type="button" class="btn btn-primary btn-lg" data-action="wrong-practice-start">${icon('play')}开始刷题</button>` : ''}
          ${lastAcc ? `<span class="muted" style="font-size:12.5px">${lastAcc}</span>` : ''}
        </div>
      </div>`;
    }
    const toolbar = `<div class="toolbar">
      <div class="search-box">${icon('search')}<input class="text-input" data-input="wrong-search" placeholder="搜索题干、笔记、解析或参考答案…" value="${esc(App.wrongSearch)}"></div>
      <select class="select" data-change="wrong-type"><option value="all">全部题型</option>${types.map((t) => `<option value="${esc(t)}" ${App.wrongType === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <div class="toolbar-count" id="wrong-count"></div>
    </div>`;
    const empty = !entries.length ? `<div class="card wrong-empty">
      <div class="empty-art">${icon('flag')}</div>
      <h3>还没有错题</h3>
      <p>背题模式答错的客观题会自动加入这里；考试交卷后你可以选择是否把错题加入；也可以手动添加题库中的题目，或自己录入一道错题。</p>
      <button type="button" class="btn btn-primary" data-action="wrong-open-add">${icon('plus')}添加第一道错题</button>
    </div>` : '';
    return `<div class="page">${head}${practiceCard}${toolbar}${empty}<div class="wrong-list" id="wrong-list"></div></div>`;
  }

  function wrongCardHtml(e) {
    const q = e.question;
    const expanded = App.wrongExpanded.has(e.id);
    let detail = '';
    if (expanded) {
      if (isComposite(q)) {
        detail = `<div class="wrong-detail">
          ${compositeSubsStaticHtml(q, null, { showUser: false })}
          ${q.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>` : ''}
          ${q.knowledge && q.knowledge.length ? `<div class="know-row">知识点：${q.knowledge.map((k) => `<span class="chip">${esc(k)}</span>`).join('')}</div>` : ''}
        </div>`;
      } else {
        detail = `<div class="wrong-detail">
          ${staticOptionsHtml(q, null, false)}
          ${q.objectiveType
            ? `<div class="wd-answer-row"><span>正确答案：<span class="good">${esc(correctAnswerText(q))}</span></span>${q.objectiveType === 'fill' ? '' : `<span class="muted">${esc(typeDesc(q.type))}</span>`}</div>`
            : `<div class="reference-box"><div class="rb-label">${icon('book')}参考答案</div><div class="reference-body">${esc(q.reference || '（未提供参考答案）')}</div></div>`}
          ${q.analysis ? `<div class="analysis-box"><div class="ab-label">${icon('lightbulb')}答案解析</div><div class="analysis-body">${esc(q.analysis)}</div></div>` : ''}
          ${q.knowledge && q.knowledge.length ? `<div class="know-row">知识点：${q.knowledge.map((k) => `<span class="chip">${esc(k)}</span>`).join('')}</div>` : ''}
        </div>`;
      }
    }
    return `<div class="card wrong-card">
      <div class="wrong-head">
        ${typeBadge(q.type)}
        ${isComposite(q) ? `<span class="badge badge-soft">${q.subQuestions.length} 个子题</span>` : ''}
        <span class="badge badge-soft">来源：${esc(SOURCE_LABEL[e.source] || '手动添加')}</span>
        ${e.wrongCount > 1 ? `<span class="wrong-times">累计答错 ${e.wrongCount} 次</span>` : ''}
        <span class="wrong-date">${fmtDate(e.addedAt)} 收录</span>
        <div class="wrong-actions">
          <button type="button" class="btn btn-ghost btn-sm" data-action="wrong-toggle-expand" data-id="${e.id}">${expanded ? '收起' : '展开详情'}${icon(expanded ? 'chevronDown' : 'chevronRight')}</button>
          ${isComposite(q) ? '' : `<button type="button" class="btn btn-ghost btn-sm" data-action="wrong-edit" data-id="${e.id}">${icon('edit')}编辑</button>`}
          <button type="button" class="btn btn-ghost btn-sm" data-action="wrong-delete" data-id="${e.id}" style="color:var(--red)">${icon('trash')}删除</button>
        </div>
      </div>
      <div class="wrong-stem ${expanded ? '' : 'clamped'}">${stemInner(q)}</div>
      ${e.note ? `<div class="wrong-note">${icon('note')}<b>笔记</b><span>${esc(e.note)}</span></div>` : ''}
      ${detail}
    </div>`;
  }

  function renderWrongList() {
    const b = activeBank();
    const listEl = $('#wrong-list');
    if (!b || !listEl) return;
    const all = wrongEntries(b.id).slice().reverse();
    const term = String(App.wrongSearch || '').trim().toLowerCase();
    const type = App.wrongType || 'all';
    const filtered = all.filter((e) => {
      const q = e.question;
      if (type !== 'all' && q.type !== type) return false;
      if (!term) return true;
      const subText = isComposite(q) ? q.subQuestions.map((s) => `${s.stem} ${s.reference} ${s.analysis}`).join(' ') : '';
      return [q.stem, e.note, q.reference, q.analysis, q.type, subText].some((x) => String(x || '').toLowerCase().includes(term));
    });
    const countEl = $('#wrong-count');
    if (countEl) countEl.textContent = (term || type !== 'all') ? `显示 ${filtered.length} / ${all.length} 道` : `共 ${all.length} 道`;
    if (!all.length) { listEl.innerHTML = ''; return; }
    if (!filtered.length) {
      listEl.innerHTML = `<div class="card" style="padding:34px;text-align:center;color:var(--muted)">没有匹配的错题，试试更换关键词或题型筛选。</div>`;
      return;
    }
    listEl.innerHTML = filtered.map(wrongCardHtml).join('');
  }

  async function deleteWrongEntry(wrongId) {
    const b = activeBank();
    if (!b) return;
    const entry = wrongEntries(b.id).find((e) => e.id === wrongId);
    if (!entry) return;
    const stem = entry.question.stem.length > 60 ? entry.question.stem.slice(0, 60) + '…' : entry.question.stem;
    const ok = await confirmDialog({ title: '删除错题', html: `<p>确定从错题本中删除这道题吗？</p><div class="confirm-list"><div>${esc(stem)}</div></div><p style="margin-top:8px" class="muted">仅从错题本移除，不会删除题库中的原题。</p>`, okText: '删除', danger: true });
    if (!ok) return;
    try {
      await api('delete_wrong', b.id, wrongId);
      await reloadState();
      render();
      toast('已从错题本删除', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ---------------------------------------------------------------------- add wrong modal
  function openAddWrongModal() {
    const b = activeBank();
    if (!b) return;
    App.addWrong = { tab: 'pick', selected: new Set(), search: '' };
    openModal({
      title: '添加错题',
      subtitle: `添加到「${b.name}」的错题本`,
      size: 'lg',
      body: `<div id="add-wrong-body"></div>`,
      footer: `<button type="button" class="btn btn-ghost" data-action="modal-close">取消</button><button type="button" class="btn btn-primary" id="add-wrong-submit" data-action="wrong-add-submit">${icon('plus')}添加所选错题</button>`,
      onClose: () => { App.addWrong = null; App.ED = null; },
    });
    renderAddWrongBody();
  }

  function renderAddWrongBody() {
    const box = $('#add-wrong-body');
    const aw = App.addWrong;
    if (!box || !aw) return;
    const tabs = `<div class="tab-bar">
      <button type="button" class="tab-btn ${aw.tab === 'pick' ? 'active' : ''}" data-action="wrong-add-tab" data-tab="pick">${icon('list')}从题库选择</button>
      <button type="button" class="tab-btn ${aw.tab === 'manual' ? 'active' : ''}" data-action="wrong-add-tab" data-tab="manual">${icon('edit')}手动录入新错题</button>
    </div>`;
    const submitBtn = $('#add-wrong-submit');
    if (aw.tab === 'pick') {
      if (!App.addWrong.search) App.addWrong.search = '';
      box.innerHTML = tabs + `<div class="search-box" style="max-width:none">${icon('search')}<input class="text-input" data-input="pick-search" placeholder="搜索题干或题型…" value="${esc(aw.search)}"></div><div class="pick-list" id="pick-list"></div>`;
      updatePickList();
      if (submitBtn) submitBtn.style.display = '';
    } else {
      if (!App.ED || App.ED.mode !== 'create') initEditorCreate();
      box.innerHTML = tabs + `<div id="editor-body">${editorFormHtml()}</div>`;
      if (submitBtn) {
        submitBtn.style.display = '';
        submitBtn.disabled = false;
        submitBtn.innerHTML = `${icon('check')}保存到错题本`;
      }
    }
  }

  function pickListHtml() {
    const b = activeBank();
    const aw = App.addWrong;
    if (!b || !aw) return '';
    const existing = new Set(wrongEntries(b.id).map((e) => e.questionId));
    const term = String(aw.search || '').trim().toLowerCase();
    const rows = b.questions
      .map((question, idx) => ({ question, idx }))
      .filter(({ question }) => !term || question.stem.toLowerCase().includes(term) || String(question.type).toLowerCase().includes(term));
    if (!rows.length) return `<div class="pick-empty">没有匹配的题目</div>`;
    return rows.map(({ question }) => {
      const exists = existing.has(question.id);
      const sel = aw.selected.has(question.id);
      return `<button type="button" class="pick-item ${sel ? 'selected' : ''} ${exists ? 'disabled' : ''}" ${exists ? '' : `data-action="wrong-pick-toggle" data-qid="${esc(question.id)}"`}>
        <span class="pick-box" ${sel ? 'style="background:var(--primary);border-color:var(--primary);color:#fff"' : ''}>${icon('check')}</span>
        <span class="pi-text">${esc(question.stem)}</span>
        ${typeBadge(question.type)}
        <span class="pi-status">${exists ? '已在错题本' : sel ? '已选择' : '点击选择'}</span>
      </button>`;
    }).join('');
  }

  function updatePickList() {
    const listEl = $('#pick-list');
    if (listEl) listEl.innerHTML = pickListHtml();
    const btn = $('#add-wrong-submit');
    const aw = App.addWrong;
    const count = aw ? aw.selected.size : 0;
    if (btn) {
      const isPick = !aw || aw.tab === 'pick';
      btn.disabled = !isPick || count === 0;
      btn.innerHTML = `${icon('plus')}${count ? `添加所选错题（${count}）` : '添加所选错题'}`;
    }
  }

  async function addSelectedWrongs() {
    const b = activeBank();
    const aw = App.addWrong;
    if (!b || !aw) return;
    const qids = Array.from(aw.selected);
    if (!qids.length) { toast('请先选择要添加的题目', 'warn'); return; }
    try {
      const res = await api('add_wrongs_from_bank', b.id, qids);
      await reloadState();
      closeModal(true);
      render();
      toast(res.added ? `已添加 ${res.added} 道错题` : '所选题目均已在错题本中', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  // ---------------------------------------------------------------------- wrong entry editor
  function makeEmptyOptions(n) {
    return Array.from({ length: n }, (_, i) => ({ key: LETTERS[i], text: '' }));
  }

  function initEditorCreate() {
    App.ED = {
      mode: 'create',
      wrongId: null,
      objectiveType: 'single',
      stem: '',
      options: makeEmptyOptions(4),
      answerSet: new Set(),
      judgeAnswer: '',
      fillAnswers: [''],
      reference: '',
      analysis: '',
      note: '',
    };
  }

  function initEditorEdit(entry) {
    const q = entry.question;
    const ot = q.objectiveType || null;
    const rawOpts = q.options && q.options.length ? q.options : makeEmptyOptions(4);
    const options = rawOpts.map((o, i) => ({ key: LETTERS[i], text: o.text }));
    const answerSet = new Set();
    if (ot === 'single' || ot === 'multiple') {
      (q.answer || []).forEach((k) => {
        const pos = (q.options || []).findIndex((o) => o.key === k);
        if (pos >= 0) answerSet.add(LETTERS[pos]);
      });
    }
    App.ED = {
      mode: 'edit',
      wrongId: entry.id,
      objectiveType: ot,
      stem: q.stem || '',
      options,
      answerSet,
      judgeAnswer: ot === 'judge' ? ((q.answer || [])[0] === 'B' ? 'B' : 'A') : '',
      fillAnswers: ot === 'fill' ? ((q.answer && q.answer.length) ? q.answer.slice() : ['']) : [''],
      reference: q.reference || '',
      analysis: q.analysis || '',
      note: entry.note || '',
    };
  }

  function openWrongEditorModal(entry) {
    initEditorEdit(entry);
    openModal({
      title: '编辑错题',
      subtitle: '修改内容只影响错题本中的这一条，不会改动题库原题',
      size: 'lg',
      body: `<div id="editor-body">${editorFormHtml()}</div>`,
      footer: `<button type="button" class="btn btn-ghost" data-action="modal-close">取消</button><button type="button" class="btn btn-primary" data-action="ed-save">${icon('check')}保存修改</button>`,
      onClose: () => { App.ED = null; },
    });
  }

  function editorFormHtml() {
    const ed = App.ED;
    if (!ed) return '';
    const ot = ed.objectiveType || 'subjective';
    let typeField = '';
    if (ed.mode === 'create') {
      typeField = `<div class="form-row"><div class="form-label">题型</div><select class="select" data-change="ed-type">
        <option value="single" ${ot === 'single' ? 'selected' : ''}>单选题</option>
        <option value="multiple" ${ot === 'multiple' ? 'selected' : ''}>多选题</option>
        <option value="judge" ${ot === 'judge' ? 'selected' : ''}>判断题</option>
        <option value="fill" ${ot === 'fill' ? 'selected' : ''}>填空题</option>
        <option value="subjective" ${ot === 'subjective' ? 'selected' : ''}>简答题（主观题）</option>
      </select></div>`;
    } else {
      const labelMap = { single: '单选题', multiple: '多选题', judge: '判断题', fill: '填空题' };
      const label = labelMap[ot] || '简答题（主观题）';
      typeField = `<div class="result-summary-mini" style="margin-bottom:14px;padding:8px 12px"><span class="muted" style="font-size:12.5px">题型</span><span class="badge ${typeClass(label)}">${label}</span><span class="muted" style="font-size:12.5px">编辑时题型保持不变</span></div>`;
    }
    let answerBlock = '';
    if (ot === 'single' || ot === 'multiple') {
      const multi = ot === 'multiple';
      answerBlock = `<div class="subform-title"><span>选项与正确答案 <small>${multi ? '勾选所有正确选项' : '选中唯一正确选项'} · 至少保留 2 个选项</small></span></div>
        <div class="opt-edit-list">${ed.options.map((o, idx) => {
          const on = ed.answerSet.has(o.key);
          return `<div class="opt-edit-row">
            <span class="opt-edit-key">${o.key}</span>
            <input class="text-input" data-input="ed-field" data-field="opt" data-idx="${idx}" value="${esc(o.text)}" placeholder="选项 ${o.key} 内容" maxlength="1000">
            <button type="button" class="answer-flag ${on ? 'on' : ''}" data-action="ed-answer" data-key="${o.key}" title="${multi ? '切换为正确选项' : '设为正确答案'}">${icon(on ? 'checkCircle' : 'circle')}${on ? '正确' : '设为正确'}</button>
            <button type="button" class="opt-remove" data-action="ed-remove-option" data-idx="${idx}" title="删除该选项" ${ed.options.length <= 2 ? 'disabled' : ''}>${icon('trash')}</button>
          </div>`;
        }).join('')}</div>
        ${ed.options.length < 8 ? `<button type="button" class="btn btn-ghost btn-sm opt-add" data-action="ed-add-option">${icon('plus')}添加选项</button>` : ''}`;
    } else if (ot === 'judge') {
      answerBlock = `<div class="subform-title"><span>正确答案</span></div>
        <div class="judge-edit">
          <button type="button" class="judge-choice ${ed.judgeAnswer === 'A' ? 'on' : ''}" data-action="ed-judge" data-val="A"><span class="judge-box">${icon('check')}</span>对</button>
          <button type="button" class="judge-choice ${ed.judgeAnswer === 'B' ? 'on' : ''}" data-action="ed-judge" data-val="B"><span class="judge-box">${icon('check')}</span>错</button>
        </div>`;
    } else if (ot === 'fill') {
      answerBlock = `<div class="subform-title"><span>各空答案 <small>与题干中的空格一一对应</small></span></div>
        ${ed.fillAnswers.map((v, idx) => `<div class="fill-edit-row">
          <span class="fill-edit-label">第 ${idx + 1} 空</span>
          <input class="text-input" data-input="ed-field" data-field="fill" data-idx="${idx}" value="${esc(v)}" placeholder="该空的正确答案" maxlength="500">
          <button type="button" class="opt-remove" data-action="ed-remove-fill" data-idx="${idx}" title="删除该空" ${ed.fillAnswers.length <= 1 ? 'disabled' : ''}>${icon('trash')}</button>
        </div>`).join('')}
        ${ed.fillAnswers.length < 5 ? `<button type="button" class="btn btn-ghost btn-sm opt-add" data-action="ed-add-fill">${icon('plus')}添加一个空</button>` : ''}`;
    } else {
      answerBlock = `<div class="form-row"><div class="form-label">参考答案 <small>必填</small></div><textarea class="textarea" data-input="ed-field" data-field="reference" placeholder="填写参考答案…">${esc(ed.reference)}</textarea></div>`;
    }
    const stemPlaceholder = ot === 'fill' ? '填写题干，用 ____ 表示空格' : '填写题目内容…';
    return `${typeField}
      <div class="form-row">
        <div class="form-label">题干 <small>必填</small></div>
        <textarea class="textarea" style="min-height:86px" data-input="ed-field" data-field="stem" placeholder="${stemPlaceholder}">${esc(ed.stem)}</textarea>
      </div>
      ${ot === 'fill' ? `<div class="form-hint" style="margin:-8px 0 12px">提示：题干中的空格可用 ____ 表示，系统按下方各空答案自动判分。</div>` : ''}
      ${answerBlock}
      <div class="form-row" style="margin-top:14px">
        <div class="form-label">答案解析 <small>选填</small></div>
        <textarea class="textarea" style="min-height:70px" data-input="ed-field" data-field="analysis" placeholder="选填：答案解析">${esc(ed.analysis)}</textarea>
      </div>
      <div class="form-row">
        <div class="form-label">错题笔记 <small>选填，记录错因或记忆点</small></div>
        <textarea class="textarea" style="min-height:64px" data-input="ed-field" data-field="note" placeholder="例如：容易混淆的知识点、当时为什么做错…">${esc(ed.note)}</textarea>
      </div>
      <div class="form-error" id="ed-error"></div>`;
  }

  function renderEditorBody() {
    const ed = App.ED;
    const box = $('#editor-body');
    if (!ed || !box) return;
    box.innerHTML = editorFormHtml();
  }

  function switchEditorType(val) {
    const ed = App.ED;
    if (!ed || ed.mode !== 'create') return;
    const next = val === 'subjective' ? null : val;
    if (next === 'single' || next === 'multiple') {
      if (!ed.options || ed.options.length < 2) ed.options = makeEmptyOptions(4);
      if (!(next === 'single' && ed.answerSet.size === 1)) ed.answerSet = new Set();
      ed.objectiveType = next;
    } else if (next === 'judge') {
      if (ed.judgeAnswer !== 'A' && ed.judgeAnswer !== 'B') ed.judgeAnswer = '';
      ed.objectiveType = 'judge';
    } else if (next === 'fill') {
      if (!ed.fillAnswers || !ed.fillAnswers.length) ed.fillAnswers = [''];
      ed.objectiveType = 'fill';
    } else {
      ed.objectiveType = null;
    }
    renderEditorBody();
  }

  function onEdField(input) {
    const ed = App.ED;
    if (!ed) return;
    const field = input.dataset.field;
    const v = input.value;
    if (field === 'opt') {
      const o = ed.options[Number(input.dataset.idx)];
      if (o) o.text = v;
    } else if (field === 'fill') {
      ed.fillAnswers[Number(input.dataset.idx)] = v;
    } else if (field === 'stem' || field === 'analysis' || field === 'note' || field === 'reference') {
      ed[field] = v;
    }
  }

  function edToggleAnswer(key) {
    const ed = App.ED;
    if (!ed) return;
    if (ed.objectiveType === 'single') ed.answerSet = new Set([key]);
    else if (ed.objectiveType === 'multiple') {
      const s = new Set(ed.answerSet);
      if (s.has(key)) s.delete(key); else s.add(key);
      ed.answerSet = s;
    } else return;
    renderEditorBody();
  }

  function edAddOption() {
    const ed = App.ED;
    if (!ed || ed.options.length >= 8) return;
    ed.options.push({ key: LETTERS[ed.options.length], text: '' });
    renderEditorBody();
    const inputs = $$('#editor-body input[data-field="opt"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  }

  function edRemoveOption(idx) {
    const ed = App.ED;
    if (!ed || ed.options.length <= 2) return;
    const nextSet = new Set();
    ed.answerSet.forEach((k) => {
      const ki = LETTERS.indexOf(k);
      if (ki === idx) return;
      nextSet.add(LETTERS[ki > idx ? ki - 1 : ki]);
    });
    ed.options.splice(idx, 1);
    ed.options.forEach((o, i) => { o.key = LETTERS[i]; });
    ed.answerSet = nextSet;
    renderEditorBody();
  }

  function edAddFill() {
    const ed = App.ED;
    if (!ed || ed.fillAnswers.length >= 5) return;
    ed.fillAnswers.push('');
    renderEditorBody();
    const inputs = $$('#editor-body input[data-field="fill"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  }

  function edRemoveFill(idx) {
    const ed = App.ED;
    if (!ed || ed.fillAnswers.length <= 1) return;
    ed.fillAnswers.splice(idx, 1);
    renderEditorBody();
  }

  async function editorSave() {
    const ed = App.ED;
    const b = activeBank();
    if (!ed || !b) return;
    const ot = ed.objectiveType;
    const payload = { objectiveType: ot, stem: String(ed.stem || '').trim(), analysis: String(ed.analysis || '').trim(), note: String(ed.note || '').trim() };
    if (!payload.stem) return showModalError('#ed-error', '请填写题干');
    if (ot === 'single' || ot === 'multiple') {
      payload.options = ed.options.map((o) => ({ key: o.key, text: String(o.text || '').trim() }));
      payload.answer = Array.from(ed.answerSet);
      if (payload.options.filter((o) => o.text).length < 2) return showModalError('#ed-error', '选择题至少需要填写两个非空选项');
      if (!payload.answer.length) return showModalError('#ed-error', '请设置正确答案');
      if (ot === 'single' && payload.answer.length !== 1) return showModalError('#ed-error', '单选题只能有一个正确答案');
    } else if (ot === 'judge') {
      if (ed.judgeAnswer !== 'A' && ed.judgeAnswer !== 'B') return showModalError('#ed-error', '请选择判断题的正确答案：对 或 错');
      payload.answer = ed.judgeAnswer;
    } else if (ot === 'fill') {
      payload.fillAnswers = ed.fillAnswers.map((x) => String(x || '').trim());
      if (payload.fillAnswers.some((x) => !x)) return showModalError('#ed-error', '请填写所有空的答案');
    } else {
      payload.reference = String(ed.reference || '').trim();
      if (!payload.reference) return showModalError('#ed-error', '请填写参考答案');
    }
    const saveBtns = $$('[data-action="ed-save"], #add-wrong-submit');
    saveBtns.forEach((btn) => { btn.disabled = true; });
    try {
      if (ed.mode === 'create') await api('create_manual_wrong', b.id, payload);
      else await api('update_wrong', b.id, ed.wrongId, payload);
      const wasCreate = ed.mode === 'create';
      await reloadState();
      closeModal(true);
      App.ED = null;
      App.addWrong = null;
      App.view = 'wrong';
      render();
      toast(wasCreate ? '已添加到错题本' : '错题已更新', 'success');
    } catch (err) {
      saveBtns.forEach((btn) => { btn.disabled = false; });
      showModalError('#ed-error', err.message);
    }
  }

  // ====================================================================== event handlers
  async function handleAction(action, data, el) {
    switch (action) {
      // sidebar & modal basics
      case 'nav-home': await go('home'); break;
      case 'nav-tutorial': await go('tutorial'); break;
      case 'open-tutorial-from-import': closeModal(true); await go('tutorial'); break;
      case 'nav-wrong':
        if (!activeBank()) { toast('请先导入并进入一个题库', 'warn'); break; }
        await go('wrong');
        break;
      case 'modal-close': closeModal(); break;
      case 'confirm-ok': {
        const r = App.modal.ctx && App.modal.ctx.confirm;
        if (App.modal.ctx) App.modal.ctx.confirm = null;
        closeModal(true);
        if (r) r(true);
        break;
      }
      case 'confirm-cancel': closeModal(); break;

      // home / import
      case 'open-import': openImportModal(); break;
      case 'pick-zip': await pickZip(); break;
      case 'submit-import': await submitImport(); break;
      case 'enter-bank': await enterBank(data.id); break;
      case 'rename-bank': openRenameModal(data.id); break;
      case 'submit-rename': await submitRename(); break;
      case 'delete-bank': await confirmDeleteBank(data.id); break;
      case 'resume-exam-banner': resumeCurrentExam(); break;
      case 'discard-exam-banner': await discardCurrentExam(); break;

      // bank
      case 'go-home': await go('home'); break;
      case 'go-bank': await go('bank'); break;
      case 'study-continue': App.view = 'study'; render(); break;
      case 'study-start': await startStudy(false); break;
      case 'open-exam-setup': await go('exam_setup'); break;
      case 'open-wrong': await go('wrong'); break;
      case 'resume-current-exam': resumeCurrentExam(); break;
      case 'discard-current-exam': await discardCurrentExam(); break;

      // study
      case 'study-exit': await go('bank'); break;
      case 'sidebar-toggle':
        if (!App.materialPane) App.materialPane = loadMaterialPanePrefs();
        if (data.kind === 'composite') App.materialPane.collapsed = !App.materialPane.collapsed;
        else App.materialPane.subjective = !App.materialPane.subjective;
        saveMaterialPanePrefs();
        render();
        break;
      case 'study-option': onStudyOption(data.orig, data.sub === undefined ? null : Number(data.sub)); break;
      case 'study-confirm': await studyConfirm(); break;
      case 'study-prev': {
        const ctx = studyContext();
        if (ctx && ctx.idx > 0) await studySetIndex(ctx.idx - 1);
        break;
      }
      case 'study-next': {
        const ctx = studyContext();
        if (!ctx) break;
        if (ctx.idx >= ctx.order.length - 1) await finishStudy();
        else await studySetIndex(ctx.idx + 1);
        break;
      }
      case 'study-jump': await studySetIndex(Number(data.index) || 0); break;
      case 'study-finish': await finishStudy(); break;
      case 'study-add-wrong': await studyAddWrong(); break;
      case 'study-summary-back': closeModal(true); render(); break;
      case 'study-summary-again': closeModal(true); await startStudy(true); break;

      // wrong-book practice
      case 'wrong-practice-start': await startWrongPractice(false); break;
      case 'wrong-practice-restart': await startWrongPractice(false); break;
      case 'wrong-practice-continue': App.view = 'wrong_practice'; render(); break;
      case 'wrong-practice-exit': await go('wrong'); break;
      case 'wrong-practice-summary-back': closeModal(true); render(); break;
      case 'wrong-practice-again': closeModal(true); await startWrongPractice(true); break;

      // exam setup
      case 'exam-bank-preset': setExamBanks(data.preset === 'all' ? banks().map((b) => b.id) : [App.state.activeBankId]); break;
      case 'exam-count-all': setAllExamCounts('all'); break;
      case 'exam-count-zero': setAllExamCounts('zero'); break;
      case 'exam-start': await startExam(); break;

      // exam taking
      case 'exam-exit': await flushExamSaves(); await go('bank'); toast('考试进度已保存', 'success'); break;
      case 'exam-option': selectExamOption(data.key, data.sub === undefined ? null : Number(data.sub)); break;
      case 'exam-prev': if (App.examIndex > 0) goExamIndex(App.examIndex - 1); break;
      case 'exam-next': goExamIndex(App.examIndex + 1); break;
      case 'exam-jump': goExamIndex(Number(data.index) || 0); break;
      case 'exam-submit': await submitExamFlow(); break;

      // exam result
      case 'result-add-wrong': await resolveExamWrongs(true); break;
      case 'result-skip-wrong': await resolveExamWrongs(false); break;
      case 'result-finish-home': await finishExamTo('bank'); break;
      case 'result-exam-again': await finishExamTo('again'); break;
      case 'result-view-wrong': await finishExamTo('wrong'); break;

      // wrong book
      case 'wrong-open-add': openAddWrongModal(); break;
      case 'wrong-toggle-expand':
        if (App.wrongExpanded.has(data.id)) App.wrongExpanded.delete(data.id); else App.wrongExpanded.add(data.id);
        renderWrongList();
        break;
      case 'wrong-edit': {
        const b = activeBank();
        const entry = b ? wrongEntries(b.id).find((e) => e.id === data.id) : null;
        if (entry) openWrongEditorModal(entry); else toast('错题不存在或已被删除', 'error');
        break;
      }
      case 'wrong-delete': await deleteWrongEntry(data.id); break;
      case 'wrong-add-tab':
        if (App.addWrong) {
          App.addWrong.tab = data.tab === 'manual' ? 'manual' : 'pick';
          renderAddWrongBody();
        }
        break;
      case 'wrong-pick-toggle':
        if (App.addWrong) {
          const qid = data.qid;
          if (App.addWrong.selected.has(qid)) App.addWrong.selected.delete(qid); else App.addWrong.selected.add(qid);
          updatePickList();
        }
        break;
      case 'wrong-add-submit':
        if (App.addWrong && App.addWrong.tab === 'manual') await editorSave();
        else await addSelectedWrongs();
        break;

      // editor
      case 'ed-answer': edToggleAnswer(data.key); break;
      case 'ed-judge':
        if (App.ED) { App.ED.judgeAnswer = data.val === 'B' ? 'B' : 'A'; renderEditorBody(); }
        break;
      case 'ed-add-option': edAddOption(); break;
      case 'ed-remove-option': edRemoveOption(Number(data.idx)); break;
      case 'ed-add-fill': edAddFill(); break;
      case 'ed-remove-fill': edRemoveFill(Number(data.idx)); break;
      case 'ed-save': await editorSave(); break;
      default: break;
    }
  }

  function handleInput(el) {
    const kind = el.dataset.input;
    switch (kind) {
      case 'import-name':
        if (App.importForm) App.importForm.name = el.value;
        { const err = $('#import-error'); if (err) err.classList.remove('show'); }
        break;
      case 'wrong-search':
        App.wrongSearch = el.value;
        renderWrongList();
        break;
      case 'pick-search':
        if (App.addWrong) { App.addWrong.search = el.value; updatePickList(); }
        break;
      case 'exam-count': onExamCountInput(el); break;
      case 'study-fill': {
        const ctx = studyContext();
        if (ctx && !ctx.ans) {
          const input = getStudyInput(ctx.q);
          const di = Number(el.dataset.idx) || 0;
          if (el.dataset.sub !== undefined && isComposite(ctx.q)) {
            const si = Number(el.dataset.sub);
            if (!input.subs[si]) input.subs[si] = blankStudyInput(ctx.q.subQuestions[si]);
            input.subs[si].fill[di] = el.value;
          } else {
            input.fill[di] = el.value;
          }
          updateStudyConfirmState();
        }
        break;
      }
      case 'study-text': {
        const ctx = studyContext();
        if (ctx && !ctx.ans) {
          const input = getStudyInput(ctx.q);
          if (el.dataset.sub !== undefined && isComposite(ctx.q)) {
            const si = Number(el.dataset.sub);
            if (!input.subs[si]) input.subs[si] = blankStudyInput(ctx.q.subQuestions[si]);
            input.subs[si].text = el.value;
          } else {
            input.text = el.value;
          }
        }
        break;
      }
      case 'exam-fill': onExamFillInput(el); break;
      case 'exam-text': onExamTextInput(el); break;
      case 'ed-field': onEdField(el); break;
      default: break;
    }
  }

  function handleChange(el) {
    const kind = el.dataset.change;
    switch (kind) {
      case 'study-toggle-q': onStudyToggle('shuffleQuestions', el.checked); break;
      case 'study-toggle-o': onStudyToggle('shuffleOptions', el.checked); break;
      case 'wp-toggle-q': onWrongPracticeToggle('shuffleQuestions', el.checked); break;
      case 'wp-toggle-o': onWrongPracticeToggle('shuffleOptions', el.checked); break;
      case 'exam-bank-toggle': toggleExamBank(el.dataset.bankId, el.checked); break;
      case 'exam-count': onExamCountChange(el); break;
      case 'wrong-type': App.wrongType = el.value || 'all'; renderWrongList(); break;
      case 'ed-type': switchEditorType(el.value); break;
      default: break;
    }
  }

  // ====================================================================== boot
  async function boot() {
    if (App.booted) return;
    App.booted = true;
    try {
      const res = await api('get_bootstrap');
      App.state = res.state;
      App.meta = res.meta;
      const bootEl = $('#boot');
      if (bootEl) bootEl.classList.add('hidden');
      render();
      if (App.meta && App.meta.loadWarning) toast(App.meta.loadWarning, 'warn', 5000);
    } catch (err) {
      App.booted = false;
      const sub = $('#boot-sub');
      if (sub) sub.textContent = `载入失败：${err.message || err}。请点击重试。`;
      const title = $('.boot-title');
      if (title) title.textContent = '无法连接应用后端';
      const bootEl = $('#boot');
      if (bootEl && !$('#boot-retry')) {
        const btn = document.createElement('button');
        btn.id = 'boot-retry';
        btn.className = 'btn btn-primary';
        btn.style.marginTop = '14px';
        btn.textContent = '重试';
        btn.addEventListener('click', () => {
          btn.remove();
          if (title) title.textContent = '正在载入题库…';
          if (sub) sub.textContent = '首次启动正在准备本地数据';
          App.booted = false;
          boot();
        });
        $('.boot-card').appendChild(btn);
      }
    }
  }

  function init() {
    document.addEventListener('click', async (e) => {
      const el = e.target.closest('[data-action]');
      if (!el || el.disabled) return;
      e.preventDefault();
      try {
        await handleAction(el.dataset.action, el.dataset, el);
      } catch (err) {
        toast((err && err.message) || '操作失败，请重试', 'error');
      }
    });
    document.addEventListener('input', (e) => {
      const el = e.target.closest('[data-input]');
      if (el) handleInput(el);
    });
    document.addEventListener('change', (e) => {
      const el = e.target.closest('[data-change]');
      if (el) handleChange(el);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && App.modal.ctx) { closeModal(); return; }
      handleStudyShortcut(e);
    });
    document.addEventListener('mousedown', (e) => {
      const handle = e.target.closest ? e.target.closest('.pane-resizer') : null;
      if (!handle) return;
      const layout = handle.closest('.composite-layout');
      if (!layout) return;
      e.preventDefault();
      if (!App.materialPane) App.materialPane = loadMaterialPanePrefs();
      const rect = layout.getBoundingClientRect();
      document.body.classList.add('resizing-pane');
      const onMove = (ev) => {
        const pct = clamp(((ev.clientX - rect.left) / rect.width) * 100, 22, 65);
        layout.style.setProperty('--material-w', pct.toFixed(2) + '%');
        App.materialPane.width = Math.round(pct * 10) / 10;
      };
      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.classList.remove('resizing-pane');
        saveMaterialPanePrefs();
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
    const modalRoot = $('#modal-root');
    if (modalRoot) {
      modalRoot.addEventListener('mousedown', (e) => {
        if (e.target === modalRoot) closeModal();
      });
    }
    window.addEventListener('beforeunload', () => {
      if (App.examDirty && App.examDirty.size) { try { saveExamDirty(); } catch (e) { /* ignore */ } }
    });
    window.addEventListener('pywebviewready', boot);
    if (window.pywebview && window.pywebview.api) boot();
    setTimeout(() => { if (!App.booted && window.pywebview && window.pywebview.api) boot(); }, 700);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
