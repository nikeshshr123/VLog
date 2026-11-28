/* Admin conveniences. Every form still works with this file missing. */
(function () {
  'use strict';
  var token = (document.querySelector('meta[name=csrf]') || {}).content || '';
  var $ = function (s, r) { return (r || document).querySelector(s); };

  // Ask before anything that cannot be undone.
  document.addEventListener('submit', function (e) {
    var msg = e.target.getAttribute && e.target.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) e.preventDefault();
  });

  // Warn before leaving a form with unsaved words in it.
  var guarded = $('form[data-dirty-guard]'), dirty = false;
  if (guarded) {
    guarded.addEventListener('input', function () { dirty = true; });
    guarded.addEventListener('submit', function () { dirty = false; });
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  }

  document.querySelectorAll('[data-out]').forEach(function (el) {
    el.addEventListener('input', function () { $('#' + el.dataset.out).textContent = el.value; });
  });
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var done = function () { var t = b.textContent; b.textContent = 'Copied'; setTimeout(function () { b.textContent = t; }, 1400); };
      if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, function () { window.prompt('Copy this:', b.dataset.copy); });
      else window.prompt('Copy this:', b.dataset.copy);
    });
  });

  // ----- the writing desk -----
  var areas = [].slice.call(document.querySelectorAll('textarea[data-md-area]'));
  if (!areas.length) return;
  var body = areas[0];
  var count = $('#count'), preview = $('#preview'), toggle = $('#toggle-preview'), file = $('#inline-file');

  function words() {
    var n = (body.value.trim().match(/\S+/g) || []).length;
    count.textContent = n + (n === 1 ? ' word' : ' words') + (n > 210 ? ', about ' + Math.round(n / 210) + ' min to read' : '');
  }
  areas.forEach(function (a) { a.addEventListener('input', words); a.addEventListener('focus', function () { body = a; words(); }); });
  words();

  // English and Nepali sit side by side as two panes; only one shows at a time.
  var tabs = document.querySelectorAll('.langtabs button');
  function showPane(code) {
    if (toggle.getAttribute('aria-pressed') === 'true') toggle.click();
    document.querySelectorAll('.pane').forEach(function (p) { p.hidden = p.dataset.pane !== code; });
    tabs.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.pane === code)); });
    body = areas.filter(function (a) { return a.dataset.pane === code; })[0] || areas[0];
    words();
  }
  tabs.forEach(function (b) { b.addEventListener('click', function () { showPane(b.dataset.pane); }); });
  showPane(areas[0].value.trim() === '' && areas[1] && areas[1].value.trim() !== '' ? 'ne' : 'en');

  function wrapSel(before, after, placeholder) {
    var s = body.selectionStart, e = body.selectionEnd, sel = body.value.slice(s, e) || placeholder;
    body.setRangeText(before + sel + after, s, e, 'end');
    body.focus(); body.setSelectionRange(s + before.length, s + before.length + sel.length);
    body.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function linePrefix(prefix, placeholder) {
    var s = body.selectionStart, start = body.value.lastIndexOf('\n', s - 1) + 1;
    var lead = start > 0 && body.value[start - 2] !== '\n' && body.value.slice(start, s).trim() === '' ? '\n' : '';
    if (body.selectionStart === body.selectionEnd && body.value.slice(start, s).trim() === '') wrapSel(lead + prefix, '', placeholder);
    else { body.setRangeText(prefix, start, start, 'end'); body.dispatchEvent(new Event('input', { bubbles: true })); body.focus(); }
  }
  function insert(text) {
    body.setRangeText(text, body.selectionStart, body.selectionEnd, 'end');
    body.focus(); body.dispatchEvent(new Event('input', { bubbles: true }));
  }
  var actions = {
    bold: function () { wrapSel('**', '**', 'bold words'); },
    italic: function () { wrapSel('*', '*', 'italic words'); },
    h2: function () { linePrefix('## ', 'Heading'); },
    quote: function () { linePrefix('> ', 'A line worth setting apart.'); },
    rule: function () { insert('\n\n---\n\n'); },
    link: function () { var u = window.prompt('Address to link to', 'https://'); if (u) wrapSel('[', '](' + u + ')', 'link words'); },
    image: function () { file.click(); }
  };
  document.querySelectorAll('[data-md]').forEach(function (b) { b.addEventListener('click', function () { actions[b.dataset.md](); }); });
  areas.forEach(function (area) {
  area.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    var k = e.key.toLowerCase();
    if (k === 'b') { e.preventDefault(); actions.bold(); }
    if (k === 'i') { e.preventDefault(); actions.italic(); }
    if (k === 's') { e.preventDefault(); var btn = $('button[name=action][value=save]'); if (btn) btn.click(); }
  });
  });

  function uploadInline(f) {
    if (!f) return;
    var fd = new FormData(); fd.append('file', f); fd.append('_csrf', token);
    count.textContent = 'Uploading ' + f.name + '��';
    fetch('/admin/media/upload.json', { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Upload failed.'); return j; }); })
      .then(function (j) { insert('\n\n![' + j.name.replace(/[\[\]]/g, '') + '](' + j.url + ')\n\n'); words(); })
      .catch(function (err) { count.textContent = err.message; });
  }
  file.addEventListener('change', function () { uploadInline(file.files[0]); file.value = ''; });
  areas.forEach(function (area) {
  area.addEventListener('paste', function (e) {
    var items = (e.clipboardData && e.clipboardData.files) || [];
    if (items.length && /^image\//.test(items[0].type)) { e.preventDefault(); uploadInline(items[0]); }
  });
  area.addEventListener('dragover', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault(); });
  area.addEventListener('drop', function (e) {
    var f = e.dataTransfer && e.dataTransfer.files[0];
    if (f && /^image\//.test(f.type)) { e.preventDefault(); uploadInline(f); }
  });
  });

  toggle.addEventListener('click', function () {
    var on = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed', String(on)); toggle.textContent = on ? 'Keep writing' : 'Preview';
    body.hidden = on; preview.hidden = !on;
    if (!on) { body.focus(); return; }
    preview.textContent = 'Setting the type��';
    var kind = ($('input[name=kind]:checked') || {}).value || 'essay';
    preview.className = 'preview kind-' + kind;
    fetch('/admin/preview.json', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: JSON.stringify({ body: body.value, kind: kind }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j.error) preview.textContent = j.error; else preview.innerHTML = j.html || '<p><em>Nothing written yet.</em></p>'; })
      .catch(function () { preview.textContent = 'The preview could not load. Check your connection.'; });
  });

  // The date box speaks your local time; the server is sent an exact moment.
  var when = $('#when'), iso = $('#when-iso');
  if (when) {
    if (when.dataset.iso) {
      var d = new Date(when.dataset.iso), pad = function (n) { return String(n).padStart(2, '0'); };
      when.value = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    var first = when.value;
    when.form.addEventListener('submit', function () {
      iso.value = when.value && when.value !== first ? new Date(when.value).toISOString() : '';
    });
  }
})();
