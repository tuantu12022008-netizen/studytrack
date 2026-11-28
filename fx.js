/* StudyTrack – hiệu ứng nhẹ: gợn sóng khi bấm nút và hiệu ứng xuất hiện khi đổi màn hình.
   Tệp này chỉ thêm hiệu ứng; xóa đi thì ứng dụng vẫn chạy bình thường. Tôn trọng cài đặt "giảm chuyển động" của hệ điều hành. */
(function (g) {
  'use strict';
  var doc = g.document;
  if (g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* Gợn sóng tại điểm bấm trên nút (.btn, .icon-btn). */
  doc.addEventListener('pointerdown', function (e) {
    var el = e.target.closest && e.target.closest('.btn, .icon-btn');
    if (!el || el.disabled) return;
    var r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = doc.createElement('i');
    s.className = 'ripple';
    s.style.cssText = 'position:absolute;width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px;opacity:.25';
    var cs = g.getComputedStyle(el);
    if (cs.position === 'static') el.style.position = 'relative';
    el.style.overflow = 'hidden';
    el.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 700);
  }, { passive: true });

  /* Hiệu ứng xuất hiện: bật lớp fx-enter mỗi khi vùng nội dung được vẽ lại, tắt sau khi chạy xong. */
  var timer = null;
  function play() {
    doc.body.classList.add('fx-enter');
    clearTimeout(timer);
    timer = setTimeout(function () { doc.body.classList.remove('fx-enter'); }, 1100);
  }
  g.addEventListener('hashchange', function () { setTimeout(play, 0); });
  doc.addEventListener('DOMContentLoaded', play);
  if (doc.readyState !== 'loading') play();
})(window);
