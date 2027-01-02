/**
 * DTS portfolio: team Drive videos -> website. Runs inside the DTS Google account (script.google.com).
 * Setup steps: scripts/drive-sync/README.md. Design: docs/superpowers/specs/2026-12-29-video-sync-design.md.
 * PUBLIC repo: never write a key, the secret or a team folder id in this file.
 */
var CFG = {
  ROOT_NAME: 'ADS FROM THE TRACKING WEBISTE', // the team's main folder (spelled like this in Drive)
  KNOWN_COPY: '17c9SEyP4bq7jSvGEoFdZmlU0X9zTtNFr', // a video already public on the site: its folder's parent holds the category folders
  START: '2026-12-16T00:00:00Z', // older videos are already on the site
  LOOKBACK_DAYS: 30,
  SITE: 'https://www.thedreamteamservices.com',
  TZ: 'Asia/Kolkata',
  VISION: 'gemini-3.5-flash-lite',
  EMBED: 'gemini-embedding-2', // api/search.ts must use the same model and size
  DIMS: 256,
  STEP_MS: 22000, // one call from the website; Vercel stops at 60 s
  TICK_MS: 270000, // Google stops a run at 6 min
  BACKFILL_MIN_PER_DAY: 55, // Google allows 90 min of timed runs a day
  MAX_TRIES: 3,
  PAUSE_MS: 480000, // whatever stops a run (AI busy or at its limit, Drive hiccup): go on at the next tick, nobody has to press anything
  RETRY_MS: 3600000, // videos that failed by themselves are tried again after an hour
};
// The website's Festivals category (src/lib/videos.ts FESTIVALS: same names). A festival video keeps its business type too.
var FESTIVALS = ['New Year'];
var PRICES = [499, 999, 1499]; // packages: 2, 4, 6 clips of 8 s (src/lib/videos.ts PRICES)
var LANGS = ['Telugu', 'Hindi', 'Tamil', 'Kannada', 'English']; // src/lib/videos.ts LANGS; no sign at all = Telugu
var FEST_FROM = '2026-12-20'; // videos added before the festival question existed are asked once more from this day on
var CATS = ['Food & Restaurant', 'Education', 'Real Estate & Construction', 'Home, Interiors & Hardware', 'Clothing & Textiles', 'Automobile', 'Hospital & Health', 'Solar, Water & Industrial', 'Events & Catering', 'Retail, Gifts & Crackers', 'Agriculture, Dairy & Aqua', 'Electronics & Mobiles', 'Software & Business Services', 'Travel', 'Jewellery', 'Beauty & Salon', 'Insurance & Finance', 'Temple & Devotional', 'Gym & Fitness', 'Home Services & Cleaning', 'DTS Own Promos', 'Hostel', 'Marriage & Matrimony'];

/* ---------- entry points ---------- */

