const SHEET_ID = 'HERE-ID';






const SHEET_NAME = 'Images';
const STATS_SHEET_NAME = 'Stats';
const CACHE_KEY = 'BAYLAK_IMAGES_MAP_V1';
const SOCIAL_CACHE_KEY = 'BAYLAK_SOCIAL_LINKS_V1';
const SOCIAL_URL = 'https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/mysocial.txt';
const ADMIN_HASH_PROP = 'BAYLAK_ADMIN_HASH';
const CLAIMED_PREFIX = 'BAYLAK_CLAIMED_';
const CHALLENGE_PREFIX = 'BAYLAK_CH_';

function randHex_(bytesLen) {
  const len = bytesLen || 32;
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < len * 2; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function getServiceUrl_(e) {
  const fromApp = ScriptApp.getService().getUrl();
  if (fromApp) return fromApp;
  if (e && e.parameter && e.parameter._url) return String(e.parameter._url);
  return '';
}

function deploymentKey_(e) {
  const url = getServiceUrl_(e);
  const match = url.match(/\/s\/([^\/]+)\/exec/);
  const id = match ? match[1] : (url || 'default');
  return CLAIMED_PREFIX + id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(-60);
}

function isClaimedFor_(e) {
  const props = PropertiesService.getScriptProperties();
  return props.getProperty(deploymentKey_(e)) === '1';
}

function sameHash_(a, b) {
  a = String(a || '').trim();
  b = String(b || '').trim();
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function mustAdmin_(hash) {
  const expected = (PropertiesService.getScriptProperties().getProperty(ADMIN_HASH_PROP) || '').trim();
  if (!expected || !sameHash_(hash, expected)) throw new Error('Not found');
}

function ensureSheet_(name, headers, sampleRow) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.appendRow(headers);
    if (sampleRow) sh.appendRow(sampleRow);
    sh.setFrozenRows(1);
  }
  return sh;
}

function sheet_() {
  return ensureSheet_(
    SHEET_NAME,
    ['key', 'url_or_id', 'type', 'notes'],
    ['wave', 'https://media.giphy.com/media/hvRJCLFzcasrR4ia7z/giphy.gif', 'url', 'Example']
  );
}

function statsSheet_() {
  return ensureSheet_(STATS_SHEET_NAME, ['key', 'views'], null);
}

function ensureSheets_() {
  sheet_();
  statsSheet_();
}

function getViewsMap_() {
  const sh = statsSheet_();
  const lastRow = sh.getLastRow();
  const map = {};
  if (lastRow < 2) return map;
  const rows = sh.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) {
    const k = cleanKey_(rows[i][0]);
    if (!k) continue;
    map[k] = Number(rows[i][1]) || 0;
  }
  return map;
}

function bumpView_(key) {
  const k = cleanKey_(key);
  if (!k) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return;
  try {
    const sh = statsSheet_();
    const lastRow = sh.getLastRow();
    if (lastRow >= 2) {
      const keys = sh.getRange(2, 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < keys.length; i++) {
        if (cleanKey_(keys[i][0]) === k) {
          const cell = sh.getRange(i + 2, 2);
          const next = (Number(cell.getValue()) || 0) + 1;
          cell.setValue(next);
          return;
        }
      }
    }
    sh.appendRow([k, 1]);
  } catch (err) {
  } finally {
    lock.releaseLock();
  }
}

function cleanKey_(k) {
  k = String(k || '').trim().toLowerCase();
  return k.endsWith('.gif') ? k.slice(0, -4) : k;
}

function clearCache_() {
  CacheService.getScriptCache().remove(CACHE_KEY);
}

function normalizeUrl_(u) {
  u = String(u || '').trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  return 'https://' + u.replace(/^\/+/, '');
}

function parseSocialText_(text) {
  const out = {};
  const lines = String(text || '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim().toLowerCase();
    const v = normalizeUrl_(line.slice(eq + 1).trim());
    if (k && v) out[k] = v;
  }
  return out;
}

function getSocialLinks_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(SOCIAL_CACHE_KEY);
  if (hit) {
    try { return JSON.parse(hit); } catch (e) {}
  }
  try {
    const resp = UrlFetchApp.fetch(SOCIAL_URL, { muteHttpExceptions: true, deadline: 6 });
    if (resp.getResponseCode() === 200) {
      const parsed = parseSocialText_(resp.getContentText('UTF-8'));
      cache.put(SOCIAL_CACHE_KEY, JSON.stringify(parsed), 1800);
      return parsed;
    }
  } catch (e) {}
  return {};
}

function imagesMap_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(CACHE_KEY);
  if (hit) return JSON.parse(hit);

  const rows = sheet_().getDataRange().getValues().slice(1);
  const map = {};
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const k = cleanKey_(r[0]);
    const target = String(r[1] || '').trim();
    if (!k || !target) continue;
    map[k] = {
      target: target,
      type: String(r[2] || 'url').trim().toLowerCase()
    };
  }
  cache.put(CACHE_KEY, JSON.stringify(map), 3600);
  return map;
}

function upsertSheetRow_(k, target, type, notes, rowIndex) {
  const sh = sheet_();
  const lastRow = sh.getLastRow();
  const idx = Number(rowIndex);

  if (!isNaN(idx) && idx >= 2 && idx <= lastRow) {
    sh.getRange(idx, 1, 1, 4).setValues([[k, target, type, notes]]);
    SpreadsheetApp.flush();
    clearCache_();
    return 'OK_UPDATED';
  }

  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (cleanKey_(data[i][0]) === k) {
      sh.getRange(i + 1, 1, 1, 4).setValues([[k, target, type, notes]]);
      SpreadsheetApp.flush();
      clearCache_();
      return 'OK_UPDATED';
    }
  }
  sh.appendRow([k, target, type, notes]);
  SpreadsheetApp.flush();
  clearCache_();
  return 'OK_ADDED';
}

function createRegisterChallenge(deployKey) {
  const props = PropertiesService.getScriptProperties();
  const key = String(deployKey || '').trim();
  if (!key || props.getProperty(key) === '1') {
    throw new Error('ALREADY_CLAIMED');
  }
  const a = Math.floor(Math.random() * 15) + 2;
  const b = Math.floor(Math.random() * 15) + 2;
  const cid = randHex_(10);
  CacheService.getScriptCache().put(CHALLENGE_PREFIX + cid, JSON.stringify({ ans: a + b, key: key }), 300);
  return { cid: cid, question: a + ' + ' + b + ' = ?' };
}

function registerFirstAdmin(cid, answer, baseUrl) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) throw new Error('BUSY');
  try {
    const cache = CacheService.getScriptCache();
    const raw = cache.get(CHALLENGE_PREFIX + String(cid || '').trim());
    if (!raw) throw new Error('EXPIRED');
    const data = JSON.parse(raw);

    const props = PropertiesService.getScriptProperties();
    if (props.getProperty(data.key) === '1') {
      throw new Error('ALREADY_CLAIMED');
    }

    const num = Number(String(answer || '').trim());
    if (!Number.isFinite(num) || num !== data.ans) {
      throw new Error('WRONG_ANSWER');
    }

    cache.remove(CHALLENGE_PREFIX + String(cid || '').trim());
    const hash = randHex_(32);
    props.setProperty(ADMIN_HASH_PROP, hash);
    props.setProperty(data.key, '1');
    ensureSheets_();

    const cleanBase = String(baseUrl || ScriptApp.getService().getUrl() || '').trim();
    return {
      hash: hash,
      url: cleanBase ? (cleanBase + '?admin=' + hash) : ('?admin=' + hash)
    };
  } finally {
    lock.releaseLock();
  }
}

