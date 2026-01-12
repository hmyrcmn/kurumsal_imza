# 🚀 DEPLOYMENT REHBERI - Üretim Sunucusuna Yükleme

Bu rehber, İMZA OLUŞTURUCU uygulamasını bir üretim sunucusuna (AWS, DigitalOcean, Azure vb.) yüklemek için adım adım talimatlar sağlar.

---

## 📋 Ön Gereksinimler

### Sunucu Özellikleri:
- **İşletim Sistemi**: Ubuntu 22.04 LTS (önerilen)
- **RAM**: Minimum 2GB, İdeal 4GB+
- **Depolama**: 50GB SSD
- **Bağlantı**: 1GB+ internet hızı

### Yazılımlar:
- Node.js >= 20.0.0
- MySQL 8.0+
- Nginx (Reverse Proxy)
- Git

---

## 1️⃣ SUNUCU HAZIRLIĞI

### Adım 1.1: Temel Sistem Güncellemesi

```bash
# SSH bağlantısı yap
ssh root@your.server.ip

# Sistem paketlerini güncelle
sudo apt update
sudo apt upgrade -y

# Gerekli araçları yükle
sudo apt install -y wget curl git unzip

# Timezone ayarla
sudo timedatectl set-timezone Europe/Istanbul

# UFW Firewall aktifleştir
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

### Adım 1.2: Node.js Kurulumu

```bash
# NodeSource repository ekle
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -

# Node.js yükle
sudo apt install -y nodejs

# Sürümleri kontrol et
node --version    # v22.x.x
npm --version     # 10.x.x
```

### Adım 1.3: MySQL Kurulumu

```bash
# MySQL Server yükle
sudo apt install -y mysql-server mysql-client

# MySQL başlat
sudo systemctl start mysql
sudo systemctl enable mysql

# Güvenlik yapılandırması
sudo mysql_secure_installation

# MySQL'de login yap
sudo mysql -u root
```

```sql
-- Veritabanı oluştur
CREATE DATABASE yee_imza_prod 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

-- Kullanıcı oluştur
CREATE USER 'imza_app'@'localhost' 
IDENTIFIED BY 'very_strong_password_123!@#_CHANGE_THIS';

-- İzinleri ver
GRANT ALL PRIVILEGES ON yee_imza_prod.* 
TO 'imza_app'@'localhost';

FLUSH PRIVILEGES;

-- Veritabanını kontrol et
SHOW DATABASES;

-- Çıkış
EXIT;
```

### Adım 1.4: Nginx Kurulumu

```bash
# Nginx yükle
sudo apt install -y nginx

# Başlat ve enable yap
sudo systemctl start nginx
sudo systemctl enable nginx

# Durumu kontrol et
sudo systemctl status nginx
# http://your.server.ip adresini ziyaret et (Nginx hoşgeldiniz sayfası görülmeli)
```

---

## 2️⃣ PROJEYİ SUNUCUYA YÜKLE

### Adım 2.1: Proje Dosyalarını Klonla

```bash
# /var/www dizinine git
cd /var/www

# Repoyu klonla
sudo git clone https://github.com/yunusemreinstitutegithub/imza.yee.org.tr.git

# Permissionları ayarla
sudo chown -R $USER:$USER imza.yee.org.tr
cd imza.yee.org.tr

# Branchi kontrol et
git branch -a
git checkout moduler  # veya production branch
```

### Adım 2.2: Backend Kurulumu

```bash
cd backend

# .env dosyasını oluştur
cp ../.env.example .env

# .env'i prodüksyon için düzenle
nano .env
```

**Önemli .env Ayarları:**
```env
# SERVER
HOST=0.0.0.0
PORT=1337

# DATABASE (MySQL)
DATABASE_CLIENT=mysql
DATABASE_HOST=127.0.0.1
DATABASE_PORT=3306
DATABASE_NAME=yee_imza_prod
DATABASE_USERNAME=imza_app
DATABASE_PASSWORD=very_strong_password_123!@#_CHANGE_THIS
DATABASE_SSL=false
DATABASE_POOL_MIN=5
DATABASE_POOL_MAX=20

# SECURITY (Yeni anahtarlar oluştur!)
APP_KEYS=key1,key2,key3  # Benzersiz değerler
ADMIN_JWT_SECRET=your-new-admin-jwt-secret-32-chars
API_TOKEN_SALT=your-new-api-token-salt-32-chars
TRANSFER_TOKEN_SALT=your-new-transfer-token-salt-32-chars
ENCRYPTION_KEY=your-new-encryption-key-32-chars

# LDAP (Kurumsal ortamın değerlerine uyarla)
LDAP_URL=ldaps://172.176.0.20:636
LDAP_BASE_DN=dc=example,dc=com
LDAP_DOMAIN=example.com

# CORS
CORS_ORIGIN=https://imza.yee.org.tr

# ENVIRONMENT
NODE_ENV=production
```

**Yeni güvenlik anahtarları oluştur:**
```bash
# Node.js ile random key oluştur
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# Çıktıyı yukarıda kopyala
```

```bash
# npm paketlerini yükle (production mode)
npm install --production

