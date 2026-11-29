"""Doktor sitelerinin hizmet detay sayfalarını üretir.

Kullanım:  python3 scripts/hizmet_sayfalari.py
Girdi:  scripts/hizmetler/<doktor>-*.json   (içerik; alanlar için mevcut dosyalara bakın)
Çıktı:  <doktor>-kizilkan/<slug>.html          (yerelde açılır; build_sites.py yayına kopyalar)

Nav, mobil menü, CTA, footer ve CSS doktorun index.html'inden alınır; index değişince yeniden çalıştırın.
Ayrıca index.html ve Hakkımda sayfasındaki menü/kart linklerini ilgili hizmet sayfasına bağlar (tekrar çalıştırmak zararsız).
"""
import glob, html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GUNCELLEME, GUNCELLEME_ISO = '30 Kasım 2026', '2026-11-30'

DOCS = {
    'jehat': dict(
        ad='Op. Dr. Jehat Kızılkan', unvan='Plastik, Rekonstrüktif ve Estetik Cerrahi Uzmanı',
        kurum='Central Hospital Kozyatağı', randevu='https://www.central.com.tr/doktorlar/jehat-kizilkan',
        tel='444 7 799', foto='img/dr-jehat-kizilkan-portre.webp', domain='opdrjehatkizilkan.com',
        talep='Konsültasyon talep et',
        # index'te adı menüdekinden farklı geçen linkler (footer, öne çıkanlar şeridi)
        takma={'Rinoplasti': 'burun-estetigi', 'Blefaroplasti': 'ust-goz-kapagi-estetigi',
               'Karın Germe': 'karin-germe', 'Anne Estetiği': 'anne-estetigi', 'Burun Estetiği': 'burun-estetigi'}),
    'betul': dict(
        ad='Uzm. Dr. Betül Kızılkan', unvan='Dermatoloji ve Medikal Estetik Uzmanı',
        kurum='Medicana Kadıköy Hastanesi', randevu='https://www.medicana.com.tr/hekim-detay/26712/betul-kizilkan',
        tel='444 6 334', foto='img/dr-betul-kizilkan.webp', domain='dermatologbetulkizilkan.com',
        talep='Muayene talep et',
        takma={'Cilt Kalitesi': 'cilt-kalitesi-mezoterapisi'}),
}

ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>'
CHEV = '<span class="chev"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6,9 12,15 18,9"/></svg></span>'

