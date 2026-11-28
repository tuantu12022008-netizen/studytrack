/* StudyTrack – Mục tiêu, Deadline (kiểu Notion), Thời khóa biểu, Lịch & ngày lễ. */
(function (g) {
  'use strict';
  var ST = g.ST, C = ST.Core, H = ST.h, doc = g.document;
  var esc = H.esc, icon = H.icon, $ = H.$, $$ = H.$$, f2 = H.f2;
  function norm(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase(); }
  var MONTHS = ['', 'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];
  function seg(items, cur, act) {
    return '<div class="segmented" role="group">' + items.map(function (it) { return '<button type="button" class="' + (it[0] === cur ? 'on' : '') + '" aria-pressed="' + (it[0] === cur) + '" data-act="' + act + '" data-v="' + it[0] + '">' + it[1] + '</button>'; }).join('') + '</div>';
  }
  function courseNameList() {
    var learning = [], rest = [];
    C.allCourses().forEach(function (c) { if (c.isSupplementary) return; (C.resultOf(ST.state, c.courseCode).status === 'learning' ? learning : rest).push(c.courseName); });
    return learning.concat(rest);
  }
  function datalist(id) { return '<datalist id="' + id + '">' + courseNameList().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>'; }

  /* ================= Mục tiêu ================= */
  var LETTER_SCORE = { 'A+': 'A+ (≥ 9.0)', 'A': 'A (≥ 8.0)', 'B+': 'B+ (≥ 7.0)', 'B': 'B (≥ 6.0)', 'C': 'C (≥ 5.0)' };
  /** Khối trạng thái của một kế hoạch mục tiêu. compact = bản rút gọn cho Tổng quan. */
  ST.goalStatusHtml = function (p, compact) {
    if (!p) return '';
    var out = '';
    if (p.done) {
      out = '<p class="goal-state ' + (p.met ? 'ok' : 'bad') + '">' + icon(p.met ? 'check' : 'alert') + (p.met ? 'Đã đạt mục tiêu.' : 'Chưa đạt mục tiêu.') + '</p><p class="muted">Bạn đã tích lũy đủ ' + C.TOTAL + ' TC. ĐTB cuối: <b>' + f2(p.final) + '</b>.</p>';
      return out;
    }
    var is10 = p.mode === 'gpa10' || p.mode === 'rank', unit = is10 ? '10' : '4';
    if (p.state === 'secured') {
      out = '<p class="goal-state ok">' + icon('check') + 'Đã đảm bảo</p><p class="muted">Ngay cả khi các môn còn lại chỉ ở mức thấp nhất, ĐTB cuối vẫn đạt mục tiêu.</p>';
    } else if (p.state === 'impossible') {
      out = '<p class="goal-state bad">' + icon('alert') + 'Không còn khả thi</p><p class="muted">Dù đạt tối đa ở ' + p.R + ' TC còn lại, ĐTB cuối chỉ tới <b>' + f2(p.maxPossible) + '</b> (hệ ' + unit + ').</p>';
    } else if (is10) {
      out = '<p class="goal-state">' + icon('target') + 'Cần trung bình <b>≥ ' + f2(p.need) + '</b> (hệ 10)</p><p class="muted">cho ' + p.R + ' tín chỉ còn lại.</p>';
    } else {
      out = '<p class="goal-state">' + icon('target') + 'Cần trung bình <b>≥ ' + f2(p.need) + '</b> (hệ 4) cho ' + p.R + ' TC còn lại</p>' +
        '<p class="muted">Tương đương mỗi môn còn lại đạt tối thiểu điểm <b>' + LETTER_SCORE[p.uniformLetter] + '</b>.</p>';
      if (!compact) {
        var lo = C.gradeLabel(p.mixLow), hi = C.gradeLabel(p.mixHigh);
        out += '<p class="scenario"><b>Kịch bản gợi ý:</b> ' + (p.creditsHigh >= p.R ? 'toàn bộ ' + p.R + ' TC đạt ' + hi : p.creditsHigh === 0 ? 'toàn bộ ' + p.R + ' TC đạt ' + lo : 'ít nhất <b>' + p.creditsHigh + ' TC đạt ' + hi + '</b> (≈ ' + Math.ceil(p.creditsHigh / 4) + ' môn 4 TC), còn lại <b>' + p.creditsLow + ' TC đạt từ ' + lo + ' trở lên</b>') + '.</p>';
      }
    }
    if (!compact && p.maxPossible != null) out += '<p class="hint">ĐTB cuối có thể nằm trong khoảng ' + f2(p.minPossible) + ' – ' + f2(p.maxPossible) + ' (hệ ' + unit + ').</p>';
    return out;
  };
  ST.ui.goalMode = null;
  ST.act.goalMode = function (el) { ST.ui.goalMode = el.getAttribute('data-v'); ST.renderView(false); };
  ST.act.setRank = function (el) { ST.state.goal = { mode: 'rank', rank: el.getAttribute('data-rank') }; ST.save(); ST.renderView(false); ST.toast('Đã đặt mục tiêu: ' + el.getAttribute('data-rank')); };
  ST.act.clearGoal = function () { ST.state.goal = null; ST.save(); ST.renderView(false); ST.toast('Đã bỏ mục tiêu', 'info'); };
  ST.submit.goal = function (form) {
    var mode = form.elements.mode.value, raw = form.elements.value.value.trim().replace(',', '.'), v = parseFloat(raw), max = mode === 'gpa4' ? 4 : 10;
    var errs = {};
    if (!/^\d+(\.\d+)?$/.test(raw) || !(v > 0) || v > max) errs.value = 'Nhập số lớn hơn 0 và không quá ' + max + '.';
    if (!H.showErrors(form, errs)) return;
    ST.state.goal = { mode: mode, value: Math.round(v * 100) / 100 }; ST.save(); ST.renderView(false); ST.toast('Đã đặt mục tiêu');
  };
  function quickRow(sum, name, T, sel, is4) {
    var n = (is4 ? C.needFor4 : C.needFor10)(sum, T), mx = is4 ? '> 4.00' : '> 10.00', st;
    if (n.done) st = n.met ? '<span class="badge solid">Đã đạt</span>' : '<span class="badge outline warn">' + icon('alert') + 'Chưa đạt</span>';
    else if (n.state === 'secured') st = '<span class="badge solid">' + icon('check') + 'Đã đảm bảo</span>';
    else if (n.state === 'impossible') st = '<span class="badge outline warn">' + icon('alert') + 'Không khả thi</span>';
    else st = '<span class="badge soft">Khả thi</span>';
    return '<tr' + (sel ? ' class="sel"' : '') + '><td><b>' + name + '</b></td><td class="num">' + T.toFixed(2) + '</td><td class="num">' + (n.done ? '–' : n.state === 'impossible' ? mx : n.state === 'secured' ? '≤ 0' : n.need.toFixed(2)) + '</td><td>' + st + '</td></tr>';
  }
  ST.views.goals = {
    title: 'Mục tiêu tốt nghiệp', eyebrow: 'Còn bao nhiêu điểm?',
    render: function () {
      var s = ST.state, sum = C.compute(), goal = s.goal, mode = ST.ui.goalMode || (goal ? goal.mode : 'rank'), plan = C.goalPlan(sum, goal);
      var rankCards = C.RANKS.map(function (r) {
        var on = goal && goal.mode === 'rank' && goal.rank === r.name, n = C.needFor10(sum, r.min10);
        var hint = n.done ? (n.met ? 'Đã đạt' : 'Chưa đạt') : n.state === 'secured' ? 'Đã đảm bảo' : n.state === 'impossible' ? 'Không khả thi' : 'Cần TB ≥ ' + n.need.toFixed(2);
        return '<button type="button" class="rank-card' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-act="setRank" data-rank="' + r.name + '"><b>' + r.name + '</b><span>ĐTB hệ 10 ≥ ' + r.min10.toFixed(2) + '</span><small>' + hint + '</small>' + (on ? '<i class="tick">' + icon('check') + '</i>' : '') + '</button>';
      }).join('');
      var form = mode === 'rank' ? '<p class="muted">Chọn loại tốt nghiệp bạn muốn đạt:</p><div class="rank-grid">' + rankCards + '</div>' :
        '<form data-submit="goal" class="form inline" novalidate><input type="hidden" name="mode" value="' + mode + '"><label class="field"><span>ĐTB tích lũy mong muốn (hệ ' + (mode === 'gpa4' ? '4, tối đa 4.00' : '10, tối đa 10') + ')</span><input name="value" type="text" inputmode="decimal" placeholder="' + (mode === 'gpa4' ? '3.40' : '8.50') + '" value="' + (goal && goal.mode === mode ? goal.value : '') + '"><small class="err" data-for="value" role="alert"></small></label><button class="btn primary" type="submit">Đặt mục tiêu</button></form>';
      var scoreMin = plan && plan.state === 'possible' && plan.mode === 'gpa4' ? plan.minScoreEach : plan && plan.state === 'possible' ? plan.need : null;
      var miss = sum.mandatoryMissing;
      return '<div class="grid-goal"><div class="card"><div class="card-h"><h3>' + icon('target') + 'Chọn mục tiêu</h3>' + (goal ? '<button type="button" class="btn ghost sm" data-act="clearGoal">Bỏ mục tiêu</button>' : '') + '</div>' +
        seg([['rank', 'Xếp loại tốt nghiệp'], ['gpa4', 'ĐTB hệ 4'], ['gpa10', 'ĐTB hệ 10']], mode, 'goalMode') + '<div class="goal-form">' + form + '</div>' +
        '<p class="hint">Xếp loại theo ĐTB tích lũy hệ 10 (Quy chế đào tạo, Điều 15): Xuất sắc ≥ 9.0, Giỏi ≥ 8.0, Khá ≥ 7.0, Trung bình ≥ 5.0, Yếu ≥ 4.0, Kém &lt; 4.0. Học phần đạt khi điểm ≥ 5.0. Hãy đối chiếu quy định hiện hành của Trường, kể cả điều kiện hạ bậc xếp loại.</p></div>' +

        '<div class="card goal-result"><div class="card-h"><h3>Kế hoạch để đạt mục tiêu</h3></div>' +
        '<div class="mini-stats"><div><span>ĐTB hệ 4 hiện tại</span><b>' + f2(sum.gpa4) + '</b></div><div><span>ĐTB hệ 10 hiện tại</span><b>' + f2(sum.gpa10) + '</b></div><div><span>TC đã có điểm</span><b>' + sum.gradedCredits + '</b></div><div><span>TC còn lại</span><b>' + sum.remaining + '</b></div></div>' +
        (plan ? '<p class="goal-label">' + esc(plan.label) + '</p>' + ST.goalStatusHtml(plan, false) : H.empty('Hãy chọn một mục tiêu ở bên trái để xem kế hoạch.')) +
        '<p class="hint">Giả định: ' + sum.remaining + ' TC còn lại đều có điểm và được tính vào ĐTB. Học phần miễn/công nhận, GDTC, GDQP-AN và Anh văn không tính.</p></div></div>' +

        '<div class="grid-2"><div class="card flush"><div class="card-h pad"><h3>Bảng mục tiêu nhanh</h3></div><div class="table-wrap"><table class="table"><thead><tr><th>Mục tiêu</th><th class="num">ĐTB cuối</th><th class="num">TB cần cho phần còn lại</th><th>Tình trạng</th></tr></thead><tbody>' +
        C.RANKS.map(function (r) { return quickRow(sum, r.name, r.min10, goal && goal.mode === 'rank' && goal.rank === r.name); }).join('') + quickRow(sum, 'ĐTB tuyệt đối (hệ 4)', 4, goal && goal.mode === 'gpa4' && goal.value === 4, true) + '</tbody></table></div></div>' +
        '<div class="card"><div class="card-h"><h3>Học phần bắt buộc còn lại</h3><span class="badge outline">' + miss.length + '</span></div>' +
        (plan && plan.state === 'possible' ? '<p class="muted">Điểm tối thiểu gợi ý (đồng đều) cho mỗi môn: <b>' + (plan.mode === 'gpa4' ? LETTER_SCORE[plan.uniformLetter] : f2(scoreMin)) + '</b>.</p>' : '') +
        (miss.length ? '<ul class="plain scroll">' + miss.map(function (c) { return '<li><span>' + esc(c.courseName) + '</span><small>' + c.courseCode + ' · ' + c.credits + ' TC</small></li>'; }).join('') + '</ul>' : H.empty('Bạn đã hoàn thành mọi học phần bắt buộc.')) +
        '<p class="hint">Còn thiếu thêm ' + sum.electiveShortage + ' TC tự chọn để đủ ' + C.TOTAL + ' TC.</p></div></div>';
    }
  };

})(window);
