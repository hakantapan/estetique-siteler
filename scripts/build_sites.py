"""Projeyi 3 alan adı için 3 ayrı statik siteye böler, KVKK sayfalarını ve güvenlik ayarlarını ekler.

Kullanım:  python3 scripts/build_sites.py          -> build/<site>/ klasörleri
           python3 scripts/build_sites.py --zip    -> ayrıca ~/Downloads/<alanadi>_<tarih>.zip
Kaynak HTML dosyalarına dokunmaz; tüm değişiklikler build/ çıktısında yapılır.
"""
import datetime, os, re, shutil, subprocess, sys
from string import Template

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PARTS = os.path.join(ROOT, 'scripts', 'site-parts')
OUT = os.path.join(ROOT, 'build')
UPDATED = '29.10.2026'

def eksik(label):  # bilinmeyen bilgi: sayfada sarı işaretli görünür, yayından önce doldurulmalı
    return f'<mark class="eksik">[{label}]</mark>'

FONTS = 'Google Fonts (Google LLC)'
SITES = {
    'scarlet': dict(
        domain='scarletklinik.com', name='Scarlet Klinik', maintenance=True,
        controller=eksik('Scarlet Klinik ticari unvanı'), address=eksik('Scarlet Klinik açık adresi'),
        email=eksik('KVKK başvuru e-posta adresi'), hospital=None,
        third_parties=f'{FONTS}, Unsplash (görseller) ve i.pravatar.cc (görseller)'),
    'jehat': dict(
        domain='opdrjehatkizilkan.com', name='Op. Dr. Jehat Kızılkan', maintenance=False,
        controller='Op. Dr. Jehat Kızılkan', address='Central Hospital Kozyatağı, Kozyatağı, Kadıköy / İstanbul',
        email='info@opdrjehatkizilkan.com', hospital='Central Hospital Kozyatağı',
        third_parties=f'{FONTS}, jsDelivr (telefon alanı bileşeni) ve i.pravatar.cc (görseller)'),
    'betul': dict(
        domain='dermatologbetulkizilkan.com', name='Uzm. Dr. Betül Kızılkan', maintenance=False,
        controller='Uzm. Dr. Betül Kızılkan', address='Medicana Kadıköy Hastanesi, Kadıköy / İstanbul',
        email='info@dermatologbetulkizilkan.com', hospital='Medicana Kadıköy Hastanesi',
        third_parties=f'{FONTS}, jsDelivr (telefon alanı bileşeni) ve i.pravatar.cc (görseller)'),
}
POLICIES = [('kvkk', 'KVKK Aydınlatma Metni'), ('acik-riza', 'Açık Rıza Metni'),
            ('gizlilik', 'Gizlilik Politikası'), ('cerez-politikasi', 'Çerez Politikası')]
MAINTENANCE = """
# --- BAKIM MODU: siteyi yayına açmak için bu bloğu silin ---
ErrorDocument 503 /bakim.html
RewriteCond %{REQUEST_URI} !^/(bakim\\.html|kvkk\\.html|acik-riza\\.html|gizlilik\\.html|cerez-politikasi\\.html|assets/|img/|\\.well-known/)
RewriteRule ^ - [R=503,L]
# --- BAKIM MODU SONU ---
"""

