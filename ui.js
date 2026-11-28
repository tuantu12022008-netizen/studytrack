/* StudyTrack – khung giao diện: tiện ích, modal, router, đăng nhập → lý lịch → nhập điểm, Tổng quan. */
(function (g) {
  'use strict';
  var ST = g.ST, C = ST.Core, CUR = g.CURRICULUM, doc = g.document;
  ST.ui = { step: null, photoDraft: null };
  ST.act = {}; ST.onchange = {}; ST.oninput = {}; ST.submit = {}; ST.views = {};

  /* ================= Tiện ích ================= */
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function icon(n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '"/></svg>'; }
  function f2(n) { return n == null ? '–' : n.toFixed(2); }
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  var WD = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
  var WD_SHORT = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  function ring(pct, size, stroke, big, small, label) {
    var r = (size - stroke) / 2, c = 2 * Math.PI * r, d = c * Math.max(0, Math.min(100, pct)) / 100, m = size / 2;
    return '<div class="ring" style="width:' + size + 'px;height:' + size + 'px"><svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="Hoàn thành ' + Math.round(pct) + '%">' +
      '<circle class="ring-bg" cx="' + m + '" cy="' + m + '" r="' + r + '" stroke-width="' + stroke + '" fill="none"/>' +
      '<circle class="ring-fg" cx="' + m + '" cy="' + m + '" r="' + r + '" stroke-width="' + stroke + '" fill="none" stroke-linecap="round" stroke-dasharray="' + d.toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + m + ' ' + m + ')"/></svg>' +
      '<div class="ring-txt">' + (label ? '<i>' + label + '</i>' : '') + '<b>' + big + '</b><span>' + small + '</span></div></div>';
  }
  function bar(pct, label, cls) {
    pct = Math.max(0, Math.min(100, pct));
    return '<div class="bar ' + (cls || '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '" aria-label="' + esc(label) + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>';
  }
  function empty(msg, cta) { return '<div class="empty">' + icon('info') + '<p>' + msg + '</p>' + (cta || '') + '</div>'; }

  var STATUS_LABEL = { none: 'Chưa học', learning: 'Đang học', done: 'Đã hoàn thành', exempt: 'Miễn/Công nhận' };
  var SUPP_LABEL = { no: 'Chưa đạt', doing: 'Đang thực hiện', pass: 'Đạt', recog: 'Được công nhận' };
  var SUPP_NAME = { gdtc: 'Giáo dục thể chất', gdqp: 'GDQP-AN', lang: 'Chuẩn ngoại ngữ đầu ra' };
  function courseBadge(r) {
    var e = C.evalCourse(r);
    if (r.status === 'exempt') return '<span class="badge soft">Miễn/Công nhận</span>';
    if (r.status === 'done' && e.graded) return e.earned ? '<span class="badge solid">' + icon('check') + 'Đạt</span>' : '<span class="badge outline warn">' + icon('alert') + 'Chưa đạt</span>';
    if (r.status === 'done') return '<span class="badge outline">Thiếu điểm</span>';
    if (r.status === 'learning') return '<span class="badge soft">Đang học</span>';
    return '<span class="badge outline muted">Chưa học</span>';
  }
  function gradeText(r) { var e = C.evalCourse(r); return e.graded ? e.letter + ' · ' + e.gp.toFixed(1) : '–'; }

  /* ================= Thông báo & hộp thoại ================= */
  ST.toast = function (msg, kind) {
    var box = $('#toasts'); if (!box) return;
    var el = doc.createElement('div'); el.className = 'toast ' + (kind || 'ok');
    el.innerHTML = icon(kind === 'err' ? 'alert' : kind === 'info' ? 'info' : 'check') + '<span>' + esc(msg) + '</span>';
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 300); }, kind === 'err' ? 6000 : 3200);
  };
  var lastFocus = null;
  ST.modal = {
    open: function (title, body, opts) {
      opts = opts || {}; ST.modal.close(true);
      lastFocus = doc.activeElement;
      var root = $('#modal-root');
      root.innerHTML = '<div class="modal-back" data-act="modalBackdrop"><div class="modal ' + (opts.wide ? 'wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<div class="modal-head"><h2 id="modal-title">' + esc(title) + '</h2><button type="button" class="icon-btn" data-act="closeModal" aria-label="Đóng">' + icon('x') + '</button></div>' +
        '<div class="modal-body">' + body + '</div></div></div>';
      doc.body.classList.add('modal-open');
      var first = $('[autofocus], input:not([type=hidden]):not([disabled]), select, textarea', root) || $('.modal button.primary, .modal .btn', root);
      if (first) setTimeout(function () { first.focus(); }, 30);
    },
    close: function (silent) {
      var root = $('#modal-root'); if (!root || !root.innerHTML) return;
      root.innerHTML = ''; doc.body.classList.remove('modal-open');
      if (!silent && lastFocus && doc.contains(lastFocus)) { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
      if (ST.modal._resolve) { var r = ST.modal._resolve; ST.modal._resolve = null; r(false); }
    },
    confirm: function (o) {
      return new Promise(function (resolve) {
        ST.modal.open(o.title, '<p class="modal-msg">' + o.message + '</p><div class="modal-foot"><button type="button" class="btn ghost" data-act="closeModal">' + (o.cancel || 'Hủy') + '</button>' +
          '<button type="button" class="btn ' + (o.danger ? 'danger' : 'primary') + '" data-act="confirmYes">' + (o.ok || 'Đồng ý') + '</button></div>');
        ST.modal._resolve = resolve;
      });
    }
  };
  ST.act.closeModal = function () { ST.modal.close(); };
  ST.act.modalBackdrop = function (el, e) { if (e.target === el) ST.modal.close(); };
  ST.act.confirmYes = function () { var r = ST.modal._resolve; ST.modal._resolve = null; ST.modal.close(true); if (r) r(true); };
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $('#modal-root .modal')) { ST.modal.close(); }
    if (e.key === 'Tab' && $('#modal-root .modal')) { // giữ focus trong hộp thoại
      var f = $$('#modal-root button, #modal-root input, #modal-root select, #modal-root textarea, #modal-root a[href]').filter(function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!f.length) return; var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && doc.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && doc.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  /** Hiện lỗi dưới từng trường. errs: { tênTrường: 'thông báo' } */
  function showErrors(form, errs) {
    $$('.err', form).forEach(function (x) { x.textContent = ''; });
    $$('[aria-invalid]', form).forEach(function (x) { x.removeAttribute('aria-invalid'); x.classList.remove('invalid'); });
    var first = null;
    Object.keys(errs).forEach(function (k) {
      var err = $('[data-for="' + k + '"]', form); if (err) err.textContent = errs[k];
      var inp = form.elements[k]; if (inp && inp.setAttribute) { inp.setAttribute('aria-invalid', 'true'); inp.classList.add('invalid'); if (!first) first = inp; }
    });
    if (first) first.focus();
    return Object.keys(errs).length === 0;
  }
  ST.h = {
    esc: esc, icon: icon, f2: f2, $: $, $$: $$, ring: ring, bar: bar, empty: empty, WD: WD, WD_SHORT: WD_SHORT,
    STATUS_LABEL: STATUS_LABEL, SUPP_LABEL: SUPP_LABEL, SUPP_NAME: SUPP_NAME, courseBadge: courseBadge, gradeText: gradeText, showErrors: showErrors
  };

  /* ================= Chủ đề sáng / tối ================= */
  function currentTheme() { return doc.documentElement.getAttribute('data-theme') || 'light'; }
  function applyTheme(t) {
    doc.documentElement.setAttribute('data-theme', t);
    var m = doc.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', t === 'dark' ? '#070D1F' : '#F4F7FE');
    $$('[data-act="toggleTheme"]').forEach(function (b) {
      b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
      b.setAttribute('aria-label', t === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối');
      b.setAttribute('title', t === 'dark' ? 'Giao diện sáng' : 'Giao diện tối');
    });
  }
  ST.act.toggleTheme = function () { var t = currentTheme() === 'dark' ? 'light' : 'dark'; ST.setTheme(t); applyTheme(t); };
  function themeBtn() { var t = currentTheme(); return '<button type="button" class="icon-btn theme-btn" data-act="toggleTheme" aria-label="' + (t === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối') + '" title="Đổi giao diện sáng/tối">' + icon(t === 'dark' ? 'sun' : 'moon') + '</button>'; }

  /* ================= Router ================= */
  var NAV = [['overview', 'Tổng quan', 'home'], ['courses', 'Học phần', 'book'], ['profile', 'Hồ sơ', 'user'], ['backup', 'Sao lưu', 'database']];
  /* Mỗi màn hình thuộc về một trong 4 ô; ô có nhiều chức năng hiện thanh thẻ con phía trên nội dung. */
  var SECTION = { overview: 'overview', courses: 'courses', grades: 'courses', goals: 'courses', profile: 'profile', backup: 'backup' };
  var SUBTABS = {
    courses: [['courses', 'Danh mục', 'book'], ['grades', 'Nhập điểm', 'edit'], ['goals', 'Mục tiêu', 'target']]
  };
  function subnav(name) {
    var tabs = SUBTABS[SECTION[name]]; if (!tabs) return '';
    return '<nav class="subnav" aria-label="Chức năng trong mục">' + tabs.map(function (t) {
      return '<a class="subtab' + (t[0] === name ? ' active' : '') + '" href="#/' + t[0] + '"' + (t[0] === name ? ' aria-current="page"' : '') + '>' + icon(t[2]) + '<span>' + t[1] + '</span></a>';
    }).join('') + '</nav>';
  }
  function route() { var m = /^#\/([a-z]+)/.exec(g.location.hash); return m && ST.views[m[1]] ? m[1] : 'overview'; }
  ST.route = route;
  ST.go = function (name) { if (route() === name && g.location.hash === '#/' + name) ST.render(); else g.location.hash = '#/' + name; };
  g.addEventListener('hashchange', function () { if (ST.stage() === 'main') { ST.renderView(true); closeNav(); } });
  function closeNav() { doc.body.classList.remove('nav-open'); }
  ST.act.openNav = function () { doc.body.classList.add('nav-open'); };
  ST.act.closeNav = closeNav;

  ST.stage = function () {
    return 'main'; /* Đã bỏ đăng nhập và nhập lý lịch ban đầu: vào thẳng giao diện chính. */
  };

  /* ================= Vẽ khung ================= */
  function shell() {
    var cur = route(), s = ST.state, p = s.profile;
    var sec = SECTION[cur];
    var nav = '<div class="nav-group">' + NAV.map(function (it) {
      var on = it[0] === sec;
      return '<a class="nav-item' + (on ? ' active' : '') + '" href="#/' + it[0] + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(it[2]) + '<span>' + it[1] + '</span></a>';
    }).join('') + '</div>';
    var initials = (p.name.trim().split(/\s+/).slice(-1)[0] || 'S').charAt(0).toUpperCase();
    var avatar = p.photo ? '<img src="' + p.photo + '" alt="">' : '<span>' + esc(initials) + '</span>';
    doc.getElementById('app').innerHTML =
      '<div class="app">' +
      '<header class="topnav" id="sidebar"><a class="brand-mini" href="#/overview" aria-label="Tiến độ học tập"><span class="logo">' + icon('award') + '</span><b>Tiến độ học tập</b></a>' +
      '<nav aria-label="Điều hướng chính">' + nav + '</nav><div class="grow"></div>' +
      '<p id="saveState" class="save-state" role="status"><i class="dot"></i><span>Đã lưu trên thiết bị</span></p>' + themeBtn() +
      '<a class="user" href="#/profile" aria-label="Hồ sơ"><div class="avatar">' + avatar + '</div><div class="user-txt"><b>' + esc(p.name || 'Sinh viên') + '</b><small>' + esc(p.mssv || 'Chưa cập nhật hồ sơ') + '</small></div></a></header>' +
      '<div class="main"><div class="topbar"><div class="page-title"><p class="eyebrow" id="pageEyebrow"></p><h1 id="pageTitle" tabindex="-1"></h1></div></div>' +
      '<main id="view"></main></div></div>';
    updateSaveState();
  }
  function updateSaveState(failed) {
    var el = $('#saveState'); if (!el) return;
    var offline = !g.navigator.onLine;
    var txt = !ST.persistent || failed ? 'Không lưu được – hãy xuất sao lưu' : offline ? 'Ngoại tuyến · dữ liệu vẫn được lưu' : 'Đã lưu trên thiết bị';
    el.className = 'save-state' + (!ST.persistent || failed ? ' bad' : '');
    el.lastChild.textContent = txt;
  }
  doc.addEventListener('st:saved', function (e) { updateSaveState(!e.detail.ok); });
  g.addEventListener('online', function () { updateSaveState(); });
  g.addEventListener('offline', function () { updateSaveState(); });

  ST.renderView = function (resetScroll) {
    var name = route(), v = ST.views[name], view = $('#view'); if (!view) return;
    var y = g.scrollY;
    view.innerHTML = subnav(name) + '<div class="view view-' + name + '">' + v.render() + '</div>';
    $('#pageTitle').textContent = v.title; $('#pageEyebrow').textContent = v.eyebrow || '';
    doc.title = v.title + ' · StudyTrack';
    $$('.nav-item').forEach(function (a) { var on = a.getAttribute('href') === '#/' + SECTION[name]; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (v.mount) v.mount(view);
    if (resetScroll) { g.scrollTo(0, 0); } else { g.scrollTo(0, y); }
  };
  ST.render = function () {
    var stage = ST.stage();
    if (stage !== 'main') { renderAuth(stage); return; }
    if (!$('.app')) shell();
    ST.renderView(false);
  };

  /* ================= Đăng nhập → Lý lịch → Nhập điểm ================= */
  var STEPS = [['login', 'Đăng nhập'], ['profile', 'Lý lịch'], ['grades', 'Điểm đã học']];
  function stepper(cur) {
    var idx = STEPS.map(function (x) { return x[0]; }).indexOf(cur);
    return '<ol class="stepper" aria-label="Các bước thiết lập">' + STEPS.map(function (x, i) {
      return '<li class="' + (i < idx ? 'done' : i === idx ? 'active' : '') + '"' + (i === idx ? ' aria-current="step"' : '') + '><i>' + (i < idx ? icon('check') : (i + 1)) + '</i><span>' + x[1] + '</span></li>';
    }).join('<li class="sep" aria-hidden="true"></li>') + '</ol>';
  }
  function authFrame(stage, inner) {
    return '<div class="auth"><aside class="auth-brand"><div class="blob b1"></div><div class="blob b2"></div><div class="brand big"><div class="logo">' + icon('award') + '</div><div><b>StudyTrack</b><small>Kỹ thuật phần mềm · Khóa tuyển 2025</small></div></div>' +
      '<h2>Theo dõi tiến độ học tập, rõ ràng và chủ động.</h2>' +
      '<ul class="feat"><li>' + icon('check') + 'Tín chỉ tích lũy / 138, ĐTB hệ 4 và hệ 10 tự động</li><li>' + icon('target') + 'Mục tiêu tốt nghiệp: còn cần bao nhiêu điểm?</li>' +
      '<li>' + icon('check-square') + 'Deadline kiểu Notion, thời khóa biểu, lịch ngày lễ</li><li>' + icon('lock') + 'Dữ liệu lưu ngay trên máy bạn, dùng được khi mất mạng</li></ul></aside>' +
      '<section class="auth-main"><div class="auth-top">' + stepper(stage) + themeBtn() + '</div><div class="auth-card">' + inner + '</div></section></div>';
  }
  function renderAuth(stage) {
    var html;
    if (stage === 'login') html = authFrame('login', loginHtml());
    else if (stage === 'profile') html = authFrame('profile', profileFormHtml(true));
    else html = authFrame('grades', gradesStepHtml());
    doc.getElementById('app').innerHTML = html;
    doc.title = (stage === 'login' ? 'Đăng nhập' : stage === 'profile' ? 'Lý lịch sinh viên' : 'Điểm đã học') + ' · StudyTrack';
    var f = $('.auth-card input:not([type=hidden]):not([type=file])'); if (f) f.focus();
  }
  function loginHtml() {
    return '<p class="eyebrow">Bước 1 / 3</p><h1>Đăng nhập</h1><p class="muted">Đây là cổng giả lập: <b>nhập gì cũng vào được</b>, thậm chí để trống. Mật khẩu không được lưu; dữ liệu học tập chỉ nằm trên trình duyệt này.</p>' +
      '<form data-submit="login" class="form" novalidate><label class="field"><span>Tên đăng nhập</span><input name="username" type="text" autocomplete="username" placeholder="Ví dụ: sinhvien" maxlength="80" value="' + esc(ST.state.account.username) + '"></label>' +
      '<label class="field"><span>Mật khẩu</span><input name="password" type="password" autocomplete="current-password" placeholder="Nhập gì cũng được"></label>' +
      '<button class="btn primary lg" type="submit">Đăng nhập' + icon('chevron-right') + '</button></form>' +
      '<div class="divider"><span>hoặc</span></div><label class="btn ghost full file-btn">' + icon('upload') + 'Khôi phục từ file .json<input type="file" accept=".json,application/json" data-change="importFile" hidden></label>';
  }
  ST.submit.login = function (form) {
    var u = form.elements.username.value.trim();
    ST.login(u || 'Khách'); ST.render();
  };

  function profileFormHtml(first) {
    var p = ST.state.profile, photo = ST.ui.photoDraft != null ? ST.ui.photoDraft : p.photo;
    var maxDob = C.addDays(C.today(), -365 * 14);
    return (first ? '<p class="eyebrow">Bước 2 / 3</p><h1>Lý lịch sinh viên</h1><p class="muted">Nhập một lần, lưu trên thiết bị. Chuyên ngành và khóa tuyển cố định theo CTĐT K2025.</p>' : '') +
      '<form data-submit="profile" class="form" novalidate id="profile-form"><div class="photo-row"><div class="photo-box" id="photoBox">' + (photo ? '<img src="' + photo + '" alt="Ảnh 3×4">' : '<span>Ảnh 3×4</span>') + '</div>' +
      '<div><label class="btn ghost sm file-btn">' + icon('upload') + 'Chọn ảnh<input type="file" accept="image/*" data-change="photo" hidden></label>' +
      '<p class="hint">Ảnh được cắt về tỉ lệ 3×4 và thu nhỏ tự động. Không bắt buộc.</p></div></div>' +
      '<div class="grid2"><label class="field span2"><span>Họ và tên *</span><input name="name" type="text" autocomplete="name" maxlength="120" value="' + esc(p.name) + '" placeholder="Nguyễn Văn A"><small class="err" data-for="name" role="alert"></small></label>' +
      '<label class="field"><span>Ngày sinh *</span><input name="dob" type="date" min="1980-01-01" max="' + maxDob + '" value="' + esc(p.dob) + '"><small class="err" data-for="dob" role="alert"></small></label>' +
      '<label class="field"><span>Giới tính</span><select name="gender"><option value="">Không nêu</option>' + ['Nam', 'Nữ', 'Khác'].map(function (x) { return '<option' + (p.gender === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>MSSV *</span><input name="mssv" type="text" inputmode="numeric" maxlength="10" value="' + esc(p.mssv) + '" placeholder="25120001"><small class="err" data-for="mssv" role="alert"></small></label>' +
      '<label class="field"><span>Lớp</span><input name="className" type="text" maxlength="40" value="' + esc(p.className) + '" placeholder="25CTT1"></label>' +
      '<label class="field"><span>Email</span><input name="email" type="email" maxlength="120" value="' + esc(p.email) + '" placeholder="ten@student.hcmus.edu.vn"><small class="err" data-for="email" role="alert"></small></label>' +
      '<label class="field"><span>Số điện thoại</span><input name="phone" type="tel" maxlength="20" value="' + esc(p.phone) + '"><small class="err" data-for="phone" role="alert"></small></label>' +
      '<label class="field"><span>Chuyên ngành</span><input type="text" value="Kỹ thuật phần mềm" readonly></label><label class="field"><span>Khóa tuyển</span><input type="text" value="2025" readonly></label></div>' +
      '<div class="actions">' + (first ? '<button type="button" class="btn ghost" data-act="authBack">Quay lại</button>' : '<button type="button" class="btn ghost" data-act="closeModal">Hủy</button>') +
      '<button class="btn primary" type="submit">' + (first ? 'Tiếp tục' + icon('chevron-right') : 'Lưu hồ sơ') + '</button></div></form>';
  }
  function validateProfile(form) {
    var v = {}, errs = {};
    ['name', 'dob', 'gender', 'mssv', 'className', 'email', 'phone'].forEach(function (k) { v[k] = form.elements[k].value.trim(); });
    if (v.name.length < 2) errs.name = 'Nhập họ và tên (ít nhất 2 ký tự).';
    if (!v.dob) errs.dob = 'Chọn ngày sinh.';
    else { var y = +v.dob.slice(0, 4); if (!(y >= 1980) || v.dob > C.addDays(C.today(), -365 * 14)) errs.dob = 'Ngày sinh không hợp lệ (từ năm 1980, tối thiểu 14 tuổi).'; }
    if (!/^\d{6,10}$/.test(v.mssv)) errs.mssv = 'MSSV chỉ gồm chữ số, 6–10 ký tự.';
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errs.email = 'Email chưa đúng định dạng.';
    if (v.phone && !/^[0-9+\s().-]{8,20}$/.test(v.phone)) errs.phone = 'Số điện thoại chưa hợp lệ.';
    return { v: v, errs: errs };
  }
  function saveProfile(v) {
    var p = ST.state.profile;
    p.name = v.name.replace(/\s+/g, ' '); p.dob = v.dob; p.birthYear = +v.dob.slice(0, 4); p.gender = v.gender; p.mssv = v.mssv;
    p.className = v.className; p.email = v.email; p.phone = v.phone;
    if (ST.ui.photoDraft != null) p.photo = ST.ui.photoDraft; ST.ui.photoDraft = null;
  }
  ST.submit.profile = function (form) {
    var r = validateProfile(form); if (!showErrors(form, r.errs)) return;
    saveProfile(r.v); ST.ui.step = null;
    if (ST.state.onboarded) { ST.save(); ST.modal.close(true); shell(); ST.renderView(false); ST.toast('Đã lưu hồ sơ'); }
    else { ST.save(); ST.render(); }
  };
  ST.act.authBack = function () {
    if (ST.stage() === 'grades') { ST.ui.step = 'profile'; ST.render(); }
    else { ST.logout(); ST.render(); }
  };
  ST.act.logout = function () { ST.logout(); ST.ui.step = null; doc.getElementById('app').innerHTML = ''; ST.render(); };
  ST.act.editProfile = function () { ST.modal.open('Chỉnh sửa hồ sơ', profileFormHtml(false), { wide: true }); };
  ST.onchange.photo = function (el) {
    var file = el.files && el.files[0]; if (!file) return;
    if (!/^image\//.test(file.type)) { ST.toast('Hãy chọn một tệp ảnh.', 'err'); return; }
    if (file.size > 10 * 1024 * 1024) { ST.toast('Ảnh quá lớn (tối đa 10 MB).', 'err'); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var W = 240, H = 320, cv = doc.createElement('canvas'); cv.width = W; cv.height = H;
        var ar = W / H, iar = img.width / img.height, sw, sh, sx, sy;
        if (iar > ar) { sh = img.height; sw = sh * ar; sx = (img.width - sw) / 2; sy = 0; } else { sw = img.width; sh = sw / ar; sx = 0; sy = (img.height - sh) / 2; }
        var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
        ST.ui.photoDraft = cv.toDataURL('image/jpeg', 0.85);
        $$('#photoBox').forEach(function (b) { b.innerHTML = '<img src="' + ST.ui.photoDraft + '" alt="Ảnh 3×4">'; });
      };
      img.onerror = function () { ST.toast('Không đọc được ảnh này.', 'err'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file); el.value = '';
  };

  /* ---- Bước 3: điểm đã học ---- */
  function courseOptions(selected) {
    var byBlock = {};
    ST.Core.allCourses().forEach(function (c) { var b = c.isSupplementary ? 'Điều kiện phụ (không tính 138 TC/GPA)' : c.knowledgeBlock; (byBlock[b] = byBlock[b] || []).push(c); });
    return '<option value="">Chọn học phần</option>' + Object.keys(byBlock).map(function (b) {
      return '<optgroup label="' + esc(b) + '">' + byBlock[b].slice().sort(function (x, y) { return (x.recommendedTerm || 99) - (y.recommendedTerm || 99) || x.courseCode.localeCompare(y.courseCode); }).map(function (c) {
        return '<option value="' + c.courseCode + '"' + (c.courseCode === selected ? ' selected' : '') + '>' + c.courseCode + ' – ' + esc(c.courseName) + ' (' + c.credits + ' TC)</option>';
      }).join('') + '</optgroup>';
    }).join('');
  }
  function rowHtml() {
    return '<div class="grade-row"><label class="field"><span class="sr">Học phần</span><select name="course">' + courseOptions('') + '</select></label>' +
      '<label class="field score"><span class="sr">Điểm hệ 10</span><input name="score" type="text" inputmode="decimal" placeholder="0 – 10" maxlength="5"></label>' +
      '<button type="button" class="icon-btn danger-ghost" data-act="rowRemove" aria-label="Xóa hàng">' + icon('x') + '</button><small class="err row-err" role="alert"></small></div>';
  }
  function updateRowButtons() {
    var rows = $$('.grade-row'); $$('[data-act="rowRemove"]').forEach(function (b) { b.disabled = rows.length <= 1; });
    var box = $('#rows'); if (box) box.classList.toggle('scroll', rows.length > 3);
  }
  function gradesStepHtml() {
    return '<p class="eyebrow">Bước 3 / 3</p><h1>Học phần đã học và điểm</h1><p class="muted">Không bắt buộc – bạn có thể nhập sau ở mục Nhập điểm. Điểm hệ 10 từ 0 đến 10; hệ thống tự quy đổi sang điểm chữ và hệ 4.</p>' +
      '<form data-submit="gradesStep" class="form" novalidate><div class="rows-head"><span>Học phần</span><span>Điểm hệ 10</span><span></span></div><div id="rows" class="rows">' + rowHtml() + rowHtml() + '</div>' +
      '<div class="rows-add"><button type="button" class="btn ghost sm" data-act="rowAdd">' + icon('plus') + 'Thêm</button></div>' +
      '<div class="actions"><button type="button" class="btn ghost" data-act="authBack">Quay lại</button><button type="button" class="btn ghost" data-act="skipGrades">Bỏ qua, nhập sau</button><button class="btn primary" type="submit">Bắt đầu theo dõi</button></div></form>' +
      '<div class="divider"><span>hoặc</span></div><label class="btn ghost full file-btn">' + icon('upload') + 'Khôi phục từ file .json<input type="file" accept=".json,application/json" data-change="importFile" hidden></label>';
  }
  ST.act.rowAdd = function () { var box = $('#rows'); box.insertAdjacentHTML('beforeend', rowHtml()); updateRowButtons(); var s = $$('.grade-row select').pop(); if (s) s.focus(); };
  ST.act.rowRemove = function (el) { var rows = $$('.grade-row'); if (rows.length <= 1) return; el.closest('.grade-row').remove(); updateRowButtons(); };
  ST.act.skipGrades = function () { ST.state.onboarded = true; ST.save(); g.location.hash = '#/overview'; ST.render(); };
  ST.submit.gradesStep = function (form) {
    var rows = $$('.grade-row', form), seen = {}, res = {}, bad = false;
    rows.forEach(function (row) {
      var sel = $('select', row), inp = $('input', row), err = $('.row-err', row);
      err.textContent = ''; sel.classList.remove('invalid'); inp.classList.remove('invalid');
      var code = sel.value, raw = inp.value.trim();
      if (!code && !raw) return;
      if (!code) { err.textContent = 'Chọn học phần cho điểm này.'; sel.classList.add('invalid'); bad = true; return; }
      if (seen[code]) { err.textContent = 'Học phần này đã được chọn ở hàng khác.'; sel.classList.add('invalid'); bad = true; return; }
      seen[code] = 1;
      var sc = C.parseScore(raw);
      if (!sc.ok || sc.value == null) { err.textContent = sc.ok ? 'Nhập điểm hệ 10 (0 – 10).' : sc.error; inp.classList.add('invalid'); inp.setAttribute('aria-invalid', 'true'); bad = true; return; }
      res[code] = { status: 'done', score10: sc.value, note: '' };
    });
    if (bad) { var f = $('.invalid', form); if (f) f.focus(); return; }
    Object.keys(res).forEach(function (k) { ST.state.results[k] = res[k]; });
    ST.state.onboarded = true; ST.save(); g.location.hash = '#/overview'; ST.render();
    ST.toast(Object.keys(res).length ? 'Đã lưu ' + Object.keys(res).length + ' học phần' : 'Bắt đầu theo dõi');
  };

  /* ---- Khôi phục từ file (dùng ở màn hình đăng nhập, bước 3 và mục Sao lưu) ---- */
  ST.onchange.importFile = function (el) {
    var file = el.files && el.files[0]; if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var r = C.importData(String(fr.result));
      if (!r.ok) { ST.toast('Không nhập được: ' + r.error + ' Dữ liệu hiện tại được giữ nguyên.', 'err'); return; }
      var done = function () { ST.state = r.state; ST.save(); if (!ST.isLoggedIn()) ST.login(r.state.account.username || 'Khách'); g.location.hash = '#/overview'; ST.render(); ST.toast('Đã khôi phục dữ liệu từ ' + file.name); };
      if (ST.stage() === 'main' && (ST.state.onboarded)) {
        ST.modal.confirm({ title: 'Ghi đè dữ liệu hiện tại?', message: 'Tệp hợp lệ. Dữ liệu hiện có trên thiết bị sẽ được thay bằng nội dung của <b>' + esc(file.name) + '</b>.', ok: 'Khôi phục', danger: true }).then(function (y) { if (y) done(); });
      } else done();
    };
    fr.onerror = function () { ST.toast('Không đọc được tệp.', 'err'); };
    fr.readAsText(file); el.value = '';
  };

  /* ================= Tổng quan ================= */
  function lineChart(sum, goal) {
    var W = 600, H = 250, L = 38, R = 14, T = 16, B = 34, iw = W - L - R, ih = H - T - B;
    var X = function (t) { return L + (t - 1) / 7 * iw; }, Y = function (v) { return T + (1 - v / 4) * ih; };
    var grid = [0, 1, 2, 3, 4].map(function (v) { return '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="axis" x="' + (L - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>'; }).join('');
    var xs = [1, 2, 3, 4, 5, 6, 7, 8].map(function (t) { return '<text class="axis" x="' + X(t) + '" y="' + (H - 10) + '" text-anchor="middle">HK' + t + '</text>'; }).join('');
    var pts = sum.terms, goalLine = '';
    if (goal && goal.mode === 'gpa4') {
      var gv = goal.value;
      goalLine = '<line class="ln-goal" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(gv) + '" y2="' + Y(gv) + '"/><text class="goal-txt" x="' + (W - R) + '" y="' + (Y(gv) - 6) + '" text-anchor="end">Mục tiêu ' + gv.toFixed(2) + '</text>';
    }
    var path = function (key) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.term).toFixed(1) + ' ' + Y(p[key]).toFixed(1); }).join(''); };
    var body = pts.length ? '<path class="ln-term" d="' + path('gpa4') + '"/><path class="ln-cum" d="' + path('cum4') + '"/>' +
      pts.map(function (p) { return '<rect class="pt-term" x="' + (X(p.term) - 4) + '" y="' + (Y(p.gpa4) - 4) + '" width="8" height="8" transform="rotate(45 ' + X(p.term) + ' ' + Y(p.gpa4) + ')"><title>HK' + p.term + ' · ĐTB học kỳ ' + p.gpa4.toFixed(2) + '</title></rect>'; }).join('') +
      pts.map(function (p) { return '<circle class="pt-cum" cx="' + X(p.term) + '" cy="' + Y(p.cum4) + '" r="4.5"><title>HK' + p.term + ' · ĐTB tích lũy ' + p.cum4.toFixed(2) + '</title></circle>'; }).join('') : '';
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Biểu đồ ĐTB hệ 4 theo học kỳ">' + grid + xs + goalLine + body + '</svg>' +
      '<div class="legend"><span><i class="lg cum"></i>ĐTB tích lũy (nét liền)</span><span><i class="lg term"></i>ĐTB học kỳ (nét đứt)</span>' + (goalLine ? '<span><i class="lg goal"></i>Mục tiêu</span>' : '') + '</div>' +
      (pts.length ? '' : '<p class="chart-empty">Chưa có điểm theo học kỳ. Nhập điểm để xem biểu đồ.</p>');
  }
  function goalMini(sum) {
    var plan = C.goalPlan(sum, ST.state.goal);
    if (!plan) return '<div class="card goal-card"><div class="card-h"><h3>' + icon('target') + 'Mục tiêu của bạn</h3></div>' + empty('Bạn muốn tốt nghiệp loại Giỏi? Xuất sắc? Hay đạt ĐTB 3.4? Đặt mục tiêu để biết các môn còn lại cần bao nhiêu điểm.', '<a class="btn primary sm" href="#/goals">Đặt mục tiêu</a>') + '</div>';
    return '<div class="card goal-card"><div class="card-h"><h3>' + icon('target') + 'Mục tiêu của bạn</h3><a class="link" href="#/goals">Chi tiết</a></div><p class="goal-label">' + esc(plan.label) + '</p>' + ST.goalStatusHtml(plan, true) + '</div>';
  }
  ST.views.overview = {
    title: 'Tổng quan', eyebrow: 'Tiến độ học tập',
    render: function () {
      var s = ST.state, sum = C.compute(s), p = s.profile, today = C.today();
      var year = new Date().getFullYear();
      var missing = sum.mandatoryMissing;
      return '<section class="hero"><div class="hero-main"><p class="eyebrow">Xin chào</p><h2>' + esc(p.name || 'Sinh viên Kỹ thuật phần mềm') + '</h2><p class="sub">' + (p.mssv ? 'MSSV ' + esc(p.mssv) + ' · ' : '') + 'Kỹ thuật phần mềm · Khóa tuyển 2025</p>' +
        '<div class="hero-stats"><div><b>' + sum.acc + '</b><span>TC tích lũy</span></div><div><b>' + sum.remaining + '</b><span>TC còn thiếu</span></div><div><b>' + sum.okCount + '/5</b><span>Điều kiện đạt</span></div></div>' +
        '<div class="hero-actions"><a class="btn light" href="#/grades">' + icon('edit') + 'Cập nhật điểm</a><a class="btn glass" href="#/goals">' + icon('target') + 'Mục tiêu</a></div></div>' +
        '<div class="hero-ring">' + ring(sum.pct, 188, 14, sum.acc + '<em> / ' + sum.total + '</em>', Math.round(sum.pct) + '% hoàn thành', 'Tín chỉ tích lũy') + '</div></section>' +

        '<div class="grid-stats"><div class="card stat"><p class="label">ĐTB tích lũy · hệ 4</p><p class="num">' + f2(sum.gpa4) + '</p><p class="meta">' + (sum.rank ? '<span class="badge soft">' + icon('award') + sum.rank + '</span>' : '<span class="muted">Chưa có điểm</span>') + ' <span class="muted">Tối thiểu để tốt nghiệp: 2.00</span></p></div>' +
        '<div class="card stat"><p class="label">ĐTB tích lũy · hệ 10</p><p class="num">' + f2(sum.gpa10) + '</p><p class="meta">' + (sum.gpa10 != null ? '<span class="badge soft">Xếp loại ' + C.rank10(sum.gpa10) + '</span>' : '<span class="muted">Chưa có điểm</span>') + '</p></div>' +
        goalMini(sum) + '</div>' +

        '<div class="grid-2"><div class="card"><div class="card-h"><h3>Tiến độ theo khối kiến thức</h3></div><div class="blocks">' + sum.blocks.map(function (b) {
          return '<div class="block-row"><div class="row-h"><span>' + esc(b.label) + '</span><b>' + b.earned + ' / ' + b.required + ' TC</b></div>' + bar(b.pct * 100, b.label) + (b.overflow ? '<small class="muted">Học vượt: ' + b.overflow + ' TC (không tính vào tiến độ)</small>' : '') + '</div>';
        }).join('') + '</div></div>' +
        '<div class="card"><div class="card-h"><h3>Điểm trung bình qua các học kỳ (hệ 4)</h3></div>' + lineChart(sum, s.goal) + '</div></div>' +

        '<div class="grid-2"><div class="card"><div class="card-h"><h3>Cảnh báo tốt nghiệp</h3><span class="badge ' + (sum.okCount === 5 ? 'solid' : 'outline') + '">' + sum.okCount + '/5 điều kiện đạt</span></div><ul class="conds">' + sum.conditions.map(function (c) {
          return '<li class="' + (c.ok ? 'ok' : '') + '"><span class="cd">' + (c.ok ? icon('check') : '') + '</span><div><b>' + esc(c.label) + '</b><small>' + esc(c.detail) + '</small></div><span class="badge ' + (c.ok ? 'solid' : 'outline') + '">' + (c.ok ? 'Đạt' : 'Chưa đạt') + '</span></li>';
        }).join('') + '</ul><p class="hint">Công cụ cảnh báo cá nhân, không thay thế việc xét tốt nghiệp chính thức của Trường.</p></div>' +
        '<div class="stack"><div class="card tint"><div class="card-h"><h3>Học phần tự chọn</h3></div><p class="big-note">Còn thiếu <b>' + sum.electiveShortage + ' tín chỉ</b> tự chọn</p><p class="muted">Gồm các nhóm “chọn n tín chỉ” ở Khối 1, phần còn thiếu của Khối 3 (Ngành/Chuyên ngành) và Khối 4 (Tốt nghiệp).</p><a class="btn ghost sm" href="#/courses?type=Tự chọn">Xem danh sách tự chọn</a></div>' +
        '<div class="card"><div class="card-h"><h3>Học phần bắt buộc chưa đạt</h3><span class="badge outline">' + missing.length + '</span></div>' + (missing.length ? '<ul class="plain">' + missing.slice(0, 6).map(function (c) { return '<li><span>' + esc(c.courseName) + '</span><small>' + c.courseCode + ' · ' + c.credits + ' TC</small></li>'; }).join('') + '</ul>' + (missing.length > 6 ? '<a class="link" href="#/courses?type=Bắt buộc&status=open">Xem thêm ' + (missing.length - 6) + ' học phần</a>' : '') : empty('Bạn đã hoàn thành mọi học phần bắt buộc.')) + '</div></div></div>';
    }
  };

  /* ================= Sự kiện chung ================= */
  doc.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var fn = ST.act[el.getAttribute('data-act')]; if (fn) fn(el, e);
  });
  doc.addEventListener('change', function (e) { var el = e.target.closest('[data-change]'); if (!el) return; var fn = ST.onchange[el.getAttribute('data-change')]; if (fn) fn(el, e); });
  doc.addEventListener('input', function (e) { var el = e.target.closest('[data-input]'); if (!el) return; var fn = ST.oninput[el.getAttribute('data-input')]; if (fn) fn(el, e); });
  doc.addEventListener('submit', function (e) { var f = e.target.closest('[data-submit]'); if (!f) return; e.preventDefault(); var fn = ST.submit[f.getAttribute('data-submit')]; if (fn) fn(f, e); });

  ST.start = function () {
    var t = ST.getTheme() || (g.matchMedia && g.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(t);
    ST.state.onboarded = true;
    if (!g.location.hash) g.history.replaceState(null, '', '#/overview');
    ST.render();
  };
})(window);
