ALTER TABLE `tedavi_kategori` ADD `birim` varchar(40);--> statement-breakpoint
CREATE INDEX `form_talep_site_olusturma` ON `form_talep` (`site`,`olusturma`);--> statement-breakpoint
CREATE INDEX `oturum_bitis` ON `oturum` (`bitis`);--> statement-breakpoint
CREATE INDEX `tedavi_site_sira` ON `tedavi` (`site`,`sira`);