📊 ACTIVITY LOG SYSTEM - ARCHITECTURE & DATA FLOW DIAGRAMS

========================================
🏗️ SYSTEM ARCHITECTURE
========================================

┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND (Svelte)                       │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  +page.svelte                                            │  │
│  │  ├─ copySignature() - Copies to clipboard              │  │
│  │  └─ logSignatureActivity() - Logs activity             │  │
│  │     └─ POST /api/activity-logs/log-signature            │  │
│  └──────────────────────────────────────────────────────────┘  │
│                           ↓                                      │
│                    Console Outputs                              │
│                   📱 [Frontend] logs                            │
└─────────────────────────────────────────────────────────────────┘
                              ↓ HTTP
                    ┌─────────────────────────┐
                    │  POST /activity-logs/   │
                    │  log-signature          │
                    └─────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND (Strapi)                             │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Activity Log API Endpoint                               │  │
│  │  POST /api/activity-logs/log-signature                  │  │
│  │  └─ activity-log.controller.js                          │  │
│  │     └─ logSignatureFromFrontend()                        │  │
│  └──────────────────────────────────────────────────────────┘  │
│                           ↓                                      │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Activity Log Service                                    │  │
│  │  └─ activity-log.service.js                             │  │
│  │     ├─ logActivity(data) - Main logging function        │  │
│  │     └─ getActivitiesByEmail(email, limit)               │  │
│  └──────────────────────────────────────────────────────────┘  │
│                           ↓                                      │
│                    Console Outputs                              │
│                   🔧 [ActivityLog] logs                         │
└─────────────────────────────────────────────────────────────────┘
                              ↓ SQL
┌─────────────────────────────────────────────────────────────────┐
│                      DATABASE (MySQL)                           │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  activity_logs Table                                     │  │
│  │  ├─ id (Primary Key)                                     │  │
│  │  ├─ action (SIGNATURE_CREATED, etc.)                    │  │
│  │  ├─ email (Indexed for fast queries)                     │  │
│  │  ├─ emailPrefix, emailDomain                             │  │
│  │  ├─ name, surname                                        │  │
│  │  ├─ jobTitle, unit, location                             │  │
│  │  ├─ extension, mobilePhone                               │  │
│  │  ├─ userAgent, ipAddress                                 │  │
│  │  ├─ source (FRONTEND/BACKEND)                            │  │
│  │  ├─ timestamp                                             │  │
│  │  └─ details (JSON additional data)                       │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Signature Table (existing)                              │  │
│  │  ├─ id, name, surname, email                             │  │
│  │  ├─ job_title, unit, location                            │  │
│  │  └─ extension, mobilePhone                               │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘

========================================
🔄 FRONTEND SIGNATURE CREATION FLOW
========================================

User Opens Page
    ↓
+page.svelte loads
    ├─ Fetch global settings
    ├─ Load job titles list
    ├─ Load units list
    └─ Load locations list
    ↓
User Fills Form
    ├─ Ad (First Name)
    ├─ Soyad (Last Name)
    ├─ E-Posta (Email - auto-filled)
    ├─ Unvan (Job Title)
    ├─ Birim (Unit)
    ├─ Lokasyon (Location)
    ├─ Telefon (Phone)
    └─ Dahili (Extension)
    ↓
Signature Preview Updates in Real-Time
    ├─ Shows formatted signature
    └─ Validates completeness
    ↓
User Clicks "İMZAYI KOPYALA" (Copy Signature)
    ↓
copySignature() Function Executes
    ├─ Generate HTML signature
    ├─ Create Blob with HTML
    ├─ Copy to clipboard
    ├─ Show success notification
    └─ Set copied flag (3 sec timeout)
    ↓
