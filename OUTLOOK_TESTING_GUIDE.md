# 🧪 Outlook Job Import - Testing Guide

## ✅ Quick Test (2 Minutes)

Follow these steps to verify the Outlook job import is working:

### Prerequisites
- ✅ Azure app registered (multi-tenant)
- ✅ `.env` file configured with credentials
- ✅ Backend server running on port 5000
- ✅ Frontend running on port 3000

---

## Step-by-Step Test

### 1. Prepare Test Email (Optional)

If you don't have job description emails, send yourself one:

**To**: Your Outlook email address  
**Subject**: `Senior Software Engineer - Job Description`  
**Body**:
```
We are hiring a Senior Software Engineer at TechCorp Inc.

Location: Remote
Experience: 5-7 years

Required Skills:
- Python, JavaScript, React
- AWS, Docker, Kubernetes
- RESTful APIs, Microservices

Responsibilities:
- Design and build scalable web applications
- Lead technical architecture decisions
- Mentor junior developers

Salary: $120,000 - $150,000
```

Wait 1-2 minutes for the email to arrive.

---

### 2. Test the Import Flow

#### A. Open the Application
1. Navigate to: http://localhost:3000
2. Go to **Job Upload** page or **Job Pipeline** page

#### B. Start Import Process
1. Click the **"Outlook"** tab
2. Enter your Outlook/Microsoft email address
3. Click **"Import from Outlook"**

#### C. Authenticate (First Time Only)
1. **Popup Window Opens**
   - You should see a Microsoft login page
   - ✅ If blocked, allow popups for localhost

2. **Sign In**
   - Enter your Microsoft/Outlook credentials
   - Click "Next" or "Sign in"
   - ✅ Any Microsoft account should work (multi-tenant)

3. **Accept Permissions**
   - You'll see permission request:
     ```
     ATS Resume Optimizer wants to:
     - View your basic profile info
     - Read your mail
     ```
   - Click **"Accept"** or **"Yes"**

4. **Success Screen**
   - You should see: "✓ Authentication Successful!"
   - Popup closes automatically
   - ✅ Main window shows "Successfully connected to Outlook!"

#### D. Import Job Description
1. After authentication, the system automatically searches your emails
2. You should see: "Searching for job descriptions..."
3. Wait 3-5 seconds
4. **Success!** Job description appears in the form:
   - Title: "Senior Software Engineer"
   - Company: "TechCorp Inc."
   - Skills: Python, JavaScript, React, AWS...
   - Description: Full text extracted

---

## 🎯 What to Expect

### ✅ Success Indicators

**During Authentication:**
- ✅ Popup opens with Microsoft login
- ✅ Can sign in with any Microsoft/Outlook account
- ✅ Permission screen shows correct app name
- ✅ Popup closes after accepting
- ✅ Toast notification: "Successfully connected to Outlook!"

**During Import:**
- ✅ Toast notification: "Searching for job descriptions..."
- ✅ System finds job-related emails
- ✅ Job details extracted and displayed
- ✅ Toast notification: "Job description imported successfully!"

**In the Form:**
- ✅ Job title populated
- ✅ Company name populated
- ✅ Skills list populated
- ✅ Description text populated
- ✅ Can proceed to match candidates

---

## ❌ Troubleshooting

### Problem 1: "Popup blocked"

**Symptoms:**
- Click "Import from Outlook" but nothing happens
- Browser shows popup blocked icon

**Solution:**
```
1. Look for popup blocked icon in address bar
2. Click it and select "Always allow popups from localhost"
3. Try again
```

---

### Problem 2: "Authentication failed"

**Symptoms:**
- Popup shows error message
- Toast shows "Authentication failed"

**Check These:**
```
1. Environment Variables
   - Open .env file
   - Verify OUTLOOK_CLIENT_ID is correct
   - Verify OUTLOOK_CLIENT_SECRET is correct
   - Ensure OUTLOOK_TENANT_ID=common

2. Azure App Configuration
   - Go to portal.azure.com
   - Check redirect URI: http://localhost:5000/api/outlook/callback
   - Verify account types: "Multitenant and personal Microsoft accounts"
   - Verify permissions: User.Read, Mail.Read

3. Backend Server
   - Check backend console for errors
   - Ensure server is running on port 5000
   - Restart server after changing .env
```

---

### Problem 3: "No job descriptions found"

**Symptoms:**
- Authentication succeeds
- Toast shows "No job descriptions found"

**Solution:**
```
1. Send Test Email
   - Use the template from Step 1 above
   - Include keywords: "job description", "hiring", "position"
   - Wait 2 minutes for delivery

2. Check Email Location
   - Email must be in Inbox (not spam/trash)
   - Check if you have ANY emails with job keywords

3. Broaden Search
   - System searches for these keywords:
     * "job description"
     * "job posting"
     * "hiring"
     * "position"
     * "role"
     * "vacancy"
```