CSS = """
  /* ============================================================ HİZMET DETAY (scripts/hizmet_sayfalari.py) ============================================================ */
  html,body{overflow-x:clip} /* hidden, yan sütunun sticky davranışını bozar */
  .sh{padding:132px 32px 64px}
  .sh-in{position:relative;z-index:2;max-width:1180px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:64px;align-items:end}
  .crumb{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:13px;color:var(--muted);margin-bottom:30px}
  .crumb a{color:inherit;text-decoration:none;transition:color .15s}
  .crumb a:hover{color:var(--primary)}
  .crumb i{font-style:normal;opacity:.45}
  .crumb [aria-current]{color:var(--fg)}
  .sh h1{font-size:clamp(2.3rem,4.6vw,4rem)}
  .sh .sub{max-width:52ch}
  .sh-meta{margin-top:26px;font-family:'Geist Mono',monospace;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--subtle)}
  .kunye{background:rgba(255,255,255,.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid var(--border);border-radius:24px;padding:6px 26px;box-shadow:var(--shadow-lg)}
  .kunye-h{font-family:'Geist Mono',monospace;font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--primary);padding:20px 0 12px}
  .kunye dl div{display:flex;justify-content:space-between;align-items:baseline;gap:18px;padding:14px 0;border-top:1px solid var(--border)}
  .kunye dt{font-size:13.5px;color:var(--muted)}
  .kunye dd{font-size:15.5px;font-weight:600;letter-spacing:-.01em;text-align:right}
  .kunye-doc{display:flex;align-items:center;gap:12px;padding:16px 0 18px;border-top:1px solid var(--border)}
  .kunye-doc img{width:42px;height:42px;border-radius:50%;object-fit:cover;object-position:50% 6%;background:#E8E4DE;flex-shrink:0}
  .kunye-doc b{display:block;font-size:14px;font-weight:600}
  .kunye-doc span{display:block;font-size:12.5px;color:var(--muted);margin-top:1px}

  .sd{padding:80px 32px 72px;background:var(--bg)}
  .sd-in{max-width:1180px;margin:0 auto;display:grid;grid-template-columns:250px minmax(0,1fr);gap:80px;align-items:start}
  .sd-side{position:sticky;top:104px;display:grid;gap:30px}
  .toc-h{font-family:'Geist Mono',monospace;font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--primary);margin-bottom:14px}
  .toc{list-style:none;border-left:1px solid var(--border)}
  .toc a{display:block;margin-left:-1px;padding:7px 0 7px 16px;border-left:2px solid transparent;font-size:14px;color:var(--muted);text-decoration:none;transition:color .2s,border-color .2s}
  .toc a:hover{color:var(--fg)}
  .toc a.on{color:var(--fg);font-weight:500;border-left-color:var(--primary)}
  .dcard{background:#fff;border:1px solid var(--border);border-radius:22px;padding:8px 8px 16px;box-shadow:var(--shadow-md)}
  .dcard img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;object-position:50% 0;border-radius:16px;background:radial-gradient(120% 70% at 50% 100%,rgba(162,52,70,.16),transparent 70%),#EFEBE6}
  .dcard b{display:block;font-size:16px;font-weight:600;letter-spacing:-.01em;margin:14px 10px 0}
  .dcard small{display:block;font-size:12.5px;line-height:1.45;color:var(--muted);margin:3px 10px 14px}
  .dcard .btn-pill{display:flex;justify-content:center;margin:0 8px 8px;padding:11px 16px;font-size:13.5px}
  .dcard .tel{display:block;text-align:center;font-size:13px;color:var(--muted);text-decoration:none;margin-top:6px}
  .dcard .tel:hover{color:var(--primary)}

  .sd-main{min-width:0;max-width:740px}
  .sd-sec{scroll-margin-top:104px}
  .sd-sec+.sd-sec{margin-top:72px}
  .sd-sec h2{font-size:clamp(1.75rem,2.8vw,2.35rem);line-height:1.08;font-weight:600;letter-spacing:-.03em;margin-bottom:22px}
  .sd-sec h2 em{font-family:'Instrument Serif',serif;font-style:italic;font-weight:400;color:var(--primary);font-size:1.08em}
  .sd-sec>p{font-size:16.5px;line-height:1.78;color:rgba(34,35,41,.8)}
  .sd-sec>p+p{margin-top:16px}
  .sd-card{background:#fff;border:1px solid var(--border);border-radius:28px;padding:38px 40px 36px;box-shadow:var(--shadow-sm)}
  .checks{list-style:none;display:grid;gap:14px;margin-top:24px}
  .checks li{display:grid;grid-template-columns:24px minmax(0,1fr);gap:14px;font-size:16px;line-height:1.55}
  .checks li::before{content:'';width:22px;height:22px;margin-top:1px;border-radius:50%;background:var(--primary) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/12px no-repeat}
  .steps{list-style:none}
  .steps li{position:relative;display:grid;grid-template-columns:44px minmax(0,1fr);gap:20px;padding-bottom:30px}
  .steps li::before{content:'';position:absolute;left:21.5px;top:46px;bottom:2px;width:1px;background:linear-gradient(var(--pink),rgba(232,180,189,.25))}
  .steps li:last-child{padding-bottom:0}
  .steps li:last-child::before{display:none}
  .steps .n{width:44px;height:44px;border-radius:50%;border:1px solid var(--pink);background:#fff;display:grid;place-items:center;font-family:'Geist Mono',monospace;font-size:12.5px;color:var(--primary)}
  .steps h3{font-size:18px;font-weight:600;letter-spacing:-.015em;margin:10px 0 6px}
  .steps p{font-size:15.5px;line-height:1.72;color:rgba(34,35,41,.75)}
  .sd .acc summary{font-size:15.5px}
  .sd .answer{max-width:none;font-size:15px;line-height:1.7}
  .note{margin-top:44px;font-size:13px;line-height:1.6;color:var(--muted);padding:16px 18px;border:1px dashed var(--border-2);border-radius:12px}
  .author{margin-top:32px;padding-top:30px;border-top:1px solid var(--border);display:flex;align-items:center;gap:16px}
  .author img{width:58px;height:58px;border-radius:50%;object-fit:cover;object-position:50% 6%;background:#E8E4DE;flex-shrink:0}
  .author small{display:block;font-family:'Geist Mono',monospace;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--primary)}
  .author b{display:block;font-size:16px;font-weight:600;margin-top:4px}
  .author span{display:block;font-size:13px;color:var(--muted);margin-top:2px}

  .others{padding:80px 32px;background:var(--bg-bright);border-top:1px solid var(--border)}
  .others-in{max-width:1180px;margin:0 auto}
  .others-h{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;flex-wrap:wrap;margin-bottom:30px}
  .others h2{font-size:clamp(1.6rem,3vw,2.4rem);line-height:1.05;font-weight:600;letter-spacing:-.035em}
  .others h2 em{font-family:'Instrument Serif',serif;font-style:italic;font-weight:400;color:var(--primary);font-size:1.08em}
  .others-h a{font-size:14px;font-weight:600;color:var(--primary);text-decoration:none;white-space:nowrap}
  .others ul{list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:32px}
  .others li a{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:16px 0;border-top:1px solid var(--border);font-size:15px;color:var(--fg);text-decoration:none;transition:color .2s,padding .2s}
  .others li a:hover{color:var(--primary);padding-left:6px}
  .others li a svg{width:13px;height:13px;flex-shrink:0;opacity:.5}

  @media (max-width:1000px){
    .sh-in{grid-template-columns:1fr;gap:40px}
    .kunye{max-width:520px}
    .sd-in{grid-template-columns:1fr}
    .sd-side{display:none}
    .others ul{grid-template-columns:1fr 1fr}
  }
  @media (max-width:720px){
    .sh{padding:112px 20px 48px}
    .sd{padding:56px 16px}
    .others{padding:56px 16px}
    .sd-card{padding:28px 22px;border-radius:22px}
    .others ul{grid-template-columns:1fr}
  }
"""

