📡 API REFERENCE - ACTIVITY LOG ENDPOINTS

========================================
📋 ACTIVITY LOG ENDPOINTS
========================================

BASE URL: http://localhost:1337/api

========================================
1. GET /activity-logs
========================================

Description: Retrieve all activity logs

Method: GET
URL: /api/activity-logs
Auth: Not required
Pagination: Supported

Query Parameters:
- ?pagination[page]=1
- ?pagination[pageSize]=25
- ?sort=timestamp:desc
- ?populate=*

Example Request:
```
GET http://localhost:1337/api/activity-logs?pagination[pageSize]=10&sort=timestamp:desc
```

Example Response (200 OK):
```json
{
  "data": [
    {
      "id": 1,
      "attributes": {
        "action": "SIGNATURE_CREATED",
        "email": "john.doe@example.com",
        "emailPrefix": "john.doe",
        "emailDomain": "example.com",
        "name": "John",
        "surname": "Doe",
        "jobTitle": "Senior Manager",
        "unit": "IT Department",
        "location": "Istanbul",
        "extension": "1234",
        "mobilePhone": "+90 312 123 4567",
        "signatureId": 42,
        "details": {
          "copiedToClipboard": true,
          "timestamp": "2024-01-09T10:30:45.123Z"
        },
        "userAgent": "Mozilla/5.0...",
        "ipAddress": "192.168.1.100",
        "source": "FRONTEND",
        "timestamp": "2024-01-09T10:30:45.123Z",
        "createdAt": "2024-01-09T10:30:45.123Z",
        "updatedAt": "2024-01-09T10:30:45.123Z"
      }
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "pageSize": 10,
      "total": 5,
      "pageCount": 1
    }
  }
}
```

========================================
2. POST /activity-logs
========================================

Description: Create an activity log manually (usually via backend service)

Method: POST
URL: /api/activity-logs
Auth: Not required
Content-Type: application/json

Request Body:
```json
{
  "data": {
    "action": "SIGNATURE_CREATED",
    "email": "user@example.com",
    "emailPrefix": "user",
    "emailDomain": "example.com",
    "name": "User",
    "surname": "Name",
    "jobTitle": "Position",
    "unit": "Department",
    "location": "City",
    "extension": "1234",
    "mobilePhone": "+90 312 123 4567",
    "signatureId": 10,
    "details": { "any": "data" },
    "userAgent": "Mozilla/5.0...",
    "ipAddress": "192.168.1.1",
    "source": "BACKEND"
  }
}
```

Example Response (201 Created):
```json
{
  "data": {
    "id": 1,
    "attributes": {
      "action": "SIGNATURE_CREATED",
      "email": "user@example.com",
      "timestamp": "2024-01-09T10:30:45.123Z",
      "createdAt": "2024-01-09T10:30:45.123Z",
      "updatedAt": "2024-01-09T10:30:45.123Z"
    }
  }
}
```

========================================
3. GET /activity-logs/:id
========================================

Description: Get a specific activity log by ID

Method: GET
URL: /api/activity-logs/:id
Auth: Not required

Example Request:
```
GET http://localhost:1337/api/activity-logs/1
```

Example Response (200 OK):
```json
{
  "data": {
    "id": 1,
    "attributes": {
      "action": "SIGNATURE_CREATED",
      "email": "john@example.com",
      "name": "John",
      "timestamp": "2024-01-09T10:30:45.123Z"
    }
  }
}
```

========================================
4. POST /activity-logs/log-signature (CUSTOM)
========================================

Description: Log a signature creation from frontend

Method: POST
URL: /api/activity-logs/log-signature
Auth: Not required
Content-Type: application/json

Request Body:
```json
{
  "email": "jane@example.com",
  "emailPrefix": "jane",
  "emailDomain": "example.com",
  "name": "Jane",
  "surname": "Smith",
  "jobTitle": "Manager",
  "unit": "HR",
  "location": "Ankara",
  "extension": "5678",
  "mobilePhone": "+90 312 987 6543",
  "signatureId": 15,
  "copiedToClipboard": true
}
```

Example Response (200 OK):
```json
{
  "success": true,
  "message": "Activity logged successfully",
  "data": {
    "id": 2,
    "attributes": {
      "action": "SIGNATURE_CREATED",
      "email": "jane@example.com",
      "name": "Jane",
      "surname": "Smith",
      "source": "FRONTEND",
      "timestamp": "2024-01-09T10:45:30.456Z"
    }
  }
}
```

Example Response Error (500):
```json
{
  "success": false,
  "message": "Logging failed",
  "error": "Database connection error"
}
```

========================================
5. GET /activity-logs/email/:email (CUSTOM)
========================================

Description: Retrieve all activities for a specific email address

Method: GET
URL: /api/activity-logs/email/:email
Auth: Not required
Query Parameters:
- ?limit=50 (default: 50, max: 1000)

Example Request:
```
GET http://localhost:1337/api/activity-logs/email/john.doe@example.com
GET http://localhost:1337/api/activity-logs/email/john.doe@example.com?limit=100
```

Example Response (200 OK):
```json
{
  "success": true,
  "email": "john.doe@example.com",
  "count": 5,
  "data": [
    {
      "id": 1,
      "action": "SIGNATURE_CREATED",
      "email": "john.doe@example.com",
      "name": "John",
      "surname": "Doe",
      "jobTitle": "Senior Manager",
      "unit": "IT",
      "location": "Istanbul",
      "extension": "1234",
      "timestamp": "2024-01-09T10:30:45.123Z",
      "source": "FRONTEND",
      "createdAt": "2024-01-09T10:30:45.123Z"
    },
    {
      "id": 2,
      "action": "SIGNATURE_CREATED",
      "email": "john.doe@example.com",
      "name": "John",
      "surname": "Doe",
      "jobTitle": "Senior Manager",
      "unit": "IT",
      "location": "Istanbul",
      "extension": "1234",
      "timestamp": "2024-01-09T11:15:22.456Z",
      "source": "FRONTEND",
      "createdAt": "2024-01-09T11:15:22.456Z"
    }
  ]
}
```