function adminVerify(hash) {
  mustAdmin_(hash);
  return true;
}

function adminList(hash) {
  mustAdmin_(hash);
  const viewsMap = getViewsMap_();
  return sheet_().getDataRange().getValues().slice(1).map(function (r, idx) {
    const key = String(r[0] || '');
    const k = cleanKey_(key);
    return {
      rowIndex: idx + 2,
      key: key,
      urlOrId: String(r[1] || ''),
      type: String(r[2] || 'url'),
      notes: String(r[3] || ''),
      views: viewsMap[k] || 0
    };
  });
}

function adminSave(hash, row) {
  mustAdmin_(hash);
  const k = cleanKey_(row.key);
  const target = String(row.urlOrId || '').trim();
  const type = String(row.type || 'url').trim().toLowerCase();
  const notes = String(row.notes || '').trim();
  const rowIndex = row.rowIndex;
  if (!k || !target) throw new Error('MISSING_FIELDS');
  return upsertSheetRow_(k, target, type, notes, rowIndex);
}

function adminDelete(hash, target) {
  mustAdmin_(hash);
  const sh = sheet_();
  const lastRow = sh.getLastRow();
  if (lastRow < 2) throw new Error('NOT_FOUND');

  const rowIndex = (target && typeof target === 'object')
    ? Number(target.rowIndex)
    : (/^\d+$/.test(String(target || '').trim()) ? Number(target) : NaN);

  const rawKey = (target && typeof target === 'object')
    ? target.key
    : (isNaN(rowIndex) ? target : '');

  const k = cleanKey_(rawKey);

  if (!isNaN(rowIndex) && rowIndex >= 2 && rowIndex <= lastRow) {
    const currentKey = cleanKey_(sh.getRange(rowIndex, 1).getValue());
    if (!k || currentKey === k) {
      sh.deleteRow(rowIndex);
      SpreadsheetApp.flush();
      clearCache_();
      return 'OK_DELETED';
    }
  }

  if (!k) throw new Error('NOT_FOUND');

  const data = sh.getDataRange().getValues();
  let deleted = false;
  for (let i = data.length - 1; i >= 1; i--) {
    if (cleanKey_(data[i][0]) === k) {
      sh.deleteRow(i + 1);
      deleted = true;
    }
  }
  if (!deleted) throw new Error('NOT_FOUND');
  SpreadsheetApp.flush();
  clearCache_();
  return 'OK_DELETED';
}

function adminClearCache(hash) {
  mustAdmin_(hash);
  clearCache_();
  CacheService.getScriptCache().remove(SOCIAL_CACHE_KEY);
  return 'OK_CACHE';
}

function adminRotate(hash) {
  mustAdmin_(hash);
  const next = randHex_(32);
  PropertiesService.getScriptProperties().setProperty(ADMIN_HASH_PROP, next);
  return next;
}

