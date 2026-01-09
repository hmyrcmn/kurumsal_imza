📊 ACTIVITY LOG SYSTEM - DEBUGGING & TESTING GUIDE

========================================
✅ IMPLEMENTED FEATURES
========================================

1. BACKEND ACTIVITY LOG CONTENT TYPE (Strapi)
   - Location: backend/src/api/activity-log/content-types/activity-log/schema.json
   - Tracks: action, email, name, surname, job_title, unit, location, extension, phone
   - Additional: IP address, User Agent, timestamp, source (BACKEND/FRONTEND)

2. BACKEND SERVICES & CONTROLLERS
   - Service: backend/src/api/activity-log/services/activity-log.js
   - Controller: backend/src/api/activity-log/controllers/activity-log.js
   - Features:
     * logActivity() - Main logging function
     * getActivitiesByEmail() - Query logs by email
     * Custom endpoints for frontend logging

3. SIGNATURE CONTROLLER INTEGRATION
   - Location: backend/src/api/signature/controllers/signature.js
   - Logs on: CREATE, UPDATE, DELETE operations
   - Captures: Email, name, surname, job title, unit, location, extension
   - Debug outputs with 🔍 📝 🔧 ✅ ❌ emojis

4. FRONTEND LOGGING
   - Location: frontend/src/routes/+page.svelte
   - Function: logSignatureActivity()
   - Triggered: When user copies signature to clipboard
   - Captures: All signature details + timestamp

5. CUSTOM API ENDPOINTS
   - POST /api/activity-logs/log-signature
     Purpose: Log signature creation from frontend
     Body: { email, emailPrefix, emailDomain, name, surname, jobTitle, unit, location, extension, mobilePhone, copiedToClipboard }
   
   - GET /api/activity-logs/email/:email
     Purpose: Retrieve all activities for a specific email
     Query: ?limit=50 (default)

========================================
🔍 DEBUG CONSOLE OUTPUTS
========================================

BACKEND SIGNATURES:

📋 [Signature] GET /signatures
  - Triggered when fetching signature list

📝 [Signature] POST /signatures - Creating new signature
  - Triggered when creating new signature
  - Shows: Email, Name/Surname being created

✅ [Signature] Signature created with ID: <id>
  - Confirms creation success
  - Shows: ID, email, name, surname

🔄 [Signature] PUT /signatures/:id - Updating signature
  - Triggered when updating signature

🗑️ [Signature] DELETE /signatures/:id - Deleting signature
  - Triggered when deleting signature

🔧 [Signature] Logging activity for signature creation
  - Activity logging initiated
  - Shows: Email, Name, Surname being logged

✅ [ActivityLog] Activity logged with ID: <id>
  - Confirms activity was logged
  - Shows: Log entry ID

❌ [Signature] Activity logging error: <message>
  - Logging failed (but signature operation continues)

BACKEND ACTIVITY LOG:

📋 [ActivityLog] GET /activity-logs
  - Accessing activity logs list

📝 [ActivityLog] POST /activity-logs
  - Creating activity log entry
  - Shows: Email, Action type

📱 [ActivityLog] POST /activity-logs/log-signature
  - Frontend logging endpoint called
  - Shows: Email, Name/Surname, IP Address

✅ [ActivityLog] Frontend signature logged successfully
  - Frontend log entry created

🔎 [ActivityLog] GET /activity-logs/email/:email
  - Fetching activities for email
  - Shows: Email, Limit

FRONTEND LOGGING:

📱 [Frontend] Logging signature activity
  - Activity logging started from frontend

📨 Email: <email>
👤 Name/Surname: <name> <surname>

📊 [Frontend] Activity log data:
  - Shows complete data being sent

✅ [Frontend] Activity logged successfully: <id>
  - Frontend activity logged
  - Shows: ID returned from backend

