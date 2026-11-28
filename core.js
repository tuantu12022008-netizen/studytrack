/* StudyTrack – lõi dữ liệu và tính toán (không đụng tới giao diện). */
(function (g) {
  'use strict';
  var ST = g.ST = g.ST || {};
  var CUR = g.CURRICULUM;
  var KEY = 'studytrack.v2', THEME_KEY = 'studytrack.theme', SESSION_KEY = 'studytrack.session', VERSION = 2;
  var TOTAL = CUR.totalCredits; // 138

  /* ---------- Ngày tháng ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function today() { return g.__TODAY || toStr(new Date()); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return toStr(d); }
  function diffDays(a, b) { return Math.round((parse(a) - parse(b)) / 86400000); }
  function dow(s) { return parse(s).getDay() || 7; }               // Thứ 2 = 1 … CN = 7
  function mondayOf(s) { return addDays(s, 1 - dow(s)); }
  function fmtDate(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- Thang điểm ---------- */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  /* Thang điểm 8 mức theo Quy chế đào tạo đại học của Trường (Điều 11): học phần đạt khi điểm ≥ 5,0. */
  var SCALE = [[9, 'A+', 4], [8, 'A', 3.5], [7, 'B+', 3], [6, 'B', 2.5], [5, 'C', 2], [4, 'D+', 1.5], [3, 'D', 1], [0, 'F', 0]];
  var PASS_SCORE = 5;
  function band(s) { for (var i = 0; i < SCALE.length; i++) if (s >= SCALE[i][0]) return SCALE[i]; return SCALE[SCALE.length - 1]; }
  function letter(s) { return band(s)[1]; }
  function point(s) { return band(s)[2]; }
  var LETTER_OF_POINT = {}, MIN_SCORE_OF_POINT = {};
  SCALE.forEach(function (b) { LETTER_OF_POINT[b[2]] = b[1]; MIN_SCORE_OF_POINT[b[2]] = b[0]; });
  var PASS_POINTS = [2, 2.5, 3, 3.5, 4]; /* các mức đạt, dùng để gợi ý kế hoạch */

  /** Đọc điểm từ chuỗi nhập. Trả {ok, value, error}. Chuỗi rỗng → value null. */
  function parseScore(str) {
    var t = String(str == null ? '' : str).trim().replace(',', '.');
    if (t === '') return { ok: true, value: null };
    if (!/^\d+(\.\d+)?$/.test(t)) return { ok: false, error: 'Điểm phải là một số từ 0 đến 10' };
    var v = Math.round(parseFloat(t) * 100) / 100;
    if (v < 0 || v > 10) return { ok: false, error: 'Điểm phải nằm trong khoảng 0 đến 10' };
    return { ok: true, value: v };
  }

  /** Xếp loại theo ĐTB hệ 10 (Quy chế đào tạo, Điều 15): Xuất sắc ≥ 9, Giỏi ≥ 8, Khá ≥ 7, Trung bình ≥ 5, Yếu ≥ 4, Kém < 4. */
  var RANKS = [
    { name: 'Xuất sắc', min10: 9 },
    { name: 'Giỏi', min10: 8 },
    { name: 'Khá', min10: 7 },
    { name: 'Trung bình', min10: 5 }
  ];
  function rank10(s) {
    if (!isNum(s)) return null;
    return s >= 9 ? 'Xuất sắc' : s >= 8 ? 'Giỏi' : s >= 7 ? 'Khá' : s >= 5 ? 'Trung bình' : s >= 4 ? 'Yếu' : 'Kém';
  }

  /* ---------- Trạng thái mặc định / chuẩn hoá ---------- */
  var STATUSES = ['none', 'learning', 'done', 'exempt'];
  var SUPP_STATUSES = ['no', 'doing', 'pass', 'recog'];
  var SUPP_KEYS = ['gdtc', 'gdqp', 'lang'];

  function defaults() {
    return {
      version: VERSION,
      account: { username: '' },
      profile: { name: '', dob: '', birthYear: null, gender: '', mssv: '', className: '', email: '', phone: '', photo: '' },
      onboarded: false,
      results: {},
      customCourses: [],
      termOverride: {},
      supp: { gdtc: { status: 'no', note: '' }, gdqp: { status: 'no', note: '' }, lang: { status: 'no', note: '' } },
      goal: null,
      updatedAt: null
    };
  }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 500) : ''; }
  function normalize(raw) {
    var d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    var p = raw.profile || {};
    d.account.username = str(raw.account && raw.account.username, 80);
    d.profile = {
      name: str(p.name, 120), dob: /^\d{4}-\d{2}-\d{2}$/.test(p.dob || '') ? p.dob : '',
      birthYear: isNum(p.birthYear) ? p.birthYear : null, gender: str(p.gender, 20), mssv: str(p.mssv, 10),
      className: str(p.className, 40), email: str(p.email, 120), phone: str(p.phone, 20),
      photo: typeof p.photo === 'string' && p.photo.indexOf('data:image/') === 0 ? p.photo : ''
    };
    if (d.profile.dob && !d.profile.birthYear) d.profile.birthYear = +d.profile.dob.slice(0, 4);
    d.onboarded = !!raw.onboarded;
    (Array.isArray(raw.customCourses) ? raw.customCourses : []).forEach(function (c) {
      if (c && /^[A-Z]{3}\d{5}$/.test(c.code) && str(c.name, 150) && isNum(c.credits) && c.credits >= 1 && c.credits <= 10)
        d.customCourses.push({ code: c.code, name: str(c.name, 150), credits: Math.round(c.credits) });
    });
    var rs = raw.results && typeof raw.results === 'object' ? raw.results : {};
    Object.keys(rs).forEach(function (code) {
      var r = rs[code]; if (!r || typeof r !== 'object') return;
      var st = STATUSES.indexOf(r.status) >= 0 ? r.status : 'none';
      var sc = isNum(r.score10) && r.score10 >= 0 && r.score10 <= 10 ? r.score10 : null;
      if (st === 'none' && sc == null && !r.note) return;
      d.results[code] = { status: st, score10: st === 'done' ? sc : null, note: str(r.note, 300) };
    });
    var to = raw.termOverride && typeof raw.termOverride === 'object' ? raw.termOverride : {};
    Object.keys(to).forEach(function (code) { var v = to[code]; if (/^[A-Z]{3}\d{5}$/.test(code) && isNum(v) && v >= 0 && v <= 8) d.termOverride[code] = Math.round(v); });
    SUPP_KEYS.forEach(function (k) {
      var s = raw.supp && raw.supp[k];
      if (s) d.supp[k] = { status: SUPP_STATUSES.indexOf(s.status) >= 0 ? s.status : 'no', note: str(s.note, 300) };
    });
    var gl = raw.goal;
    if (gl && (gl.mode === 'rank' || gl.mode === 'gpa4' || gl.mode === 'gpa10')) {
      if (gl.mode === 'rank' && RANKS.some(function (r) { return r.name === gl.rank; })) d.goal = { mode: 'rank', rank: gl.rank };
      else if (gl.mode === 'gpa4' && isNum(gl.value) && gl.value > 0 && gl.value <= 4) d.goal = { mode: 'gpa4', value: gl.value };
      else if (gl.mode === 'gpa10' && isNum(gl.value) && gl.value > 0 && gl.value <= 10) d.goal = { mode: 'gpa10', value: gl.value };
    }
    d.updatedAt = str(raw.updatedAt, 40) || null;
    return d;
  }


  /* ---------- Dữ liệu của bản StudyTrack cũ (dataVersion 2) ---------- */
  var LEG_STATUS = { 'Chưa học': 'none', 'Đang học': 'learning', 'Đã hoàn thành': 'done', 'Miễn/Công nhận': 'exempt' };
  var LEG_SUPP = { 'Chưa đạt': 'no', 'Đang thực hiện': 'doing', 'Đạt': 'pass', 'Được công nhận': 'recog' };
  /** Chuyển dữ liệu bản cũ sang cấu trúc mới, kiểm tra chặt như bản cũ. Trả {ok,state} hoặc {ok:false,error}. */
  function convertLegacy(d) {
    if (d.dataVersion !== 2) return { ok: false, error: d.dataVersion > 2 ? 'Tệp được tạo bởi phiên bản StudyTrack mới hơn.' : 'Tệp sao lưu thuộc phiên bản cũ, không tương thích.' };
    var pr = d.profile;
    if (!pr || typeof pr !== 'object') return { ok: false, error: 'Thiếu thông tin hồ sơ.' };
    if (typeof pr.name !== 'string' || typeof pr.id !== 'string') return { ok: false, error: 'Hồ sơ thiếu họ tên hoặc MSSV.' };
    if (pr.photo && !(typeof pr.photo === 'string' && pr.photo.indexOf('data:image/') === 0)) return { ok: false, error: 'Ảnh hồ sơ không hợp lệ.' };
    if (!d.results || typeof d.results !== 'object' || Array.isArray(d.results)) return { ok: false, error: 'Thiếu danh sách kết quả học phần.' };
    var known = {}; CUR.courses.forEach(function (c) { known[c.courseCode] = 1; });
    var custom = [];
    var list = Array.isArray(d.custom) ? d.custom : [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c || typeof c.code !== 'string' || !c.code.trim() || typeof c.name !== 'string' || !(c.credits % 1 === 0) || c.credits < 1 || c.credits > 10) return { ok: false, error: 'Danh sách học phần tự chọn tự do không hợp lệ.' };
      if (known[c.code]) return { ok: false, error: 'Mã học phần tự chọn trùng danh mục: ' + c.code + '.' };
      known[c.code] = 1; custom.push({ code: c.code, name: c.name, credits: c.credits });
    }
    var results = {}, codes = Object.keys(d.results);
    for (var j = 0; j < codes.length; j++) {
      var code = codes[j], r = d.results[code];
      if (!known[code]) return { ok: false, error: 'Mã học phần không có trong danh mục: ' + code + '.' };
      if (!r || !LEG_STATUS[r.status]) return { ok: false, error: 'Trạng thái không hợp lệ ở học phần ' + code + '.' };
      var sc = null;
      if (r.score !== '' && r.score != null) { var n = Number(r.score); if (!isFinite(n) || n < 0 || n > 10) return { ok: false, error: 'Điểm của học phần ' + code + ' nằm ngoài khoảng 0–10.' }; sc = n; }
      results[code] = { status: LEG_STATUS[r.status], score10: sc, note: r.note || '' };
    }
    var supp = {};
    if (d.supp) {
      var map = { gdtc: 'gdtc', gdqp: 'gdqp', ngoaingu: 'lang' }, ks = Object.keys(d.supp);
      for (var k = 0; k < ks.length; k++) {
        var v = d.supp[ks[k]];
        if (!map[ks[k]] || !v || !LEG_SUPP[v.status]) return { ok: false, error: 'Trạng thái điều kiện phụ không hợp lệ.' };
        supp[map[ks[k]]] = { status: LEG_SUPP[v.status], note: v.note || '' };
      }
    }
    var st = normalize({ profile: { name: pr.name, mssv: pr.id, photo: pr.photo }, onboarded: !!(pr.name && pr.id), results: results, customCourses: custom, supp: supp });
    if (!st.profile.name) return { ok: false, error: 'Hồ sơ thiếu họ tên hoặc MSSV.' };
    st.account.username = st.profile.name; st.onboarded = true;
    return { ok: true, state: st };
  }

  /* ---------- Lưu trữ cục bộ ---------- */
  var memoryStore = {};
  ST.persistent = true;
  function lsGet(k) { try { return g.localStorage.getItem(k); } catch (e) { ST.persistent = false; return memoryStore[k] || null; } }
  function lsSet(k, v) { try { g.localStorage.setItem(k, v); return true; } catch (e) { ST.persistent = false; memoryStore[k] = v; return false; } }
  function lsDel(k) { try { g.localStorage.removeItem(k); } catch (e) { /* ignore */ } delete memoryStore[k]; }

  function load() {
    var raw = null;
    try { raw = JSON.parse(lsGet(KEY) || 'null'); } catch (e) { raw = null; }
    if (!raw) { // dữ liệu của bản StudyTrack cũ trên cùng địa chỉ → chuyển sang
      try {
        var old = JSON.parse(lsGet('studyTrackK2025') || 'null');
        if (old && typeof old === 'object') { var cv = convertLegacy(old); if (cv.ok) { lsSet(SESSION_KEY, '1'); return cv.state; } }
      } catch (e) { /* bỏ qua */ }
    }
    return normalize(raw);
  }
  ST.state = load();
  ST.save = function () {
    ST.state.updatedAt = new Date().toISOString();
    var ok = lsSet(KEY, JSON.stringify(ST.state));
    if (g.document) g.document.dispatchEvent(new CustomEvent('st:saved', { detail: { ok: ok } }));
    return ok;
  };
  ST.replaceState = function (s) { ST.state = normalize(s); ST.save(); };
  ST.resetAll = function () { lsDel(KEY); lsDel(SESSION_KEY); ST.state = defaults(); };
  ST.isLoggedIn = function () { return lsGet(SESSION_KEY) === '1'; };
  ST.login = function (username) {
    ST.state.account.username = String(username || '').trim().slice(0, 80);
    lsSet(SESSION_KEY, '1'); ST.save();
  };
  ST.logout = function () { lsDel(SESSION_KEY); };
  ST.getTheme = function () { var t = lsGet(THEME_KEY); return t === 'dark' || t === 'light' ? t : null; };
  ST.setTheme = function (t) { lsSet(THEME_KEY, t); };

  /* ---------- Danh mục học phần ---------- */
  var catalogMap = {}; CUR.courses.forEach(function (c) { catalogMap[c.courseCode] = c; });
  ST.catalogMap = catalogMap;
  function customToCourse(c) {
    return { courseCode: c.code, courseName: c.name, credits: c.credits, knowledgeBlock: 'Ngành/Chuyên ngành', courseType: 'Tự chọn',
      recommendedTerm: null, group: 'free', isSupplementary: false, prerequisites: [], custom: true };
  }
  /* Học kỳ do sinh viên tự xếp (ghi đè học kỳ khuyến nghị). 0 = chưa xếp. */
  function withTerm(c, state) {
    var o = (state || ST.state).termOverride; if (!o || !Object.prototype.hasOwnProperty.call(o, c.courseCode)) return c;
    var t = o[c.courseCode], n = {}; Object.keys(c).forEach(function (k) { n[k] = c[k]; });
    n.recommendedTerm = t >= 1 ? t : null; n.termCustomized = true; return n;
  }
  function allCourses(state) { return CUR.courses.concat((state || ST.state).customCourses.map(customToCourse)).map(function (c) { return withTerm(c, state); }); }
  function courseByCode(code, state) { var c = catalogMap[code] || ((state || ST.state).customCourses.filter(function (c) { return c.code === code; }).map(customToCourse)[0]) || null; return c ? withTerm(c, state) : null; }
  function resultOf(state, code) { return (state || ST.state).results[code] || { status: 'none', score10: null, note: '' }; }

  /** Đánh giá một học phần: earned (được cộng tín chỉ), graded (vào ĐTB). */
  function evalCourse(r) {
    if (r.status === 'exempt') return { earned: true, graded: false, exempt: true };
    if (r.status === 'done' && isNum(r.score10)) {
      return { earned: r.score10 >= PASS_SCORE, graded: true, score: r.score10, letter: letter(r.score10), gp: point(r.score10) };
    }
    return { earned: false, graded: false };
  }

  /* ---------- Tính toán tổng hợp ---------- */
  var BLOCK_NAMES = CUR.blocks.map(function (b) { return b.name; });
  function compute(state) {
    state = state || ST.state;
    var courses = allCourses(state);
    var direct = {}, groupEarned = {}, bl = {};
    CUR.blocks.forEach(function (b) { direct[b.name] = 0; bl[b.name] = { name: b.name, label: b.label, required: b.credits, raw: 0, earned: 0, overflow: 0 }; });
    var credits = 0, p4 = 0, p10 = 0, gradedCount = 0, doneCount = 0, openCount = 0;
    var mandatoryMissing = [], coreEarned = 0, elecEarned = 0, perCourse = {};
    var termAgg = {}; for (var t = 1; t <= 8; t++) termAgg[t] = { credits: 0, p4: 0 };

    courses.forEach(function (c) {
      var r = resultOf(state, c.courseCode), e = evalCourse(r);
      perCourse[c.courseCode] = e;
      if (c.isSupplementary) return;
      var cr = c.credits;
      if (e.graded) {
        credits += cr; p4 += cr * e.gp; p10 += cr * e.score; gradedCount++;
        if (c.recommendedTerm >= 1 && c.recommendedTerm <= 8) { termAgg[c.recommendedTerm].credits += cr; termAgg[c.recommendedTerm].p4 += cr * e.gp; }
      }
      if (e.earned) {
        doneCount++;
        var grp = CUR.groups[c.group];
        if (c.group === 'core') coreEarned += cr;
        if (c.group === 'elec') elecEarned += cr;
        if (grp && grp.maxCredits) groupEarned[c.group] = (groupEarned[c.group] || 0) + cr;
        else direct[c.knowledgeBlock] += cr;
      } else {
        openCount++;
        if (c.courseType === 'Bắt buộc' && !c.group) mandatoryMissing.push(c);
      }
    });

    var groupInfo = {}, electiveShortage = 0;
    Object.keys(groupEarned).concat(Object.keys(CUR.groups).filter(function (k) { return CUR.groups[k].maxCredits; })).forEach(function (k) {
      if (groupInfo[k]) return;
      var max = CUR.groups[k].maxCredits, got = groupEarned[k] || 0;
      groupInfo[k] = { max: max, earned: Math.min(got, max), raw: got, short: Math.max(0, max - got), note: CUR.groups[k].note };
    });
    // block của mỗi nhóm có trần
    var groupBlock = {}; CUR.courses.forEach(function (c) { if (c.group) groupBlock[c.group] = c.knowledgeBlock; });
    Object.keys(groupInfo).forEach(function (k) { bl[groupBlock[k]].raw += groupInfo[k].earned; if (['g_soc', 'g_math', 'g_sci', 'g_env'].indexOf(k) >= 0) electiveShortage += groupInfo[k].short; });
    // Khối 1: phần thiếu của các nhóm "chọn n tín chỉ"; Khối 3 và 4: phần thiếu so với chỉ tiêu khối (tính ở vòng lặp dưới).
    var acc = 0, over = 0;
    CUR.blocks.forEach(function (b) {
      var x = bl[b.name]; x.raw += direct[b.name];
      x.earned = Math.min(x.raw, x.required); x.overflow = Math.max(0, x.raw - x.required);
      x.pct = x.required ? x.earned / x.required : 0;
      acc += x.earned; over += x.overflow;
      if (b.name !== 'Đại cương' && b.name !== 'Cơ sở ngành') electiveShortage += Math.max(0, x.required - x.earned);
    });
    var gpa4 = credits ? p4 / credits : null, gpa10 = credits ? p10 / credits : null;

    var terms = [], cumC = 0, cumP = 0;
    for (var tt = 1; tt <= 8; tt++) {
      var a = termAgg[tt]; cumC += a.credits; cumP += a.p4;
      if (a.credits) terms.push({ term: tt, gpa4: a.p4 / a.credits, cum4: cumP / cumC, credits: a.credits });
    }

    var suppOk = function (k) { var s = state.supp[k].status; return s === 'pass' || s === 'recog'; };
    var conditions = [
      { id: 'credits', label: 'Tích lũy đủ ' + TOTAL + ' tín chỉ chuyên môn', ok: acc >= TOTAL && coreEarned >= (CUR.groups.core.minCredits || 0),
        detail: 'Hiện có ' + acc + ' · còn thiếu ' + Math.max(0, TOTAL - acc) + (coreEarned < CUR.groups.core.minCredits ? ' · nhóm bắt buộc chọn ' + coreEarned + '/' + CUR.groups.core.minCredits + ' TC' : '') },
      { id: 'gpa', label: 'ĐTB tích lũy (hệ 4) từ 2.00 trở lên', ok: gpa4 != null && gpa4 >= 2, detail: gpa4 == null ? 'Chưa có điểm' : 'Hiện tại ' + gpa4.toFixed(2) },
      { id: 'gdtc', label: 'Chứng chỉ Giáo dục thể chất', ok: suppOk('gdtc'), detail: '4 tín chỉ · không tính vào ' + TOTAL + ' TC và GPA' },
      { id: 'gdqp', label: 'Chứng chỉ GDQP-AN', ok: suppOk('gdqp'), detail: '4 tín chỉ · không tính vào ' + TOTAL + ' TC và GPA' },
      { id: 'lang', label: 'Chuẩn ngoại ngữ đầu ra', ok: suppOk('lang'), detail: 'VSTEP bậc 3/6 hoặc chứng chỉ tương đương' }
    ];

    return {
      total: TOTAL, acc: acc, overflow: over, pct: Math.min(100, acc / TOTAL * 100), remaining: Math.max(0, TOTAL - acc),
      blocks: CUR.blocks.map(function (b) { return bl[b.name]; }),
      gradedCredits: credits, points4: p4, points10: p10, gpa4: gpa4, gpa10: gpa10, gradedCount: gradedCount,
      doneCount: doneCount, openCount: openCount, mandatoryMissing: mandatoryMissing, coreEarned: coreEarned, elecEarned: elecEarned,
      groupInfo: groupInfo, electiveShortage: electiveShortage, terms: terms, conditions: conditions,
      okCount: conditions.filter(function (c) { return c.ok; }).length, perCourse: perCourse, rank: rank10(gpa10)
    };
  }

  /* ---------- Mục tiêu ---------- */
  function gradeLabel(p) { return LETTER_OF_POINT[p]; }
  /* Lưu ngay khi đóng tab / ẩn trang (F-04). */
  function flushSave() { try { if (ST.state) ST.save(); } catch (e) { /* bỏ qua */ } }
  ST.flushSave = flushSave;
  if (typeof window !== 'undefined' && window.addEventListener && typeof document !== 'undefined' && document.addEventListener) { window.addEventListener('beforeunload', flushSave); window.addEventListener('pagehide', flushSave); document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flushSave(); }); }
  /** Cần đạt bao nhiêu điểm TB (hệ 4) cho phần còn lại để ĐTB cuối = T. */
  function needFor4(sum, T) {
    var C0 = sum.gradedCredits, R = sum.remaining, P0 = sum.points4;
    var final0 = C0 + R;
    var maxPossible = final0 ? (P0 + 4 * R) / final0 : null;
    var minPossible = final0 ? P0 / final0 : null;
    var res = { T: T, R: R, C0: C0, maxPossible: maxPossible, minPossible: minPossible };
    if (R <= 0) { res.done = true; res.final = sum.gpa4; res.met = sum.gpa4 != null && sum.gpa4 >= T - 1e-9; return res; }
    var need = (T * final0 - P0) / R; res.need = need;
    if (need <= 0) res.state = 'secured';
    else if (need > 4 + 1e-9) res.state = 'impossible';
    else {
      res.state = 'possible';
      var P = PASS_POINTS, lo = P[0], hi = P[0], i;
      if (need > P[0]) { for (i = 0; i < P.length - 1; i++) if (need >= P[i] - 1e-9) { lo = P[i]; hi = P[i + 1]; } }
      var uni = P[P.length - 1]; for (i = 0; i < P.length; i++) if (P[i] >= need - 1e-9) { uni = P[i]; break; }
      res.mixLow = lo; res.mixHigh = hi;
      res.creditsHigh = hi === lo ? 0 : Math.min(R, Math.ceil((need - lo) / (hi - lo) * R - 1e-9));
      res.creditsLow = R - res.creditsHigh;
      res.uniformLetter = LETTER_OF_POINT[uni];
      res.minScoreEach = MIN_SCORE_OF_POINT[uni];
    }
    return res;
  }
  function needFor10(sum, T) {
    var C0 = sum.gradedCredits, R = sum.remaining, S0 = sum.points10, final0 = C0 + R;
    var res = { T: T, R: R, C0: C0, maxPossible: final0 ? (S0 + 10 * R) / final0 : null, minPossible: final0 ? S0 / final0 : null };
    if (R <= 0) { res.done = true; res.final = sum.gpa10; res.met = sum.gpa10 != null && sum.gpa10 >= T - 1e-9; return res; }
    var need = (T * final0 - S0) / R; res.need = need;
    res.state = need <= 0 ? 'secured' : need > 10 + 1e-9 ? 'impossible' : 'possible';
    return res;
  }
  /** Tính kế hoạch cho mục tiêu đã chọn. */
  function goalPlan(sum, goal) {
    if (!goal) return null;
    if (goal.mode === 'gpa10') { var p10 = needFor10(sum, goal.value); p10.mode = 'gpa10'; p10.label = 'ĐTB hệ 10 ≥ ' + goal.value.toFixed(2); return p10; }
    if (goal.mode === 'rank') {
      var T10 = RANKS.filter(function (r) { return r.name === goal.rank; })[0].min10;
      var pr = needFor10(sum, T10); pr.mode = 'rank'; pr.label = 'Tốt nghiệp loại ' + goal.rank + ' (ĐTB hệ 10 ≥ ' + T10.toFixed(2) + ')';
      return pr;
    }
    var p = needFor4(sum, goal.value); p.mode = goal.mode;
    p.label = 'ĐTB hệ 4 ≥ ' + goal.value.toFixed(2);
    return p;
  }

  /* ---------- Xuất / nhập JSON ---------- */
  function exportData(state) {
    state = state || ST.state;
    var sum = compute(state);
    return {
      app: 'StudyTrack', version: VERSION, exportedAt: new Date().toISOString(),
      program: { name: CUR.program, code: CUR.programCode, intake: CUR.intake, totalCredits: TOTAL },
      account: state.account, profile: state.profile, onboarded: state.onboarded,
      courses: allCourses(state).map(function (c) {
        var r = resultOf(state, c.courseCode), e = evalCourse(r);
        return { courseCode: c.courseCode, courseName: c.courseName, credits: c.credits, knowledgeBlock: c.knowledgeBlock, courseType: c.courseType,
          recommendedTerm: c.recommendedTerm, isSupplementary: c.isSupplementary, status: r.status, score10: r.score10,
          letterGrade: e.graded ? e.letter : null, gradePoint4: e.graded ? e.gp : null,
          passStatus: r.status === 'exempt' ? 'exempt' : e.graded ? (e.earned ? 'pass' : 'fail') : 'none', note: r.note };
      }),
      customCourses: state.customCourses, termOverride: state.termOverride, supplementary: state.supp, goal: state.goal,
      summary: { accumulatedCredits: sum.acc, totalCredits: TOTAL, gpa4: sum.gpa4, gpa10: sum.gpa10, rank: sum.rank }
    };
  }

  /** Kiểm tra file sao lưu. Trả {ok, state} hoặc {ok:false, error}. Không động tới dữ liệu hiện tại. */
  function importData(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'Tệp không phải JSON hợp lệ.' }; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: 'Cấu trúc tệp không đúng (cần một đối tượng JSON).' };
    if (obj.app && obj.app !== 'StudyTrack') return { ok: false, error: 'Đây không phải tệp sao lưu của StudyTrack.' };
    if (obj.dataVersion !== undefined && obj.version === undefined) return convertLegacy(obj);
    if (obj.version != null && (!isNum(obj.version) || obj.version < 1 || obj.version > VERSION)) return { ok: false, error: 'Phiên bản tệp (' + obj.version + ') không được hỗ trợ.' };
    if (!obj.profile || typeof obj.profile !== 'object') return { ok: false, error: 'Thiếu phần hồ sơ (profile).' };
    if (!Array.isArray(obj.courses)) return { ok: false, error: 'Thiếu danh sách học phần (courses).' };

    var custom = {};
    (Array.isArray(obj.customCourses) ? obj.customCourses : []).forEach(function (c) { if (c && c.code) custom[c.code] = true; });
    var results = {};
    for (var i = 0; i < obj.courses.length; i++) {
      var c = obj.courses[i];
      if (!c || typeof c.courseCode !== 'string') return { ok: false, error: 'Dòng học phần #' + (i + 1) + ' không hợp lệ.' };
      if (!catalogMap[c.courseCode] && !custom[c.courseCode]) return { ok: false, error: 'Mã học phần lạ: ' + c.courseCode + '.' };
      if (STATUSES.indexOf(c.status) < 0) return { ok: false, error: 'Trạng thái không hợp lệ ở ' + c.courseCode + '.' };
      if (c.score10 != null && (!isNum(c.score10) || c.score10 < 0 || c.score10 > 10)) return { ok: false, error: 'Điểm ngoài khoảng 0–10 ở ' + c.courseCode + '.' };
      if (c.status !== 'none' || c.score10 != null || c.note) results[c.courseCode] = { status: c.status, score10: c.score10 == null ? null : c.score10, note: c.note || '' };
    }
    var pr = obj.profile;
    var s = normalize({
      profile: { name: pr.name || pr.fullName, dob: pr.dob, birthYear: pr.birthYear, gender: pr.gender, mssv: pr.mssv || pr.studentId, className: pr.className, email: pr.email, phone: pr.phone, photo: pr.photo },
      account: obj.account, onboarded: obj.onboarded !== false, results: results, customCourses: obj.customCourses, termOverride: obj.termOverride,
      supp: obj.supplementary || obj.supp, goal: obj.goal
    });
    if (!s.profile.name) return { ok: false, error: 'Hồ sơ trong tệp thiếu họ tên.' };
    s.onboarded = true;
    return { ok: true, state: s };
  }

  ST.Core = {
    TOTAL: TOTAL, RANKS: RANKS, STATUSES: STATUSES, SUPP_KEYS: SUPP_KEYS,
    pad: pad, toStr: toStr, parse: parse, today: today, addDays: addDays, diffDays: diffDays, dow: dow, mondayOf: mondayOf, fmtDate: fmtDate, uid: uid,
    isNum: isNum, letter: letter, point: point, parseScore: parseScore, PASS_SCORE: PASS_SCORE, SCALE: SCALE, rank10: rank10, gradeLabel: gradeLabel,
    allCourses: allCourses, courseByCode: courseByCode, resultOf: resultOf, evalCourse: evalCourse, compute: compute,
    needFor4: needFor4, needFor10: needFor10, goalPlan: goalPlan, exportData: exportData, importData: importData, normalize: normalize, defaults: defaults
  };
})(window);