function renderImgHtml_(dataUri, key) {
  return HtmlService.createHtmlOutput(
    '<meta name="referrer" content="no-referrer">' +
    '<style>html,body{height:100%;width:100%;margin:0;background:transparent;overflow:hidden}' +
    'body{display:flex;align-items:center;justify-content:center}' +
    'img{max-width:100%;max-height:100%;height:auto;display:block}</style>' +
    '<img src="' + dataUri + '" alt="' + String(key || '').replace(/"/g, '&quot;') + '">'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const baseUrl = getServiceUrl_(e);

  if ('admin' in p) {
    const expected = (PropertiesService.getScriptProperties().getProperty(ADMIN_HASH_PROP) || '').trim();
    if (!expected || !sameHash_(p.admin, expected)) {
      return ContentService.createTextOutput('Not found');
    }
    ensureSheets_();
    return HtmlService.createHtmlOutput(adminHtml_(String(p.admin).trim(), baseUrl, getSocialLinks_()))
      .setTitle('Panel admin GitHub README Emoji Map')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  if (p.ping === '1') return ContentService.createTextOutput('OK');

  if (!p.img && Object.keys(p).length === 0) {
    const claimed = isClaimedFor_(e);
    if (!claimed) {
      return HtmlService.createHtmlOutput(registerHtml_(deploymentKey_(e), baseUrl))
        .setTitle('Panel admin GitHub README Emoji Map - Register')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
    return HtmlService.createHtmlOutput(autoLoginHtml_(baseUrl))
      .setTitle('Panel admin GitHub README Emoji Map')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  const k = cleanKey_(p.img);
  const entry = k && imagesMap_()[k];
  if (!entry) return ContentService.createTextOutput('Not found');

  bumpView_(k);

  const url = entry.type === 'drive'
    ? 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(entry.target)
    : entry.target;

  const imgCacheKey = 'BAYLAK_IMG_B64_' + k;
  const cache = CacheService.getScriptCache();
  const cachedDataUri = cache.get(imgCacheKey);
  if (cachedDataUri) {
    return renderImgHtml_(cachedDataUri, k);
  }

  try {
    const resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, deadline: 10 });
    if (resp.getResponseCode() === 200) {
      const blob = resp.getBlob();
      const bytes = blob.getBytes();
      const rawCt = String(blob.getContentType() || 'image/png').toLowerCase();
      const isImg = rawCt.indexOf('image/') === 0 || /\.(png|jpe?g|gif|webp|svg|ico)(\?|$)/i.test(url);

      if (bytes.length > 0 && isImg) {
        const mime = rawCt.indexOf('image/') === 0 ? rawCt.split(';')[0] : 'image/gif';
        const dataUri = 'data:' + mime + ';base64,' + Utilities.base64Encode(bytes);
        if (bytes.length < 70000) {
          try { cache.put(imgCacheKey, dataUri, 900); } catch (eCache) {}
        }
        return renderImgHtml_(dataUri, k);
      }
    }
  } catch (err) {}

  return HtmlService.createHtmlOutput(
    '<meta name="referrer" content="no-referrer">' +
    '<style>html,body{height:100%;margin:0;background:#0b1120;color:#e2e8f0;font-family:system-ui;display:flex;align-items:center;justify-content:center}</style>' +
    '<div style="text-align:center;padding:24px"><p>Could not proxy image directly.</p>' +
    '<a target="_blank" rel="noopener" href="' + url + '" style="color:#60a5fa">Open image</a></div>'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function autoLoginHtml_(baseUrl) {
  const safeBase = JSON.stringify(baseUrl || '');
  return [
    '<!doctype html><html lang="en" dir="ltr"><meta charset="utf-8"><style>',
    'body{font-family:system-ui;max-width:520px;margin:60px auto;padding:0 16px;background:#0b1120;color:#e2e8f0}',
    '.box{background:#111827;border:1px solid #1f2937;padding:22px;border-radius:16px}',
    'input,button{width:100%;box-sizing:border-box;padding:11px;border-radius:10px;margin:8px 0;font-size:14px}',
    'input{background:#0b1120;color:#fff;border:1px solid #334155}',
    'button{background:#2563eb;color:#fff;border:none;cursor:pointer;font-weight:600}',
    '#msg{color:#38bdf8;font-size:13px}',
    '</style><div class="box">',
    '  <h3 style="margin-top:0">Checking session...</h3>',
    '  <div id="msg"></div>',
    '  <div id="manual" style="display:none">',
    '    <input id="hInput" placeholder="Enter admin hash (or open ?admin=...)">',
    '    <button onclick="manualGo()">Sign in & save</button>',
    '  </div>',
    '</div><script>',
    'var BASE = ' + safeBase + ';',
    'var STORAGE_KEY = "BAYLAK_ADMIN_HASH_V1";',
    'function readSavedHash(){',
    '  try { var v = localStorage.getItem(STORAGE_KEY); if (v) return v; } catch (e) {}',
    '  var m = document.cookie.match(/(?:^|; )BAYLAK_ADMIN_HASH_V1=([^;]+)/);',
    '  return m ? decodeURIComponent(m[1]) : "";',
    '}',
    'function saveHash(h){',
    '  try { localStorage.setItem(STORAGE_KEY, h); } catch (e) {}',
    '  try { document.cookie = "BAYLAK_ADMIN_HASH_V1=" + encodeURIComponent(h) + "; max-age=2592000; path=/; SameSite=None; Secure"; } catch (e) {}',
    '}',
    'function goAdmin(h){',
    '  var target = (BASE ? BASE : location.href.split("?")[0]) + "?admin=" + encodeURIComponent(h);',
    '  try { window.top.location.href = target; return; } catch (e) {}',
    '  location.href = target;',
    '}',
    'function manualGo(){',
    '  var h = document.getElementById("hInput").value.trim();',
    '  if (!h) return;',
    '  google.script.run.withSuccessHandler(function(){ saveHash(h); goAdmin(h); })',
    '    .withFailureHandler(function(){ document.getElementById("msg").textContent = "Not found"; })',
    '    .adminVerify(h);',
    '}',
    'var saved = readSavedHash();',
    'if (saved) {',
    '  google.script.run.withSuccessHandler(function(){ goAdmin(saved); })',
    '    .withFailureHandler(function(){ document.getElementById("manual").style.display = "block"; document.getElementById("msg").textContent = "Not found"; })',
    '    .adminVerify(saved);',
    '} else {',
    '  document.getElementById("manual").style.display = "block";',
    '  document.getElementById("msg").textContent = "Not found";',
    '}',
    '</script>'
  ].join('\n');
}

function registerHtml_(deployKey, baseUrl) {
  const html = [
    '<!doctype html><html lang="en" dir="ltr"><meta charset="utf-8"><style>',
    'body{font-family:system-ui;max-width:540px;margin:50px auto;padding:0 16px;background:#0b1120;color:#e2e8f0}',
    '.box{background:#111827;border:1px solid #1f2937;padding:22px;border-radius:16px}',
    '.top{display:flex;justify-content:space-between;align-items:center;gap:8px}',
    'input,button,.btn-link{width:100%;box-sizing:border-box;padding:11px;border-radius:10px;margin:8px 0;font-size:15px;text-align:center;text-decoration:none;display:inline-block}',
    'input{background:#0b1120;color:#fff;border:1px solid #334155;text-align:start}',
    'button{background:linear-gradient(135deg,#2563eb,#4f46e5);color:#fff;border:none;cursor:pointer;font-weight:600}',
    'button.sec{background:#1f2937;border:1px solid #374151;width:auto;padding:8px 12px;font-size:13px}',
    '.btn-link{background:#16a34a;color:#fff;font-weight:600}',
    '.actions{display:flex;gap:8px;flex-wrap:wrap}',
    '.actions>*{flex:1 1 140px}',
    '#q{font-size:20px;font-weight:700;color:#38bdf8}',
    '#err{color:#f87171}',
    '#out{color:#4ade80;word-break:break-all;margin-top:10px}',
    '#urlBox{background:#0b1120;border:1px solid #334155;color:#e2e8f0;font-size:12px;margin-top:8px}',
    '#status{color:#38bdf8;font-size:13px;min-height:18px}',
    '</style><div class="box">',
    '  <div class="top"><h3 id="tTitle" style="margin:0">Admin Registration (One-time)</h3><button class="sec" onclick="toggleLang()">EN / AR</button></div>',
    '  <div id="q">...</div>',
    '  <input id="ans" type="number" placeholder="">',
    '  <button id="tBtn" onclick="go()">Register & Get Link</button>',
    '  <div id="err"></div>',
    '  <div id="out" style="display:none">',
    '    <div id="tSaved">Registered! Save your link:</div>',
    '    <input id="urlBox" readonly onclick="this.select()">',
    '    <div class="actions">',
    '      <button id="tCopy" class="sec" onclick="copyUrl()">Copy Link</button>',
    '      <button id="tTxt" class="sec" onclick="downloadTxt()">Save .txt</button>',
    '      <a id="goLink" class="btn-link" href="#" target="_top" onclick="return goTop(event)">Go to Admin</a>',
    '    </div>',
    '    <div id="status"></div>',
    '  </div>',
    '</div><script>',
    'var KEY = ' + JSON.stringify(deployKey) + ';',
    'var BASE = ' + JSON.stringify(baseUrl || '') + ';',
    'var CID = ""; var FINAL_URL = ""; var FINAL_HASH = ""; var LANG = "en";',
    'var STORAGE_KEY = "BAYLAK_ADMIN_HASH_V1";',
    'var I18N = {',
    '  en: { dir:"ltr", title:"Admin Registration (One-time)", ph:"Enter sum answer", btn:"Register & Get Link", saved:"Registered! Save your link:", copy:"Copy Link", txt:"Save .txt", go:"Go to Admin", copied:"Link copied.", txtOk:"Saved .txt file.", ALREADY_CLAIMED:"Already claimed for this deployment.", BUSY:"Please try again.", EXPIRED:"Challenge expired, refresh.", WRONG_ANSWER:"Incorrect sum." },',
    '  ar: { dir:"rtl", title:"تسجيل الأدمن (مرة واحدة)", ph:"اكتب ناتج الجمع", btn:"تسجيل والحصول على الرابط", saved:"تم التسجيل! احفظ الرابط:", copy:"نسخ الرابط", txt:"حفظ كملف .txt", go:"الانتقال إليه", copied:"تم نسخ الرابط.", txtOk:"تم حفظ الملف النصي.", ALREADY_CLAIMED:"تم التسجيل مسبقًا لهذا الرابط.", BUSY:"حاول مرة أخرى.", EXPIRED:"انتهت صلاحية التحقق، حدّث الصفحة.", WRONG_ANSWER:"ناتج الجمع غير صحيح." }',
    '};',
    'function saveHash(h){',
    '  try { localStorage.setItem(STORAGE_KEY, h); } catch (e) {}',
    '  try { document.cookie = "BAYLAK_ADMIN_HASH_V1=" + encodeURIComponent(h) + "; max-age=2592000; path=/; SameSite=None; Secure"; } catch (e) {}',
    '}',
    'function applyLang(){',
    '  var d = I18N[LANG]; document.documentElement.lang = LANG; document.documentElement.dir = d.dir;',
    '  document.getElementById("tTitle").textContent = d.title;',
    '  document.getElementById("ans").placeholder = d.ph;',
    '  document.getElementById("tBtn").textContent = d.btn;',
    '  document.getElementById("tSaved").textContent = d.saved;',
    '  document.getElementById("tCopy").textContent = d.copy;',
    '  document.getElementById("tTxt").textContent = d.txt;',
    '  document.getElementById("goLink").textContent = d.go;',
    '}',
    'function toggleLang(){ LANG = LANG === "en" ? "ar" : "en"; applyLang(); }',
    'function trErr(code){ return (I18N[LANG] && I18N[LANG][code]) || code; }',
    'function setStatus(t){ document.getElementById("status").textContent = t; }',
    'function goTop(ev){',
    '  if (!FINAL_URL) return false;',
    '  try { window.top.location.href = FINAL_URL; return false; } catch (e) {}',
    '  try { window.open(FINAL_URL, "_top"); return false; } catch (e) {}',
    '  return true;',
    '}',
    'function copyUrl(){',
    '  if (!FINAL_URL) return;',
    '  if (navigator.clipboard && navigator.clipboard.writeText) {',
    '    navigator.clipboard.writeText(FINAL_URL).then(function(){ setStatus(I18N[LANG].copied); }).catch(fallbackCopy);',
    '  } else { fallbackCopy(); }',
    '}',
    'function fallbackCopy(){',
    '  var el = document.getElementById("urlBox"); el.select();',
    '  try { document.execCommand("copy"); setStatus(I18N[LANG].copied); } catch (e) {}',
    '}',
    'function downloadTxt(){',
    '  if (!FINAL_URL) return;',
    '  var content = "Admin URL:\\n" + FINAL_URL + "\\nHash:\\n" + FINAL_HASH + "\\n";',
    '  var blob = new Blob([content], { type: "text/plain;charset=utf-8" });',
    '  var a = document.createElement("a"); var url = URL.createObjectURL(blob);',
    '  a.href = url; a.download = "admin-link.txt";',
    '  document.body.appendChild(a); a.click(); document.body.removeChild(a);',
    '  setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);',
    '  setStatus(I18N[LANG].txtOk);',
    '}',
    'function go(){',
    '  var v = document.getElementById("ans").value;',
    '  google.script.run.withSuccessHandler(function(r){',
    '    document.getElementById("err").textContent = "";',
    '    FINAL_HASH = r.hash || ""; FINAL_URL = r.url;',
    '    if (FINAL_URL.indexOf("http") !== 0 && window.location && window.location.href) {',
    '      FINAL_URL = window.location.href.split("?")[0] + "?admin=" + FINAL_HASH;',
    '    }',
    '    if (FINAL_HASH) saveHash(FINAL_HASH);',
    '    document.getElementById("urlBox").value = FINAL_URL;',
    '    document.getElementById("goLink").href = FINAL_URL;',
    '    document.getElementById("out").style.display = "block";',
    '  }).withFailureHandler(function(e){ document.getElementById("err").textContent = trErr(e.message); })',
    '    .registerFirstAdmin(CID, v, BASE);',
    '}',
    'applyLang();',
    'google.script.run.withSuccessHandler(function(d){ CID = d.cid; document.getElementById("q").textContent = d.question; })',
    '  .withFailureHandler(function(e){ document.getElementById("err").textContent = trErr(e.message); })',
    '  .createRegisterChallenge(KEY);',
    '</script>'
  ];
  return html.join('\n');
}

function adminHtml_(hash, baseUrl, social) {
  const safeH = JSON.stringify(hash);
  const safeBase = JSON.stringify(baseUrl || '');
  const safeSocial = JSON.stringify(social || {});

  const html = [
    '<!doctype html><html lang="en" dir="ltr"><meta charset="utf-8"><style>',
    'body{font-family:system-ui,-apple-system,sans-serif;max-width:1260px;margin:24px auto;padding:0 18px;background:#0b1120;color:#e2e8f0}',
    '.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px}',
    '.brand h2{margin:0;font-size:22px;background:linear-gradient(90deg,#60a5fa,#a78bfa);-webkit-background-clip:text;-webkit-text-fill-color:transparent}',
    '.brand small{color:#94a3b8}',
    '.box{background:#111827;border:1px solid #1f2937;padding:22px;border-radius:16px;margin-bottom:18px;overflow-x:auto}',
    '.form-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}',
    '.edit-badge{display:none;background:#1e3a8a;color:#93c5fd;border:1px solid #3b82f6;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600}',
    '.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}',
    'input,select,button{padding:10px 12px;border-radius:10px;border:1px solid #334155;font-size:14px}',
    'input,select{background:#0b1120;color:#f8fafc;width:100%;box-sizing:border-box;margin:5px 0}',
    'button{background:linear-gradient(135deg,#2563eb,#4f46e5);color:#fff;border:none;cursor:pointer;font-weight:600}',
    'button.sec{background:#1f2937;border:1px solid #374151}',
    'button.warn{background:#d97706}',
    '.form-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}',
    '.form-actions button{flex:1 1 180px}',
    '.btn-link{background:#16a34a;color:#fff;padding:8px 12px;border-radius:9px;text-decoration:none;display:inline-block;margin:4px 4px 0 0;font-size:13px}',
    '.edit{background:#2563eb;padding:7px 12px;font-size:12px;margin-inline-end:6px}',
    '.del{background:#dc2626;padding:7px 12px;font-size:12px}',
    '.copy-img{background:#0f766e;padding:7px 12px;font-size:12px;margin-inline-end:6px}',
    '.copy-menu{position:fixed;z-index:9999;background:#0f172a;border:1px solid #334155;border-radius:12px;padding:6px;box-shadow:0 12px 30px rgba(0,0,0,.55);display:none;min-width:210px}',
    '.copy-menu button{display:block;width:100%;text-align:start;background:transparent;color:#e2e8f0;padding:9px 12px;border-radius:8px;font-size:12px;font-weight:600}',
    '.copy-menu button:hover{background:#1e293b;color:#93c5fd}',
    '.copy-menu small{display:block;color:#94a3b8;font-weight:400;font-size:11px;margin-top:2px}',
    'table{width:100%;min-width:930px;border-collapse:collapse;font-size:13px}',
    'th{color:#94a3b8;font-weight:600;white-space:nowrap}',
    'th,td{border-bottom:1px solid #1f2937;padding:12px 10px;text-align:start;vertical-align:middle}',
    'td.url-col{word-break:break-all;max-width:340px}',
    'td.notes-col{min-width:160px;max-width:260px}',
    '.id-cell,.key-cell,.type-cell,.views-cell,.act-cell{white-space:nowrap}',
    '.id-cell{font-weight:700;color:#93c5fd}',
    '.key-cell{font-weight:600;color:#f8fafc}',
    '.views-cell{font-weight:700;color:#34d399}',
    '@keyframes rgbGlow{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}',
    '.thumb-wrap{width:126px;height:72px;border-radius:10px;overflow:hidden;border:1px solid rgba(148,163,184,.35);background:linear-gradient(120deg,rgba(239,68,68,.22),rgba(34,197,94,.22),rgba(59,130,246,.24),rgba(168,85,247,.22));background-size:260% 260%;animation:rgbGlow 9s ease-in-out infinite;display:flex;align-items:center;justify-content:center;position:relative}',
    '.thumb-wrap::before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 30% 25%,rgba(255,255,255,.12),rgba(15,23,42,.38) 72%);pointer-events:none}',
    '.thumb-wrap img{position:relative;z-index:1;max-width:100%;max-height:100%;object-fit:contain;display:block}',
    '.thumb-err{position:relative;z-index:1;font-size:12px;color:#fecaca;padding:6px;text-align:center;font-weight:600}',
    '.thumb-ok{position:absolute;z-index:2;bottom:4px;right:4px;font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(5,46,22,.9);color:#4ade80;border:1px solid #166534}',
    '.socials{display:flex;flex-wrap:wrap;gap:10px}',
    '.soc-link{display:inline-flex;align-items:center;gap:8px;background:#0b1120;border:1px solid #334155;color:#e2e8f0;text-decoration:none;padding:9px 14px;border-radius:10px;font-size:13px}',
    '.soc-link:hover{border-color:#60a5fa;color:#93c5fd}',
    '.soc-link svg{width:16px;height:16px;flex:0 0 auto;fill:currentColor}',
    '.footer-box{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}',
    '.footer-brand{font-size:14px;font-weight:600;color:#f8fafc}',
    '.footer-support{display:flex;flex-wrap:wrap;gap:10px}',
    '.sup-link{display:inline-flex;align-items:center;gap:7px;background:#0b1120;border:1px solid #334155;color:#93c5fd;text-decoration:none;padding:8px 14px;border-radius:10px;font-size:13px;font-weight:600}',
    '.sup-link:hover{border-color:#60a5fa;color:#eff6ff}',
    '.sup-link.paypal{border-color:#1d4ed8;color:#bfdbfe}',
    '#msg{margin-top:4px;color:#38bdf8;font-size:13px}',
    '#newUrl{margin-top:10px}',
    '</style>',
    '<div class="top">',
    '  <div class="brand"><h2>Panel admin GitHub README Emoji Map</h2><small id="tSub">Manage GitHub README images</small></div>',
    '  <div style="display:flex;gap:8px;flex-wrap:wrap">',
    '    <button id="tReload" class="sec" onclick="load()">Reload</button>',
    '    <button id="tCache" class="sec" onclick="clearCache()">Clear Cache</button>',
    '    <button id="tRot" class="warn" onclick="rotate()">Rotate Hash</button>',
    '    <button id="tLogout" class="sec" onclick="logout()">Logout</button>',
    '    <button class="sec" onclick="toggleLang()">EN / AR</button>',
    '  </div>',
    '</div>',
    '<div class="box"><div id="msg"></div><div id="newUrl"></div></div>',
    '<div class="box" id="formBox">',
    '  <div class="form-head">',
    '    <h3 id="tForm" style="margin:0">Add or Update Image (URL only)</h3>',
    '    <span id="editBadge" class="edit-badge"></span>',
    '  </div>',
    '  <div class="grid2">',
    '    <input id="key" placeholder="">',
    '    <select id="type"><option value="url">url</option><option value="drive">drive</option></select>',
    '  </div>',
    '  <input id="urlOrId" placeholder="">',
    '  <input id="notes" placeholder="">',
    '  <div class="form-actions">',
    '    <button id="tSave" type="button" onclick="save()">Save & Clear Cache</button>',
    '    <button id="tCancelEdit" type="button" class="sec" style="display:none" onclick="cancelEdit()">Cancel Edit</button>',
    '  </div>',
    '</div>',
    '<div class="box">',
    '  <h3 id="tTable" style="margin-top:0">Current Rows</h3>',
    '  <table><thead><tr><th id="thId">ID</th><th id="thPrev">Preview</th><th id="thKey">Key</th><th id="thType">Type</th><th id="thViews">Views</th><th id="thUrl">URL / ID</th><th id="thNotes">Notes</th><th id="thAct">Actions</th></tr></thead><tbody id="tb"></tbody></table>',
    '</div>',
    '<div id="copyMenu" class="copy-menu" role="menu">',
    '  <button type="button" id="mRaw" onclick="pickCopy(\'raw\')"></button>',
    '  <button type="button" id="mReadme" onclick="pickCopy(\'readme\')"></button>',
    '</div>',
    '<div class="box">',
    '  <h3 id="tSoc" style="margin-top:0">Social Links</h3>',
    '  <div id="socials" class="socials"></div>',
    '</div>',
    '<div class="box footer-box">',
    '  <div class="footer-brand">Made By BayLak - egypt</div>',
    '  <div class="footer-support">',
    '    <a id="tCrypto" class="sup-link" target="_blank" rel="noopener" href="https://baylak-egypt.github.io/crypto.html#donate">Crypto Support</a>',
    '    <a id="tPaypal" class="sup-link paypal" target="_blank" rel="noopener" href="https://www.paypal.com/paypalme/mohmmedahmed301">PayPal</a>',
    '  </div>',
    '</div>',
    '<script>',
    '  var H = ' + safeH + '; var BASE = ' + safeBase + '; var SOCIAL = ' + safeSocial + ';',
    '  var STORAGE_KEY = "BAYLAK_ADMIN_HASH_V1";',
    '  var LAST_NEXT_URL = ""; var LAST_NEXT_HASH = ""; var LANG = "en";',
    '  var ROWS_CACHE = []; var EDIT_ROW_INDEX = null;',
    '  var COPY_TARGET = null;',
    '  var ICONS = {',
    '    youtube: "<svg viewBox=\\"0 0 24 24\\"><path d=\\"M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z\\"/></svg>",',
    '    github: "<svg viewBox=\\"0 0 24 24\\"><path d=\\"M12 .5A11.5 11.5 0 0 0 .5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2.2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.6-.3-5.3-1.3-5.3-5.8 0-1.3.5-2.3 1.2-3.2-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.1.8.9 1.2 1.9 1.2 3.2 0 4.5-2.7 5.5-5.3 5.8.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z\\"/></svg>",',
    '    telegram: "<svg viewBox=\\"0 0 24 24\\"><path d=\\"M21.9 4.6 2.8 12c-1.3.5-1.3 1.2-.2 1.6l4.9 1.5 11.3-7.1c.5-.3 1-.1.6.2l-9.2 8.3-.3 5c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.8L23.5 6c.3-1.2-.4-1.8-1.6-1.4z\\"/></svg>",',
    '    tiktok: "<svg viewBox=\\"0 0 24 24\\"><path d=\\"M19.6 6.7a4.8 4.8 0 0 1-3.1-4.5h-3.3v13.2a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.3a6.2 6.2 0 1 0 5.3 6.1V9.8a8.1 8.1 0 0 0 4.8 1.6V8.1c-.6 0-1.2-.5-1.4-1.4z\\"/></svg>",',
    '    instagram: "<svg viewBox=\\"0 0 24 24\\"><path d=\\"M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm0 2A3.8 3.8 0 0 0 4 7.8v8.4A3.8 3.8 0 0 0 7.8 20h8.4a3.8 3.8 0 0 0 3.8-3.8V7.8A3.8 3.8 0 0 0 16.2 4H7.8zm4.2 3.2A4.8 4.8 0 1 1 7.2 12 4.8 4.8 0 0 1 12 7.2zm0 2A2.8 2.8 0 1 0 14.8 12 2.8 2.8 0 0 0 12 9.2zm5.2-3.4a1.1 1.1 0 1 1-1.1 1.1 1.1 1.1 0 0 1 1.1-1.1z\\"/></svg>",',
    '    discord: "<svg viewBox=\\"0 0 24 24\\"><path d=\\"M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.2.4a18.2 18.2 0 0 1 4.4 2.2 14.9 14.9 0 0 0-15.2 0A18.2 18.2 0 0 1 8.8 3.4L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9-.2 13.7.2 18.3a19.9 19.9 0 0 0 6 3l.7-1.1a12.7 12.7 0 0 1-2-.9l.5-.4a14.2 14.2 0 0 0 13.2 0l.5.4c-.6.4-1.3.7-2 .9l.7 1.1a19.9 19.9 0 0 0 6-3c.5-5.3-.8-10-3.9-13.9zM8 15.5c-1.2 0-2.2-1.1-2.2-2.5S6.8 10.5 8 10.5s2.2 1.1 2.2 2.5-1 2.5-2.2 2.5zm8 0c-1.2 0-2.2-1.1-2.2-2.5s1-2.5 2.2-2.5 2.2 1.1 2.2 2.5-1 2.5-2.2 2.5z\\"/></svg>",',
    '    whatsapp: "<svg viewBox=\\"0 0 24 24\\"><path d=\\"M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.8 14.1c-.2.7-1.4 1.3-1.9 1.4-.5.1-1.1.2-3.5-.8-2.9-1.2-4.8-4.2-5-4.4-.1-.2-1.2-1.6-1.2-3s.8-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .5 0 .7.5.3.6.9 2.2 1 2.4.1.2.1.3 0 .5-.1.2-.2.3-.3.5l-.5.6c-.2.2-.3.4-.1.7.2.3.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.9 1.8.3.1.5.1.7-.1l.9-1c.2-.2.4-.2.7-.1.3.1 1.9.9 2.2 1.1.3.1.5.2.6.3.1.2.1.9-.1 1.6z\\"/></svg>"',
    '  };',
    '  function saveHash(h){',
    '    try { localStorage.setItem(STORAGE_KEY, h); } catch (e) {}',
    '    try { document.cookie = "BAYLAK_ADMIN_HASH_V1=" + encodeURIComponent(h) + "; max-age=2592000; path=/; SameSite=None; Secure"; } catch (e) {}',
    '  }',
    '  function clearSavedHash(){',
    '    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}',
    '    try { document.cookie = "BAYLAK_ADMIN_HASH_V1=; max-age=0; path=/; SameSite=None; Secure"; } catch (e) {}',
    '  }',
    '  if (H) saveHash(H);',
    '  var T = {',
    '    en:{dir:"ltr",sub:"Manage GitHub README images",reload:"Reload",cache:"Clear Cache",rot:"Rotate Hash",logout:"Logout",form:"Add or Update Image (URL only)",editBadge:"Editing Row #",cancelEdit:"Cancel Edit",keyPh:"Key e.g. wave",urlPh:"Direct image/GIF URL or Drive File ID",notesPh:"Notes (optional)",save:"Save & Clear Cache",update:"Update Row #",table:"Current Rows (Sheet Order)",thId:"ID",thPrev:"Preview",thKey:"Key",thType:"Type",thViews:"Views",thUrl:"URL / ID",thNotes:"Notes",thAct:"Actions",edit:"Edit",del:"Delete",copyImg:"Copy Link",rawTitle:"Raw Link",rawSub:"Direct ?img=key URL",readmeTitle:"README Icon",readmeSub:"Markdown icon for GitHub",copiedRaw:"Raw link copied",copiedReadme:"README icon code copied",copyFail:"Copy blocked by browser",okImg:"OK",errImg:"Broken",soc:"Social Links",noSoc:"No social links loaded",crypto:"Crypto Support",paypal:"PayPal",ready:"Ready",loading:"Loading...",confirmDel:"Delete ",confirmRot:"Rotate hash?",copy:"Copy Link",txt:"Save .txt",go:"Go to Admin",loggedOut:"Session cleared from browser",OK_ADDED:"Added",OK_UPDATED:"Updated",OK_DELETED:"Deleted",OK_CACHE:"Cache cleared",MISSING_FIELDS:"Key and URL are required",NOT_FOUND:"Not found",DELETE_FAILED:"Delete failed"},',
    '    ar:{dir:"rtl",sub:"إدارة روابط الصور لـ GitHub README",reload:"تحديث الجدول",cache:"مسح الكاش",rot:"تدوير الهاش",logout:"خروج",form:"إضافة أو تعديل صورة (رابط فقط)",editBadge:"تعديل الصف #",cancelEdit:"إلغاء التعديل",keyPh:"الرمز مثل: wave",urlPh:"رابط الصورة/GIF المباشر أو Drive File ID",notesPh:"ملاحظة (اختياري)",save:"حفظ وتحديث الكاش",update:"تحديث الصف #",table:"الجدول الحالي (حسب ترتيب الشيت)",thId:"ID",thPrev:"الصورة",thKey:"الرمز",thType:"النوع",thViews:"المشاهدات",thUrl:"الرابط / ID",thNotes:"ملاحظة",thAct:"الإجراءات",edit:"تعديل",del:"حذف",copyImg:"نسخ رابط",rawTitle:"رابط خام",rawSub:"رابط مباشر ?img=key",readmeTitle:"كود README (أيقونة)",readmeSub:"Markdown لوضعها كأيقونة في GitHub",copiedRaw:"تم نسخ الرابط الخام",copiedReadme:"تم نسخ كود أيقونة README",copyFail:"تعذر النسخ تلقائيًا في المتصفح",okImg:"شغالة",errImg:"خطأ",soc:"روابط التواصل الاجتماعي",noSoc:"لم يتم تحميل روابط التواصل",crypto:"دعم عملات مشفرة",paypal:"باي بال",ready:"جاهز",loading:"جاري التحميل...",confirmDel:"حذف ",confirmRot:"تغيير الهاش؟",copy:"نسخ الرابط",txt:"حفظ كملف .txt",go:"الانتقال إليه",loggedOut:"تم مسح الجلسة من المتصفح",OK_ADDED:"تمت الإضافة",OK_UPDATED:"تم التحديث",OK_DELETED:"تم الحذف",OK_CACHE:"تم مسح الكاش",MISSING_FIELDS:"الرمز والرابط مطلوبان",NOT_FOUND:"غير موجود",DELETE_FAILED:"فشل الحذف"}',
    '  };',
    '  function msg(t){ document.getElementById("msg").textContent = (T[LANG] && T[LANG][t]) || t; }',
    '  function esc(s){ return String(s).replace(/[&<>"\']/g, function(m){ return ({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\'":"&#39;"})[m]; }); }',
    '  function toImgUrl(r){',
    '    var t = String(r.type || "url").toLowerCase();',
    '    var u = String(r.urlOrId || "").trim();',
    '    if (!u) return "";',
    '    return t === "drive" ? ("https://drive.google.com/uc?export=download&id=" + encodeURIComponent(u)) : u;',
    '  }',
    '  function toReadmeUrl(key){',
    '    var base = BASE || (location.href ? location.href.split("?")[0] : "");',
    '    return base ? (base + "?img=" + encodeURIComponent(key)) : ("?img=" + encodeURIComponent(key));',
    '  }',
    '  function copyTextSafe(text, done){',
    '    function fallback(){',
    '      try {',
    '        var ta = document.createElement("textarea");',
    '        ta.value = text;',
    '        ta.setAttribute("readonly", "");',
    '        ta.style.position = "fixed";',
    '        ta.style.top = "-9999px";',
    '        document.body.appendChild(ta);',
    '        ta.select();',
    '        var ok = document.execCommand("copy");',
    '        document.body.removeChild(ta);',
    '        if (ok) { if (done) done(true); return; }',
    '      } catch (e) {}',
    '      if (done) done(false);',
    '    }',
    '    if (navigator.clipboard && navigator.clipboard.writeText) {',
    '      navigator.clipboard.writeText(text).then(function(){ if (done) done(true); }).catch(fallback);',
    '    } else {',
    '      fallback();',
    '    }',
    '  }',
    '  function hideCopyMenu(){',
    '    var menu = document.getElementById("copyMenu");',
    '    if (menu) menu.style.display = "none";',
    '    COPY_TARGET = null;',
    '  }',
    '  function openCopyMenu(btn, key, rawUrl, previewUrl){',
    '    var menu = document.getElementById("copyMenu");',
    '    var d = T[LANG];',
    '    COPY_TARGET = { key: key, rawUrl: rawUrl, previewUrl: previewUrl };',
    '    document.getElementById("mRaw").innerHTML = esc(d.rawTitle) + "<small>" + esc(d.rawSub) + "</small>";',
    '    document.getElementById("mReadme").innerHTML = esc(d.readmeTitle) + "<small>" + esc(d.readmeSub) + "</small>";',
    '    var rect = btn.getBoundingClientRect();',
    '    menu.style.display = "block";',
    '    var menuW = menu.offsetWidth || 220;',
    '    var left = Math.min(window.innerWidth - menuW - 12, Math.max(12, rect.left));',
    '    var top = rect.bottom + 6;',
    '    if (top + 110 > window.innerHeight) top = Math.max(12, rect.top - 108);',
    '    menu.style.left = left + "px";',
    '    menu.style.top = top + "px";',
    '  }',
    '  function pickCopy(mode){',
    '    if (!COPY_TARGET) return;',
    '    var k = COPY_TARGET.key || "icon";',
    '    var raw = COPY_TARGET.rawUrl || "";',
    '    var imgSrc = COPY_TARGET.previewUrl || raw;',
    '    var text = mode === "readme" ? ("[![" + k + "](" + imgSrc + ")](" + raw + ")") : raw;',
    '    hideCopyMenu();',
    '    copyTextSafe(text, function(ok){',
    '      if (ok) msg(mode === "readme" ? "copiedReadme" : "copiedRaw");',
    '      else msg("copyFail");',
    '    });',
    '  }',
    '  document.addEventListener("click", function(ev){',
    '    var menu = document.getElementById("copyMenu");',
    '    if (!menu || menu.style.display !== "block") return;',
    '    if (menu.contains(ev.target)) return;',
    '    if (ev.target && ev.target.closest && ev.target.closest("button.copy-img")) return;',
    '    hideCopyMenu();',
    '  });',
    '  function syncFormMode(){',
    '    var d = T[LANG];',
    '    var badge = document.getElementById("editBadge");',
    '    var cancelBtn = document.getElementById("tCancelEdit");',
    '    var saveBtn = document.getElementById("tSave");',
    '    if (EDIT_ROW_INDEX !== null) {',
    '      badge.style.display = "inline-block";',
    '      badge.textContent = d.editBadge + EDIT_ROW_INDEX;',
    '      cancelBtn.style.display = "inline-block";',
    '      cancelBtn.textContent = d.cancelEdit;',
    '      saveBtn.textContent = d.update + EDIT_ROW_INDEX;',
    '    } else {',
    '      badge.style.display = "none";',
    '      cancelBtn.style.display = "none";',
    '      saveBtn.textContent = d.save;',
    '    }',
    '  }',
    '  function startEdit(rowIndex){',
    '    var row = null;',
    '    for (var i = 0; i < ROWS_CACHE.length; i++) {',
    '      if (Number(ROWS_CACHE[i].rowIndex) === Number(rowIndex)) { row = ROWS_CACHE[i]; break; }',
    '    }',
    '    if (!row) return;',
    '    EDIT_ROW_INDEX = Number(row.rowIndex);',
    '    document.getElementById("key").value = row.key;',
    '    document.getElementById("type").value = (String(row.type || "url").toLowerCase() === "drive") ? "drive" : "url";',
    '    document.getElementById("urlOrId").value = row.urlOrId;',
    '    document.getElementById("notes").value = row.notes;',
    '    syncFormMode();',
    '    var box = document.getElementById("formBox");',
    '    if (box && box.scrollIntoView) box.scrollIntoView({ behavior: "smooth", block: "start" });',
    '  }',
    '  function cancelEdit(){',
    '    EDIT_ROW_INDEX = null;',
    '    document.getElementById("key").value = "";',
    '    document.getElementById("urlOrId").value = "";',
    '    document.getElementById("notes").value = "";',
    '    syncFormMode();',
    '  }',
    '  function logout(){ clearSavedHash(); msg("loggedOut"); }',
    '  function applyLang(){',
    '    var d = T[LANG]; document.documentElement.lang = LANG; document.documentElement.dir = d.dir;',
    '    ["sub","reload","cache","rot","logout","form","table","soc","crypto","paypal"].forEach(function(k){ var el = document.getElementById("t"+k[0].toUpperCase()+k.slice(1)); if(el) el.textContent = d[k]; });',
    '    document.getElementById("key").placeholder = d.keyPh;',
    '    document.getElementById("urlOrId").placeholder = d.urlPh;',
    '    document.getElementById("notes").placeholder = d.notesPh;',
    '    document.getElementById("thId").textContent = d.thId; document.getElementById("thPrev").textContent = d.thPrev;',
    '    document.getElementById("thKey").textContent = d.thKey; document.getElementById("thType").textContent = d.thType;',
    '    document.getElementById("thViews").textContent = d.thViews;',
    '    document.getElementById("thUrl").textContent = d.thUrl; document.getElementById("thNotes").textContent = d.thNotes; document.getElementById("thAct").textContent = d.thAct;',
    '    syncFormMode();',
    '    renderSocials(); load();',
    '  }',
    '  function toggleLang(){ LANG = LANG === "en" ? "ar" : "en"; applyLang(); }',
    '  function renderSocials(){',
    '    var labels = { youtube:"YouTube", github:"GitHub", telegram:"Telegram", tiktok:"TikTok", instagram:"Instagram", discord:"Discord", whatsapp:"WhatsApp" };',
    '    var keys = Object.keys(labels).filter(function(k){ return !!SOCIAL[k]; });',
    '    if (!keys.length) { document.getElementById("socials").innerHTML = "<small style=\\"color:#94a3b8\\">" + T[LANG].noSoc + "</small>"; return; }',
    '    document.getElementById("socials").innerHTML = keys.map(function(k){',
    '      var u = SOCIAL[k];',
    '      return "<a class=\\"soc-link\\" target=\\"_blank\\" rel=\\"noopener\\" href=\\"" + esc(u) + "\\">" + (ICONS[k] || "") + "<span>" + labels[k] + "</span></a>";',
    '    }).join("");',
    '  }',
    '  function load(){',
    '    hideCopyMenu();',
    '    msg("loading");',
    '    google.script.run.withSuccessHandler(function(rows){',
    '      ROWS_CACHE = Array.isArray(rows) ? rows.slice().sort(function(a,b){ return Number(a.rowIndex) - Number(b.rowIndex); }) : [];',
    '      var d = T[LANG];',
    '      document.getElementById("tb").innerHTML = ROWS_CACHE.map(function(r){',
    '        var previewUrl = toImgUrl(r);',
    '        var readmeUrl = toReadmeUrl(r.key);',
    '        return "<tr>" +',
    '          "<td class=\\"id-cell\\">#" + esc(r.rowIndex) + "</td>" +',
    '          "<td><div class=\\"thumb-wrap\\"><img src=\\"" + esc(previewUrl) + "\\" alt=\\"" + esc(r.key) + "\\" referrerpolicy=\\"no-referrer\\" onload=\\"markImg(this,true)\\" onerror=\\"markImg(this,false)\\"></div></td>" +',
    '          "<td class=\\"key-cell\\">" + esc(r.key) + "</td>" +',
    '          "<td class=\\"type-cell\\">" + esc(r.type) + "</td>" +',
    '          "<td class=\\"views-cell\\">" + esc(r.views || 0) + "</td>" +',
    '          "<td class=\\"url-col\\"><a target=\\"_blank\\" rel=\\"noopener\\" href=\\"" + esc(previewUrl) + "\\" style=\\"color:#60a5fa\\">" + esc(r.urlOrId) + "</a></td>" +',
    '          "<td class=\\"notes-col\\">" + esc(r.notes) + "</td>" +',
    '          "<td class=\\"act-cell\\"><button type=\\"button\\" class=\\"edit\\" data-row=\\"" + r.rowIndex + "\\">" + d.edit + "</button><button type=\\"button\\" class=\\"copy-img\\" data-key=\\"" + esc(r.key) + "\\" data-url=\\"" + esc(readmeUrl) + "\\" data-preview=\\"" + esc(previewUrl) + "\\">" + d.copyImg + "</button><button type=\\"button\\" class=\\"del\\" data-row=\\"" + r.rowIndex + "\\" data-key=\\"" + esc(r.key) + "\\">" + d.del + "</button></td>" +',
    '        "</tr>";',
    '      }).join("");',
    '      msg("ready");',
    '    }).withFailureHandler(function(e){ msg(e.message); }).adminList(H);',
    '  }',
    '  function markImg(img, ok){',
    '    var wrap = img && img.parentNode ? img.parentNode : null;',
    '    if (!wrap) return;',
    '    if (ok) {',
    '      if (!wrap.querySelector(".thumb-ok")) {',
    '        var tag = document.createElement("span");',
    '        tag.className = "thumb-ok";',
    '        tag.textContent = T[LANG].okImg;',
    '        wrap.appendChild(tag);',
    '      }',
    '    } else {',
    '      img.style.display = "none";',
    '      if (!wrap.querySelector(".thumb-err")) {',
    '        var err = document.createElement("div");',
    '        err.className = "thumb-err";',
    '        err.textContent = T[LANG].errImg;',
    '        wrap.appendChild(err);',
    '      }',
    '    }',
    '  }',
    '  document.getElementById("tb").addEventListener("click", function(ev){',
    '    var editBtn = ev.target && ev.target.closest ? ev.target.closest("button.edit") : null;',
    '    if (editBtn) {',
    '      ev.preventDefault();',
    '      hideCopyMenu();',
    '      startEdit(Number(editBtn.getAttribute("data-row")));',
    '      return;',
    '    }',
    '    var copyBtn = ev.target && ev.target.closest ? ev.target.closest("button.copy-img") : null;',
    '    if (copyBtn) {',
    '      ev.preventDefault();',
    '      var u = copyBtn.getAttribute("data-url") || "";',
    '      var k = copyBtn.getAttribute("data-key") || "icon";',
    '      var pUrl = copyBtn.getAttribute("data-preview") || "";',
    '      if (COPY_TARGET && COPY_TARGET.rawUrl === u && document.getElementById("copyMenu").style.display === "block") {',
    '        hideCopyMenu();',
    '      } else {',
    '        openCopyMenu(copyBtn, k, u, pUrl);',
    '      }',
    '      return;',
    '    }',
    '    var btn = ev.target && ev.target.closest ? ev.target.closest("button.del") : null;',
    '    if (!btn) return;',
    '    ev.preventDefault();',
    '    hideCopyMenu();',
    '    var rowIndex = Number(btn.getAttribute("data-row"));',
    '    var k = btn.getAttribute("data-key") || "";',
    '    delRow(rowIndex, k, btn);',
    '  });',
    '  function save(){',
    '    msg("loading");',
    '    var payload = { rowIndex: EDIT_ROW_INDEX, key: key.value, type: type.value, urlOrId: urlOrId.value, notes: notes.value };',
    '    google.script.run.withSuccessHandler(function(m){',
    '      msg(m);',
    '      cancelEdit();',
    '      setTimeout(load, 300);',
    '    }).withFailureHandler(function(e){ msg(e.message); }).adminSave(H, payload);',
    '  }',
    '  function delRow(rowIndex, k, btn){',
    '    if (!confirm(T[LANG].confirmDel + k + "?")) return;',
    '    if (btn) btn.disabled = true;',
    '    msg("loading");',
    '    google.script.run.withSuccessHandler(function(m){',
    '      var tr = btn && btn.closest ? btn.closest("tr") : null;',
    '      if (tr && tr.parentNode) tr.parentNode.removeChild(tr);',
    '      if (EDIT_ROW_INDEX === Number(rowIndex)) cancelEdit();',
    '      msg(m);',
    '      setTimeout(load, 400);',
    '    })',
    '      .withFailureHandler(function(e){ if (btn) btn.disabled = false; msg((e && e.message) ? e.message : "DELETE_FAILED"); })',
    '      .adminDelete(H, { rowIndex: rowIndex, key: k });',
    '  }',
    '  function clearCache(){',
    '    google.script.run.withSuccessHandler(function(m){ msg(m); }).withFailureHandler(function(e){ msg(e.message); }).adminClearCache(H);',
    '  }',
    '  function goNextTop(ev){',
    '    if (!LAST_NEXT_URL) return false;',
    '    try { window.top.location.href = LAST_NEXT_URL; return false; } catch (e) {}',
    '    try { window.open(LAST_NEXT_URL, "_top"); return false; } catch (e) {}',
    '    return true;',
    '  }',
    '  function copyNext(){ if (LAST_NEXT_URL) copyTextSafe(LAST_NEXT_URL, function(ok){ msg(ok ? "copiedRaw" : "copyFail"); }); }',
    '  function downloadNextTxt(){',
    '    if (!LAST_NEXT_URL) return;',
    '    var blob = new Blob(["Admin URL:\\n" + LAST_NEXT_URL + "\\nHash:\\n" + LAST_NEXT_HASH + "\\n"], { type: "text/plain;charset=utf-8" });',
    '    var a = document.createElement("a"); var url = URL.createObjectURL(blob);',
    '    a.href = url; a.download = "admin-link.txt";',
    '    document.body.appendChild(a); a.click(); document.body.removeChild(a);',
    '    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);',
    '  }',
    '  function rotate(){',
    '    if (!confirm(T[LANG].confirmRot)) return;',
    '    google.script.run.withSuccessHandler(function(next){',
    '      H = next; LAST_NEXT_HASH = next; LAST_NEXT_URL = (BASE ? BASE + "?admin=" : "?admin=") + next;',
    '      saveHash(next);',
    '      var d = T[LANG];',
    '      document.getElementById("newUrl").innerHTML =',
    '        "<input value=\\"" + esc(LAST_NEXT_URL) + "\\" readonly onclick=\\"this.select()\\">" +',
    '        "<button class=\\"sec\\" onclick=\\"copyNext()\\">" + d.copy + "</button> " +',
    '        "<button class=\\"sec\\" onclick=\\"downloadNextTxt()\\">" + d.txt + "</button> " +',
    '        "<a class=\\"btn-link\\" target=\\"_top\\" onclick=\\"return goNextTop(event)\\" href=\\"" + esc(LAST_NEXT_URL) + "\\">" + d.go + "</a>";',
    '    }).withFailureHandler(function(e){ msg(e.message); }).adminRotate(H);',
    '  }',
    '  applyLang();',
    '</script>'
  ];

  return html.join('\n');
}