Example Response Error (500):
```json
{
  "success": false,
  "message": "Failed to fetch activities",
  "error": "Email parameter is required"
}
```

========================================
PUT /activity-logs/:id
========================================

Description: Update an activity log

Method: PUT
URL: /api/activity-logs/:id
Auth: Not required
Content-Type: application/json

Request Body (partial update):
```json
{
  "data": {
    "jobTitle": "Updated Position",
    "details": { "updated": true }
  }
}
```

Example Response (200 OK):
```json
{
  "data": {
    "id": 1,
    "attributes": {
      "action": "SIGNATURE_CREATED",
      "email": "user@example.com",
      "jobTitle": "Updated Position",
      "updatedAt": "2024-01-09T12:00:00.000Z"
    }
  }
}
```

========================================
DELETE /activity-logs/:id
========================================

Description: Delete an activity log

Method: DELETE
URL: /api/activity-logs/:id
Auth: Not required

Example Request:
```
DELETE http://localhost:1337/api/activity-logs/1
```

Example Response (200 OK):
```json
{
  "data": {
    "id": 1,
    "attributes": {
      "action": "SIGNATURE_CREATED",
      "email": "user@example.com"
    }
  }
}
```

========================================
📊 ACTION TYPES
========================================

Valid action enum values:
- SIGNATURE_CREATED (when signature is created/copied)
- SIGNATURE_UPDATED (when existing signature is updated)
- SIGNATURE_DELETED (when signature is deleted)
- SIGNATURE_VIEWED (reserved for future use)
- LOGIN (reserved for future use)
- LOGOUT (reserved for future use)

========================================
🌍 SOURCE TYPES
========================================

Valid source enum values:
- FRONTEND (logged from user interface)
- BACKEND (logged from API)

========================================
📋 EMAIL FIELD FORMAT
========================================

The email field is split into three components:

Example: "john.doe@example.com"

Field Mapping:
- email: "john.doe@example.com" (full email)
- emailPrefix: "john.doe" (before @)
- emailDomain: "example.com" (after @)

This allows for:
- Exact email matching: email = "john.doe@example.com"
- Domain filtering: emailDomain = "example.com"
- Prefix searching: emailPrefix like "john%"

========================================
⏱️ TIMESTAMP FORMAT
========================================

All timestamps are in ISO 8601 format:
Format: YYYY-MM-DDTHH:mm:ss.sssZ
Example: 2024-01-09T10:30:45.123Z

Note: Times are in UTC (Zulu time)

========================================
🔍 FILTER EXAMPLES
========================================

Get all signatures created today:
```
GET /api/activity-logs?filters[action][$eq]=SIGNATURE_CREATED&filters[timestamp][$gte]=2024-01-09&filters[timestamp][$lte]=2024-01-10
```

Get all activities from a domain:
```
GET /api/activity-logs?filters[emailDomain][$eq]=example.com
```

Get activities by user in specific unit:
```
GET /api/activity-logs?filters[unit][$eq]=IT&filters[action][$eq]=SIGNATURE_CREATED
```

Sort by newest first:
```
GET /api/activity-logs?sort=timestamp:desc
```

Sort by oldest first:
```
GET /api/activity-logs?sort=timestamp:asc
```

========================================
🔐 HTTP STATUS CODES
========================================

200 OK
- Successful GET, PUT, DELETE
- Custom endpoint successful

201 Created
- Successful POST

400 Bad Request
- Invalid parameters
- Missing required fields
- Invalid email format

404 Not Found
- Activity log ID doesn't exist
- Email not found

500 Internal Server Error
- Database error
- Server error
- Unexpected exception

========================================
📱 EXAMPLE CURL REQUESTS
========================================

Get all activities:
```bash
curl -X GET "http://localhost:1337/api/activity-logs" \
  -H "Content-Type: application/json"
```

Get activities by email:
```bash
curl -X GET "http://localhost:1337/api/activity-logs/email/john@example.com" \
  -H "Content-Type: application/json"
```

Log signature from frontend:
```bash
curl -X POST "http://localhost:1337/api/activity-logs/log-signature" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "jane@example.com",
    "emailPrefix": "jane",
    "emailDomain": "example.com",
    "name": "Jane",
    "surname": "Smith",
    "jobTitle": "Manager",
    "unit": "HR",
    "location": "Ankara",
    "extension": "5678",
    "mobilePhone": "+90 312 987 6543",
    "copiedToClipboard": true
  }'
```

========================================
🛠️ POSTMAN COLLECTION
========================================

Import URL:
(Available on request)

Or manually create requests in Postman:

1. Create GET request to: http://localhost:1337/api/activity-logs
2. Create GET request to: http://localhost:1337/api/activity-logs/email/{{email}}
3. Create POST request to: http://localhost:1337/api/activity-logs/log-signature
   Body type: JSON
   
========================================
✅ API VALIDATION
========================================

Email Validation:
- Required for all endpoints
- Must be valid email format
- Captured with prefix and domain

IP Address Validation:
- Automatically captured from request
- Format: IPv4 or "unknown"

User Agent Validation:
- Automatically captured from headers
- Max length: 500 characters

Timestamp Validation:
- Auto-generated if not provided
- ISO 8601 format enforced
- UTC timezone

========================================