SCRIPT = """<script>
function toggleMobileMenu(){
  var m=document.getElementById('mobileMenu'), btn=document.querySelector('.menu-toggle');
  var isOpen=m.classList.toggle('open');
  document.body.classList.toggle('menu-open',isOpen);
  if(btn) btn.setAttribute('aria-expanded',isOpen?'true':'false');
}
// İşlemler menüsü: dışarı tıklayınca, Esc'de ve bağlantıya tıklayınca kapan
(function(){
  var mm=document.querySelector('.mm'); if(!mm) return;
  document.addEventListener('click',function(e){ if(mm.open && !mm.contains(e.target)) mm.open=false; });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') mm.open=false; });
  mm.querySelectorAll('.mm-panel a').forEach(function(a){ a.addEventListener('click',function(){ mm.open=false; }); });
})();
// "Bu sayfada": okunan bölümü işaretle
(function(){
  if(!('IntersectionObserver' in window)) return;
  var links={}; document.querySelectorAll('.toc a').forEach(function(a){ links[a.hash.slice(1)]=a; });
  var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(!e.isIntersecting) return;
    for(var k in links) links[k].classList.remove('on'); links[e.target.id].classList.add('on'); }); },{rootMargin:'-25% 0px -65% 0px'});
  document.querySelectorAll('.sd-sec').forEach(function(s){ io.observe(s); });
})();
</script>"""


def esc(s): return html.escape(s, quote=False)
def attr(s): return html.escape(s, quote=True)


def em_title(t):
    """Site başlık dili: parantezli kısım ya da son kelime italik serif."""
    if ' (' in t:
        a, b = t.split(' (', 1)
        return f'{esc(a)} <em>({esc(b)}</em>'
    a, _, b = t.rpartition(' ')
    return f'{esc(a)} <em>{esc(b)}</em>' if a else esc(t)


def between(text, start, end, include_end=True):
    i = text.index(start)
    j = text.index(end, i) + (len(end) if include_end else 0)
    return text[i:j]


def local(fragment):
    """index.html'den alınan parçadaki sayfa içi linkler (#sss) bu sayfada index.html#sss olur."""
    fragment = fragment.replace('href="#hero"', 'href="index.html"')
    return re.sub(r'href="#([^"]+)"', r'href="index.html#\1"', fragment)


def parts_from_index(index):
    lines = index.split('\n')
    nav_i = next(i for i, l in enumerate(lines) if l.strip() == '<div class="nav">')
    hero_i = next(i for i, l in enumerate(lines) if '<div class="hero-container">' in l)
    mob = between(index, '<div class="mobile-menu" id="mobileMenu">', '\n</div>\n')
    return dict(
        css=between(index, '<style>', '</style>', False)[len('<style>'):],
        icon=re.search(r'<link rel="icon"[^>]*>', index).group(0),
        nav=local('\n'.join(lines[nav_i:hero_i]).strip()),
        cta=local(between(index, '<section class="cta"', '</section>')),
        footer=local(between(index, '<footer class="footer"', '</footer>')),
        mobile=local(mob),
    )