---

### Problem 4: "Invalid redirect URI"

**Symptoms:**
- Microsoft shows error: "The reply URL does not match..."
- Authentication fails immediately

**Solution:**
```
1. Check Azure Portal
   - Go to your app registration
   - Navigate to "Authentication"
   - Verify redirect URI is EXACTLY:
     http://localhost:5000/api/outlook/callback
   - No trailing slash
   - Must be lowercase
   - Must be http (not https) for localhost

2. Check .env File
   - Verify OUTLOOK_REDIRECT_URI matches exactly
   - Should be: http://localhost:5000/api/outlook/callback

3. Restart Backend
   - Changes require server restart
   - cd backend
   - npm start
```

---

### Problem 5: "Outlook service not configured"

**Symptoms:**
- Error message: "Outlook service not configured"
- Backend logs show missing config

**Solution:**
```
1. Check .env File Exists
   - File should be at project root: Recruiter_Suite/.env
   - Not in backend/ folder

2. Check Environment Variables
   - All must be set:
     OUTLOOK_CLIENT_ID=your-client-id
     OUTLOOK_CLIENT_SECRET=your-client-secret
     OUTLOOK_TENANT_ID=common
     OUTLOOK_REDIRECT_URI=http://localhost:5000/api/outlook/callback

3. No Placeholder Values
   - Replace "your-client-id" with actual ID from Azure
   - Replace "your-client-secret" with actual secret from Azure

4. Restart Backend
   - Close terminal (Ctrl+C)
   - cd backend
   - npm start
```

---

## 🔍 Debugging Tips

### Check Backend Console
```bash
cd backend
npm start

# Look for these messages:
✅ Outlook service initialized
✅ Generated Outlook auth URL for user: your@email.com
✅ Token stored for user: your@email.com
✅ Searching for job descriptions...
```

### Check Browser Console
```
F12 to open Developer Tools
Go to Console tab

# Look for:
✅ No errors in red
✅ Network requests to /api/outlook/* succeed (green status codes)
```

### Check Network Tab
```
F12 → Network tab → Filter: outlook

# Should see:
POST /api/outlook/initiate-auth → Status 200
GET  /api/outlook/callback → Status 200
POST /api/outlook/import → Status 200
```

---

## 📊 Test Scenarios

### Scenario 1: First-Time User
```
User has never connected Outlook before
Expected: Full OAuth flow, permission request, success
```

### Scenario 2: Returning User (Token Still Valid)
```
User authenticated within last hour
Expected: Skip OAuth, direct to import
```

### Scenario 3: Expired Token
```
User authenticated > 1 hour ago
Expected: Re-authenticate via OAuth popup
```

### Scenario 4: Multiple Job Emails
```
User has 5+ job description emails
Expected: Import most recent one
```

### Scenario 5: No Job Emails
```
User has no job-related emails
Expected: Clear error message, helpful guidance
```

---

## ✅ Success Criteria

Mark each as complete when working:

- [ ] Popup opens when clicking "Import from Outlook"
- [ ] Can sign in with any Microsoft/Outlook account
- [ ] Permission screen shows correct app name
- [ ] Popup closes after authentication
- [ ] Toast shows "Successfully connected to Outlook!"
- [ ] System searches for job descriptions
- [ ] Job details extracted correctly
- [ ] Title, company, skills populated in form
- [ ] Toast shows "Job description imported successfully!"
- [ ] Can proceed to match candidates
- [ ] Re-authentication works if token expires
- [ ] Error messages are clear and helpful

---

## 🚀 Performance Benchmarks

**Expected Timings:**
- Popup opens: < 1 second
- Authentication: 5-10 seconds (user-dependent)
- Email search: 2-5 seconds
- Job extraction: 1-3 seconds
- **Total time**: 10-20 seconds from click to imported job

---

## 📝 Test Report Template

Use this to document your testing:

```
Date: _______________
Tester: _______________
Environment: Development / Production

Test Results:
[ ] Authentication popup opens
[ ] User can sign in successfully
[ ] Permissions accepted
[ ] Token stored correctly
[ ] Job descriptions found
[ ] Job details extracted accurately
[ ] UI shows correct data
[ ] Error handling works

Issues Found:
1. _______________
2. _______________

Overall Status: PASS / FAIL

Notes:
_______________
```

---

## 🎉 All Tests Passing?

If all tests pass, you're ready to:

1. ✅ Use the feature in production
2. ✅ Train other users
3. ✅ Import job descriptions automatically
4. ✅ Save hours of manual work!

**Congratulations! Your Outlook job import is working perfectly!** 🚀
