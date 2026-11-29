CREATE TABLE `blog_kategori` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`ad` varchar(160) NOT NULL,
	`slug` varchar(160) NOT NULL,
	CONSTRAINT `blog_kategori_id` PRIMARY KEY(`id`),
	CONSTRAINT `blog_kategori_site_slug` UNIQUE(`site`,`slug`)
);
--> statement-breakpoint
CREATE TABLE `blog_yazi` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`baslik` varchar(200) NOT NULL,
	`slug` varchar(200) NOT NULL,
	`ozet` text,
	`govde` mediumtext NOT NULL,
	`kapak` varchar(500),
	`kategori_id` int,
	`yazar` varchar(160),
	`durum` enum('taslak','yayinda') NOT NULL DEFAULT 'taslak',
	`yayin_tarihi` timestamp DEFAULT null,
	`seo_baslik` varchar(200),
	`seo_aciklama` varchar(400),
	CONSTRAINT `blog_yazi_id` PRIMARY KEY(`id`),
	CONSTRAINT `blog_yazi_site_slug` UNIQUE(`site`,`slug`)
);
--> statement-breakpoint
CREATE TABLE `form_talep` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`ad` varchar(160) NOT NULL,
	`telefon` varchar(40) NOT NULL,
	`eposta` varchar(255),
	`islem` varchar(200),
	`mesaj` text,
	`kvkk_onay` boolean NOT NULL,
	`okundu` boolean NOT NULL DEFAULT false,
	`olusturma` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `form_talep_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `giris_deneme` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eposta` varchar(255) NOT NULL,
	`zaman` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `giris_deneme_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `konu` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`soru` varchar(500) NOT NULL,
	`cevap` text NOT NULL,
	`sira` int NOT NULL DEFAULT 0,
	CONSTRAINT `konu_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kullanici` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eposta` varchar(255) NOT NULL,
	`parola_hash` varchar(255) NOT NULL,
	`rol` enum('yonetici','editor') NOT NULL DEFAULT 'editor',
	CONSTRAINT `kullanici_id` PRIMARY KEY(`id`),
	CONSTRAINT `kullanici_eposta` UNIQUE(`eposta`)
);
--> statement-breakpoint
CREATE TABLE `kullanici_site` (
	`kullanici_id` int NOT NULL,
	`site` varchar(16) NOT NULL,
	CONSTRAINT `kullanici_site_kullanici_id_site_pk` PRIMARY KEY(`kullanici_id`,`site`)
);
--> statement-breakpoint
CREATE TABLE `medya` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`dosya` varchar(255) NOT NULL,
	`ad` varchar(255) NOT NULL,
	`mime` varchar(100) NOT NULL,
	`boyut` int NOT NULL,
	`genislik` int,
	`yukseklik` int,
	`alt` varchar(300),
	`olusturma` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `medya_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `oturum` (
	`id` varchar(64) NOT NULL,
	`kullanici_id` int NOT NULL,
	`bitis` timestamp NOT NULL,
	CONSTRAINT `oturum_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ozgecmis` (
	`site` varchar(16) NOT NULL,
	`veri` json NOT NULL,
	CONSTRAINT `ozgecmis_site` PRIMARY KEY(`site`)
);
--> statement-breakpoint
CREATE TABLE `site_ayar` (
	`site` varchar(16) NOT NULL,
	`veri` json NOT NULL,
	CONSTRAINT `site_ayar_site` PRIMARY KEY(`site`)
);
--> statement-breakpoint
CREATE TABLE `sss` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`soru` varchar(500) NOT NULL,
	`cevap` text NOT NULL,
	`sira` int NOT NULL DEFAULT 0,
	CONSTRAINT `sss_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tedavi` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`kategori_id` int NOT NULL,
	`ad` varchar(160) NOT NULL,
	`slug` varchar(160) NOT NULL,
	`sira` int NOT NULL DEFAULT 0,
	`one_cikar` boolean NOT NULL DEFAULT false,
	`kisa_aciklama` text,
	`kapak` varchar(500),
	`seo_baslik` varchar(200),
	`seo_aciklama` varchar(400),
	`yayinda` boolean NOT NULL DEFAULT true,
	`detay` json,
	`detay_yayinda` boolean NOT NULL DEFAULT false,
	CONSTRAINT `tedavi_id` PRIMARY KEY(`id`),
	CONSTRAINT `tedavi_site_slug` UNIQUE(`site`,`slug`)
);
--> statement-breakpoint
CREATE TABLE `tedavi_kategori` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`ad` varchar(160) NOT NULL,
	`aciklama` text,
	`renk` enum('koyu','bordo','acik') NOT NULL,
	`cizim` varchar(40),
	`genis` boolean NOT NULL DEFAULT false,
	`sira` int NOT NULL DEFAULT 0,
	CONSTRAINT `tedavi_kategori_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `video` (
	`id` int AUTO_INCREMENT NOT NULL,
	`site` varchar(16) NOT NULL,
	`url` varchar(500) NOT NULL,
	`baslik` varchar(200) NOT NULL,
	`kapak` varchar(500),
	`sira` int NOT NULL DEFAULT 0,
	CONSTRAINT `video_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `blog_yazi` ADD CONSTRAINT `blog_yazi_kategori_id_blog_kategori_id_fk` FOREIGN KEY (`kategori_id`) REFERENCES `blog_kategori`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `kullanici_site` ADD CONSTRAINT `kullanici_site_kullanici_id_kullanici_id_fk` FOREIGN KEY (`kullanici_id`) REFERENCES `kullanici`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `oturum` ADD CONSTRAINT `oturum_kullanici_id_kullanici_id_fk` FOREIGN KEY (`kullanici_id`) REFERENCES `kullanici`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tedavi` ADD CONSTRAINT `tedavi_kategori_id_tedavi_kategori_id_fk` FOREIGN KEY (`kategori_id`) REFERENCES `tedavi_kategori`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `giris_deneme_eposta_zaman` ON `giris_deneme` (`eposta`,`zaman`);