🚀 QUICK START GUIDE - ACTIVITY LOG SYSTEM

========================================
1️⃣ START THE APPLICATION
========================================

Terminal 1 - Backend:
```powershell
cd c:\Users\humeyra.cimen\Desktop\yunusEmre\signature\backend
npm run dev
```
Expected: "Strapi is running at http://localhost:1337"

Terminal 2 - Frontend:
```powershell
cd c:\Users\humeyra.cimen\Desktop\yunusEmre\signature\frontend
npm run dev
```
Expected: "Local: http://localhost:5173"

========================================
2️⃣ OPEN DEVELOPER TOOLS
========================================

Browser:
1. Open http://localhost:5173
2. Press F12 to open Developer Tools
3. Go to "Console" tab
4. You'll see debug messages here

========================================
3️⃣ TEST FRONTEND LOGGING
========================================

Steps:
1. Fill in the form:
   - Ad: Test
   - Soyad: User
   - E-Posta: test@example.com (auto-filled)
   - Unvan: Choose from dropdown
   - Birim: Choose from dropdown (if shown)
   - Lokasyon: Choose from dropdown
   - Telefon: +90 312 1234567
   - Dahili: 1234

2. Click "İMZAYI KOPYALA" button

3. Watch Console for:
   ✅ 📋 [Frontend] copySignature started
   ✅ 📱 [Frontend] Logging signature activity
   ✅ 📨 Email: test@example.com
   ✅ ✅ [Frontend] Activity logged successfully

========================================
4️⃣ VERIFY IN STRAPI
========================================

1. Open http://localhost:1337/admin
2. Login with your credentials
3. Go to Content Manager (left sidebar)
4. Click "Activity Logs"
5. You should see a new entry with:
   - action: SIGNATURE_CREATED
   - email: test@example.com
   - name: Test
   - surname: User
   - source: FRONTEND

========================================
5️⃣ CHECK BACKEND LOGS
========================================

In Terminal 1 (Backend), you should see:
```
📱 [ActivityLog] POST /activity-logs/log-signature
📨 Email: test@example.com
👤 Name/Surname: Test User
🔧 [ActivityLog] Logging activity for signature creation
✅ [ActivityLog] Activity logged successfully: <id>
```

========================================
6️⃣ QUERY ACTIVITIES BY EMAIL
========================================

In Browser, visit:
http://localhost:1337/api/activity-logs/email/test@example.com

Expected Response:
```json
{
  "success": true,
  "email": "test@example.com",
  "count": 1,
  "data": [
    {
      "id": 1,
      "action": "SIGNATURE_CREATED",
      "email": "test@example.com",
      "name": "Test",
      "surname": "User",
      "timestamp": "2024-01-09T...",
      "source": "FRONTEND"
    }
  ]
}
```

========================================
7️⃣ CONSOLE DEBUG FILTERS
========================================

In Developer Console, type:
```
// See only frontend logs
Filter: [Frontend]

// See only backend signature logs
Filter: [Signature]

// See only activity log logs
Filter: [ActivityLog]

// See only errors
Filter: ❌
```

========================================
🎯 WHAT'S HAPPENING BEHIND THE SCENES
========================================

When you copy signature:
1. Frontend: copySignature() function is triggered
2. Frontend: logSignatureActivity() is called asynchronously
3. Frontend: POST to /api/activity-logs/log-signature
4. Backend: Receives the log request
5. Backend: ActivityLog service stores the data
6. Database: Activity log entry is created with all details
7. Email: Full email (user@domain.com) is captured
8. Timestamp: Exact time of signature copy is recorded

========================================
📊 WHAT'S BEING LOGGED
========================================

Every Activity Log Entry Contains:
✓ Email address (full)
✓ Email prefix (before @)
✓ Email domain (after @)
✓ First name
✓ Last name
✓ Job title
✓ Unit/Department
✓ Location
✓ Phone extension
✓ Mobile phone
✓ Timestamp (when signature was created)
✓ IP address
✓ User agent (browser info)
✓ Source (FRONTEND or BACKEND)
✓ Action type (SIGNATURE_CREATED, etc.)

========================================
🔄 TESTING DIFFERENT SCENARIOS
========================================

Scenario 1: Different Emails
---------------------------
1. Fill form with email: john@example.com
2. Copy signature
3. Check logs (should show john@example.com)
4. Fill form with email: mary@example.com
5. Copy signature
6. Check logs (should show mary@example.com)

Scenario 2: Multiple Copies
----------------------------
1. Same form, click copy 3 times
2. Check logs (should have 3 entries with same email)
3. Query by email (should return 3 results)

Scenario 3: Backend Creation (Advanced)
-----------------------------------------
1. Use Postman or curl:
   POST http://localhost:1337/api/signatures
   Headers: Content-Type: application/json
   Body:
   {
     "data": {
       "name": "Backend",
       "surname": "Created",
       "email": "backend@test.com",
       "extension": "5678",
       "job_title": 1,
       "unit": 1,
       "location": 1
     }
   }

2. Check console for backend logs:
   📝 [Signature] POST /signatures - Creating new signature
   ✅ [ActivityLog] Activity logged successfully

3. Verify source: BACKEND in Strapi

========================================
❌ TROUBLESHOOTING
========================================

Issue: No logs appearing in console
----------------------------------
✓ Check F12 console is open
✓ Refresh page (Ctrl+R)
✓ Make sure to click "İMZAYI KOPYALA" button
✓ Check if errors appear (red messages)

Issue: Activity log created but email is blank
---------------------------------------------
✓ Check form was filled completely
✓ Check emailPrefix and emailDomain fields
✓ Verify config.emailDomain was loaded

Issue: Backend logs not showing
------------------------------
✓ Check backend terminal is still running
✓ Look for errors (red messages)
✓ Restart backend with: npm run dev

Issue: Strapi Activity Logs not appearing
---------------------------------------
✓ Refresh Strapi UI (Ctrl+R)
✓ Check you're viewing correct collection
✓ Verify backend is still running

========================================
📈 NEXT STEPS
========================================

After Basic Testing:
1. Create 10-20 signatures with different emails
2. Query by different emails
3. Check dashboard (count signatures per email)
4. Monitor performance (should be fast)
5. Review data in Strapi UI

Advanced Testing:
1. Test with real LDAP login
2. Monitor database size
3. Test with large user lists
4. Check query performance

Production Readiness:
1. Set up monitoring
2. Configure log retention policy
3. Add analytics dashboard
4. Set up backup strategy

========================================
💡 REMEMBER
========================================

✓ Logging is NON-BLOCKING (won't break if backend is down)
✓ All emails are FULLY CAPTURED with prefix and domain
✓ TIMESTAMPS are accurate and in ISO format
✓ IP and USER AGENT are captured for security audit
✓ DEBUG outputs show complete flow for troubleshooting
✓ ERROR logs use ❌ emoji for easy filtering

========================================
🎯 SYSTEM IS READY TO USE!
========================================

All activity logging is now active:
✓ Frontend logs when signatures are created
✓ Backend logs all API signature operations
✓ Email tracking fully implemented
✓ Debug console outputs in place
✓ Query endpoints available
✓ Error handling active

Start testing now! 🚀