def read(path): return open(path, encoding='utf-8').read()
def part(name): return read(os.path.join(PARTS, name))
def write(site, rel, text):
    path = os.path.join(OUT, site, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf-8').write(text)

def sub_all(s, old, new):
    assert old in s, f'bulunamadı: {old[:70]}'
    return s.replace(old, new)

def kvkk_page(html):
    """Ana sayfalara popup'ı, footer politika linklerini ve form onaylarını ekler."""
    html = sub_all(html, '</head>', '<link rel="stylesheet" href="assets/kvkk.css">\n</head>')
    html = sub_all(html, '</body>', '<script src="assets/kvkk.js" defer></script>\n</body>')
    for label, page in [('KVKK', 'kvkk'), ('Gizlilik Politikası', 'gizlilik'), ('Çerez Politikası', 'cerez-politikasi')]:
        title = dict(POLICIES)[page]
        html = html.replace(f'<a href="#">{label}</a>', f'<a href="{page}.html" data-kvkk-modal="{title}">{label}</a>')
    html = html.replace(
        '<input type="checkbox" id="kvkk" required><label for="kvkk">Bilgilerimin <a href="#kvkk">KVKK Aydınlatma Metni</a> kapsamında işlenmesini onaylıyorum.</label>',
        '<input type="checkbox" id="kvkk" required><label for="kvkk"><a href="kvkk.html" data-kvkk-modal="KVKK Aydınlatma Metni">KVKK Aydınlatma Metni</a>\'ni okudum ve anladım.</label></div>\n'
        '      <div class="consent"><input type="checkbox" id="kvkk-riza" required><label for="kvkk-riza">Paylaştığım sağlık bilgilerimin ön değerlendirme amacıyla işlenmesine <a href="acik-riza.html" data-kvkk-modal="Açık Rıza Metni">Açık Rıza Metni</a> kapsamında açık rıza veriyorum.</label>')
    html = html.replace(
        'Tüm bilgileriniz <strong>KVKK ve GDPR</strong> standartlarında. 3. taraflarla paylaşılmaz.',
        'Bilgileriniz <strong>KVKK</strong> kapsamında yalnızca talebinizi yanıtlamak için işlenir ve pazarlama amacıyla üçüncü kişilerle paylaşılmaz. Ayrıntılar <a href="kvkk.html" data-kvkk-modal="KVKK Aydınlatma Metni">Aydınlatma Metni</a>\'nde.')
    return html

def build():
    shutil.rmtree(OUT, ignore_errors=True)
    doms = {k: v['domain'] for k, v in SITES.items()}

    # Scarlet: ana sayfa + Hakkımızda; doktor kartları doktorların kendi sitelerine gider
    home = read(os.path.join(ROOT, 'index.html'))
    for doc in ('jehat', 'betul'):
        home = sub_all(home, f'href="doktor-{doc}-kizilkan.html"', f'href="https://{doms[doc]}/hakkimda.html"')
    write('scarlet', 'index.html', kvkk_page(home))
    write('scarlet', 'hakkimizda.html', kvkk_page(read(os.path.join(ROOT, 'hakkimizda.html'))))
    used = set(re.findall(r'(?:src|href|content)="(img/[^"]+)"', read(os.path.join(ROOT, 'index.html')) + read(os.path.join(ROOT, 'hakkimizda.html'))))
    for f in used:
        os.makedirs(os.path.dirname(os.path.join(OUT, 'scarlet', f)), exist_ok=True)
        shutil.copy2(os.path.join(ROOT, f), os.path.join(OUT, 'scarlet', f))
    write('scarlet', 'bakim.html', Template(part('bakim.html')).substitute(jehat_domain=doms['jehat'], betul_domain=doms['betul']))

    # Doktorlar: klasör kökü site kökü olur, doktor-*.html -> hakkimda.html
    for doc in ('jehat', 'betul'):
        folder, about = f'{doc}-kizilkan', f'doktor-{doc}-kizilkan.html'
        shutil.copytree(os.path.join(ROOT, folder, 'img'), os.path.join(OUT, doc, 'img'), ignore=shutil.ignore_patterns('.DS_Store'))
        # index.html + hizmet sayfaları (scripts/hizmet_sayfalari.py üretir)
        for page in sorted(f for f in os.listdir(os.path.join(ROOT, folder)) if f.endswith('.html')):
            html = read(os.path.join(ROOT, folder, page)).replace(f'href="../{about}', 'href="hakkimda.html')
            write(doc, page, kvkk_page(html))
        a = read(os.path.join(ROOT, about)).replace(f'href="{about}', 'href="hakkimda.html')
        a = a.replace(f'href="{folder}/#', 'href="index.html#').replace(f'href="{folder}/"', 'href="index.html"').replace(f'href="{folder}/', 'href="')
        write(doc, 'hakkimda.html', kvkk_page(a))

    # Her siteye: KVKK sayfaları, popup dosyaları, .htaccess
    for key, s in SITES.items():
        hospital_note = (f'<p>{s["hospital"]} bünyesinde aldığınız muayene ve tedavi hizmetlerine ilişkin kişisel verileriniz, ilgili hastane tarafından hastanenin kendi aydınlatma metni kapsamında işlenir. Bu metin yalnızca bu internet sitesi ve sitedeki iletişim kanalları için geçerlidir.</p>'
                         if s['hospital'] else '')
        hospital_transfer = f'; randevu talebiniz doğrultusunda {s["hospital"]}\'a, randevunuzun oluşturulması amacıyla' if s['hospital'] else ''
        vars_ = dict(s, hospital_note=hospital_note, hospital_transfer=hospital_transfer, updated=UPDATED)
        for slug, title in POLICIES:
            body = Template(part(f'{slug}.html')).substitute(vars_)
            write(key, f'{slug}.html', Template(part('policy-layout.html')).substitute(vars_, title=title, body=body))
        for f in ('kvkk.css', 'kvkk.js'):
            write(key, f'assets/{f}', part(f))
        write(key, '.htaccess', Template(part('htaccess.txt')).safe_substitute(maintenance=MAINTENANCE if s['maintenance'] else ''))

    # Kontrol: yerel referanslar o sitenin içinde mi, eksik bilgi var mı
    bad, missing = [], {}
    for key in SITES:
        root = os.path.join(OUT, key)
        for page in sorted(p for p in os.listdir(root) if p.endswith('.html')):
            html = read(os.path.join(root, page))
            for ref in re.findall(r'(?:src|href)="([^"?]+)', html):
                if re.match(r'(https?:|mailto:|tel:|data:|//|javascript:|#)', ref): continue
                target = ref.split('#')[0].lstrip('/') or page
                if not os.path.exists(os.path.join(root, target)): bad.append((key, page, ref))
            for m in re.findall(r'<mark class="eksik">\[([^\]]+)\]', html):
                missing.setdefault(key, set()).add(m)
    print('kırık yerel referans:', bad or 'yok')
    for key in SITES:
        print(f'{SITES[key]["domain"]:30} {len(os.listdir(os.path.join(OUT, key)))} öğe | eksik bilgi: {sorted(missing.get(key, [])) or "yok"}')
    return bad

def zips():
    stamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
    for key, s in SITES.items():
        z = os.path.expanduser(f'~/Downloads/{s["domain"]}_{stamp}.zip')
        subprocess.run(['zip', '-rqX', z, '.', '-x', '*.DS_Store'], cwd=os.path.join(OUT, key), check=True)
        print('zip:', z)

if __name__ == '__main__':
    if build():
        sys.exit(1)
    if '--zip' in sys.argv:
        zips()
