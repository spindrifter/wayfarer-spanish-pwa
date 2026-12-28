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
  function formatNotes(notes) {
    if (!notes.length) return '';

    var groups = {};
    var order = [];
    for (var i = 0; i < notes.length; i++) {
      var item = notes[i];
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
    '  padding: 10px 14px;',
    '  font: 700 14px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 6px;',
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
    '.' + PREFIX + 'panel {',
    '  position: fixed;',
    '  left: 50%;',
    '  transform: translateX(-50%);',
    '  bottom: calc(12px + env(safe-area-inset-bottom, 0px));',
    '  width: calc(100% - 16px);',
    '  max-width: 420px;',
    '  max-height: 46vh;',
    '  background: #ffffff;',
    '  color: #111827;',
    '  border: 2px solid #111827;',
    '  border-radius: 14px;',
    '  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.38);',
    '  z-index: 100000;',
    '  display: none;',
    '  flex-direction: column;',
    '  overflow: hidden;',
    '  box-sizing: border-box;',
    '  font: 14px/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '}',
    '.' + PREFIX + 'panel.open { display: flex; }',
    '.' + PREFIX + 'dragbar {',
    '  display: flex;',
    '  align-items: center;',
    '  justify-content: space-between;',
    '  padding: 7px 10px;',
    '  background: #f3f4f6;',
    '  border-bottom: 1px solid #d1d5db;',
    '  cursor: grab;',
    '  touch-action: none;',
    '  user-select: none;',
    '  -webkit-user-select: none;',
    '  flex: 0 0 auto;',
    '}',
    '.' + PREFIX + 'dragbar:active { cursor: grabbing; }',
    '.' + PREFIX + 'grip {',
    '  display: inline-flex;',
    '  align-items: center;',
    '  gap: 6px;',
    '  font-weight: 700;',
    '  font-size: 13px;',
    '  color: #111827;',
    '}',
    '.' + PREFIX + 'grip-pill {',
    '  width: 28px;',
    '  height: 4px;',
    '  border-radius: 999px;',
    '  background: #6b7280;',
    '  display: inline-block;',
    '}',
    '.' + PREFIX + 'close {',
    '  background: #e5e7eb;',
    '  color: #111827;',
    '  border: none;',
    '  border-radius: 7px;',
    '  padding: 5px 10px;',
    '  font-size: 12px;',
    '  font-weight: 700;',
    '  cursor: pointer;',
    '}',
    '.' + PREFIX + 'body {',
    '  padding: 8px 10px 10px;',
    '  overflow-y: auto;',
    '  flex: 1 1 auto;',
    '}',
    '.' + PREFIX + 'context {',
    '  font-size: 11px;',
    '  color: #374151;',
    '  margin-bottom: 6px;',
    '  white-space: nowrap;',
    '  overflow: hidden;',
    '  text-overflow: ellipsis;',
    '}',
    '.' + PREFIX + 'textarea {',
    '  width: 100%;',
    '  box-sizing: border-box;',
    '  border: 1.5px solid #9ca3af;',
    '  border-radius: 8px;',
    '  padding: 7px 9px;',
    '  font: 14px/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '  color: #111827;',
    '  background: #f9fafb;',
    '  height: 62px;',
    '  resize: vertical;',
    '  margin-bottom: 6px;',
    '}',
    '.' + PREFIX + 'textarea.editable {',
    '  background: #ffffff;',
    '  border-color: #1d4ed8;',
    '}',
    '.' + PREFIX + 'row {',
    '  display: flex;',
    '  gap: 6px;',
    '  margin-bottom: 5px;',
    '}',
    '.' + PREFIX + 'btn {',
    '  flex: 1 1 0;',
    '  border: none;',
    '  border-radius: 8px;',
    '  padding: 8px 6px;',
    '  font: 700 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;',
    '  cursor: pointer;',
    '  white-space: nowrap;',
    '}',
    '.' + PREFIX + 'btn-talk { background: #047857; color: #ffffff; flex: 1.6 1 0; }',
    '.' + PREFIX + 'btn-recording { background: #dc2626; color: #ffffff; flex: 1.6 1 0; }',
    '.' + PREFIX + 'btn-type { background: #e5e7eb; color: #111827; flex: 0.7 1 0; }',
    '.' + PREFIX + 'btn-primary { background: #1d4ed8; color: #ffffff; }',
    '.' + PREFIX + 'btn-amber { background: #f59e0b; color: #111827; }',
    '.' + PREFIX + 'btn-neutral { background: #e5e7eb; color: #111827; }',
    '.' + PREFIX + 'btn-danger { background: #fee2e2; color: #991b1b; }',
    '.' + PREFIX + 'status {',
    '  font-size: 12px;',
    '  color: #065f46;',
    '  min-height: 15px;',
    '  font-weight: 600;',
    '  margin-top: 2px;',
    '}',
    '.' + PREFIX + 'list-wrap {',
    '  display: none;',
    '  margin-top: 6px;',
    '  border-top: 1px solid #e5e7eb;',
    '  padding-top: 6px;',
    '}',
    '.' + PREFIX + 'list-wrap.open { display: block; }',
    '.' + PREFIX + 'list { list-style: none; padding: 0; margin: 0; }',
    '.' + PREFIX + 'group-head {',
    '  font-size: 11px;',
    '  font-weight: 700;',
    '  color: #1d4ed8;',
    '  margin: 6px 0 3px;',
    '}',
    '.' + PREFIX + 'item {',
    '  border: 1px solid #e5e7eb;',
    '  border-radius: 7px;',
    '  padding: 6px 8px;',
    '  margin-bottom: 4px;',
    '  font-size: 12px;',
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
  fab.setAttribute('aria-label', 'Open Review Notes');
  fab.innerHTML = '<span aria-hidden="true">&#127908;</span><span>Review</span><span class="' + PREFIX + 'badge" id="' + PREFIX + 'badge">0</span>';

  var panel = document.createElement('div');
  panel.className = PREFIX + 'panel';
  panel.id = PREFIX + 'panel';

  panel.innerHTML = [
    '<div class="' + PREFIX + 'dragbar" id="' + PREFIX + 'dragbar">',
    '  <span class="' + PREFIX + 'grip"><span class="' + PREFIX + 'grip-pill"></span><span>Drag to move</span></span>',
    '  <button type="button" class="' + PREFIX + 'close" id="' + PREFIX + 'close">Close</button>',
    '</div>',
    '<div class="' + PREFIX + 'body">',
    '  <div class="' + PREFIX + 'context" id="' + PREFIX + 'context"></div>',
    '  <textarea class="' + PREFIX + 'textarea" id="' + PREFIX + 'text" readonly placeholder="Tap Talk to dictate without keyboard, or Type to edit..."></textarea>',
    '  <div class="' + PREFIX + 'row">',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-talk" id="' + PREFIX + 'talk">Talk</button>',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-type" id="' + PREFIX + 'type">Type</button>',
    '  </div>',
    '  <div class="' + PREFIX + 'row">',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-primary" id="' + PREFIX + 'save">Save</button>',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-amber" id="' + PREFIX + 'copy-all">Copy Page / All</button>',
    '  </div>',
    '  <div class="' + PREFIX + 'row">',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-neutral" id="' + PREFIX + 'toggle-list">Notes (0)</button>',
    '    <button type="button" class="' + PREFIX + 'btn ' + PREFIX + 'btn-danger" id="' + PREFIX + 'clear-all">Clear All</button>',
    '  </div>',
    '  <div class="' + PREFIX + 'status" id="' + PREFIX + 'status"></div>',
    '  <div class="' + PREFIX + 'list-wrap" id="' + PREFIX + 'list-wrap">',
    '    <ul class="' + PREFIX + 'list" id="' + PREFIX + 'list"></ul>',
    '  </div>',
    '</div>'
  ].join('\n');

  root.appendChild(fab);
  root.appendChild(panel);

  function mount() {
    document.body.appendChild(root);

    var badge = document.getElementById(PREFIX + 'badge');
    var dragbar = document.getElementById(PREFIX + 'dragbar');
    var closeBtn = document.getElementById(PREFIX + 'close');
    var contextEl = document.getElementById(PREFIX + 'context');
    var textArea = document.getElementById(PREFIX + 'text');
    var talkBtn = document.getElementById(PREFIX + 'talk');
    var typeBtn = document.getElementById(PREFIX + 'type');
    var saveBtn = document.getElementById(PREFIX + 'save');
    var copyAllBtn = document.getElementById(PREFIX + 'copy-all');
    var toggleListBtn = document.getElementById(PREFIX + 'toggle-list');
    var clearAllBtn = document.getElementById(PREFIX + 'clear-all');
    var statusEl = document.getElementById(PREFIX + 'status');
    var listWrap = document.getElementById(PREFIX + 'list-wrap');
    var listEl = document.getElementById(PREFIX + 'list');

    var currentCtx = getContext();
    var savedTopPx = null;

    var SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
    var recognition = null;
    var isListening = false;
    var committedText = '';
    var restartTimer = null;
    var fatalSpeechError = false;
    var isManualTyping = false;

    function setStatus(msg) {
      statusEl.textContent = msg;
    }

    function setManualTyping(enabled, shouldFocus) {
      isManualTyping = !!enabled;
      if (isManualTyping) {
        stopListening(true);
        textArea.removeAttribute('readonly');
        textArea.classList.add('editable');
        typeBtn.textContent = 'Lock';
        if (shouldFocus) {
          textArea.focus();
        }
      } else {
        textArea.setAttribute('readonly', 'readonly');
        textArea.classList.remove('editable');
        textArea.blur();
        typeBtn.textContent = 'Type';
      }
    }

    function updateTalkUi() {
      if (isListening) {
        talkBtn.textContent = 'Stop';
        talkBtn.classList.remove(PREFIX + 'btn-talk');
        talkBtn.classList.add(PREFIX + 'btn-recording');
      } else {
        talkBtn.textContent = 'Talk';
        talkBtn.classList.remove(PREFIX + 'btn-recording');
        talkBtn.classList.add(PREFIX + 'btn-talk');
      }
    }

    function joinText(a, b) {
      var left = String(a || '').trim();
      var right = String(b || '').trim();
      if (!left) return right;
      if (!right) return left;
      return left + ' ' + right;
    }

    function clearRestartTimer() {
      if (restartTimer !== null) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
    }

    function initRecognition() {
      if (!SpeechRecognitionCtor || recognition) return;
      try {
        recognition = new SpeechRecognitionCtor();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-GB';
      } catch (e) {
        recognition = null;
        return;
      }

      recognition.onresult = function (event) {
        var sessionFinal = '';
        var interim = '';
        for (var i = 0; i < event.results.length; i++) {
          var transcript = event.results[i][0] ? event.results[i][0].transcript : '';
          if (event.results[i].isFinal) {
            sessionFinal += transcript + ' ';
          } else {
            interim += transcript;
          }
        }
        var combined = joinText(committedText, joinText(sessionFinal, interim));
        textArea.value = combined;
        textArea.scrollTop = textArea.scrollHeight;
      };

      recognition.onerror = function (event) {
        var err = event && event.error ? String(event.error) : '';
        if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
          fatalSpeechError = true;
          isListening = false;
          clearRestartTimer();
          updateTalkUi();
          setStatus('Microphone blocked. Tap Type to use the keyboard.');
        }
      };

      recognition.onend = function () {
        if (isListening && !fatalSpeechError) {
          // Commit current text before restarting so pauses never drop or duplicate words
          committedText = textArea.value.trim();
          clearRestartTimer();
          restartTimer = setTimeout(function () {
            if (!isListening || fatalSpeechError) return;
            try {
              recognition.start();
            } catch (e) {
              // Retry once after short delay if engine is still releasing audio session
              restartTimer = setTimeout(function () {
                if (!isListening || fatalSpeechError) return;
                try {
                  recognition.start();
                } catch (err2) {
                  isListening = false;
                  updateTalkUi();
                  setStatus('Voice stopped. Tap Talk to resume.');
                }
              }, 350);
            }
          }, 120);
        } else {
          updateTalkUi();
        }
      };
    }

    function startListening() {
      if (!SpeechRecognitionCtor) {
        setStatus('Voice dictation unavailable in this viewer. Tap Type to use the keyboard.');
        return;
      }
      initRecognition();
      if (!recognition) {
        setStatus('Voice dictation unavailable in this viewer. Tap Type to use the keyboard.');
        return;
      }
      if (isManualTyping) {
        setManualTyping(false, false);
      }
      fatalSpeechError = false;
      committedText = textArea.value.trim();
      isListening = true;
      updateTalkUi();
      setStatus('Listening. Tap Stop when done.');
      try {
        recognition.start();
      } catch (e) {
        // Ignore invalid-state error if already starting
      }
    }

    function stopListening(silent) {
      isListening = false;
      clearRestartTimer();
      committedText = textArea.value.trim();
      if (recognition) {
        try {
          recognition.stop();
        } catch (e) {
          // Ignore stop errors when idle
        }
      }
      updateTalkUi();
      if (!silent) {
        setStatus('Stopped listening.');
      }
    }

    function clampTop(topPx) {
      var rect = panel.getBoundingClientRect();
      var minTop = 8;
      var maxTop = Math.max(minTop, window.innerHeight - rect.height - 8);
      return Math.min(maxTop, Math.max(minTop, topPx));
    }

    // Touch and mouse vertical dragging
    var dragging = false;
    var startY = 0;
    var startTop = 0;

    function startDrag(clientY) {
      var rect = panel.getBoundingClientRect();
      dragging = true;
      startY = clientY;
      startTop = rect.top;
      panel.style.bottom = 'auto';
      panel.style.top = startTop + 'px';
    }

    function moveDrag(clientY) {
      if (!dragging) return;
      var nextTop = clampTop(startTop + (clientY - startY));
      panel.style.top = nextTop + 'px';
      savedTopPx = nextTop;
    }

    function endDrag() {
      dragging = false;
    }

    dragbar.addEventListener('touchstart', function (e) {
      if (e.target === closeBtn) return;
      if (e.touches && e.touches.length) {
        startDrag(e.touches[0].clientY);
      }
    }, { passive: true });

    dragbar.addEventListener('touchmove', function (e) {
      if (!dragging) return;
      if (e.touches && e.touches.length) {
        e.preventDefault();
        moveDrag(e.touches[0].clientY);
      }
    }, { passive: false });

    dragbar.addEventListener('touchend', endDrag);
    dragbar.addEventListener('touchcancel', endDrag);

    dragbar.addEventListener('mousedown', function (e) {
      if (e.target === closeBtn) return;
      startDrag(e.clientY);
    });
    window.addEventListener('mousemove', function (e) {
      if (dragging) moveDrag(e.clientY);
    });
    window.addEventListener('mouseup', endDrag);

    function renderList() {
      var notes = loadNotes();
      badge.textContent = String(notes.length);
      toggleListBtn.textContent = 'Notes (' + notes.length + ')';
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

    function openPanel() {
      currentCtx = getContext();
      contextEl.textContent = [
        currentCtx.app,
        currentCtx.screen,
        currentCtx.locationId,
        currentCtx.theme
      ].join(' | ');
      setStatus('');
      setManualTyping(false, false);
      renderList();
      panel.classList.add('open');
      if (savedTopPx !== null) {
        panel.style.bottom = 'auto';
        panel.style.top = clampTop(savedTopPx) + 'px';
      }
    }

    function closePanel() {
      stopListening(true);
      setManualTyping(false, false);
      panel.classList.remove('open');
    }

    fab.addEventListener('click', openPanel);
    closeBtn.addEventListener('click', closePanel);

    talkBtn.addEventListener('click', function () {
      if (isListening) {
        stopListening(false);
      } else {
        startListening();
      }
    });

    typeBtn.addEventListener('click', function () {
      if (isManualTyping) {
        setManualTyping(false, false);
        setStatus('Keyboard locked.');
      } else {
        setManualTyping(true, true);
        setStatus('Keyboard unlocked.');
      }
    });

    toggleListBtn.addEventListener('click', function () {
      listWrap.classList.toggle('open');
      if (savedTopPx !== null) {
        panel.style.top = clampTop(savedTopPx) + 'px';
      }
    });

    saveBtn.addEventListener('click', function () {
      stopListening(true);
      var comment = textArea.value.trim();
      if (!comment) {
        setStatus('Tap Talk to dictate a note first.');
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
      committedText = '';
      setManualTyping(false, false);
      setStatus('Saved under ' + fresh.screen + '.');
      renderList();
    });

    copyAllBtn.addEventListener('click', function () {
      var text = formatNotes(loadNotes());
      if (!text) {
        setStatus('No notes to copy yet.');
        return;
      }
      copyText(text, function (ok) {
        setStatus(ok ? 'Copied all notes.' : 'Copy failed. Select lines manually.');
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
