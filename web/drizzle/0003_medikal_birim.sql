-- 0002'den önce tohumlanmış veritabanlarında Jehat'ın "Medikal Estetik" kategorisi birimsiz kaldı (seed.ts BIRIM ile aynı değer)
UPDATE `tedavi_kategori` SET `birim` = 'uygulama' WHERE `site` = 'jehat' AND `ad` = 'Medikal Estetik' AND `birim` IS NULL;