def link_services(path, services, takma, prefix=''):
    """Menü/kart/footer linklerini (#hizmetler, #iletisim) hizmet sayfasına çevirir."""
    s = open(path, encoding='utf-8').read()
    names = {x['name']: x['slug'] for x in services} | takma
    for name, slug in names.items():
        s = re.sub(r'href="(?:[^"#]*?)#(?:hizmetler|iletisim)"([^>]*)>((?:<span>|<i>\d+</i><b>)?)' + re.escape(name) + r'(?=[ <])',
                   lambda m: f'href="{prefix}{slug}.html"{m.group(1)}>{m.group(2)}{name}', s)
    open(path, 'w', encoding='utf-8').write(s)


def page(doc, d, svc, services, p):
    url = f'https://{d["domain"]}/{svc["slug"]}.html'
    title = f'{svc["baslik"]} | {d["ad"]}'
    siblings = [x for x in services if x['kategori'] == svc['kategori'] and x['slug'] != svc['slug']]
    secs = [('hakkinda', 'İşlem hakkında'), ('kimlere', 'Kimlere uygun?'), ('surec', 'Süreç nasıl işler?'),
            ('iyilesme', 'İyileşme ve sonrası'), ('sss', 'Sık sorulan sorular')]
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'MedicalWebPage', 'name': title, 'url': url, 'description': svc['aciklama'], 'inLanguage': 'tr',
         'lastReviewed': GUNCELLEME_ISO, 'about': {'@type': 'MedicalProcedure', 'name': svc['baslik']},
         'author': {'@type': 'Physician', 'name': d['ad'], 'url': f'https://{d["domain"]}/'}},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Ana sayfa', 'item': f'https://{d["domain"]}/'},
            {'@type': 'ListItem', 'position': 2, 'name': svc['kategori'], 'item': f'https://{d["domain"]}/#hizmetler'},
            {'@type': 'ListItem', 'position': 3, 'name': svc['name'], 'item': url}]},
        {'@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in svc['sss']]},
    ]}
    paras = lambda xs: ''.join(f'<p>{esc(x)}</p>' for x in xs)
    return f'''<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{esc(title)}</title>
<meta name="description" content="{attr(svc['aciklama'])}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:title" content="{attr(title)}">
<meta property="og:description" content="{attr(svc['aciklama'])}">
<meta property="og:url" content="{url}">
{p['icon']}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;600;700&family=Geist+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<style>{p['css']}{CSS}</style>
</head>
<body>

{p['nav']}

<!-- =========== HİZMET HERO =========== -->
<header class="hero sh">
  <div class="basefade"></div>
  <div class="grid-bg"></div>
  <div class="glow"></div>
  <div class="sh-in">
    <div>
      <nav class="crumb" aria-label="Sayfa yolu"><a href="index.html">Ana sayfa</a><i aria-hidden="true">/</i><a href="index.html#hizmetler">{esc(svc['kategori'])}</a><i aria-hidden="true">/</i><span aria-current="page">{esc(svc['name'])}</span></nav>
      <h1>{em_title(svc['baslik'])}</h1>
      <p class="sub">{esc(svc['ozet'])}</p>
      <div class="ctas">
        <a href="index.html#iletisim" class="btn btn--primary">{d['talep']} →</a>
        <a href="{d['randevu']}" target="_blank" rel="noopener" class="btn btn--ghost">Randevu al</a>
      </div>
      <p class="sh-meta">Son güncelleme: {GUNCELLEME} · {esc(d['ad'])}</p>
    </div>
    <aside class="kunye" aria-label="Kısaca">
      <div class="kunye-h">Kısaca</div>
      <dl>{''.join(f'<div><dt>{esc(k)}</dt><dd>{esc(v)}</dd></div>' for k, v in svc['kunye'])}</dl>
      <div class="kunye-doc"><img src="{d['foto']}" alt="" loading="lazy" decoding="async"><div><b>{esc(d['ad'])}</b><span>{esc(d['kurum'])}</span></div></div>
    </aside>
  </div>
</header>

<!-- =========== İÇERİK =========== -->
<div class="sd">
  <div class="sd-in">
    <aside class="sd-side">
      <nav aria-label="Bu sayfada"><p class="toc-h">Bu sayfada</p><ol class="toc">{''.join(f'<li><a href="#{i}">{t}</a></li>' for i, t in secs)}</ol></nav>
      <div class="dcard">
        <img src="{d['foto']}" alt="{attr(d['ad'])}" loading="lazy" decoding="async">
        <b>{esc(d['ad'])}</b><small>{esc(d['unvan'])} · {esc(d['kurum'])}</small>
        <a href="{d['randevu']}" target="_blank" rel="noopener" class="btn-pill btn-pill--fill">Randevu al →</a>
        <a href="index.html#iletisim" class="btn-pill btn-pill--line">{d['talep']}</a>
        <a href="tel:{d['tel'].replace(' ', '')}" class="tel">{d['tel']}</a>
      </div>
    </aside>
    <article class="sd-main">
      <section class="sd-sec" id="hakkinda"><h2>İşlem <em>hakkında</em></h2>{paras(svc['hakkinda'])}</section>
      <section class="sd-sec sd-card" id="kimlere"><h2>Kimlere <em>uygun?</em></h2><p>{esc(svc['uygun_giris'])}</p><ul class="checks">{''.join(f'<li>{esc(x)}</li>' for x in svc['uygun'])}</ul></section>
      <section class="sd-sec" id="surec"><h2>Süreç nasıl <em>işler?</em></h2><ol class="steps">{''.join(f'<li><span class="n">{n:02d}</span><div><h3>{esc(t)}</h3><p>{esc(x)}</p></div></li>' for n, (t, x) in enumerate(svc['surec'], 1))}</ol></section>
      <section class="sd-sec" id="iyilesme"><h2>İyileşme ve <em>sonrası</em></h2>{paras(svc['iyilesme'])}</section>
      <section class="sd-sec" id="sss"><h2>Sık sorulan <em>sorular</em></h2><div class="acc">{''.join(f'<details><summary><span>{esc(q)}</span>{CHEV}</summary><div class="answer">{esc(a)}</div></details>' for q, a in svc['sss'])}</div></section>
      <p class="note">Bu sayfadaki süreler ve bilgiler genel bilgilendirme amaçlıdır; kişiden kişiye değişebilir. Size uygun tedavi muayene sonrası belirlenir.</p>
      <div class="author"><img src="{d['foto']}" alt="" loading="lazy" decoding="async"><div><small>Bu içerik hakkında</small><b>{esc(d['ad'])}</b><span>{esc(d['unvan'])} · Son güncelleme: {GUNCELLEME}</span></div></div>
    </article>
  </div>
</div>

<!-- =========== DİĞER İŞLEMLER =========== -->
<section class="others">
  <div class="others-in">
    <div class="others-h"><h2>Bu başlıktaki <em>diğer işlemler</em></h2><a href="index.html#hizmetler">Tüm işlemler →</a></div>
    <ul>{''.join(f'<li><a href="{x["slug"]}.html"><span>{esc(x["name"])}</span>{ARROW}</a></li>' for x in siblings)}</ul>
  </div>
</section>

{p['cta']}

{p['footer']}

{p['mobile']}

{SCRIPT}
</body>
</html>
'''


def main():
    for doc, d in DOCS.items():
        folder = os.path.join(ROOT, f'{doc}-kizilkan')
        services = [x for f in sorted(glob.glob(os.path.join(ROOT, 'scripts', 'hizmetler', f'{doc}-*.json')))
                    for x in json.load(open(f, encoding='utf-8'))]
        if not services:
            continue
        slugs = [x['slug'] for x in services]
        assert len(slugs) == len(set(slugs)), f'{doc}: tekrar eden slug'
        index_path = os.path.join(folder, 'index.html')
        link_services(index_path, services, d['takma'])
        link_services(os.path.join(ROOT, f'doktor-{doc}-kizilkan.html'), services, d['takma'], prefix=f'{doc}-kizilkan/')
        p = parts_from_index(open(index_path, encoding='utf-8').read())
        for svc in services:
            open(os.path.join(folder, f'{svc["slug"]}.html'), 'w', encoding='utf-8').write(page(doc, d, svc, services, p))
        print(f'{doc}: {len(services)} hizmet sayfası')


if __name__ == '__main__':
    main()