/** Run once by hand. Safe to run again (keeps the secret and the data). */
function setup() {
  var p = props();
  if (!p.getProperty('GEMINI_API_KEY')) throw new Error('First add GEMINI_API_KEY in Project Settings > Script properties.');
  if (!p.getProperty('SECRET')) p.setProperty('SECRET', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  var roots = Drive.Files.list({ q: "name = '" + CFG.ROOT_NAME + "' and mimeType = 'application/vnd.google-apps.folder' and 'me' in owners and trashed = false", fields: 'files(id)' }).files || [];
  if (roots.length !== 1) throw new Error('Expected one folder called "' + CFG.ROOT_NAME + '", found ' + roots.length + '. Is this the DTS account?');
  p.setProperty('ROOT_ID', roots[0].id);
  var cat = Drive.Files.get(CFG.KNOWN_COPY, { fields: 'parents' }).parents[0];
  p.setProperty('PORTFOLIO_ID', Drive.Files.get(cat, { fields: 'parents' }).parents[0]);
  var missing = CATS.filter(function (c) { return !catFolders()[c]; });
  if (missing.length) throw new Error('Missing category folders: ' + missing.join(', '));
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('daily').timeBased().atHour(14).nearMinute(0).everyDays(1).inTimezone(CFG.TZ).create();
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(10).create();
  p.setProperty('BACKFILL', 'on');
  Logger.log('READY. DRIVE_SYNC_SECRET (paste in Vercel) = ' + p.getProperty('SECRET'));
}

/** 2 PM every day. */
function daily() {
  locked(function () { startRun('daily'); }, 30000);
  props().setProperty('BACKFILL', 'on');
  tick();
}

/** Every 10 min: finish a run nobody is watching, else fill in search data. The lock is let go between parts so the admin page keeps moving. */
function tick() {
  var p = props(), end = Date.now() + CFG.TICK_MS;
  if (p.getProperty('RUNNING') !== '1' && Number(p.getProperty('RETRY_AT') || Infinity) <= Date.now()) locked(function () { startRun('retry'); }, 5000);
  while (p.getProperty('RUNNING') === '1' && Date.now() < end) {
    var r = locked(function () { return step(20000); }, 5000);
    if (r === null) Utilities.sleep(3000);
    else if (r.run && r.run.pausedUntil > Date.now()) return;
  }
  if (p.getProperty('RUNNING') === '1') return;
  while (Date.now() < end && p.getProperty('FEST_PASS') !== 'done') {
    var f = locked(festivalPass, 5000);
    if (f === null) break; // AI busy or the lock taken: next tick
    if (f === 0) p.setProperty('FEST_PASS', 'done');
  }
  langAiBusy = false;
  while (Date.now() < end && p.getProperty('LANG_PASS') !== 'done') {
    var g = locked(langPass, 5000);
    if (g === null) break;
    if (g === 0) p.setProperty('LANG_PASS', 'done');
  }
  if (p.getProperty('BACKFILL') !== 'on') return;
  var day = today(), used = (p.getProperty('BACKFILL_USED') || '').split('|');
  var ms = used[0] === day ? Number(used[1]) : 0;
  while (Date.now() < end && ms < CFG.BACKFILL_MIN_PER_DAY * 60000 && p.getProperty('RUNNING') !== '1') {
    var t = Date.now();
    var left = locked(backfill, 5000);
    ms += Date.now() - t;
    p.setProperty('BACKFILL_USED', day + '|' + ms);
    if (left === null) return;
    if (left === 0) { p.setProperty('BACKFILL', 'off'); return; }
  }
}

/** Called only by the website's server. */
function doPost(e) {
  var out;
  try {
    var b = JSON.parse(e.postData.contents);
    var secret = props().getProperty('SECRET');
    if (!secret || b.secret !== secret) out = { error: 'denied' };
    else out = route(b);
  } catch (err) {
    out = { error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function route(b) {
  if (b.action === 'public') return publicList(load('state'));
  if (b.action === 'search') return searchList();
  if (b.action === 'status') return adminView(load('state'));
  if (b.action === 'day') return dayView(load('state'), String(b.day));
  var done = locked(function () {
    if (b.action === 'step') return step(CFG.STEP_MS);
    if (b.action === 'set') return setItem(b);
    throw new Error('unknown action');
  }, b.action === 'set' ? 25000 : 1500);
  if (done !== null) return done;
  if (b.action === 'set') throw new Error('Sync is busy. Try again in a few seconds.');
  var v = adminView(load('state')); // somebody else (2 PM run, another phone) is on it: just show how far it is
  v.busy = true;
  return v;
}

/* ---------- a run ---------- */

/** A run still waiting from yesterday starts afresh: the scan finds its videos again, plus the new ones. */
function startRun(by) {
  var s = load('state');
  if (!s.run || !s.run.active || Date.now() - s.run.startedAt > 20 * 36e5) {
    s.run = { active: true, phase: 'scan', by: by, startedAt: Date.now(), total: 0, done: 0, added: 0, check: 0, skipped: 0, held: 0, failed: 0, now: '', error: '', pausedUntil: 0 };
    s.scan = null;
    s.queue = [];
    save('state', s);
    props().deleteProperty('RETRY_AT');
    props().setProperty('RUNNING', '1');
  }
  return adminView(s);
}

function step(ms) {
  var end = Date.now() + ms, s = load('state');
  if (!s.run || !s.run.active) { props().deleteProperty('RUNNING'); return adminView(s); }
  if (s.run.pausedUntil > Date.now()) return adminView(s);
  s.run.pausedUntil = 0;
  s.run.error = '';
  var meta = null;
  try {
    if (s.run.phase === 'scan') scan(s, end);
    while (s.run.phase === 'copy' && s.queue.length && Date.now() < end) {
      meta = meta || load('search');
      var f = s.queue[0];
      s.run.now = f.name;
      var status = one(s, meta, f, false);
      if (status === 'later') { pause(s, s.later); break; }
      s.queue.shift();
      s.run.done++;
      var key = { live: 'added', check: 'check', skip: 'skipped', hold: 'held', error: 'failed' }[status];
      s.run[key]++;
      if (status === 'live' && festivalOf(s.items[f.id])) s.run.fest = (s.run.fest || 0) + 1;
    }
    if (s.run.phase === 'copy' && !s.queue.length) finish(s);
  } catch (err) {
    pause(s, String((err && err.message) || err));
  }
  if (meta) save('search', meta);
  save('state', s);
  return adminView(s);
}

/** The run stays open and goes on where it was at the next tick. */
function pause(s, why) {
  s.run.pausedUntil = Date.now() + CFG.PAUSE_MS;
  s.run.error = why.slice(0, 300);
  s.run.now = '';
}

function finish(s) {
  s.run.active = false;
  s.run.error = '';
  s.run.now = '';
  s.run.endedAt = Date.now();
  s.queue = [];
  props().deleteProperty('RUNNING');
  if (Object.keys(s.items).some(function (id) { return s.items[id].status === 'error' && wanted(s.items[id]); })) props().setProperty('RETRY_AT', String(Date.now() + CFG.RETRY_MS));
}

/** Part 1: which videos are new? Works in parts, because the first scan opens many folders. */
function scan(s, end) {
  if (!s.scan) {
    if (!s.oldMd5) s.oldMd5 = existingMd5();
    var since = new Date(Math.max(Date.parse(CFG.START), Date.now() - CFG.LOOKBACK_DAYS * 864e5)).toISOString();
    var found = listAll("mimeType contains 'video/' and trashed = false and createdTime > '" + since + "'", 'id,name,createdTime,size,md5Checksum,parents,videoMediaMetadata(durationMillis)');
    s.scan = found.filter(function (f) { return wanted(s.items[f.id]); }).map(function (f) {
      return { id: f.id, name: f.name, created: f.createdTime, size: Number(f.size || 0), md5: String(f.md5Checksum || '').slice(0, 16), parent: (f.parents || [])[0] || '', dur: f.videoMediaMetadata && f.videoMediaMetadata.durationMillis ? Math.round(f.videoMediaMetadata.durationMillis / 100) / 10 : null };
    });
    // waiting items can be older than the look-back
    Object.keys(s.items).forEach(function (id) {
      var it = s.items[id];
      if ((it.status === 'hold' || it.status === 'error' || it.status === 'check') && wanted(it) && !s.scan.some(function (f) { return f.id === id; })) s.scan.push(it.file);
    });
  }
  while (s.scan.length && Date.now() < end) {
    var f = s.scan.shift();
    if (underRoot(s, f.parent, 0)) s.queue.push(f);
  }
  if (!s.scan.length) {
    s.queue.sort(function (a, b) { return a.created < b.created ? -1 : 1; });
    s.run.total = s.queue.length;
    s.run.phase = 'copy';
    s.lastScan = Date.now();
    s.scan = null;
  }
}

/** New file, a held one whose day has come, or a failed one with tries left. */
function wanted(it) {
  if (!it) return true;
  if (it.status === 'check') return !!it.info; // from before 29 Dec evening, when unsure ones waited for the admin
  if (it.status === 'hold') return it.holdUntil <= today();
  return it.status === 'error' && it.tries < CFG.MAX_TRIES;
}

function underRoot(s, id, depth) {
  if (!id || depth > 12) return false;
  if (id === props().getProperty('ROOT_ID')) return true;
  s.folders = s.folders || {};
  if (s.folders[id] === undefined) {
    var parent = null;
    try { parent = (Drive.Files.get(id, { fields: 'parents' }).parents || [])[0]; } catch (err) { if (!/not found/i.test(String(err))) throw err; }
    s.folders[id] = underRoot(s, parent, depth + 1) ? 1 : 0;
  }
  return !!s.folders[id];
}

/** Part 2: one video. `force` = the admin pressed Show. Returns the new status, or "later" (nothing noted) while the AI is busy. */
function one(s, meta, f, force) {
  var old = s.items[f.id] || {};
  var it = s.items[f.id] = { file: f, status: 'error', tries: (old.tries || 0) + 1, at: Date.now(), why: '', category: old.category || '', text: old.text || '', fest: old.fest, price: old.price, lng: old.lng };
  try {
    if (!force) {
      var due = dateInName(f.name, f.created);
      if (due && due > today()) { it.status = 'hold'; it.holdUntil = due; it.why = due; it.tries = 0; return it.status; }
      if (f.md5 && (s.oldMd5[f.md5] || sameMd5(s, f)) || sameAd(s, f)) { it.status = 'skip'; it.why = 'duplicate'; return it.status; }
    }
    var info = force && old.info ? old.info : look(f.id, f.name);
    if (!info) { // Google has not made the picture yet
      if (it.tries < CFG.MAX_TRIES) throw new Error('No picture yet');
      it.status = 'check'; it.why = 'no picture'; return it.status;
    }
    it.info = info;
    it.nl = langIn(f.name) || folderLang(f.parent);
    it.category = (force && old.category) || info.category;
    it.text = info.summary;
    if (!force) {
      if (info.kind === 'personal') { it.status = 'skip'; it.why = 'personal'; return it.status; }
      if (sameAd(s, f, info.business)) { it.status = 'skip'; it.why = 'duplicate'; return it.status; }
      // Not sure what it is: it still goes on the site (founder, 29 Dec: no approval step). /admin can hide it or change its type.
    }
    if (CATS.indexOf(it.category) < 0) throw new Error('Choose a business type first');
    it.copy = copyFor(f, it.category, info.business);
    meta.v[it.copy] = entry(it.category, info);
    it.status = 'live';
  } catch (err) {
    it.why = String((err && err.message) || err).slice(0, 300);
    if (!force && aiDown(it.why)) {
      s.later = it.why;
      if (old.file) s.items[f.id] = old; else delete s.items[f.id];
      return 'later';
    }
  }
  return it.status;
}

function sameMd5(s, f) {
  return Object.keys(s.items).some(function (id) { return id !== f.id && s.items[id].file.md5 === f.md5 && s.items[id].status === 'live'; });
}

/** The same ad exported again: other bytes, but the same length and the same client (AI) or two telling words in the file name. */
function sameAd(s, f, business) {
  if (!f.dur) return false;
  var words = nameWords(f.name), who = String(business || '').toLowerCase();
  return Object.keys(s.items).some(function (id) {
    var o = s.items[id];
    if (id === f.id || o.status !== 'live' || !o.file.dur || Math.abs(o.file.dur - f.dur) > 0.15) return false;
    if (who && o.info && String(o.info.business || '').toLowerCase() === who) return true;
    var theirs = nameWords(o.file.name);
    return words.filter(function (w) { return theirs.indexOf(w) >= 0; }).length >= 2;
  });
}
var COMMON_WORDS = ['final', 'video', 'whatsapp', 'share', 'phone', 'full', 'promo', 'copy', 'christmas', 'year', 'newyear', 'wish', 'wishes', 'edit', 'cinematic', 'poster', 'motu', 'patlu'];
function nameWords(name) {
  return String(name).toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').split(/[^a-z]+/).filter(function (w, i, a) { return w.length > 3 && COMMON_WORDS.indexOf(w) < 0 && a.indexOf(w) === i; });
}

/** View-only copy owned by DTS. The copy carries the source id, so a run cut off half way never copies twice. */
function copyFor(f, category, business) {
  var q = "appProperties has { key='src' and value='" + f.id + "' } and trashed = false";
  var had = (Drive.Files.list({ q: q, fields: 'files(id)' }).files || [])[0];
  var id = had ? had.id : Drive.Files.copy({ name: business || category + ' ad', parents: [catFolders()[category]], appProperties: { src: f.id }, copyRequiresWriterPermission: false }, f.id, { fields: 'id' }).id;
  Drive.Permissions.create({ role: 'reader', type: 'anyone' }, id);
  return id;
}

/** "Dec 31", "3 Jan 2027", "28 Dec.mp4" -> yyyy-mm-dd when the name is only a date. */
function dateInName(name, created) {
  var M = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var n = String(name).toLowerCase().replace(/\.[a-z0-9]{2,4}$/, '').replace(/[\s,._-]+/g, ' ').trim();
  var m = /^(\d{1,2})(?:st|nd|rd|th)? ([a-z]{3,9})(?: (\d{4}))?(?: \(?\d\)?)?$/.exec(n), d, mon, y;
  if (m) { d = m[1]; mon = m[2]; y = m[3]; } else {
    m = /^([a-z]{3,9}) (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?(?: \(?\d\)?)?$/.exec(n);
    if (!m) return null;
    d = m[2]; mon = m[1]; y = m[3];
  }
  var mi = M.indexOf(mon.slice(0, 3));
  if (mi < 0 || +d < 1 || +d > 31) return null;
  var c = new Date(created), pad = function (x) { return ('0' + x).slice(-2); };
  if (!y) {
    y = c.getUTCFullYear();
    if (Date.UTC(y, mi, +d) < c.getTime() - 120 * 864e5) y++; // "Jan 3" uploaded in December
  }
  return y + '-' + pad(mi + 1) + '-' + pad(+d);
}

/* ---------- admin changes ---------- */

function setItem(b) {
  var s = load('state'), meta;
  if (b.what === 'hide' || b.what === 'unhide') { // id = the public copy (works for the older 2,096 too)
    if (!/^[\w-]{5,100}$/.test(b.id || '')) throw new Error('Video not found');
    if (b.what === 'hide') s.hidden[b.id] = 1; else delete s.hidden[b.id];
    save('state', s); // off the site first, then the Drive link itself
    var file = DriveApp.getFileById(b.id);
    if (b.what === 'hide') file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
    else file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }
  else if (b.what === 'price') { // '' = back to automatic, '0' = no price tag
    var y = s.items[b.src], pr = String(b.price || '');
    if (!y) throw new Error('Video not found');
    if (pr === '') delete y.price;
    else if (pr === '0' || PRICES.indexOf(Number(pr)) >= 0) y.price = Number(pr);
    else throw new Error('Unknown price');
  }
  else if (b.what === 'language') { // '' = automatic
    var g = s.items[b.src], lg = String(b.language || '');
    if (!g) throw new Error('Video not found');
    if (lg === '') delete g.lng;
    else if (LANGS.indexOf(lg) >= 0) g.lng = lg;
    else throw new Error('Unknown language');
  }
  else if (b.what === 'festival') { // '' = not a festival video
    var x = s.items[b.src], fest = String(b.festival || '');
    if (!x) throw new Error('Video not found');
    if (fest && FESTIVALS.indexOf(fest) < 0) throw new Error('Unknown festival');
    x.fest = fest;
  }
  else if (b.what === 'show' || b.what === 'category' || b.what === 'skip') {
    var it = s.items[b.src];
    if (!it) throw new Error('Video not found');
    if (b.what === 'skip') { it.status = 'skip'; it.why = 'by admin'; }
    if (b.category) {
      if (CATS.indexOf(b.category) < 0) throw new Error('Unknown business type');
      it.category = b.category;
    }
    if (b.what === 'category' && it.copy) {
      var from = Drive.Files.get(it.copy, { fields: 'parents' }).parents[0], to = catFolders()[b.category];
      if (from !== to) Drive.Files.update({}, it.copy, null, { addParents: to, removeParents: from });
      meta = load('search');
      meta.v[it.copy] = entry(b.category, it.info);
      save('search', meta);
    }
    if (b.what === 'show') {
      meta = load('search');
      if (one(s, meta, it.file, true) !== 'live') { var why = s.items[b.src].why; s.items[b.src] = it; throw new Error(why); }
      save('search', meta);
    }
  } else throw new Error('unknown change');
  save('state', s);
  return adminView(s);
}

/* ---------- what the website gets ---------- */

/** Never put `src` ids in here: team files can be edited by anyone who has the link. */
function publicList(s) {
  var out = [], synced = {};
  Object.keys(s.items).forEach(function (id) {
    var it = s.items[id];
    if (it.copy) synced[it.copy] = 1;
    if (it.status !== 'live' || s.hidden[it.copy]) return;
    out.push({ id: it.copy, category: it.category, festival: festivalOf(it), price: priceFor(it), language: languageOf(it), date: istDay(it.file.created), at: it.file.created, duration: it.file.dur, sizeMB: Math.round(it.file.size / 1e5) / 10, desc: it.text });
  });
  out.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  var L = load('lang').v, langs = {};
  Object.keys(L).forEach(function (id) { if (L[id] && L[id] !== 'Telugu') langs[id] = L[id]; }); // the older 2,096: only the ones not in Telugu
  return { videos: out, langs: langs, hidden: Object.keys(s.hidden).filter(function (id) { return !synced[id]; }) }; // only ids from the older list, which the site must leave out itself
}

function searchList() {
  var hidden = load('state').hidden, v = load('search').v, out = [];
  Object.keys(v).forEach(function (id) { if (!hidden[id] && v[id].e) out.push([id, v[id].t, v[id].e]); });
  return { model: CFG.EMBED, dims: CFG.DIMS, rows: out };
}

function adminItems(s) {
  return Object.keys(s.items).map(function (id) {
    var it = s.items[id];
    return { src: id, id: it.copy || '', name: it.file.name, status: it.status, why: it.why, category: it.category, festival: festivalOf(it), price: priceFor(it), priceSet: it.price !== undefined, language: languageOf(it), languageSet: !!it.lng, text: it.text, date: istDay(it.file.created), at: it.file.created, hidden: !!(it.copy && s.hidden[it.copy]) };
  }).sort(function (a, b) { return a.at < b.at ? 1 : -1; });
}

/** The videos the team put in Drive on one day (IST) that are on the site. */
function dayView(s, day) {
  return { day: day, items: adminItems(s).filter(function (x) { return x.date === day && x.status === 'live'; }) };
}

function adminView(s) {
  var days = {}, all = adminItems(s);
  all.forEach(function (x) { // found = every video the team put in Drive that day; live = on the site; fest = on the site as a festival video
    var d = days[x.date] = days[x.date] || { date: x.date, found: 0, live: 0, skipped: 0, fest: 0 };
    d.found++;
    if (x.status === 'live') d.live++;
    if (x.status === 'skip') d.skipped++;
    if (x.status === 'live' && x.festival) d.fest++;
  });
  var pick = function (st, n) { return all.filter(function (x) { return x.status === st; }).slice(0, n); };
  return { run: s.run || null, lastScan: s.lastScan || 0, live: all.filter(function (x) { return x.status === 'live'; }).length, found: all.length, fest: all.filter(function (x) { return x.status === 'live' && x.festival; }).length, festivals: FESTIVALS, languages: LANGS, check: pick('check', 100), held: pick('hold', 50), failed: pick('error', 30), hidden: all.filter(function (x) { return x.status === 'live' && x.hidden; }), days: Object.keys(days).sort().reverse().map(function (d) { return days[d]; }).filter(function (d) { return d.live || d.skipped; }), categories: CATS, searchReady: Number(props().getProperty('SEARCH_COUNT') || 0), searchLeft: Number(props().getProperty('SEARCH_LEFT') || 0) };
}

/* ---------- AI ---------- */

var PROMPT = 'This is one frame of a video made by Dream Team Services, an ad agency in Andhra Pradesh, India. File name: "%s".\n' +
  'kind: "business_ad" = an ad, offer or festival greeting from a business, shop, school, hospital, temple or brand. "personal" = a birthday, wedding, anniversary or family video for private people. "other" = anything else, or you cannot tell.\n' +
  'sure: true only when the picture really shows what it is.\n' +
  'category: the best one of the list. "DTS Own Promos" only for Dream Team Services itself.\n' +
  'business: the business name as written on screen, or "". city: town as written, or "".\n' +
  'festival: "New Year" when it is a New Year greeting, New Year wishes or a New Year offer; else "none".\n' +
  'language: the script of the words written on the picture: "Telugu" (Telugu letters), "Hindi" (Devanagari), "Tamil", "Kannada"; "none" when the words are only in English letters or there are no words.\n' +
  'summary: one plain English sentence (max 25 words) on what the ad is for. keywords: 8-14 words or short phrases a customer would search for, in English, Telugu script, and Telugu in English letters.\n' +
  'Only say what you can see. Never write phone numbers, addresses or names of people.';

function lookRequest(id, name) {
  var link = Drive.Files.get(id, { fields: 'thumbnailLink' }).thumbnailLink;
  if (!link) return null;
  var r = UrlFetchApp.fetch(link.replace(/=s\d+$/, '=s1000'), { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  var S = { type: 'STRING' };
  return gemini(CFG.VISION + ':generateContent', {
    contents: [{ role: 'user', parts: [{ text: PROMPT.replace('%s', String(name).replace(/["\n]/g, ' ').slice(0, 120)) }, { inlineData: { mimeType: r.getBlob().getContentType() || 'image/jpeg', data: Utilities.base64Encode(r.getContent()) } }] }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 1500, responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', required: ['kind', 'sure', 'category', 'festival', 'language', 'business', 'city', 'summary', 'keywords'], properties: { kind: { type: 'STRING', enum: ['business_ad', 'personal', 'other'] }, sure: { type: 'BOOLEAN' }, category: { type: 'STRING', enum: CATS }, festival: { type: 'STRING', enum: ['none'].concat(FESTIVALS) }, language: { type: 'STRING', enum: ['none', 'Telugu', 'Hindi', 'Tamil', 'Kannada'] }, business: S, city: S, summary: S, keywords: { type: 'ARRAY', items: S } } } },
  });
}

function look(id, name) {
  var q = lookRequest(id, name);
  return q ? readLook(ask(q)) : null;
}

function readLook(j) {
  var parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  var o = JSON.parse(parts.map(function (p) { return p.thought ? '' : p.text || ''; }).join('') || 'null');
  if (!o) throw new Error('AI gave no answer');
  return { kind: o.kind, sure: o.sure === true, category: o.category, festival: FESTIVALS.indexOf(o.festival) >= 0 ? o.festival : '', language: LANGS.indexOf(o.language) >= 0 ? o.language : '', business: clean(o.business, 80), city: clean(o.city, 40), summary: clean(o.summary, 240), keywords: (o.keywords || []).map(function (k) { return clean(k, 40); }).filter(String).slice(0, 14) };
}

/** Phone numbers never leave this script, even if the AI writes one. */
function clean(t, n) {
  return String(t || '').replace(/\+?\d[\d\s().-]{7,}\d/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
}

function textOf(category, info) {
  return [category, info.festival, info.business, info.city, info.summary, info.keywords.join(', ')].filter(String).join('. ');
}

function embedRequest(texts) {
  return gemini(CFG.EMBED + ':batchEmbedContents', { requests: texts.map(function (t) { return { model: 'models/' + CFG.EMBED, content: { parts: [{ text: 'title: none | text: ' + t }] }, outputDimensionality: CFG.DIMS }; }) });
}

function embed(texts) {
  return ask(embedRequest(texts)).embeddings.map(function (e) { return pack(e.values); });
}

/** Unit vector as base64 int8: 256 numbers in 344 letters. */
function pack(v) {
  var len = Math.sqrt(v.reduce(function (a, x) { return a + x * x; }, 0)) || 1;
  return Utilities.base64Encode(v.map(function (x) { return Math.max(-127, Math.min(127, Math.round((x / len) * 127 * 4))); })); // x4: values of a 256-long unit vector are small
}

function entry(category, info) {
  var t = textOf(category, info);
  return { t: t, e: embed([t])[0] };
}

function gemini(path, body) {
  return { url: 'https://generativelanguage.googleapis.com/v1beta/models/' + path, method: 'post', contentType: 'application/json', headers: { 'x-goog-api-key': props().getProperty('GEMINI_API_KEY') }, payload: JSON.stringify(body), muteHttpExceptions: true };
}

/** Not this video's fault: 429 = limit reached, 5xx = busy, 401/403 = the key. */
function aiDown(msg) { return /^AI (429|5\d\d|40[13])/.test(msg); }

/** One question; a short "busy" is tried again at once. */
function ask(q) {
  for (var i = 1; ; i++) {
    try { return reply(UrlFetchApp.fetchAll([q])[0]); } catch (err) {
      if (i > 2 || !/^AI 5/.test(err.message)) throw err;
      Utilities.sleep(2000 * i);
    }
  }
}

function reply(r) {
  var code = r.getResponseCode(), j = {};
  try { j = JSON.parse(r.getContentText()); } catch (err) { /* reported below */ }
  if (code !== 200) throw new Error('AI ' + code + ': ' + String((j.error && j.error.message) || '').slice(0, 160));
  return j;
}

/** '' or one of FESTIVALS. The admin's choice first, then the team's file name ("..._NewYear_v3", "NY1 ..."), then the AI. */
function festivalOf(it) {
  if (it.fest !== undefined) return it.fest;
  if (/new[\s_-]*year|(^|[^a-z])(ny\d*|hny)([^a-z]|$)/i.test(String(it.file && it.file.name))) return 'New Year';
  var i = it.info || {};
  if (FESTIVALS.indexOf(i.festival) >= 0) return i.festival;
  return /new ?year/i.test(String(i.summary || '') + ' ' + (i.keywords || []).join(' ')) ? 'New Year' : '';
}

/** The package: the admin's choice (0 = no tag), else a price in the team's file name ("..._NewYear_499.mp4"), else null = the website goes by length. */
function priceFor(it) {
  if (it.price !== undefined) return it.price;
  var m = /(^|[^\d])(499|999|1499)([^\d]|$)/.exec(String(it.file && it.file.name));
  return m ? Number(m[2]) : null;
}

/** Once, for videos on the site from before the festival question: ask the AI again, 10 at a time. Returns how many are left; null = AI busy. */
function festivalPass() {
  var s = load('state');
  var todo = Object.keys(s.items).filter(function (id) { var it = s.items[id]; return it.status === 'live' && it.info && it.info.festival === undefined && istDay(it.file.created) >= FEST_FROM; });
  var reqs = [], who = [], busy = false;
  todo.slice(0, 10).forEach(function (id) {
    var q = null;
    try { q = lookRequest(id, s.items[id].file.name); } catch (err) { /* deleted from Drive */ }
    if (q) { reqs.push(q); who.push(id); } else s.items[id].info.festival = '';
  });
  if (reqs.length) UrlFetchApp.fetchAll(reqs).forEach(function (r, i) {
    try { s.items[who[i]].info.festival = readLook(reply(r)).festival; } catch (err) { if (aiDown(err.message)) busy = true; else s.items[who[i]].info.festival = ''; }
  });
  save('state', s);
  return busy ? null : Math.max(0, todo.length - 10);
}

/* ---------- language (founder 2 Jan 2027): Telugu, Hindi, Tamil, Kannada or English ---------- */

var LANG_RE = { Telugu: /(^|[^a-z])(telugu|telgu)([^a-z]|$)/, Hindi: /(^|[^a-z])(hindi|hindhi)([^a-z]|$)/, Tamil: /(^|[^a-z])(tamil|tamizh)([^a-z]|$)/, Kannada: /(^|[^a-z])(kannada|kanada)([^a-z]|$)/, English: /(^|[^a-z])(english(?![\s_-]*medium)|eng)([^a-z]|$)/ }; // "English Medium School" is a school's name

/** "tarazz hindi.mp4" -> 'Hindi'. No language word, or two of them -> ''. */
function langIn(text) {
  var t = String(text || '').toLowerCase(), hit = '';
  for (var i = 0; i < LANGS.length; i++) if (LANG_RE[LANGS[i]].test(t)) { if (hit) return ''; hit = LANGS[i]; }
  return hit;
}

var folderLangs = {};
/** The team's folders "HINDI", "TELUGU", "english": every video inside speaks that language, also in "9:16(PORTRAIT)" under it. Three levels up. */
function folderLang(id, depth) {
  if (!id || (depth || 0) > 2) return '';
  if (folderLangs[id] === undefined) {
    folderLangs[id] = '';
    try { var f = Drive.Files.get(id, { fields: 'name,parents' }); folderLangs[id] = langIn(f.name) || folderLang((f.parents || [])[0], (depth || 0) + 1); } catch (err) { /* not ours to read */ }
  }
  return folderLangs[id];
}

/** The admin's choice, else the file or folder name, else the letters on screen, else Telugu (most DTS ads). English only by name or admin: Telugu ads write shop names in English too. */
function languageOf(it) {
  return it.lng || it.nl || (it.info && it.info.language) || 'Telugu';
}

var oldList = null;
/** Once, for every video already on the site: the name first, the AI only when the name says nothing. 20 at a time; how many are left, null = AI busy. */
var langAiBusy = false; // the AI said busy in this run: the other passes of the same run skip it

function langPass() {
  var s = load('state'), L = load('lang'), reqs = [], who = [], end = Date.now() + 25000, moved = 0;
  if (!L.ai) L.ai = {}; // older videos whose name tells nothing: id -> Drive name, for the AI
  // every team video the sync has seen, also the skipped copies of older ones: its name tells the language of the same file (md5) on the site
  var byMd5 = {};
  Object.keys(s.items).forEach(function (id) {
    var it = s.items[id];
    if (it.nl === undefined) it.nl = langIn(it.file.name) || folderLang(it.file.parent);
    if (it.nl && it.file.md5) byMd5[it.file.md5] = it.nl;
  });
  var isMine = function (id) { var it = s.items[id]; return it.status === 'live' && !it.nl && it.info && it.info.language === undefined; };
  var open = function (id) { return L.v[id] === undefined && !(L.bad[id] >= CFG.MAX_TRIES); };
  oldList = oldList || JSON.parse(UrlFetchApp.fetch(CFG.SITE + '/data/videos.json').getContentText());
  // 1. no AI needed: the Drive name, or the team's file with the same md5 (this part goes on while the AI is busy)
  var fresh = oldList.filter(function (v) { return open(v.id) && L.ai[v.id] === undefined; });
  for (var i = 0; i < fresh.length && Date.now() < end; i++) {
    var v = fresh[i], f = null;
    moved++;
    try { f = Drive.Files.get(v.id, { fields: 'name,md5Checksum' }); } catch (err) { L.bad[v.id] = (L.bad[v.id] || 0) + 1; continue; }
    var known = langIn(f.name) || byMd5[String(f.md5Checksum || '').slice(0, 16)];
    if (known) L.v[v.id] = known; else L.ai[v.id] = f.name;
  }
  // 2. the AI reads the letters on screen, 10 at a time like the other passes
  if (!langAiBusy) {
    Object.keys(s.items).filter(isMine).slice(0, 10).forEach(function (id) {
      var q = null;
      try { q = lookRequest(id, s.items[id].file.name); } catch (err) { /* deleted from Drive */ }
      if (q) { reqs.push(q); who.push({ item: id }); } else s.items[id].info.language = '';
    });
    Object.keys(L.ai).filter(open).slice(0, 10 - who.length).forEach(function (id) {
      var q = null;
      try { q = lookRequest(id, L.ai[id]); } catch (err) { /* no picture */ }
      if (q) { reqs.push(q); who.push({ old: id }); } else L.bad[id] = (L.bad[id] || 0) + 1;
    });
    if (reqs.length) UrlFetchApp.fetchAll(reqs).forEach(function (r, i) {
      var lg = null;
      try { lg = readLook(reply(r)).language; } catch (err) { if (aiDown(err.message)) langAiBusy = true; else lg = ''; }
      if (lg === null) return;
      moved++;
      if (who[i].item) s.items[who[i].item].info.language = lg; else { L.v[who[i].old] = lg; delete L.ai[who[i].old]; }
    });
  }
  save('state', s);
  save('lang', L);
  var left = Object.keys(s.items).filter(isMine).length + oldList.filter(function (v) { return open(v.id); }).length;
  if (langAiBusy && !moved) return null; // only AI work is left and the AI is busy: next tick
  return left;
}

/* ---------- search data for the videos that were on the site before ---------- */

/** Ten at a time. Returns how many are left. */
function backfill() {
  var meta = load('search'), s = load('state');
  var old = JSON.parse(UrlFetchApp.fetch(CFG.SITE + '/data/videos.json').getContentText());
  var todo = old.filter(function (v) { return !meta.v[v.id] && !(meta.bad[v.id] >= CFG.MAX_TRIES); });
  var part = todo.slice(0, 10), reqs = [], who = [];
  part.forEach(function (v) {
    var q = null;
    try { q = lookRequest(v.id, v.category + ' ad'); } catch (err) { /* deleted from Drive */ }
    if (q) { reqs.push(q); who.push(v); } else meta.bad[v.id] = (meta.bad[v.id] || 0) + 1;
  });
  if (reqs.length) {
    var good = [], texts = [], limit = '';
    UrlFetchApp.fetchAll(reqs).forEach(function (r, i) {
      try { texts.push(textOf(who[i].category, readLook(reply(r)))); good.push(who[i].id); } catch (err) {
        if (aiDown(err.message)) limit = err.message; else meta.bad[who[i].id] = (meta.bad[who[i].id] || 0) + 1;
      }
    });
    if (texts.length) embed(texts).forEach(function (e, i) { meta.v[good[i]] = { t: texts[i], e: e }; });
    if (limit && !texts.length) { Logger.log(limit); return null; } // AI limit: try again at the next tick
  }
  save('search', meta);
  var left = todo.length - part.length;
  props().setProperties({ SEARCH_COUNT: String(Object.keys(meta.v).length), SEARCH_LEFT: String(left) });
  return s && left;
}

/* ---------- small helpers ---------- */

function props() { return PropertiesService.getScriptProperties(); }
function istDay(iso) { return Utilities.formatDate(new Date(iso), CFG.TZ, 'yyyy-MM-dd'); }
function today() { return istDay(new Date().toISOString()); }

function locked(fn, wait) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(wait)) return null;
  try { return fn(); } finally { l.releaseLock(); }
}

function listAll(q, fields) {
  var out = [], token;
  do {
    var r = Drive.Files.list({ q: q, fields: 'nextPageToken,files(' + fields + ')', pageSize: 1000, pageToken: token });
    out = out.concat(r.files || []);
    token = r.nextPageToken;
  } while (token);
  return out;
}

var folderCache = null;
function catFolders() {
  if (!folderCache) {
    folderCache = {};
    listAll("'" + props().getProperty('PORTFOLIO_ID') + "' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false", 'id,name').forEach(function (f) { folderCache[f.name.trim()] = f.id; });
  }
  return folderCache;
}

function existingMd5() {
  var f = catFolders(), out = {};
  var q = '(' + CATS.map(function (c) { return "'" + f[c] + "' in parents"; }).join(' or ') + ") and mimeType contains 'video/' and trashed = false";
  listAll(q, 'md5Checksum').forEach(function (x) { if (x.md5Checksum) out[x.md5Checksum.slice(0, 16)] = 1; });
  return out;
}

var EMPTY = { state: function () { return { items: {}, hidden: {}, queue: [], run: null }; }, search: function () { return { v: {}, bad: {} }; }, lang: function () { return { v: {}, bad: {} }; } };

/** Private JSON files in the DTS account's My Drive. */
function load(name) {
  var id = props().getProperty('FILE_' + name);
  return id ? JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString()) : EMPTY[name]();
}
function save(name, data) {
  var p = props(), id = p.getProperty('FILE_' + name), text = JSON.stringify(data);
  if (id) DriveApp.getFileById(id).setContent(text);
  else p.setProperty('FILE_' + name, DriveApp.createFile('dts-portfolio-' + name + '.json (website, do not delete)', text, 'application/json').getId());
}
