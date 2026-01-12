# 🗄️ VERITABANI KURULUM VE KONFIGÜRASYON REHBERI

## Desteklenen Veritabanı Sistemleri

Bu proje aşağıdaki veritabanı sistemlerini destekler:

- ✅ **MySQL** 8.0+ (Önerilen - Üretim)
- ✅ **PostgreSQL** 12+ (Alternative)
- ✅ **SQLite** 3.0+ (Geliştirme/Testing)

---

## 1. MySQL KURULUMU VE AYARLANMASI

### Adım 1.1: MySQL Sunucusunu Kur

#### Ubuntu/Debian:
```bash
sudo apt update
sudo apt install -y mysql-server mysql-client
sudo mysql_secure_installation  # İlk kurulum güvenlik sihirbazı
sudo systemctl start mysql
sudo systemctl enable mysql
```

#### macOS (Homebrew):
```bash
brew install mysql
brew services start mysql
mysql_secure_installation
```

#### Windows:
- MySQL 8.0 Community Server'i indir: https://dev.mysql.com/downloads/mysql/
- Installer'ı çalıştır ve kurulum sihirbazını takip et
- Geliştirici varsayılanını seç

### Adım 1.2: Veritabanı ve Kullanıcı Oluştur

```bash
# MySQL CLI'ye gir (root olarak)
mysql -u root -p

# Aşağıdaki komutları çalıştır:
```

```sql
-- 1. Veritabanı oluştur (UTF-8MB4 ile Unicode desteği)
CREATE DATABASE yee_imza_db 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

-- 2. Uygulama kullanıcısı oluştur (geliştirme)
CREATE USER 'strapi_user'@'localhost' 
IDENTIFIED BY 'dev_password_123!@#';

-- 3. Tüm izinleri ver
GRANT ALL PRIVILEGES ON yee_imza_db.* 
TO 'strapi_user'@'localhost';

-- 4. (Üretim) Uzaktan erişim için kullanıcı
CREATE USER 'strapi_app'@'%' 
IDENTIFIED BY 'prod_password_securekey_123!@#';

GRANT ALL PRIVILEGES ON yee_imza_db.* 
TO 'strapi_app'@'%';

-- 5. Değişiklikleri uygula
FLUSH PRIVILEGES;

-- 6. Doğrula (isteğe bağlı)
SELECT User, Host FROM mysql.user WHERE User LIKE 'strapi%';

EXIT;
```

### Adım 1.3: Strapi'yi MySQL'e Bağla

Backend `.env` dosyasını düzenle:

```env
# ========== DATABASE CONFIGURATION ==========
DATABASE_CLIENT=mysql
DATABASE_HOST=localhost
DATABASE_PORT=3306
DATABASE_NAME=yee_imza_db
DATABASE_USERNAME=strapi_user
DATABASE_PASSWORD=dev_password_123!@#
DATABASE_SSL=false

# Veritabanı havuzu (concurrent connections)
DATABASE_POOL_MIN=2      # Minimum bağlantı
DATABASE_POOL_MAX=10     # Maximum bağlantı
DATABASE_CONNECTION_TIMEOUT=60000  # 60 saniye
```

### Adım 1.4: İlk Kurulum

```bash
cd backend

# npm paketlerini yükle
npm install

# Veritabanını başlat (Strapi otomatik migration çalıştırır)
npm run build

# Sunucuyu başlat
npm run dev
```

**Kontrol et**: http://localhost:1337/admin (Admin paneli açılmalı)

---

## 2. PostgreSQL KURULUMU (Alternatif)

### Adım 2.1: PostgreSQL Kurulumu

#### Ubuntu/Debian:
```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

#### macOS:
```bash
brew install postgresql
brew services start postgresql
```

### Adım 2.2: Veritabanı ve Kullanıcı Oluştur

```bash
# PostgreSQL CLI'ye gir
sudo -u postgres psql

# Aşağıdaki komutları çalıştır:
```

```sql
-- 1. Veritabanı oluştur
CREATE DATABASE yee_imza_db 
ENCODING 'UTF8' 
TEMPLATE template0;

-- 2. Kullanıcı oluştur
CREATE USER strapi_user WITH 
PASSWORD 'dev_password_123!@#';

-- 3. İzinleri ver
GRANT ALL PRIVILEGES ON DATABASE yee_imza_db 
TO strapi_user;

-- 4. Schema izinleri
ALTER DEFAULT PRIVILEGES 
IN SCHEMA public 
GRANT ALL ON TABLES TO strapi_user;

