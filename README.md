# 📧 İMZA OLUŞTURUCU (Signature Generator)

> **Yunus Emre Enstitüsü için Kurumsal E-Posta İmzası Yönetim Sistemi**
>
> Kapsamlı bir web uygulaması, kullanıcıların kurumsal e-posta imzalarını otomatik olarak oluşturmasını ve yönetmesini sağlar.
> ## 📂 Branch Bilgisi
- [neww branch (default, son versiyon)](https://github.com/yunusemreinstitutegithub/imza.yee.org.tr/tree/neww)
- moduler branch (eski sürüm, artık aktif değil)


---

## 📋 İçindekiler

- [Proje Özeti](#proje-özeti)
- [Teknoloji Stack](#teknoloji-stack)
- [Sistem Mimarisi](#sistem-mimarisi)
- [Kurulum & Ayarlar](#kurulum--ayarlar)
- [Veri Tabanı Uyumluluğu](#veri-tabanı-uyumluluğu)
- [API Endpoints](#api-endpoints)
- [İş Akışları (Workflows)](#iş-akışları-workflows)
- [Ortam Değişkenleri](#ortam-değişkenleri)
- [Sunucuya Yükleme (Deployment)](#sunucuya-yükleme-deployment)
- [Sorun Giderme](#sorun-giderme)

---

## 🎯 Proje Özeti

**İMZA OLUŞTURUCU**, kullanıcıların aşağıdaki işlemleri yapmasını sağlayan modern bir web uygulamasıdır:

✅ **Dinamik İmza Oluşturma**: Kişisel bilgiler, iş unvanı, lokasyon ve iletişim bilgilerini girişle profesyonel HTML e-posta imzası üretme

✅ **LDAP Entegrasyonu**: Kurumsal Active Directory ile otomatik kimlik doğrulama (Türk kurumları için optimize edilmiş)

✅ **Akıllı Veri Yönetimi**: Unvan, birim ve lokasyon bilgilerinin otomatik yüklenmesi ve sıralanması

✅ **Activity Logging**: Tüm imza oluşturma işlemlerinin kayıt altına alınması (IP adresi, user agent, timestamp ile)

✅ **Responsive Design**: Mobil, tablet ve masaüstü cihazlarda sorunsuz çalışma

✅ **Gerçek Zamanlı Önizleme**: Form doldurulurken imzanın mail istemcisindeki görünüşünü görebilme

---

## 🏗️ Teknoloji Stack

### **Backend** (`/backend`)
- **Framework**: Strapi v5.31.2 (Headless CMS)
- **Runtime**: Node.js ≥20.0.0 ≤24.x.x
- **Veritabanı**: MySQL 8.0+ veya SQLite3 (geliştirme ortamı)
- **LDAP Client**: activedirectory2 v2.2.0
- **ORM**: Knex.js (Strapi üzerinden)

### **Frontend** (`/frontend`)
- **Framework**: SvelteKit v2.48.5
- **UI Library**: Svelte v5.43.8 (reactive components)
- **Styling**: Tailwind CSS v4.1.17
- **Build Tool**: Vite v7.2.2
- **Linting**: ESLint + Prettier

### **Shared**
- **Version Control**: Git
- **Package Manager**: npm (recommended) / yarn
- **API Communication**: REST + Fetch API

---

## 🔄 Sistem Mimarisi

```
┌─────────────────────────────────────────────────────────────┐
│                      FRONTEND (Svelte)                      │
│              SvelteKit + Tailwind CSS + Vite                │
├─────────────────────────────────────────────────────────────┤
│  • İmza Form Arayüzü                                        │
│  • LDAP Login Modal                                         │
│  • Real-time Signature Preview                             │
│  • Responsive Grid Layout (5:7 split)                      │
└────────────────────┬────────────────────────────────────────┘
                     │ REST API
                     │ (JSON/HTTP)
        ┌────────────┴────────────┐
        │                         │
┌───────▼──────────┐      ┌───────▼──────────┐
│  BACKEND (Strapi) │      │  LDAP Server     │
│  Port: 1337      │      │  (Optional)      │
└───────┬──────────┘      └──────────────────┘
        │
   ┌────┴──────┐
   │            │
┌──▼─────┐   ┌─▼──────────┐
│ MySQL  │   │  SQLite    │
│(Prod)  │   │ (Dev)      │
└────────┘   └────────────┘
```

---

## 💾 Veri Tabanı Uyumluluğu

### **Desteklenen Veritabanı Sistemleri**

| VT Sistemi | Durum | Notlar |
|-----------|--------|--------|
| **MySQL** | ✅ Önerilen (Prod) | v8.0+, UTF-8MB4 support |
| **PostgreSQL** | ✅ Destekleniyor | v12+, Connection Pooling |
| **SQLite** | ✅ Geliştirme | Hızlı prototipleme için |

### **MySQL Bağlantı Örneği**

```javascript
// config/database.js
module.exports = ({ env }) => ({
  connection: {
    client: 'mysql',
    connection: {
      host: env('DATABASE_HOST', 'localhost'),
      port: env.int('DATABASE_PORT', 3306),
      database: env('DATABASE_NAME', 'yee_imza_db'),
      user: env('DATABASE_USERNAME', 'strapi_user'),
      password: env('DATABASE_PASSWORD', 'secure_password'),
      ssl: env.bool('DATABASE_SSL', false)
    },
    pool: { 
      min: env.int('DATABASE_POOL_MIN', 2), 
      max: env.int('DATABASE_POOL_MAX', 10) 
    }
  }
});
```

### **Veri Tabanı Oluşturma (MySQL)**

#### 1. MySQL Sunucusunda Veritabanı Oluşturmak

```bash
# MySQL CLI ile bağlan
mysql -u root -p

# Veritabanı oluştur (UTF-8MB4 ile)
CREATE DATABASE yee_imza_db 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

# Kullanıcı oluştur ve izinleri ver
CREATE USER 'strapi_user'@'localhost' IDENTIFIED BY 'secure_password_here';
GRANT ALL PRIVILEGES ON yee_imza_db.* TO 'strapi_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

#### 2. Strapi Migrations Çalıştırmak

```bash
cd backend

# Veritabanı tablolarını otomatik oluştur
npm run build

# Veritabanını başlat
npm run start
```

### **Veri Tabanı Şeması (Collections)**

```
DATABASE: yee_imza_db
├── signatures (Collection Type)
│   ├── id (primary key)
│   ├── name (string)
│   ├── surname (string)
│   ├── email (string, unique)
│   ├── extension (string)
│   ├── mobilePhone (string)
│   ├── job_title (relation → job-titles)
│   ├── unit (relation → units)
│   ├── location (relation → locations)
│   ├── publishedAt (datetime)
│   ├── createdAt (timestamp)
│   └── updatedAt (timestamp)
│
├── job-titles (Collection Type)
│   ├── id (primary key)
│   ├── titleTR (string)
│   ├── titleEN (string, nullable)
│   ├── signatures (inverse relation)
│   ├── publishedAt (datetime)
│   ├── createdAt (timestamp)
│   └── updatedAt (timestamp)
│
├── units (Collection Type)
│   ├── id (primary key)
│   ├── name (string)
│   ├── publishedAt (datetime)
│   ├── createdAt (timestamp)
│   └── updatedAt (timestamp)
│
├── locations (Collection Type)
│   ├── id (primary key)
│   ├── title (string)
│   ├── adress (text)
│   ├── postalCode (string)
│   ├── city (string)
│   ├── country (string)
│   ├── fixedPhone (string)
│   ├── fax (string)
│   ├── website (string)
│   ├── mapLink (text)
│   ├── publishedAt (datetime)
│   ├── createdAt (timestamp)
│   └── updatedAt (timestamp)
│
├── activity-logs (Collection Type, No Draft)
│   ├── id (primary key)
│   ├── action (enum: SIGNATURE_CREATED, SIGNATURE_UPDATED, etc.)
│   ├── email (string, required)
│   ├── emailPrefix (string)
│   ├── emailDomain (string)
│   ├── name (string)
│   ├── surname (string)
│   ├── jobTitle (string)
│   ├── unit (string)
│   ├── location (string)
│   ├── extension (string)
│   ├── mobilePhone (string)
│   ├── signatureId (integer)
│   ├── ipAddress (string)
│   ├── userAgent (string)
│   ├── source (string: FRONTEND, BACKEND, LDAP)
│   ├── details (json)
│   ├── timestamp (datetime)
│   ├── createdAt (timestamp)
│   └── updatedAt (timestamp)
│
└── signature-settings (Single Type)
    ├── emailDomain (string) - kurum e-posta uzantısı
    ├── mainLogoUrl (string) - logo adresi
    ├── webUrl (string) - kurum web sitesi
    ├── mapIconUrl (string) - harita ikonu URL
    ├── facebookUrl (string)
    ├── twitterUrl (string)
    ├── instagramUrl (string)
    ├── youtubeUrl (string)
    ├── flickrUrl (string)
    ├── triggerKeywords (text/json) - birim zorunlu kılan unvanlar
    ├── defaultUnits (json) - varsayılan birimlerin listesi
    ├── iconFacebookUrl (string)
    ├── iconTwitterUrl (string)
    ├── iconInstagramUrl (string)
    ├── iconYoutubeUrl (string)
    ├── iconFlickrUrl (string)
    ├── publishedAt (datetime)
    └── createdAt (timestamp)
```

---

## 🚀 Kurulum & Ayarlar

### **Ön Gereksinimler**

```bash
# Kontrol edin
node --version        # >= 20.0.0
npm --version         # >= 6.0.0
mysql --version       # >= 8.0 (üretim için)
git --version         # Git yüklü olmalı
```

### **Adım 1: Projeyi Klonla**

```bash
git clone https://github.com/yunusemreinstitutegithub/imza.yee.org.tr.git
cd imza.yee.org.tr
```

### **Adım 2: Backend Kurulumu**

```bash
cd backend

# Bağımlılıkları yükle
npm install

# Ortam değişkenlerini ayarla
cp .env.example .env
# .env dosyasını düzenle (aşağıya bak)

# Veritabanını oluştur ve migration çalıştır
npm run build

# Geliştirme sunucusunu başlat
npm run dev
# Erişim: http://localhost:1337
# Admin Panel: http://localhost:1337/admin
```

### **Adım 3: Frontend Kurulumu**

```bash
cd ../frontend

# Bağımlılıkları yükle
npm install

# Ortam değişkenlerini ayarla
cp .env.example .env

# Geliştirme sunucusunu başlat
npm run dev
# Erişim: http://localhost:5173
```

### **Adım 4: İlk Admin Kullanıcısını Oluştur**

Tarayıcıda açın: `http://localhost:1337/admin`

- Kullanıcı adı ve şifre belirle
- Admin paneline gir
- **Settings** → **Signature-Setting** → Global ayarları doldur

---

## 📡 API Endpoints

### **1. LDAP Login (Kurumsal Giriş)**

```http
POST /api/ldap/login
Content-Type: application/json

{
  "email": "kullanici.adi",
  "password": "kurumsal_şifre"
}
```

**Response (Success):**
```json
{
  "success": true,
  "user": {
    "name": "Ahmet",
    "surname": "Çelik",
    "email": "ahmet.celik@example.com",
    "title": "Proje Müdürü",
    "unit": "Bilişim Müdürlüğü",
    "phone": "+90 312 123 45 67"
  }
}
```

**Error Responses:**
- `401 Unauthorized` - Hatalı kullanıcı adı/şifre
- `504 Gateway Timeout` - LDAP sunucusuna bağlanamadı

---

### **2. Signature Endpoints**

#### **Tüm İmzaları Getir (GET)**
```http
GET /api/signatures?populate=*&sort[0]=createdAt:desc&pagination[pageSize]=25
```

**Response:**
```json
{
  "data": [
    {
      "id": 1,
      "documentId": "abc123...",
      "name": "Mehmet",
      "surname": "AY",
      "email": "mehmet.ay@yee.org.tr",
      "extension": "1234",
      "mobilePhone": "+90 542 123 45 67",
      "job_title": { "id": 1, "titleTR": "Direktör" },
      "unit": { "id": 2, "name": "Kurumsal İletişim" },
      "location": { "id": 1, "title": "Ankara Merkez" },
      "publishedAt": "2025-01-12T10:30:00.000Z",
      "createdAt": "2025-01-12T10:30:00.000Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "pageSize": 25,
      "pageCount": 2,
      "total": 45
    }
  }
}
```

#### **Yeni İmza Oluştur (POST)**
```http
POST /api/signatures
Content-Type: application/json

{
  "data": {
    "name": "Fatih",
    "surname": "DEMIR",
    "email": "fatih.demir@yee.org.tr",
    "extension": "5678",
    "mobilePhone": "+90 312 999 88 77",
    "job_title": 1,
    "unit": 3,
    "location": 2
  }
}
```

#### **İmza Güncelle (PUT)**
```http
PUT /api/signatures/:id
Content-Type: application/json

{
  "data": {
    "email": "fatih.demir@yee.org.tr",
    "extension": "5679"
  }
}
```

#### **İmza Sil (DELETE)**
```http
DELETE /api/signatures/:id
```

---

### **3. Activity Log Endpoints**

#### **Tüm Logları Getir**
```http
GET /api/activity-logs?sort[0]=createdAt:desc&pagination[pageSize]=50
```

#### **Belirli E-Postaya Ait Logları Getir**
```http
GET /api/activity-logs?filters[email][$eq]=mehmet.ay@yee.org.tr&sort[0]=createdAt:desc
```

#### **Frontend'den Aktivite Kaydet**
```http
POST /api/activity-logs/log-signature
Content-Type: application/json

{
  "email": "mehmet.ay@yee.org.tr",
  "emailPrefix": "mehmet.ay",
  "emailDomain": "yee.org.tr",
  "name": "Mehmet",
  "surname": "Ay",
  "jobTitle": "Direktör",
  "jobTitleId": 1,
  "unit": "Kurumsal İletişim",
  "unitId": null,
  "location": "Ankara Merkez",
  "locationId": 1,
  "extension": "1234",
  "mobilePhone": "+90 312 123 45 67",
  "copiedToClipboard": true
}
```

---

### **4. Job Title Endpoints**

```http
GET    /api/job-titles
GET    /api/job-titles/:id
POST   /api/job-titles
PUT    /api/job-titles/:id
DELETE /api/job-titles/:id

# Alfabetik sıralı (Türkçe caractère desteği ile)
GET /api/job-titles?sort[0]=titleTR:asc&pagination[pageSize]=100
```

---

### **5. Unit Endpoints**

```http
GET    /api/units
GET    /api/units/:id
POST   /api/units
PUT    /api/units/:id
DELETE /api/units/:id

# Alfabetik sıralı
GET /api/units?sort[0]=name:asc&pagination[pageSize]=100
```

---

### **6. Location Endpoints**

```http
GET    /api/locations
GET    /api/locations/:id
POST   /api/locations
PUT    /api/locations/:id
DELETE /api/locations/:id

# Alfabetik sıralı
GET /api/locations?sort[0]=title:asc&pagination[pageSize]=100
```

---

### **7. Signature Settings (Global Ayarlar)**

```http
GET /api/signature-setting
PUT /api/signature-setting

# GET Response:
{
  "data": {
    "id": 1,
    "documentId": "...",
    "emailDomain": "yee.org.tr",
    "mainLogoUrl": "https://cdn.yee.org.tr/logo.png",
    "webUrl": "https://www.yee.org.tr",
    "mapIconUrl": "https://cdn.yee.org.tr/map-icon.svg",
    "triggerKeywords": ["Başkan", "Müdür", "Koordinatör"],
    "defaultUnits": ["Kurumsal İletişim", "İnsan Kaynakları"],
    "facebookUrl": "https://facebook.com/yee",
    "twitterUrl": "https://twitter.com/yee",
    "instagramUrl": "https://instagram.com/yee",
    "youtubeUrl": "https://youtube.com/yee"
  }
}
```

---

## 🔄 İş Akışları (Workflows)

### **Workflow 1: Basit İmza Oluşturma (Anonim)**

```
┌─────────────────────────────────────────────────────────┐
│ 1. FRONTEND - Form Açılır                              │
│    - İmza Oluşturucu arayüzü yüklenir                  │
│    - Global ayarlar Strapi'den çekilir                 │
│    - Job Titles, Units, Locations otomatik yüklenir    │
└──────────────────┬──────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────┐
│ 2. FORM DOLDURMA                                        │
│    - Ad, Soyad otomatik e-posta oluşturur             │
│    - Unvan, Birim, Lokasyon seçilir                    │
│    - Telefon ve dahili eklenebilir                     │
│    - Gerçek-zamanlı önizleme güncellenir              │
└──────────────────┬──────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────┐
│ 3. İMZA KOPYALAMA                                       │
│    - HTML imza clipboard'a kopyalanır                  │
│    - Frontend activity log endpointine gönderilir      │
└──────────────────┬──────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────┐
│ 4. BACKEND - Activity Log Kaydı                         │
│    - Frontend logı veritabanına kaydedilir             │
│    - IP adresi, User Agent kaydedilir                  │
│    - Timestamp otomatik eklenir                        │
└─────────────────────────────────────────────────────────┘
```

---

### **Workflow 2: LDAP ile Kimlik Doğrulamalı İmza (Kurumsal)**

```
┌──────────────────────────────────────────────────────────┐
│ 1. LOGIN MODALINI AÇ                                     │
│    - Kurumsal Giriş sekmesine tıkla                     │
│    - Kullanıcı adı ve şifre gir                         │
└──────────────────┬─────────────────────────────────────┘
                   │
┌──────────────────▼─────────────────────────────────────┐
│ 2. FRONTEND → BACKEND /api/ldap/login                  │
│    - POST isteği: { email, password }                  │
│    - SSL/TLS uyarısı (Kurumsal sertifika)             │
└──────────────────┬─────────────────────────────────────┘
                   │
┌──────────────────▼─────────────────────────────────────┐
│ 3. BACKEND → LDAP SUNUCUSU                            │
│    - ActiveDirectory2 kütüphanesi kullanılır          │
│    - Kimlik doğrulaması yapılır                       │
│    - Kullanıcı bilgileri çekilir                      │
│    - Hata durumunda ayrıntılı mesaj dönülür           │
└──────────────────┬─────────────────────────────────────┘
                   │
┌──────────────────▼─────────────────────────────────────┐
│ 4. LDAP SUNUCUSU → BACKEND                            │
│    Response:                                            │
│    {                                                    │
│      "name": "LDAP'ten gelen adı",                     │
│      "surname": "LDAP'ten gelen soyadı",               │
│      "email": "LDAP'ten gelen e-posta",               │
│      "title": "LDAP'ten gelen unvanı",                │
│      "unit": "LDAP'ten gelen birimi",                 │
│      "phone": "LDAP'ten gelen telefonu"               │
│    }                                                    │
└──────────────────┬─────────────────────────────────────┘
                   │
┌──────────────────▼─────────────────────────────────────┐
│ 5. BACKEND → FRONTEND                                  │
│    - success: true döner                               │
│    - Tüm bilgiler form alanlarına doldurulur          │
│    - Modal kapanır                                     │
└──────────────────┬─────────────────────────────────────┘
                   │
┌──────────────────▼─────────────────────────────────────┐
│ 6. ACTIVITY LOG KAYDEDILIR                            │
│    - LDAP kaynağından giriş loglanır                   │
│    - Kullanıcı bilgileri kaydedilir                    │
└──────────────────────────────────────────────────────────┘
```

---

### **Workflow 3: Admin Panelinden Veri Yönetimi**

```
┌────────────────────────────────────────────────────┐
│ ADMIN PANELİ (http://localhost:1337/admin)        │
├────────────────────────────────────────────────────┤
│ 1. Content Manager → Signature Setting             │
│    - E-posta Domain ayarla                        │
│    - Logo ve sosyal medya linklerini ekle        │
│    - triggerKeywords (birim zorunlu unvanlar)     │
│    - defaultUnits (varsayılan birimleri) ekle     │
│                                                    │
│ 2. Content Manager → Job Titles                    │
│    - Türkçe ve İngilizce unvanları ekle          │
│    - Alfabetik sıralaması otomatik                │
│                                                    │
│ 3. Content Manager → Units                        │
│    - Birim adlarını ekle                          │
│    - Birden fazla lokasyonda kullanılabilir       │
│                                                    │
│ 4. Content Manager → Locations                    │
│    - Adres, şehir, ülke bilgisi ekle             │
│    - Telefon, fax, web sitesi ekle               │
│    - Maps linki ekle (isteğe bağlı)              │
│                                                    │
│ 5. Content Manager → Signatures                   │
│    - Oluşturulan imzaları görüntüle              │
│    - Filtreleme ve arama yapabilir               │
│                                                    │
│ 6. Content Manager → Activity Logs                │
│    - Tüm işlemleri tarihçesini görüntüle         │
│    - E-posta bazında filtreleme yapabilir        │
└────────────────────────────────────────────────────┘
```

---

## 🔐 Ortam Değişkenleri

### **Backend (.env dosyası)**

```env
# ========== SERVER CONFIGURATION ==========
HOST=0.0.0.0
PORT=1337

# ========== DATABASE CONFIGURATION ==========
# SQLite (Geliştirme)
DATABASE_CLIENT=sqlite
DATABASE_FILENAME=.tmp/data.db

# MySQL (Üretim)
# DATABASE_CLIENT=mysql
# DATABASE_HOST=localhost
# DATABASE_PORT=3306
# DATABASE_NAME=yee_imza_db
# DATABASE_USERNAME=strapi_user
# DATABASE_PASSWORD=secure_password_here
# DATABASE_SSL=false
# DATABASE_POOL_MIN=2
# DATABASE_POOL_MAX=10

# ========== SECURITY ==========
APP_KEYS=your-app-key-1,your-app-key-2,your-app-key-3
ADMIN_JWT_SECRET=your-admin-jwt-secret-key-min-32-chars
API_TOKEN_SALT=your-api-token-salt-key-min-32-chars
TRANSFER_TOKEN_SALT=your-transfer-token-salt-key-min-32-chars
ENCRYPTION_KEY=your-encryption-key-32-chars

# ========== LDAP CONFIGURATION ==========
LDAP_URL=ldaps://172.176.0.20:636
LDAP_BASE_DN=dc=example,dc=com
LDAP_DOMAIN=example.com

# ========== CORS CONFIGURATION ==========
# Frontend adresi
CORS_ORIGIN=http://localhost:5173

# ========== ENVIRONMENT ==========
NODE_ENV=development  # production / staging
```

### **Frontend (.env dosyası)**

```env
# ========== API CONFIGURATION ==========
VITE_API_URL=http://localhost:1337

# ========== ENVIRONMENT ==========
VITE_ENV=development  # production / staging
```

---

## 🚀 Sunucuya Yükleme (Deployment)

### **Kurulum Adımları**

#### **1. Sunucu Ortamını Hazırla**

```bash
# Ubuntu/Debian üzerinde
sudo apt update && sudo apt upgrade -y
sudo apt install -y nodejs npm mysql-server git

# Node.js sürümünü kontrol et
node --version  # >= 20.0.0 olmalı

# MySQL başlat
sudo systemctl start mysql
sudo systemctl enable mysql
```

#### **2. Projeyi Sunucuya Klonla**

```bash
cd /var/www
sudo git clone https://github.com/yunusemreinstitutegithub/imza.yee.org.tr.git
sudo chown -R $USER:$USER imza.yee.org.tr
cd imza.yee.org.tr
```

#### **3. MySQL Veritabanını Oluştur**

```bash
# MySQL root olarak
mysql -u root -p

# Veritabanı oluştur
CREATE DATABASE yee_imza_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# Kullanıcı oluştur
CREATE USER 'imza_app'@'localhost' IDENTIFIED BY 'very_strong_password_123!@#';
GRANT ALL PRIVILEGES ON yee_imza_prod.* TO 'imza_app'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

#### **4. Backend'i Dağıt**

```bash
cd backend

# .env dosyasını üretim için ayarla
nano .env
# DATABASE_CLIENT=mysql
# DATABASE_HOST=localhost
# DATABASE_PORT=3306
# DATABASE_NAME=yee_imza_prod
# DATABASE_USERNAME=imza_app
# DATABASE_PASSWORD=very_strong_password_123!@#
# NODE_ENV=production
# APP_KEYS=... (benzersiz key oluştur)

# Bağımlılıkları yükle
npm install --production

# Build et
npm run build

# PM2 ile başlat (arka planda çalışması için)
npm install -g pm2
pm2 start npm --name "strapi-backend" -- start
pm2 save
pm2 startup

# Veya Systemd service olarak
sudo nano /etc/systemd/system/strapi-backend.service
```

**Systemd Service Örneği:**
```ini
[Unit]
Description=Strapi Backend Service
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/imza.yee.org.tr/backend
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable strapi-backend
sudo systemctl start strapi-backend
```

#### **5. Frontend'i Dağıt**

```bash
cd ../frontend

# .env dosyasını ayarla
nano .env
# VITE_API_URL=https://api.yee.org.tr
# VITE_ENV=production

# Bağımlılıkları yükle
npm install --production

# Build et
npm run build
# Üretim dosyaları: build/ klasöründe oluşur
```

#### **6. Nginx ile Reverse Proxy Ayarla**

```bash
# Nginx kurulumu
sudo apt install -y nginx

# Backend için config
sudo nano /etc/nginx/sites-available/strapi-backend
```

**Backend Nginx Config:**
```nginx
server {
    listen 80;
    server_name api.yee.org.tr;

    client_max_body_size 100M;

    location / {
        proxy_pass http://127.0.0.1:1337;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

**Frontend Nginx Config:**
```nginx
server {
    listen 80;
    server_name imza.yee.org.tr;

    root /var/www/imza.yee.org.tr/frontend/build;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # SvelteKit preload-data directive
    location ~* ^/api/ {
        proxy_pass http://127.0.0.1:1337;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
# Config etkinleştir
sudo ln -s /etc/nginx/sites-available/strapi-backend /etc/nginx/sites-enabled/
sudo ln -s /etc/nginx/sites-available/strapi-frontend /etc/nginx/sites-enabled/

# Nginx test ve başlat
sudo nginx -t
sudo systemctl start nginx
sudo systemctl enable nginx
```

#### **7. SSL Sertifikası Ekle (Let's Encrypt)**

```bash
sudo apt install -y certbot python3-certbot-nginx

# Backend için
sudo certbot certonly --nginx -d api.yee.org.tr

# Frontend için
sudo certbot certonly --nginx -d imza.yee.org.tr

# Nginx config'ini güncelleştir
sudo nano /etc/nginx/sites-available/strapi-backend
# listen 443 ssl http2;
# ssl_certificate /etc/letsencrypt/live/api.yee.org.tr/fullchain.pem;
# ssl_certificate_key /etc/letsencrypt/live/api.yee.org.tr/privkey.pem;

sudo systemctl restart nginx
```

---

## 🔧 Sorun Giderme

### **Backend Sorunları**

#### **Problem: "LDAP sunucusuna bağlanılamadı"**

**Çözüm:**
```bash
# LDAP_URL'i kontrol et
echo $LDAP_URL
# ldaps://172.176.0.20:636 şeklinde olmalı

# Bağlantı testi
openssl s_client -connect 172.176.0.20:636

# Backend loglarını kontrol et
cd backend
npm run dev
# Consola dikkat eden mesajları gözlemle
```

#### **Problem: "Database connection timeout"**

**Çözüm:**
```bash
# MySQL durumu kontrol et
mysql -u strapi_user -p -e "SELECT 1;"

# Connection pool ayarlarını kontrol et
# .env dosyasında:
# DATABASE_POOL_MIN=2
# DATABASE_POOL_MAX=10

# PORT 3306'nın açık olup olmadığını kontrol et
sudo lsof -i :3306
```

#### **Problem: "Admin paneline giremiyorum"**

**Çözüm:**
```bash
cd backend

# Admin JWT secret'ı yenile
npm run build

# Veritabanı tablolarını kontrol et
mysql -u strapi_user -p yee_imza_db
SHOW TABLES;
DESCRIBE admin_users;

# Gerekirse admin kullanıcısını sıfırla
npm run strapi admin:create-user --email=admin@yee.org.tr --password=NewPassword123!
```

### **Frontend Sorunları**

#### **Problem: "API bağlantısı başarısız"**

**Çözüm:**
```bash
# .env dosyasını kontrol et
cat .env
# VITE_API_URL=http://localhost:1337

# Backend çalışıyor mu?
curl http://localhost:1337/api/health

# Browser console'u kontrol et (F12)
# CORS hatası var mı?

# Backend CORS ayarlarını kontrol et
# config/middlewares.js dosyasında origin kontrolü
```

#### **Problem: "E-posta otomatik oluşturlması çalışmıyor"**

**Çözüm:**
```javascript
// Frontend src/routes/+page.svelte'de
const trToEn = (t) => t
  ?.replace(/ğ/g,"g").replace(/Ğ/g,"G")
  .replace(/ü/g,"u").replace(/Ü/g,"U")
  .replace(/ş/g,"s").replace(/Ş/g,"S")
  .replace(/ı/g,"i").replace(/İ/g,"i")
  .replace(/ö/g,"o").replace(/Ö/g,"O")
  .replace(/ç/g,"c").replace(/Ç/g,"C")
  .replace(/\s+/g,"").toLowerCase();

// Console'dan test et
const test = trToEn("Mehmet Öztürk");
console.log(test); // mehmet.ozturk olmalı
```

#### **Problem: "Imza panoya kopyalanmıyor"**

**Çözüm:**
```bash
# HTTPS ortamında olmalı (clipboard API'si)
# Self-signed sertifika ile test edin

# Veya localhost'ta test edin
npm run dev  # Geliştirme sunucusu

# Clipboard API'si desteğini kontrol et
# Chrome/Firefox recent versions destekliyor
```

---

## 📊 Database İstatistikleri ve Bakım

### **Periyodik Bakım**

```bash
# MySQL veritabanını optimize et (haftalık)
mysql -u strapi_user -p yee_imza_db
OPTIMIZE TABLE signatures, job_titles, units, locations, activity_logs;

# Eski activity loglarını silmek (30 günden eski)
DELETE FROM activity_logs 
WHERE DATE(createdAt) < DATE_SUB(NOW(), INTERVAL 30 DAY);

# Yedek almak
mysqldump -u strapi_user -p yee_imza_db > backup_$(date +%Y%m%d).sql

# Yedekten geri yüklemek
mysql -u strapi_user -p yee_imza_db < backup_20250112.sql
```

---

## 📚 Faydalı Kaynaklar

- **Strapi Docs**: https://docs.strapi.io
- **SvelteKit Docs**: https://kit.svelte.dev
- **Tailwind CSS**: https://tailwindcss.com
- **ActiveDirectory2**: https://github.com/gheeres/node-activedirectory2
- **MySQL Docs**: https://dev.mysql.com/doc
- **Nginx Docs**: https://nginx.org/en/docs

---

## 🤝 Katkıda Bulunma

Projede iyileştirme yapmak istiyor musunuz?

1. Fork edin
2. Feature branch oluşturun (`git checkout -b feature/AmazingFeature`)
3. Değişiklikleri commit edin (`git commit -m 'Add some AmazingFeature'`)
4. Branch'e push edin (`git push origin feature/AmazingFeature`)
5. Pull Request açın

---

## 📝 Lisans

Bu proje MIT Lisansı altında yayınlanmaktadır.

---

## 📞 İletişim

- **Web**: https://www.yee.org.tr
- **Email**: info@yee.org.tr
- **GitHub**: https://github.com/yunusemreinstitutegithub

---

**Proje Sürümü**: 1.0.0  
**Son Güncelleme**: Ocak 2026 
**Durum**: ✅ Üretim Hazır (Production Ready)
