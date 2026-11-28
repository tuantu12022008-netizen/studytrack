/* StudyTrack – màn hình Học phần, Nhập điểm, Hồ sơ (in A4), Sao lưu. */
(function (g) {
  'use strict';
  var ST = g.ST, C = ST.Core, H = ST.h, CUR = g.CURRICULUM, doc = g.document;
  var esc = H.esc, icon = H.icon, $ = H.$, $$ = H.$$, f2 = H.f2;
  var BLOCK_SHORT = { 'Đại cương': 'Khối 1', 'Cơ sở ngành': 'Khối 2', 'Ngành/Chuyên ngành': 'Khối 3', 'Tốt nghiệp': 'Khối 4', 'Điều kiện phụ': 'Điều kiện phụ' };
  var GROUP_NOTE = {
    g_soc: 'Chọn 1 học phần (2 TC)', g_math: 'Chọn 1 học phần (4 TC)', g_sci: 'Chọn 6 TC nhóm Khoa học tự nhiên', g_env: 'Chọn 1 học phần (2 TC)',
    gradC: 'Chọn 1 học phần 4 TC (đi cùng Thực tập dự án)', core: 'Bắt buộc chọn ngành (tối thiểu 16 TC)', elec: 'Tự chọn ngành (tối thiểu 8 TC)',
    grad: 'Phương án tốt nghiệp', free: 'Tự chọn tự do (Phụ lục 1)'
  };
  function norm(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase(); }
  function termLabel(c) { return c.recommendedTerm ? 'HK' + c.recommendedTerm : '–'; }

  /* ---- Học phần tự chọn tự do (thêm / sửa / xóa) ---- */
  function customForm(c) {
    return '<form data-submit="custom" class="form" novalidate><input type="hidden" name="orig" value="' + esc(c ? c.code : '') + '">' +
      '<p class="muted">Học phần thuộc Phụ lục 1 của CTĐT. Được tính vào Khối 3 (Ngành/Chuyên ngành) và vào ĐTB.</p>' +
      '<label class="field"><span>Mã học phần *</span><input name="code" type="text" maxlength="8" placeholder="CSC15004" style="text-transform:uppercase" value="' + esc(c ? c.code : '') + '"><small class="err" data-for="code" role="alert"></small></label>' +
      '<label class="field"><span>Tên học phần *</span><input name="name" type="text" maxlength="150" value="' + esc(c ? c.name : '') + '"><small class="err" data-for="name" role="alert"></small></label>' +
      '<label class="field"><span>Số tín chỉ (1–10) *</span><input name="credits" type="number" min="1" max="10" step="1" value="' + (c ? c.credits : 3) + '"><small class="err" data-for="credits" role="alert"></small></label>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-act="closeModal">Hủy</button><button class="btn primary" type="submit">' + (c ? 'Lưu thay đổi' : 'Thêm học phần') + '</button></div></form>';
  }
  ST.act.addCustom = function () { ST.modal.open('Thêm học phần tự chọn tự do', customForm(null)); };
  ST.act.editCustom = function (el) {
    var c = ST.state.customCourses.filter(function (x) { return x.code === el.getAttribute('data-code'); })[0];
    if (c) ST.modal.open('Sửa học phần tự chọn tự do', customForm(c));
  };
  ST.act.delCustom = function (el) {
    var code = el.getAttribute('data-code'), c = C.courseByCode(code);
    ST.modal.confirm({ title: 'Xóa học phần tự chọn tự do?', message: 'Xóa <b>' + esc(c.courseName) + '</b> (' + code + ') cùng kết quả đã nhập.', ok: 'Xóa', danger: true }).then(function (y) {
      if (!y) return;
      ST.state.customCourses = ST.state.customCourses.filter(function (x) { return x.code !== code; }); delete ST.state.results[code];
      ST.save(); ST.render(); ST.toast('Đã xóa học phần');
    });
  };
  ST.submit.custom = function (form) {
    var code = form.elements.code.value.trim().toUpperCase(), name = form.elements.name.value.trim().replace(/\s+/g, ' ');
    var cr = form.elements.credits.value.trim(), orig = form.elements.orig.value, errs = {};
    if (!/^[A-Z]{3}\d{5}$/.test(code)) errs.code = 'Mã gồm 3 chữ cái và 5 chữ số, ví dụ CSC15004.';
    else if ((ST.catalogMap[code] || ST.state.customCourses.some(function (x) { return x.code === code; })) && code !== orig) errs.code = 'Mã này đã có trong danh mục.';
    if (name.length < 2) errs.name = 'Nhập tên học phần.';
    if (!/^\d+$/.test(cr) || +cr < 1 || +cr > 10) errs.credits = 'Số tín chỉ phải là số nguyên từ 1 đến 10.';
    if (!H.showErrors(form, errs)) return;
    if (orig) {
      var c = ST.state.customCourses.filter(function (x) { return x.code === orig; })[0];
      c.code = code; c.name = name; c.credits = +cr;
      if (orig !== code && ST.state.results[orig]) { ST.state.results[code] = ST.state.results[orig]; delete ST.state.results[orig]; }
    } else ST.state.customCourses.push({ code: code, name: name, credits: +cr });
    ST.save(); ST.modal.close(true);
    if (!orig && ST.route() === 'grades') { ST.ui.gradeTab = 'none'; ST.ui.gradeFocus = code; }
    ST.render(); ST.toast(orig ? 'Đã cập nhật học phần' : 'Đã thêm học phần ' + code);
  };

  /* ================= Học phần (danh mục) ================= */
  ST.ui.cf = { q: '', term: '', block: '', type: '', status: '' };
  function parseHashQuery() {
    var h = g.location.hash, i = h.indexOf('?'); if (i < 0) return;
    var q = h.slice(i + 1).split('&'), cf = { q: '', term: '', block: '', type: '', status: '' };
    q.forEach(function (kv) { var p = kv.split('='); if (cf.hasOwnProperty(p[0])) cf[p[0]] = decodeURIComponent(p[1] || ''); });
    ST.ui.cf = cf; g.history.replaceState(null, '', '#/courses');
  }
  function filtered() {
    var f = ST.ui.cf, q = norm(f.q.trim());
    return C.allCourses().filter(function (c) {
      var r = C.resultOf(ST.state, c.courseCode), e = C.evalCourse(r);
      if (q && norm(c.courseCode + ' ' + c.courseName).indexOf(q) < 0) return false;
      if (f.term === 'none' ? c.recommendedTerm != null : f.term && String(c.recommendedTerm) !== f.term) return false;
      if (f.block && c.knowledgeBlock !== f.block) return false;
      if (f.type && c.courseType !== f.type) return false;
      if (f.status === 'open' ? e.earned : f.status && r.status !== f.status) return false;
      return true;
    });
  }
  function courseTable() {
    var list = filtered(), sum = C.compute(), cred = list.filter(function (c) { return !c.isSupplementary; }).reduce(function (a, c) { return a + c.credits; }, 0);
    var rows = list.map(function (c) {
      var r = C.resultOf(ST.state, c.courseCode), has = r.status !== 'none' || r.score10 != null;
      return '<tr><td class="mono">' + c.courseCode + '</td><td><b>' + esc(c.courseName) + '</b>' + (c.isSupplementary ? '<small>Không tính vào ' + C.TOTAL + ' TC và GPA</small>' : c.group && GROUP_NOTE[c.group] ? '<small>' + GROUP_NOTE[c.group] + '</small>' : '') + '</td>' +
        '<td class="num">' + c.credits + '</td><td>' + BLOCK_SHORT[c.knowledgeBlock] + '</td><td>' + c.courseType + '</td><td><select class="term-sel" aria-label="Học kỳ của ' + esc(c.courseName) + '" data-change="cTerm" data-code="' + c.courseCode + '">' + termOptions(c.recommendedTerm || 0) + '</select></td><td>' + H.courseBadge(r) + '</td>' +
        '<td class="num">' + (r.score10 != null ? r.score10.toFixed(1) : '–') + '</td><td>' + H.gradeText(r) + '</td>' +
        '<td><a class="link" href="#/grades" data-act="gotoGrade" data-code="' + c.courseCode + '">' + (has ? 'Sửa' : 'Nhập điểm') + '</a></td></tr>';
    }).join('');
    return '<div class="table-wrap"><table class="table"><thead><tr><th>Mã HP</th><th>Học phần</th><th class="num">TC</th><th>Khối</th><th>Loại</th><th>Học kỳ</th><th>Trạng thái</th><th class="num">Điểm hệ 10</th><th>Chữ · hệ 4</th><th>Thao tác</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="10">' + H.empty('Không có học phần nào khớp bộ lọc.') + '</td></tr>') + '</tbody></table></div>' +
      '<p class="table-foot">Hiển thị ' + list.length + ' học phần · ' + cred + ' tín chỉ thuộc ' + C.TOTAL + ' TC · Học kỳ mặc định là học kỳ <b>khuyến nghị</b> theo CTĐT; bạn có thể tự xếp lại từng học phần vào học kỳ khác ngay trong bảng.</p>';
  }
  function updateTable() { var t = $('#ctable'); if (t) t.innerHTML = courseTable(); }
  function sel(name, label, opts, val) {
    return '<label class="field"><span>' + label + '</span><select data-change="cf" data-key="' + name + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
  }
  ST.onchange.cTerm = function (el) {
    var code = el.getAttribute('data-code'), t = +el.value, base = ST.catalogMap[code] ? ST.catalogMap[code].recommendedTerm || 0 : 0;
    if (t === base) delete ST.state.termOverride[code]; else ST.state.termOverride[code] = t;
    ST.save(); updateTable(); ST.toast(t ? 'Đã xếp ' + code + ' vào học kỳ ' + t : 'Đã chuyển về “Chưa xếp”');
  };
  ST.oninput.cfq = function (el) { ST.ui.cf.q = el.value; updateTable(); };
  ST.onchange.cf = function (el) { ST.ui.cf[el.getAttribute('data-key')] = el.value; updateTable(); };
  ST.act.cfReset = function () { ST.ui.cf = { q: '', term: '', block: '', type: '', status: '' }; ST.renderView(false); };
  ST.act.gotoGrade = function (el) {
    var c = C.courseByCode(el.getAttribute('data-code'));
    ST.ui.gradeQ = ''; ST.ui.gradeTab = c && c.recommendedTerm ? c.recommendedTerm : 'none'; ST.ui.gradeFocus = c ? c.courseCode : null;
    if (ST.route() === 'grades') ST.render();
  };
  ST.views.courses = {
    title: 'Danh mục học phần', eyebrow: 'Chương trình đào tạo khóa tuyển 2025',
    render: function () {
      parseHashQuery();
      var f = ST.ui.cf, sum = C.compute();
      var terms = [['', 'Tất cả học kỳ']].concat([1, 2, 3, 4, 5, 6, 7, 8].map(function (t) { return [String(t), 'Học kỳ ' + t]; }), [['none', 'Chưa xếp']]);
      return '<div class="page-actions"><button type="button" class="btn ghost" data-act="addCustom">' + icon('plus') + 'Thêm tự chọn tự do</button><a class="btn primary" href="#/grades">' + icon('edit') + 'Nhập điểm</a></div>' +
        '<div class="grid-stats three"><div class="card stat accent"><p class="label">Tín chỉ tích lũy</p><p class="num">' + sum.acc + '<em> / ' + sum.total + '</em></p></div>' +
        '<div class="card stat"><p class="label">Đã hoàn thành</p><p class="num">' + sum.doneCount + '<em> học phần</em></p></div><div class="card stat"><p class="label">Chưa hoàn thành</p><p class="num">' + sum.openCount + '<em> học phần</em></p></div></div>' +
        '<div class="card filters"><label class="field search"><span>Tìm học phần</span><div class="input-ic">' + icon('search') + '<input type="search" data-input="cfq" placeholder="Nhập mã hoặc tên học phần" value="' + esc(f.q) + '"></div></label>' +
        sel('term', 'Học kỳ', terms, f.term) +
        sel('block', 'Khối kiến thức', [['', 'Tất cả khối'], ['Đại cương', 'Khối 1 – Đại cương'], ['Cơ sở ngành', 'Khối 2 – Cơ sở ngành'], ['Ngành/Chuyên ngành', 'Khối 3 – Ngành/Chuyên ngành'], ['Tốt nghiệp', 'Khối 4 – Tốt nghiệp'], ['Điều kiện phụ', 'Điều kiện phụ']], f.block) +
        sel('type', 'Loại', [['', 'Bắt buộc và tự chọn'], ['Bắt buộc', 'Bắt buộc'], ['Tự chọn', 'Tự chọn']], f.type) +
        sel('status', 'Trạng thái', [['', 'Tất cả'], ['open', 'Chưa đạt / chưa xong'], ['none', 'Chưa học'], ['learning', 'Đang học'], ['done', 'Đã hoàn thành'], ['exempt', 'Miễn/Công nhận']], f.status) +
        '<button type="button" class="btn ghost sm" data-act="cfReset">Xóa bộ lọc</button></div><div class="card flush" id="ctable">' + courseTable() + '</div>';
    }
  };

  /* ================= Nhập điểm ================= */
  var SUPP_ORDER = ['gdtc', 'gdqp', 'lang'];
  function tabOf(c) { return c.recommendedTerm || 'none'; }
  function tabList() {
    var all = C.allCourses();
    return [1, 2, 3, 4, 5, 6, 7, 8, 'none', 'all'].map(function (t) {
      var list = t === 'all' ? all : all.filter(function (c) { return String(tabOf(c)) === String(t); });
      var done = list.filter(function (c) { var r = C.resultOf(ST.state, c.courseCode); return r.status === 'exempt' || (r.status === 'done' && C.isNum(r.score10) && r.score10 >= C.PASS_SCORE); }).length;
      return { id: t, label: t === 'all' ? 'Tất cả' : t === 'none' ? 'Chưa xếp' : 'Học kỳ ' + t, done: done, total: list.length };
    });
  }
  function termOptions(val) { var o = '<option value="0"' + (!val ? ' selected' : '') + '>Chưa xếp</option>'; for (var t = 1; t <= 8; t++) o += '<option value="' + t + '"' + (t === val ? ' selected' : '') + '>Học kỳ ' + t + '</option>'; return o; }
  function statusOptions(val) { return C.STATUSES.map(function (s) { return '<option value="' + s + '"' + (s === val ? ' selected' : '') + '>' + H.STATUS_LABEL[s] + '</option>'; }).join(''); }
  function gradeCard(c) {
    var r = C.resultOf(ST.state, c.courseCode), tags = [];
    if (c.isSupplementary) tags.push('Không tính vào ' + C.TOTAL + ' TC và GPA');
    else if (c.group && GROUP_NOTE[c.group]) tags.push(GROUP_NOTE[c.group]);
    return '<article class="gcard" id="gc-' + c.courseCode + '" data-code="' + c.courseCode + '"><header><div><h4>' + esc(c.courseName) + '</h4><p class="meta"><span class="mono">' + c.courseCode + '</span> · ' + c.credits + ' TC · ' + BLOCK_SHORT[c.knowledgeBlock] + ' · ' + c.courseType + (c.recommendedTerm ? ' · HK' + c.recommendedTerm : '') + '</p>' +
      (tags.length ? '<p class="tags">' + tags.map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('') + '</p>' : '') + '</div><div class="gbadge">' + H.courseBadge(r) + '</div></header>' +
      '<div class="gfields"><label class="field"><span>Trạng thái</span><select data-change="gStatus" data-code="' + c.courseCode + '">' + statusOptions(r.status) + '</select></label>' +
      '<label class="field"><span>Điểm hệ 10</span><input type="text" inputmode="decimal" maxlength="5" placeholder="0 – 10" data-input="gScoreLive" data-change="gScore" data-code="' + c.courseCode + '" value="' + (r.score10 != null ? r.score10 : '') + '" aria-describedby="e-' + c.courseCode + '"></label>' +
      '<div class="gletter"><span>Điểm chữ · hệ 4</span><b>' + H.gradeText(r) + '</b></div></div>' +
      '<small class="err" id="e-' + c.courseCode + '" role="alert"></small>' +
      '<div class="gextra"><label class="field"><span>Học kỳ' + (c.termCustomized ? ' (đã tự xếp)' : ' (khuyến nghị)') + '</span><select data-change="gTerm" data-code="' + c.courseCode + '">' + termOptions(c.recommendedTerm || 0) + '</select></label>' +
      '<label class="field"><span>Ghi chú</span><input type="text" maxlength="300" placeholder="Ghi chú cá nhân (tùy chọn)" data-change="gNote" data-code="' + c.courseCode + '" value="' + esc(r.note) + '"></label></div>' +
      '<footer><button type="button" class="btn ghost sm" data-act="gClear" data-code="' + c.courseCode + '">Xóa kết quả</button>' +
      (c.custom ? '<button type="button" class="btn ghost sm" data-act="editCustom" data-code="' + c.courseCode + '">' + icon('edit') + 'Sửa</button><button type="button" class="btn ghost sm danger-ghost" data-act="delCustom" data-code="' + c.courseCode + '">' + icon('trash') + 'Xóa học phần</button>' : '') + '</footer></article>';
  }

  /* Gom nhóm học phần: Bắt buộc · Tự chọn (chia theo nhóm) · Không tính vào GPA */
  var SUB_ORDER = ['g_soc', 'g_math', 'g_sci', 'g_env', 'core', 'elec', 'grad', 'gradC', 'free'];
  function earnedCr(list) { return list.reduce(function (n, c) { var r = C.resultOf(ST.state, c.courseCode); return n + (r.status === 'exempt' || (r.status === 'done' && C.isNum(r.score10) && r.score10 >= C.PASS_SCORE) ? c.credits : 0); }, 0); }
  function groupHead(title, sub, count, extra) {
    return '<div class="gsec-h"><div><h3>' + title + '</h3>' + (sub ? '<p class="muted">' + sub + '</p>' : '') + '</div><div class="gsec-r">' + (extra || '') + '<span class="badge outline">' + count + ' học phần</span></div></div>';
  }
  function gradeSections(list, sum) {
    var req = list.filter(function (c) { return !c.isSupplementary && !c.group && c.courseType === 'Bắt buộc'; });
    var supp = list.filter(function (c) { return c.isSupplementary; });
    var el = list.filter(function (c) { return !c.isSupplementary && (c.group || c.courseType !== 'Bắt buộc') && !(!c.group && c.courseType === 'Bắt buộc'); });
    var out = '';
    if (req.length) out += '<section class="gsec">' + groupHead('Môn bắt buộc', 'Tính vào ' + C.TOTAL + ' TC và ĐTB', req.length, '<span class="badge soft">' + earnedCr(req) + ' / ' + req.reduce(function (n, c) { return n + c.credits; }, 0) + ' TC đã đạt</span>') + '<div class="gcards">' + req.map(gradeCard).join('') + '</div></section>';
    if (el.length) {
      out += '<section class="gsec">' + groupHead('Môn tự chọn', 'Điểm của mọi môn tự chọn đã học đều được tính vào ĐTB, kể cả phần vượt chỉ tiêu', el.length);
      SUB_ORDER.forEach(function (k) {
        var sub = el.filter(function (c) { return (c.group || 'free') === k; }); if (!sub.length) return;
        var gi = sum.groupInfo[k], extra = '';
        if (gi) { extra = '<span class="badge soft">' + gi.earned + ' / ' + gi.max + ' TC tính vào chỉ tiêu</span>'; if (gi.raw > gi.max) extra += '<span class="badge outline warn">Dư ' + (gi.raw - gi.max) + ' TC · vẫn tính vào ĐTB</span>'; }
        else if (k === 'core') extra = '<span class="badge soft">' + sum.coreEarned + ' TC đã đạt · tối thiểu 16</span>';
        else if (k === 'elec') extra = '<span class="badge soft">' + sum.elecEarned + ' TC đã đạt · tối thiểu 8</span>';
        out += '<div class="gsub"><div class="gsub-h"><h4>' + esc(GROUP_NOTE[k] || 'Tự chọn') + '</h4><div class="gsec-r">' + extra + '</div></div><div class="gcards">' + sub.map(gradeCard).join('') + '</div></div>';
      });
      out += '</section>';
    }
    if (supp.length) out += '<section class="gsec gsec-supp">' + groupHead('Không tính vào GPA', 'Điều kiện phụ: GDTC, GDQP-AN, Anh văn · không cộng vào ' + C.TOTAL + ' TC và ĐTB', supp.length) + '<div class="gcards">' + supp.map(gradeCard).join('') + '</div></section>';
    return out;
  }
  function suppPanel() {
    return '<section class="card supp"><div class="card-h"><h3>Điều kiện phụ</h3><small class="muted">Không cộng vào ' + C.TOTAL + ' TC và ĐTB</small></div><div class="supp-grid">' + SUPP_ORDER.map(function (k) {
      var s = ST.state.supp[k];
      return '<div class="supp-item"><b>' + H.SUPP_NAME[k] + '</b><label class="field"><span class="sr">Trạng thái ' + H.SUPP_NAME[k] + '</span><select data-change="suppStatus" data-key="' + k + '">' + ['no', 'doing', 'pass', 'recog'].map(function (v) { return '<option value="' + v + '"' + (s.status === v ? ' selected' : '') + '>' + H.SUPP_LABEL[v] + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span class="sr">Minh chứng ' + H.SUPP_NAME[k] + '</span><input type="text" maxlength="300" placeholder="Ghi chú / minh chứng" data-change="suppNote" data-key="' + k + '" value="' + esc(s.note) + '"></label></div>';
    }).join('') + '</div></section>';
  }
  function summaryBar() {
    var s = C.compute();
    return '<div class="sumbar" id="sumbar"><span><b>' + s.acc + ' / ' + s.total + '</b> TC</span><span>ĐTB hệ 4 <b>' + f2(s.gpa4) + '</b></span><span class="grow"></span><span class="save-ok"><i class="dot"></i>Đã lưu tự động</span></div>';
  }
  function refreshChrome(code) {
    var bar = $('#sumbar'); if (bar) bar.outerHTML = summaryBar();
    var tabs = tabList(); $$('.tab[data-tab]').forEach(function (b) { var t = tabs.filter(function (x) { return String(x.id) === b.getAttribute('data-tab'); })[0]; if (t) $('small', b).textContent = t.done + '/' + t.total; });
    if (code) patchCard(code);
  }
  function patchCard(code, keepScore) {
    var card = $('#gc-' + code); if (!card) return;
    var r = C.resultOf(ST.state, code);
    $('.gbadge', card).innerHTML = H.courseBadge(r); $('.gletter b', card).textContent = H.gradeText(r);
    $('select[data-change="gStatus"]', card).value = r.status;
    var inp = $('input[data-change="gScore"]', card);
    if (!keepScore) { inp.value = r.score10 != null ? r.score10 : ''; inp.classList.remove('invalid'); inp.removeAttribute('aria-invalid'); $('.err', card).textContent = ''; }
  }
  function setResult(code, patch) {
    var r = C.resultOf(ST.state, code), n = { status: r.status, score10: r.score10, note: r.note };
    Object.keys(patch).forEach(function (k) { n[k] = patch[k]; });
    if (n.status === 'none' && n.score10 == null && !n.note) delete ST.state.results[code]; else ST.state.results[code] = n;
    ST.save();
  }
  ST.onchange.gStatus = function (el) {
    var code = el.getAttribute('data-code'), s = el.value;
    setResult(code, s === 'done' ? { status: 'done' } : { status: s, score10: null });
    syncSuppFor(code); ST.save(); refreshChrome(code);
  };
  ST.oninput.gScoreLive = function (el) {
    var card = el.closest('.gcard'), err = $('.err', card), p = C.parseScore(el.value);
    if (p.ok) { el.classList.remove('invalid'); el.removeAttribute('aria-invalid'); err.textContent = ''; }
    else { el.classList.add('invalid'); el.setAttribute('aria-invalid', 'true'); err.innerHTML = icon('alert') + p.error + ' – chưa được lưu.'; }
  };
  ST.onchange.gScore = function (el) {
    var code = el.getAttribute('data-code'), card = el.closest('.gcard'), err = $('.err', card), p = C.parseScore(el.value);
    if (!p.ok) { el.classList.add('invalid'); el.setAttribute('aria-invalid', 'true'); err.innerHTML = icon('alert') + p.error + ' – chưa được lưu.'; return; }
    el.classList.remove('invalid'); el.removeAttribute('aria-invalid'); err.textContent = '';
    if (p.value == null) setResult(code, { score10: null }); else setResult(code, { status: 'done', score10: p.value });
    syncSuppFor(code); ST.save(); refreshChrome(code); patchCard(code, true);
  };
  ST.onchange.gNote = function (el) { setResult(el.getAttribute('data-code'), { note: el.value.trim() }); refreshChrome(null); };
  ST.act.gClear = function (el) {
    var code = el.getAttribute('data-code'), c = C.courseByCode(code);
    ST.modal.confirm({ title: 'Xóa kết quả học phần?', message: 'Đưa <b>' + esc(c.courseName) + '</b> về trạng thái “Chưa học” và xóa điểm, ghi chú.', ok: 'Xóa kết quả', danger: true }).then(function (y) {
      if (!y) return; delete ST.state.results[code]; syncSuppFor(code); ST.save(); refreshChrome(code); ST.toast('Đã xóa kết quả');
    });
  };
  /* Đồng bộ hai chiều: môn điều kiện phụ <-> bảng "Điều kiện phụ" */
  var SUPP_LINK = { gdtc: ['BAA00021', 'BAA00022'], gdqp: ['BAA00030'], lang: ['ADD00031', 'ADD00032', 'ADD00033', 'ADD00034'] };
  function isPassed(code) { var r = C.resultOf(ST.state, code); return r.status === 'exempt' || (r.status === 'done' && C.isNum(r.score10) && r.score10 >= C.PASS_SCORE); }
  function suppFromCourses(k) {
    var l = SUPP_LINK[k], s = ST.state.supp[k], np = l.filter(isPassed).length;
    var started = l.some(function (c) { var r = C.resultOf(ST.state, c); return r.status !== 'none' || r.score10 != null; });
    var allEx = np === l.length && l.every(function (c) { return C.resultOf(ST.state, c).status === 'exempt'; });
    if (np === l.length) { if (s.status !== 'recog') s.status = allEx ? 'recog' : 'pass'; }
    else if (started) { if (s.status === 'no' || s.status === 'pass' || s.status === 'recog') s.status = 'doing'; }
    else if (k !== 'lang' && (s.status === 'pass' || s.status === 'recog' || s.status === 'doing')) s.status = 'no';
  }
  function syncSuppFor(code) { Object.keys(SUPP_LINK).forEach(function (k) { if (SUPP_LINK[k].indexOf(code) >= 0) suppFromCourses(k); }); refreshSupp(); }
  function refreshSupp() {
    SUPP_ORDER.forEach(function (k) { var el = $('select[data-change="suppStatus"][data-key="' + k + '"]'); if (el) el.value = ST.state.supp[k].status; });
  }
  ST.onchange.suppStatus = function (el) {
    var k = el.getAttribute('data-key'), v = el.value; ST.state.supp[k].status = v;
    (SUPP_LINK[k] || []).forEach(function (code) {
      var r = C.resultOf(ST.state, code);
      if (v === 'pass' || v === 'recog') { if (!isPassed(code)) setResult(code, { status: 'exempt', score10: null }); }
      else if (v === 'doing') { if (r.status === 'none') setResult(code, { status: 'learning' }); }
      else if (v === 'no' && r.status === 'exempt') setResult(code, { status: 'none', score10: null });
      patchCard(code);
    });
    var before = v; suppFromCourses(k);
    if (before === 'no' && ST.state.supp[k].status !== 'no') { ST.toast('Môn đã có điểm nên vẫn tính là đạt. Xóa kết quả môn bên dưới để bỏ.', 'info'); }
    ST.save(); refreshSupp(); refreshChrome(null);
  };
  ST.onchange.gTerm = function (el) {
    var code = el.getAttribute('data-code'), t = +el.value, c = C.courseByCode(code), o = ST.state.termOverride, base = ST.catalogMap[code] ? ST.catalogMap[code].recommendedTerm || 0 : 0;
    if (t === base) delete o[code]; else o[code] = t;
    ST.save(); ST.ui.gradeFocus = code;
    if (!ST.ui.gradeQ && ST.ui.gradeTab !== 'all') ST.ui.gradeTab = t || 'none';
    ST.renderView(false); ST.toast(t ? 'Đã xếp ' + c.courseCode + ' vào học kỳ ' + t : 'Đã chuyển về “Chưa xếp”');
  };
  ST.oninput.gSearch = function (el) { ST.ui.gradeQ = el.value; var l = $('#gList'); if (l) l.innerHTML = gradeListHtml(); };
  ST.act.gSearchClear = function () { ST.ui.gradeQ = ''; ST.renderView(false); var i = $('#gSearch'); if (i) i.focus(); };
  ST.onchange.suppNote = function (el) { ST.state.supp[el.getAttribute('data-key')].note = el.value.trim(); ST.save(); };
  ST.act.gTab = function (el) { ST.ui.gradeTab = el.getAttribute('data-tab') === 'all' || el.getAttribute('data-tab') === 'none' ? el.getAttribute('data-tab') : +el.getAttribute('data-tab'); ST.ui.gradeFocus = null; ST.ui.gradeQ = ''; ST.renderView(false); };

  function gradeListHtml() {
    var tab = ST.ui.gradeTab, q = norm((ST.ui.gradeQ || '').trim());
    var list = C.allCourses().filter(function (c) {
      if (q) return norm(c.courseCode + ' ' + c.courseName).indexOf(q) >= 0;
      return tab === 'all' || String(tabOf(c)) === String(tab);
    }).sort(function (a, b) { return (a.recommendedTerm || 99) - (b.recommendedTerm || 99) || a.courseCode.localeCompare(b.courseCode); });
    var note = q ? '<p class="muted tab-note">Tìm thấy ' + list.length + ' học phần trên toàn bộ các học kỳ.</p>' : '';
    return note + (list.length ? gradeSections(list, C.compute()) : H.empty(q ? 'Không có học phần nào khớp “' + esc(ST.ui.gradeQ) + '”.' : 'Chưa có học phần nào ở mục này.', '<button type="button" class="btn ghost sm" data-act="addCustom">Thêm tự chọn tự do</button>'));
  }
  ST.views.grades = {
    title: 'Nhập kết quả học tập', eyebrow: 'Cập nhật kết quả',
    render: function () {
      if (ST.ui.gradeTab == null) ST.ui.gradeTab = 1;
      var tab = ST.ui.gradeTab, tabs = tabList(), q = ST.ui.gradeQ || '';
      return '<div class="page-actions"><button type="button" class="btn ghost" data-act="addCustom">' + icon('plus') + 'Thêm tự chọn tự do</button></div>' + suppPanel() +
        '<div class="card gsearch"><label class="field search"><span>Tìm học phần để nhập điểm</span><div class="input-ic">' + icon('search') + '<input type="search" id="gSearch" data-input="gSearch" autocomplete="off" placeholder="Gõ mã hoặc tên học phần, ví dụ “giải tích” hoặc MTH00003" value="' + esc(q) + '"></div></label><button type="button" class="btn ghost sm" data-act="gSearchClear">Xóa tìm kiếm</button></div>' +
        '<div class="tabs" role="tablist" aria-label="Học kỳ">' + tabs.map(function (t) {
          return '<button type="button" role="tab" class="tab' + (String(t.id) === String(tab) ? ' active' : '') + '" aria-selected="' + (String(t.id) === String(tab)) + '" data-act="gTab" data-tab="' + t.id + '">' + t.label + '<small>' + t.done + '/' + t.total + '</small></button>';
        }).join('') + '</div><p class="muted tab-note">Học kỳ là học kỳ khuyến nghị theo CTĐT. Gõ điểm thì trạng thái tự chuyển thành “Đã hoàn thành”; điểm ngoài 0–10 sẽ không được lưu.</p>' +
        '<div id="gList">' + gradeListHtml() + '</div>' + summaryBar();
    },
    mount: function () {
      var code = ST.ui.gradeFocus;
      if (code) { var card = $('#gc-' + code); if (card) { card.classList.add('flash'); card.scrollIntoView({ block: 'center' }); var i = $('input[data-change="gScore"]', card); if (i) i.focus({ preventScroll: true }); } ST.ui.gradeFocus = null; }
    }
  };

  /* ================= Hồ sơ & In ================= */
  function resultsByTerm(sum) {
    var groups = [], all = C.allCourses().filter(function (c) { return true; });
    for (var t = 1; t <= 8; t++) groups.push({ t: t, title: 'Học kỳ ' + t, courses: all.filter(function (c) { return c.recommendedTerm === t; }) });
    groups.push({ t: 0, title: 'Chưa xếp học kỳ', courses: all.filter(function (c) { return !c.recommendedTerm; }) });
    return groups.filter(function (x) { return x.courses.length; }).map(function (x) {
      var ts = sum.terms.filter(function (y) { return y.term === x.t; })[0];
      x.stat = ts ? 'ĐTB học kỳ (hệ 4): ' + ts.gpa4.toFixed(2) + ' · ĐTB tích lũy: ' + ts.cum4.toFixed(2) : x.t ? 'chưa có điểm' : '';
      return x;
    });
  }
  function resultRows(courses) {
    return courses.map(function (c) {
      var r = C.resultOf(ST.state, c.courseCode);
      return '<tr><td class="mono">' + c.courseCode + '</td><td>' + esc(c.courseName) + (c.isSupplementary ? '<small>Không tính ' + C.TOTAL + ' TC/GPA</small>' : '') + '</td><td class="num">' + c.credits + '</td><td>' + H.courseBadge(r) + '</td><td class="num">' + (r.score10 != null ? r.score10.toFixed(1) : '–') + '</td><td>' + H.gradeText(r) + '</td></tr>';
    }).join('');
  }
  function infoList(p) {
    var rows = [['Họ và tên', p.name], ['MSSV', p.mssv], ['Ngày sinh', p.dob ? C.fmtDate(p.dob) : ''], ['Giới tính', p.gender], ['Lớp', p.className], ['Email', p.email], ['Số điện thoại', p.phone], ['Chuyên ngành', 'Kỹ thuật phần mềm'], ['Khóa tuyển', '2025'], ['Chương trình', C.TOTAL + ' tín chỉ chuyên môn']];
    return rows.filter(function (r) { return r[1]; }).map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
  }
  ST.views.profile = {
    title: 'Hồ sơ cá nhân', eyebrow: 'Tổng hợp thông tin và kết quả',
    render: function () {
      var p = ST.state.profile, sum = C.compute(), groups = resultsByTerm(sum);
      return '<div class="page-actions"><button type="button" class="btn ghost" data-act="editProfile">' + icon('edit') + 'Chỉnh sửa hồ sơ</button><button type="button" class="btn primary" data-act="printProfile">' + icon('printer') + 'In hồ sơ / Xuất PDF</button></div>' +
        '<div class="profile-top"><div class="card id-card"><div class="photo-box lg">' + (p.photo ? '<img src="' + p.photo + '" alt="Ảnh 3×4 của ' + esc(p.name) + '">' : '<span>Ảnh 3×4</span>') + '</div><dl class="kv">' + infoList(p) + '</dl></div>' +
        '<div class="grid-stats two"><div class="card stat accent"><p class="label">Tín chỉ tích lũy</p><p class="num">' + sum.acc + '<em> / ' + sum.total + '</em></p>' + H.bar(sum.pct, 'Tiến độ tín chỉ', 'on-accent') + '</div>' +
        '<div class="card stat"><p class="label">Điều kiện tốt nghiệp</p><p class="num">' + sum.okCount + '<em> / 5 đã đạt</em></p></div>' +
        '<div class="card stat"><p class="label">ĐTB tích lũy · hệ 4</p><p class="num">' + f2(sum.gpa4) + '</p>' + (sum.rank ? '<p class="meta"><span class="badge soft">' + sum.rank + '</span></p>' : '') + '</div>' +
        '<div class="card stat"><p class="label">ĐTB tích lũy · hệ 10</p><p class="num">' + f2(sum.gpa10) + '</p>' + (sum.gpa10 != null ? '<p class="meta"><span class="badge soft">' + C.rank10(sum.gpa10) + '</span></p>' : '') + '</div></div></div>' +
        '<div class="card flush"><div class="card-h pad"><h3>Kết quả từng học phần</h3><a class="btn ghost sm" href="#/courses">Xem toàn bộ danh mục</a></div><div class="table-wrap"><table class="table results"><thead><tr><th>Mã HP</th><th>Học phần</th><th class="num">TC</th><th>Trạng thái</th><th class="num">Điểm hệ 10</th><th>Chữ · hệ 4</th></tr></thead>' +
        groups.map(function (x) { return '<tbody><tr class="grp"><th colspan="6">' + x.title + (x.stat ? ' · ' + x.stat : '') + '</th></tr>' + resultRows(x.courses) + '</tbody>'; }).join('') + '</table></div></div>' +
        '<div class="card"><div class="card-h"><h3>Điều kiện tốt nghiệp</h3><span class="badge ' + (sum.okCount === 5 ? 'solid' : 'outline') + '">' + sum.okCount + ' / 5 điều kiện đạt</span></div><ul class="conds two">' + sum.conditions.map(function (c) {
          return '<li class="' + (c.ok ? 'ok' : '') + '"><span class="cd">' + (c.ok ? icon('check') : '') + '</span><div><b>' + esc(c.label) + '</b><small>' + esc(c.detail) + '</small></div><span class="badge ' + (c.ok ? 'solid' : 'outline') + '">' + (c.ok ? 'Đạt' : 'Chưa đạt') + '</span></li>';
        }).join('') + '</ul></div>';
    }
  };

  function printHtml() {
    var p = ST.state.profile, sum = C.compute(), groups = resultsByTerm(sum), d = C.fmtDate(C.today());
    return '<div class="print-doc"><h1>Hồ sơ theo dõi tiến độ học tập</h1><p class="sub">Chương trình đào tạo ngành Kỹ thuật phần mềm · Khóa tuyển 2025</p>' +
      '<div class="p-top"><div class="p-photo">' + (p.photo ? '<img src="' + p.photo + '" alt="">' : '<span>Ảnh 3×4</span>') + '</div><table class="p-kv">' +
      [['Họ và tên', p.name], ['MSSV', p.mssv], ['Ngày sinh', p.dob ? C.fmtDate(p.dob) : '–'], ['Lớp', p.className || '–'], ['Chuyên ngành', 'Kỹ thuật phần mềm'], ['Khóa tuyển', '2025'], ['Ngày xuất hồ sơ', d]].map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table></div>' +
      '<h2>1. Tổng hợp kết quả</h2><table class="p-t"><thead><tr><th>Tín chỉ tích lũy</th><th>ĐTB tích lũy (hệ 4)</th><th>ĐTB tích lũy (hệ 10)</th><th>Xếp loại</th></tr></thead><tbody><tr><td>' + sum.acc + ' / ' + sum.total + '</td><td>' + f2(sum.gpa4) + '</td><td>' + f2(sum.gpa10) + '</td><td>' + (sum.rank || '–') + '</td></tr></tbody></table>' +
      '<h2>2. Kết quả từng học phần</h2><table class="p-t"><thead><tr><th>Mã HP</th><th>Học phần</th><th>TC</th><th>Trạng thái</th><th>Điểm hệ 10</th><th>Chữ · hệ 4</th></tr></thead>' +
      groups.map(function (x) {
        return '<tbody><tr class="grp"><td colspan="6">' + x.title + (x.stat ? ' · ' + x.stat : '') + '</td></tr>' + x.courses.map(function (c) {
          var r = C.resultOf(ST.state, c.courseCode), e = C.evalCourse(r);
          var st = r.status === 'exempt' ? 'Miễn/Công nhận' : r.status === 'done' && e.graded ? (e.earned ? 'Đạt' : 'Chưa đạt') : r.status === 'done' ? 'Thiếu điểm' : H.STATUS_LABEL[r.status];
          return '<tr><td>' + c.courseCode + '</td><td>' + esc(c.courseName) + (c.isSupplementary ? ' (*)' : '') + '</td><td>' + c.credits + '</td><td>' + st + '</td><td>' + (r.score10 != null ? r.score10.toFixed(1) : '–') + '</td><td>' + H.gradeText(r) + '</td></tr>';
        }).join('') + '</tbody>';
      }).join('') + '</table>' +
      '<h2>3. Điều kiện tốt nghiệp</h2><table class="p-t"><thead><tr><th>Điều kiện</th><th>Chi tiết</th><th>Kết quả</th></tr></thead><tbody>' + sum.conditions.map(function (c) { return '<tr><td>' + esc(c.label) + '</td><td>' + esc(c.detail) + '</td><td>' + (c.ok ? 'Đạt' : 'Chưa đạt') + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<p class="p-note">(*) Các môn GDTC, GDQP-AN và Anh văn không cộng vào ' + C.TOTAL + ' tín chỉ và điểm trung bình tích lũy. Đây là hồ sơ cá nhân, không thay thế xét tốt nghiệp chính thức của Trường.</p>' +
      '<div class="p-sign"><p>Sinh viên</p><small>(ký, ghi rõ họ tên)</small></div></div>';
  }
  ST.act.printProfile = function () {
    var root = $('#print-root'); root.innerHTML = printHtml();
    var done = function () { root.innerHTML = ''; g.removeEventListener('afterprint', done); };
    g.addEventListener('afterprint', done); setTimeout(function () { g.print(); }, 50);
  };

  /* ================= Sao lưu ================= */
  ST.act.exportJson = function () {
    var blob = new Blob([JSON.stringify(C.exportData(), null, 2)], { type: 'application/json' });
    var a = doc.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'studentK2025.json'; doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); ST.toast('Đã tải file studentK2025.json');
  };
  ST.act.resetAll = function () {
    ST.modal.confirm({ title: 'Xóa toàn bộ dữ liệu?', message: 'Ứng dụng sẽ về trạng thái ban đầu: hồ sơ, điểm, mục tiêu, deadline, thời khóa biểu và ghi chú đều bị xóa khỏi thiết bị này. <b>Không thể hoàn tác</b> – hãy xuất file sao lưu trước.', ok: 'Xác nhận xóa', danger: true }).then(function (y) {
      if (!y) return; ST.resetAll(); ST.ui.step = null; ST.ui.gradeTab = null; g.location.hash = '#/overview'; ST.render(); ST.toast('Đã xóa dữ liệu', 'info');
    });
  };
  ST.views.backup = {
    title: 'Sao lưu & khôi phục', eyebrow: 'Dữ liệu của bạn',
    render: function () {
      var s = ST.state, when = s.updatedAt ? new Date(s.updatedAt).toLocaleString('vi-VN') : '–';
      return '<div class="stack-lg"><div class="card row-card"><div><h3>' + icon('download') + 'Xuất dữ liệu (JSON)</h3><p class="muted">Tải file <span class="mono">studentK2025.json</span> gồm hồ sơ, toàn bộ học phần cùng điểm, mục tiêu, deadline, thời khóa biểu và ghi chú lịch.</p></div><button type="button" class="btn primary" data-act="exportJson">Xuất JSON</button></div>' +
        '<div class="card row-card"><div><h3>' + icon('upload') + 'Khôi phục dữ liệu</h3><p class="muted">Chọn file .json đã sao lưu. Ứng dụng kiểm tra phiên bản và cấu trúc; file sai (điểm ngoài 0–10, mã học phần lạ, không phải JSON…) bị từ chối và dữ liệu hiện tại được giữ nguyên.</p></div><label class="btn ghost file-btn">Chọn file .json<input type="file" accept=".json,application/json" data-change="importFile" hidden></label></div>' +
        '<div class="card row-card danger-zone"><div><h3>' + icon('trash') + 'Xóa toàn bộ dữ liệu</h3><p class="muted">Đưa ứng dụng về trạng thái ban đầu. Nên xuất file sao lưu trước khi xóa.</p></div><button type="button" class="btn danger" data-act="resetAll">Xóa dữ liệu…</button></div>' +
        '<div class="card"><h3>Về nơi lưu dữ liệu</h3><ul class="plain tight"><li><span>Lần lưu gần nhất</span><small>' + esc(when) + '</small></li><li><span>Bộ nhớ trình duyệt</span><small>' + (ST.persistent ? 'Hoạt động bình thường' : 'Không khả dụng – dữ liệu sẽ mất khi đóng trang') + '</small></li><li><span>Địa chỉ đang dùng</span><small class="mono">' + esc(g.location.protocol === 'file:' ? 'file://…/index.html' : g.location.host) + '</small></li></ul>' +
        '<p class="hint">Dữ liệu lưu theo từng địa chỉ: mở bằng <span class="mono">file://</span> và bằng <span class="mono">http://localhost</span> là hai kho riêng. Xóa dữ liệu duyệt web, dùng chế độ ẩn danh hoặc đổi máy sẽ không còn dữ liệu – hãy sao lưu định kỳ.</p></div></div>';
    }
  };
})(window);
