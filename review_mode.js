(function () {
  'use strict';

  // Single master flag: set window.JW_REVIEW_MODE_ENABLED = false before launch
  // (or remove the <script src="review_mode.js"></script> tag completely).
  if (window.JW_REVIEW_MODE_ENABLED === false) return;

  var STORAGE_KEY = 'jw_review_notes_v2';
  var PREFIX = 'jw-rm-';

  if (document.getElementById(PREFIX + 'root')) return;

  function loadNotes() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveNotes(notes) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      // Ignore storage quota errors cleanly
    }
  }

  function detectThemeFallback() {
    var html = document.documentElement;
    var body = document.body;
    var text = [
      html.className || '',
      body ? body.className || '' : '',
      html.getAttribute('data-theme') || '',
      body ? body.getAttribute('data-theme') || '' : ''
    ].join(' ').toLowerCase();

    if (text.indexOf('day') !== -1 || text.indexOf('light') !== -1 || text.indexOf('apricot') !== -1) {
      return 'Day';
    }
    return 'Night';
  }

  function normalizeTheme(val) {
    if (!val) return detectThemeFallback();
    var lower = String(val).toLowerCase();
    if (lower.indexOf('day') !== -1 || lower.indexOf('light') !== -1 || lower.indexOf('apricot') !== -1) {
      return 'Day';
    }
    if (lower.indexOf('night') !== -1 || lower.indexOf('dark') !== -1 || lower.indexOf('teal') !== -1) {
      return 'Night';
    }
    return String(val).trim();
  }

  function detectScreenFallback() {
    var active = document.querySelector(
      '[data-review-screen], .screen.active, .view.active, .page.active, section.active, [data-screen].active'
    );
    if (active) {
      var ds = active.getAttribute('data-review-screen') || active.getAttribute('data-screen');
      if (ds && ds.trim()) return ds.trim();
      var ah = active.querySelector('h1, h2');
      if (ah && ah.textContent.trim()) return ah.textContent.trim().slice(0, 60);
      if (active.id) return active.id;
    }
    var headings = document.querySelectorAll('h1, h2');
    for (var i = 0; i < headings.length; i++) {
      var el = headings[i];
      if (el.offsetParent !== null && el.textContent.trim()) {
        return el.textContent.trim().slice(0, 60);
      }
    }
    if (window.location.hash && window.location.hash.length > 1) {
      return window.location.hash.replace(/^#/, '');
    }
    return (document.title || 'Screen').trim().slice(0, 60);
  }

  function getContext() {
    var ctx = {};
    if (typeof window.JW_REVIEW_CONTEXT === 'function') {
      try {
        var result = window.JW_REVIEW_CONTEXT();
        if (result && typeof result === 'object') ctx = result;
      } catch (e) {
        ctx = {};
      }
    }

    return {
      app: String(ctx.app || document.title || 'App').trim(),
      screen: String(ctx.screen || detectScreenFallback()).trim(),
      locationId: String(ctx.locationId || ctx.location || 'General').trim(),
      theme: normalizeTheme(ctx.theme)
    };
  }

  function cleanPipe(val) {
    return String(val || '').replace(/\|/g, '/').replace(/\r?\n+/g, ' ').trim();
  }

  // Exact required format:
  // App Name | Screen | Location ID | Theme (Day or Night) | Comment
  function formatNotes(notes, screenFilter) {
    var filtered = screenFilter
      ? notes.filter(function (n) { return n.screen === screenFilter; })
      : notes;

    if (!filtered.length) return '';

    var groups = {};
    var order = [];
    for (var i = 0; i < filtered.length; i++) {
      var item = filtered[i];
      if (!groups[item.screen]) {
        groups[item.screen] = [];
        order.push(item.screen);
      }
      groups[item.screen].push(item);
    }

    var lines = [];
    for (var g = 0; g < order.length; g++) {
      var list = groups[order[g]];
      for (var j = 0; j < list.length; j++) {
        var n = list[j];
        lines.push([
          cleanPipe(n.app),
          cleanPipe(n.screen),
          cleanPipe(n.locationId),
          cleanPipe(n.theme),
          cleanPipe(n.comment)
        ].join(' | '));
      }
    }
    return lines.join('\n');
  }

  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        onDone(true);
      }).catch(function () {
        fallbackCopy(text, onDone);
      });
    } else {
      fallbackCopy(text, onDone);
    }
  }

  function fallbackCopy(text, onDone) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      onDone(!!ok);
    } catch (e) {
      onDone(false);
    }
  }

  var style = document.createElement('style');
  style.id = PREFIX + 'style';
  style.textContent = [
    '.' + PREFIX + 'fab {',
    '  position: fixed;',
    '  right: 14px;',
    '  bottom: calc(18px + env(safe-area-inset-bottom, 0px));',
    '  z-index: 99999;',
    '  background: #f59e0b;',
    '  color: #111827;',
    '  border: 2px solid #111827;',
    '  border-radius: 999px;',
    '  padding: 11px 15px;',
    '  font: 700 14px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 7px;',
    '  cursor: pointer;',
    '  -webkit-tap-highlight-color: transparent;',
    '}',
    '.' + PREFIX + 'badge {',
    '  background: #111827;',
    '  color: #ffffff;',
    '  border-radius: 999px;',
    '  min-width: 20px;',
    '  height: 20px;',
    '  padding: 0 6px;',
    '  font-size: 12px;',
    '  display: inline-flex;',
    '  align-items: center;',
    '  justify-content: center;',
    '}',
    '.' + PREFIX + 'backdrop {',
    '  position: fixed;',
    '  inset: 0;',
    '  background: rgba(0, 0, 0, 0.55);',
    '  z-index: 100000;',
    '  display: none;',
    '  align-items: flex-end;',
    '  justify-content: center;',
    '}',
    '.' + PREFIX + 'backdrop.open { display: flex; }',
    '.' + PREFIX + 'sheet {',
    '  width: 100%;',
    '  max-width: 440px;',
    '  background: #ffffff;',
    '  color: #111827;',
    '  border-radius: 18px 18px 0 0;',
    '  padding: 16px 16px calc(18px + env(safe-area-inset-bottom, 0px));',
    '  box-sizing: border-box;',
    '  max-height: 85vh;',
    '  overflow-y: auto;',
    '  font: 15px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '}',
    '.' + PREFIX + 'header {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  margin-bottom: 8px;',
    '}',
    '.' + PREFIX + 'title { font-weight: 700; font-size: 16px; margin: 0; }',
    '.' + PREFIX + 'close {',
    '  background: #e5e7eb;',
    '  color: #111827;',
    '  border: none;',
    '  border-radius: 8px;',
    '  padding: 8px 12px;',
    '  font-weight: 600;',
    '  cursor: pointer;',
    '}',
    '.' + PREFIX + 'context {',
    '  font-size: 13px;',
    '  color: #1f2937;',
    '  background: #f3f4f6;',
    '  border-radius: 8px;',
    '  padding: 8px 10px;',
    '  margin-bottom: 10px;',
    '  word-break: break-word;',
    '}',
    '.' + PREFIX + 'textarea {',
    '  width: 100%;',
    '  box-sizing: border-box;',
    '  border: 1.5px solid #9ca3af;',
    '  border-radius: 10px;',
    '  padding: 10px 12px;',
    '  font: 15px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '  color: #111827;',
    '  background: #ffffff;',
    '  min-height: 92px;',
    '  resize: vertical;',
    '  margin-bottom: 10px;',
    '}',
    '.' + PREFIX + 'row {',
    '  display: flex;',
    '  gap: 8px;',
    '  flex-wrap: wrap;',
    '  margin-bottom: 8px;',
    '}',
    '.' + PREFIX + 'btn {',
    '  flex: 1 1 auto;',
    '  border: none;',
    '  border-radius: 10px;',
    '  padding: 11px 12px;',
    '  font: 700 14px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '  cursor: pointer;',
    '}',
    '.' + PREFIX + 'btn-primary { background: #1d4ed8; color: #ffffff; }',
    '.' + PREFIX + 'btn-amber { background: #f59e0b; color: #111827; }',
    '.' + PREFIX + 'btn-neutral { background: #e5e7eb; color: #111827; }',
    '.' + PREFIX + 'btn-danger { background: #fee2e2; color: #991b1b; }',
    '.' + PREFIX + 'status {',
    '  font-size: 13px;',
    '  color: #065f46;',
    '  min-height: 18px;',
    '  margin-bottom: 6px;',
    '  font-weight: 600;',
    '}',
    '.' + PREFIX + 'list { list-style: none; padding: 0; margin: 6px 0 0; }',
    '.' + PREFIX + 'group-head {',
    '  font-size: 12px;',
    '  font-weight: 700;',
    '  color: #1d4ed8;',
    '  margin: 10px 0 4px;',
    '}',
    '.' + PREFIX + 'item {',
    '  border: 1px solid #e5e7eb;',
    '  border-radius: 8px;',
    '  padding: 8px 10px;',
    '  margin-bottom: 6px;',
    '  font-size: 13px;',
    '  background: #f9fafb;',
    '  word-break: break-word;',
    '}'
  ].join('\n');
  document.head.appendChild(style);

  var root = document.createElement('div');
  root.id = PREFIX + 'root';

  var fab = document.createElement('button');
  fab.type = 'button';
  fab.className = PREFIX + 'fab';
  fab.setAttribute('aria-label', 'Open Review Microphone');
  fab.innerHTML = '<span aria-hidden="true">&#127908;</span><span>Review</span><span class="' + PREFIX + 'badge" id="' + PREFIX + 'badge">0</span>';

  var backdrop = document.createElement('div');
  backdrop.className = PREFIX + 'backdrop';

  var sheet = document.createElement('div');
  sheet.className = PREFIX + 'sheet';

  sheet.innerHTML = [
    '<div class="' + PREFIX + 'header">',
    '  <h3 class="' + PREFIX + 'title">Review Note (Temporary)</h3>',
    '  <button type="button" class="' + PREFIX + 'close" id="' + PREFIX + 'close">Close</button>',
    '</div>',
    '<div class="' + PREFIX + 'context" id="' + PREFIX + 'context"></div>',
    '<textarea class="' + PREFIX + 'textarea" id="' + PREFIX + 'text" placeholder="Tap the iPhone keyboard microphone to dictate your note, or type here."></textarea>',
    '<div class="' + PREFIX + 'row">',
    '  <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-primary" id="' + PREFIX + 'save">Save Note</button>',
    '  <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-amber" id="' + PREFIX + 'copy-all">Copy All</button>',
    '</div>',
    '<div class="' + PREFIX + 'row">',
    '  <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-neutral" id="' + PREFIX + 'copy-screen">Copy This Screen</button>',
    '  <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-danger" id="' + PREFIX + 'clear-all">Clear All</button>',
    '</div>',
    '<div class="' + PREFIX + 'status" id="' + PREFIX + 'status"></div>',
    '<ul class="' + PREFIX + 'list" id="' + PREFIX + 'list"></ul>'
  ].join('\n');

  backdrop.appendChild(sheet);
  root.appendChild(fab);
  root.appendChild(backdrop);

  function mount() {
    document.body.appendChild(root);

    var badge = document.getElementById(PREFIX + 'badge');
    var closeBtn = document.getElementById(PREFIX + 'close');
    var contextEl = document.getElementById(PREFIX + 'context');
    var textArea = document.getElementById(PREFIX + 'text');
    var saveBtn = document.getElementById(PREFIX + 'save');
    var copyAllBtn = document.getElementById(PREFIX + 'copy-all');
    var copyScreenBtn = document.getElementById(PREFIX + 'copy-screen');
    var clearAllBtn = document.getElementById(PREFIX + 'clear-all');
    var statusEl = document.getElementById(PREFIX + 'status');
    var listEl = document.getElementById(PREFIX + 'list');

    var currentCtx = getContext();

    function setStatus(msg) {
      statusEl.textContent = msg;
    }

    function renderList() {
      var notes = loadNotes();
      badge.textContent = String(notes.length);
      listEl.innerHTML = '';

      if (!notes.length) {
        var empty = document.createElement('li');
        empty.className = PREFIX + 'item';
        empty.textContent = 'No notes saved yet.';
        listEl.appendChild(empty);
        return;
      }

      var groups = {};
      var order = [];
      for (var i = 0; i < notes.length; i++) {
        var n = notes[i];
        if (!groups[n.screen]) {
          groups[n.screen] = [];
          order.push(n.screen);
        }
        groups[n.screen].push(n);
      }

      for (var g = 0; g < order.length; g++) {
        var sName = order[g];
        var head = document.createElement('li');
        head.className = PREFIX + 'group-head';
        head.textContent = sName;
        listEl.appendChild(head);

        var items = groups[sName];
        for (var j = 0; j < items.length; j++) {
          var item = items[j];
          var li = document.createElement('li');
          li.className = PREFIX + 'item';
          li.textContent = [
            item.app,
            item.screen,
            item.locationId,
            item.theme,
            item.comment
          ].join(' | ');
          listEl.appendChild(li);
        }
      }
    }

    function openSheet() {
      currentCtx = getContext();
      contextEl.textContent = [
        currentCtx.app,
        currentCtx.screen,
        currentCtx.locationId,
        currentCtx.theme
      ].join(' | ');
      setStatus('');
      renderList();
      backdrop.classList.add('open');
      setTimeout(function () {
        try { textArea.focus(); } catch (e) {}
      }, 120);
    }

    function closeSheet() {
      backdrop.classList.remove('open');
    }

    fab.addEventListener('click', openSheet);
    closeBtn.addEventListener('click', closeSheet);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeSheet();
    });

    saveBtn.addEventListener('click', function () {
      var comment = textArea.value.trim();
      if (!comment) {
        setStatus('Dictate or type a note first.');
        return;
      }
      var fresh = getContext();
      var notes = loadNotes();
      notes.push({
        app: fresh.app,
        screen: fresh.screen,
        locationId: fresh.locationId,
        theme: fresh.theme,
        comment: comment
      });
      saveNotes(notes);
      textArea.value = '';
      setStatus('Saved under ' + fresh.screen + '.');
      renderList();
    });

    copyAllBtn.addEventListener('click', function () {
      var text = formatNotes(loadNotes(), null);
      if (!text) {
        setStatus('No notes to copy yet.');
        return;
      }
      copyText(text, function (ok) {
        setStatus(ok ? 'Copied all notes.' : 'Copy failed. Select lines manually.');
      });
    });

    copyScreenBtn.addEventListener('click', function () {
      var text = formatNotes(loadNotes(), currentCtx.screen);
      if (!text) {
        setStatus('No notes saved for ' + currentCtx.screen + '.');
        return;
      }
      copyText(text, function (ok) {
        setStatus(ok ? 'Copied notes for ' + currentCtx.screen + '.' : 'Copy failed. Select lines manually.');
      });
    });

    clearAllBtn.addEventListener('click', function () {
      if (!loadNotes().length) {
        setStatus('Already empty.');
        return;
      }
      if (window.confirm('Clear all saved review notes?')) {
        saveNotes([]);
        setStatus('All notes cleared.');
        renderList();
      }
    });

    renderList();
  }

  if (document.body) {
    mount();
  } else {
    document.addEventListener('DOMContentLoaded', mount);
  }
})();