# Build et
npm run build

# Yükleme kontrol et
npm list @strapi/strapi
```

### Adım 2.3: Frontend Kurulumu

```bash
cd ../frontend

# .env dosyasını oluştur
cp ../.env.example .env

# Dosyayı düzenle
nano .env
```

**Frontend .env:**
```env
VITE_API_URL=https://api.imza.yee.org.tr
VITE_ENV=production
```

```bash
# npm paketlerini yükle
npm install --production

# Build et
npm run build

# Build dosyalarını kontrol et
ls -la build/
```

---

## 3️⃣ SYSTEMD SERVİCLERİNİ AYARLA

### Adım 3.1: Backend Service

```bash
sudo nano /etc/systemd/system/strapi-backend.service
```

Aşağıdaki içeriği yapıştır:

```ini
[Unit]
Description=Strapi Backend Service - İMZA OLUŞTURUCU
After=network.target mysql.service
Wants=mysql.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/imza.yee.org.tr/backend
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

# Environment variables
Environment="NODE_ENV=production"
Environment="PATH=/usr/local/bin:/usr/bin:/bin"

# Resource limits
LimitNOFILE=65535
LimitNPROC=65535

[Install]
WantedBy=multi-user.target
```

```bash
# Service'i etkinleştir
sudo systemctl daemon-reload
sudo systemctl enable strapi-backend
sudo systemctl start strapi-backend

# Durumu kontrol et
sudo systemctl status strapi-backend

# Logları görüntüle
sudo journalctl -u strapi-backend -f

# Ctrl+C ile çıkış
```

---

## 4️⃣ NGINX KONFIGÜRASYONU

### Adım 4.1: Backend Proxy

```bash
sudo nano /etc/nginx/sites-available/api.imza.yee.org.tr
```

```nginx
upstream strapi_backend {
    server 127.0.0.1:1337;
    keepalive 64;
}

server {
    listen 80;
    listen [::]:80;
    server_name api.imza.yee.org.tr;
    
    # HTTP'den HTTPS'ye yönlendir (SSL sonrası)
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name api.imza.yee.org.tr;

    # SSL Sertifikaları (Let's Encrypt - sonra eklenecek)
    ssl_certificate /etc/letsencrypt/live/api.imza.yee.org.tr/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.imza.yee.org.tr/privkey.pem;
    
    # SSL Best Practices
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options nosniff;
    add_header X-Frame-Options SAMEORIGIN;

    # Logging
    access_log /var/log/nginx/strapi_backend_access.log;
    error_log /var/log/nginx/strapi_backend_error.log;

    # Client upload size
    client_max_body_size 100M;

    location / {
        proxy_pass http://strapi_backend;
        proxy_http_version 1.1;
        
        # Headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # Buffering
        proxy_buffering on;
        proxy_buffer_size 4k;
        proxy_buffers 8 4k;
        proxy_busy_buffers_size 8k;
    }

    # Cache static files
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        proxy_pass http://strapi_backend;
    }
}
```

### Adım 4.2: Frontend Proxy

```bash
sudo nano /etc/nginx/sites-available/imza.yee.org.tr
```

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name imza.yee.org.tr;
    
    root /var/www/imza.yee.org.tr/frontend/build;
    index index.html;

    # HTTP'den HTTPS'ye yönlendir
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name imza.yee.org.tr;

    root /var/www/imza.yee.org.tr/frontend/build;
    index index.html;

    # SSL Sertifikaları
    ssl_certificate /etc/letsencrypt/live/imza.yee.org.tr/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/imza.yee.org.tr/privkey.pem;
    
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options nosniff;
    add_header X-Frame-Options SAMEORIGIN;

    # Logging
    access_log /var/log/nginx/frontend_access.log;
    error_log /var/log/nginx/frontend_error.log;

    # SvelteKit fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Static files caching
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # API proxy (Frontend'ten backend çağrıları)
    location /api/ {
        proxy_pass http://127.0.0.1:1337;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Adım 4.3: Nginx'i Etkinleştir

```bash
# Siteyi etkinleştir
sudo ln -s /etc/nginx/sites-available/api.imza.yee.org.tr /etc/nginx/sites-enabled/
sudo ln -s /etc/nginx/sites-available/imza.yee.org.tr /etc/nginx/sites-enabled/

# Default site'ı kaldır (opsiyonel)
sudo rm /etc/nginx/sites-enabled/default

# Konfigürasyonu test et
sudo nginx -t
# "successful" görmeli

# Nginx'i yeniden başlat
sudo systemctl restart nginx
```

---

## 5️⃣ SSL SERTIFIKASI (Let's Encrypt)

### Adım 5.1: Certbot Kurulumu

```bash
# Certbot yükle
sudo apt install -y certbot python3-certbot-nginx

# Sertifika al
sudo certbot certonly --nginx -d api.imza.yee.org.tr
sudo certbot certonly --nginx -d imza.yee.org.tr