-- 5. Çıkış
\q
```

### Adım 2.3: Strapi'yi PostgreSQL'e Bağla

`.env` dosyasını güncelleştir:

```env
DATABASE_CLIENT=postgres
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=yee_imza_db
DATABASE_USERNAME=strapi_user
DATABASE_PASSWORD=dev_password_123!@#
DATABASE_SSL=false
DATABASE_SCHEMA=public
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10
```

---

## 3. SQLite KURULUMU (Geliştirme)

SQLite zaten Node.js paketlerinde dahil gelir, ek kurulum gerekmez.

### Geliştirme Ortamında:

```env
# .env
DATABASE_CLIENT=sqlite
DATABASE_FILENAME=.tmp/data.db
```

Bu kurulum:
- Veritabanını `.tmp/data.db` dosyasında depolar
- Node modules yüklenirse otomatik oluşur
- Üretim için **kullanmayın**

---

## 4. VERİTABANI TABLOLARı VE ŞEMALARI

Strapi tüm tabloları otomatik oluşturur, fakat işte yapı:

### Tablo: `signatures`
```sql
CREATE TABLE IF NOT EXISTS signatures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  documentId VARCHAR(255),
  name VARCHAR(255),
  surname VARCHAR(255),
  email VARCHAR(255) UNIQUE NOT NULL,
  extension VARCHAR(10),
  mobilePhone VARCHAR(20),
  job_title INT REFERENCES job_titles(id),
  unit INT REFERENCES units(id),
  location INT REFERENCES locations(id),
  publishedAt DATETIME NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_createdAt (createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Tablo: `job_titles`
```sql
CREATE TABLE IF NOT EXISTS job_titles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  documentId VARCHAR(255),
  titleTR VARCHAR(255) NOT NULL,
  titleEN VARCHAR(255),
  publishedAt DATETIME NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_titleTR (titleTR)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Tablo: `units`
```sql
CREATE TABLE IF NOT EXISTS units (
  id INT AUTO_INCREMENT PRIMARY KEY,
  documentId VARCHAR(255),
  name VARCHAR(255) NOT NULL,
  publishedAt DATETIME NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Tablo: `locations`
```sql
CREATE TABLE IF NOT EXISTS locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  documentId VARCHAR(255),
  title VARCHAR(255) NOT NULL,
  adress TEXT,
  postalCode VARCHAR(10),
  city VARCHAR(255),
  country VARCHAR(255),
  fixedPhone VARCHAR(20),
  fax VARCHAR(20),
  website VARCHAR(255),
  mapLink TEXT,
  publishedAt DATETIME NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_title (title)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Tablo: `activity_logs`
```sql
CREATE TABLE IF NOT EXISTS activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  documentId VARCHAR(255),
  action VARCHAR(50),
  email VARCHAR(255) NOT NULL,
  emailPrefix VARCHAR(255),
  emailDomain VARCHAR(255),
  name VARCHAR(255),
  surname VARCHAR(255),
  jobTitle VARCHAR(255),
  unit VARCHAR(255),
  location VARCHAR(255),
  extension VARCHAR(10),
  mobilePhone VARCHAR(20),
  signatureId INT,
  ipAddress VARCHAR(45),
  userAgent TEXT,
  source VARCHAR(50),
  details JSON,
  timestamp DATETIME,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_action (action),
  INDEX idx_timestamp (timestamp)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Tablo: `signature_settings`
```sql
CREATE TABLE IF NOT EXISTS signature_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  documentId VARCHAR(255),
  emailDomain VARCHAR(255),
  mainLogoUrl TEXT,
  webUrl VARCHAR(255),
  mapIconUrl TEXT,
  facebookUrl VARCHAR(255),
  twitterUrl VARCHAR(255),
  instagramUrl VARCHAR(255),
  youtubeUrl VARCHAR(255),
  flickrUrl VARCHAR(255),
  iconFacebookUrl TEXT,
  iconTwitterUrl TEXT,
  iconInstagramUrl TEXT,
  iconYoutubeUrl TEXT,
  iconFlickrUrl TEXT,
  triggerKeywords JSON,
  defaultUnits JSON,
  publishedAt DATETIME NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 5. VERİTABANI YEDEĞİ ALMA

### MySQL Yedek Almak:

```bash
# Tüm veritabanını yedekle
mysqldump -u strapi_user -p yee_imza_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Yedekten geri yüklemek
mysql -u strapi_user -p yee_imza_db < backup_20250112_140530.sql

# Belirli bir tabloyu yedeklemek
mysqldump -u strapi_user -p yee_imza_db signatures activity_logs > backup_important.sql
```

### Otomatik Yedekleme (Cron Job):

```bash
# crontab düzenleme
crontab -e

# Günde 2:00'de yedek al (7 gün saklı tut)
0 2 * * * mysqldump -u strapi_user -p'password' yee_imza_db | gzip > /backups/db_$(date +\%Y\%m\%d).sql.gz && find /backups -name "db_*.sql.gz" -mtime +7 -delete
```

---

## 6. VERİTABANI OPTİMİZASYONU

### Tablo Optimizasyonu:

```sql
-- Tüm tabloları optimize et
OPTIMIZE TABLE signatures, job_titles, units, locations, activity_logs, signature_settings;

-- Fragmentation'ı kontrol et
SELECT 
  TABLE_NAME,
  ROUND(((data_length + index_length) / 1024 / 1024), 2) AS Size_MB,
  ROUND((data_free / 1024 / 1024), 2) AS Free_MB
FROM information_schema.tables
WHERE table_schema = 'yee_imza_db';
```

### İndeks Kontrolü:

```sql
-- Activity logs için hızlı arama indeksleri
CREATE INDEX idx_email_action ON activity_logs(email, action);
CREATE INDEX idx_timestamp_desc ON activity_logs(timestamp DESC);

-- Signature kontrol
EXPLAIN SELECT * FROM signatures WHERE email = 'test@example.com';
```

### Eski Logları Temizle:

```sql
-- 90 günden eski logları sil
DELETE FROM activity_logs 
WHERE DATE(createdAt) < DATE_SUB(NOW(), INTERVAL 90 DAY);

-- Sil ve optimize et
OPTIMIZE TABLE activity_logs;
```

---

## 7. SORUN GİDERME

### Problem: Veritabanına Bağlanamıyorum

```bash
# Bağlantıyı test et
mysql -u strapi_user -p'password' -h localhost yee_imza_db

# Daha ayrıntılı:
mysql -u strapi_user -p \
  -h 127.0.0.1 \
  -P 3306 \
  -D yee_imza_db \
  -e "SELECT 1;"
```

### Problem: "Access denied for user 'strapi_user'@'localhost'"

```bash
# Kullanıcı izinlerini kontrol et
mysql -u root -p

# İzinleri yenile
GRANT ALL PRIVILEGES ON yee_imza_db.* TO 'strapi_user'@'localhost';
FLUSH PRIVILEGES;
```

### Problem: "Disk space low"

```bash
# Veritabanı boyutunu kontrol et
SELECT 
  SUM(ROUND(((data_length + index_length) / 1024 / 1024))) AS DB_Size_MB
FROM information_schema.tables
WHERE table_schema = 'yee_imza_db';

# Eski logları temizle
DELETE FROM activity_logs WHERE DATE(createdAt) < DATE_SUB(NOW(), INTERVAL 60 DAY);
```

---

## 8. ÜRETIM IÇIN BEST PRACTICES

✅ **Minimum Requirements:**
- MySQL 8.0.23+
- 2GB RAM (database sunucusu)
- Dedicated SSD (I/O performansı)

✅ **Configuration:**
```sql
-- my.cnf (üretim ayarları)
[mysqld]
max_connections=500
innodb_buffer_pool_size=2G
innodb_log_file_size=512M
query_cache_type=0
query_cache_size=0
slow_query_log=ON
slow_query_log_file=/var/log/mysql/slow.log
long_query_time=2
```

✅ **Güvenlik:**
```bash
# Uzaktan erişimi kısıtla
sudo ufw allow from 10.0.0.0/8 to any port 3306
sudo ufw deny from any to any port 3306

# Yedeklemeleri şifrele
mysqldump --single-transaction -u user -p db | gzip | openssl enc -aes-256-cbc > backup.sql.gz.enc
```

✅ **Monitoring:**
```bash
# Bağlantı sayısını kontrol et
mysql -u root -p -e "SHOW PROCESSLIST;"

# Veritabanı boyutunu takip et
watch -n 60 'mysql -u root -p -e "SELECT SUM(ROUND(((data_length + index_length) / 1024 / 1024))) FROM information_schema.tables WHERE table_schema = \"yee_imza_db\";'
```

---

## 9. VERİTABANı MİGRASYONU (SQLite'dan MySQL'e)

```bash
# 1. SQLite'dan dışa aktarım
sqlite3 .tmp/data.db .dump > sqlite_export.sql

# 2. SQLite dump'ını MySQL uyumlu hale dönüştür
sed -i "s/PRAGMA/-- PRAGMA/g" sqlite_export.sql
sed -i "s/autoincrement/AUTO_INCREMENT/g" sqlite_export.sql

# 3. MySQL'e içe aktarım
mysql -u strapi_user -p yee_imza_db < sqlite_export.sql

# 4. İndeksleri yeniden oluştur
mysql -u strapi_user -p yee_imza_db < create_indexes.sql
```

---

## Sonraki Adımlar

1. ✅ Backend `.env` dosyasını ayarladın
2. ✅ Veritabanını oluşturdun
3. ✅ Strapi'yi başlattın
4. 👉 Admin Panelinde ilk ayarları yap: http://localhost:1337/admin
5. 👉 Signature-Setting'de kurum bilgilerini doldur
6. 👉 Job Titles, Units, Locations ekle
