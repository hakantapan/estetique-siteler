// KVKK bilgilendirme popup'ı ve politika metinlerini sayfadan çıkmadan modalda açma.
// Çerez yazılmaz; yalnızca popup'ın görüldüğü bilgisi localStorage'da tutulur (Çerez Politikası'nda yazıyor).
(function () {
  var KEY = 'kvkk-bilgi-v1';
  if (window.self !== window.top) {           // modal içindeki politika sayfası: başlık/altbilgi gizlenir
    document.documentElement.classList.add('kvkk-framed');
    return;
  }

  function openModal(href, title) {
    if (typeof HTMLDialogElement !== 'function') { location.href = href; return; }
    var d = document.createElement('dialog');
    d.className = 'kvkk-modal';
    d.innerHTML = '<div class="kvkk-modal__bar"><strong></strong><button type="button" class="kvkk-modal__close" aria-label="Kapat">×</button></div><iframe></iframe>';
    d.querySelector('strong').textContent = title;
    d.querySelector('iframe').title = title;
    d.querySelector('iframe').src = href;
    d.querySelector('.kvkk-modal__close').onclick = function () { d.close(); };
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d);
    d.showModal();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-kvkk-modal]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    openModal(a.getAttribute('href'), a.getAttribute('data-kvkk-modal') || a.textContent.trim());
  });

  var seen = null;
  try { seen = localStorage.getItem(KEY); } catch (_) {}
  if (seen) return;
  var box = document.createElement('div');
  box.className = 'kvkk-pop';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', 'Kişisel veriler ve çerezler');
  box.innerHTML =
    '<p class="kvkk-pop__t">Kişisel verileriniz ve çerezler</p>' +
    '<p>Bu sitede reklam veya takip çerezi kullanılmaz. Kişisel verilerinizin nasıl işlendiğini ' +
    '<a href="kvkk.html" data-kvkk-modal="KVKK Aydınlatma Metni">Aydınlatma Metni</a>\'nde, tarayıcı depolamasını ' +
    '<a href="cerez-politikasi.html" data-kvkk-modal="Çerez Politikası">Çerez Politikası</a>\'nda bulabilirsiniz.</p>' +
    '<button type="button" class="kvkk-pop__ok">Anladım</button>';
  box.querySelector('.kvkk-pop__ok').onclick = function () {
    try { localStorage.setItem(KEY, new Date().toISOString()); } catch (_) {}
    box.remove();
  };
  document.body.appendChild(box);
})();