# Otomatik yenileme (cron job)
sudo systemctl enable certbot.timer
sudo systemctl start certbot.timer

# Yenileme testini yap
sudo certbot renew --dry-run
```

---

## 6️⃣ FIREWALL KURALLARINI AYARLA

```bash
# SSH
sudo ufw allow 22/tcp

# HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# MySQL (sadece localhost'tan)
sudo ufw allow from 127.0.0.1 to any port 3306

# Diğer portları kapat
sudo ufw default deny incoming

# Status kontrol et
sudo ufw status
```

---

## 7️⃣ VERİTABANI OPTİMİZASYONU

```bash
# my.cnf'i düzenle (üretim ayarları)
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf
```

Ekle/Düzenle:
```ini
[mysqld]
max_connections=1000
innodb_buffer_pool_size=2G
innodb_log_file_size=512M
slow_query_log=ON
slow_query_log_file=/var/log/mysql/slow.log
long_query_time=2
```

```bash
# MySQL'i yeniden başlat
sudo systemctl restart mysql
```

---

## 8️⃣ MONİTORİNG VE LOGGING

### Adım 8.1: Uygulamaları İzle

```bash
# Backend service'inin durumu
sudo systemctl status strapi-backend

# Logları izle (real-time)
sudo journalctl -u strapi-backend -f

# Nginx logları
sudo tail -f /var/log/nginx/strapi_backend_access.log
sudo tail -f /var/log/nginx/frontend_access.log

# Sistem kaynakları
htop
# RAM, CPU, I/O kullanımını gözlemle
```

### Adım 8.2: Hata E-posta Uyarıları (Opsiyonel)

```bash
# Postfix kurulumu (mail gönderimi için)
sudo apt install -y postfix

# Service loglarında hata varsa email gönder
# (cron job ile otomatik)
```

---

## 9️⃣ YEDEKLEMELERİ AYARLA

### Adım 9.1: Otomatik Yedekleme Script'i

```bash
# Yedek dizini oluştur
sudo mkdir -p /backups/yee-imza
sudo chown www-data:www-data /backups/yee-imza

# Yedekleme script'i
sudo nano /usr/local/bin/backup-yee-imza.sh
```

```bash
#!/bin/bash

BACKUP_DIR="/backups/yee-imza"
DB_USER="imza_app"
DB_PASS="very_strong_password_123!@#_CHANGE_THIS"
DB_NAME="yee_imza_prod"
DATE=$(date +%Y%m%d_%H%M%S)

# Veritabanı yedekle
mysqldump -u $DB_USER -p$DB_PASS $DB_NAME | gzip > $BACKUP_DIR/db_backup_$DATE.sql.gz

# Proje dosyalarını yedekle
tar -czf $BACKUP_DIR/project_backup_$DATE.tar.gz /var/www/imza.yee.org.tr

# 30 günden eski dosyaları sil
find $BACKUP_DIR -name "*.gz" -mtime +30 -delete

echo "Backup completed: $DATE"
```

```bash
# Script'i çalıştırılabilir yap
sudo chmod +x /usr/local/bin/backup-yee-imza.sh

# Cron job ekle (her gün 2:00'de)
sudo crontab -e

# Ekle:
0 2 * * * /usr/local/bin/backup-yee-imza.sh >> /var/log/yee-imza-backup.log 2>&1
```

---

## 🔟 SON KONTROLLER

```bash
# 1. Backend health check
curl https://api.imza.yee.org.tr/api/health

# 2. Frontend yükleniyor mu?
curl https://imza.yee.org.tr

# 3. Veritabanı bağlantısı
mysql -u imza_app -p -h 127.0.0.1 yee_imza_prod -e "SELECT 1;"

# 4. Service'ler çalışıyor mu?
sudo systemctl status strapi-backend
sudo systemctl status nginx
sudo systemctl status mysql

# 5. Firewall kontrol
sudo ufw status

# 6. SSL sertifikaları geçerli
echo | openssl s_client -servername api.imza.yee.org.tr -connect api.imza.yee.org.tr:443 2>/dev/null | openssl x509 -noout -dates
```

---

## 🆘 TROUBLESHOOTING

### Backend yapamıyor hata veriyor:
```bash
sudo systemctl restart strapi-backend
sudo journalctl -u strapi-backend -e
```

### Nginx konfigürasyonu hatası:
```bash
sudo nginx -t  # Hata mesajını görmek için
sudo systemctl restart nginx
```

### SSL sertifikası hatası:
```bash
sudo certbot renew --force-renewal
sudo systemctl restart nginx
```

### Veritabanı bağlantısı hatası:
```bash
mysql -u imza_app -p
# Şifreyi gir
SELECT 1;  # Testi yap
EXIT;
```

---

## ✅ DEPLOYMENT TAMAMLANDı

🎉 Başarıyla yüklemeyi tamamladınız!

- **Frontend**: https://imza.yee.org.tr
- **Backend**: https://api.imza.yee.org.tr
- **Admin**: https://api.imza.yee.org.tr/admin

Devam etmek için bkz: [README.md](./README.md)