❌ [Frontend] Activity logging error: <message>
  - Logging error (doesn't disrupt main flow)

📋 [Frontend] copySignature started
  - Signature copy initiated

✅ [Frontend] Signature copied to clipboard
  - Copy operation successful
  - Activity logging is async (in background)

========================================
🧪 TESTING STEPS
========================================

STEP 1: Setup
-----------
1. Start backend: npm run dev (in backend folder)
2. Start frontend: npm run dev (in frontend folder)
3. Open browser developer tools (F12)
4. Go to Console tab to see debug outputs

STEP 2: Test Frontend Logging
----------------------------
1. Open http://localhost:5173
2. Fill in form:
   - Ad: Test
   - Soyad: Kullanıcı
   - E-Posta: test@example.com
   - Unvan: Yönetici (or custom)
   - Birim: IT
   - Lokasyon: Ankara
   - Telefon: +90 312 123 45 67
   - Dahili: 1234

3. Expected Console Outputs:
   ✅ [Frontend] copySignature started
   ✅ [Frontend] Signature copied to clipboard
   📱 [Frontend] Logging signature activity
   📨 Email: test@example.com
   👤 Name/Surname: Test Kullanıcı
   📊 [Frontend] Activity log data: (full data)
   ✅ [Frontend] Activity logged successfully: <id>

4. Check Activity Logs in Strapi:
   - Go to http://localhost:1337/admin
   - Navigate to Content Manager > Activity Logs
   - Should see new entry with:
     * Action: SIGNATURE_CREATED
     * Email: test@example.com
     * Name: Test
     * Surname: Kullanıcı
     * Source: FRONTEND

STEP 3: Test Backend Logging (if creating via API)
--------------------------------------------------
1. Create signature via API:
   POST http://localhost:1337/api/signatures
   Body: {
     data: {
       name: "Backend",
       surname: "Test",
       email: "backend@test.com",
       extension: "5678",
       job_title: 1,
       unit: 1,
       location: 1
     }
   }

2. Expected Console Outputs:
   📝 [Signature] POST /signatures - Creating new signature
   📨 Email: backend@test.com
   👤 Name/Surname: Backend Test
   ✅ [Signature] Signature created with ID: <id>
   📊 Created signature data: (summary)
   🔧 [Signature] Logging activity for signature creation
   🌐 IP Address: <ip>
   📊 [ActivityLog] Activity data to log: (data)
   ✅ [ActivityLog] Frontend signature logged successfully

3. Check Activity Logs:
   - New entry with Source: BACKEND
   - Email: backend@test.com

STEP 4: Test Query Activities by Email
--------------------------------------
1. Use API endpoint:
   GET http://localhost:1337/api/activity-logs/email/test@example.com

2. Expected Response:
   {
     success: true,
     email: "test@example.com",
     count: 1,
     data: [
       {
         id: 1,
         action: "SIGNATURE_CREATED",
         email: "test@example.com",
         name: "Test",
         surname: "Kullanıcı",
         timestamp: "2024-01-09T...",
         source: "FRONTEND"
       }
     ]
   }

3. Console Output:
   🔎 [ActivityLog] GET /activity-logs/email/:email
   📨 Email: test@example.com
   ✅ [ActivityLog] Found activities: 1

========================================
🔧 DEBUG FILTERS
========================================

To see ONLY frontend logging:
- Search in Console: Frontend

To see ONLY backend signature operations:
- Search in Console: [Signature]

To see ONLY activity logs:
- Search in Console: [ActivityLog]

To see ONLY errors:
- Filter: ❌ or error

To see complete flow:
- Filter: nothing (see all)

========================================
📊 DATA STRUCTURE
========================================

Activity Log Entry:
{
  id: 1,
  action: "SIGNATURE_CREATED|SIGNATURE_UPDATED|SIGNATURE_DELETED",
  email: "user@example.com",
  emailPrefix: "user",
  emailDomain: "example.com",
  name: "John",
  surname: "Doe",
  jobTitle: "Manager",
  unit: "IT",
  location: "Istanbul",
  extension: "1234",
  mobilePhone: "+90 312 123 4567",
  signatureId: null,
  details: { copiedToClipboard: true, ... },
  userAgent: "Mozilla/5.0...",
  ipAddress: "192.168.1.1",
  timestamp: "2024-01-09T10:30:45.123Z",
  source: "FRONTEND|BACKEND",
  createdAt: "2024-01-09T10:30:45.123Z",
  updatedAt: "2024-01-09T10:30:45.123Z"
}

========================================
🎯 COMMON DEBUG SCENARIOS
========================================

SCENARIO 1: No Activities Logged
---------------------------------
Debug Steps:
1. Check browser console for 📱 [Frontend] Logging signature activity
2. If not present: logSignatureActivity() not called
3. If present but fails: Check API endpoint is responding
4. Verify email field is filled correctly
5. Check backend console for ✅ [ActivityLog] Activity logged successfully

SCENARIO 2: Email Not Captured Correctly
-------------------------------------------
Debug Steps:
1. Check in console output: 📨 Email: <email>
2. Verify email format in Activity Logs
3. If blank: Check formattedName + formattedSurname logic
4. Check config.emailDomain is loaded

SCENARIO 3: Activity Log but Missing Details
----------------------------------------------
Debug Steps:
1. Check 📊 [Frontend] Activity log data output
2. Compare with actual database entry
3. Look for 🔧 [ActivityLog] Activity data to log output
4. Verify optional fields (unit, jobTitle, location) are being captured

SCENARIO 4: Logging Slower than Expected
------------------------------------------
Debug Steps:
1. Activity logging is async (non-blocking)
2. Check browser Network tab for POST /api/activity-logs/log-signature
3. Response time should be < 500ms
4. If slower: Check backend performance
5. Logs should still be created (check Strapi)

========================================
📈 MONITORING ACTIVITIES
========================================

Real-time Monitoring:
1. Keep Strapi Admin open in another tab
2. Content Manager > Activity Logs
3. Refresh to see new entries appear

Database Query (advanced):
SELECT * FROM activity_logs 
ORDER BY timestamp DESC 
LIMIT 10;

Analytics:
- Count signatures created per user:
  SELECT email, COUNT(*) as count 
  FROM activity_logs 
  WHERE action = 'SIGNATURE_CREATED' 
  GROUP BY email;

- Activity timeline:
  SELECT DATE(timestamp), COUNT(*) as count 
  FROM activity_logs 
  GROUP BY DATE(timestamp);

========================================
✅ ALL SYSTEMS WORKING WHEN:
========================================

Frontend:
✓ Form can be filled completely
✓ Signature preview displays correctly
✓ "İMZAYI KOPYALA" button works
✓ Console shows 📱 [Frontend] logs
✓ Console shows ✅ [Frontend] Activity logged successfully

Backend:
✓ Strapi Content Manager accessible
✓ Activity Logs collection visible
✓ Console shows 🔧 [Signature] logs
✓ Console shows ✅ [ActivityLog] logs
✓ No ❌ errors in console

Database:
✓ Activity entries appear in Activity Logs
✓ Email field is populated
✓ Name/Surname correctly saved
✓ Timestamps are accurate
✓ Source shows FRONTEND or BACKEND

========================================