logSignatureActivity() Called Asynchronously (NON-BLOCKING)
    ├─ Collect form data:
    │  ├─ email (full address)
    │  ├─ emailPrefix (before @)
    │  ├─ emailDomain (after @)
    │  ├─ name, surname
    │  ├─ jobTitle, unit, location
    │  ├─ extension, mobilePhone
    │  └─ copiedToClipboard: true
    ├─ Send POST request to backend
    │  └─ /api/activity-logs/log-signature
    ├─ Wait for response (async, doesn't block UI)
    └─ Log result to console
    ↓
Backend Receives Log Request
    └─ (See Backend Flow below)
    ↓
Activity Logged (User Never Waits)
    └─ Continues using application

========================================
📝 BACKEND SIGNATURE CREATION FLOW
========================================

User Creates Signature (Frontend)
    ↓
POST /api/signatures (via copySignature or API)
    ↓
Signature Controller (signature.js)
    ├─ console.log('📝 [Signature] POST /signatures')
    ├─ Print email and name/surname
    └─ Call super.create(ctx)
    ↓
Signature Created in Database
    ├─ Store all fields
    └─ Generate ID
    ↓
console.log('✅ [Signature] Signature created with ID')
    ├─ Print signature ID
    └─ Print summary data
    ↓
Get ActivityLog Service
    └─ strapi.service('api::activity-log.activity-log')
    ↓
Call activityLogService.logActivity(data)
    ├─ console.log('🔧 [Signature] Logging activity')
    ├─ Prepare activity data:
    │  ├─ action: 'SIGNATURE_CREATED'
    │  ├─ email and components
    │  ├─ name, surname
    │  ├─ jobTitle, unit, location
    │  ├─ extension, mobilePhone
    │  ├─ ipAddress (from request)
    │  ├─ userAgent (from headers)
    │  ├─ source: 'BACKEND'
    │  └─ timestamp: now
    └─ Call service.logActivity()
    ↓
ActivityLog Service (activity-log.service.js)
    ├─ console.log('🔧 [ActivityLog Service] logActivity called')
    ├─ strapi.documents('api::activity-log.activity-log').create()
    ├─ Store all data in database
    └─ Return created entry
    ↓
console.log('✅ [ActivityLog] Activity logged with ID')
    └─ Print activity log ID
    ↓
Return to User
    └─ Signature created + logged (non-blocking)

========================================
🔍 ACTIVITY QUERY FLOW
========================================

Option 1: Strapi Admin UI
    ↓
Open http://localhost:1337/admin
    ↓
Navigate to Content Manager
    ↓
Click "Activity Logs"
    ↓
See all activity entries with:
    ├─ Email
    ├─ Action type
    ├─ Timestamp
    ├─ Source (FRONTEND/BACKEND)
    └─ All details
    ↓
Can filter, search, and paginate

Option 2: Query by Email (API)
    ↓
GET /api/activity-logs/email/:email
    ↓
Backend receives request
    ├─ Extract email parameter
    ├─ Extract limit query param (default 50)
    └─ Call service
    ↓
Activity Log Service
    ├─ console.log('🔎 [ActivityLog] Fetching activities for email')
    ├─ Query database:
    │  └─ SELECT * FROM activity_logs WHERE email = ?
    ├─ Sort by timestamp DESC
    ├─ Apply limit
    └─ Return results
    ↓
console.log('✅ [ActivityLog] Found X activities')
    └─ Print count
    ↓
Return JSON Response
    ├─ success: true
    ├─ email: "user@example.com"
    ├─ count: 5
    └─ data: [activity1, activity2, ...]
    ↓
Frontend/Client receives results
    └─ Parse and use data

========================================
📊 CONSOLE OUTPUT FLOW
========================================

Frontend Logging (Browser Console):
┌─────────────────────────────────────────┐
│ 📋 [Frontend] copySignature started      │
├─────────────────────────────────────────┤
│ ✅ [Frontend] Signature copied           │
├─────────────────────────────────────────┤
│ 📱 [Frontend] Logging signature activity │
├─────────────────────────────────────────┤
│ 📨 Email: test@example.com               │
│ 👤 Name/Surname: Test User               │
├─────────────────────────────────────────┤
│ 📊 [Frontend] Activity log data: {...}   │
├─────────────────────────────────────────┤
│ ✅ [Frontend] Activity logged: ID 42     │
└─────────────────────────────────────────┘

Backend Logging (Backend Terminal):
┌──────────────────────────────────────────┐
│ 📝 [Signature] POST /signatures           │
│ 📨 Email: test@example.com               │
│ 👤 Name/Surname: Test User               │
├──────────────────────────────────────────┤
│ ✅ [Signature] Signature created: ID 15  │
│ 📊 Created signature data: {...}         │
├──────────────────────────────────────────┤
│ 🔧 [Signature] Logging activity          │
│ 🌐 IP Address: 192.168.1.100             │
├──────────────────────────────────────────┤
│ 📱 [ActivityLog] POST /activity-logs     │
│ 📨 Email: test@example.com               │
│ 🎯 Action: SIGNATURE_CREATED             │
├──────────────────────────────────────────┤
│ 🔧 [ActivityLog Service] logActivity     │
│ 📊 Activity Data: {action, email, ...}   │
├──────────────────────────────────────────┤
│ ✅ [ActivityLog] Activity logged: ID 42  │
└──────────────────────────────────────────┘

========================================
📈 DATA TRANSFORMATION FLOW
========================================

User Input (Form):
{
  name: "John",
  surname: "Doe",
  emailPrefix: "john.doe",
  email: "john.doe@example.com" (auto-generated)
  extension: "1234",
  ...
}
    ↓
Frontend logSignatureActivity():
{
  email: "john.doe@example.com",
  emailPrefix: "john.doe",
  emailDomain: "example.com",
  name: "John",
  surname: "Doe",
  jobTitle: "Senior Manager",
  unit: "IT Department",
  location: "Istanbul",
  extension: "1234",
  mobilePhone: "+90 312 123 4567",
  copiedToClipboard: true
}
    ↓
Backend ActivityLog Service:
{
  action: "SIGNATURE_CREATED",
  email: "john.doe@example.com",
  emailPrefix: "john.doe",
  emailDomain: "example.com",
  name: "John",
  surname: "Doe",
  jobTitle: "Senior Manager",
  unit: "IT Department",
  location: "Istanbul",
  extension: "1234",
  mobilePhone: "+90 312 123 4567",
  signatureId: null,
  details: { copiedToClipboard: true, timestamp: "..." },
  userAgent: "Mozilla/5.0...",
  ipAddress: "192.168.1.100",
  source: "FRONTEND",
  timestamp: "2024-01-09T10:30:45.123Z"
}
    ↓
Database Entry:
id: 42
action: "SIGNATURE_CREATED"
email: "john.doe@example.com"
emailPrefix: "john.doe"
emailDomain: "example.com"
name: "John"
surname: "Doe"
jobTitle: "Senior Manager"
unit: "IT Department"
location: "Istanbul"
extension: "1234"
mobilePhone: "+90 312 123 4567"
signatureId: null
details: { "copiedToClipboard": true, ... }
userAgent: "Mozilla/5.0..."
ipAddress: "192.168.1.100"
source: "FRONTEND"
timestamp: "2024-01-09T10:30:45.123Z"
createdAt: "2024-01-09T10:30:45.123Z"
updatedAt: "2024-01-09T10:30:45.123Z"

========================================
🔌 API ENDPOINT CONNECTIONS
========================================

Frontend:
  copySignature()
    └─ fetch(POST /api/activity-logs/log-signature)
        └─ Backend

Backend Signature Operations:
  POST /api/signatures
    └─ signature.controller.create()
        └─ activity-log.service.logActivity()
            └─ strapi.documents().create()
                └─ Database
  
  PUT /api/signatures/:id
    └─ signature.controller.update()
        └─ activity-log.service.logActivity()
            └─ Database
  
  DELETE /api/signatures/:id
    └─ signature.controller.delete()
        └─ activity-log.service.logActivity()
            └─ Database

Backend Activity Queries:
  GET /api/activity-logs
    └─ activity-log.controller.find()
        └─ Database query (all)
  
  GET /api/activity-logs/email/:email
    └─ activity-log.controller.getActivitiesByEmail()
        └─ activity-log.service.getActivitiesByEmail()
            └─ Database query (filtered)

========================================
⚠️ ERROR HANDLING FLOW
========================================

Frontend Error:
Clipboard API fails
    ↓
catch (err)
    ├─ console.error('❌ Copy error')
    └─ Show notification: "Kopyalama hatası!"
    ↓
Activity logging is NOT called
    └─ No activity logged

Backend Error (Activity Logging):
Activity log service fails
    ↓
catch (logError)
    ├─ console.error('❌ Activity logging error')
    └─ Does NOT throw (non-blocking)
    ↓
Signature operation CONTINUES
    ├─ Signature is still created/updated
    └─ Only logging failed (optional)

Database Error:
Database connection fails
    ↓
catch (error)
    ├─ console.error('❌ Database error')
    └─ Return error response
    ↓
Frontend receives error
    └─ Does NOT show error to user (graceful)
    └─ Logging still attempted next time

========================================
🔐 DATA SECURITY FLOW
========================================

User Information:
  ├─ Email: CAPTURED (full address)
  ├─ Name: CAPTURED (first and last)
  ├─ Job Title: CAPTURED
  ├─ Unit: CAPTURED
  ├─ Location: CAPTURED
  └─ Extension: CAPTURED
    ↓
Metadata Information:
  ├─ IP Address: CAPTURED
  ├─ User Agent: CAPTURED
  ├─ Timestamp: CAPTURED (exact time)
  └─ Source: CAPTURED (FRONTEND/BACKEND)
    ↓
Database Storage:
  ├─ Stored in activity_logs table
  ├─ Email indexed for fast queries
  ├─ All data in plaintext (consider encryption in production)
  └─ Timestamps in UTC
    ↓
Query Access:
  ├─ GET /api/activity-logs (all entries, paginated)
  ├─ GET /api/activity-logs/:id (single entry)
  └─ GET /api/activity-logs/email/:email (by email)
    ↓
Admin Access:
  └─ Strapi Admin UI (full access with authentication)

========================================
✅ COMPLETE DATA FLOW SUMMARY
========================================

User → Frontend Form
    ↓
"İMZAYI KOPYALA" Click
    ↓
Signature Copied (Success)
    ├─ copySignature() completes
    ├─ User notified (success)
    └─ logSignatureActivity() starts (async)
    ↓
Activity Logging (Non-blocking)
    ├─ Frontend: POST to backend
    ├─ Backend: Receives request
    ├─ Service: Processes data
    ├─ Database: Stores entry
    └─ Response: Sent (user doesn't wait)
    ↓
Data Queryable
    ├─ Strapi Admin: View all activities
    ├─ API: GET by email
    ├─ API: GET all with pagination
    └─ Database: Direct SQL queries

Total Flow Time:
  - Signature copy: ~100ms (fast, user sees immediately)
  - Activity logging: ~200ms (background, non-blocking)
  - Total perceived time: ~100ms (instant)

========================================
