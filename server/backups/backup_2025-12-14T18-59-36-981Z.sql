/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19  Distrib 10.11.13-MariaDB, for debian-linux-gnu (x86_64)
--
-- Host: localhost    Database: tur_yemek_sistemi
-- ------------------------------------------------------
-- Server version	10.11.13-MariaDB-0ubuntu0.24.04.1

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `admins`
--

DROP TABLE IF EXISTS `admins`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `admins` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `name` varchar(150) NOT NULL,
  `email` varchar(150) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `role_id` int(10) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  KEY `role_id` (`role_id`),
  CONSTRAINT `admins_ibfk_1` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `admins`
--

LOCK TABLES `admins` WRITE;
/*!40000 ALTER TABLE `admins` DISABLE KEYS */;
INSERT INTO `admins` VALUES
(1,'admin','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','Halil İbrahim Küçükarslan','admin@tursistemi.com',1,'2025-12-07 19:14:15','2025-12-14 13:25:24',1);
/*!40000 ALTER TABLE `admins` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `email_logs`
--

DROP TABLE IF EXISTS `email_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `to_email` varchar(255) NOT NULL,
  `to_name` varchar(255) DEFAULT NULL,
  `subject` varchar(255) NOT NULL,
  `template_name` varchar(100) DEFAULT NULL,
  `status` enum('sent','failed','pending') DEFAULT 'pending',
  `error_message` text DEFAULT NULL,
  `sent_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `email_logs`
--

LOCK TABLES `email_logs` WRITE;
/*!40000 ALTER TABLE `email_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `email_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `email_settings`
--

DROP TABLE IF EXISTS `email_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_settings` (
  `id` int(11) NOT NULL DEFAULT 1,
  `smtp_host` varchar(255) DEFAULT 'smtp.gmail.com',
  `smtp_port` int(11) DEFAULT 587,
  `smtp_secure` tinyint(1) DEFAULT 0,
  `smtp_user` varchar(255) DEFAULT NULL,
  `smtp_pass` varchar(255) DEFAULT NULL,
  `from_email` varchar(255) DEFAULT NULL,
  `from_name` varchar(255) DEFAULT 'AVUSTUR',
  `enabled` tinyint(1) DEFAULT 0,
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `email_settings`
--

LOCK TABLES `email_settings` WRITE;
/*!40000 ALTER TABLE `email_settings` DISABLE KEYS */;
INSERT INTO `email_settings` VALUES
(1,'smtp.gmail.com',587,0,NULL,NULL,NULL,'AVUSTUR',0,'2025-12-14 10:55:14');
/*!40000 ALTER TABLE `email_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `email_templates`
--

DROP TABLE IF EXISTS `email_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_templates` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `subject` varchar(255) NOT NULL,
  `body` text NOT NULL,
  `variables` text DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `email_templates`
--

LOCK TABLES `email_templates` WRITE;
/*!40000 ALTER TABLE `email_templates` DISABLE KEYS */;
INSERT INTO `email_templates` VALUES
(1,'tour_reminder','Tur Hatırlatması: {{tour_name}}','<h2>Sayın {{participant_name}},</h2><p>{{tour_name}} turuna katılımınız için teşekkür ederiz.</p><p>Tur başlangıç tarihi: {{start_date}}</p><p>Lütfen yemek seçimlerinizi yapmayı unutmayın.</p>','tour_name,participant_name,start_date',1,'2025-12-14 10:55:14','2025-12-14 10:55:14'),
(2,'selection_reminder','Yemek Seçimi Hatırlatması','<h2>Sayın {{participant_name}},</h2><p>{{tour_name}} turu için henüz yemek seçimlerinizi tamamlamadınız.</p><p>Lütfen sisteme giriş yaparak seçimlerinizi yapınız.</p>','tour_name,participant_name',1,'2025-12-14 10:55:14','2025-12-14 10:55:14'),
(3,'welcome','AVUSTUR\'a Hoş Geldiniz!','<h2>Hoş Geldiniz {{participant_name}}!</h2><p>AVUSTUR Tur Yemek Sistemine kaydınız başarıyla tamamlandı.</p><p>Kullanıcı adınız: {{username}}</p><p>Sisteme giriş yaparak turlarınızı ve yemek seçimlerinizi yönetebilirsiniz.</p>','participant_name,username',1,'2025-12-14 10:55:14','2025-12-14 10:55:14');
/*!40000 ALTER TABLE `email_templates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `food_library`
--

DROP TABLE IF EXISTS `food_library`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `food_library` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(200) NOT NULL,
  `price` decimal(10,2) DEFAULT 0.00,
  `image` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `ingredients` text DEFAULT NULL,
  `allergens` varchar(255) DEFAULT NULL,
  `is_vegetarian` tinyint(1) DEFAULT 0,
  `is_vegan` tinyint(1) DEFAULT 0,
  `is_gluten_free` tinyint(1) DEFAULT 0,
  `category` varchar(100) DEFAULT 'Genel',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `food_library`
--

LOCK TABLES `food_library` WRITE;
/*!40000 ALTER TABLE `food_library` DISABLE KEYS */;
INSERT INTO `food_library` VALUES
(1,'Mercimek Corbasi',45.00,NULL,'Geleneksel Turk mercimek corbasi','Kirmizi mercimek, sogan, havuc, patates, domates salcasi',NULL,1,0,0,'Corbalar','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(2,'Ezogelin Corbasi',45.00,NULL,'Bulgurlu mercimek corbasi','Mercimek, bulgur, sogan, nane, biber salcasi',NULL,1,0,0,'Corbalar','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(3,'Izgara Kofte',120.00,NULL,'El yapimi izgara kofte','Dana kiyma, sogan, maydanoz, baharat',NULL,0,0,0,'Ana Yemekler','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(4,'Adana Kebap',150.00,NULL,'Acili el yapimi kebap','Kuzu kiyma, aci biber, baharat',NULL,0,0,0,'Ana Yemekler','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(5,'Karisik Izgara',200.00,NULL,'Cesitli etlerden ozel tabak','Kofte, tavuk, kuzu pirzola',NULL,0,0,0,'Ana Yemekler','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(6,'Humus',55.00,NULL,'Geleneksel nohut ezmesi','Nohut, tahin, zeytinyagi, limon',NULL,1,0,0,'Mezeler','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(7,'Babaganus',55.00,NULL,'Kozlenmis patlican ezmesi','Patlican, tahin, sarimsak, limon',NULL,1,0,0,'Mezeler','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(8,'Kunefe',85.00,NULL,'Antep usulu kadayifli tatli','Kadayif, peynir, serbet, antep fistigi',NULL,1,0,0,'Tatlilar','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(9,'Sutlac',45.00,NULL,'Firinlanmis pirinc tatlisi','Pirinc, sut, seker, tarçin',NULL,1,0,0,'Tatlilar','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(10,'Ayran',15.00,NULL,'Yogurt icecegi','Yogurt, su, tuz',NULL,1,0,0,'Icecekler','2025-12-07 21:30:10','2025-12-07 21:30:10'),
(11,'Salgam',15.00,NULL,'Geleneksel salgam suyu','Salgam, havuc, tuz',NULL,1,0,0,'Icecekler','2025-12-07 21:30:10','2025-12-07 21:30:10');
/*!40000 ALTER TABLE `food_library` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `menu_categories`
--

DROP TABLE IF EXISTS `menu_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `menu_categories` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `restaurant_id` int(10) unsigned NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `sort_order` int(11) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `restaurant_id` (`restaurant_id`),
  CONSTRAINT `menu_categories_ibfk_1` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `menu_categories`
--

LOCK TABLES `menu_categories` WRITE;
/*!40000 ALTER TABLE `menu_categories` DISABLE KEYS */;
INSERT INTO `menu_categories` VALUES
(1,1,'Başlangıçlar','Meze ve aperatifler',1,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(2,1,'Ana Yemekler','Izgara ve fırın yemekleri',2,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(3,1,'Tatlılar','Geleneksel tatlılar',3,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(4,1,'İçecekler','Sıcak ve soğuk içecekler',4,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(5,4,'Başlangıçlar','',0,1,'2025-12-07 19:24:52','2025-12-07 19:24:52'),
(6,1,'Test Kategori',NULL,0,1,'2025-12-07 20:11:23','2025-12-07 20:11:23'),
(7,3,'Başlangıçlar',NULL,0,1,'2025-12-07 20:14:35','2025-12-07 20:14:35'),
(8,6,'IZGARA ÇEŞİTLERİ',NULL,0,1,'2025-12-10 17:14:19','2025-12-10 17:15:06'),
(9,6,'FIRIN ÇEŞİTLERİ',NULL,0,1,'2025-12-10 17:14:29','2025-12-10 17:15:17'),
(10,6,'BAŞLANGIÇLAR','Dilediğiniz ürünleri dilediğiniz kadar seçiniz',0,1,'2025-12-10 17:21:51','2025-12-10 17:23:34'),
(11,6,'İÇEÇEKLER',NULL,0,1,'2025-12-10 17:34:21','2025-12-10 17:34:21'),
(12,6,'TATLILAR',NULL,0,1,'2025-12-10 17:36:19','2025-12-10 17:36:19'),
(13,7,'ANA YEMEK',NULL,0,1,'2025-12-10 18:28:14','2025-12-10 18:29:30'),
(14,7,'İÇEÇEKLER',NULL,0,1,'2025-12-10 18:32:14','2025-12-10 18:35:50'),
(15,8,'BAŞLANGIÇLAR',NULL,0,1,'2025-12-10 18:40:17','2025-12-10 18:40:17'),
(16,8,'ANA YEMEK',NULL,0,1,'2025-12-10 18:41:18','2025-12-10 18:41:18'),
(17,8,'İÇECEKLER',NULL,0,1,'2025-12-10 18:44:27','2025-12-10 18:44:27'),
(18,9,'BAŞLANGIÇLAR',NULL,0,1,'2025-12-10 18:48:06','2025-12-10 18:48:06'),
(19,9,'KEBAPLAR',NULL,0,1,'2025-12-10 18:49:32','2025-12-10 18:49:32'),
(20,9,'PİDELER',NULL,0,1,'2025-12-10 18:51:08','2025-12-10 18:51:08'),
(21,9,'İÇECEKLER',NULL,0,1,'2025-12-10 18:52:02','2025-12-10 18:52:02'),
(22,10,'ANA YEMEKLER',NULL,0,1,'2025-12-10 18:54:38','2025-12-10 18:54:38'),
(23,11,'BAŞLANGIÇLAR',NULL,0,1,'2025-12-10 18:57:29','2025-12-10 18:57:29'),
(24,11,'KEBAP ÇEŞİTLERİ',NULL,0,1,'2025-12-10 18:58:52','2025-12-10 18:58:52'),
(25,11,'PİDE ÇEŞİTLERİ',NULL,0,1,'2025-12-10 19:02:22','2025-12-10 19:02:22'),
(26,11,'TATLILAR',NULL,0,1,'2025-12-10 19:02:30','2025-12-10 19:02:30'),
(27,11,'İÇEÇEKLER',NULL,0,1,'2025-12-10 19:02:36','2025-12-10 19:02:36'),
(28,12,'ANA YEMEK',NULL,0,1,'2025-12-10 19:09:45','2025-12-10 19:09:45'),
(29,12,'TATLILAR',NULL,0,1,'2025-12-10 19:12:10','2025-12-10 19:12:10'),
(30,12,'İÇECEKLER',NULL,0,1,'2025-12-10 19:12:39','2025-12-10 19:12:39'),
(31,13,'ANA YEMEK',NULL,0,1,'2025-12-10 19:21:44','2025-12-10 19:21:44');
/*!40000 ALTER TABLE `menu_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `menu_item_option_groups`
--

DROP TABLE IF EXISTS `menu_item_option_groups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `menu_item_option_groups` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `menu_item_id` int(10) unsigned NOT NULL,
  `name` varchar(100) NOT NULL,
  `selection_type` enum('single','multiple') DEFAULT 'single',
  `is_required` tinyint(1) DEFAULT 0,
  `max_selections` int(11) DEFAULT NULL,
  `sort_order` int(11) DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `menu_item_id` (`menu_item_id`),
  CONSTRAINT `menu_item_option_groups_ibfk_1` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `menu_item_option_groups`
--

LOCK TABLES `menu_item_option_groups` WRITE;
/*!40000 ALTER TABLE `menu_item_option_groups` DISABLE KEYS */;
INSERT INTO `menu_item_option_groups` VALUES
(1,1,'Aci Tercihi','single',1,NULL,1,'2025-12-07 21:23:49'),
(2,1,'Porsiyon','single',1,NULL,2,'2025-12-07 21:23:49'),
(3,78,'ACILI-ACISIZ','single',1,NULL,0,'2025-12-10 18:48:52');
/*!40000 ALTER TABLE `menu_item_option_groups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `menu_item_options`
--

DROP TABLE IF EXISTS `menu_item_options`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `menu_item_options` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `menu_item_id` int(10) unsigned NOT NULL,
  `option_group_id` int(10) unsigned DEFAULT NULL,
  `option_group` varchar(100) DEFAULT NULL,
  `option_name` varchar(100) NOT NULL COMMENT 'Seçenek adı (örn: Acılı, 1 Porsiyon)',
  `price` decimal(10,2) DEFAULT 0.00,
  `is_default` tinyint(1) DEFAULT 0,
  `sort_order` int(11) DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `menu_item_id` (`menu_item_id`),
  KEY `idx_option_group` (`option_group_id`),
  CONSTRAINT `menu_item_options_ibfk_1` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `menu_item_options`
--

LOCK TABLES `menu_item_options` WRITE;
/*!40000 ALTER TABLE `menu_item_options` DISABLE KEYS */;
INSERT INTO `menu_item_options` VALUES
(1,3,NULL,'Acılık','Acısız',0.00,1,1,'2025-12-07 19:14:15'),
(2,3,NULL,'Acılık','Az Acılı',0.00,0,2,'2025-12-07 19:14:15'),
(3,3,NULL,'Acılık','Orta Acılı',0.00,0,3,'2025-12-07 19:14:15'),
(4,3,NULL,'Acılık','Çok Acılı',0.00,0,4,'2025-12-07 19:14:15'),
(5,3,NULL,'Porsiyon','1 Porsiyon',0.00,1,1,'2025-12-07 19:14:15'),
(6,3,NULL,'Porsiyon','1.5 Porsiyon',0.00,0,2,'2025-12-07 19:14:15'),
(7,3,NULL,'Porsiyon','2 Porsiyon',0.00,0,3,'2025-12-07 19:14:15'),
(8,4,NULL,'Acılık','Acısız',0.00,1,1,'2025-12-07 19:14:15'),
(9,4,NULL,'Acılık','Acılı',0.00,0,2,'2025-12-07 19:14:15'),
(10,4,NULL,'Porsiyon','1 Porsiyon',0.00,1,1,'2025-12-07 19:14:15'),
(11,4,NULL,'Porsiyon','1.5 Porsiyon',0.00,0,2,'2025-12-07 19:14:15'),
(12,9,NULL,'Şeker','Sade',0.00,0,1,'2025-12-07 19:14:15'),
(13,9,NULL,'Şeker','Az Şekerli',0.00,0,2,'2025-12-07 19:14:15'),
(14,9,NULL,'Şeker','Orta Şekerli',0.00,1,3,'2025-12-07 19:14:15'),
(15,9,NULL,'Şeker','Şekerli',0.00,0,4,'2025-12-07 19:14:15'),
(16,1,NULL,'Sos Secimi','Ketcap',5.00,0,0,'2025-12-07 21:13:57'),
(17,1,1,NULL,'Acisiz',0.00,1,0,'2025-12-07 21:24:19'),
(18,1,1,NULL,'Az Acili',0.00,0,0,'2025-12-07 21:24:19'),
(19,1,1,NULL,'Cok Acili',5.00,0,0,'2025-12-07 21:24:19'),
(20,1,2,NULL,'Normal',0.00,1,0,'2025-12-07 21:24:19'),
(21,1,2,NULL,'Buyuk Boy',15.00,0,0,'2025-12-07 21:24:19');
/*!40000 ALTER TABLE `menu_item_options` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `menu_items`
--

DROP TABLE IF EXISTS `menu_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `menu_items` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `category_id` int(10) unsigned NOT NULL,
  `name` varchar(200) NOT NULL,
  `price` decimal(10,2) DEFAULT 0.00,
  `image` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `ingredients` text DEFAULT NULL COMMENT 'İçindekiler',
  `allergens` varchar(255) DEFAULT NULL COMMENT 'Alerjenler',
  `is_vegetarian` tinyint(1) DEFAULT 0,
  `is_vegan` tinyint(1) DEFAULT 0,
  `is_gluten_free` tinyint(1) DEFAULT 0,
  `sort_order` int(11) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `category_id` (`category_id`),
  CONSTRAINT `menu_items_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `menu_categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=147 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `menu_items`
--

LOCK TABLES `menu_items` WRITE;
/*!40000 ALTER TABLE `menu_items` DISABLE KEYS */;
INSERT INTO `menu_items` VALUES
(1,1,'Humus',0.00,NULL,'Geleneksel nohut ezmesi','Nohut, tahin, zeytinyağı, limon',NULL,1,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(2,1,'Patlıcan Salatası',0.00,NULL,'Közlenmiş patlıcan','Patlıcan, sarımsak, yoğurt',NULL,1,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(3,1,'Testi Kebabı',0.00,NULL,'Kappadokya\'nın meşhur testi kebabı','Kuzu eti, sebzeler, baharatlar',NULL,0,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(4,2,'Tandır Kebabı',0.00,NULL,'Kuzudan tandır','Kuzu eti, tuz, karabiber',NULL,0,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(5,2,'Mantı',0.00,NULL,'El yapımı Kayseri mantısı','Un, kıyma, yoğurt, sarımsak',NULL,0,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(6,2,'Sebzeli Güveç',0.00,NULL,'Mevsim sebzeleriyle güveç','Kabak, patlıcan, biber, domates',NULL,1,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(7,3,'Kabak Tatlısı',0.00,NULL,'Tahinli kabak tatlısı','Kabak, şeker, tahin, ceviz',NULL,1,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(8,3,'Sütlaç',0.00,NULL,'Fırın sütlaç','Pirinç, süt, şeker',NULL,1,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(9,4,'Türk Kahvesi',0.00,NULL,'Geleneksel Türk kahvesi','Kahve',NULL,1,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(10,4,'Ayran',0.00,NULL,'Ev yapımı ayran','Yoğurt, su, tuz',NULL,1,0,0,0,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(11,1,'Test Yemek',0.00,NULL,'Lezzetli test yemegi',NULL,NULL,0,0,0,0,1,'2025-12-07 20:11:23','2025-12-07 20:11:23'),
(12,7,'Adana Kebağ',0.00,NULL,'sasd','asdsadsad','asdadasd',0,1,0,0,1,'2025-12-07 20:14:49','2025-12-07 20:14:49'),
(13,9,'KUŞBAŞI PİDE',440.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:15:39','2025-12-10 17:30:16'),
(14,8,'ADANA KEBAP',400.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:16:03','2025-12-10 17:24:39'),
(15,8,'SADE KEBAP',400.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:16:17','2025-12-10 17:24:50'),
(16,8,'KASAP KÖFTE',400.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:16:28','2025-12-10 17:25:09'),
(17,8,'ÇARŞI İŞİ KEBAP',400.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:16:40','2025-12-10 17:25:24'),
(18,8,'DOMATESLİ KEBAP',440.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:16:52','2025-12-10 17:25:38'),
(19,8,'KUŞBAŞI',460.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:17:04','2025-12-10 17:25:50'),
(20,8,'ÇÖP ŞİŞ',460.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:17:25','2025-12-10 17:26:02'),
(21,8,'CİĞER',420.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:17:33','2025-12-10 17:26:11'),
(22,8,'YÜREK',360.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:17:42','2025-12-10 17:26:31'),
(23,8,'DALAK',360.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:17:46','2025-12-10 17:26:47'),
(24,8,'TAVUK ŞİŞ',350.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:17:58','2025-12-10 17:27:01'),
(25,8,'KANAT',380.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:18:08','2025-12-10 17:27:13'),
(26,8,'PİRZOLA',480.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:18:16','2025-12-10 17:27:30'),
(27,8,'KEMİKLİ ET',480.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:18:27','2025-12-10 17:27:39'),
(28,8,'SARMA BEYTİ',460.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:18:35','2025-12-10 17:27:50'),
(29,8,'AÇIK BEYTİ',420.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:18:47','2025-12-10 17:28:08'),
(30,8,'YOĞURTLU KEBAP',440.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:18:58','2025-12-10 17:28:22'),
(31,8,'PATLİCAN KEBAP',500.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:19:07','2025-12-10 17:28:37'),
(32,8,'SİVEREK KEBAP',450.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:19:17','2025-12-10 17:29:33'),
(33,8,'ALİNAZİK KUŞBAŞILI',500.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:19:37','2025-12-10 17:29:09'),
(34,8,'ALİNAZİK KIYMALI',480.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:19:47','2025-12-10 17:29:15'),
(35,9,'KUŞBAŞI KAŞARLI PİDE',480.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:20:12','2025-12-10 17:30:32'),
(36,9,'KUŞBAŞI YUMURTALI PİDE',480.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:20:28','2025-12-10 17:30:46'),
(37,9,'FUUL KARIŞIK PİDE',500.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:20:43','2025-12-10 17:31:00'),
(38,9,'NUR SPECİAL PİDE',480.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:21:00','2025-12-10 17:31:11'),
(39,9,'SADE KAŞARLI PİDE',400.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:21:10','2025-12-10 17:31:20'),
(40,9,'KIYMALI PİDE',400.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:21:18','2025-12-10 17:31:32'),
(41,9,'KIYMALI KAŞARLI PİDE',420.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:21:29','2025-12-10 17:31:57'),
(42,10,'MERCİMEK ÇORBA',100.00,NULL,'Çorbamız sıcak ekmekle sunulur','Mercimek, Salça, Nane,Tuz',NULL,0,0,0,0,1,'2025-12-10 17:21:58','2025-12-10 17:39:23'),
(43,10,'LAHMACUN',100.00,NULL,'Odun ateşinde pişirilir. İnce Hamur','Kuzu kıyma',NULL,0,0,0,0,1,'2025-12-10 17:22:06','2025-12-10 17:38:33'),
(45,11,'AYRAN',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:34:39','2025-12-10 17:34:39'),
(46,11,'KOLA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:34:54','2025-12-10 17:34:54'),
(47,11,'ŞALGAM',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:35:08','2025-12-10 17:35:08'),
(48,11,'SU',15.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:35:33','2025-12-10 17:35:33'),
(49,11,'SODA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:35:46','2025-12-10 17:35:46'),
(50,12,'BAKLAVA',150.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 17:36:35','2025-12-10 17:36:35'),
(51,13,'PİRZOLA',500.00,NULL,'Kemikli kuzu sırtı ile hazırlanır. Közlenmiş biber, közlenmiş domates, sumaklı soğan ve maydanoz ile sunulur.',NULL,NULL,0,0,0,0,1,'2025-12-10 18:29:14','2025-12-10 18:29:47'),
(52,13,'KUŞBAŞI',600.00,NULL,'Özel pişirme yöntemi ile biber ve salatası ile sunulur',NULL,NULL,0,0,0,0,1,'2025-12-10 18:30:42','2025-12-10 18:30:50'),
(53,13,'MARDİN KEBAP',600.00,NULL,'Lavaş ekmek, közlenmiş biber közlenmiş domates ve sumaklı soğan ile',NULL,NULL,0,0,0,0,1,'2025-12-10 18:32:32','2025-12-10 18:32:47'),
(54,13,'TAVUK ŞİŞ',400.00,NULL,'Kemiksiz tavuk göğüs eti ile hazırlanır. Közlenmiş biber közlenmiş domates sumaklı soğan maydanoz ve roka ile',NULL,NULL,0,0,0,0,1,'2025-12-10 18:34:20','2025-12-10 18:34:33'),
(55,13,'TAVUK KANAT',700.00,NULL,'Közlenmiş biber, közlenmiş domates, sumaklı soğan, maydanoz ve roka ile',NULL,NULL,0,0,0,0,1,'2025-12-10 18:35:23','2025-12-10 18:35:23'),
(56,13,'BALIK',800.00,NULL,'Alabalık tesislerinden çıkan balık en taze haliyle ızgarada pişirilerek servis edilir.',NULL,NULL,0,0,0,0,1,'2025-12-10 18:37:03','2025-12-10 18:37:11'),
(57,14,'Ayran',50.00,NULL,'Yogurt icecegi','Yogurt, su, tuz',NULL,1,0,0,0,1,'2025-12-10 18:37:44','2025-12-10 18:37:44'),
(58,14,'Kola',80.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:38:07','2025-12-10 18:38:07'),
(59,14,'Fanta',80.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:38:25','2025-12-10 18:38:25'),
(60,15,'MERCİMEK ÇORBASI',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:40:30','2025-12-10 18:40:52'),
(61,15,'LAHMACUN',100.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:40:44','2025-12-10 18:40:44'),
(62,15,'BERYRAN ÇORBASI',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:41:02','2025-12-10 18:41:02'),
(63,16,'KUŞBAŞI KAŞARLI PİDE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:41:34','2025-12-10 18:41:34'),
(64,16,'AŞÇI TABAĞI',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:41:55','2025-12-10 18:41:55'),
(65,16,'PİLAV ÜSTÜ KUZU TANDIR',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:42:10','2025-12-10 18:42:10'),
(66,16,'FIRIN AĞZI KUZU TANDIR',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:42:29','2025-12-10 18:42:29'),
(67,16,'FIRIN GÜVEÇ',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:42:46','2025-12-10 18:42:52'),
(68,16,'AYVALI KAVURMA',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:43:09','2025-12-10 18:43:09'),
(69,16,'PATLİCAN YATAĞINDA DANA BONFİLE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:43:25','2025-12-10 18:43:25'),
(70,16,'ADANA KEBAP',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:43:39','2025-12-10 18:43:39'),
(71,16,'ALİ NAZİK KUZU ŞİŞ',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:44:03','2025-12-10 18:44:03'),
(72,16,'ACISIZ DİYARBAKIR KEBABI',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:44:17','2025-12-10 18:44:17'),
(73,17,'AYRAN',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:44:41','2025-12-10 18:44:41'),
(74,17,'KOLA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:44:49','2025-12-10 18:44:49'),
(75,17,'FANTA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:45:00','2025-12-10 18:45:00'),
(76,17,'ACISIZ ŞALGAM',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:45:13','2025-12-10 18:45:13'),
(77,17,'ACILI ŞALGAM',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:45:23','2025-12-10 18:45:23'),
(78,18,'LAHMACUN',100.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:48:19','2025-12-10 18:48:19'),
(79,18,'MERCİMEK ÇORBASI',100.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:49:22','2025-12-10 18:49:22'),
(80,19,'YÜREK',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:49:39','2025-12-10 18:52:51'),
(81,19,'URFA(SADE KEBAP)',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:49:57','2025-12-10 18:49:57'),
(82,19,'TERBİYELİ TAVUK',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:50:19','2025-12-10 18:50:19'),
(83,19,'TAVUK KANAT',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:50:28','2025-12-10 18:50:49'),
(84,19,'PATLİCANLI KEBAP',100.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:50:44','2025-12-10 18:50:44'),
(85,20,'SUCUKLU PİDE',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:51:24','2025-12-10 18:51:24'),
(86,20,'SUCUKLU KAŞARLI PİDE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:51:35','2025-12-10 18:51:41'),
(87,21,'AÇIK AYRAN',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:52:15','2025-12-10 18:52:15'),
(88,21,'AYRAN',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:52:22','2025-12-10 18:52:22'),
(89,21,'KOLA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:52:30','2025-12-10 18:52:30'),
(90,21,'FANTA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:52:40','2025-12-10 18:52:40'),
(91,22,'KARIŞIK KEBAP',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:54:49','2025-12-10 18:54:49'),
(92,22,'TAVUK',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:54:57','2025-12-10 18:54:57'),
(93,22,'KAŞARLI PİDE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:55:06','2025-12-10 18:55:06'),
(94,23,'GÜNÜN ÇORBASI',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:57:44','2025-12-10 18:57:44'),
(95,23,'MERCİMEK ÇORBASI',100.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:57:56','2025-12-10 18:57:56'),
(96,23,'LAHMACUN',100.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:58:21','2025-12-10 18:58:21'),
(97,23,'İÇLİ KÖFTE',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:58:35','2025-12-10 18:58:35'),
(98,24,'PATLİCANLI KEBAP',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:59:15','2025-12-10 18:59:15'),
(99,24,'DOMATESLİ KEBAP',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:59:29','2025-12-10 18:59:29'),
(100,24,'URFA KEBAP (SADE)',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 18:59:53','2025-12-10 18:59:53'),
(101,24,'ACILI URFA KEBAP',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:00:07','2025-12-10 19:00:07'),
(102,24,'URFA HAŞHAŞLI KEBAP',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:00:25','2025-12-10 19:00:25'),
(103,24,'SARMA BEYTİ',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:00:36','2025-12-10 19:01:06'),
(104,24,'KUZU ŞİŞ',400.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:00:47','2025-12-10 19:00:47'),
(105,24,'ET PİRZOLA',500.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:00:59','2025-12-10 19:00:59'),
(106,24,'TAVUK PİRZOLA',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:01:28','2025-12-10 19:01:28'),
(107,24,'TAVUK ŞİŞ',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:01:42','2025-12-10 19:01:42'),
(108,24,'KUZU TANIDR',400.00,NULL,'AVUSTUR TAVSİYESİ',NULL,NULL,0,0,0,0,1,'2025-12-10 19:02:02','2025-12-10 19:02:02'),
(109,25,'KUŞBAŞI KAŞARLI PİDE',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:02:55','2025-12-10 19:02:55'),
(110,25,'KUŞBAŞILI PİDE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:03:10','2025-12-10 19:03:10'),
(111,25,'KAVURMALI PİDE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:03:20','2025-12-10 19:03:20'),
(112,25,'KAŞARLI PİDE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:03:31','2025-12-10 19:03:31'),
(113,25,'KIYMALI PİDE',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:03:44','2025-12-10 19:03:44'),
(114,25,'KIYMALI KAŞARLI PİDE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:03:59','2025-12-10 19:03:59'),
(115,25,'PASTIRMALI KAŞARLI PİDE',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:04:15','2025-12-10 19:04:15'),
(116,26,'BAKLAVA',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:04:31','2025-12-10 19:04:31'),
(117,26,'ÖZEL KARA BAKLAVA',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:04:46','2025-12-10 19:04:46'),
(118,26,'HAVUÇ DİLİMİ',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:05:05','2025-12-10 19:05:05'),
(119,26,'ŞÖBİYET',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:05:20','2025-12-10 19:05:20'),
(120,26,'BURMA KADAYIF',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:05:37','2025-12-10 19:05:37'),
(121,26,'DOLAMA',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:05:48','2025-12-10 19:05:48'),
(122,26,'FISTIK EZMESİ',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:06:10','2025-12-10 19:06:10'),
(123,26,'MİDYE TATLISI',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:06:24','2025-12-10 19:06:24'),
(124,27,'KOLA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:06:53','2025-12-10 19:06:53'),
(125,27,'FANTA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:07:04','2025-12-10 19:07:04'),
(126,27,'AÇIK AYRAN',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:07:16','2025-12-10 19:07:16'),
(127,27,'AYRAN',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:07:31','2025-12-10 19:07:36'),
(128,28,'KUZU PİRZOLA',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:10:02','2025-12-10 19:10:02'),
(129,28,'KÜŞLEME',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:10:12','2025-12-10 19:10:12'),
(130,28,'SEBZELİ KEBAP',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:10:24','2025-12-10 19:10:24'),
(131,28,'KIYMA KEBAP',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:10:35','2025-12-10 19:10:35'),
(132,28,'ALİ NAZİK KEBAP',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:10:51','2025-12-10 19:10:51'),
(133,28,'TAVUK ŞİŞ',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:11:28','2025-12-10 19:11:28'),
(134,28,'ADANA KEBAP',250.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:11:44','2025-12-10 19:11:44'),
(135,28,'PATLİCANLI KEBAP',250.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:11:57','2025-12-10 19:11:57'),
(136,29,'HAVUÇ DİLİMİ',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:12:19','2025-12-10 19:12:24'),
(137,30,'KOLA',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:12:48','2025-12-10 19:13:01'),
(138,30,'AYRAN',50.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:12:56','2025-12-10 19:12:56'),
(139,31,'ADANA',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:23:46','2025-12-10 19:23:46'),
(140,31,'CİĞER',200.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:23:57','2025-12-10 19:23:57'),
(141,31,'KANAT',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:24:05','2025-12-10 19:24:05'),
(142,31,'KEMİKSİZ TAVUK',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:24:17','2025-12-10 19:24:17'),
(143,31,'KUŞBAŞI',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:24:26','2025-12-10 19:24:26'),
(144,31,'ADANA BEYTİ',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:24:36','2025-12-10 19:24:36'),
(145,31,'KÜLBASTI',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:24:48','2025-12-10 19:24:48'),
(146,31,'KARIŞIK IZGARA',300.00,NULL,NULL,NULL,NULL,0,0,0,0,1,'2025-12-10 19:26:45','2025-12-10 19:26:45');
/*!40000 ALTER TABLE `menu_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `type` enum('tour_reminder','selection_deadline','tour_started','tour_completed','system') DEFAULT 'system',
  `title` varchar(200) NOT NULL,
  `message` text DEFAULT NULL,
  `target_type` enum('all','admin','participant','tour') DEFAULT 'all',
  `target_id` int(10) unsigned DEFAULT NULL,
  `is_read` tinyint(1) DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `read_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
INSERT INTO `notifications` VALUES
(1,'tour_reminder','Tur Hatırlatması: Kapadokya Kültür Turu','Bu tur bugün aktif durumda!','admin',NULL,1,'2025-12-14 09:39:07','2025-12-14 09:51:03'),
(2,'system','Sistem Güncellemesi','Bildirim sistemi aktif edildi','admin',NULL,1,'2025-12-14 09:39:07','2025-12-14 09:51:04');
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `participant_selection_options`
--

DROP TABLE IF EXISTS `participant_selection_options`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `participant_selection_options` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `selection_id` int(10) unsigned NOT NULL,
  `option_id` int(10) unsigned NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_selection_option` (`selection_id`,`option_id`),
  KEY `option_id` (`option_id`),
  CONSTRAINT `participant_selection_options_ibfk_1` FOREIGN KEY (`selection_id`) REFERENCES `participant_selections` (`id`) ON DELETE CASCADE,
  CONSTRAINT `participant_selection_options_ibfk_2` FOREIGN KEY (`option_id`) REFERENCES `menu_item_options` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `participant_selection_options`
--

LOCK TABLES `participant_selection_options` WRITE;
/*!40000 ALTER TABLE `participant_selection_options` DISABLE KEYS */;
/*!40000 ALTER TABLE `participant_selection_options` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `participant_selections`
--

DROP TABLE IF EXISTS `participant_selections`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `participant_selections` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `participant_id` int(10) unsigned NOT NULL,
  `participant_name` varchar(100) DEFAULT NULL,
  `participant_surname` varchar(100) DEFAULT NULL,
  `tour_restaurant_id` int(10) unsigned NOT NULL,
  `menu_item_id` int(10) unsigned NOT NULL,
  `quantity` int(11) DEFAULT 1,
  `notes` text DEFAULT NULL COMMENT 'Özel istek notları',
  `selected_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `participant_id` (`participant_id`),
  KEY `tour_restaurant_id` (`tour_restaurant_id`),
  KEY `menu_item_id` (`menu_item_id`),
  CONSTRAINT `participant_selections_ibfk_1` FOREIGN KEY (`participant_id`) REFERENCES `participants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `participant_selections_ibfk_2` FOREIGN KEY (`tour_restaurant_id`) REFERENCES `tour_restaurants` (`id`) ON DELETE CASCADE,
  CONSTRAINT `participant_selections_ibfk_3` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `participant_selections`
--

LOCK TABLES `participant_selections` WRITE;
/*!40000 ALTER TABLE `participant_selections` DISABLE KEYS */;
INSERT INTO `participant_selections` VALUES
(1,5,'Halil ibrahim','KÜÇÜKARSLAN',4,34,1,NULL,'2025-12-10 17:46:33','2025-12-14 10:06:40'),
(2,5,'Halil ibrahim','KÜÇÜKARSLAN',4,37,2,NULL,'2025-12-10 17:46:33','2025-12-14 10:06:40'),
(4,5,'Halil ibrahim','KÜÇÜKARSLAN',4,42,1,NULL,'2025-12-10 17:46:33','2025-12-14 10:06:40'),
(5,5,'Halil ibrahim','KÜÇÜKARSLAN',4,43,1,NULL,'2025-12-10 17:46:33','2025-12-14 10:06:40'),
(6,5,'Halil ibrahim','KÜÇÜKARSLAN',4,45,1,NULL,'2025-12-10 17:46:33','2025-12-14 10:06:40'),
(7,5,'Halil ibrahim','KÜÇÜKARSLAN',4,48,1,NULL,'2025-12-10 17:46:34','2025-12-14 10:06:40'),
(8,5,'Halil ibrahim','KÜÇÜKARSLAN',4,50,1,NULL,'2025-12-10 17:46:34','2025-12-14 10:06:40'),
(9,6,'YUNUS','YÜKSELTEN',4,14,1,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(10,6,'YUNUS','YÜKSELTEN',4,29,1,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(11,6,'YUNUS','YÜKSELTEN',4,36,1,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(12,6,'YUNUS','YÜKSELTEN',4,37,1,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(13,6,'YUNUS','YÜKSELTEN',4,41,1,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(14,6,'YUNUS','YÜKSELTEN',4,42,2,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(15,6,'YUNUS','YÜKSELTEN',4,43,3,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(16,6,'YUNUS','YÜKSELTEN',4,45,1,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(17,6,'YUNUS','YÜKSELTEN',4,46,1,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40'),
(18,6,'YUNUS','YÜKSELTEN',4,50,1,NULL,'2025-12-10 17:51:18','2025-12-14 10:06:40');
/*!40000 ALTER TABLE `participant_selections` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `participants`
--

DROP TABLE IF EXISTS `participants`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `participants` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `name` varchar(150) NOT NULL,
  `surname` varchar(150) NOT NULL,
  `email` varchar(150) DEFAULT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `dietary_notes` text DEFAULT NULL COMMENT 'Diyet notları, alerjiler vb.',
  `birth_date` date DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `participants`
--

LOCK TABLES `participants` WRITE;
/*!40000 ALTER TABLE `participants` DISABLE KEYS */;
INSERT INTO `participants` VALUES
(1,'ali.yilmaz','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','Ali','Yılmaz',NULL,NULL,NULL,'1985-03-15',1,'2025-12-07 19:14:15','2025-12-14 08:42:37'),
(2,'ayse.kaya','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','Ayşe','Kaya','ayse@email.com','0533 234 5678',NULL,NULL,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(3,'test.user','$2b$10$9oyi/AgR54h87ShtnEGgQOPFJsQr9/Iy9yi7pBRv/SiiBqHZVNA8y','Test','Kullanıcı','test@email.com',NULL,NULL,NULL,0,'2025-12-07 19:31:19','2025-12-14 16:45:48'),
(4,'test_user','$2b$10$mCQio64oHRy1sgX6ma8LZ.bM.c/lcx8p4QD6aDgmPZ2MEdq2oGVcS','Test','Kullanici',NULL,NULL,NULL,NULL,0,'2025-12-07 20:11:13','2025-12-07 20:13:26'),
(5,'260101','$2b$10$.6x8ZD0PcQQFnz/Hzo5oleTpzTAOTXKbCypLrdBcA0UyBIovYF0tS','Halil ibrahim','KÜÇÜKARSLAN',NULL,'05432688572',NULL,'1987-06-13',1,'2025-12-10 17:43:04','2025-12-14 17:04:40'),
(6,'260102','$2b$10$BQjNUtv/O2j7nhJf1YMqTeyUmIn5zeNc3vudvC.j5x7tg9F/TUClK','YUNUS','YÜKSELTEN',NULL,NULL,NULL,NULL,1,'2025-12-10 17:49:44','2025-12-10 17:49:44');
/*!40000 ALTER TABLE `participants` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `regions`
--

DROP TABLE IF EXISTS `regions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `regions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `description` text DEFAULT NULL,
  `country` varchar(100) DEFAULT 'Türkiye',
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `regions`
--

LOCK TABLES `regions` WRITE;
/*!40000 ALTER TABLE `regions` DISABLE KEYS */;
INSERT INTO `regions` VALUES
(1,'Kapadokya Turu','Tarihi ve doğal güzellikleriyle ünlü Kapadokya bölgesi','Türkiye',1,'2025-12-07 19:14:15','2025-12-14 16:43:07'),
(2,'Ege Turu','İzmir, Çeşme, Bodrum ve çevresi','Türkiye',1,'2025-12-07 19:14:15','2025-12-14 16:42:49'),
(3,'Güneydoğu Turu','Güneydoğu Bölgesi','Türkiye',1,'2025-12-07 19:14:15','2025-12-07 19:25:22'),
(4,'Akdeniz Turu',NULL,'Türkiye',1,'2025-12-14 16:47:31','2025-12-14 16:47:31'),
(5,'Doğu Anadolu (Van Bölgesi) Turu',NULL,'Türkiye',1,'2025-12-14 16:50:21','2025-12-14 16:50:21'),
(6,'Marmara Turu',NULL,'Türkiye',1,'2025-12-14 17:01:28','2025-12-14 17:01:28'),
(7,'Doğu Anadolu (Tunceli Bölgesi) Turu',NULL,'Türkiye',1,'2025-12-14 17:02:01','2025-12-14 17:02:01'),
(8,'Batı Anadolu Turu',NULL,'Türkiye',1,'2025-12-14 17:02:20','2025-12-14 17:02:20'),
(9,'Batı Karadeniz Turu',NULL,'Türkiye',1,'2025-12-14 17:02:48','2025-12-14 17:02:48'),
(10,'Karadeniz Turu',NULL,'Türkiye',1,'2025-12-14 17:02:58','2025-12-14 17:02:58'),
(11,'İstanbul Turu',NULL,'Türkiye',1,'2025-12-14 17:03:21','2025-12-14 17:03:21'),
(12,'Kıbrıs Turu',NULL,'Kıbrıs',1,'2025-12-14 17:03:35','2025-12-14 17:03:35');
/*!40000 ALTER TABLE `regions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `restaurants`
--

DROP TABLE IF EXISTS `restaurants`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `restaurants` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `region_id` int(10) unsigned NOT NULL,
  `name` varchar(200) NOT NULL,
  `description` text DEFAULT NULL,
  `address` text DEFAULT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `cuisine_type` varchar(100) DEFAULT NULL COMMENT 'Mutfak türü',
  `capacity` int(11) DEFAULT 100,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `region_id` (`region_id`),
  CONSTRAINT `restaurants_ibfk_1` FOREIGN KEY (`region_id`) REFERENCES `regions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `restaurants`
--

LOCK TABLES `restaurants` WRITE;
/*!40000 ALTER TABLE `restaurants` DISABLE KEYS */;
INSERT INTO `restaurants` VALUES
(1,1,'Cappadocia Cave Restaurant','Otantik mağara restoranı','Göreme Merkez, Nevşehir','0384 271 2345','Türk Mutfağı',100,0,'2025-12-07 19:14:15','2025-12-14 17:07:51'),
(2,1,'Seten Restaurant','Panoramik manzaralı restoran','Uçhisar Kalesi Yanı','0384 219 3456','Modern Türk',100,0,'2025-12-07 19:14:15','2025-12-14 17:07:48'),
(3,2,'Deniz Restaurant','Taze deniz ürünleri','Kordon Boyu, İzmir','0232 445 6789','Deniz Ürünleri',100,0,'2025-12-07 19:14:15','2025-12-14 17:08:01'),
(4,3,'Seraser Fine Dining','Kaleiçi lokasyonunda lüks restoran','Kaleiçi, Antalya','0242 247 6015','Fine Dining',100,0,'2025-12-07 19:14:15','2025-12-14 17:07:55'),
(5,1,'Test Restoran',NULL,NULL,NULL,'Turk Mutfagi',100,0,'2025-12-07 20:11:23','2025-12-14 17:07:45'),
(6,3,'NUR OCAK BAŞI',NULL,'Diyarbakır',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-10 17:04:09','2025-12-14 17:06:33'),
(7,3,'MARDİN BEYAZSU NEBİ USTA',NULL,'Beyazsu Mardin',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-10 18:26:49','2025-12-14 17:06:21'),
(8,3,'DİYARBAKIR FIRINCI ',NULL,'Diyarbakır',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-10 18:39:55','2025-12-14 17:05:38'),
(9,3,'ŞANLIURFA SULTANOĞLU',NULL,'Şanlıurfa',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-10 18:47:52','2025-12-14 17:07:17'),
(10,3,'ŞANLIURFA SIRA GECESİ',NULL,'Şanlıurfa',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-10 18:54:25','2025-12-14 17:06:55'),
(11,3,'ŞANLIURFA ÇULCUOĞLU',NULL,'Şanlıurfa',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-10 18:57:06','2025-12-14 17:07:06'),
(12,3,'GAZİANTEP TARİHİ BEY KEBAPÇISI',NULL,'Gaziantep',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-10 19:08:58','2025-12-14 17:06:06'),
(13,3,'DİYARBAKIR NASIR USTA',NULL,'Diyarbakır',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-10 19:19:02','2025-12-14 17:05:54'),
(14,3,'BATMAN ÇÖMÇE',NULL,'Batman',NULL,'TÜRK MUTFAĞI',100,1,'2025-12-14 17:08:32','2025-12-14 17:08:32');
/*!40000 ALTER TABLE `restaurants` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `role_permissions`
--

DROP TABLE IF EXISTS `role_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_permissions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `role_id` int(10) unsigned NOT NULL,
  `module` varchar(50) NOT NULL,
  `can_read` tinyint(1) DEFAULT 0,
  `can_create` tinyint(1) DEFAULT 0,
  `can_update` tinyint(1) DEFAULT 0,
  `can_delete` tinyint(1) DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_role_module` (`role_id`,`module`),
  CONSTRAINT `role_permissions_ibfk_1` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `role_permissions`
--

LOCK TABLES `role_permissions` WRITE;
/*!40000 ALTER TABLE `role_permissions` DISABLE KEYS */;
INSERT INTO `role_permissions` VALUES
(1,1,'dashboard',1,1,1,1,'2025-12-14 13:25:24'),
(2,1,'regions',1,1,1,1,'2025-12-14 13:25:24'),
(3,1,'tours',1,1,1,1,'2025-12-14 13:25:24'),
(4,1,'participants',1,1,1,1,'2025-12-14 13:25:24'),
(5,1,'restaurants',1,1,1,1,'2025-12-14 13:25:24'),
(6,1,'menus',1,1,1,1,'2025-12-14 13:25:24'),
(7,1,'food_library',1,1,1,1,'2025-12-14 13:25:24'),
(8,1,'selections',1,1,1,1,'2025-12-14 13:25:24'),
(9,1,'reports',1,1,1,1,'2025-12-14 13:25:24'),
(10,1,'logs',1,1,1,1,'2025-12-14 13:25:24'),
(11,1,'backups',1,1,1,1,'2025-12-14 13:25:24'),
(12,1,'admins',1,1,1,1,'2025-12-14 13:25:24'),
(13,1,'roles',1,1,1,1,'2025-12-14 13:25:24');
/*!40000 ALTER TABLE `role_permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `is_super_admin` tinyint(1) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES
(1,'Super Admin','Tüm yetkilere sahip yönetici rolü',1,1,'2025-12-14 13:25:24','2025-12-14 13:25:24');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `system_logs`
--

DROP TABLE IF EXISTS `system_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_logs` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `action` enum('create','update','delete','login','logout','view','export','import','assign','unassign','status_change','other') NOT NULL,
  `module` varchar(50) NOT NULL COMMENT 'tours, participants, restaurants, menus, selections, auth, etc.',
  `user_id` int(10) unsigned DEFAULT NULL,
  `user_type` enum('admin','user','system') DEFAULT 'admin',
  `user_name` varchar(150) DEFAULT NULL,
  `entity_id` int(10) unsigned DEFAULT NULL COMMENT 'ID of affected record',
  `entity_type` varchar(50) DEFAULT NULL COMMENT 'tour, participant, restaurant, etc.',
  `entity_name` varchar(200) DEFAULT NULL COMMENT 'Name/title of affected entity',
  `old_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL COMMENT 'Previous data (for updates/deletes)' CHECK (json_valid(`old_data`)),
  `new_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL COMMENT 'New data (for creates/updates)' CHECK (json_valid(`new_data`)),
  `description` text DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `request_method` varchar(10) DEFAULT NULL,
  `request_path` varchar(255) DEFAULT NULL,
  `status_code` int(11) DEFAULT NULL,
  `duration_ms` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_action` (`action`),
  KEY `idx_module` (`module`),
  KEY `idx_user` (`user_id`,`user_type`),
  KEY `idx_entity` (`entity_type`,`entity_id`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB AUTO_INCREMENT=68 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `system_logs`
--

LOCK TABLES `system_logs` WRITE;
/*!40000 ALTER TABLE `system_logs` DISABLE KEYS */;
INSERT INTO `system_logs` VALUES
(1,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/admin/login','::ffff:127.0.0.1','curl/8.5.0','POST','/api/auth/admin/login',200,120,'2025-12-14 09:56:57'),
(2,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/admin/login','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/auth/admin/login',200,100,'2025-12-14 10:19:17'),
(3,'create','admin',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/admin/update-tour-statuses','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/admin/update-tour-statuses',200,5,'2025-12-14 10:20:28'),
(4,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/admin/login','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/auth/admin/login',200,88,'2025-12-14 10:26:18'),
(5,'create','umbra',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/umbra/update-tour-statuses','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/umbra/update-tour-statuses',404,3,'2025-12-14 10:26:22'),
(6,'update','tours',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/tours/5','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','PUT','/api/tours/5',200,6,'2025-12-14 10:27:13'),
(7,'update','regions',1,'admin','admin',2,'region','Ege Kıyıları Turları','{\"id\":2,\"name\":\"Ege Kıyıları\",\"description\":\"İzmir, Çeşme, Bodrum ve çevresi\",\"country\":\"Türkiye\",\"is_active\":1,\"created_at\":\"2025-12-07T19:14:15.000Z\",\"updated_at\":\"2025-12-07T19:14:15.000Z\"}','{\"name\":\"Ege Kıyıları Turları\",\"description\":\"İzmir, Çeşme, Bodrum ve çevresi\",\"country\":\"Türkiye\"}','Bölge güncellendi: Ad: Ege Kıyıları → Ege Kıyıları Turları','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','PUT','/api/regions/2',NULL,NULL,'2025-12-14 10:40:17'),
(8,'update','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/regions/2','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','PUT','/api/regions/2',200,7,'2025-12-14 10:40:17'),
(9,'create','admin',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/admin/backup','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/admin/backup',200,53,'2025-12-14 11:05:57'),
(10,'create','admin',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/admin/backup','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/admin/backup',200,56,'2025-12-14 11:12:34'),
(11,'delete','backup',1,'admin',NULL,NULL,NULL,'backup_2025-12-14T11-05-57-353Z.sql',NULL,NULL,'Yedek dosyası silindi: backup_2025-12-14T11-05-57-353Z.sql','31.223.9.94',NULL,NULL,NULL,NULL,NULL,'2025-12-14 11:12:39'),
(12,'delete','admin',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'DELETE /api/admin/backup/backup_2025-12-14T11-05-57-353Z.sql','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','DELETE','/api/admin/backup/backup_2025-12-14T11-05-57-353Z.sql',200,2,'2025-12-14 11:12:39'),
(13,'create','admin',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/admin/update-tour-statuses','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/admin/update-tour-statuses',200,8,'2025-12-14 11:15:36'),
(14,'create','admin',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/admin/update-tour-statuses','31.223.9.94','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/admin/update-tour-statuses',200,5,'2025-12-14 11:24:07'),
(15,'login','auth',1,'admin','Halil İbrahim Küçükarslan',1,'admin','Halil İbrahim Küçükarslan',NULL,NULL,'Admin girişi başarılı: Halil İbrahim Küçükarslan','5.25.4.207','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/auth/admin/login',NULL,NULL,'2025-12-14 12:45:50'),
(16,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/admin/login','5.25.4.207','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36','POST','/api/auth/admin/login',200,102,'2025-12-14 12:45:50'),
(17,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/admin/login','5.25.4.207','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Cursor/2.2.14 Chrome/138.0.7204.251 Electron/37.7.0 Safari/537.36','POST','/api/auth/admin/login',400,5,'2025-12-14 13:13:28'),
(18,'login','auth',1,'admin','Halil İbrahim Küçükarslan',1,'admin','Halil İbrahim Küçükarslan',NULL,NULL,'Admin girişi başarılı: Halil İbrahim Küçükarslan','5.25.4.207','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Cursor/2.2.14 Chrome/138.0.7204.251 Electron/37.7.0 Safari/537.36','POST','/api/auth/admin/login',NULL,NULL,'2025-12-14 13:13:32'),
(19,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/admin/login','5.25.4.207','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Cursor/2.2.14 Chrome/138.0.7204.251 Electron/37.7.0 Safari/537.36','POST','/api/auth/admin/login',200,89,'2025-12-14 13:13:32'),
(20,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/user/login','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/auth/user/login',401,7,'2025-12-14 15:03:23'),
(21,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/user/login','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/auth/user/login',401,4,'2025-12-14 15:19:56'),
(22,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/user/login','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/auth/user/login',401,4,'2025-12-14 15:20:22'),
(23,'login','auth',1,'admin','Halil İbrahim Küçükarslan',1,'admin','Halil İbrahim Küçükarslan',NULL,NULL,'Admin girişi başarılı: Halil İbrahim Küçükarslan','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/auth/admin/login',NULL,NULL,'2025-12-14 16:22:26'),
(24,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/admin/login','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/auth/admin/login',200,106,'2025-12-14 16:22:26'),
(25,'update','regions',1,'admin','admin',2,'region','Ege Turu','{\"id\":2,\"name\":\"Ege Kıyıları Turları\",\"description\":\"İzmir, Çeşme, Bodrum ve çevresi\",\"country\":\"Türkiye\",\"is_active\":1,\"created_at\":\"2025-12-07T19:14:15.000Z\",\"updated_at\":\"2025-12-14T10:40:17.000Z\"}','{\"name\":\"Ege Turu\",\"description\":\"İzmir, Çeşme, Bodrum ve çevresi\",\"country\":\"Türkiye\"}','Bölge güncellendi: Ad: Ege Kıyıları Turları → Ege Turu','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/regions/2',NULL,NULL,'2025-12-14 16:42:49'),
(26,'update','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/regions/2','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/regions/2',200,7,'2025-12-14 16:42:49'),
(27,'update','regions',1,'admin','admin',1,'region','Kapadokya Turu','{\"id\":1,\"name\":\"Kapadokya\",\"description\":\"Tarihi ve doğal güzellikleriyle ünlü Kapadokya bölgesi\",\"country\":\"Türkiye\",\"is_active\":1,\"created_at\":\"2025-12-07T19:14:15.000Z\",\"updated_at\":\"2025-12-07T19:14:15.000Z\"}','{\"name\":\"Kapadokya Turu\",\"description\":\"Tarihi ve doğal güzellikleriyle ünlü Kapadokya bölgesi\",\"country\":\"Türkiye\"}','Bölge güncellendi: Ad: Kapadokya → Kapadokya Turu','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/regions/1',NULL,NULL,'2025-12-14 16:43:07'),
(28,'update','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/regions/1','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/regions/1',200,4,'2025-12-14 16:43:07'),
(29,'create','tours',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/tours/5/participants','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/tours/5/participants',200,4,'2025-12-14 16:45:12'),
(30,'delete','participants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'DELETE /api/participants/3','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','DELETE','/api/participants/3',200,6,'2025-12-14 16:45:48'),
(31,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,4,'2025-12-14 16:47:31'),
(32,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,9,'2025-12-14 16:50:21'),
(33,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,3,'2025-12-14 17:01:28'),
(34,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,3,'2025-12-14 17:02:01'),
(35,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,4,'2025-12-14 17:02:20'),
(36,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,4,'2025-12-14 17:02:48'),
(37,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,3,'2025-12-14 17:02:58'),
(38,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,4,'2025-12-14 17:03:21'),
(39,'create','regions',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/regions','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/regions',200,3,'2025-12-14 17:03:35'),
(40,'update','participants',1,'admin','admin',5,'participant','Halil ibrahim KÜÇÜKARSLAN','{\"username\":\"260101\",\"name\":\"Halil ibrahim\",\"surname\":\"KÜÇÜKARSLAN\",\"email\":null,\"phone\":\"05432688572\",\"dietary_notes\":null}','{\"username\":\"260101\",\"name\":\"Halil ibrahim\",\"surname\":\"KÜÇÜKARSLAN\",\"email\":\"\",\"phone\":\"05432688572\",\"dietary_notes\":\"\",\"birth_date\":\"1987-06-13\"}','Katılımcı güncellendi: Şifre değiştirildi','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/participants/5',NULL,NULL,'2025-12-14 17:04:40'),
(41,'update','participants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/participants/5','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/participants/5',200,92,'2025-12-14 17:04:40'),
(42,'update','restaurants',1,'admin','admin',8,'restaurant','DİYARBAKIR FIRINCI ','{\"id\":8,\"region_id\":3,\"name\":\"DİYARBAKIR FIRINCI \",\"description\":null,\"address\":null,\"phone\":null,\"cuisine_type\":null,\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T18:39:55.000Z\",\"updated_at\":\"2025-12-10T18:39:55.000Z\"}','{\"region_id\":3,\"name\":\"DİYARBAKIR FIRINCI \",\"description\":\"\",\"address\":\"Diyarbakır\",\"phone\":\"\",\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100}','Restoran güncellendi: Adres: - → Diyarbakır, Mutfak: - → TÜRK MUTFAĞI','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/8',NULL,NULL,'2025-12-14 17:05:38'),
(43,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/8','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/8',200,6,'2025-12-14 17:05:38'),
(44,'update','restaurants',1,'admin','admin',13,'restaurant','DİYARBAKIR NASIR USTA','{\"id\":13,\"region_id\":3,\"name\":\"DİYARBAKIR NASIR USTA\",\"description\":null,\"address\":null,\"phone\":null,\"cuisine_type\":null,\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T19:19:02.000Z\",\"updated_at\":\"2025-12-10T19:19:02.000Z\"}','{\"region_id\":3,\"name\":\"DİYARBAKIR NASIR USTA\",\"description\":\"\",\"address\":\"Diyarbakır\",\"phone\":\"\",\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100}','Restoran güncellendi: Adres: - → Diyarbakır, Mutfak: - → TÜRK MUTFAĞI','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/13',NULL,NULL,'2025-12-14 17:05:54'),
(45,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/13','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/13',200,7,'2025-12-14 17:05:54'),
(46,'update','restaurants',1,'admin','admin',12,'restaurant','GAZİANTEP TARİHİ BEY KEBAPÇISI','{\"id\":12,\"region_id\":3,\"name\":\"GAZİANTEP TARİHİ BEY KEBAPÇISI\",\"description\":null,\"address\":null,\"phone\":null,\"cuisine_type\":null,\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T19:08:58.000Z\",\"updated_at\":\"2025-12-10T19:08:58.000Z\"}','{\"region_id\":3,\"name\":\"GAZİANTEP TARİHİ BEY KEBAPÇISI\",\"description\":\"\",\"address\":\"Gaziantep\",\"phone\":\"\",\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100}','Restoran güncellendi: Adres: - → Gaziantep, Mutfak: - → TÜRK MUTFAĞI','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/12',NULL,NULL,'2025-12-14 17:06:06'),
(47,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/12','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/12',200,6,'2025-12-14 17:06:06'),
(48,'update','restaurants',1,'admin','admin',7,'restaurant','MARDİN BEYAZSU NEBİ USTA','{\"id\":7,\"region_id\":3,\"name\":\"MARDİN BEYAZSU NEBİ USTA\",\"description\":null,\"address\":null,\"phone\":null,\"cuisine_type\":null,\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T18:26:49.000Z\",\"updated_at\":\"2025-12-10T18:26:49.000Z\"}','{\"region_id\":3,\"name\":\"MARDİN BEYAZSU NEBİ USTA\",\"description\":\"\",\"address\":\"Beyazsu Mardin\",\"phone\":\"\",\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100}','Restoran güncellendi: Adres: - → Beyazsu Mardin, Mutfak: - → TÜRK MUTFAĞI','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/7',NULL,NULL,'2025-12-14 17:06:21'),
(49,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/7','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/7',200,6,'2025-12-14 17:06:21'),
(50,'update','restaurants',1,'admin','admin',6,'restaurant','NUR OCAK BAŞI','{\"id\":6,\"region_id\":3,\"name\":\"NUR OCAK BAŞI\",\"description\":null,\"address\":null,\"phone\":null,\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T17:04:09.000Z\",\"updated_at\":\"2025-12-10T17:04:09.000Z\"}','{\"region_id\":3,\"name\":\"NUR OCAK BAŞI\",\"description\":\"\",\"address\":\"Diyarbakır\",\"phone\":\"\",\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100}','Restoran güncellendi: Adres: - → Diyarbakır','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/6',NULL,NULL,'2025-12-14 17:06:33'),
(51,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/6','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/6',200,5,'2025-12-14 17:06:33'),
(52,'update','restaurants',1,'admin','admin',11,'restaurant','ŞANLIURFA ÇULCUOĞLU','{\"id\":11,\"region_id\":3,\"name\":\"ŞANLIURFA ÇULCUOĞLU\",\"description\":null,\"address\":null,\"phone\":null,\"cuisine_type\":null,\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T18:57:06.000Z\",\"updated_at\":\"2025-12-10T18:57:06.000Z\"}','{\"region_id\":3,\"name\":\"ŞANLIURFA ÇULCUOĞLU\",\"description\":\"\",\"address\":\"Şanlıurfa\",\"phone\":\"\",\"cuisine_type\":\"\",\"capacity\":100}','Restoran güncellendi: Adres: - → Şanlıurfa','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/11',NULL,NULL,'2025-12-14 17:06:43'),
(53,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/11','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/11',200,6,'2025-12-14 17:06:43'),
(54,'update','restaurants',1,'admin','admin',10,'restaurant','ŞANLIURFA SIRA GECESİ','{\"id\":10,\"region_id\":3,\"name\":\"ŞANLIURFA SIRA GECESİ\",\"description\":null,\"address\":null,\"phone\":null,\"cuisine_type\":null,\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T18:54:25.000Z\",\"updated_at\":\"2025-12-10T18:54:25.000Z\"}','{\"region_id\":3,\"name\":\"ŞANLIURFA SIRA GECESİ\",\"description\":\"\",\"address\":\"Şanlıurfa\",\"phone\":\"\",\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100}','Restoran güncellendi: Adres: - → Şanlıurfa, Mutfak: - → TÜRK MUTFAĞI','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/10',NULL,NULL,'2025-12-14 17:06:55'),
(55,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/10','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/10',200,6,'2025-12-14 17:06:55'),
(56,'update','restaurants',1,'admin','admin',11,'restaurant','ŞANLIURFA ÇULCUOĞLU','{\"id\":11,\"region_id\":3,\"name\":\"ŞANLIURFA ÇULCUOĞLU\",\"description\":null,\"address\":\"Şanlıurfa\",\"phone\":null,\"cuisine_type\":null,\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T18:57:06.000Z\",\"updated_at\":\"2025-12-14T17:06:43.000Z\"}','{\"region_id\":3,\"name\":\"ŞANLIURFA ÇULCUOĞLU\",\"description\":\"\",\"address\":\"Şanlıurfa\",\"phone\":\"\",\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100}','Restoran güncellendi: Mutfak: - → TÜRK MUTFAĞI','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/11',NULL,NULL,'2025-12-14 17:07:06'),
(57,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/11','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/11',200,6,'2025-12-14 17:07:06'),
(58,'update','restaurants',1,'admin','admin',9,'restaurant','ŞANLIURFA SULTANOĞLU','{\"id\":9,\"region_id\":3,\"name\":\"ŞANLIURFA SULTANOĞLU\",\"description\":null,\"address\":null,\"phone\":null,\"cuisine_type\":null,\"capacity\":100,\"is_active\":1,\"created_at\":\"2025-12-10T18:47:52.000Z\",\"updated_at\":\"2025-12-10T18:47:52.000Z\"}','{\"region_id\":3,\"name\":\"ŞANLIURFA SULTANOĞLU\",\"description\":\"\",\"address\":\"Şanlıurfa\",\"phone\":\"\",\"cuisine_type\":\"TÜRK MUTFAĞI\",\"capacity\":100}','Restoran güncellendi: Adres: - → Şanlıurfa, Mutfak: - → TÜRK MUTFAĞI','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/9',NULL,NULL,'2025-12-14 17:07:17'),
(59,'update','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'PUT /api/restaurants/9','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','PUT','/api/restaurants/9',200,5,'2025-12-14 17:07:17'),
(60,'delete','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'DELETE /api/restaurants/5','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','DELETE','/api/restaurants/5',200,9,'2025-12-14 17:07:45'),
(61,'delete','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'DELETE /api/restaurants/2','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','DELETE','/api/restaurants/2',200,5,'2025-12-14 17:07:48'),
(62,'delete','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'DELETE /api/restaurants/1','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','DELETE','/api/restaurants/1',200,6,'2025-12-14 17:07:51'),
(63,'delete','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'DELETE /api/restaurants/4','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','DELETE','/api/restaurants/4',200,6,'2025-12-14 17:07:55'),
(64,'delete','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'DELETE /api/restaurants/3','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','DELETE','/api/restaurants/3',200,4,'2025-12-14 17:08:01'),
(65,'create','restaurants',1,'admin','admin',NULL,NULL,NULL,NULL,NULL,'POST /api/restaurants','31.223.127.160','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0','POST','/api/restaurants',200,5,'2025-12-14 17:08:32'),
(66,'login','auth',1,'admin','Halil İbrahim Küçükarslan',1,'admin','Halil İbrahim Küçükarslan',NULL,NULL,'Admin girişi başarılı: Halil İbrahim Küçükarslan','31.223.9.94','Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1','POST','/api/auth/admin/login',NULL,NULL,'2025-12-14 17:13:56'),
(67,'login','auth',NULL,'system',NULL,NULL,NULL,NULL,NULL,NULL,'POST /api/auth/admin/login','31.223.9.94','Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1','POST','/api/auth/admin/login',200,89,'2025-12-14 17:13:56');
/*!40000 ALTER TABLE `system_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tour_menu_exclusions`
--

DROP TABLE IF EXISTS `tour_menu_exclusions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `tour_menu_exclusions` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `tour_id` int(10) unsigned NOT NULL,
  `menu_item_id` int(10) unsigned NOT NULL,
  `reason` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_exclusion` (`tour_id`,`menu_item_id`),
  KEY `idx_tour` (`tour_id`),
  KEY `idx_menu_item` (`menu_item_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tour_menu_exclusions`
--

LOCK TABLES `tour_menu_exclusions` WRITE;
/*!40000 ALTER TABLE `tour_menu_exclusions` DISABLE KEYS */;
/*!40000 ALTER TABLE `tour_menu_exclusions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tour_participant_history`
--

DROP TABLE IF EXISTS `tour_participant_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `tour_participant_history` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `tour_id` int(11) NOT NULL,
  `participant_id` int(11) NOT NULL,
  `tour_name` varchar(255) DEFAULT NULL,
  `participant_name` varchar(255) DEFAULT NULL,
  `seat_number` int(11) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `tour_start_date` date DEFAULT NULL,
  `tour_end_date` date DEFAULT NULL,
  `joined_at` timestamp NULL DEFAULT current_timestamp(),
  `completed_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_participant` (`participant_id`),
  KEY `idx_tour` (`tour_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tour_participant_history`
--

LOCK TABLES `tour_participant_history` WRITE;
/*!40000 ALTER TABLE `tour_participant_history` DISABLE KEYS */;
INSERT INTO `tour_participant_history` VALUES
(1,1,1,'Kapadokya Kültür Turu - Ocak 2025','Ali Yılmaz',3,NULL,'2025-01-15','2025-01-20','2025-12-14 08:30:09','2025-12-14 08:38:36');
/*!40000 ALTER TABLE `tour_participant_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tour_participants`
--

DROP TABLE IF EXISTS `tour_participants`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `tour_participants` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `tour_id` int(10) unsigned NOT NULL,
  `participant_id` int(10) unsigned NOT NULL,
  `seat_number` int(10) unsigned DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `joined_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_tour_participant` (`tour_id`,`participant_id`),
  KEY `participant_id` (`participant_id`),
  CONSTRAINT `tour_participants_ibfk_1` FOREIGN KEY (`tour_id`) REFERENCES `tours` (`id`) ON DELETE CASCADE,
  CONSTRAINT `tour_participants_ibfk_2` FOREIGN KEY (`participant_id`) REFERENCES `participants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tour_participants`
--

LOCK TABLES `tour_participants` WRITE;
/*!40000 ALTER TABLE `tour_participants` DISABLE KEYS */;
INSERT INTO `tour_participants` VALUES
(3,3,2,1,NULL,'2025-12-07 20:50:22'),
(5,3,3,2,NULL,'2025-12-07 21:27:00'),
(6,5,5,1,NULL,'2025-12-10 17:44:54'),
(7,5,6,2,NULL,'2025-12-10 17:50:28'),
(9,5,1,5,NULL,'2025-12-14 16:45:12');
/*!40000 ALTER TABLE `tour_participants` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tour_restaurants`
--

DROP TABLE IF EXISTS `tour_restaurants`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `tour_restaurants` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `tour_id` int(10) unsigned NOT NULL,
  `restaurant_id` int(10) unsigned NOT NULL,
  `visit_date` date NOT NULL,
  `meal_type` enum('breakfast','lunch','dinner') NOT NULL DEFAULT 'dinner',
  `notes` text DEFAULT NULL,
  `is_confirmed` tinyint(1) DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_tour_restaurant_date_meal` (`tour_id`,`restaurant_id`,`visit_date`,`meal_type`),
  KEY `restaurant_id` (`restaurant_id`),
  CONSTRAINT `tour_restaurants_ibfk_1` FOREIGN KEY (`tour_id`) REFERENCES `tours` (`id`) ON DELETE CASCADE,
  CONSTRAINT `tour_restaurants_ibfk_2` FOREIGN KEY (`restaurant_id`) REFERENCES `restaurants` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tour_restaurants`
--

LOCK TABLES `tour_restaurants` WRITE;
/*!40000 ALTER TABLE `tour_restaurants` DISABLE KEYS */;
INSERT INTO `tour_restaurants` VALUES
(1,1,1,'2025-01-15','dinner','Test notu',1,'2025-12-07 19:14:15','2025-12-07 20:19:05'),
(2,1,2,'2025-01-16','lunch',NULL,1,'2025-12-07 19:14:15','2025-12-07 19:14:15'),
(4,5,6,'2026-05-02','dinner',NULL,0,'2025-12-10 17:45:46','2025-12-10 17:45:46'),
(6,5,8,'2026-05-03','lunch',NULL,0,'2025-12-10 18:46:11','2025-12-10 18:46:11'),
(7,5,7,'2026-05-04','lunch',NULL,0,'2025-12-10 18:46:36','2025-12-10 18:46:36'),
(8,5,9,'2026-05-05','lunch',NULL,0,'2025-12-10 18:53:30','2025-12-10 18:53:30'),
(9,5,10,'2026-05-05','dinner',NULL,0,'2025-12-10 18:55:30','2025-12-10 18:55:30'),
(10,5,11,'2026-05-06','lunch',NULL,0,'2025-12-10 19:07:58','2025-12-10 19:07:58'),
(11,5,12,'2026-05-07','dinner',NULL,0,'2025-12-10 19:13:47','2025-12-10 19:14:15'),
(12,5,13,'2026-05-08','dinner',NULL,0,'2025-12-10 19:27:22','2025-12-10 19:27:22');
/*!40000 ALTER TABLE `tour_restaurants` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tours`
--

DROP TABLE IF EXISTS `tours`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `tours` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `region_id` int(10) unsigned NOT NULL,
  `name` varchar(200) NOT NULL,
  `description` text DEFAULT NULL,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `max_participants` int(11) DEFAULT 50,
  `status` enum('draft','planned','active','completed','cancelled') DEFAULT 'draft',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `region_id` (`region_id`),
  CONSTRAINT `tours_ibfk_1` FOREIGN KEY (`region_id`) REFERENCES `regions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tours`
--

LOCK TABLES `tours` WRITE;
/*!40000 ALTER TABLE `tours` DISABLE KEYS */;
INSERT INTO `tours` VALUES
(1,1,'Kapadokya Kültür Turu - Ocak 2025','Balon, peribacaları ve yerel lezzetler','2025-01-15','2025-01-20',50,'completed','2025-12-07 19:14:15','2025-12-14 08:38:36'),
(2,1,'Kapadokya Kültür Turu - Ocak 2025 (Kopya)','Balon, peribacaları ve yerel lezzetler','2025-03-01','2025-03-10',50,'completed','2025-12-07 20:26:07','2025-12-14 09:34:56'),
(3,1,'Kapadokya Kültür Turu - Aralık 2025','Balon, peribacaları ve yerel lezzetler','2025-12-14','2025-12-21',50,'active','2025-12-07 20:26:40','2025-12-14 09:34:56'),
(5,3,'2-9 MAYIS 2026 GÜNEYDOĞU TUR','','2026-05-02','2026-05-09',50,'planned','2025-12-10 17:44:29','2025-12-14 10:27:13');
/*!40000 ALTER TABLE `tours` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2025-12-14 18:59:37
