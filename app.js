/* Pascam Connect (PasCon) v1.0 — Group Servant Attendance Monitoring (front end) */
(function () {
  'use strict';
  var C = window.GSAM_CONFIG || {};
  var APP_NAME = 'Pascam Connect', APP_SHORT = 'PasCon', APP_SUB = 'Group Servant Attendance Monitoring';
  var $app = document.getElementById('app');
  var LS = {
    get: function (k) { try { return JSON.parse(localStorage.getItem('gsam_' + k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('gsam_' + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('gsam_' + k); } catch (e) {} }
  };

  var S = {
    token: LS.get('token'), user: LS.get('user'), view: 'login', error: '',
    groupId: LS.get('groupId'), dashScope: LS.get('dashScope') || 'ALL', date: todayStr(), calMonth: todayStr().slice(0, 7),
    groups: [], home: null, alertsData: null, overview: null, wv: null, svcId: null, draft: {}, sheet: null,
    members: null, enc: null, requests: null, concerns: null, tasks: null, selTask: 0, cal: null,
    manageTab: 'groups', todoTab: 'approvals', allGroups: null, specials: null, users: null, badge: 0, mon: null, monFilter: 'all', monScope: 'ALL', memTab: 'all', mlists: null, sheet2: null, reg: null, under: null, directory: null
  };

  // ───────────── Utilities ─────────────
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function mondayOf(s) { var dow = new Date(s + 'T00:00:00Z').getUTCDay(); return addDays(s, -((dow + 6) % 7)); }
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function fmtDate(s, withDay) { if (!s) return ''; var d = new Date(s.slice(0, 10) + 'T00:00:00Z'); return (withDay === false ? '' : DAYS[d.getUTCDay()] + ', ') + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate(); }
  function fmtDateY(s) { if (!s) return ''; var d = new Date(s.slice(0, 10) + 'T00:00:00Z'); return MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
  function weekLabel(ws) {
    var we = addDays(ws, 6), a = new Date(ws + 'T00:00:00Z'), b = new Date(we + 'T00:00:00Z');
    return MONTHS[a.getUTCMonth()] + ' ' + a.getUTCDate() + ' – ' + (a.getUTCMonth() === b.getUTCMonth() ? '' : MONTHS[b.getUTCMonth()] + ' ') + b.getUTCDate();
  }
  function ago(iso) {
    if (!iso) return '';
    var d = Math.round((new Date(todayStr() + 'T00:00:00Z') - new Date(iso.slice(0, 10) + 'T00:00:00Z')) / 86400000);
    return d <= 0 ? 'today' + (iso.length > 10 ? ' ' + iso.slice(11, 16) : '') : d === 1 ? 'yesterday' : d + ' days ago';
  }
  function initials(name) {
    return String(name).replace(/^(Bro|Sis|Brother|Sister)\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('');
  }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function isMgr() { return S.user && (S.user.role === 'Admin' || S.user.role === 'Editor'); }
  function isAdmin() { return S.user && S.user.role === 'Admin'; }
  function isWide() { return window.innerWidth >= 960; }
  var POS_LEVELS = ['Coordinator', 'Asst. Coordinator', 'Member'], POS_LEVEL_ROLES = ['DRRT', 'GCOS', 'Choir', 'TK'], POS_TEXT_ROLES = ['Officer', 'Youth Officer'];
  // Position controls for the tagged roles. pt says which object the values are written to (see the input handler).
  function posFields(roles, pos, pt, missText) {
    var rs = roles.filter(function (r) { return POS_LEVEL_ROLES.indexOf(r) >= 0 || POS_TEXT_ROLES.indexOf(r) >= 0; });
    if (!rs.length) return '';
    return '<div class="posbox"><span class="lbl">POSITION</span>' + rs.map(function (r) {
      var v = pos[r] || '', id = 'pos-' + pt + '-' + r.replace(/\s/g, '');
      if (POS_LEVEL_ROLES.indexOf(r) >= 0) return '<div class="posrow"><label for="' + id + '">' + esc(r) + '</label><select id="' + id + '" class="select" data-pos="' + esc(r) + '" data-pt="' + pt + '">' +
        POS_LEVELS.map(function (l) { return '<option' + ((v || 'Member') === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>';
      var miss = missText && !String(v).trim();
      return '<div class="posrow"><label for="' + id + '">' + esc(r) + '</label><input id="' + id + '" class="input' + (miss ? ' miss' : '') + '" data-pos="' + esc(r) + '" data-pt="' + pt + '" value="' + esc(v) + '" placeholder="Position, e.g. Secretary"></div>';
    }).join('') + '</div>';
  }
  function posSummary(roles, pos) {
    if (!roles.length) return '';
    return roles.map(function (r) {
      if (r === 'None') return 'None';
      var p = pos && pos[r];
      if (POS_LEVEL_ROLES.indexOf(r) >= 0) p = p || 'Member';
      return p ? r + ' (' + (p === 'Asst. Coordinator' ? 'Asst. Coord.' : p === 'Coordinator' ? 'Coord.' : p) + ')' : r;
    }).join(', ');
  }
  function textPosMissing(roles, pos) { return roles.some(function (r) { return POS_TEXT_ROLES.indexOf(r) >= 0 && !String((pos || {})[r] || '').trim(); }); }
  // Short name for messages: the nickname, or else the first name ("Surname, First Name" or "Bro. First Surname").
  function shortName(m) {
    if (m.nickname && String(m.nickname).trim()) return String(m.nickname).trim();
    var n = String(m.name || '').trim(), pre = /^(bro|sis)\.?\s+/i;
    if (n.indexOf(',') >= 0) {
      var given = n.split(',').slice(1).join(' ').trim().replace(pre, '').trim().split(/\s+/).filter(function (w) { return !/^[A-Za-z]\.?$/.test(w); });
      return given.join(' ') || n.split(',')[0].trim();
    }
    return n.replace(pre, '').split(/\s+/)[0] || n;
  }
  function nick(m) { return m && m.nickname ? ' <small class="nick">“' + esc(m.nickname) + '”</small>' : ''; }
  function groupName(id) { if (id === 'ALL') return 'All groups'; var g = S.groups.filter(function (x) { return x.id === id; })[0]; return g ? g.name : (S.user && S.user.groupId === id ? S.user.groupName : ''); }
  function urgTag(u) { return '<span class="tag u-' + esc((u || 'Medium').toLowerCase()) + '">' + esc(u || 'Medium') + '</span>'; }
  function sentMsg(r, done) { return r && r.requested ? r.message || 'Sent for approval.' : done; }
  var SECTORS = [['SC', 'Senior citizen'], ['PWD', 'Person with disability'], ['SP-W', 'Solo parent / widow']];
  var ROLES = ['Officer', 'GS', 'Youth Officer', 'DRRT', 'GCOS', 'Youth', 'Choir', 'TK'];
  var MSTATUS = ['Active', 'On and off', 'Inactive', 'Suspended'];

  var IC = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"></path>',
    check: '<path d="M9 11l3 3 8-8"></path><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"></path>',
    people: '<circle cx="9" cy="8" r="4"></circle><path d="M2 21a7 7 0 0 1 14 0"></path><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"></path>',
    user: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"></path>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"></path><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"></path>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="2"></rect><path d="M3 10h18M8 2v4M16 2v4"></path>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><rect x="14" y="14" width="7" height="7" rx="1"></rect>',
    alert: '<path d="M12 3l10 18H2z"></path><path d="M12 10v4M12 17v.5"></path>',
    gear: '<circle cx="12" cy="12" r="3"></circle><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"></path>',
    inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"></path><path d="M3 13h5l2 3h4l2-3h5"></path>',
    pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"></path>',
    more: '<circle cx="5" cy="12" r="1.5"></circle><circle cx="12" cy="12" r="1.5"></circle><circle cx="19" cy="12" r="1.5"></circle>',
    back: '<path d="M15 18l-6-6 6-6"></path>',
    church: '<path d="M12 2v6M9 5h6"></path><path d="M5 22V12l7-4 7 4v10"></path><path d="M10 22v-5h4v5"></path>',
    userplus: '<circle cx="9" cy="8" r="4"></circle><path d="M2 21a7 7 0 0 1 14 0"></path><path d="M19 8v6M22 11h-6"></path>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="M16 17l5-5-5-5M21 12H9"></path>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"></path><path d="M10 11v6M14 11v6"></path>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path>'
  };
  function icon(name, size, color) {
    return '<svg width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[name] + '</svg>';
  }

  // ───────────── API ─────────────
  var loadingCount = 0;
  function setLoading(on) {
    loadingCount += on ? 1 : -1;
    var el = document.getElementById('gsam-loading');
    if (loadingCount > 0 && !el) { el = document.createElement('div'); el.id = 'gsam-loading'; el.className = 'loading'; el.innerHTML = '<div class="spin" role="status" aria-label="Loading"></div>'; document.body.appendChild(el); }
    if (loadingCount <= 0 && el) { loadingCount = 0; el.remove(); }
  }
  function api(action, data, quiet) {
    if (!C.API_URL) return Promise.reject(new Error('The app is not connected yet. Put the Web App URL in config.js.'));
    var body = Object.assign({ action: action, token: S.token }, data || {});
    if (!quiet) setLoading(true);
    return fetch(C.API_URL, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .catch(function () { throw new Error('Cannot reach the server. Check your internet connection.'); })
      .then(function (res) {
        if (!res.ok) {
          if (/^AUTH:/.test(res.error)) { signOutLocal(); throw new Error(res.error.replace(/^AUTH:\s*/, '')); }
          throw new Error(res.error);
        }
        return res.data;
      })
      .finally(function () { if (!quiet) setLoading(false); });
  }
  function toast(msg, bad) {
    var t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, bad ? 5000 : 2800);
  }
  function fail(e) { toast(e.message || String(e), true); render(); }

  // ───────────── Navigation & loading ─────────────
  function navItems(phone) {
    if (!isMgr()) return [['dash', 'Dashboard', 'home'], ['attend', 'Attendance', 'check'], ['members', 'Members', 'people'], ['account', 'Account', 'user']];
    if (phone) return [['dash', 'Dashboard', 'home'], ['attend', 'Attendance', 'check'], ['members', 'Members', 'people'], ['todo', 'To do', 'inbox'], ['more', 'More', 'more']];
    return [['dash', 'Dashboard', 'home'], ['overview', 'Attendance overview', 'grid'], ['attend', 'Take attendance', 'check'],
      ['members', 'Members', 'people'], ['registration', 'Registration', 'userplus'], ['monitor', 'Monitoring', 'pulse'], ['todo', 'To do', 'inbox'], ['tasks', 'Group tasks', 'list'], ['calendar', 'Calendar', 'cal'], ['manage', 'Manage', 'gear'], ['account', 'Account', 'user']];
  }
  var LOADERS = {
    dash: function () { return loadHome(); },
    alerts: function () { return loadAlerts(); },
    overview: function () { return api('overview', { date: S.date }).then(function (o) { S.overview = o; render(); }); },
    attend: function () { return loadWeek(); },
    members: function () { return loadMembers(); },
    registration: function () { regInit(); render(); },
    todo: function () { return loadTodo(); },
    tasks: function () { return api('tasks', {}).then(function (t) { S.tasks = t; render(); }); },
    calendar: function () { return api('activities', { month: S.calMonth }).then(function (c) { S.cal = c; render(); }); },
    manage: function () { return loadManage(); },
    monitor: function () { return api('monitor', { groupId: S.monScope }).then(function (m) { S.mon = m; render(); }); }
  };
  function go(view) {
    S.view = view; S.sheet = null; S.sheet2 = null; S.under = null; window.scrollTo(0, 0);
    render();
    var l = LOADERS[view];
    if (l) { var p = l(); if (p && p.catch) p.catch(fail); }
  }
  function signOutLocal() {
    S.token = null; S.user = null; LS.del('token'); LS.del('user');
    S.view = 'login'; S.home = S.wv = S.members = S.enc = S.requests = S.concerns = S.tasks = S.cal = S.users = null; S.groups = [];
  }
  function afterLogin(data) {
    S.token = data.token; S.user = data.user; LS.set('token', S.token); LS.set('user', S.user);
    if (S.user.mustChange) { S.view = 'changePin'; render(); return; }
    start();
  }
  function start() {
    S.date = todayStr();
    return api('groups', {}).then(function (g) {
      S.groups = g;
      if (!isMgr()) S.groupId = S.user.groupId;
      else if (!g.some(function (x) { return x.id === S.groupId; })) S.groupId = g.length ? g[0].id : null;
      if (S.dashScope !== 'ALL' && !g.some(function (x) { return x.id === S.dashScope; })) S.dashScope = 'ALL';
      LS.set('groupId', S.groupId);
      go('dash');
    }).catch(fail);
  }
  function refreshGroups() { return api('groups', {}, true).then(function (g) { S.groups = g; if (!S.groupId && g.length) { S.groupId = g[0].id; LS.set('groupId', S.groupId); } }); }

  function loadHome() {
    if (!isMgr() && !S.user.groupId) { S.home = null; render(); return; }
    return api('home', { groupId: isMgr() ? S.dashScope : undefined, month: S.calMonth }).then(function (h) {
      S.home = h; if (isMgr()) S.badge = h.todo.length; render();
    });
  }
  function loadAlerts() {
    if (!S.groupId) { S.alertsData = null; render(); return; }
    return api('dashboard', { groupId: S.groupId, date: S.date }).then(function (d) { S.alertsData = d; render(); });
  }
  function loadWeek(keepSvc) {
    if (!S.groupId) { S.wv = null; render(); return; }
    return api('weekView', { groupId: S.groupId, date: S.date }).then(function (w) {
      S.wv = w;
      var ids = w.services.map(function (s) { return s.id; });
      if (!keepSvc || ids.indexOf(S.svcId) < 0) {
        var past = w.services.filter(function (s) { return s.date <= w.today; });
        S.svcId = past.length ? past[past.length - 1].id : (w.services[0] && w.services[0].id);
      }
      resetDraft(); render();
    });
  }
  function loadMembers() {
    var gid = isMgr() ? S.groupId : S.user.groupId;
    if (isMgr() && S.memTab !== 'all') return api('memberLists').then(function (l) { S.mlists = l; render(); });
    if (!gid) { S.members = []; render(); return; }
    var calls = [api('members', { groupId: gid })];
    if (isMgr()) calls.push(api('memberLists'));
    return Promise.all(calls).then(function (r) { S.members = r[0]; if (r[1]) S.mlists = r[1]; S.enc = isMgr() ? buildEnc(r[0]) : null; render(); });
  }
  function findMember(id) {
    var pools = [S.members || []];
    if (S.mlists) pools = pools.concat([S.mlists.baptized, S.mlists.transferred, S.mlists.missing, S.mlists.archived]);
    for (var i = 0; i < pools.length; i++) { var m = pools[i].filter(function (x) { return x.id === id; })[0]; if (m) return m; }
    return null;
  }
  function loadTodo() {
    return Promise.all([api('requests', {}, true), api('concerns', {}, true)]).then(function (r) {
      S.requests = r[0]; S.concerns = r[1];
      S.badge = r[0].waiting.length + r[1].filter(function (c) { return c.status !== 'Resolved' && c.fromUser !== S.user.username; }).length;
      render();
    });
  }
  function loadManage() {
    var t = S.manageTab;
    if (t === 'groups') return api('groups', { includeInactive: true }).then(function (g) { S.allGroups = g; render(); });
    if (t === 'gatherings') return api('specials', {}).then(function (s) { S.specials = s; render(); });
    if (t === 'users') return api('users', {}).then(function (u) { S.users = u.users; S.editorsExist = u.editorsExist; render(); });
    if (t === 'settings') return api('home', { groupId: 'ALL' }, false).then(function (h) { S.home = h; render(); });
  }

  // ───────────── Attendance draft ─────────────
  function curSvc() { return S.wv && S.wv.services.filter(function (s) { return s.id === S.svcId; })[0]; }
  function resetDraft() { var s = curSvc(); S.draft = s ? JSON.parse(JSON.stringify(s.records || {})) : {}; }
  function isDirty() { var s = curSvc(); return !!s && JSON.stringify(sortKeys(S.draft)) !== JSON.stringify(sortKeys(s.records || {})); }
  function sortKeys(o) { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = o[k]; }); return r; }
  function recTag(r) {
    if (!r) return { cls: 'n', text: 'Not marked' };
    if (r.status === 'P') return { cls: 'p', text: 'Present · ' + (r.detail === 'Local' ? (r.local || 'Other Local') : r.detail) };
    if (r.detail === 'Absent') return { cls: 'a', text: 'Absent' };
    return { cls: 'x', text: r.detail };
  }

  // ───────────── Encoding table state ─────────────
  function encRow(m) {
    var r = { id: m ? m.id : '', hasUser: m ? !!m.hasUser : false, gsAccount: null, fullName: m ? m.name : '', nickname: m ? (m.nickname || '') : '', positions: m ? Object.assign({}, m.positions || {}) : {}, groupId: m ? m.groupId : S.groupId, status: m ? m.status : 'Active',
      sector: m ? m.sector.slice() : [], roles: m ? m.roles.slice() : [], birthdate: m ? (m.birthdate || '') : '', baptismDate: m ? (m.baptismDate || '') : '',
      pending: m ? m.pending : null, effSector: m ? m.effSector : [] };
    r.orig = JSON.stringify(encKey(r));
    return r;
  }
  function encKey(r) { return [r.fullName.trim(), r.nickname.trim(), JSON.stringify(r.positions || {}), r.groupId, r.status, r.sector.slice().sort(), r.roles.slice().sort(), r.birthdate, r.baptismDate]; }
  function encChanged(r) { return (r.id || r.fullName.trim()) && JSON.stringify(encKey(r)) !== r.orig; }
  function buildEnc(list) { return { rows: list.map(encRow), errors: {} }; }
  function encDirty() { return !!S.enc && S.enc.rows.some(encChanged); }
  function normDate(v) {
    v = String(v || '').trim();
    var m = v.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (m) return m[3] + '-' + pad(+m[1]) + '-' + pad(+m[2]);
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
  }

  // ───────────── Shell ─────────────
  function render() {
    var v = S.view, html;
    if (v === 'login') html = vLogin();
    else if (v === 'register') html = vRegister();
    else if (v === 'changePin') html = vForcedPin();
    else html = shell((VIEWS[v] || vDash)());
    if (!S.sheet && S.under) { S.sheet = S.under; S.under = null; }
    if (S.under) { var top = S.sheet; S.sheet = S.under; html += vSheet(); S.sheet = top; html += vSheet().replace('class="overlay"', 'class="overlay l2"'); }
    else if (S.sheet) html += vSheet();
    if (S.sheet && S.sheet2) html += vSheet2();
    $app.innerHTML = html;
    $app.classList.toggle('wide', isWide() && !!S.user && ['login', 'register', 'changePin'].indexOf(v) < 0);
    var f = $app.querySelector('[data-autofocus]'); if (f) f.focus();
  }
  function shell(o) {
    var who = !isWide() && S.user ? '<div class="hdr-user"><span>' + esc(S.user.fullName) + '</span><button class="logout" data-a="signOut" aria-label="Log out">' + icon('logout', 16) + '<span>Log out</span></button></div>' : '';
    var head = '<header class="hdr">' + who + '<div class="hdr-top"><div style="min-width:0">' + (o.sub ? '<small>' + o.sub + '</small>' : '') + '<h1>' + o.title + '</h1></div>' + (o.right || '') + '</div>' + (o.extra || '') + '</header>';
    var main = '<main' + (o.mainClass ? ' class="' + o.mainClass + '"' : '') + '>' + o.body + '</main>';
    if (isWide()) {
      var nav = navItems(false).map(function (n) {
        var on = S.view === n[0] || (S.view === 'more' && n[0] === 'more');
        return '<button data-a="nav" data-v="' + n[0] + '" class="' + (on ? 'on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(n[2], 20) + '<span>' + n[1] + '</span>' +
          (n[0] === 'todo' && S.badge ? '<b class="badge">' + S.badge + '</b>' : '') + '</button>';
      }).join('');
      return '<div class="shell"><nav class="side" aria-label="Main"><div class="brand"><img class="logo" src="icons/logo-256.png" alt="MCGI Local Pascam logo"><div><b>' + APP_NAME + '</b><small>' + APP_SHORT + ' · MCGI Local Pascam</small></div></div>' +
        nav + '<div class="side-user"><div class="grow"><b>' + esc(S.user.fullName) + '</b><small>' + esc(S.user.role) + (S.user.groupName ? ' · ' + esc(S.user.groupName) : '') + '</small></div><button class="logout" data-a="signOut" title="Log out" aria-label="Log out">' + icon('logout', 18) + '<span>Log out</span></button></div></nav>' +
        '<div class="content">' + head + main + (o.bar || '') + '</div></div>';
    }
    return head + main + (o.bar || tabs());
  }
  function tabs() {
    var items = navItems(true);
    var cur = S.view;
    if (isMgr() && ['overview', 'registration', 'monitor', 'tasks', 'calendar', 'manage', 'account', 'more'].indexOf(cur) >= 0) cur = 'more';
    return '<nav class="tabs" aria-label="Main"><div class="in" style="grid-template-columns:repeat(' + items.length + ',minmax(0,1fr))">' + items.map(function (i) {
      var on = cur === i[0];
      return '<button data-a="nav" data-v="' + i[0] + '" class="' + (on ? 'on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(i[2]) + i[1] +
        (i[0] === 'todo' && S.badge ? '<b class="badge">' + S.badge + '</b>' : '') + '</button>';
    }).join('') + '</div></nav>';
  }
  function groupPicker(dataC, value, withAll, cls) {
    if (!isMgr() || !S.groups.length) return '';
    withAll = withAll !== false;   // Editors and Admins always get "All groups"
    return '<label class="sr" for="gp-' + dataC + '">Group</label><select id="gp-' + dataC + '" class="' + (cls || 'grp-select') + '" data-c="' + dataC + '">' +
      (withAll ? '<option value="ALL"' + (value === 'ALL' ? ' selected' : '') + '>All groups</option>' : '') +
      S.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === value ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') + '</select>';
  }
  function weekBar(dark) {
    return '<div class="weekbar' + (dark ? ' dark' : '') + '"><button data-a="week" data-d="-7" aria-label="Previous week">‹</button><span>Week of ' + esc(weekLabel(mondayOf(S.date))) + '</span><button data-a="week" data-d="7" aria-label="Next week">›</button></div>';
  }
  function loadingCard() { return '<div class="card empty">Loading…</div>'; }

  // ───────────── Sign in ─────────────
  function vLogin() {
    return '<div class="login"><div class="login-top"><div class="s1" aria-hidden="true"></div><div class="s2" aria-hidden="true"></div><img class="logo big" src="icons/logo-256.png" alt="MCGI Local Pascam logo">' +
      '<h1>' + APP_NAME + '</h1><p>' + APP_SHORT + ' · ' + APP_SUB + '</p></div>' +
      '<form class="login-body" data-f="login" autocomplete="on"><h2>Sign in</h2>' +
      (S.error ? '<div class="err" role="alert">' + esc(S.error) + '</div>' : '') +
      '<div class="field"><label for="lu">Username</label><input id="lu" name="username" class="input" autocapitalize="none" autocomplete="username" required value="' + esc(LS.get('lastUser') || '') + '"></div>' +
      '<div class="field"><label for="lp">PIN / Password</label><input id="lp" name="pin" type="password" class="input" autocomplete="current-password" required></div>' +
      '<button class="btn" type="submit">Sign in</button><div class="divider">New here?</div>' +
      '<button class="btn ghost" type="button" data-a="toRegister">Register an account</button>' +
      '<p class="note" style="text-align:center">No Google account needed. An Admin approves your registration and assigns your role and group.</p>' +
      '<p class="note" style="text-align:center;font-size:12px">' + APP_NAME + ' (' + APP_SHORT + ') v1.0</p></form></div>';
  }
  function vRegister() {
    return '<div class="login"><div class="login-top" style="padding-bottom:24px"><div class="s1" aria-hidden="true"></div><div class="s2" aria-hidden="true"></div><h1>Register</h1><p>Your account is activated once an Admin approves it.</p></div>' +
      '<form class="login-body" data-f="register">' + (S.error ? '<div class="err" role="alert">' + esc(S.error) + '</div>' : '') +
      '<div class="field"><label for="rn">Full name</label><input id="rn" name="fullName" class="input" required placeholder="e.g. Bro. Mark Villanueva"></div>' +
      '<div class="field"><label for="ru">Username</label><input id="ru" name="username" class="input" autocapitalize="none" required placeholder="letters, numbers, dot or underscore"></div>' +
      '<div class="field"><label for="rp">PIN / Password (at least 4)</label><input id="rp" name="pin" type="password" class="input" autocomplete="new-password" required></div>' +
      '<div class="field"><label for="rp2">Repeat PIN / Password</label><input id="rp2" name="pin2" type="password" class="input" autocomplete="new-password" required></div>' +
      '<button class="btn" type="submit">Send registration</button><button class="btn plain" type="button" data-a="toLogin">Back to sign in</button></form></div>';
  }
  function pinForm(forced) {
    return '<form data-f="changePin" class="card pad" style="display:flex;flex-direction:column;gap:14px;max-width:480px">' +
      (forced ? '<p class="note">Please set your own PIN before continuing.</p>' : '<h2 class="h2">Change PIN</h2>') +
      '<div class="field"><label for="op">Current PIN</label><input id="op" name="oldPin" type="password" class="input" autocomplete="current-password" required></div>' +
      '<div class="field"><label for="np">New PIN (at least 4)</label><input id="np" name="newPin" type="password" class="input" autocomplete="new-password" required></div>' +
      '<div class="field"><label for="np2">Repeat new PIN</label><input id="np2" name="newPin2" type="password" class="input" autocomplete="new-password" required></div>' +
      '<button class="btn" type="submit">Save new PIN</button></form>';
  }
  function vForcedPin() {
    return '<header class="hdr"><div class="hdr-top"><div><small>' + esc(S.user ? S.user.fullName : '') + '</small><h1>Set your PIN</h1></div></div></header><main>' + pinForm(true) +
      '<button class="btn plain" style="max-width:480px" data-a="signOut">Sign out</button></main>';
  }

  // ───────────── Dashboard ─────────────
  function box(cls, label, n, sub) { return '<div class="sbox ' + cls + '"><span class="l">' + esc(label) + '</span><span class="n">' + n + '</span>' + (sub ? '<span class="s">' + esc(sub) + '</span>' : '') + '</div>'; }
  function celebCard(c) {
    var d = new Date(c.date + 'T00:00:00Z');
    var what = c.kind === 'birthday' ? (c.turning60 ? 'Turning 60 · becomes Senior citizen (SC)' : 'Birthday' + (c.years ? ' (' + c.years + ')' : '')) : ordinal(c.years) + ' baptism anniversary';
    var when = c.diff === 0 ? 'Today' : c.diff === 1 ? 'Tomorrow' : c.diff > 1 ? 'In ' + c.diff + ' days' : c.diff === -1 ? 'Yesterday' : (-c.diff) + ' days ago';
    return '<div class="celeb' + (c.flash ? ' flash' : '') + (c.turning60 ? ' sixty' : '') + '"><div class="cal-ic"><span>' + MONTHS[d.getUTCMonth()].toUpperCase() + '</span><b>' + d.getUTCDate() + '</b></div>' +
      '<div class="grow"><b>' + esc(c.name) + (isMgr() && S.dashScope === 'ALL' && c.group ? ' <small>· ' + esc(c.group) + '</small>' : '') + '</b><span class="sub">' + esc(what) + '</span><span class="when">' + when + '</span></div></div>';
  }
  function mgrTodo(h) {
    var items = h.todo;
    var t = '<section class="card pad"><div class="sec-h"><h2>To do</h2><button class="link" data-a="nav" data-v="todo">Open all</button></div>';
    if (h.taskProgress) t += '<button class="taskline" data-a="nav" data-v="tasks">' + icon('list', 18) + '<span><b>Group tasks:</b> ' + h.taskProgress.open + ' open · ' + h.taskProgress.groupsPending + ' group(s) still pending</span></button>';
    t += items.length ? '<div class="list">' + items.slice(0, 8).map(function (i) {
      return '<button class="item todo-i" data-a="' + (i.kind === 'Registration' ? 'openUsers' : i.kind === 'Placement' ? 'openMemTab' : 'nav') + '" data-v="' + (i.kind === 'Placement' ? esc(i.id) : 'todo') + '">' + urgTag(i.urgency) + '<div class="grow"><b>' + esc(i.title) + '</b><span class="sub">' + esc(i.kind) + ' · from ' + esc(i.from) + ' · ' + esc(ago(i.at)) + '</span></div></button>';
    }).join('') + '</div>' + (items.length > 8 ? '<p class="note">+ ' + (items.length - 8) + ' more in To do</p>' : '') : '<div class="empty">Nothing waiting for you.</div>';
    return t + '</section>';
  }
  function gsTodo(h) {
    var tasks = h.todo.tasks, cs = h.todo.concerns;
    var t = '<section class="card pad"><div class="sec-h"><h2>To do</h2><span>' + tasks.filter(function (x) { return !x.done; }).length + ' open</span></div>';
    t += tasks.length ? tasks.map(function (x) {
      var dis = x.done && !x.canUntick;
      return '<button class="task' + (x.done ? ' done' : '') + '" data-a="tick" data-id="' + esc(x.id) + '" data-done="' + (x.done ? '0' : '1') + '" aria-pressed="' + x.done + '"' + (dis ? ' disabled' : '') + '>' +
        '<span class="box">' + (x.done ? '✓' : '') + '</span><div class="grow"><b>' + esc(x.title) + '</b>' + (x.details ? '<span class="sub">' + esc(x.details) + '</span>' : '') +
        (x.followUp ? '<span class="fu-flag">' + icon('bell', 14) + ' Follow-up' + (x.followUp.count > 1 ? ' ×' + x.followUp.count : '') + ' from ' + esc(x.followUp.by) + ' · ' + esc(ago(x.followUp.at)) + '</span>' : '') +
        '<span class="meta">' + urgTag(x.urgency) + (x.dueDate ? '<span class="' + (x.overdue ? 'over' : '') + '">Due ' + esc(fmtDate(x.dueDate, false)) + '</span>' : '') + '<span>from ' + esc(x.by) + '</span></span></div></button>';
    }).join('') : '<div class="empty">No tasks from Admins or Editors.</div>';
    var toMe = cs.filter(function (c) { return c.assignedTo === S.user.username && c.fromUser !== S.user.username; }), mineC = cs.filter(function (c) { return c.fromUser === S.user.username; });
    t += '</section>';
    if (toMe.length) t += '<section class="card pad"><div class="sec-h"><h2>Concerns for you</h2><span>' + toMe.filter(function (c) { return c.status !== 'Resolved'; }).length + ' open</span></div>' + toMe.map(function (c) {
      return '<div class="cmini"><div class="grow"><b>' + esc(c.title) + '</b><span class="sub">from ' + esc(c.from) + ' · ' + esc(c.urgency) + ' · ' + esc(ago(c.at)) + (c.details ? ' · ' + esc(c.details) : '') + '</span></div>' +
        (c.status === 'Resolved' ? '<span class="tag p">Resolved</span>' : '<button class="btn sm" data-a="concernResolve" data-id="' + esc(c.id) + '">Resolve…</button>') + '</div>';
    }).join('') + '</section>';
    t += '<section class="card pad"><div class="sec-h"><h2>My concerns</h2><button class="btn sm" data-a="newConcern">+ Send a concern</button></div>';
    t += mineC.length ? mineC.slice(0, 6).map(concernMini).join('') : '<div class="empty">No concerns sent.</div>';
    return t + '</section>';
  }
  function concernMini(c) {
    return '<div class="cmini"><div class="grow"><b>' + esc(c.title) + '</b><span class="sub">' + esc(c.urgency) + ' · sent ' + esc(fmtDate(c.at, false)) + (c.reply ? ' · Reply: ' + esc(c.reply) : '') + '</span></div><span class="tag ' + (c.status === 'Resolved' ? 'p' : c.status === 'Seen' ? 'b' : 'x') + '">' + esc(c.status) + '</span></div>';
  }
  function calendarHtml(cal, manage) {
    if (!cal) return loadingCard();
    var m = cal.month, y = +m.slice(0, 4), mo = +m.slice(5) - 1;
    var head = '<div class="sec-h"><h2>Activities · ' + MONTHS_FULL[mo] + ' ' + y + '</h2><div class="mnav"><button data-a="calMonth" data-d="-1" aria-label="Previous month">‹</button><button data-a="calMonth" data-d="1" aria-label="Next month">›</button>' +
      (manage ? '' : (isMgr() ? '<button class="link" data-a="nav" data-v="calendar">Manage</button>' : '')) + '</div></div>';
    if (isMgr()) head += '<div class="legend"><span><i class="lg ok"></i>Approved</span><span><i class="lg wait"></i>Waiting approval</span><span><i class="lg gath"></i>Gathering</span></div>';
    var items = cal.items;
    if (!isWide()) {
      return head + (items.length ? items.map(function (e) {
        var d = new Date(e.date + 'T00:00:00Z');
        return '<div class="evrow' + (e.approved ? '' : ' wait') + '"' + (manage ? ' data-a="editActivity" data-id="' + esc(e.id) + '" role="button" tabindex="0"' : '') + '><div class="cal-ic"><span>' + DAYS[d.getUTCDay()].toUpperCase() + '</span><b>' + d.getUTCDate() + '</b></div><div class="grow"><b>' + esc(e.title) + '</b><span class="sub">' +
          esc([e.endDate ? 'until ' + fmtDate(e.endDate, false) : '', e.time, e.place, e.approved ? '' : 'waiting approval'].filter(Boolean).join(' · ')) + '</span></div></div>';
      }).join('') : '<div class="empty">No activities this month.</div>');
    }
    var first = new Date(Date.UTC(y, mo, 1)), lead = first.getUTCDay(), days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    var cells = '', t = todayStr();
    DAYS.forEach(function (d) { cells += '<span class="dow">' + d + '</span>'; });
    var total = Math.ceil((lead + days) / 7) * 7;
    for (var i = 0; i < total; i++) {
      var dn = i - lead + 1;
      if (dn < 1 || dn > days) { cells += '<div class="cell empty-c"></div>'; continue; }
      var ds = m + '-' + pad(dn);
      var evs = items.filter(function (e) { return e.date <= ds && (e.endDate || e.date) >= ds; });
      cells += '<div class="cell' + (ds === t ? ' today' : '') + '"><span class="dn">' + dn + '</span>' + evs.map(function (e) {
        return '<span class="ev ' + (!e.approved ? 'wait' : e.kind === 'gathering' ? 'gath' : 'ok') + '"' + (manage && e.kind === 'activity' ? ' data-a="editActivity" data-id="' + esc(e.id) + '" role="button" tabindex="0"' : '') + ' title="' + esc([e.title, e.time, e.place].filter(Boolean).join(' · ')) + '">' + esc(e.title) + '</span>';
      }).join('') + '</div>';
    }
    return head + '<div class="calgrid">' + cells + '</div>';
  }

  // ───────────── Attendance alerts (per group) ─────────────
  function vAlerts() {
    var d = S.alertsData;
    var o = { title: isMgr() ? 'Group alerts' : 'Attendance alerts', sub: esc(groupName(S.groupId)), extra: groupPicker('pickGroup', S.groupId) + weekBar() };
    if (!S.groupId) { o.body = '<div class="card empty">No group yet.</div>'; return o; }
    if (!d) { o.body = loadingCard(); return o; }
    var b = '<div class="boxes four">' + box('', 'Active members', d.memberCount, 'in ' + groupName(S.groupId)) + box('act', 'Need of action', d.action.length, 'urgent for a month') +
      box('urg', 'Urgent attention', d.urgent.length, 'under 2 attendances in 2 weeks') + box('fol', 'Follow-up', d.followUp.length, 'missed a gathering this week') + '</div>';
    b += '<div class="dgrid">';
    b += '<section class="card pad"><div class="sec-h act"><h2>Need of action</h2><span>' + d.action.length + '</span></div><p class="note">Urgent attention for about a month (4 weeks in a row)</p>' + (d.action.length ? d.action.map(function (m) {
      return '<div class="item"><div class="av av-act">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">Urgent since ' + esc(fmtDate(m.since, false)) + ' · ' + (m.lastAttended ? 'last attended ' + esc(fmtDate(m.lastAttended, false)) : 'no attendance on record') + '</span>' + sickVisit(m.sickVisit) + '</div><span class="tag solid">' + m.weeks + ' wks</span></div>';
    }).join('') : '<div class="empty">No one needs action.</div>') + '</section>';
    b += '<section class="card pad"><div class="sec-h urg"><h2>Urgent attention</h2><span>' + d.urgent.length + '</span></div><p class="note">Fewer than 2 attendances in the last 2 weeks</p>' + (d.urgent.length ? d.urgent.map(function (m) {
      return '<div class="item"><div class="av av-urg">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">' + (m.lastAttended ? 'Last attended ' + esc(fmtDate(m.lastAttended, false)) : 'No attendance on record') + (m.weeks > 1 ? ' · urgent ' + m.weeks + ' weeks' : '') + '</span>' + sickVisit(m.sickVisit) + '</div><span class="tag x">' + m.present + ' of ' + m.held + '</span></div>';
    }).join('') : '<div class="empty">No one is in urgent attention.</div>') + '</section>';
    b += '<section class="card pad"><div class="sec-h fol"><h2>Follow-up · this week</h2><span>' + d.followUp.length + '</span></div><p class="note">Gatherings missed are marked ✕</p>' + (d.followUp.length ? d.followUp.map(function (m) {
      return '<div class="item"><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">' + esc(m.remarks.join(', ')) + '</span>' + sickVisit(m.sickVisit) + '</div><div class="cells">' + m.cells.map(function (c) {
        var mark = c.state === 'in' ? '✓' : c.state === 'out' ? '✕' : '–';
        return '<div class="cellm ' + c.state + '" title="' + esc(c.short + (c.detail ? ': ' + c.detail : '')) + '"><span>' + esc(c.short) + '</span><b>' + mark + '</b></div>';
      }).join('') + '</div></div>';
    }).join('') : '<div class="empty">Everyone attended this week so far.</div>') + '</section>';
    b += '</div>';
    o.body = b;
    return o;
  }
  function sickVisit(on) { return on ? '<span class="visit">Sick – Visit</span>' : ''; }

  // ───────────── Attendance overview (all groups) ─────────────
  function vOverview() {
    var ov = S.overview;
    var o = { title: 'Attendance overview', sub: 'All groups', extra: weekBar() };
    if (!ov) { o.body = loadingCard(); return o; }
    var pct = function (v) { return v === null || v === undefined ? '<span class="muted">—</span>' : '<span class="' + (v < 75 ? 'low' : '') + '">' + v + '%</span>'; };
    var keys = [];
    ov.rows.forEach(function (r) { Object.keys(r.tiles).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
    o.body = '<section class="card pad tablewrap"><table class="tbl"><thead><tr><th>Group</th><th>Group Servant</th><th class="r">Active</th>' + keys.map(function (k) { return '<th class="c">' + esc(k) + '</th>'; }).join('') +
      '<th class="c">Action</th><th class="c">Urgent</th><th class="c">Follow-up</th></tr></thead><tbody>' + ov.rows.map(function (r) {
        return '<tr class="click" data-a="openGroupAlerts" data-id="' + esc(r.id) + '"><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.gs.join(', ') || '—') + '</td><td class="r">' + r.active + '</td>' +
          keys.map(function (k) { return '<td class="c">' + pct(r.tiles[k]) + '</td>'; }).join('') +
          '<td class="c"><span class="num ' + (r.action ? 'n-act' : '') + '">' + r.action + '</span></td><td class="c"><span class="num ' + (r.urgent ? 'n-urg' : '') + '">' + r.urgent + '</span></td><td class="c"><b class="fcol">' + r.followUp + '</b></td></tr>';
      }).join('') + '</tbody></table>' + (ov.rows.length ? '' : '<div class="empty">No groups yet.</div>') + '</section><p class="note">Click a group to see its alerts.</p>';
    return o;
  }

  // ───────────── Take attendance ─────────────
  function vAttend() {
    var w = S.wv, s = curSvc();
    var o = { title: 'Take attendance', sub: esc(groupName(S.groupId)) + (s ? ' · ' + esc(s.label) + ' · ' + esc(fmtDate(s.date)) : ''), extra: groupPicker('pickGroup', S.groupId) + weekBar() };
    if (!S.groupId) { o.body = '<div class="card empty">No group selected.</div>'; return o; }
    if (!w) { o.body = loadingCard(); return o; }
    var b = '<div class="chips">' + w.services.map(function (x) {
      var taken = Object.keys(x.records || {}).length > 0;
      return '<button class="chip' + (x.id === S.svcId ? ' on' : '') + '" data-a="pickSvc" data-s="' + esc(x.id) + '">' + esc(x.type === 'CMB' ? 'Combined WS-PM' : x.short) + (taken ? '<span class="dot" title="Taken"></span>' : '') + '</button>';
    }).join('') + '</div>';
    if (w.services.some(function (x) { return x.type === 'CMB'; })) b += '<div class="banner">Combined WS-PM this week. It replaces the separate PM and WS — one attendance counts for both.</div>';
    if (!s) { o.body = b + '<div class="card empty">No services this week.</div>'; return o; }
    var members = w.members, present = 0, absent = 0, unmarked = 0;
    members.forEach(function (m) { var r = S.draft[m.id]; if (!r) unmarked++; else if (r.status === 'P') present++; else absent++; });
    if (!s.editable) b += '<div class="banner info">' + (s.date > w.today ? 'This service has not happened yet.' : 'This week is closed. A GS can edit this week and last week only — ask an Editor or Admin to change it.') + '</div>';
    else if (!isDirty() && Object.keys(s.records || {}).length) b += '<div class="banner info">Saved. ' + (isWide() ? 'Click' : 'Tap') + ' a choice to change it.</div>';
    b += '<div class="sec-h"><span><b class="ink">' + present + '</b> present · <b class="ink">' + absent + '</b> absent · ' + (unmarked ? unmarked + ' not marked · ' : '') + members.length + ' members</span>' +
      '<span class="btns">' + (members.length ? '<button class="btn sm gold" data-a="copyAtt">' + icon('copy', 16) + ' Copy to clipboard</button>' : '') +
      (s.editable && unmarked ? '<button class="btn sm plain" data-a="allPresent">Mark rest F2F</button>' : '') + '</span></div>';
    if (!members.length) b += '<div class="card empty">No members in this group yet.</div>';
    else if (isWide()) b += attendTable(members, s);
    else b += '<div class="mlist">' + members.map(function (m, i) {
      var gh = S.groupId === 'ALL' && (i === 0 || members[i - 1].groupId !== m.groupId) ? '<div class="ghead">' + esc(m.groupName) + '</div>' : '';
      return gh + mrowHtml(m, s);
    }).join('') + '</div>';
    o.body = b;
    if (s.editable && members.length && isDirty()) o.bar = '<div class="savebar"><div class="in"><button class="btn plain" data-a="undo">Undo</button><button class="btn" data-a="saveAtt">Save attendance</button></div></div>';
    return o;
  }
  function mrowHtml(m, s) {
      var t = recTag(S.draft[m.id]);
      return '<button class="mrow ' + t.cls + '" data-a="openMember" data-m="' + esc(m.id) + '"' + (s.editable ? '' : ' disabled') + '><div class="av sm">' + esc(initials(m.name)) + '</div><span class="nm">' + esc(m.name) + (m.status === 'Inactive' ? ' <small class="muted">· Inactive</small>' : '') + '</span><span class="tag ' + t.cls + '">' + esc(t.text) + '</span></button>';
  }
  function attendTable(members, s) {
    var P = [['F2F', 'F2F'], ['Zoom', 'Zoom'], ['Local', 'Other Local']], A = [['Sick', 'Sick'], ['Work', 'Work'], ['Out of Town', 'Out of Town'], ['Absent', 'Absent']];
    var dis = s.editable ? '' : ' disabled';
    return '<section class="card tablewrap"><table class="tbl att"><thead><tr><th>Member</th><th class="pc">Present</th><th class="ac">Absent</th><th>Local / note</th></tr></thead><tbody>' + members.map(function (m, i) {
      var gh = S.groupId === 'ALL' && (i === 0 || members[i - 1].groupId !== m.groupId) ? '<tr class="ghead"><td colspan="4">' + esc(m.groupName) + '</td></tr>' : '';
      var r = S.draft[m.id] || {};
      var btn = function (st, o) { var on = r.status === st && r.detail === o[0]; return '<button class="opt-s ' + (st === 'P' ? 'p' : 'a') + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="quickMark" data-m="' + esc(m.id) + '" data-st="' + st + '" data-dt="' + esc(o[0]) + '"' + dis + '>' + esc(o[1]) + '</button>'; };
      var note = r.status === 'P' && r.detail === 'Local' ? '<input class="input sm" aria-label="Which Local for ' + esc(m.name) + '" data-i="rowLocal" data-m="' + esc(m.id) + '" value="' + esc(r.local || '') + '" placeholder="What Local?"' + dis + '>' : (!r.status ? '<span class="muted">Not marked</span>' : '');
      return gh + '<tr><td><b>' + esc(m.name) + '</b>' + (m.status === 'Inactive' ? ' <small class="muted">· Inactive</small>' : '') + '</td><td><div class="optrow">' + P.map(function (o) { return btn('P', o); }).join('') + '</div></td><td><div class="optrow">' + A.map(function (o) { return btn('A', o); }).join('') + '</div></td><td>' + note + '</td></tr>';
    }).join('') + '</tbody></table></section>';
  }

  // ───────────── Members ─────────────
  function vMembers() {
    var o = { title: 'Members', sub: esc(groupName(isMgr() ? S.groupId : S.user.groupId)), extra: isMgr() ? groupPicker('pickGroup', S.groupId) : '' };
    if (isMgr() && S.memTab !== 'all') { o.extra = ''; o.sub = 'Member lists'; o.body = memTabs() + memList(); return o; }
    if (!S.members) { o.body = loadingCard(); return o; }
    if (!isMgr()) {
      o.body = '<p class="note">Tap a member to set their sector. Changes go to an Editor, then an Admin gives the final OK.</p><div class="card list">' + (S.members.length ? S.members.map(function (m) {
        var p = m.pending && m.pending.type === 'sector_set' ? m.pending : null;
        var sub = p ? (p.stage === 'Editor' ? 'Waiting Editor approval' : 'Editor approved · waiting Admin') : (m.pending && m.pending.type === 'member_standing' ? 'Reported missing · waiting Editor' : m.pending ? 'Change waiting approval' : 'Sector: ' + (m.effSector.join(', ') || 'None'));
        return '<button class="item btnrow" data-a="gsSector" data-id="' + esc(m.id) + '"><div class="av">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + nick(m) + '</b><span class="sub' + (m.pending ? ' pend' : '') + '">' + esc(sub) + '</span>' +
          (m.roles.length ? '<span class="sub">' + esc(m.roles.join(', ')) + '</span>' : '') + (m.status !== 'Active' ? '<span class="sub">' + esc(m.status) + '</span>' : '') + '</div><span class="tag ' + (m.effSector.length ? 'b' : 'n') + '">' + esc(m.effSector.join(', ') || 'None') + '</span></button>';
      }).join('') : '<div class="empty">No members yet.</div>') + '</div>';
      return o;
    }
    var tabs = memTabs();
    if (isWide()) { o.body = tabs + encTable(); o.mainClass = 'mainwide'; return o; }
    o.body = tabs + '<p class="note">Tap a member to edit, place in a group, mark missing or archive.</p><div class="card list">' + (S.members.length ? S.members.map(function (m) {
      return '<button class="item btnrow" data-a="memAct" data-id="' + esc(m.id) + '"><div class="av">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + nick(m) + '</b><span class="sub">' +
        esc([S.groupId === 'ALL' ? groupName(m.groupId) || 'No group yet' : '', m.effSector.join(', '), m.roles.join(', ')].filter(Boolean).join(' · ') || '—') + '</span>' + (m.pending ? '<span class="sub pend">' + esc(m.pending.summary) + ' · waiting ' + esc(m.pending.stage) + '</span>' : '') + '</div>' +
        '<span class="tag ' + (m.status === 'Active' ? 'b' : m.status === 'Inactive' ? 'a' : 'x') + '">' + esc(m.status) + '</span></button>';
    }).join('') : '<div class="empty">No members in this group yet.</div>') + '</div>';
    return o;
  }
  // ───────────── Member lists (newly baptized, transferred, missing, archived) ─────────────
  function memTabs() {
    var c = S.mlists ? S.mlists.counts : {};
    var t = [['all', 'All members'], ['baptized', 'Newly baptized'], ['transferred', 'Transferee'], ['missing', 'Missing'], ['archived', 'Archived']];
    return '<div class="seg memtabs" role="tablist">' + t.map(function (x) {
      var n = x[0] === 'all' ? '' : (c[x[0]] != null ? ' · ' + c[x[0]] : '');
      var warn = (x[0] === 'baptized' && c.overYear) ? ' <b class="badge">' + c.overYear + '</b>' : '';
      return '<button role="tab" aria-selected="' + (S.memTab === x[0]) + '" class="' + (S.memTab === x[0] ? 'on' : '') + '" data-a="memTab" data-t="' + x[0] + '">' + x[1] + n + warn + '</button>';
    }).join('') + '</div>';
  }
  function ageText(days) {
    if (days < 14) return days + ' day' + (days === 1 ? '' : 's');
    if (days < 60) return Math.floor(days / 7) + ' weeks';
    var mo = Math.floor(days / 30.44);
    return mo < 12 ? mo + ' months' : Math.floor(mo / 12) + ' yr ' + (mo % 12 ? (mo % 12) + ' mo' : '');
  }
  function memRow(m, sub, tag, extra) {
    return '<button class="item btnrow" data-a="memAct" data-id="' + esc(m.id) + '"><div class="av">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + nick(m) + '</b><span class="sub">' + esc(sub) + '</span>' + (extra || '') + '</div>' + tag + '</button>';
  }
  function memList() {
    var L = S.mlists;
    if (!L) return loadingCard();
    var t = S.memTab, b = '';
    if (t === 'baptized') {
      b += '<p class="note">Members baptized within the last year. Once a member passes one year, they should be placed in a regular group.</p>';
      if (L.counts.overYear) b += '<div class="banner">' + icon('alert', 16) + ' ' + L.counts.overYear + ' member' + (L.counts.overYear > 1 ? 's are' : ' is') + ' past one year since baptism and should be placed in a group.</div>';
      b += L.baptized.length ? '<div class="card list">' + L.baptized.map(function (m) {
        var tag = m.overYear ? '<span class="tag a">Over 1 year · place in a group</span>' : m.groupId ? '<span class="tag n">' + esc(m.groupName) + '</span>' : '<span class="tag b">No group yet</span>';
        return memRow(m, 'Baptized ' + fmtDate(m.baptismDate, false) + ', ' + m.baptismDate.slice(0, 4) + ' · ' + ageText(m.daysSince), tag);
      }).join('') + '</div>' : '<div class="card empty">No one baptized in the last year.</div>';
    } else if (t === 'transferred') {
      b += '<p class="note">Transferees from another Local who are not yet in a group. They leave this list once placed in a group.</p>';
      b += L.transferred.length ? '<div class="card list">' + L.transferred.map(function (m) {
        return memRow(m, 'From ' + (m.transferFrom || '—') + ' · ' + fmtDate(m.transferDate, false) + ', ' + String(m.transferDate).slice(0, 4), '<span class="tag b">No group yet</span>');
      }).join('') + '</div>' : '<div class="card empty">No transferees waiting for a group.</div>';
    } else if (t === 'missing') {
      b += '<p class="note">Missing members are off the attendance lists. Group Servants report them; an Editor confirms.</p>';
      b += L.missing.length ? '<div class="card list">' + L.missing.map(function (m) {
        if (m.pending && m.pending.type === 'member_standing') return memRow(m, 'Reported by ' + m.pending.by + (m.groupName ? ' · ' + m.groupName : ''), '<span class="tag x">Reported · waiting ' + esc(m.pending.stage) + '</span>');
        return memRow(m, 'Missing since ' + fmtDate(m.standingDate, false) + ', ' + String(m.standingDate).slice(0, 4) + (m.groupName ? ' · ' + m.groupName : ''), '<span class="tag a">Missing</span>',
          m.standingNote ? '<span class="sub">' + esc(m.standingNote) + '</span>' : '');
      }).join('') + '</div>' : '<div class="card empty">No missing members.</div>';
    } else {
      b += '<p class="note">Removed members are kept here for the record, by reason, and left out of lists, counts and attendance. Removing is requested by an Editor and approved by an Admin.</p>';
      var cats = [], byCat = {};
      L.archived.forEach(function (m) { var k = m.standingReason || 'Archived'; if (!byCat[k]) { byCat[k] = []; cats.push(k); } byCat[k].push(m); });
      var order = ['Deceased', 'Transferred to', 'Excommunicated', 'Archived', 'Other reason'];
      cats.sort(function (a, b) { var ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib); });
      b += L.archived.length ? '<div class="chips-s">' + cats.map(function (k) { return '<span class="tag n">' + esc(k) + ' · ' + byCat[k].length + '</span>'; }).join('') + '</div>' + cats.map(function (k) {
        return '<div class="sec-h"><h2>' + esc(k) + '</h2><span>' + byCat[k].length + '</span></div><div class="card list">' + byCat[k].map(function (m) {
          return memRow(m, (m.standingNote ? m.standingNote + ' · ' : '') + fmtDate(m.standingDate, false) + ', ' + String(m.standingDate).slice(0, 4) + (m.groupName ? ' · was in ' + m.groupName : ''),
            m.pending ? '<span class="tag x">Restore · waiting Admin</span>' : '<span class="tag n">' + esc(k) + '</span>');
        }).join('') + '</div>';
      }).join('') : '<div class="card empty">No archived members.</div>';
    }
    return b;
  }

  function encTable() {
    var e = S.enc, changed = e.rows.filter(encChanged).length;
    var h = '<p class="note">Edit directly in the table; <b>Tab</b> moves to the next cell. Tap a row number for missing, archive and more.</p>';
    h += '<section class="card tablewrap enc"><table class="tbl enc-t"><thead><tr><th class="n">#</th><th>Name</th><th>Group</th><th>Sector</th><th>Church duties</th><th>Birthdate ' + icon('lock', 12) + '</th><th>Date of baptism</th><th>Status</th><th>Row</th></tr></thead><tbody>';
    h += e.rows.map(function (r, i) {
      var lock = r.pending ? ' disabled' : '';
      var ch = encChanged(r), err = e.errors[i];
      var tag = r.pending ? '<span class="tag x">Waiting ' + esc(r.pending.stage) + '</span>' : err ? '<span class="tag a" title="' + esc(err) + '">Error</span>' : ch ? '<span class="tag ' + (r.id ? 'x' : 'b') + '">' + (r.id ? 'Edited' : 'New') + '</span>' : (r.id ? '<span class="tag n">Saved</span>' : '');
      return '<tr class="' + (ch ? 'chg' : '') + (err ? ' errrow' : '') + '"><td class="n">' + (r.id ? '<button class="morebtn" data-a="memAct" data-id="' + esc(r.id) + '" aria-label="More for ' + esc(r.fullName) + '" title="Mark missing, archive, edit">' + (i + 1) + ' ⋯</button>' : (i + 1)) + '</td>' +
        '<td><input class="cellin" aria-label="Name, row ' + (i + 1) + '" data-enc="fullName" data-i="' + i + '" value="' + esc(r.fullName) + '" placeholder="' + (r.id ? '' : 'Type a name…') + '"' + lock + '>' +
          '<input class="cellin nickin" aria-label="Nickname, row ' + (i + 1) + '" data-enc="nickname" data-i="' + i + '" value="' + esc(r.nickname) + '" placeholder="Nickname (optional)"' + lock + '></td>' +
        '<td><select class="cellin" aria-label="Group, row ' + (i + 1) + '" data-enc="groupId" data-i="' + i + '"' + lock + '><option value=""' + (r.groupId ? '' : ' selected') + '>No group yet</option>' + S.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === r.groupId ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') + '</select></td>' +
        '<td><div class="sectg">' + SECTORS.map(function (s) {
          var on = r.sector.indexOf(s[0]) >= 0, auto = !on && s[0] === 'SC' && r.effSector.indexOf('SC') >= 0;
          return '<button class="tg' + (on ? ' on' : '') + (auto ? ' auto' : '') + '" title="' + esc(s[1]) + (auto ? ' (automatic, 60+)' : '') + '" aria-pressed="' + on + '" data-a="encSector" data-i="' + i + '" data-s="' + s[0] + '"' + lock + '>' + s[0] + '</button>';
        }).join('') + '</div></td>' +
        '<td><button class="cellbtn" data-a="encRoles" data-i="' + i + '"' + lock + '>' + esc(posSummary(r.roles, r.positions) || '—') + ' <span>▾</span></button></td>' +
        '<td><input type="date" class="cellin" aria-label="Birthdate, row ' + (i + 1) + '" data-enc="birthdate" data-i="' + i + '" value="' + esc(r.birthdate) + '" max="' + todayStr() + '"' + lock + '></td>' +
        '<td><input type="date" class="cellin" aria-label="Date of baptism, row ' + (i + 1) + '" data-enc="baptismDate" data-i="' + i + '" value="' + esc(r.baptismDate) + '" max="' + todayStr() + '"' + lock + '></td>' +
        '<td><select class="cellin" aria-label="Status, row ' + (i + 1) + '" data-enc="status" data-i="' + i + '"' + lock + '>' + MSTATUS.map(function (st) { return '<option' + (st === r.status ? ' selected' : '') + '>' + st + '</option>'; }).join('') + '</select></td>' +
        '<td>' + tag + (err ? '<div class="errtxt">' + esc(err) + '</div>' : '') + '</td></tr>';
    }).join('');
    h += '</tbody></table></section>';
    h += '<div class="encbar"><span class="note">' + e.rows.filter(function (r) { return r.id; }).length + ' members · ' + changed + ' changed</span>' +
      '<span class="grow"></span>' + (changed ? '<button class="btn sm plain" data-a="encUndo">Undo changes</button>' : '') +
      '<button class="btn sm" data-a="encSave"' + (changed ? '' : ' disabled') + '>' + 'Save ' + changed + ' row' + (changed === 1 ? '' : 's') + '</button></div>';
    return h;
  }

  // ───────────── To do (approvals & concerns) ─────────────
  function vTodo() {
    var o = { title: 'To do', sub: esc(S.user.role) };
    var rq = S.requests, cs = S.concerns;
    if (!rq) { o.body = loadingCard(); return o; }
    var openC = cs.filter(function (c) { return c.status !== 'Resolved' && c.fromUser !== S.user.username; });
    var segs = [['approvals', 'Approvals (' + rq.waiting.length + ')'], ['concerns', 'Concerns (' + openC.length + ')'], ['mine', isAdmin() ? 'Decided' : 'My requests']];
    var b = '<div class="seg" role="tablist">' + segs.map(function (s) { return '<button role="tab" aria-selected="' + (S.todoTab === s[0]) + '" class="' + (S.todoTab === s[0] ? 'on' : '') + '" data-a="todoTab" data-t="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>';
    if (S.todoTab === 'approvals') {
      b += rq.waiting.length ? '<div class="cardgrid">' + rq.waiting.map(function (r) {
        var editorStage = r.stage === 'Editor', isStatus = r.type === 'status_set';
        return '<div class="card pad req"><div class="sec-h"><b>' + esc(r.summary) + '</b>' + urgTag(r.urgency) + '</div><div class="details">' + esc(r.details) + '</div>' +
          '<span class="sub">by ' + esc(r.by) + ' (' + esc(r.byRole) + ') · ' + esc(ago(r.at)) + (r.note ? ' · ' + esc(r.note) : '') + '</span>' +
          '<div class="row2"><button class="btn sm" data-a="approve" data-id="' + esc(r.id) + '">' + (isStatus ? (editorStage ? 'Confirm & send to Admin' : 'Note & post final') : (editorStage ? 'Approve & send to Admin' : 'Approve')) + '</button><button class="btn sm danger" data-a="reject" data-id="' + esc(r.id) + '">Reject…</button></div></div>';
      }).join('') + '</div>' : '<div class="card empty">Nothing waiting for your approval.</div>';
    } else if (S.todoTab === 'concerns') {
      b += '<button class="btn sm" style="align-self:flex-start" data-a="newConcern">+ Send a concern</button>';
      b += cs.length ? '<div class="cardgrid">' + cs.map(function (c) {
        var mine = c.fromUser === S.user.username;
        return '<div class="card pad req' + (c.status === 'Resolved' ? ' dim' : '') + '"><div class="sec-h"><b>' + esc(c.title) + '</b>' + urgTag(c.urgency) + '</div>' + (c.details ? '<div class="details">' + esc(c.details) + '</div>' : '') +
          '<span class="sub">' + (mine ? 'You sent this to ' + esc(c.sendTo) : 'from ' + esc(c.from) + (c.group ? ' · ' + esc(c.group) : '') + ' (' + esc(c.fromRole) + ')' + (c.assignedName ? ' · assigned to ' + (c.assignedTo === S.user.username ? 'you' : esc(c.assignedName)) : '')) + ' · ' + esc(ago(c.at)) + '</span>' +
          (c.reply ? '<span class="sub"><b>Reply:</b> ' + esc(c.reply) + '</span>' : '') +
          '<div class="sec-h"><span class="tag ' + (c.status === 'Resolved' ? 'p' : c.status === 'Seen' ? 'b' : 'x') + '">' + esc(c.status) + (c.updatedBy ? ' · ' + esc(c.updatedBy) : '') + '</span>' +
          (!mine && c.status !== 'Resolved' ? '<span class="btns">' + (c.status === 'Sent' ? '<button class="btn sm plain" data-a="concernSeen" data-id="' + esc(c.id) + '">Mark seen</button>' : '') + '<button class="btn sm plain" data-a="concernAssign" data-id="' + esc(c.id) + '">Assign…</button><button class="btn sm" data-a="concernResolve" data-id="' + esc(c.id) + '">Resolve…</button></span>' : '') + '</div></div>';
      }).join('') + '</div>' : '<div class="card empty">No concerns.</div>';
    } else {
      var list = isAdmin() ? rq.decided : rq.mine;
      b += list.length ? '<div class="card list">' + list.map(function (r) {
        return '<div class="item"><div class="grow"><b>' + esc(r.summary) + '</b><span class="sub">' + esc(isAdmin() ? 'by ' + r.by + ' · ' : '') + esc(ago(r.at)) + (r.note ? ' · ' + esc(r.note) : '') + '</span></div>' +
          '<span class="tag ' + (r.status === 'Approved' ? 'p' : r.status === 'Rejected' ? 'a' : r.status === 'Pending' ? 'x' : 'n') + '">' + esc(r.status === 'Pending' ? 'Waiting ' + r.stage : r.status) + '</span>' +
          (r.status === 'Pending' && !isAdmin() ? '<button class="btn sm plain" data-a="cancelReq" data-id="' + esc(r.id) + '">Cancel</button>' : '') + '</div>';
      }).join('') + '</div>' : '<div class="card empty">Nothing here yet.</div>';
    }
    o.body = b;
    return o;
  }

  // ───────────── Group tasks ─────────────
  function vTasks() {
    var o = { title: 'Group tasks', sub: 'Tasks posted to Group Servants', right: '<button class="btn sm gold" data-a="newTask">+ New task</button>' };
    var d = S.tasks;
    if (!d) { o.body = loadingCard(); return o; }
    var all = d.tasks;
    if (S.selTask >= all.length) S.selTask = 0;
    var list = '<section class="card tlist">' + (all.length ? all.map(function (t, i) {
      var pct = t.total ? Math.round(t.doneCount * 100 / t.total) : 0;
      return '<button class="titem' + (i === S.selTask ? ' on' : '') + '" data-a="selTask" data-i="' + i + '"><div class="sec-h">' + urgTag(t.urgency) + '<b class="grow">' + esc(t.title) + '</b></div>' +
        '<div class="pbar"><i style="width:' + pct + '%;background:' + (t.complete ? 'var(--p-fg)' : 'var(--gold)') + '"></i></div><span class="sub">' + t.doneCount + ' / ' + t.total + ' groups done' + (t.dueDate ? ' · due ' + esc(fmtDate(t.dueDate, false)) : '') + ' · by ' + esc(t.by) + '</span></button>';
    }).join('') : '<div class="empty">No tasks yet.</div>') +
      d.pending.map(function (p) { return '<div class="titem wait"><div class="sec-h">' + urgTag(p.urgency) + '<b class="grow">' + esc(p.title) + '</b></div><span class="sub">Waiting Admin approval · by ' + esc(p.by) + '</span></div>'; }).join('') + '</section>';
    var t = all[S.selTask], det = '';
    if (t) {
      det = '<section class="card pad tdetail"><div class="sec-h"><div><h2 class="h2">' + esc(t.title) + '</h2><span class="sub">' + esc([t.dueDate ? 'Due ' + fmtDateY(t.dueDate) : '', 'by ' + t.by].filter(Boolean).join(' · ')) + '</span></div>' +
        (isAdmin() ? '<button class="btn sm danger" data-a="delTask" data-id="' + esc(t.id) + '">Delete</button>' : '') + '</div>' + (t.details ? '<p class="details">' + esc(t.details) + '</p>' : '') +
        '<div class="chips-s"><span class="tag p">' + t.doneCount + ' done</span><span class="tag a">' + (t.total - t.doneCount) + ' still pending</span>' +
          (t.total - t.doneCount ? '<button class="btn sm gold" data-a="followUp" data-id="' + esc(t.id) + '" data-g="ALL">Follow up all pending (' + (t.total - t.doneCount) + ')</button>' : '') + '</div><div class="ggrid">' + t.groups.map(function (g) {
          return '<div class="gcell ' + (g.done ? 'done' : 'pend') + '"><span class="dotm">' + (g.done ? '✓' : '!') + '</span><div class="grow"><b>' + esc(g.name) + '</b><span class="sub">' + (g.done ? 'Done ' + esc(fmtDate(g.doneAt, false)) + ' · ' + esc(g.doneBy) : 'Pending · GS ' + esc(g.gs || '—')) + '</span>' +
            (g.followUp ? '<span class="sub fu">Followed up ' + (g.followUp.count > 1 ? g.followUp.count + '× · last ' : '') + esc(ago(g.followUp.at)) + ' by ' + esc(g.followUp.by) + '</span>' : '') + '</div>' +
            '<div class="gbtns">' + (g.done ? '' : '<button class="btn sm plain" data-a="followUp" data-id="' + esc(t.id) + '" data-g="' + esc(g.groupId) + '">Follow up</button>') +
            '<button class="link" data-a="tickFor" data-id="' + esc(t.id) + '" data-g="' + esc(g.groupId) + '" data-done="' + (g.done ? '0' : '1') + '">' + (g.done ? 'Reopen' : 'Mark done') + '</button></div></div>';
        }).join('') + '</div></section>';
    }
    o.body = '<div class="split">' + list + det + '</div>';
    return o;
  }

  // ───────────── Calendar (manage) ─────────────
  function vCalendar() {
    return { title: 'Calendar', sub: isAdmin() ? 'Activities you add are posted right away' : 'Activities you add wait for Admin approval',
      right: '<button class="btn sm gold" data-a="newActivity">+ Add activity</button>', body: '<section class="card pad calwrap">' + calendarHtml(S.cal, true) + '</section>' +
        (S.cal ? '<section class="card list">' + S.cal.items.filter(function (e) { return e.kind === 'activity'; }).map(function (e) {
          return '<div class="item"><div class="grow"><b>' + esc(e.title) + '</b><span class="sub">' + esc([fmtDate(e.date) + (e.endDate ? ' – ' + fmtDate(e.endDate) : ''), e.time, e.place].filter(Boolean).join(' · ')) + (e.approved ? '' : ' · waiting approval' + (e.by ? ' (' + esc(e.by) + ')' : '')) + '</span></div>' +
            (e.approved ? '<button class="btn sm plain" data-a="editActivity" data-id="' + esc(e.id) + '">Edit</button><button class="btn sm danger" data-a="delActivity" data-id="' + esc(e.id) + '">Delete</button>' : '<span class="tag x">Waiting</span>') + '</div>';
        }).join('') + '</section>' : '') };
  }

  // ───────────── Manage ─────────────
  function vManage() {
    var t = S.manageTab;
    var segs = [['groups', 'Groups'], ['gatherings', 'Gatherings']];
    segs.push(['users', 'Users']);
    if (isAdmin()) segs.push(['settings', 'Settings']);
    var b = '<div class="seg" role="tablist">' + segs.map(function (s) { return '<button role="tab" aria-selected="' + (t === s[0]) + '" class="' + (t === s[0] ? 'on' : '') + '" data-a="mTab" data-t="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>';
    if (!isAdmin() && t !== 'users') b += '<div class="banner">Changes you make here are sent to an Admin for approval.</div>';
    if (t === 'groups') {
      var gs = S.allGroups;
      b += '<button class="btn" data-a="editGroup">+ Add group</button><div class="card list">' + (gs ? (gs.length ? gs.map(function (g) {
        return '<button class="item btnrow" data-a="editGroup" data-id="' + esc(g.id) + '"><div class="grow"><b>' + esc(g.name) + '</b><span class="sub">' + g.memberCount + ' members · GS: ' + esc(g.servants.join(', ') || 'none yet') + '</span></div>' + (g.status === 'Inactive' ? '<span class="tag n">Inactive</span>' : '') + '</button>';
      }).join('') : '<div class="empty">No groups yet.</div>') : '<div class="empty">Loading…</div>') + '</div>';
    } else if (t === 'gatherings') {
      b += '<button class="btn" data-a="addSpecial">+ Add special gathering</button><div class="card list">' + (S.specials ? (S.specials.length ? S.specials.map(function (e) {
        return '<div class="item"><div class="grow"><b>' + esc(e.title) + '</b><span class="sub">' + esc(fmtDate(e.startDate)) + (e.days > 1 ? ' – ' + esc(fmtDate(e.endDate)) + ' · ' + e.days + ' days' : '') + '</span></div><span class="tag ' + (e.type === 'CMB' ? 'x' : 'b') + '">' + (e.type === 'CMB' ? 'WS-PM' : 'SPBB') + '</span>' +
          '<button class="btn sm danger" data-a="delSpecial" data-id="' + esc(e.eventId) + '">Delete</button></div>';
      }).join('') : '<div class="empty">No special gatherings scheduled.</div>') : '<div class="empty">Loading…</div>') + '</div>';
    } else if (t === 'users') {
      var us = S.users || [], pend = us.filter(function (u) { return u.status === 'Pending' || u.status === 'Pending Admin'; }), act = us.filter(function (u) { return u.status === 'Active' || u.status === 'Disabled'; });
      b += '<button class="btn" data-a="addUser">+ Add user</button>' + (isAdmin() ? '' : '<p class="note">Users you add are sent to an Admin for approval. Registrations are confirmed by an Editor first, then approved by an Admin.</p>');
      var need = us.filter(function (u) { return u.status === 'Needs Username'; });
      if (need.length) {
        b += '<div class="sec-h"><h2>GS accounts · set username</h2><span>' + need.length + '</span></div><p class="note">Created when a member is tagged GS. Check the username and group, then save' + (isAdmin() ? '. It becomes active at once.' : ' to send it to an Admin for approval.') + ' First sign-in PIN is 123456; they will be asked to change it.</p>';
        b += '<div class="cardgrid">' + need.map(function (u) {
          var k = esc(u.username);
          return '<div class="card pad"><div><b>' + esc(u.fullName) + '</b><div class="note">' + esc(u.addedBy || '') + '</div></div>' +
            '<div class="steps"><span class="on">1 · Tagged GS</span>→<span>2 · Editor sets username</span>→<span>3 · Admin final</span></div>' +
            '<div class="row2"><div class="field"><label for="gu-' + k + '">Username</label><input class="input" id="gu-' + k + '" value="' + k + '" autocapitalize="off"></div>' +
            '<div class="field"><label for="gg-' + k + '">Group</label><select class="select" id="gg-' + k + '"><option value="">—</option>' + groupOpts(u.groupId || '') + '</select></div></div>' +
            '<div class="row2"><button class="btn sm" data-a="setGsAccount" data-u="' + k + '">' + (isAdmin() ? 'Save & activate' : 'Save & send to Admin') + '</button><button class="btn sm plain" data-a="decline" data-u="' + k + '">Not a GS user</button></div></div>';
        }).join('') + '</div>';
      }
      b += '<div class="sec-h"><h2>Waiting for approval</h2><span>' + pend.length + '</span></div>';
      b += pend.length ? '<div class="cardgrid">' + pend.map(function (u) {
        var atEditor = u.status === 'Pending';
        var canAct = isAdmin() ? (!atEditor || !S.editorsExist) : atEditor;
        var stageTxt = atEditor ? 'Registered · waiting for an Editor to confirm' : (u.addedBy ? 'Added by ' + u.addedBy : 'Confirmed by ' + u.confirmedBy) + ' · waiting for Admin approval';
        var h = '<div class="card pad"><div><b>' + esc(u.fullName) + '</b><div class="note">@' + esc(u.username) + ' · ' + esc((u.createdAt || '').slice(0, 10)) + '</div></div>' +
          '<div class="steps"><span class="on">1 · ' + (u.addedBy ? 'Added' : 'Registered') + '</span>→<span class="' + (atEditor ? '' : 'on') + '">2 · Editor</span>→<span>3 · Admin final</span></div><span class="sub pend">' + esc(stageTxt) + '</span>';
        if (canAct) {
          h += '<div class="row2"><div class="field"><label for="pr-' + esc(u.username) + '">Role</label><select class="select" id="pr-' + esc(u.username) + '">' + roleOpts(u.role || 'GS') + '</select></div>' +
            '<div class="field"><label for="pg-' + esc(u.username) + '">Group</label><select class="select" id="pg-' + esc(u.username) + '"><option value="">—</option>' + groupOpts(u.groupId || '') + '</select></div></div>' +
            (isAdmin() && atEditor ? '<p class="note">No Editors yet, so you can approve this directly.</p>' : '') +
            '<div class="row2"><button class="btn sm" data-a="' + (isAdmin() ? 'approveUser' : 'confirmUser') + '" data-u="' + esc(u.username) + '">' + (isAdmin() ? 'Approve' : 'Confirm & send to Admin') + '</button>' +
            '<button class="btn sm plain" data-a="decline" data-u="' + esc(u.username) + '">Decline</button></div>';
        } else if (isAdmin() && atEditor) {
          h += '<button class="btn sm plain" data-a="decline" data-u="' + esc(u.username) + '">Decline</button>';
        } else if (u.role) h += '<span class="sub">Role: ' + esc(u.role) + (u.groupName ? ' · ' + esc(u.groupName) : '') + '</span>';
        return h + '</div>';
      }).join('') + '</div>' : '<div class="card empty">Nobody waiting for approval.</div>';
      b += '<div class="sec-h"><h2>All users</h2><span>' + act.length + '</span></div><div class="card list">' + act.map(function (u) {
        var inner = '<div class="grow"><b>' + esc(u.fullName) + '</b><span class="sub">@' + esc(u.username) + (u.groupName ? ' · ' + esc(u.groupName) : '') + '</span></div>' +
          '<span class="tag ' + (u.status === 'Disabled' ? 'n' : u.role === 'Admin' ? 'x' : u.role === 'Editor' ? 'p' : 'b') + '">' + esc(u.status === 'Disabled' ? 'Disabled' : u.role) + '</span>';
        return isAdmin() ? '<button class="item btnrow" data-a="editUser" data-u="' + esc(u.username) + '">' + inner + '</button>' : '<div class="item">' + inner + '</div>';
      }).join('') + '</div>';
    } else if (t === 'settings') {
      var info = S.home && S.home.info || {};
      b += '<form data-f="settings" class="card pad" style="display:flex;flex-direction:column;gap:14px;max-width:560px"><h2 class="h2">Summary info (shown on every dashboard)</h2>' +
        '<div class="field"><label for="st-a">Local address</label><input id="st-a" name="address" class="input" value="' + esc(info.address || '') + '"></div>' +
        '<div class="field"><label for="st-p">Contact number</label><input id="st-p" name="phone" class="input" value="' + esc(info.phone || '') + '"></div>' +
        '<div class="field"><label for="st-c">Contact person</label><input id="st-c" name="person" class="input" value="' + esc(info.person || '') + '"></div>' +
        '<button class="btn" type="submit">Save</button></form>';
    }
    return { title: 'Manage', sub: esc(S.user.role), body: b };
  }
  function roleOpts(sel) { return ['GS', 'Editor', 'Admin'].map(function (r) { return '<option' + (r === sel ? ' selected' : '') + '>' + r + '</option>'; }).join(''); }
  function groupOpts(sel) { return S.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === sel ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join(''); }

  function vAccount() {
    var u = S.user;
    return { title: esc(u.fullName), sub: '@' + esc(u.username), body: '<div class="card list" style="max-width:480px"><div class="item"><div class="grow"><span class="sub">Role</span><b>' + esc(u.role) + '</b></div></div>' +
      (u.groupName ? '<div class="item"><div class="grow"><span class="sub">Group</span><b>' + esc(u.groupName) + '</b></div></div>' : '') + '</div>' +
      pinForm(false) + '<button class="btn plain" style="max-width:480px" data-a="signOut">Sign out</button><p class="note">' + APP_NAME + ' (' + APP_SHORT + ') v1.0' + '</p>' };
  }
  function vMore() {
    var items = [['overview', 'Attendance overview', 'grid'], ['registration', 'Registration', 'userplus'], ['monitor', 'Monitoring', 'pulse'], ['tasks', 'Group tasks', 'list'], ['calendar', 'Calendar', 'cal'], ['manage', 'Manage', 'gear'], ['account', 'Account', 'user']];
    return { title: 'More', sub: esc(S.user.role), body: '<div class="card list">' + items.map(function (i) {
      return '<button class="item btnrow" data-a="nav" data-v="' + i[0] + '">' + icon(i[2]) + '<div class="grow"><b>' + i[1] + '</b></div><span class="muted">›</span></button>';
    }).join('') + '</div>' };
  }
  // ───────────── Status monitor ─────────────
  var CASES = ['Urgent', 'Need Action', 'Actioned'];
  function caseTag(c) { return c ? '<span class="tag c-' + esc(c.toLowerCase().replace(' ', '-')) + '">' + esc(c) + '</span>' : '<span class="tag n">Not set</span>'; }
  function statusTag(st) { return '<span class="tag ' + (st === 'Active' ? 'b' : st === 'Inactive' ? 'a' : st === 'Suspended' ? 'susp' : 'x') + '">' + esc(st) + '</span>'; }
  var VIEWS = { monitor: vMonitor, registration: vRegistration, dash: vDash, alerts: vAlerts, overview: vOverview, attend: vAttend, members: vMembers, todo: vTodo, tasks: vTasks, calendar: vCalendar, manage: vManage, account: vAccount, more: vMore };
  // ───────────── Dashboard (pie, committees, sectors, alert tablets, to do) ─────────────
  var PIE_COLORS = { Active: '#2E9E5B', 'On and off': '#E8A317', Inactive: '#D64545', Suspended: '#7B5EA7', Missing: '#8A94A3' };
  function pieSvg(parts) {
    var total = parts.reduce(function (n, p) { return n + p.n; }, 0);
    var R = 70, C = 2 * Math.PI * R, off = 0, svg = '';
    if (!total) return '<svg viewBox="0 0 200 200" class="pie" role="img" aria-label="No members yet"><circle cx="100" cy="100" r="70" fill="none" stroke="#E8ECF1" stroke-width="44"></circle></svg>';
    parts.forEach(function (p) {
      if (!p.n) return;
      var len = C * p.n / total;
      svg += '<circle cx="100" cy="100" r="' + R + '" fill="none" stroke="' + p.color + '" stroke-width="44" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 100 100)"></circle>';
      var pct = Math.round(p.n * 100 / total);
      if (pct >= 5) {
        var mid = (off + len / 2) / C * 2 * Math.PI - Math.PI / 2;
        svg += '<text x="' + (100 + R * Math.cos(mid)).toFixed(1) + '" y="' + (100 + R * Math.sin(mid) + 4).toFixed(1) + '" text-anchor="middle" class="pie-t">' + pct + '%</text>';
      }
      off += len;
    });
    return '<svg viewBox="0 0 200 200" class="pie" role="img" aria-label="' + esc(parts.map(function (p) { return p.label + ' ' + Math.round(p.n * 100 / total) + '%'; }).join(', ')) + '">' + svg +
      '<text x="100" y="98" text-anchor="middle" class="pie-c">' + total + '</text><text x="100" y="116" text-anchor="middle" class="pie-s">members</text></svg>';
  }
  function vDash() {
    var h = S.home, u = S.user;
    var o = { title: 'Dashboard', sub: esc(isMgr() ? u.role + ' · ' + (h ? h.scopeName : '') : 'Group Servant · ' + (u.groupName || '')),
      extra: isMgr() ? groupPicker('dashScope', S.dashScope, true) : '' };
    if (!isMgr() && !u.groupId) { o.body = '<div class="card empty">You are not assigned to a group yet. Ask an Admin.</div>'; return o; }
    if (!h) { o.body = loadingCard(); return o; }
    var c = h.counts, b = '';
    b += '<section class="card infostrip"><span>' + icon('church', 16) + ' ' + esc(h.info.address || 'No address yet') + '</span><span>☎ ' + esc(h.info.phone || '—') + '</span><span>' + icon('user', 16) + ' ' + esc(h.info.person || '—') + '</span>' +
      (isAdmin() ? '<button class="link" data-a="editInfo">Edit</button>' : '') + '</section>';
    var parts = [{ label: 'Active', n: c.active }, { label: 'On and off', n: c.onoff }, { label: 'Inactive', n: c.inactive }, { label: 'Suspended', n: c.suspended || 0 }, { label: 'Missing', n: c.missing || 0 }]
      .map(function (p) { p.color = PIE_COLORS[p.label]; return p; });
    b += '<div class="dash2">';
    b += '<section class="card pad pie-p"><h2 class="h2">' + (h.scope === 'ALL' ? 'Membership summary' : esc(h.scopeName) + ' membership') + '</h2><div class="pie-wrap">' + pieSvg(parts) +
      '<div class="pie-legend">' + parts.map(function (p) { return '<button class="lrow click" data-a="roster" data-t="status" data-k="' + p.label + '"><span><i style="background:' + p.color + '"></i>' + p.label + '</span><b>' + p.n + '</b></button>'; }).join('') +
      '<button class="lrow click tot" data-a="roster" data-t="status" data-k="registered"><span>Total registered</span><b>' + c.registered + '</b></button><button class="lrow click" data-a="roster" data-t="status" data-k="newly"><span>Newly baptized <small>(within 1 year)</small></span><b>' + c.newlyBaptised + '</b></button></div></div></section>';
    b += '<section class="card pad com-p"><h2 class="h2">Committee membership</h2><div class="cgrid2">' + ROLES.map(function (r) {
      return '<button class="lrow click" data-a="roster" data-t="committee" data-k="' + esc(r) + '"><span>' + esc(r === 'GS' ? 'Group Servants' : r === 'Officer' ? 'Officers' : r === 'Youth Officer' ? 'Youth Officers' : r) + '</span><b>' + (h.committees[r] || 0) + '</b></button>';
    }).join('') + '</div></section>';
    b += '<section class="card pad sec-p"><h2 class="h2">Sector membership</h2>' + SECTORS.map(function (s) {
      var n = h.sectors[s[0]] || 0, max = Math.max(1, h.sectors.SC, h.sectors.PWD, h.sectors['SP-W']);
      return '<button class="srow click" data-a="roster" data-t="sector" data-k="' + s[0] + '"><span>' + esc(s[1]) + ' <small>(' + s[0] + ')</small></span><div class="sbar"><i style="width:' + Math.round(n * 100 / max) + '%"></i></div><b>' + n + '</b></button>';
    }).join('') + '</section>';
    b += '</div><div class="dash3">';
    b += alertTablets(h);
    b += isMgr() ? mgrTodo(h) : gsTodo(h);
    b += '</div>';
    var mem = h.memorials || [];
    b += '<section class="card pad"><div class="sec-h"><h2>Celebrations' + (mem.length ? ' and remembrance' : '') + '</h2><span>from 3 days before until a month after</span></div>' +
      (mem.length ? '<div class="celebs">' + mem.map(memorialCard).join('') + '</div>' : '') +
      (h.celebrations.length ? '<div class="celebs">' + h.celebrations.map(celebCard).join('') + '</div>' : (mem.length ? '' : '<div class="empty">No birthdays or baptism anniversaries right now.</div>')) + '</section>';
    b += '<section class="card pad calwrap">' + calendarHtml(h.calendar, false) + '</section>';
    o.body = b;
    return o;
  }
  function memorialCard(c) {
    var d = new Date(c.date + 'T00:00:00Z');
    return '<div class="celeb memorial"><div class="cal-ic"><span>' + MONTHS[d.getUTCMonth()].toUpperCase() + '</span><b>' + d.getUTCDate() + '</b></div>' +
      '<div class="grow"><small class="mem-l">In loving memory</small><b>' + esc(c.name) + nick(c) + (h_scopeAll() && c.group ? ' <small>· ' + esc(c.group) + '</small>' : '') + '</b>' +
      '<span class="sub">Passed away ' + (c.daysAgo === 0 ? 'today' : c.daysAgo === 1 ? 'yesterday' : c.daysAgo + ' days ago') + (c.note ? ' · ' + esc(c.note) : '') + '</span></div></div>';
  }
  function h_scopeAll() { return isMgr() && S.home && S.home.scope === 'ALL'; }
  var ALERT_CATS = [['action', 'Need of action', 'urgent for about a month', 'act'], ['urgent', 'Urgent attention', 'under 2 attendances in 2 weeks', 'urg'],
    ['followUp', 'Follow-up', 'missed a gathering this week', 'fol'], ['needsGroup', 'Needs a group', 'baptized over 1 year or transferees', 'ngr']];
  function alertTablets(h) {
    var cats = ALERT_CATS.filter(function (k) { return k[0] !== 'needsGroup' || h.needsGroup; });
    return '<section class="card pad"><div class="sec-h"><h2>Group alerts' + (h.scope === 'ALL' ? ' · all groups' : '') + '</h2><span>this week</span></div><div class="tablets">' + cats.map(function (k) {
      var n = h.alerts[k[0]] || 0;
      return '<button class="tablet ' + k[3] + (n ? '' : ' zero') + '" data-a="alertCat" data-k="' + k[0] + '"><b>' + n + '</b><span>' + k[1] + '</span><small>' + k[2] + '</small></button>';
    }).join('') + '</div><p class="note">Tap a tablet to see the groups and names.</p></section>';
  }
  function catInfo(k) { return ALERT_CATS.filter(function (x) { return x[0] === k; })[0]; }
  function alertItem(k, m) {
    if (k === 'action') return '<div class="item"><div class="av av-act">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">Urgent since ' + esc(fmtDate(m.since, false)) + ' · ' + (m.lastAttended ? 'last attended ' + esc(fmtDate(m.lastAttended, false)) : 'no attendance on record') + '</span>' + sickVisit(m.sickVisit) + '</div><span class="tag solid">' + m.weeks + ' wks</span></div>';
    if (k === 'urgent') return '<div class="item"><div class="av av-urg">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">' + (m.lastAttended ? 'Last attended ' + esc(fmtDate(m.lastAttended, false)) : 'No attendance on record') + (m.weeks > 1 ? ' · urgent ' + m.weeks + ' weeks' : '') + '</span>' + sickVisit(m.sickVisit) + '</div><span class="tag x">' + m.present + ' of ' + m.held + '</span></div>';
    return '<div class="item"><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">' + esc((m.remarks || []).join(', ')) + '</span>' + sickVisit(m.sickVisit) + '</div><div class="cells">' + m.cells.map(function (c) {
      var mark = c.state === 'in' ? '✓' : c.state === 'out' ? '✕' : '–';
      return '<div class="cellm ' + c.state + '" title="' + esc(c.short + (c.detail ? ': ' + c.detail : '')) + '"><span>' + esc(c.short) + '</span><b>' + mark + '</b></div>';
    }).join('') + '</div></div>';
  }
  // Level 1 / level 2 pop-ups for the alert tablets
  function alertSheet(sh) {
    var h = S.home, k = sh.cat, ci = catInfo(k);
    if (k === 'needsGroup') {
      var ng = h.needsGroup;
      if (sh.sub) {
        var list = ng[sh.sub];
        return '<h3>' + (sh.sub === 'overYear' ? 'Baptized over 1 year' : 'Transferees') + ' · ' + list.length + '</h3><div class="note">Not yet placed in a group</div><div class="list">' + (list.length ? list.map(function (m) {
          return '<div class="item"><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">' + esc(sh.sub === 'overYear' ? 'Baptized ' + m.baptismDate : 'From ' + (m.from || '—') + ' · ' + (m.date || '')) + '</span></div></div>';
        }).join('') : '<div class="empty">No one.</div>') + '</div><div class="pair"><button class="btn plain" data-a="closeSheet2">Back</button><button class="btn" data-a="openMemTab" data-v="' + (sh.sub === 'overYear' ? 'baptized' : 'transferred') + '">Place in a group</button></div>';
      }
      return '<h3>Needs a group · ' + h.alerts.needsGroup + '</h3><div class="note">' + esc(ci[2]) + '</div><div class="list">' +
        [['overYear', 'Newly baptized past 1 year'], ['transferred', 'Transferees']].map(function (x) {
          return '<button class="item btnrow" data-a="alertSub" data-v="' + x[0] + '"><div class="grow"><b>' + x[1] + '</b></div><span class="tag ' + (ng[x[0]].length ? 'a' : 'n') + '">' + ng[x[0]].length + '</span><span class="muted">›</span></button>';
        }).join('') + '</div><div class="pair"><button class="btn plain" data-a="closeSheet">Close</button></div>';
    }
    var groups = h.alertGroups;
    if (sh.groupId || groups.length === 1) {
      var g = groups.filter(function (x) { return x.id === (sh.groupId || groups[0].id); })[0], names = g ? g[k] : [];
      return '<h3>' + esc(g ? g.name : '') + ' · ' + esc(ci[1]) + '</h3><div class="note">' + esc(ci[2]) + '</div><div class="list">' + (names.length ? names.map(function (m) { return alertItem(k, m); }).join('') : '<div class="empty">No one in this list.</div>') + '</div>' +
        '<div class="pair"><button class="btn plain" data-a="' + (sh.groupId && groups.length > 1 && sh.level === 2 ? 'closeSheet2' : 'closeSheet') + '">' + (sh.level === 2 ? 'Back' : 'Close') + '</button></div>';
    }
    var withAny = groups.filter(function (x) { return x[k].length; });
    return '<h3>' + esc(ci[1]) + ' · ' + h.alerts[k] + '</h3><div class="note">' + esc(ci[2]) + ' · by group</div><div class="list">' + (withAny.length ? withAny.map(function (x) {
      return '<button class="item btnrow" data-a="alertGroup" data-g="' + esc(x.id) + '"><div class="grow"><b>' + esc(x.name) + '</b></div><span class="tag ' + ci[3] + '">' + x[k].length + '</span><span class="muted">›</span></button>';
    }).join('') : '<div class="empty">No group has anyone in this list.</div>') + '</div><div class="pair"><button class="btn plain" data-a="closeSheet">Close</button></div>';
  }

  // ───────────── Registration (batch and single) ─────────────
  var REG_NEW = 'NEWLY_BAPTIZED', REG_TRANSFER = 'TRANSFERRED';
  function regBlank() { return { fullName: '', nickname: '', positions: {}, group: '', sector: [], roles: [], birthdate: '', baptismDate: '', transferFrom: '', transferDate: '' }; }
  function regInit() { if (!S.reg) S.reg = { tab: 'batch', rows: [regBlank(), regBlank(), regBlank(), regBlank(), regBlank()], errors: {}, tried: false, one: regBlank(), oneTried: false, oneError: '' }; }
  function regUsed(r) { return !!(r.fullName.trim() || r.nickname.trim() || r.group || r.sector.length || r.roles.length || r.birthdate || r.baptismDate || r.transferFrom || r.transferDate); }
  function regMissing(r) {
    var m = [];
    if (!r.fullName.trim() || !nameOk(r.fullName)) m.push('fullName');
    if (!r.group) m.push('group');
    if (!r.sector.length) m.push('sector');
    if (!r.roles.length || textPosMissing(r.roles, r.positions)) m.push('roles');
    if (!r.birthdate) m.push('birthdate');
    if (!r.baptismDate) m.push('baptismDate');
    if (r.group === REG_TRANSFER) { if (!r.transferFrom.trim()) m.push('transferFrom'); if (!r.transferDate) m.push('transferDate'); }
    return m;
  }
  var REG_LABELS = { fullName: 'Name (Surname, First Name)', group: 'Group', sector: 'Sector', roles: 'Church duties (and Officer / Youth Officer position)', birthdate: 'Birthdate', baptismDate: 'Date of baptism', transferFrom: 'Transferred from', transferDate: 'Date transferred' };
  function nameOk(n) { var p = String(n).split(','); return p.length >= 2 && p[0].trim() && p.slice(1).join(',').trim(); }
  function regGroupOpts(sel) {
    return '<option value=""' + (sel ? '' : ' selected') + ' disabled>Choose…</option>' + S.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === sel ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') +
      '<option value="' + REG_NEW + '"' + (sel === REG_NEW ? ' selected' : '') + '>Newly Baptized</option><option value="' + REG_TRANSFER + '"' + (sel === REG_TRANSFER ? ' selected' : '') + '>Transferee</option>';
  }
  function pickLabel(list) { return list.length ? (list[0] === 'None' ? 'None' : list.join(', ')) : 'Choose…'; }
  function vRegistration() {
    regInit();
    var R = S.reg, o = { title: 'Registration', sub: 'Register new members' };
    var b = '<div class="seg" role="tablist">' + [['batch', 'Batch register'], ['single', 'Single register']].map(function (t) {
      return '<button role="tab" aria-selected="' + (R.tab === t[0]) + '" class="' + (R.tab === t[0] ? 'on' : '') + '" data-a="regTab" data-t="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div>';
    if (R.tab === 'single') { o.body = b + regSingle(); return o; }
    var used = R.rows.filter(regUsed).length;
    b += '<p class="note">Write names as <b>Surname, First Name</b> (for example <i>Dela Cruz, Juan</i>). Fill in <b>every field</b> of each row. Choose <b>None</b> for Sector or Church duties when it does not apply. Choose <b>Newly Baptized</b> or <b>Transferee</b> in Group for members not yet in a group. Tagging <b>GS</b> creates a GS user account (an Editor sets the username, then an Admin approves). Blank rows are skipped.</p>';
    b += '<section class="card tablewrap enc"><table class="tbl enc-t reg-t"><thead><tr><th class="n">#</th><th>Name <small>(Surname, First Name)</small></th><th>Group</th><th>Sector</th><th>Church duties</th><th>Birthdate</th><th>Date of baptism</th><th>If transferred: from Local · date</th></tr></thead><tbody>';
    b += R.rows.map(function (r, i) {
      var miss = R.tried && regUsed(r) ? regMissing(r) : [], err = R.errors[i];
      var cls = function (f) { return miss.indexOf(f) >= 0 ? ' miss' : ''; };
      var tr = r.group === REG_TRANSFER;
      return '<tr class="' + (err || miss.length ? 'errrow' : '') + '"><td class="n">' + (i + 1) + '</td>' +
        '<td><input class="cellin' + cls('fullName') + '" aria-label="Name, row ' + (i + 1) + '" data-reg="fullName" data-i="' + i + '" value="' + esc(r.fullName) + '" placeholder="Surname, First Name">' +
          '<input class="cellin nickin" aria-label="Nickname, row ' + (i + 1) + '" data-reg="nickname" data-i="' + i + '" value="' + esc(r.nickname) + '" placeholder="Nickname (optional)">' + (err ? '<div class="errtxt">' + esc(err) + '</div>' : '') + '</td>' +
        '<td><select class="cellin' + cls('group') + '" aria-label="Group, row ' + (i + 1) + '" data-reg="group" data-i="' + i + '">' + regGroupOpts(r.group) + '</select></td>' +
        '<td><button class="cellbtn' + cls('sector') + '" data-a="regPick" data-f="sector" data-i="' + i + '">' + esc(pickLabel(r.sector)) + ' <span>▾</span></button></td>' +
        '<td><button class="cellbtn' + cls('roles') + '" data-a="regPick" data-f="roles" data-i="' + i + '">' + esc(r.roles.length ? posSummary(r.roles, r.positions) : 'Choose…') + ' <span>▾</span></button></td>' +
        '<td><input type="date" class="cellin' + cls('birthdate') + '" aria-label="Birthdate, row ' + (i + 1) + '" data-reg="birthdate" data-i="' + i + '" value="' + esc(r.birthdate) + '" max="' + todayStr() + '"></td>' +
        '<td><input type="date" class="cellin' + cls('baptismDate') + '" aria-label="Date of baptism, row ' + (i + 1) + '" data-reg="baptismDate" data-i="' + i + '" value="' + esc(r.baptismDate) + '" max="' + todayStr() + '"></td>' +
        '<td>' + (tr ? '<div class="trcell"><input class="cellin' + cls('transferFrom') + '" aria-label="Transferred from, row ' + (i + 1) + '" data-reg="transferFrom" data-i="' + i + '" value="' + esc(r.transferFrom) + '" placeholder="Local of …">' +
          '<input type="date" class="cellin' + cls('transferDate') + '" aria-label="Date transferred, row ' + (i + 1) + '" data-reg="transferDate" data-i="' + i + '" value="' + esc(r.transferDate) + '" max="' + todayStr() + '"></div>' : '<span class="muted">— not transferred</span>') + '</td></tr>';
    }).join('');
    b += '</tbody></table></section>';
    b += '<div class="encbar"><button class="btn sm ghost" data-a="regAdd">+ Add 5 rows</button><span class="note">' + used + ' row' + (used === 1 ? '' : 's') + ' to register</span><span class="grow"></span>' +
      (used ? '<button class="btn sm plain" data-a="regClear">Clear</button>' : '') + '<button class="btn sm" data-a="regSave"' + (used ? '' : ' disabled') + '>Save all ' + used + '</button></div>';
    o.body = b; o.mainClass = isWide() ? 'mainwide' : '';
    return o;
  }
  function regSingle() {
    var R = S.reg, d = R.one, miss = R.oneTried ? regMissing(d) : [], tr = d.group === REG_TRANSFER;
    var cls = function (f) { return miss.indexOf(f) >= 0 ? ' miss' : ''; };
    return '<section class="card pad"><form data-f="regOne" class="form" novalidate>' +
      '<div class="row2"><div class="field"><label for="r1n">Name <small class="muted">(Surname, First Name)</small></label><input id="r1n" class="input' + cls('fullName') + '" data-reg1="fullName" value="' + esc(d.fullName) + '" placeholder="Surname, First Name"></div>' +
      '<div class="field"><label for="r1k">Nickname <small class="muted">(optional)</small></label><input id="r1k" class="input" data-reg1="nickname" value="' + esc(d.nickname) + '"></div></div>' +
      '<div class="field"><label for="r1g">Group</label><select id="r1g" class="select' + cls('group') + '" data-reg1="group">' + regGroupOpts(d.group) + '</select></div>' +
      (tr ? '<div class="row2"><div class="field"><label for="r1tf">Transferred from (Local)</label><input id="r1tf" class="input' + cls('transferFrom') + '" data-reg1="transferFrom" value="' + esc(d.transferFrom) + '"></div>' +
        '<div class="field"><label for="r1td">Date transferred</label><input id="r1td" type="date" class="input' + cls('transferDate') + '" data-reg1="transferDate" value="' + esc(d.transferDate) + '" max="' + todayStr() + '"></div></div>' : '') +
      '<span class="lbl' + cls('sector') + '">SECTOR (choose all that apply, or None)</span><div class="pills">' + [['None', 'None']].concat(SECTORS).map(function (s) {
        var on = d.sector.indexOf(s[0]) >= 0; return '<button type="button" class="pill' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="reg1Pick" data-f="sector" data-v="' + esc(s[0]) + '">' + esc(s[0]) + '</button>';
      }).join('') + '</div>' +
      '<span class="lbl' + cls('roles') + '">CHURCH DUTIES (choose all that apply, or None)</span><div class="pills">' + ['None'].concat(ROLES).map(function (r) {
        var on = d.roles.indexOf(r) >= 0; return '<button type="button" class="pill' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="reg1Pick" data-f="roles" data-v="' + esc(r) + '">' + esc(r) + '</button>';
      }).join('') + '</div>' + posFields(d.roles, d.positions, 'reg1', R.oneTried) +
      '<div class="row2"><div class="field"><label for="r1b">Birthdate</label><input id="r1b" type="date" class="input' + cls('birthdate') + '" data-reg1="birthdate" value="' + esc(d.birthdate) + '" max="' + todayStr() + '"></div>' +
      '<div class="field"><label for="r1p">Date of baptism</label><input id="r1p" type="date" class="input' + cls('baptismDate') + '" data-reg1="baptismDate" value="' + esc(d.baptismDate) + '" max="' + todayStr() + '"></div></div>' +
      (miss.length ? '<div class="banner">Fill in: ' + miss.map(function (f) { return REG_LABELS[f]; }).join(', ') + '.</div>' : '') +
      (R.oneError ? '<div class="banner">' + esc(R.oneError) + '</div>' : '') +
      '<div class="pair"><button type="button" class="btn plain" data-a="reg1Clear">Clear</button><button class="btn" type="submit">Register member</button></div></form></section>';
  }
  function regPickSheet(sh) {
    var opts = sh.f === 'sector' ? [['None', 'Not in any sector']].concat(SECTORS) : ['None'].concat(ROLES);
    return '<h3>' + (sh.f === 'sector' ? 'Sector' : 'Church duties') + ' · row ' + (sh.i + 1) + '</h3><div class="note">Choose all that apply, or None</div>' + chkList(opts, sh.pick, 'regPickToggle') + (sh.f === 'roles' ? posFields(sh.pick, sh.pos, 'pick', true) : '') +
      '<div class="pair"><button type="button" class="btn plain" data-a="closeSheet">Cancel</button><button class="btn" data-a="regPickDone">Done</button></div>';
  }
  function posOnly(roles, pos) { var o = {}; roles.forEach(function (r) { if (pos && pos[r]) o[r] = pos[r]; }); return o; }
  // Dashboard name lists for a committee or sector (one pop-up level)
  var POS_RANK = { Coordinator: 0, 'Asst. Coordinator': 1, Member: 3 };
  function rosterSheet(sh) {
    var h = S.home, list = (sh.t === 'committee' ? h.rosters.committee[sh.k] : sh.t === 'status' ? (h.rosters.status[sh.k] || []).map(function (id) { var p = h.rosters.people[id] || {}; return { id: id, name: p.name || '', nickname: p.nickname, group: p.group, position: '' }; }) : h.rosters.sector[sh.k]) || [];
    list = list.slice().sort(function (a, b) {
      var ra = POS_RANK[a.position] != null ? POS_RANK[a.position] : (a.position ? 2 : 4), rb = POS_RANK[b.position] != null ? POS_RANK[b.position] : (b.position ? 2 : 4);
      return ra - rb || (a.name.replace(/^(Bro|Sis)\.\s*/, '') < b.name.replace(/^(Bro|Sis)\.\s*/, '') ? -1 : 1);
    });
    var title = sh.t === 'status' ? (sh.k === 'registered' ? 'Total registered' : sh.k === 'newly' ? 'Newly baptized (within 1 year)' : sh.k) : sh.t === 'committee' ? (sh.k === 'GS' ? 'Group Servants' : sh.k === 'Officer' ? 'Officers' : sh.k === 'Youth Officer' ? 'Youth Officers' : sh.k) : (SECTORS.filter(function (s) { return s[0] === sh.k; })[0] || [sh.k, sh.k])[1];
    return '<h3>' + esc(title) + ' · ' + list.length + '</h3><div class="note">' + esc(h.scopeName) + '</div><div class="list">' + (list.length ? list.map(function (m) {
      return '<button class="item btnrow" data-a="personCard" data-id="' + esc(m.id || '') + '"><div class="av">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + nick(m) + '</b><span class="sub">' + esc(m.group || 'No group yet') + '</span></div>' +
        (m.position ? '<span class="tag ' + (m.position === 'Coordinator' ? 'x' : m.position === 'Member' ? 'n' : 'b') + '">' + esc(m.position) + '</span>' : '') + '<span class="muted">›</span></button>';
    }).join('') : '<div class="empty">No one yet.</div>') + '</div><div class="pair"><button class="btn plain" data-a="closeSheet">Close</button></div>';
  }
  // Second pop-up: one member's details
  function personSheet(sh) {
    var p = (S.home && S.home.rosters.people[sh.id]) || {};
    var row = function (k, v) { return v ? '<div class="lrow"><span>' + esc(k) + '</span><b class="pv">' + v + '</b></div>' : ''; };
    var duties = (p.roles || []).map(function (r) { var q = (p.positions || {})[r]; if (POS_LEVEL_ROLES.indexOf(r) >= 0) q = q || 'Member'; return esc(r) + (q ? ' <small>(' + esc(q) + ')</small>' : ''); }).join('<br>');
    var yr = function (d) { return d ? esc(fmtDate(d, false)) + ', ' + esc(String(d).slice(0, 4)) : ''; };
    return '<div style="display:flex;align-items:center;gap:12px"><div class="av big">' + esc(initials(p.name || '')) + '</div><div><h3 style="margin:0">' + esc(p.name || '') + nick(p) + '</h3><div class="note">' + esc(p.group || '') + '</div></div></div>' +
      '<div class="pcard">' + row('Status', statusTag(p.status || 'Active') + (p.standing === 'Missing' ? ' <span class="tag a">Missing</span>' : '')) +
      (p.standing === 'Missing' ? row('Missing since', yr(p.standingDate) + (p.standingNote ? '<br><small>' + esc(p.standingNote) + '</small>' : '')) : '') +
      row('Sector', esc((p.sector || []).join(', ') || 'None')) + row('Church duties', duties || 'None') +
      (p.birthdate !== undefined ? row('Birthdate', yr(p.birthdate) || '—') : '') + row('Date of baptism', yr(p.baptismDate) || '—') +
      (p.transferFrom ? row('Transferee', 'From ' + esc(p.transferFrom) + (p.transferDate ? ' · ' + yr(p.transferDate) : '')) : '') + '</div>' +
      '<div class="pair"><button class="btn plain" data-a="closeSheet">Back</button>' + (isMgr() ? '<button class="btn" data-a="openInMembers" data-id="' + esc(sh.id) + '">Open in Members</button>' : '') + '</div>';
  }
  function togglePick(list, v) {
    if (v === 'None') return list.indexOf('None') >= 0 ? [] : ['None'];
    list = list.filter(function (x) { return x !== 'None'; });
    var i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else list.push(v);
    return list;
  }

  // ───────────── Monitoring: tablets only; names appear in a pop-up ─────────────
  var MON_CATS = [['Active', 'Active', 'fol'], ['On and off', 'On and off', 'urg'], ['Inactive', 'Inactive', 'act'], ['Suspended', 'Suspended', 'ngr'], ['Sick', 'Sick', 'ngr', 'last 2 weeks'],
    ['waiting', 'Waiting confirmation', 'ngr', 'status changes'], ['Urgent', 'Urgent', 'act', 'case'], ['Need Action', 'Need Action', 'urg', 'case'], ['Actioned', 'Actioned', 'fol', 'case']];
  function monRows(k) {
    return S.mon.rows.filter(function (r) { return k === 'Sick' ? r.sick : k === 'waiting' ? !!r.pending : CASES.indexOf(k) >= 0 ? r.caseStatus === k : r.status === k; });
  }
  function vMonitor() {
    var m = S.mon;
    var o = { title: 'Monitoring', sub: 'Member status and cases', extra: groupPicker('monScope', S.monScope, true) };
    if (!m) { o.body = loadingCard(); return o; }
    var c = m.counts;
    var tab = function (k) { var n = k[0] === 'waiting' ? c.waiting : c[k[0]] || 0; return '<button class="tablet ' + k[2] + (n ? '' : ' zero') + '" data-a="monCat" data-k="' + esc(k[0]) + '"><b>' + n + '</b><span>' + esc(k[1]) + '</span>' + (k[3] ? '<small>' + esc(k[3]) + '</small>' : '') + '</button>'; };
    o.body = '<section class="card pad"><div class="sec-h"><h2>Member status</h2><span>' + m.rows.length + ' members · last ' + m.weeks + ' weeks</span></div><div class="tablets four">' + MON_CATS.slice(0, 6).map(tab).join('') + '</div></section>' +
      '<section class="card pad"><div class="sec-h"><h2>Cases</h2><span>set by Editors and Admins</span></div><div class="tablets three">' + MON_CATS.slice(6).map(tab).join('') + '</div></section>' +
      '<p class="note">Tap a tablet to see the names. Tap a name to update its case and remarks.</p>';
    return o;
  }
  function monListSheet(sh) {
    var k = MON_CATS.filter(function (x) { return x[0] === sh.k; })[0], rows = monRows(sh.k);
    return '<h3>' + esc(k[1]) + ' · ' + rows.length + '</h3><div class="note">' + esc(groupName(S.monScope)) + '</div><div class="list">' + (rows.length ? rows.map(function (r) {
      return '<button class="item btnrow" data-a="openCase" data-id="' + esc(r.id) + '"><div class="grow"><b>' + esc(r.name) + '</b><span class="sub">' + esc(r.group) + ' · ' + (r.held ? r.present + ' of ' + r.held + ' (' + r.pct + '%)' : 'no data yet') +
        (r.lastAttended ? ' · last ' + esc(fmtDate(r.lastAttended, false)) : '') + (r.pending ? ' · → ' + esc(r.pending.to) + ' waiting ' + esc(r.pending.stage) : '') + '</span>' + (r.remarks ? '<span class="sub">' + esc(r.remarks) + '</span>' : '') +
        '<span class="chips-s">' + statusTag(r.status) + (r.sick ? '<span class="visit">Sick</span>' : '') + '</span></div>' + caseTag(r.caseStatus) + '</button>';
    }).join('') : '<div class="empty">No one in this list.</div>') + '</div>' +
      (sh.k === 'waiting' && rows.length ? '<p class="note">Confirm these in To do.</p>' : '') + '<div class="pair"><button class="btn plain" data-a="closeSheet">Close</button></div>';
  }

  var A2 = {
    monCat: function (el) { S.under = null; S.sheet = { kind: 'monList', k: el.dataset.k }; render(); },
    personCard: function (el) { if (!el.dataset.id) return; S.under = S.sheet; S.sheet = { kind: 'person', id: el.dataset.id }; render(); },
    openInMembers: function (el) { var id = el.dataset.id, p = S.home.rosters.people[id] || {}; S.memTab = 'all'; S.groupId = (S.groups.filter(function (g) { return g.name === p.group; })[0] || {}).id || 'ALL'; go('members'); },
    roster: function (el) { S.sheet2 = null; S.sheet = { kind: 'roster', t: el.dataset.t, k: el.dataset.k }; render(); },
    alertCat: function (el) { S.sheet2 = null; S.sheet = { kind: 'alert', cat: el.dataset.k, level: 1 }; render(); },
    alertGroup: function (el) { S.sheet2 = { kind: 'alert', cat: S.sheet.cat, groupId: el.dataset.g, level: 2 }; render(); },
    alertSub: function (el) { S.sheet2 = { kind: 'alert', cat: 'needsGroup', sub: el.dataset.v, level: 2 }; render(); },
    closeSheet2: function () { S.sheet2 = null; render(); },
    regTab: function (el) { S.reg.tab = el.dataset.t; render(); },
    regAdd: function () { for (var k = 0; k < 5; k++) S.reg.rows.push(regBlank()); render(); },
    regClear: function () { if (confirm('Clear all rows?')) { S.reg.rows = [regBlank(), regBlank(), regBlank(), regBlank(), regBlank()]; S.reg.errors = {}; S.reg.tried = false; render(); } },
    regPick: function (el) { var i = +el.dataset.i, f = el.dataset.f; S.sheet = { kind: 'regPick', i: i, f: f, pick: S.reg.rows[i][f].slice(), pos: Object.assign({}, S.reg.rows[i].positions) }; render(); },
    regPickToggle: function (el) { S.sheet.pick = togglePick(S.sheet.pick, el.dataset.v); render(); },
    regPickDone: function () { var rw = S.reg.rows[S.sheet.i]; rw[S.sheet.f] = S.sheet.pick; if (S.sheet.f === 'roles') rw.positions = posOnly(S.sheet.pick, S.sheet.pos); delete S.reg.errors[S.sheet.i]; S.sheet = null; render(); },
    reg1Pick: function (el) { var d = S.reg.one; d[el.dataset.f] = togglePick(d[el.dataset.f], el.dataset.v); d.positions = posOnly(d.roles, d.positions); render(); },
    reg1Clear: function () { S.reg.one = regBlank(); S.reg.oneTried = false; S.reg.oneError = ''; render(); },
    regSave: function () {
      var R = S.reg, idx = [], rows = [];
      R.rows.forEach(function (r, i) { if (regUsed(r)) { idx.push(i); rows.push(r); } });
      if (!rows.length) return;
      R.tried = true; R.errors = {};
      var bad = idx.filter(function (i) { return regMissing(R.rows[i]).length; });
      if (bad.length) { render(); toast('Fill in all fields first · row' + (bad.length > 1 ? 's ' : ' ') + bad.map(function (i) { return i + 1; }).join(', '), true); return; }
      api('registerMembers', { rows: rows }).then(function (res) {
        if (res.errors.length) {
          res.errors.forEach(function (e) { R.errors[idx[e.index]] = e.error; });
          render(); toast('Nothing saved yet — fix ' + res.errors.length + ' row' + (res.errors.length > 1 ? 's' : '') + ' and save again.', true); return;
        }
        S.reg.rows = [regBlank(), regBlank(), regBlank(), regBlank(), regBlank()]; S.reg.tried = false; S.mlists = null;
        render(); toast(res.saved + ' member' + (res.saved > 1 ? 's' : '') + ' registered.' + (res.gsAccounts ? ' ' + res.gsAccounts + ' GS account' + (res.gsAccounts > 1 ? 's' : '') + ' sent to To do for a username.' : ''));
      }).catch(fail);
    }
  };
  var F2 = {
    regOne: function () {
      var R = S.reg; R.oneTried = true; R.oneError = '';
      if (regMissing(R.one).length) { render(); return; }
      api('registerMembers', { rows: [R.one] }).then(function (res) {
        if (res.errors.length) { R.oneError = res.errors[0].error; render(); return; }
        toast(R.one.fullName.trim() + ' registered.' + (res.gsAccounts ? ' GS account sent to To do for a username.' : '')); R.one = regBlank(); R.oneTried = false; S.mlists = null; render();
      }).catch(fail);
    }
  };

  // ───────────── Pop-up sheets ─────────────
  function btnPair(saveLabel, saveAttr) { return '<div class="pair"><button type="button" class="btn plain" data-a="closeSheet">Cancel</button><button class="btn" ' + (saveAttr || 'type="submit"') + '>' + saveLabel + '</button></div>'; }
  function chkList(list, picked, action) {
    return list.map(function (o) {
      var code = Array.isArray(o) ? o[0] : o, label = Array.isArray(o) ? o[1] : '';
      var on = picked.indexOf(code) >= 0;
      return '<button type="button" class="chk' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="' + action + '" data-v="' + esc(code) + '"><span class="box">' + (on ? '✓' : '') + '</span><b>' + esc(code) + '</b>' + (label ? '<span class="sub">' + esc(label) + '</span>' : '') + '</button>';
    }).join('');
  }
  function vSheet() {
    var sh = S.sheet, inner = '';
    if (sh.kind === 'mark') {
      var m = S.wv.members.filter(function (x) { return x.id === sh.memberId; })[0], s = curSvc(), d = sh.draft;
      var po = [['F2F', 'F2F'], ['Zoom', 'Zoom'], ['Local', 'Other Local']], ao = [['Sick', 'Sick'], ['Work', 'Work'], ['Out of Town', 'Out of Town'], ['Absent', 'Absent (no reason)']];
      inner = '<h3>' + esc(m.name) + '</h3><div class="note">' + esc(s.label) + ' · ' + esc(fmtDate(s.date)) + '</div>' +
        '<span class="lbl pcol">PRESENT — HOW DID THEY ATTEND?</span><div class="opts three">' +
        po.map(function (o) { var on = d.status === 'P' && d.detail === o[0]; return '<button class="opt p' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="pick" data-st="P" data-dt="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        (d.status === 'P' && d.detail === 'Local' ? '<div class="field"><label for="loc">What Local?</label><input id="loc" class="input" data-i="local" value="' + esc(d.local || '') + '" placeholder="e.g. Locale of Dasmariñas" data-autofocus></div>' : '') +
        '<span class="lbl acol">ABSENT — REMARK</span><div class="opts two">' +
        ao.map(function (o) { var on = d.status === 'A' && d.detail === o[0]; return '<button class="opt a' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="pick" data-st="A" data-dt="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        btnPair('Done', 'data-a="doneMark"');
    } else if (sh.kind === 'gsSector') {
      inner = '<h3>' + esc(sh.name) + '</h3><div class="note">You can change the nickname and the sector. For anything else, ask an Editor.</div>' +
        '<div class="field"><label for="gnk">Nickname <small class="muted">(optional · saved at once)</small></label><input id="gnk" class="input" data-gsnick="1" value="' + esc(sh.nickname) + '"></div>' +
        '<span class="lbl">SECTOR (choose all that apply)</span>' + (sh.pending ? '<div class="banner">A change is waiting for approval: ' + esc(sh.pending.summary) + '</div>' : chkList(SECTORS, sh.pick, 'pickSector') +
        '<div class="steps"><span class="on">1 · You send</span>→<span>2 · Editor</span>→<span>3 · Admin final</span></div>') + btnPair('Save', 'data-a="sendSector"') +
        '<button type="button" class="btn sm plain" style="margin-top:6px" data-a="gsMissing">Report this member as missing…</button>';
    } else if (sh.kind === 'member') {
      var dm = sh.draft;
      inner = '<h3>' + (dm.id ? 'Edit member' : 'Add member') + '</h3><form data-f="member" class="form">' +
        '<div class="row2"><div class="field"><label for="mn">Name <small class="muted">(Surname, First Name)</small></label><input id="mn" name="fullName" class="input" required value="' + esc(dm.fullName) + '" placeholder="Dela Cruz, Juan" data-autofocus></div>' +
        '<div class="field"><label for="mnk">Nickname <small class="muted">(optional)</small></label><input id="mnk" name="nickname" class="input" value="' + esc(dm.nickname) + '"></div></div>' +
        '<div class="row2"><div class="field"><label for="mg">Group</label><select id="mg" name="groupId" class="select"><option value=""' + (dm.groupId ? '' : ' selected') + '>No group yet</option>' + groupOpts(dm.groupId) + '</select></div>' +
        '<div class="field"><label for="ms">Status</label><select id="ms" name="status" class="select">' + MSTATUS.map(function (x) { return '<option' + (x === dm.status ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div></div>' +
        '<span class="lbl">SECTOR</span>' + chkList(SECTORS, dm.sector, 'mSector') +
        '<span class="lbl">CHURCH DUTIES (choose all that apply)</span><div class="pills">' + ROLES.map(function (r) { var on = dm.roles.indexOf(r) >= 0; return '<button type="button" class="pill' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="mRole" data-v="' + esc(r) + '">' + esc(r) + '</button>'; }).join('') + '</div>' + posFields(dm.roles, dm.positions, 'member') +
        (dm.roles.indexOf('GS') >= 0 && !dm.hasUser ? (dm.gsAccount ? '<div class="banner info">GS user account: <b>@' + esc(dm.gsAccount.username) + '</b> · ' + esc(groupName(dm.gsAccount.groupId)) + ' · saved with the member <button type="button" class="link" data-a="gsEdit">Edit</button></div>'
          : '<div class="banner">No GS user details yet — it will wait in To do for a username. <button type="button" class="link" data-a="gsEdit">Set now</button></div>') : '') +
        '<div class="row2"><div class="field"><label for="mb">Birthdate ' + icon('lock', 12) + '</label><input id="mb" name="birthdate" type="date" class="input" value="' + esc(dm.birthdate) + '" max="' + todayStr() + '"></div>' +
        '<div class="field"><label for="mbp">Date of baptism</label><input id="mbp" name="baptismDate" type="date" class="input" value="' + esc(dm.baptismDate) + '" max="' + todayStr() + '"></div></div>' +
        '<div class="row2"><div class="field"><label for="mtf">Transferred from (Local)</label><input id="mtf" name="transferFrom" class="input" value="' + esc(dm.transferFrom) + '" placeholder="Leave blank if not a transferee"></div>' +
        '<div class="field"><label for="mtd">Date transferred</label><input id="mtd" name="transferDate" type="date" class="input" value="' + esc(dm.transferDate) + '" max="' + todayStr() + '"></div></div>' +
        '<p class="note">Newly baptized members and transferees may be saved with <b>No group yet</b>; they show in Members → Newly baptized / Transferee until placed in a group.</p>' +
        btnPair('Save') + '</form>';
    } else if (sh.kind === 'alert') {
      inner = alertSheet(sh);
    } else if (sh.kind === 'person') {
      inner = personSheet(sh);
    } else if (sh.kind === 'roster') {
      inner = rosterSheet(sh);
    } else if (sh.kind === 'regPick') {
      inner = regPickSheet(sh);
    } else if (sh.kind === 'mact') {
      var mm = findMember(sh.id) || {}, st = mm.standing || '', pd = mm.pending;
      var info = [mm.groupId ? groupName(mm.groupId) : 'No group yet', mm.status, mm.baptismDate ? 'Baptized ' + mm.baptismDate : '', mm.transferFrom ? 'From ' + mm.transferFrom : ''].filter(Boolean).join(' · ');
      var acts = '';
      if (pd && pd.type === 'member_standing' && pd.stage === 'Editor' && !isAdmin()) {
        acts += '<div class="banner">' + esc(pd.by) + ' reported this member as missing.</div><button class="btn" data-a="approve" data-id="' + esc(pd.id) + '">Confirm & send to Admin</button><button class="btn danger" data-a="reject" data-id="' + esc(pd.id) + '">Reject…</button>';
      } else if (pd) {
        acts += '<div class="banner">' + esc(pd.summary) + ' · waiting ' + esc(pd.stage) + '</div>';
      } else if (st === 'Archived') {
        acts += '<div class="note">' + esc(mm.standingReason) + ' · ' + esc(mm.standingDate) + (mm.standingNote ? ' · ' + esc(mm.standingNote) : '') + (mm.standingBy ? ' · by ' + esc(mm.standingBy) : '') + '</div>' +
          '<button class="btn" data-a="setStanding" data-id="' + esc(sh.id) + '" data-v="">' + (isAdmin() ? 'Restore member' : 'Ask Admin to restore') + '</button>' +
          (S.user.role === 'Editor' ? (mm.deleteFrom && mm.deleteFrom <= todayStr() ? '<button class="btn plain danger" data-a="delForm" data-id="' + esc(sh.id) + '">' + icon('trash', 16) + ' Delete permanently…</button>'
            : '<div class="note">Can be deleted permanently from ' + esc(fmtDate(mm.deleteFrom, false)) + ', ' + esc(String(mm.deleteFrom).slice(0, 4)) + ' (after a year in Archived).</div>') : '');
      } else {
        acts += '<button class="btn" data-a="editMember" data-id="' + esc(sh.id) + '">' + (mm.groupId ? 'Edit member' : 'Edit / place in a group') + '</button>';
        if (st === 'Missing') acts += '<div class="note">Missing since ' + esc(mm.standingDate) + (mm.standingNote ? ' · ' + esc(mm.standingNote) : '') + '</div><button class="btn plain" data-a="setStanding" data-id="' + esc(sh.id) + '" data-v="">' + (isAdmin() ? 'Mark as found' : 'Mark as found (Admin approves)') + '</button>';
        else acts += '<button class="btn plain" data-a="standingForm" data-id="' + esc(sh.id) + '" data-v="Missing">Mark as missing…</button>';
        if (S.user.role === 'Editor') acts += '<button class="btn plain danger" data-a="standingForm" data-id="' + esc(sh.id) + '" data-v="Archived">' + icon('trash', 16) + ' Remove member…</button>';
        else acts += '<div class="note">To remove a member, an Editor sends the request and you approve it in To do.</div>';
      }
      inner = '<h3>' + esc(mm.name) + '</h3><div class="note">' + esc(info) + '</div><div class="mact">' + acts + '</div><div class="pair"><button type="button" class="btn plain" data-a="closeSheet">Close</button></div>';
    } else if (sh.kind === 'standing') {
      var sm = findMember(sh.id) || {}, arch = sh.standing === 'Archived', sd = sh.draft || {};
      if (arch) {
        var needDetail = sd.reason === 'Transferred to' || sd.reason === 'Other reason';
        inner = '<h3>Remove member · ' + esc(sm.name) + '</h3><div class="note">Choose why this member is removed. After an Admin approves, they move to <b>Archived</b> under this reason and are removed from all lists.</div><form data-f="standing" class="form">' +
          '<span class="lbl">REASON</span><div class="rgrid">' + REMOVE_REASONS.map(function (r) {
            var on = sd.reason === r[0];
            return '<button type="button" class="rbtn' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="pickRemove" data-v="' + esc(r[0]) + '"><b>' + esc(r[0]) + '</b><small>' + esc(r[1]) + '</small></button>';
          }).join('') + '</div>' +
          (needDetail ? '<div class="field"><label for="sx">' + (sd.reason === 'Transferred to' ? 'Transferred to which Local?' : 'State the reason') + '</label><input id="sx" name="detail" class="input" required value="' + esc(sd.detail || '') + '" placeholder="' + (sd.reason === 'Transferred to' ? 'Local of …' : '') + '" data-autofocus></div>' : '') +
          '<div class="row2"><div class="field"><label for="sd">Date</label><input id="sd" name="date" type="date" class="input" value="' + esc(sd.date || todayStr()) + '" max="' + todayStr() + '"></div>' +
          '<div class="field"><label for="sn">Note (optional)</label><input id="sn" name="note" class="input" value="' + esc(sd.note || '') + '"></div></div>' +
          '<div class="steps"><span class="on">1 · Editor requests</span>→<span>2 · Admin approves</span>→<span>3 · Moved to Archived</span></div>' +
          btnPair('Send for approval') + '</form>';
      } else inner = '<h3>Mark missing · ' + esc(sm.name) + '</h3><form data-f="standing" class="form">' +
        '<div class="field"><label for="sd">Missing since</label><input id="sd" name="date" type="date" class="input" value="' + todayStr() + '" max="' + todayStr() + '"></div>' +
        '<div class="field"><label for="sn">Note — last seen, what was tried</label><textarea id="sn" name="note" class="input" rows="3" required></textarea></div>' +
        (!isAdmin() ? '<div class="banner">Marking as missing goes to an Admin for approval before it is posted.</div>' : '') +
        '<div class="note">The member is taken off attendance lists until marked as found.</div>' +
        btnPair(isAdmin() ? 'Mark missing' : 'Send for approval') + '</form>';
    } else if (sh.kind === 'delMember') {
      var dmm = findMember(sh.id) || {};
      inner = '<h3>Delete permanently · ' + esc(dmm.name) + '</h3><div class="banner">This removes the member and all their attendance records for good. It cannot be undone.</div>' +
        '<div class="note">Archived: ' + esc(dmm.standingReason || '') + (dmm.standingNote ? ' · ' + esc(dmm.standingNote) : '') + '</div><form data-f="delMember" class="form">' +
        '<div class="field"><label for="dr">Reason for deleting</label><textarea id="dr" name="reason" class="input" rows="2" required></textarea></div>' +
        '<label class="chk"><input type="checkbox" name="sure" required> <span>I understand this cannot be undone</span></label>' +
        '<div class="steps"><span class="on">1 · Editor requests</span>→<span>2 · Admin approves</span>→<span>3 · Deleted</span></div>' + btnPair('Send for approval') + '</form>';
    } else if (sh.kind === 'gsMissing') {
      inner = '<h3>Report missing · ' + esc(sh.name) + '</h3><form data-f="gsMissing" class="form">' +
        '<div class="field"><label for="gmn">What happened? (last seen, how you tried to reach them)</label><textarea id="gmn" name="note" class="input" rows="3" required data-autofocus></textarea></div>' +
        '<div class="steps"><span class="on">1 · You report</span>→<span>2 · Editor confirms</span></div>' + btnPair('Send report') + '</form>';
    } else if (sh.kind === 'roles') {
      inner = '<h3>Church duties</h3><div class="note">' + esc(S.enc.rows[sh.i].fullName || 'Row ' + (sh.i + 1)) + ' · choose all that apply</div><div class="pills">' + ROLES.map(function (r) {
        var on = sh.pick.indexOf(r) >= 0; return '<button type="button" class="pill' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="rolePick" data-v="' + esc(r) + '">' + esc(r) + '</button>';
      }).join('') + '</div>' + posFields(sh.pick, sh.pos, 'pick') + btnPair('Done', 'data-a="rolesDone"');
    } else if (sh.kind === 'reject') {
      inner = '<h3>Reject request</h3><form data-f="reject" class="form"><div class="field"><label for="rj">Reason (the sender will see this)</label><input id="rj" name="note" class="input" required data-autofocus></div>' + btnPair('Reject request') + '</form>';
    } else if (sh.kind === 'gsUser') {
      var gd = sh.draft;
      inner = '<h3>GS user account</h3><div class="note">' + esc(gd.fullName || 'This member') + ' is tagged GS. Complete the user details, as in Manage → Users.' + (isAdmin() ? ' The account is active once you save the member.' : ' It goes to an Admin for approval when you save the member.') + '</div>' +
        '<form data-f="gsUser" class="form"><div class="field"><label for="gu-n">Full name</label><input id="gu-n" class="input" value="' + esc(gd.fullName) + '" disabled></div>' +
        '<div class="row2"><div class="field"><label for="gu-u">Username</label><input id="gu-u" name="username" class="input" required autocapitalize="off" value="' + esc(gd.username) + '"></div>' +
        '<div class="field"><label for="gu-p">First PIN</label><input id="gu-p" name="pin" class="input" required inputmode="numeric" value="' + esc(gd.pin) + '"></div></div>' +
        '<div class="row2"><div class="field"><label>Role</label><input class="input" value="GS" disabled></div><div class="field"><label for="gu-g">Group</label><select id="gu-g" name="groupId" class="select"><option value="">—</option>' + groupOpts(gd.groupId) + '</select></div></div>' +
        '<p class="note">They will be asked to change the PIN at first sign-in. Choose <b>Later</b> to keep the GS tag and set the username from To do.</p>' +
        '<div class="pair"><button type="button" class="btn plain" data-a="gsSkip">Later</button><button class="btn" type="submit">Done</button></div></form>';
    } else if (sh.kind === 'assign') {
      inner = '<h3>Assign concern</h3><div class="note">The person you choose will see it in their To do' + '</div><form data-f="assign" class="form">' + userSelect('assignTo', sh.draft.assignTo, '', 'Assign to') + btnPair('Assign') + '</form>';
    } else if (sh.kind === 'monList') {
      inner = monListSheet(sh);
    } else if (sh.kind === 'resolve') {
      inner = '<h3>Resolve concern</h3><form data-f="resolve" class="form"><div class="field"><label for="rr">Reply (optional, the sender will see this)</label><input id="rr" name="reply" class="input" data-autofocus></div>' + btnPair('Mark resolved') + '</form>';
    } else if (sh.kind === 'concern') {
      inner = '<h3>Send a concern</h3><form data-f="concern" class="form">' + userSelect('sendTo', sh.draft.sendTo, isAdmin() ? '' : (S.user.role === 'GS' ? 'All Editors and Admins' : 'All Admins'), 'Send to') +
        '<div class="field"><label for="ct">Concern</label><input id="ct" name="title" class="input" required data-autofocus value="' + esc(sh.draft.title) + '" placeholder="e.g. Bro. Celso is in the hospital"></div>' +
        '<div class="field"><label for="cd">Details (optional)</label><textarea id="cd" name="details" class="input ta">' + esc(sh.draft.details) + '</textarea></div>' + urgencySeg(sh.draft.urgency) + btnPair('Send') + '</form>';
    } else if (sh.kind === 'task') {
      var td = sh.draft;
      inner = '<h3>New task for Group Servants</h3><form data-f="task" class="form"><div class="field"><label for="tt">Task</label><input id="tt" name="title" class="input" required data-autofocus value="' + esc(td.title) + '"></div>' +
        '<div class="field"><label for="tdd">Details (optional)</label><input id="tdd" name="details" class="input" value="' + esc(td.details) + '"></div>' + urgencySeg(td.urgency) +
        '<div class="field"><label for="tdue">Due date</label><input id="tdue" name="dueDate" type="date" class="input" value="' + esc(td.dueDate) + '"></div>' +
        '<span class="lbl">POST TO</span><div class="pills"><button type="button" class="pill' + (td.all ? ' on' : '') + '" data-a="taskAll">All groups</button>' +
        S.groups.map(function (g) { var on = !td.all && td.groups.indexOf(g.id) >= 0; return '<button type="button" class="pill' + (on ? ' on' : '') + '" data-a="taskGroup" data-v="' + esc(g.id) + '">' + esc(g.name) + '</button>'; }).join('') + '</div>' +
        (isAdmin() ? '' : '<div class="banner">The task appears on GS dashboards after an Admin approves it.</div>') + btnPair(isAdmin() ? 'Post task' : 'Send for approval') + '</form>';
    } else if (sh.kind === 'activity') {
      var a = sh.item || {};
      inner = '<h3>' + (a.id ? 'Edit activity' : 'Add activity') + '</h3><form data-f="activity" class="form"><div class="field"><label for="at">Activity</label><input id="at" name="title" class="input" required data-autofocus value="' + esc(a.title || '') + '"></div>' +
        '<div class="row2"><div class="field"><label for="ad">Date</label><input id="ad" name="date" type="date" class="input" required value="' + esc(a.date || todayStr()) + '"></div><div class="field"><label for="ae">End date (optional)</label><input id="ae" name="endDate" type="date" class="input" value="' + esc(a.endDate || '') + '"></div></div>' +
        '<div class="row2"><div class="field"><label for="atm">Time</label><input id="atm" name="time" class="input" value="' + esc(a.time || '') + '" placeholder="e.g. 2:00 PM"></div><div class="field"><label for="ap">Place</label><input id="ap" name="place" class="input" value="' + esc(a.place || '') + '"></div></div>' +
        '<div class="field"><label for="an">Notes</label><input id="an" name="notes" class="input" value="' + esc(a.notes || '') + '"></div>' +
        (isAdmin() ? '' : '<div class="banner">This goes on the calendar after an Admin approves it.</div>') + btnPair(isAdmin() ? 'Save' : 'Send for approval') + '</form>';
    } else if (sh.kind === 'group') {
      var g = sh.item || {};
      inner = '<h3>' + (g.id ? 'Edit group' : 'Add group') + '</h3><form data-f="group" class="form"><div class="field"><label for="gn">Group name</label><input id="gn" name="name" class="input" required value="' + esc(g.name || '') + '" placeholder="e.g. Group 7" data-autofocus></div>' +
        (g.id ? '<div class="field"><label for="gs">Status</label><select id="gs" name="status" class="select"><option' + (g.status !== 'Inactive' ? ' selected' : '') + '>Active</option><option' + (g.status === 'Inactive' ? ' selected' : '') + '>Inactive</option></select></div>' : '') +
        btnPair(isAdmin() ? 'Save' : 'Send for approval') + '</form>';
    } else if (sh.kind === 'special') {
      var sp = sh.draft;
      inner = '<h3>Add special gathering</h3><div class="note">Applies to all groups</div>' +
        '<div class="seg"><button class="' + (sp.type === 'SPBB' ? 'on' : '') + '" data-a="spType" data-t="SPBB">SPBB</button><button class="' + (sp.type === 'CMB' ? 'on' : '') + '" data-a="spType" data-t="CMB">Combined WS-PM</button></div>' +
        (sp.type === 'SPBB' ? '<div class="field"><label for="spt">Title (optional)</label><input id="spt" class="input" data-i="spTitle" value="' + esc(sp.title) + '" placeholder="SPBB"></div>' : '') +
        '<div class="field"><label for="spd">' + (sp.type === 'SPBB' ? 'Start date' : 'Date of combined service') + '</label><input id="spd" type="date" class="input" data-i="spDate" value="' + esc(sp.date) + '"></div>' +
        (sp.type === 'SPBB' ? '<div class="field"><label>Number of days</label><div class="stepper"><button data-a="spDays" data-d="-1" aria-label="Fewer days">−</button><b>' + sp.days + '</b><button data-a="spDays" data-d="1" aria-label="More days">+</button><span class="note">Default 3</span></div></div>' : '') +
        '<div class="banner ' + (sp.type === 'SPBB' ? 'info' : '') + '">' + (sp.type === 'SPBB' ? 'Each SPBB day gets its own attendance.' : 'For that whole week the separate PM and WS are switched off for every group.') + '</div>' +
        btnPair(isAdmin() ? 'Save gathering' : 'Send for approval', 'data-a="saveSpecial"');
    } else if (sh.kind === 'case') {
      var r = S.mon.rows.filter(function (x) { return x.id === sh.id; })[0];
      inner = '<h3>' + esc(r.name) + '</h3><div class="note">' + esc(r.group) + ' · ' + esc(r.status) + (r.sick ? ' · Sick' : '') + ' · ' + (r.held ? r.present + ' of ' + r.held + ' gatherings (' + r.pct + '%)' : 'no attendance data yet') + '</div>' +
        (r.pending ? '<div class="banner">Status change to <b>' + esc(r.pending.to) + '</b> is waiting for ' + esc(r.pending.stage) + ' confirmation.</div>' : '') +
        '<form data-f="case" class="form"><span class="lbl">CASE STATUS</span><div class="seg">' + CASES.map(function (c) { return '<button type="button" class="' + (sh.draft.caseStatus === c ? 'on' : '') + '" data-a="caseSt" data-v="' + c + '">' + c + '</button>'; }).join('') + '</div>' +
        '<div class="field"><label for="cr">Remarks</label><textarea id="cr" name="remarks" class="input ta" data-autofocus>' + esc(sh.draft.remarks) + '</textarea></div>' + btnPair('Save') + '</form>' +
        (r.history.length ? '<span class="lbl">HISTORY</span>' + r.history.map(function (h) { return '<div class="cmini"><div class="grow"><b>' + esc(h.status) + '</b><span class="sub">' + esc(h.remarks || '—') + '</span><span class="sub">' + esc(h.by) + ' · ' + esc(fmtDate(h.at, false)) + '</span></div></div>'; }).join('') : '');
    } else if (sh.kind === 'addUser') {
      var nu = sh.draft;
      inner = '<h3>Add user</h3><div class="note">' + (isAdmin() ? 'The user can sign in right away.' : 'Goes to an Admin for approval.') + ' They will be asked to change the PIN at first sign-in.</div>' +
        '<form data-f="addUser" class="form"><div class="field"><label for="nu-n">Full name</label><input id="nu-n" name="fullName" class="input" required value="' + esc(nu.fullName) + '" data-autofocus></div>' +
        '<div class="row2"><div class="field"><label for="nu-u">Username</label><input id="nu-u" name="username" class="input" autocapitalize="none" required value="' + esc(nu.username) + '" placeholder="e.g. bro.mark"></div>' +
        '<div class="field"><label for="nu-p">Temporary PIN</label><input id="nu-p" name="pin" class="input" required value="' + esc(nu.pin) + '" placeholder="at least 4"></div></div>' +
        '<div class="row2"><div class="field"><label for="nu-r">Role</label><select id="nu-r" name="role" class="select">' + roleOpts(nu.role) + '</select></div>' +
        '<div class="field"><label for="nu-g">Group (needed for GS)</label><select id="nu-g" name="groupId" class="select"><option value="">—</option>' + groupOpts(nu.groupId) + '</select></div></div>' +
        btnPair(isAdmin() ? 'Add user' : 'Send for approval') + '</form>';
    } else if (sh.kind === 'user') {
      var uu = sh.item;
      inner = '<h3>' + esc(uu.fullName) + '</h3><div class="note">@' + esc(uu.username) + '</div><form data-f="user" class="form">' +
        '<div class="row2"><div class="field"><label for="ur">Role</label><select id="ur" name="role" class="select">' + roleOpts(uu.role) + '</select></div>' +
        '<div class="field"><label for="ug">Group</label><select id="ug" name="groupId" class="select"><option value="">—</option>' + groupOpts(uu.groupId) + '</select></div></div>' +
        '<div class="field"><label for="us">Status</label><select id="us" name="status" class="select"><option' + (uu.status === 'Active' ? ' selected' : '') + '>Active</option><option' + (uu.status === 'Disabled' ? ' selected' : '') + '>Disabled</option></select></div>' +
        '<button class="btn" type="submit">Save changes</button></form>' +
        '<form data-f="resetPin" class="pinrow"><div class="field" style="flex:1"><label for="rpn">Reset PIN to</label><input id="rpn" name="pin" class="input" placeholder="new temporary PIN"></div><button class="btn sm plain" type="submit">Reset</button></form>' +
        '<button class="btn plain" data-a="closeSheet">Close</button>';
    }
    return '<div class="overlay" data-a="overlay"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + inner + '</div></div>';
  }
  // Second (and last) pop-up level, shown on top of the first.
  function vSheet2() {
    return '<div class="overlay l2" data-a="overlay2"><div class="sheet" role="dialog" aria-modal="true">' + alertSheet(S.sheet2) + '</div></div>';
  }
  function urgencySeg(sel) {
    return '<span class="lbl">URGENCY</span><div class="seg">' + ['High', 'Medium', 'Low'].map(function (u) { return '<button type="button" class="' + (sel === u ? 'on' : '') + '" data-a="urg" data-v="' + u + '">' + u + '</button>'; }).join('') + '</div>';
  }
  function toggleIn(list, v) { var i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else list.push(v); }
  function confirmLeave() { return !((S.view === 'attend' && isDirty()) || (S.view === 'members' && encDirty())) || confirm('You have unsaved changes. Leave without saving?'); }

  function runLoader(v) { var l = LOADERS[v || S.view]; if (!l) return; var p = l(); if (p && p.catch) p.catch(fail); }

  // ───────────── Actions ─────────────
  var A = {
    nav: function (el) { if (!confirmLeave()) return; go(el.dataset.v); },
    toRegister: function () { S.error = ''; S.view = 'register'; render(); },
    toLogin: function () { S.error = ''; S.view = 'login'; render(); },
    signOut: function () { api('logout', {}, true).catch(function () {}); signOutLocal(); render(); },
    week: function (el) { if (!confirmLeave()) return; S.date = addDays(S.date, Number(el.dataset.d)); runLoader(); },
    calMonth: function (el) {
      var m = S.calMonth.split('-').map(Number), d = new Date(Date.UTC(m[0], m[1] - 1 + Number(el.dataset.d), 1));
      S.calMonth = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1);
      runLoader(S.view === 'calendar' ? 'calendar' : 'dash');
    },
    openAlerts: function () {
      if (isMgr() && S.dashScope === 'ALL') return go('overview');
      if (isMgr()) { S.groupId = S.dashScope; LS.set('groupId', S.groupId); }
      go('alerts');
    },
    openGroupAlerts: function (el) { S.groupId = el.dataset.id; LS.set('groupId', S.groupId); go('alerts'); },
    editInfo: function () { S.manageTab = 'settings'; go('manage'); },
    // attendance
    pickSvc: function (el) { if (el.dataset.s === S.svcId) return; if (isDirty() && !confirm('You have unsaved attendance for this service. Switch without saving?')) return; S.svcId = el.dataset.s; resetDraft(); render(); },
    openMember: function (el) { var id = el.dataset.m, r = S.draft[id]; S.sheet = { kind: 'mark', memberId: id, draft: r ? Object.assign({}, r) : { status: 'P', detail: 'F2F', local: '' } }; render(); },
    pick: function (el) { var d = S.sheet.draft; d.status = el.dataset.st; d.detail = el.dataset.dt; render(); },
    doneMark: function () {
      var d = S.sheet.draft;
      if (d.status === 'P' && d.detail === 'Local' && !String(d.local || '').trim()) { toast('Please type which Local.', true); return; }
      S.draft[S.sheet.memberId] = { status: d.status, detail: d.detail, local: d.detail === 'Local' ? String(d.local).trim() : '' };
      S.sheet = null; render();
    },
    quickMark: function (el) {
      var id = el.dataset.m, prev = S.draft[id] || {};
      S.draft[id] = { status: el.dataset.st, detail: el.dataset.dt, local: el.dataset.dt === 'Local' ? (prev.local || '') : '' };
      render();
      if (el.dataset.dt === 'Local') { var inp = $app.querySelector('[data-i="rowLocal"][data-m="' + id + '"]'); if (inp) inp.focus(); }
    },
    copyAtt: function () {
      var s = curSvc(), w = S.wv, members = w.members, all = S.groupId === 'ALL', att = 0, fu = 0, lines = [];
      lines.push((all ? 'All groups' : groupName(S.groupId)) + ' · ' + s.label + (s.type === 'CMB' || s.label.indexOf('(') >= 0 ? '' : ' (' + s.short + ')') + ' · ' + fmtDate(s.date) + ', ' + s.date.slice(0, 4));
      lines.push('');
      var n = 0;
      members.forEach(function (m, i) {
        if (all && (i === 0 || members[i - 1].groupId !== m.groupId)) { if (i) lines.push(''); lines.push(m.groupName); n = 0; }
        var r = S.draft[m.id], ok = r && r.status === 'P';
        if (ok) att++; else fu++;
        lines.push((++n) + '. ' + shortName(m) + ' — ' + (ok ? 'Attended' : 'For Follow up'));
      });
      lines.push(''); lines.push('Attended: ' + att + ' · For Follow up: ' + fu + ' · Total: ' + members.length);
      copyText(lines.join('\n')).then(function () { toast('Copied to clipboard. Paste it in your chat or message.'); }, function () { toast('Could not copy. Please try again.', true); });
    },
    allPresent: function () { S.wv.members.forEach(function (m) { if (!S.draft[m.id]) S.draft[m.id] = { status: 'P', detail: 'F2F', local: '' }; }); render(); },
    undo: function () { resetDraft(); render(); },
    saveAtt: function () {
      var members = S.wv.members, unmarked = members.filter(function (m) { return !S.draft[m.id]; });
      var noLocal = members.filter(function (m) { var r = S.draft[m.id]; return r && r.detail === 'Local' && !String(r.local || '').trim(); });
      if (noLocal.length) { toast('Please type which Local for ' + noLocal.map(function (m) { return m.name; }).join(', ') + '.', true); return; }
      var allG = S.groupId === 'ALL';
      if (!allG && unmarked.length && !confirm(unmarked.length + ' member(s) are not marked. Save them as Absent (no reason)?')) return;
      // For "All groups", only marked members are saved, so groups not yet taken are left untouched.
      var records = members.filter(function (m) { return !allG || S.draft[m.id]; }).map(function (m) { var r = S.draft[m.id] || { status: 'A', detail: 'Absent', local: '' }; return { memberId: m.id, status: r.status, detail: r.detail, local: r.local || '' }; });
      api('saveAttendance', { groupId: S.groupId, serviceId: S.svcId, records: records }).then(function () { toast('Attendance saved.'); return loadWeek(true); }).catch(fail);
    },
    // dashboard (GS)
    tick: function (el) {
      api('tickTask', { taskId: el.dataset.id, done: el.dataset.done === '1' }).then(function () { return loadHome(); }).catch(fail);
    },
    followUp: function (el) {
      api('followUpTask', { taskId: el.dataset.id, groupId: el.dataset.g }).then(function (r) { toast('Follow-up sent to ' + r.count + ' group' + (r.count > 1 ? 's' : '') + '.'); return LOADERS.tasks(); }).catch(fail);
    },
    tickFor: function (el) {
      api('tickTask', { taskId: el.dataset.id, groupId: el.dataset.g, done: el.dataset.done === '1' }).then(function () { return LOADERS.tasks(); }).catch(fail);
    },
    newConcern: function () { S.sheet = { kind: 'concern', draft: { title: '', details: '', urgency: 'Medium', sendTo: '' } }; render(); loadDirectory(); },
    concernAssign: function (el) { S.sheet = { kind: 'assign', id: el.dataset.id, draft: { assignTo: '' } }; render(); loadDirectory(); },
    urg: function (el) { keepForm(); S.sheet.draft.urgency = el.dataset.v; render(); },
    // members
    gsSector: function (el) { var m = S.members.filter(function (x) { return x.id === el.dataset.id; })[0]; S.sheet = { kind: 'gsSector', memberId: m.id, name: m.name, pick: m.sector.slice(), orig: m.sector.slice().sort().join(','), nickname: m.nickname || '', origNick: m.nickname || '', pending: m.pending }; render(); },
    pickSector: function (el) { toggleIn(S.sheet.pick, el.dataset.v); render(); },
    sendSector: function () {
      var sh = S.sheet, nick = (document.getElementById('gnk') || {}).value;
      var nickCh = nick !== undefined && nick.trim() !== sh.origNick, secCh = !sh.pending && sh.pick.slice().sort().join(',') !== sh.orig;
      if (!nickCh && !secCh) { S.sheet = null; render(); return; }
      var p = nickCh ? api('setNickname', { memberId: sh.memberId, nickname: nick }) : Promise.resolve();
      p.then(function () { return secCh ? api('requestSector', { memberId: sh.memberId, sector: sh.pick }) : null; })
        .then(function (r) { S.sheet = null; toast(secCh ? sentMsg(r, 'Saved.') + (nickCh ? ' Nickname saved.' : '') : 'Nickname saved.'); return loadMembers(); }).catch(fail);
    },
    editMember: function (el) {
      var m = el.dataset.id ? findMember(el.dataset.id) : null, nw = el.dataset.new;
      S.sheet = { kind: 'member', draft: m ? { id: m.id, hasUser: !!m.hasUser, gsAccount: null, fullName: m.name, nickname: m.nickname || '', positions: Object.assign({}, m.positions || {}), groupId: m.groupId, status: m.status, sector: m.sector.slice(), roles: m.roles.slice(), birthdate: m.birthdate || '', baptismDate: m.baptismDate || '', transferFrom: m.transferFrom || '', transferDate: m.transferDate || '' }
        : { id: '', fullName: '', nickname: '', positions: {}, groupId: nw ? '' : S.groupId, status: 'Active', sector: [], roles: [], birthdate: '', baptismDate: nw === 'baptized' ? todayStr() : '', transferFrom: '', transferDate: nw === 'transferred' ? todayStr() : '' } };
      render();
    },
    memTab: function (el) { if (!confirmLeave()) return; S.memTab = el.dataset.t; render(); loadMembers(); },
    openMemTab: function (el) { S.memTab = el.dataset.v; go('members'); },
    memAct: function (el) { S.sheet = { kind: 'mact', id: el.dataset.id }; render(); },
    standingForm: function (el) { S.sheet = { kind: 'standing', id: el.dataset.id, standing: el.dataset.v, draft: el.dataset.v === 'Archived' ? { reason: '', detail: '', date: todayStr(), note: '' } : null }; render(); },
    delForm: function (el) { S.under = null; S.sheet = { kind: 'delMember', id: el.dataset.id }; render(); },
    pickRemove: function (el) { keepForm(); S.sheet.draft.reason = el.dataset.v; render(); },
    setStanding: function (el) {
      var m = findMember(el.dataset.id);
      if (!confirm((m.standing === 'Archived' ? 'Restore ' : 'Mark as found: ') + m.name + '?')) return;
      api('setStanding', { memberId: m.id, standing: '' }).then(function (r) { S.sheet = null; toast(sentMsg(r, m.standing === 'Archived' ? 'Member restored.' : 'Marked as found.')); return loadMembers(); }).catch(fail);
    },
    gsMissing: function () { S.sheet = { kind: 'gsMissing', memberId: S.sheet.memberId, name: S.sheet.name }; render(); },
    mSector: function (el) { keepForm(); toggleIn(S.sheet.draft.sector, el.dataset.v); render(); },
    mRole: function (el) {
      keepForm(); var d = S.sheet.draft; toggleIn(d.roles, el.dataset.v);
      if (el.dataset.v === 'GS') { if (d.roles.indexOf('GS') >= 0 && !d.hasUser) return openGsUser({ fullName: d.fullName, groupId: d.groupId, acc: d.gsAccount, save: function (a) { d.gsAccount = a; } }); d.gsAccount = null; }
      render();
    },
    gsSkip: function () { S.sheet = null; render(); },
    gsEdit: function () { keepForm(); var d = S.sheet.draft; openGsUser({ fullName: d.fullName, groupId: d.groupId, acc: d.gsAccount, save: function (a) { d.gsAccount = a; } }); },
    encSector: function (el) { toggleIn(S.enc.rows[+el.dataset.i].sector, el.dataset.s); render(); },
    encRoles: function (el) { var i = +el.dataset.i; S.sheet = { kind: 'roles', i: i, pick: S.enc.rows[i].roles.slice(), pos: Object.assign({}, S.enc.rows[i].positions || {}), gsAccount: S.enc.rows[i].gsAccount || null }; render(); },
    rolePick: function (el) {
      var sh = S.sheet, row = S.enc.rows[sh.i]; toggleIn(sh.pick, el.dataset.v);
      if (el.dataset.v === 'GS') { if (sh.pick.indexOf('GS') >= 0 && !row.hasUser) return openGsUser({ fullName: row.fullName, groupId: row.groupId, acc: sh.gsAccount, save: function (a) { sh.gsAccount = a; } }); sh.gsAccount = null; }
      render();
    },
    rolesDone: function () { var r = S.enc.rows[S.sheet.i]; r.roles = S.sheet.pick; r.gsAccount = S.sheet.gsAccount || null; r.positions = keepPos(S.sheet.pick, S.sheet.pos); S.sheet = null; render(); },
    encAdd: function () { for (var k = 0; k < 5; k++) S.enc.rows.push(encRow(null)); render(); },
    encUndo: function () { if (confirm('Undo all unsaved changes in the table?')) { S.enc = buildEnc(S.members); render(); } },
    encSave: function () {
      var idx = [], rows = [];
      S.enc.rows.forEach(function (r, i) { if (encChanged(r)) { idx.push(i); rows.push({ id: r.id, fullName: r.fullName, nickname: r.nickname, positions: r.positions, gsAccount: r.roles.indexOf('GS') >= 0 ? r.gsAccount : null, groupId: r.groupId, status: r.status, sector: r.sector, roles: r.roles, birthdate: r.birthdate, baptismDate: r.baptismDate }); } });
      if (!rows.length) return;
      api('saveMembers', { rows: rows }).then(function (res) {
        var msg = [];
        if (res.applied) msg.push(res.applied + ' saved');
        if (res.requested) msg.push(res.requested + ' sent for approval');
        if (res.errors.length) msg.push(res.errors.length + ' with errors');
        toast(msg.join(' · ') || 'Nothing saved.', !!res.errors.length);
        return api('members', { groupId: S.groupId }).then(function (m) {
          var keep = res.errors.map(function (e) { var r = S.enc.rows[idx[e.index]]; return { row: r, err: e.error }; });
          S.members = m; S.enc = buildEnc(m);
          keep.forEach(function (k) {
            var pos = k.row.id ? S.enc.rows.findIndex(function (x) { return x.id === k.row.id; }) : -1;
            if (pos < 0) { S.enc.rows.splice(S.enc.rows.length - 3, 0, k.row); pos = S.enc.rows.length - 4; } else S.enc.rows[pos] = k.row;
            S.enc.errors[pos] = k.err;
          });
          render();
        });
      }).catch(fail);
    },
    // to do
    todoTab: function (el) { S.todoTab = el.dataset.t; render(); },
    approve: function (el) { api('decideRequest', { id: el.dataset.id, decision: 'approve' }).then(function (r) { S.sheet = null; toast(r.status === 'Approved' ? 'Approved and applied.' : 'Approved and sent to Admin.'); return S.view === 'members' ? loadMembers() : loadTodo(); }).catch(fail); },
    reject: function (el) { S.sheet = { kind: 'reject', id: el.dataset.id }; render(); },
    cancelReq: function (el) { if (!confirm('Cancel this request?')) return; api('cancelRequest', { id: el.dataset.id }).then(function () { toast('Request cancelled.'); return loadTodo(); }).catch(fail); },
    concernSeen: function (el) { api('updateConcern', { id: el.dataset.id, status: 'Seen' }).then(loadTodo).catch(fail); },
    concernResolve: function (el) { S.sheet = { kind: 'resolve', id: el.dataset.id }; render(); },
    // tasks
    selTask: function (el) { S.selTask = +el.dataset.i; render(); },
    newTask: function () { S.sheet = { kind: 'task', draft: { title: '', details: '', urgency: 'Medium', dueDate: '', all: true, groups: [] } }; render(); },
    taskAll: function () { keepForm(); S.sheet.draft.all = true; S.sheet.draft.groups = []; render(); },
    taskGroup: function (el) { keepForm(); var d = S.sheet.draft; d.all = false; toggleIn(d.groups, el.dataset.v); if (!d.groups.length) d.all = true; render(); },
    delTask: function (el) { if (!confirm('Delete this task from every GS dashboard?')) return; api('deleteTask', { id: el.dataset.id }).then(function () { toast('Task deleted.'); return LOADERS.tasks(); }).catch(fail); },
    // calendar
    newActivity: function () { S.sheet = { kind: 'activity', item: null }; render(); },
    editActivity: function (el) {
      var a = (S.cal || (S.home && S.home.calendar) || { items: [] }).items.filter(function (x) { return x.id === el.dataset.id && x.kind === 'activity' && x.approved; })[0];
      if (!a || !isMgr()) return;
      S.sheet = { kind: 'activity', item: a }; render();
    },
    delActivity: function (el) { if (!confirm('Delete this activity?')) return; api('deleteActivity', { id: el.dataset.id }).then(function (r) { toast(sentMsg(r, 'Activity deleted.')); return LOADERS.calendar(); }).catch(fail); },
    // manage
    mTab: function (el) { S.manageTab = el.dataset.t; render(); runLoader('manage'); },
    editGroup: function (el) { var id = el.dataset.id; S.sheet = { kind: 'group', item: id ? (S.allGroups || []).filter(function (g) { return g.id === id; })[0] : null }; render(); },
    addSpecial: function () { S.sheet = { kind: 'special', draft: { type: 'SPBB', date: todayStr(), days: 3, title: '' } }; render(); },
    spType: function (el) { S.sheet.draft.type = el.dataset.t; render(); },
    spDays: function (el) { var d = S.sheet.draft; d.days = Math.min(10, Math.max(1, d.days + Number(el.dataset.d))); render(); },
    saveSpecial: function () { api('saveSpecial', S.sheet.draft).then(function (r) { S.sheet = null; toast(sentMsg(r, 'Gathering saved.')); return loadManage(); }).catch(fail); },
    delSpecial: function (el) { if (!confirm('Delete this gathering?')) return; api('deleteSpecial', { eventId: el.dataset.id }).then(function (r) { toast(sentMsg(r, 'Deleted.')); return loadManage(); }).catch(fail); },
    setGsAccount: function (el) {
      var u = el.dataset.u;
      api('setGsAccount', { username: u, newUsername: document.getElementById('gu-' + u).value, groupId: document.getElementById('gg-' + u).value }).then(function (r) { toast(r.message); return loadManage(); }).catch(fail);
    },
    approveUser: function (el) {
      var u = el.dataset.u;
      api('approveUser', { username: u, role: document.getElementById('pr-' + u).value, groupId: document.getElementById('pg-' + u).value }).then(function () { toast('Approved. They can sign in now.'); return loadManage(); }).catch(fail);
    },
    confirmUser: function (el) {
      var u = el.dataset.u;
      api('confirmUser', { username: u, role: document.getElementById('pr-' + u).value, groupId: document.getElementById('pg-' + u).value }).then(function (r) { toast(r.message); return loadManage(); }).catch(fail);
    },
    addUser: function () { S.sheet = { kind: 'addUser', draft: { fullName: '', username: '', pin: '', role: 'GS', groupId: S.groupId || '' } }; render(); },
    openUsers: function () { S.manageTab = 'users'; go('manage'); },
    decline: function (el) { if (!confirm('Decline and delete this registration?')) return; api('declineUser', { username: el.dataset.u }).then(function () { toast('Declined.'); return loadManage(); }).catch(fail); },
    editUser: function (el) { S.sheet = { kind: 'user', item: (S.users || []).filter(function (u) { return u.username === el.dataset.u; })[0] }; render(); },
    monFilter: function (el) { S.monFilter = el.dataset.f; render(); },
    openCase: function (el) { var r = S.mon.rows.filter(function (x) { return x.id === el.dataset.id; })[0]; if (S.sheet && S.sheet.kind === 'monList') S.under = S.sheet; S.sheet = { kind: 'case', id: r.id, draft: { caseStatus: r.caseStatus || 'Need Action', remarks: r.remarks || '' } }; render(); },
    caseSt: function (el) { keepForm(); S.sheet.draft.caseStatus = el.dataset.v; render(); },
    closeSheet: function () { if (S.under) { S.sheet = S.under; S.under = null; } else S.sheet = null; S.sheet2 = null; render(); },
    closeTop: function () { S.sheet = null; render(); },
    overlay: function (el, e) { if (e.target === el) { if (S.under && el.classList.contains('l2')) S.sheet = null; else { S.sheet = null; S.under = null; } S.sheet2 = null; render(); } },
    overlay2: function (el, e) { if (e.target === el) { S.sheet2 = null; render(); } }
  };
  // Keep typed text in sheet forms when the sheet re-renders (e.g. after toggling a chip).
  var REMOVE_REASONS = [['Deceased', 'Passed away'], ['Transferred to', 'Moved to another Local'], ['Excommunicated', 'Expelled from the church'], ['Archived', 'Keep on record only'], ['Other reason', 'State the reason']];
  function suggestUser(name) {
    var nm = String(name || '').replace(/^(bro|sis)\.?\s+/i, '');
    if (nm.indexOf(',') >= 0) {
      var sur = nm.split(',')[0].toLowerCase().replace(/[^a-z]/g, ''), first = (nm.split(',').slice(1).join(' ').replace(/^\s*(bro|sis)\.?\s+/i, '').toLowerCase().replace(/[^a-z\s]/g, '').trim().split(/\s+/)[0] || '');
      return (first && sur ? first + '.' + sur : first || sur).slice(0, 30);
    }
    var p = nm.toLowerCase().replace(/[^a-z\s]/g, '').trim().split(/\s+/).filter(Boolean);
    return (p.length > 1 ? p[0] + '.' + p[p.length - 1] : (p[0] || '')).slice(0, 30);
  }
  // Second-level pop-up to complete a GS user account; returns to the form underneath.
  function openGsUser(o) {
    S.under = S.sheet;
    S.sheet = { kind: 'gsUser', save: o.save, draft: o.acc ? { fullName: o.fullName, username: o.acc.username, pin: o.acc.pin, groupId: o.acc.groupId } : { fullName: o.fullName, username: suggestUser(o.fullName), pin: '123456', groupId: o.groupId || '' } };
    render();
  }
  function copyText(t) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'absolute'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); ok ? res() : rej();
    });
  }
  function loadDirectory() { if (S.directory) return; api('directory', {}, true).then(function (d) { S.directory = d; if (S.sheet) { keepForm(); render(); } }).catch(function () {}); }
  function userSelect(name, sel, allLabel, label) {
    var d = S.directory;
    var opts = (allLabel ? '<option value="">' + esc(allLabel) + '</option>' : '<option value="" disabled' + (sel ? '' : ' selected') + '>Choose a user…</option>') +
      (d ? ['Admin', 'Editor', 'GS'].map(function (role) {
        var us = d.filter(function (u) { return u.role === role; });
        return us.length ? '<optgroup label="' + (role === 'GS' ? 'Group Servants' : role + 's') + '">' + us.map(function (u) { return '<option value="' + esc(u.username) + '"' + (u.username === sel ? ' selected' : '') + '>' + esc(u.fullName) + (u.group ? ' · ' + esc(u.group) : '') + '</option>'; }).join('') + '</optgroup>' : '';
      }).join('') : '<option disabled>Loading users…</option>');
    return '<div class="field"><label for="us-' + name + '">' + esc(label) + '</label><select id="us-' + name + '" name="' + name + '" class="select">' + opts + '</select></div>';
  }
  function keepPos(roles, pos) { var o = {}; roles.forEach(function (r) { if (pos && pos[r]) o[r] = pos[r]; else if (POS_LEVEL_ROLES.indexOf(r) >= 0) o[r] = 'Member'; }); return o; }
  function keepForm() {
    var f = $app.querySelector('.sheet form'); if (!f || !S.sheet) return;
    var d = S.sheet.draft; if (!d) return;
    new FormData(f).forEach(function (v, k) { if (k in d) d[k] = v; });
  }

  var F = {
    login: function (v) {
      S.error = ''; LS.set('lastUser', v.username.trim().toLowerCase());
      api('login', { username: v.username, pin: v.pin }).then(afterLogin).catch(function (e) { S.error = e.message; render(); });
    },
    register: function (v) {
      if (v.pin !== v.pin2) { S.error = 'The two PINs do not match.'; render(); return; }
      api('register', { fullName: v.fullName, username: v.username, pin: v.pin }).then(function (r) { S.error = ''; S.view = 'login'; render(); toast(r.message); })
        .catch(function (e) { S.error = e.message; render(); });
    },
    changePin: function (v) {
      if (v.newPin !== v.newPin2) { toast('The new PINs do not match.', true); return; }
      api('changePin', { oldPin: v.oldPin, newPin: v.newPin }).then(function () {
        toast('PIN changed.'); S.user.mustChange = false; LS.set('user', S.user);
        if (S.view === 'changePin') start(); else render();
      }).catch(fail);
    },
    delMember: function (v) {
      if (!v.sure) { toast('Tick the box to confirm.', true); return; }
      api('deleteMember', { memberId: S.sheet.id, reason: v.reason }).then(function (r) { S.sheet = null; toast(sentMsg(r, 'Deleted.')); return loadMembers(); }).catch(fail);
    },
    gsUser: function (v) {
      if (!/^[a-z0-9._]{3,30}$/.test(String(v.username || '').trim().toLowerCase())) { toast('Username: 3–30 letters, numbers, dots or underscores.', true); return; }
      if (String(v.pin || '').length < 4) { toast('PIN must be at least 4 characters.', true); return; }
      if (!v.groupId) { toast('A Group Servant needs a group.', true); return; }
      S.sheet.save({ username: v.username.trim().toLowerCase(), pin: v.pin, groupId: v.groupId });
      S.sheet = null; toast('GS account details added. They are saved with the member.'); render();
    },
    standing: function (v) {
      var sh = S.sheet;
      var arch = sh.standing === 'Archived', d = sh.draft || {};
      if (arch && !d.reason) { toast('Choose a reason.', true); return; }
      var note = arch ? [String(v.detail || '').trim(), String(v.note || '').trim()].filter(Boolean).join(' · ') : v.note;
      api('setStanding', { memberId: sh.id, standing: sh.standing, reason: arch ? d.reason : '', date: v.date, note: note })
        .then(function (r) { S.sheet = null; toast(sentMsg(r, arch ? 'Member removed.' : 'Marked as missing.')); return loadMembers(); }).catch(fail);
    },
    gsMissing: function (v) {
      api('reportMissing', { memberId: S.sheet.memberId, note: v.note }).then(function (r) { S.sheet = null; toast(sentMsg(r, 'Reported.')); return loadMembers(); }).catch(fail);
    },
    member: function (v) {
      var d = S.sheet.draft;
      api('saveMember', { id: d.id, gsAccount: d.roles.indexOf('GS') >= 0 ? d.gsAccount : null, fullName: v.fullName, nickname: v.nickname, positions: keepPos(d.roles, d.positions), groupId: v.groupId, status: v.status, sector: d.sector, roles: d.roles, birthdate: v.birthdate, baptismDate: v.baptismDate, transferFrom: v.transferFrom, transferDate: v.transferDate })
        .then(function (r) { S.sheet = null; toast(sentMsg(r, 'Member saved.')); return loadMembers(); }).catch(fail);
    },
    reject: function (v) { api('decideRequest', { id: S.sheet.id, decision: 'reject', note: v.note }).then(function () { S.sheet = null; toast('Request rejected.'); return S.view === 'members' ? loadMembers() : loadTodo(); }).catch(fail); },
    resolve: function (v) { api('updateConcern', { id: S.sheet.id, status: 'Resolved', reply: v.reply }).then(function () { S.sheet = null; toast('Concern resolved.'); return S.view === 'todo' ? loadTodo() : loadHome(); }).catch(fail); },
    assign: function (v) {
      if (!v.assignTo) { toast('Choose a user.', true); return; }
      api('updateConcern', { id: S.sheet.id, assignTo: v.assignTo }).then(function () { S.sheet = null; toast('Concern assigned.'); return loadTodo(); }).catch(fail);
    },
    concern: function (v) {
      if (isAdmin() && !v.sendTo) { toast('Choose who to send this to.', true); return; }
      api('sendConcern', { title: v.title, details: v.details, urgency: S.sheet.draft.urgency, sendTo: v.sendTo }).then(function (r) {
        S.sheet = null; toast(r.message); return S.view === 'todo' ? loadTodo() : loadHome();
      }).catch(fail);
    },
    task: function (v) {
      var d = S.sheet.draft;
      api('saveTask', { title: v.title, details: v.details, urgency: d.urgency, dueDate: v.dueDate, groups: d.all ? 'ALL' : d.groups })
        .then(function (r) { S.sheet = null; toast(sentMsg(r, 'Task posted.')); return LOADERS.tasks(); }).catch(fail);
    },
    activity: function (v) {
      var a = S.sheet.item || {};
      api('saveActivity', { id: a.id, title: v.title, date: v.date, endDate: v.endDate, time: v.time, place: v.place, notes: v.notes })
        .then(function (r) { S.sheet = null; toast(sentMsg(r, 'Activity saved.')); return S.view === 'calendar' ? LOADERS.calendar() : loadHome(); }).catch(fail);
    },
    group: function (v) {
      var it = S.sheet.item || {};
      api('saveGroup', { id: it.id, name: v.name, status: v.status || 'Active' }).then(function (r) {
        S.sheet = null; toast(sentMsg(r, 'Group saved.')); return refreshGroups().then(loadManage);
      }).catch(fail);
    },
    addUser: function (v) {
      api('addUser', v).then(function (r) { S.sheet = null; toast(r.message); return loadManage(); }).catch(function (e) { keepForm(); fail(e); });
    },
    user: function (v) { api('saveUser', { username: S.sheet.item.username, role: v.role, groupId: v.groupId, status: v.status }).then(function () { S.sheet = null; toast('User saved.'); return loadManage(); }).catch(fail); },
    resetPin: function (v) { api('resetPin', { username: S.sheet.item.username, pin: v.pin }).then(function (r) { toast(r.message); }).catch(fail); },
    case: function (v) {
      api('setCase', { memberId: S.sheet.id, caseStatus: S.sheet.draft.caseStatus, remarks: v.remarks }).then(function () {
        S.sheet = null; toast('Saved.'); return api('monitor', { groupId: S.monScope, sync: false }).then(function (m) { S.mon = m; render(); });
      }).catch(fail);
    },
    settings: function (v) { api('saveSettings', v).then(function (info) { if (S.home) S.home.info = info; toast('Saved.'); render(); }).catch(fail); }
  };
  Object.assign(A, A2); Object.assign(F, F2);


  // ───────────── Events ─────────────
  $app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    if (el.dataset.a !== 'overlay') e.preventDefault();
    var fn = A[el.dataset.a]; if (fn) fn(el, e);
  });
  $app.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-a]')) { e.preventDefault(); e.target.click(); }
  });
  $app.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-f]'); if (!f) return;
    e.preventDefault();
    var v = {}; new FormData(f).forEach(function (val, k) { v[k] = val; });
    var fn = F[f.dataset.f]; if (fn) fn(v);
  });
  $app.addEventListener('change', function (e) {
    var el = e.target, c = el.dataset.c;
    if (el.dataset.enc) { encInput(el); renderKeepFocus(); return; }
    if (el.dataset.reg) { var rr = S.reg.rows[+el.dataset.i]; rr[el.dataset.reg] = el.value; delete S.reg.errors[+el.dataset.i]; if (el.dataset.reg === 'group') render(); return; }
    if (el.dataset.reg1) { S.reg.one[el.dataset.reg1] = el.value; if (el.dataset.reg1 === 'group') render(); return; }
    if (el.dataset.pos) { setPos(el); return; }
    if (c === 'pickGroup') {
      if (!confirmLeave()) { el.value = S.groupId; return; }
      S.groupId = el.value; LS.set('groupId', S.groupId); runLoader();
    } else if (c === 'monScope') { S.monScope = el.value; runLoader('monitor'); }
    else if (c === 'dashScope') { S.dashScope = el.value; LS.set('dashScope', S.dashScope); runLoader('dash'); }
  });
  function regCount() {
    var n = S.reg.rows.filter(regUsed).length, b = $app.querySelector('[data-a=regSave]');
    if (b) { b.disabled = !n; b.textContent = 'Save all ' + n; }
  }
  function setPos(el) {
    var t = el.dataset.pt, o = t === 'member' ? S.sheet.draft.positions : t === 'reg1' ? S.reg.one.positions : S.sheet.pos;
    if (o) o[el.dataset.pos] = el.value;
    if (el.value.trim()) el.classList.remove('miss');
  }
  function encInput(el) {
    var r = S.enc.rows[+el.dataset.i], f = el.dataset.enc;
    r[f] = el.value;
    delete S.enc.errors[+el.dataset.i];
  }
  $app.addEventListener('input', function (e) {
    var el = e.target, i = el.dataset.i;
    if (el.dataset.enc) { encInput(el); return; }
    if (el.dataset.reg) { S.reg.rows[+el.dataset.i][el.dataset.reg] = el.value; regCount(); return; }
    if (el.dataset.reg1) { S.reg.one[el.dataset.reg1] = el.value; return; }
    if (el.dataset.pos) { setPos(el); return; }
    if (i === 'rowLocal') { var r = S.draft[el.dataset.m]; if (r) r.local = el.value; return; }
    if (!i || !S.sheet) return;
    if (i === 'local') S.sheet.draft.local = el.value;
    if (i === 'spDate') S.sheet.draft.date = el.value;
    if (i === 'spTitle') S.sheet.draft.title = el.value;
  });
  // Re-render after an edit without losing the cell the user tabbed into.
  var rkTimer = null;
  function renderKeepFocus() {
    clearTimeout(rkTimer);
    rkTimer = setTimeout(function () {
      var a = document.activeElement, sel = null, pos = null;
      if (a && a.dataset && (a.dataset.enc || a.dataset.i === 'rowLocal' || a.dataset.a)) {
        sel = a.dataset.enc ? '[data-enc="' + a.dataset.enc + '"][data-i="' + a.dataset.i + '"]'
          : a.dataset.i === 'rowLocal' ? '[data-i="rowLocal"][data-m="' + a.dataset.m + '"]'
          : a.dataset.i !== undefined ? '[data-a="' + a.dataset.a + '"][data-i="' + a.dataset.i + '"]' : null;
        try { pos = a.selectionStart; } catch (e) {}
      }
      if (S.sheet) return;
      render();
      if (sel) { var n = $app.querySelector(sel); if (n) { n.focus(); try { if (pos !== null) n.setSelectionRange(pos, pos); } catch (e) {} } }
    }, 0);
  }
  $app.addEventListener('focusout', function (e) {
    if (e.target.dataset && e.target.dataset.i === 'rowLocal') renderKeepFocus();
  });
  // Paste rows from Excel into the encoding table (Name, Birthdate, Date of baptism).
  $app.addEventListener('paste', function (e) {
    var el = e.target;
    if (!el.dataset || el.dataset.enc !== 'fullName') return;
    var text = (e.clipboardData || window.clipboardData).getData('text');
    if (!/[\n\t]/.test(text)) return;
    e.preventDefault();
    var lines = text.replace(/\r/g, '').split('\n').filter(function (l) { return l.trim(); });
    var start = +el.dataset.i;
    lines.forEach(function (line, k) {
      var cols = line.split('\t'), idx = start + k;
      while (S.enc.rows.length <= idx) S.enc.rows.push(encRow(null));
      var r = S.enc.rows[idx];
      if (r.pending) return;
      r.fullName = (cols[0] || '').trim();
      if (cols[1]) r.birthdate = normDate(cols[1]);
      if (cols[2]) r.baptismDate = normDate(cols[2]);
    });
    if (S.enc.rows.length - S.enc.rows.filter(function (r) { return r.id || r.fullName; }).length < 2) for (var k = 0; k < 3; k++) S.enc.rows.push(encRow(null));
    toast(lines.length + ' row(s) pasted.');
    render();
  });
  window.addEventListener('beforeunload', function (e) { if ((S.view === 'attend' && isDirty()) || (S.view === 'members' && encDirty())) { e.preventDefault(); e.returnValue = ''; } });
  var lastWide = isWide();
  window.addEventListener('resize', function () {
    if (isWide() !== lastWide) { lastWide = isWide(); if (S.view === 'members' && S.members && isMgr() && !S.enc) S.enc = buildEnc(S.members); render(); }
  });

  // ───────────── Boot ─────────────
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  if (S.token && S.user) {
    S.view = 'dash'; render();
    api('me', {}).then(function (r) {
      S.user = r.user; LS.set('user', S.user);
      if (S.user.mustChange) { S.view = 'changePin'; render(); } else start();
    }).catch(function (e) { if (!S.token) S.view = 'login'; toast(e.message, true); render(); });
  } else render();
  window.GSAM_DEBUG = S;
})();
