/* GSAM — Group Servant Attendance Monitoring (front end) */
(function () {
  'use strict';
  var C = window.GSAM_CONFIG || {};
  var $app = document.getElementById('app');
  var LS = {
    get: function (k) { try { return JSON.parse(localStorage.getItem('gsam_' + k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem('gsam_' + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('gsam_' + k); } catch (e) {} }
  };

  var S = {
    token: LS.get('token'), user: LS.get('user'), view: 'login',
    groupId: LS.get('groupId'), date: todayStr(), groups: [],
    dash: null, wv: null, svcId: null, draft: {}, sheet: null,
    manageTab: 'groups', mgGroupId: null, members: null, specials: null, users: null, error: ''
  };

  // ───────────── Utilities ─────────────
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function mondayOf(s) { var dow = new Date(s + 'T00:00:00Z').getUTCDay(); return addDays(s, -((dow + 6) % 7)); }
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function fmtDate(s, withDay) { var d = new Date(s + 'T00:00:00Z'); return (withDay === false ? '' : DAYS[d.getUTCDay()] + ', ') + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate(); }
  function weekLabel(ws) {
    var we = addDays(ws, 6), a = new Date(ws + 'T00:00:00Z'), b = new Date(we + 'T00:00:00Z');
    return MONTHS[a.getUTCMonth()] + ' ' + a.getUTCDate() + ' – ' + (a.getUTCMonth() === b.getUTCMonth() ? '' : MONTHS[b.getUTCMonth()] + ' ') + b.getUTCDate();
  }
  function initials(name) {
    return String(name).replace(/^(Bro|Sis|Brother|Sister)\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('');
  }
  function isMgr() { return S.user && (S.user.role === 'Admin' || S.user.role === 'Editor'); }
  function isAdmin() { return S.user && S.user.role === 'Admin'; }
  function groupName(id) { var g = S.groups.filter(function (x) { return x.id === id; })[0]; return g ? g.name : (S.user && S.user.groupId === id ? S.user.groupName : ''); }

  var IC = {
    bell: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path></svg>',
    back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg>',
    home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"></path></svg>',
    check: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 11l3 3 8-8"></path><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"></path></svg>',
    people: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="4"></circle><path d="M2 21a7 7 0 0 1 14 0"></path><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"></path></svg>',
    gear: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"></path></svg>',
    user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path></svg>',
    cal: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="flex:none"><rect x="3" y="4" width="18" height="17" rx="2"></rect><path d="M3 10h18M8 2v4M16 2v4"></path></svg>',
    church: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v6M9 5h6"></path><path d="M5 22V12l7-4 7 4v10"></path><path d="M10 22v-5h4v5"></path></svg>'
  };

  // ───────────── API ─────────────
  var loadingCount = 0;
  function setLoading(on) {
    loadingCount += on ? 1 : -1;
    var el = document.getElementById('gsam-loading');
    if (loadingCount > 0 && !el) { el = document.createElement('div'); el.id = 'gsam-loading'; el.className = 'loading'; el.innerHTML = '<div class="spin" role="status" aria-label="Loading"></div>'; document.body.appendChild(el); }
    if (loadingCount <= 0 && el) { loadingCount = 0; el.remove(); }
  }
  function api(action, data) {
    if (!C.API_URL) return Promise.reject(new Error('The app is not connected yet. Put the Web App URL in config.js.'));
    var body = Object.assign({ action: action, token: S.token }, data || {});
    setLoading(true);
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
      .finally(function () { setLoading(false); });
  }
  function toast(msg, bad) {
    var t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, bad ? 4500 : 2500);
  }
  function fail(e) { toast(e.message || String(e), true); render(); }

  // ───────────── Navigation ─────────────
  function go(view) {
    S.view = view; S.sheet = null; window.scrollTo(0, 0);
    if (view === 'home') return loadDash();
    if (view === 'attend') return loadWeek();
    if (view === 'members') return loadMembers(S.groupId);
    if (view === 'manage') return loadManage();
    render();
  }
  function signOutLocal() {
    S.token = null; S.user = null; LS.del('token'); LS.del('user');
    S.view = 'login'; S.dash = S.wv = S.members = S.specials = S.users = null; S.groups = [];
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
      if (S.user.role === 'GS') S.groupId = S.user.groupId;
      else if (!g.some(function (x) { return x.id === S.groupId; })) S.groupId = g.length ? g[0].id : null;
      LS.set('groupId', S.groupId);
      go('home');
    }).catch(fail);
  }

  // ───────────── Loaders ─────────────
  function loadDash() {
    if (!S.groupId) { S.dash = null; render(); return; }
    return api('dashboard', { groupId: S.groupId, date: S.date }).then(function (d) { S.dash = d; render(); }).catch(fail);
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
    }).catch(fail);
  }
  function loadMembers(gid) {
    if (!gid) { S.members = []; render(); return; }
    return api('members', { groupId: gid, includeInactive: isMgr() }).then(function (m) { S.members = m; render(); }).catch(fail);
  }
  function loadManage() {
    var t = S.manageTab;
    if (t === 'groups') return api('groups', { includeInactive: true }).then(function (g) { S.allGroups = g; render(); }).catch(fail);
    if (t === 'members') { S.mgGroupId = S.mgGroupId || S.groupId; return loadMembers(S.mgGroupId); }
    if (t === 'gatherings') return api('specials', {}).then(function (s) { S.specials = s; render(); }).catch(fail);
    if (t === 'users') return api('users', {}).then(function (u) { S.users = u; render(); }).catch(fail);
  }
  function refreshGroups() { return api('groups', {}).then(function (g) { S.groups = g; }); }

  // ───────────── Attendance draft ─────────────
  function curSvc() { return S.wv && S.wv.services.filter(function (s) { return s.id === S.svcId; })[0]; }
  function resetDraft() { var s = curSvc(); S.draft = s ? JSON.parse(JSON.stringify(s.records || {})) : {}; }
  function isDirty() { var s = curSvc(); return !!s && JSON.stringify(sortKeys(S.draft)) !== JSON.stringify(sortKeys(s.records || {})); }
  function sortKeys(o) { var r = {}; Object.keys(o).sort().forEach(function (k) { r[k] = o[k]; }); return r; }
  function recTag(r) {
    if (!r) return { cls: 'n', text: 'Not marked' };
    if (r.status === 'P') return { cls: 'p', text: 'Present · ' + (r.detail === 'Local' ? (r.local || 'Other Local') : r.detail) };
    if (r.detail === 'Absent') return { cls: 'a', text: 'Absent' };
    return { cls: 'x', text: 'Excused · ' + r.detail };
  }

  // ───────────── Render ─────────────
  function render() {
    var v = S.view, html;
    if (v === 'login') html = vLogin();
    else if (v === 'register') html = vRegister();
    else if (v === 'changePin') html = vChangePin(true);
    else if (v === 'home') html = vHome();
    else if (v === 'attend') html = vAttend();
    else if (v === 'members') html = vMembers();
    else if (v === 'manage') html = vManage();
    else if (v === 'account') html = vAccount();
    else html = '';
    if (S.sheet) html += vSheet();
    $app.innerHTML = html;
    var f = $app.querySelector('[data-autofocus]'); if (f) f.focus();
  }

  function tabs(active) {
    var items = [['home', 'Home', IC.home], ['attend', 'Attendance', IC.check]];
    if (isMgr()) items.push(['manage', 'Manage', IC.gear]); else items.push(['members', 'Members', IC.people]);
    items.push(['account', 'Account', IC.user]);
    return '<nav class="tabs" aria-label="Main"><div class="in">' + items.map(function (i) {
      return '<button data-a="nav" data-v="' + i[0] + '" class="' + (active === i[0] ? 'on' : '') + '"' + (active === i[0] ? ' aria-current="page"' : '') + '>' + i[2] + i[1] + '</button>';
    }).join('') + '</div></nav>';
  }

  function groupPicker(cls) {
    if (!isMgr() || !S.groups.length) return '';
    return '<label class="hidden" for="gp">Group</label><select id="gp" class="' + (cls || 'grp-select') + '" data-c="pickGroup">' +
      S.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === S.groupId ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') + '</select>';
  }

  function weekBar() {
    return '<div class="weekbar"><button data-a="week" data-d="-7" aria-label="Previous week">‹</button><span>Week of ' + esc(weekLabel(mondayOf(S.date))) + '</span><button data-a="week" data-d="7" aria-label="Next week">›</button></div>';
  }

  function vLogin() {
    return '<div class="login"><div class="login-top"><div class="s1" aria-hidden="true"></div><div class="s2" aria-hidden="true"></div><div class="badge">' + IC.church + '</div>' +
      '<h1>' + esc(C.APP_NAME || 'GSAM') + '</h1><p>' + esc(C.APP_SUBTITLE || '') + '</p></div>' +
      '<form class="login-body" data-f="login" autocomplete="on"><h2>Sign in</h2>' +
      (S.error ? '<div class="err" role="alert">' + esc(S.error) + '</div>' : '') +
      '<div class="field"><label for="lu">Username</label><input id="lu" name="username" class="input" autocapitalize="none" autocomplete="username" required value="' + esc(LS.get('lastUser') || '') + '"></div>' +
      '<div class="field"><label for="lp">PIN / Password</label><input id="lp" name="pin" type="password" class="input" autocomplete="current-password" required></div>' +
      '<button class="btn" type="submit">Sign in</button><div class="divider">New here?</div>' +
      '<button class="btn ghost" type="button" data-a="toRegister">Register an account</button>' +
      '<p class="note" style="text-align:center">No Google account needed. An Admin approves your registration and assigns your role and group.</p>' +
      '<p class="note" style="text-align:center;font-size:12px">v' + esc(C.VERSION || '') + '</p></form></div>';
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

  function vChangePin(forced) {
    var form = '<form data-f="changePin" class="card" style="padding:16px;display:flex;flex-direction:column;gap:14px">' +
      (forced ? '<p class="note">Please set your own PIN before continuing.</p>' : '<h2 style="margin:0;font-size:17px">Change PIN</h2>') +
      '<div class="field"><label for="op">Current PIN</label><input id="op" name="oldPin" type="password" class="input" autocomplete="current-password" required></div>' +
      '<div class="field"><label for="np">New PIN (at least 4)</label><input id="np" name="newPin" type="password" class="input" autocomplete="new-password" required></div>' +
      '<div class="field"><label for="np2">Repeat new PIN</label><input id="np2" name="newPin2" type="password" class="input" autocomplete="new-password" required></div>' +
      '<button class="btn" type="submit">Save new PIN</button></form>';
    if (!forced) return form;
    return '<div class="subhdr"><div class="row"><div style="padding-left:6px"><h1>Set your PIN</h1><small>' + esc(S.user ? S.user.fullName : '') + '</small></div></div></div><main>' + form +
      '<button class="btn plain" data-a="signOut">Sign out</button></main>';
  }

  function vHome() {
    var u = S.user, d = S.dash;
    var hdr = '<header class="hdr"><div class="hdr-top"><div style="min-width:0"><small>' + esc(u.role === 'GS' ? 'Group Servant · ' + (u.groupName || '') : u.role) + '</small><h1>Hi, ' + esc(u.fullName.split(' ').slice(0, 2).join(' ')) + '</h1></div>' +
      '<button class="icon-btn" data-a="nav" data-v="account" aria-label="Account">' + IC.bell + '</button></div>' + groupPicker() + weekBar() + '</header>';
    var body;
    if (!S.groupId) body = '<div class="card empty">No groups yet.' + (isMgr() ? ' Go to <b>Manage → Groups</b> to add your first group.' : ' Ask an Admin to assign you to a group.') + '</div>';
    else if (!d) body = '<div class="card empty">Loading…</div>';
    else {
      body = '';
      if (!d.memberCount) body += '<div class="banner info">This group has no members yet.' + (isMgr() ? ' Add them in Manage → Members.' : ' Ask an Editor or Admin to add them.') + '</div>';
      var cols = Math.min(Math.max(d.tiles.length, 1), 3);
      body += '<div class="tiles" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' + d.tiles.map(function (t) {
        var pct = t.total ? Math.round(t.present * 100 / t.total) : 0;
        var dt = new Date(t.date + 'T00:00:00Z');
        return '<button class="tile" data-a="openSvc" data-s="' + esc(t.id) + '"><span class="t1">' + esc(t.short) + ' · ' + DAYS[dt.getUTCDay()] + '</span>' +
          (t.taken ? '<span class="t2">' + t.present + '<small>/' + t.total + '</small></span><div class="bar"><i style="width:' + pct + '%"></i></div>' +
            '<span class="t3">F2F ' + t.f2f + ' · Zoom ' + t.zoom + (t.local ? ' · Local ' + t.local : '') + '</span>'
            : '<span class="t2">—<small>/' + t.total + '</small></span><span class="warn">' + (t.date > d.today ? 'Upcoming' : 'Not yet taken') + '</span>') + '</button>';
      }).join('') + '</div>';
      d.upcoming.forEach(function (e) {
        body += '<div class="banner">' + IC.cal + '<span><b>' + esc(e.title) + '</b> ' + esc(fmtDate(e.startDate, false)) + (e.days > 1 ? ' – ' + esc(fmtDate(e.endDate, false)) + ' (' + e.days + ' days)' : '') +
          (e.type === 'CMB' ? ' — replaces the separate PM and WS that week.' : '') + '</span></div>';
      });
      body += '<div class="sec-h"><h2>Needs follow-up</h2><span>' + d.followUp.length + ' · no reason given</span></div><div class="card list">' +
        (d.followUp.length ? d.followUp.map(function (m) {
          return '<div class="item"><div class="av">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">Missed: ' + esc(m.missed.join(', ')) + '</span></div>' +
            '<span class="tag ' + (m.streak >= 2 ? 'a' : 'b') + '">' + m.streak + (m.streak === 1 ? ' wk' : ' wks') + '</span></div>';
        }).join('') : '<div class="empty">Nobody to follow up this week.</div>') + '</div>';
      body += '<div class="sec-h"><h2>Excused this week</h2><span>' + d.excused.length + '</span></div><div class="card list">' +
        (d.excused.length ? d.excused.map(function (m) {
          return '<div class="item"><div class="av">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + '</b><span class="sub">Missed ' + esc(m.missed.join(', ')) + '</span></div><span class="tag x">' + esc(m.reasons.join(', ')) + '</span></div>';
        }).join('') : '<div class="empty">No excused absences.</div>') + '</div>';
    }
    return hdr + '<main>' + body + '</main>' + tabs('home');
  }

  function vAttend() {
    var w = S.wv, s = curSvc();
    var head = '<div class="subhdr"><div class="row"><button class="back" data-a="nav" data-v="home" aria-label="Back">' + IC.back + '</button><div style="min-width:0"><h1>Take attendance</h1><small>' +
      esc(groupName(S.groupId)) + (s ? ' · ' + esc(fmtDate(s.date)) : '') + '</small></div></div>' +
      (isMgr() ? groupPicker('select') : '') + weekBar().replace('class="weekbar"', 'class="weekbar" style="background:var(--blue)"');
    if (!S.groupId) return head + '</div><main><div class="card empty">No group selected.</div></main>' + tabs('attend');
    if (!w) return head + '</div><main><div class="card empty">Loading…</div></main>' + tabs('attend');
    head += '<div class="chips">' + w.services.map(function (x) {
      var dt = new Date(x.date + 'T00:00:00Z'), taken = Object.keys(x.records || {}).length > 0;
      return '<button class="chip' + (x.id === S.svcId ? ' on' : '') + '" data-a="pickSvc" data-s="' + esc(x.id) + '">' + esc(x.short) + ' · ' + DAYS[dt.getUTCDay()] + (taken ? '<span class="dot" title="Taken"></span>' : '') + '</button>';
    }).join('') + '</div>';
    if (w.services.some(function (x) { return x.type === 'CMB'; })) head += '<div class="banner">Combined WS-PM this week. It replaces the separate PM and WS — one attendance counts for both.</div>';
    head += '</div>';
    if (!s) return head + '<main><div class="card empty">No services this week.</div></main>' + tabs('attend');
    var members = w.members, present = 0, excused = 0, unmarked = 0;
    members.forEach(function (m) { var r = S.draft[m.id]; if (!r) unmarked++; else if (r.status === 'P') present++; else if (r.detail !== 'Absent') excused++; });
    var body = '';
    if (!s.editable) body += '<div class="banner info">' + (s.date > w.today ? 'This service has not happened yet.' : 'This week is closed. Only an Editor or Admin can change it now.') + '</div>';
    body += '<div class="sec-h"><span><b style="color:var(--ink)">' + present + '</b> present · <b style="color:var(--ink)">' + excused + '</b> excused · ' + members.length + ' members</span>' +
      (s.editable && unmarked ? '<button class="btn sm plain" data-a="allPresent">Mark rest F2F</button>' : '') + '</div>';
    body += members.length ? '<div class="mlist">' + members.map(function (m) {
      var t = recTag(S.draft[m.id]);
      return '<button class="mrow ' + t.cls + '" data-a="openMember" data-m="' + esc(m.id) + '"' + (s.editable ? '' : ' disabled') + '><div class="av" style="width:36px;height:36px">' + esc(initials(m.name)) + '</div><span class="nm">' + esc(m.name) + '</span><span class="tag ' + t.cls + '">' + esc(t.text) + '</span></button>';
    }).join('') + '</div>' : '<div class="card empty">No members in this group yet.</div>';
    var save = s.editable && members.length && isDirty() ? '<div class="savebar"><div class="in"><button class="btn plain" style="flex:1" data-a="undo">Undo</button>' +
      '<button class="btn" style="flex:2" data-a="saveAtt">Save attendance</button></div></div>' : '';
    if (s.editable && !isDirty() && Object.keys(s.records || {}).length) body = '<div class="banner info">Saved. Tap a member to change their attendance.</div>' + body;
    return head + '<main>' + body + '</main>' + (save || tabs('attend'));
  }

  function vMembers() {
    return '<header class="hdr"><div class="hdr-top"><div><small>' + esc(groupName(S.groupId)) + '</small><h1>Members</h1></div></div></header><main>' +
      '<p class="note">Only Editors and Admins can add or move members. Ask them if someone is missing.</p>' +
      '<div class="card list">' + (S.members && S.members.length ? S.members.map(function (m) {
        return '<div class="item"><div class="av">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + '</b></div></div>';
      }).join('') : '<div class="empty">' + (S.members ? 'No members yet.' : 'Loading…') + '</div>') + '</div></main>' + tabs('members');
  }

  function vManage() {
    var t = S.manageTab;
    var segs = [['groups', 'Groups'], ['members', 'Members'], ['gatherings', 'Gatherings']];
    if (isAdmin()) segs.push(['users', 'Users']);
    var body = '<div class="seg" role="tablist">' + segs.map(function (s) { return '<button role="tab" aria-selected="' + (t === s[0]) + '" class="' + (t === s[0] ? 'on' : '') + '" data-a="mTab" data-t="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>';
    if (t === 'groups') {
      var gs = S.allGroups;
      body += '<button class="btn" data-a="editGroup">+ Add group</button><div class="card list">' + (gs ? (gs.length ? gs.map(function (g) {
        return '<button class="item" style="width:100%;border:none;background:none;text-align:left;border-bottom:1px solid #EEF1F4" data-a="editGroup" data-id="' + esc(g.id) + '"><div class="grow"><b>' + esc(g.name) + '</b><span class="sub">' + g.memberCount + ' members · GS: ' + esc(g.servants.join(', ') || 'none yet') + '</span></div>' +
          (g.status === 'Inactive' ? '<span class="tag n">Inactive</span>' : '') + '</button>';
      }).join('') : '<div class="empty">No groups yet.</div>') : '<div class="empty">Loading…</div>') + '</div>';
    } else if (t === 'members') {
      body += '<div class="field"><label for="mg">Group</label><select id="mg" class="select" data-c="mgGroup">' + S.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === S.mgGroupId ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join('') + '</select></div>';
      if (!S.groups.length) body += '<div class="card empty">Add a group first.</div>';
      else body += '<button class="btn" data-a="editMember">+ Add member</button><div class="card list">' + (S.members ? (S.members.length ? S.members.map(function (m) {
        return '<button class="item" style="width:100%;border:none;background:none;text-align:left;border-bottom:1px solid #EEF1F4" data-a="editMember" data-id="' + esc(m.id) + '"><div class="av">' + esc(initials(m.name)) + '</div><div class="grow"><b>' + esc(m.name) + '</b></div>' + (m.status === 'Inactive' ? '<span class="tag n">Inactive</span>' : '') + '</button>';
      }).join('') : '<div class="empty">No members in this group yet.</div>') : '<div class="empty">Loading…</div>') + '</div>';
    } else if (t === 'gatherings') {
      body += '<button class="btn" data-a="addSpecial">+ Add special gathering</button><div class="card list">' + (S.specials ? (S.specials.length ? S.specials.map(function (e) {
        return '<div class="item"><div class="grow"><b>' + esc(e.title) + '</b><span class="sub">' + esc(fmtDate(e.startDate)) + (e.days > 1 ? ' – ' + esc(fmtDate(e.endDate)) + ' · ' + e.days + ' days' : '') + '</span></div><span class="tag ' + (e.type === 'CMB' ? 'x' : 'b') + '">' + (e.type === 'CMB' ? 'WS-PM' : 'SPBB') + '</span>' +
          '<button class="btn sm danger" data-a="delSpecial" data-id="' + esc(e.eventId) + '" aria-label="Delete ' + esc(e.title) + '">Delete</button></div>';
      }).join('') : '<div class="empty">No special gatherings scheduled.</div>') : '<div class="empty">Loading…</div>') + '</div>';
    } else if (t === 'users') {
      var us = S.users || [], pend = us.filter(function (u) { return u.status === 'Pending'; }), act = us.filter(function (u) { return u.status !== 'Pending'; });
      body += '<div class="sec-h"><h2>Pending registrations</h2><span>' + pend.length + '</span></div>';
      body += pend.length ? pend.map(function (u) {
        return '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px"><div><b>' + esc(u.fullName) + '</b><div class="note">@' + esc(u.username) + ' · ' + esc((u.createdAt || '').slice(0, 10)) + '</div></div>' +
          '<div class="row2"><div class="field"><label for="pr-' + esc(u.username) + '">Role</label><select class="select" id="pr-' + esc(u.username) + '">' + roleOpts('GS') + '</select></div>' +
          '<div class="field"><label for="pg-' + esc(u.username) + '">Group</label><select class="select" id="pg-' + esc(u.username) + '"><option value="">—</option>' + groupOpts('') + '</select></div></div>' +
          '<div class="row2"><button class="btn sm" data-a="approve" data-u="' + esc(u.username) + '">Approve</button><button class="btn sm plain" data-a="decline" data-u="' + esc(u.username) + '">Decline</button></div></div>';
      }).join('') : '<div class="card empty">No pending registrations.</div>';
      body += '<div class="sec-h"><h2>All users</h2><span>' + act.length + '</span></div><div class="card list">' + act.map(function (u) {
        return '<button class="item" style="width:100%;border:none;background:none;text-align:left;border-bottom:1px solid #EEF1F4" data-a="editUser" data-u="' + esc(u.username) + '"><div class="grow"><b>' + esc(u.fullName) + '</b><span class="sub">@' + esc(u.username) + (u.groupName ? ' · ' + esc(u.groupName) : '') + '</span></div>' +
          '<span class="tag ' + (u.status === 'Disabled' ? 'n' : u.role === 'Admin' ? 'x' : u.role === 'Editor' ? 'p' : 'b') + '">' + esc(u.status === 'Disabled' ? 'Disabled' : u.role) + '</span></button>';
      }).join('') + '</div>';
    }
    return '<header class="hdr"><div class="hdr-top"><div><small>' + esc(S.user.role) + '</small><h1>Manage</h1></div></div></header><main>' + body + '</main>' + tabs('manage');
  }
  function roleOpts(sel) { return ['GS', 'Editor', 'Admin'].map(function (r) { return '<option' + (r === sel ? ' selected' : '') + '>' + r + '</option>'; }).join(''); }
  function groupOpts(sel) { return S.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === sel ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join(''); }

  function vAccount() {
    var u = S.user;
    return '<header class="hdr"><div class="hdr-top"><div><small>@' + esc(u.username) + '</small><h1>' + esc(u.fullName) + '</h1></div></div></header><main>' +
      '<div class="card list"><div class="item"><div class="grow"><span class="sub">Role</span><b>' + esc(u.role) + '</b></div></div>' +
      (u.groupName ? '<div class="item"><div class="grow"><span class="sub">Group</span><b>' + esc(u.groupName) + '</b></div></div>' : '') + '</div>' +
      vChangePin(false) + '<button class="btn plain" data-a="signOut">Sign out</button><p class="note" style="text-align:center">' + esc(C.APP_NAME) + ' v' + esc(C.VERSION) + '</p></main>' + tabs('account');
  }

  // ───────────── Sheets (pop-ups) ─────────────
  function vSheet() {
    var sh = S.sheet, inner = '';
    if (sh.kind === 'mark') {
      var m = S.wv.members.filter(function (x) { return x.id === sh.memberId; })[0], s = curSvc(), d = sh.draft;
      var po = [['F2F', 'F2F'], ['Zoom', 'Zoom'], ['Local', 'Other Local']], ao = [['Sick', 'Sick'], ['Work', 'Work'], ['Out of Town', 'Out of Town'], ['Absent', 'Absent (no reason)']];
      inner = '<h3>' + esc(m.name) + '</h3><div class="note" style="margin-top:-10px">' + esc(s.label) + ' · ' + esc(fmtDate(s.date)) + '</div>' +
        '<span class="lbl" style="color:var(--p-fg)">PRESENT — HOW DID THEY ATTEND?</span><div class="opts" style="grid-template-columns:repeat(3,minmax(0,1fr))">' +
        po.map(function (o) { var on = d.status === 'P' && d.detail === o[0]; return '<button class="opt p' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="pick" data-st="P" data-dt="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        (d.status === 'P' && d.detail === 'Local' ? '<div class="field"><label for="loc">What Local?</label><input id="loc" class="input" data-i="local" value="' + esc(d.local || '') + '" placeholder="e.g. Locale of Dasmariñas" data-autofocus></div>' : '') +
        '<span class="lbl" style="color:var(--a-fg)">ABSENT — REMARK</span><div class="opts" style="grid-template-columns:repeat(2,minmax(0,1fr))">' +
        ao.map(function (o) { var on = d.status === 'A' && d.detail === o[0]; return '<button class="opt a' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-a="pick" data-st="A" data-dt="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<div style="display:flex;gap:10px"><button class="btn plain" style="flex:1" data-a="closeSheet">Cancel</button><button class="btn" style="flex:2" data-a="doneMark">Done</button></div>';
    } else if (sh.kind === 'group') {
      var g = sh.item || {};
      inner = '<h3>' + (g.id ? 'Edit group' : 'Add group') + '</h3><form data-f="group" style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="field"><label for="gn">Group name</label><input id="gn" name="name" class="input" required value="' + esc(g.name || '') + '" placeholder="e.g. Group 7" data-autofocus></div>' +
        (g.id ? '<div class="field"><label for="gs">Status</label><select id="gs" name="status" class="select"><option' + (g.status !== 'Inactive' ? ' selected' : '') + '>Active</option><option' + (g.status === 'Inactive' ? ' selected' : '') + '>Inactive</option></select></div>' : '') +
        '<div style="display:flex;gap:10px"><button type="button" class="btn plain" style="flex:1" data-a="closeSheet">Cancel</button><button class="btn" style="flex:2" type="submit">Save</button></div></form>';
    } else if (sh.kind === 'member') {
      var mm = sh.item || {};
      inner = '<h3>' + (mm.id ? 'Edit member' : 'Add member') + '</h3><form data-f="member" style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="field"><label for="mn">Full name</label><input id="mn" name="fullName" class="input" required value="' + esc(mm.name || '') + '" placeholder="e.g. Sis. Ana Lim" data-autofocus></div>' +
        '<div class="field"><label for="mgx">Group</label><select id="mgx" name="groupId" class="select">' + groupOpts(mm.groupId || S.mgGroupId) + '</select></div>' +
        (mm.id ? '<div class="field"><label for="ms">Status</label><select id="ms" name="status" class="select"><option' + (mm.status !== 'Inactive' ? ' selected' : '') + '>Active</option><option' + (mm.status === 'Inactive' ? ' selected' : '') + '>Inactive</option></select></div><p class="note">Inactive members are hidden from attendance but their history is kept.</p>' : '') +
        '<div style="display:flex;gap:10px"><button type="button" class="btn plain" style="flex:1" data-a="closeSheet">Cancel</button><button class="btn" style="flex:2" type="submit">Save</button></div></form>';
    } else if (sh.kind === 'special') {
      var sp = sh.draft;
      inner = '<h3>Add special gathering</h3><div class="note" style="margin-top:-10px">Applies to all groups</div>' +
        '<div class="seg"><button class="' + (sp.type === 'SPBB' ? 'on' : '') + '" data-a="spType" data-t="SPBB">SPBB</button><button class="' + (sp.type === 'CMB' ? 'on' : '') + '" data-a="spType" data-t="CMB">Combined WS-PM</button></div>' +
        (sp.type === 'SPBB' ? '<div class="field"><label for="spt">Title (optional)</label><input id="spt" class="input" data-i="spTitle" value="' + esc(sp.title) + '" placeholder="SPBB"></div>' : '') +
        '<div class="field"><label for="spd">' + (sp.type === 'SPBB' ? 'Start date' : 'Date of combined service') + '</label><input id="spd" type="date" class="input" data-i="spDate" value="' + esc(sp.date) + '"></div>' +
        (sp.type === 'SPBB' ? '<div class="field"><label>Number of days</label><div class="stepper"><button data-a="spDays" data-d="-1" aria-label="Fewer days">−</button><b>' + sp.days + '</b><button data-a="spDays" data-d="1" aria-label="More days">+</button><span class="note">Default 3</span></div></div>' : '') +
        '<div class="banner ' + (sp.type === 'SPBB' ? 'info' : '') + '">' + (sp.type === 'SPBB' ? 'Each SPBB day gets its own attendance. Regular services in those dates stay as they are.' : 'For that whole week the separate PM and WS are switched off for every group. One Combined WS-PM attendance counts for both.') + '</div>' +
        '<div style="display:flex;gap:10px"><button class="btn plain" style="flex:1" data-a="closeSheet">Cancel</button><button class="btn" style="flex:2" data-a="saveSpecial">Save gathering</button></div>';
    } else if (sh.kind === 'user') {
      var uu = sh.item;
      inner = '<h3>' + esc(uu.fullName) + '</h3><div class="note" style="margin-top:-10px">@' + esc(uu.username) + '</div><form data-f="user" style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="row2"><div class="field"><label for="ur">Role</label><select id="ur" name="role" class="select">' + roleOpts(uu.role) + '</select></div>' +
        '<div class="field"><label for="ug">Group</label><select id="ug" name="groupId" class="select"><option value="">—</option>' + groupOpts(uu.groupId) + '</select></div></div>' +
        '<div class="field"><label for="us">Status</label><select id="us" name="status" class="select"><option' + (uu.status === 'Active' ? ' selected' : '') + '>Active</option><option' + (uu.status === 'Disabled' ? ' selected' : '') + '>Disabled</option></select></div>' +
        '<button class="btn" type="submit">Save changes</button></form>' +
        '<form data-f="resetPin" style="display:flex;gap:10px;align-items:flex-end"><div class="field" style="flex:1"><label for="rpn">Reset PIN to</label><input id="rpn" name="pin" class="input" placeholder="new temporary PIN"></div><button class="btn sm plain" style="height:50px" type="submit">Reset</button></form>' +
        '<button class="btn plain" data-a="closeSheet">Close</button>';
    }
    return '<div class="overlay" data-a="overlay"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + inner + '</div></div>';
  }

  // ───────────── Actions ─────────────
  var A = {
    nav: function (el) {
      var v = el.dataset.v;
      if (S.view === 'attend' && isDirty() && !confirm('You have unsaved attendance. Leave without saving?')) return;
      go(v);
    },
    toRegister: function () { S.error = ''; S.view = 'register'; render(); },
    toLogin: function () { S.error = ''; S.view = 'login'; render(); },
    signOut: function () { api('logout', {}).catch(function () {}); signOutLocal(); render(); },
    week: function (el) {
      if (S.view === 'attend' && isDirty() && !confirm('You have unsaved attendance. Leave without saving?')) return;
      S.date = addDays(S.date, Number(el.dataset.d));
      S.view === 'attend' ? loadWeek() : loadDash();
    },
    openSvc: function (el) { S.svcId = el.dataset.s; S.view = 'attend'; loadWeek(true); },
    pickSvc: function (el) {
      if (el.dataset.s === S.svcId) return;
      if (isDirty() && !confirm('You have unsaved attendance for this service. Switch without saving?')) return;
      S.svcId = el.dataset.s; resetDraft(); render();
    },
    openMember: function (el) {
      var id = el.dataset.m, r = S.draft[id];
      S.sheet = { kind: 'mark', memberId: id, draft: r ? Object.assign({}, r) : { status: 'P', detail: 'F2F', local: '' } };
      render();
    },
    pick: function (el) { var d = S.sheet.draft; d.status = el.dataset.st; d.detail = el.dataset.dt; render(); },
    doneMark: function () {
      var d = S.sheet.draft;
      if (d.status === 'P' && d.detail === 'Local' && !String(d.local || '').trim()) { toast('Please type which Local.', true); return; }
      S.draft[S.sheet.memberId] = { status: d.status, detail: d.detail, local: d.detail === 'Local' ? String(d.local).trim() : '' };
      S.sheet = null; render();
    },
    closeSheet: function () { S.sheet = null; render(); },
    overlay: function (el, e) { if (e.target === el) { S.sheet = null; render(); } },
    allPresent: function () { S.wv.members.forEach(function (m) { if (!S.draft[m.id]) S.draft[m.id] = { status: 'P', detail: 'F2F', local: '' }; }); render(); },
    undo: function () { resetDraft(); render(); },
    saveAtt: function () {
      var members = S.wv.members, unmarked = members.filter(function (m) { return !S.draft[m.id]; });
      if (unmarked.length && !confirm(unmarked.length + ' member(s) are not marked. Save them as Absent (no reason)?')) return;
      var records = members.map(function (m) { var r = S.draft[m.id] || { status: 'A', detail: 'Absent', local: '' }; return { memberId: m.id, status: r.status, detail: r.detail, local: r.local || '' }; });
      api('saveAttendance', { groupId: S.groupId, serviceId: S.svcId, records: records })
        .then(function () { toast('Attendance saved.'); return loadWeek(true); }).catch(fail);
    },
    mTab: function (el) { S.manageTab = el.dataset.t; S.members = null; loadManage(); render(); },
    editGroup: function (el) { var id = el.dataset.id; S.sheet = { kind: 'group', item: id ? (S.allGroups || []).filter(function (g) { return g.id === id; })[0] : null }; render(); },
    editMember: function (el) { var id = el.dataset.id; S.sheet = { kind: 'member', item: id ? (S.members || []).filter(function (m) { return m.id === id; })[0] : null }; render(); },
    addSpecial: function () { S.sheet = { kind: 'special', draft: { type: 'SPBB', date: todayStr(), days: 3, title: '' } }; render(); },
    spType: function (el) { S.sheet.draft.type = el.dataset.t; render(); },
    spDays: function (el) { var d = S.sheet.draft; d.days = Math.min(10, Math.max(1, d.days + Number(el.dataset.d))); render(); },
    saveSpecial: function () {
      var d = S.sheet.draft;
      api('saveSpecial', d).then(function () { S.sheet = null; toast('Gathering saved.'); loadManage(); }).catch(fail);
    },
    delSpecial: function (el) {
      if (!confirm('Delete this gathering?')) return;
      api('deleteSpecial', { eventId: el.dataset.id }).then(function () { toast('Deleted.'); loadManage(); }).catch(fail);
    },
    approve: function (el) {
      var u = el.dataset.u, role = document.getElementById('pr-' + u).value, gid = document.getElementById('pg-' + u).value;
      api('approveUser', { username: u, role: role, groupId: gid }).then(function () { toast('Approved.'); loadManage(); }).catch(fail);
    },
    decline: function (el) {
      if (!confirm('Decline and delete this registration?')) return;
      api('declineUser', { username: el.dataset.u }).then(function () { toast('Declined.'); loadManage(); }).catch(fail);
    }
  };
  A.editUser = function (el) { S.sheet = { kind: 'user', item: (S.users || []).filter(function (u) { return u.username === el.dataset.u; })[0] }; render(); };

  var F = {
    login: function (v) {
      S.error = '';
      LS.set('lastUser', v.username.trim().toLowerCase());
      api('login', { username: v.username, pin: v.pin }).then(afterLogin).catch(function (e) { S.error = e.message; render(); });
    },
    register: function (v) {
      if (v.pin !== v.pin2) { S.error = 'The two PINs do not match.'; render(); return; }
      api('register', { fullName: v.fullName, username: v.username, pin: v.pin }).then(function (r) {
        S.error = ''; S.view = 'login'; render(); toast(r.message);
      }).catch(function (e) { S.error = e.message; render(); });
    },
    changePin: function (v) {
      if (v.newPin !== v.newPin2) { toast('The new PINs do not match.', true); return; }
      api('changePin', { oldPin: v.oldPin, newPin: v.newPin }).then(function () {
        toast('PIN changed.');
        S.user.mustChange = false; LS.set('user', S.user);
        if (S.view === 'changePin') start(); else render();
      }).catch(fail);
    },
    group: function (v) {
      var it = S.sheet.item || {};
      api('saveGroup', { id: it.id, name: v.name, status: v.status || 'Active' }).then(function () {
        S.sheet = null; toast('Group saved.'); return refreshGroups().then(function () {
          if (!S.groupId && S.groups.length) { S.groupId = S.groups[0].id; LS.set('groupId', S.groupId); }
          loadManage();
        });
      }).catch(fail);
    },
    member: function (v) {
      var it = S.sheet.item || {};
      api('saveMember', { id: it.id, fullName: v.fullName, groupId: v.groupId, status: v.status || 'Active' }).then(function () {
        S.sheet = null; toast('Member saved.'); S.mgGroupId = v.groupId; loadManage();
      }).catch(fail);
    },
    user: function (v) {
      api('saveUser', { username: S.sheet.item.username, role: v.role, groupId: v.groupId, status: v.status }).then(function () {
        S.sheet = null; toast('User saved.'); loadManage();
      }).catch(fail);
    },
    resetPin: function (v) {
      api('resetPin', { username: S.sheet.item.username, pin: v.pin }).then(function (r) { toast(r.message); }).catch(fail);
    }
  };

  // ───────────── Events ─────────────
  $app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    if (el.dataset.a !== 'overlay') e.preventDefault();
    var fn = A[el.dataset.a]; if (fn) fn(el, e);
  });
  $app.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-f]'); if (!f) return;
    e.preventDefault();
    var v = {}; new FormData(f).forEach(function (val, k) { v[k] = val; });
    var fn = F[f.dataset.f]; if (fn) fn(v);
  });
  $app.addEventListener('change', function (e) {
    var el = e.target, c = el.dataset.c;
    if (c === 'pickGroup') {
      if (S.view === 'attend' && isDirty() && !confirm('You have unsaved attendance. Switch group without saving?')) { el.value = S.groupId; return; }
      S.groupId = el.value; LS.set('groupId', S.groupId); S.view === 'attend' ? loadWeek() : loadDash();
    } else if (c === 'mgGroup') { S.mgGroupId = el.value; S.members = null; loadMembers(S.mgGroupId); }
  });
  $app.addEventListener('input', function (e) {
    var el = e.target, i = el.dataset.i;
    if (!i || !S.sheet) return;
    if (i === 'local') S.sheet.draft.local = el.value;
    if (i === 'spDate') S.sheet.draft.date = el.value;
    if (i === 'spTitle') S.sheet.draft.title = el.value;
  });
  window.addEventListener('beforeunload', function (e) { if (S.view === 'attend' && isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  // ───────────── Boot ─────────────
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
  if (S.token && S.user) {
    S.view = 'home'; render();
    api('me', {}).then(function (r) {
      S.user = r.user; LS.set('user', S.user);
      if (S.user.mustChange) { S.view = 'changePin'; render(); } else start();
    }).catch(function (e) { if (!S.token) { S.view = 'login'; } toast(e.message, true); render(); });
  } else render();
  window.GSAM_DEBUG = S;
})();
