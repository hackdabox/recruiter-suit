# 📧 Outlook Job Description Import - Setup Guide

## ✨ Overview
This feature allows **ANY user** to connect their Outlook/Microsoft account and import job descriptions directly from their emails into the ATS Resume Optimizer.

### Key Features
- ✅ **Multi-tenant OAuth** - Any Microsoft/Outlook user can authenticate
- ✅ **Secure Authentication** - OAuth 2.0 with PKCE flow
- ✅ **Privacy-focused** - Only reads emails with job-related keywords
- ✅ **Smart Detection** - AI-powered job description extraction
- ✅ **No email storage** - Only extracts job details, not full emails

---

## 🔧 Setup Instructions for Developers

### Step 1: Create Azure App Registration

1. **Go to Azure Portal**
   - Visit: https://portal.azure.com
   - Sign in with your Microsoft account

2. **Navigate to App Registrations**
   - Search for "Azure Active Directory" in the search bar
   - Click on "App registrations" in the left sidebar
   - Click "+ New registration"

3. **Configure Your App**
   ```
   Name: ATS Resume Optimizer (or your custom name)
   
   Supported account types: 
   ☑️ Accounts in any organizational directory and personal Microsoft accounts
      (Any Azure AD directory - Multitenant)
   
   Redirect URI:
   - Platform: Web
   - URI: http://localhost:5000/api/outlook/callback
   ```

4. **Click "Register"**

### Step 2: Get Application Credentials

1. **Copy Application (client) ID**
   - On the app Overview page, copy the "Application (client) ID"
   - This goes in your `.env` file as `OUTLOOK_CLIENT_ID`

2. **Create Client Secret**
   - Click "Certificates & secrets" in left sidebar
   - Click "+ New client secret"
   - Description: "ATS Outlook Integration"
   - Expires: Choose your preference (24 months recommended)
   - Click "Add"
   - **IMPORTANT**: Copy the SECRET VALUE (not the Secret ID) immediately
   - This goes in your `.env` file as `OUTLOOK_CLIENT_SECRET`
   - ⚠️ You can't view this value again after you leave this page!

### Step 3: Configure API Permissions

1. **Add Microsoft Graph Permissions**
   - Click "API permissions" in left sidebar
   - Click "+ Add a permission"
   - Select "Microsoft Graph"
   - Select "Delegated permissions"
   - Search and add these permissions:
     ```
     ☑️ User.Read           (Read user profile)
     ☑️ Mail.Read           (Read user's emails)
     ```

2. **Grant Consent (Optional but Recommended)**
   - Click "Grant admin consent for [Your Organization]"
   - This pre-approves the permissions for users in your org
   - If you're not an admin, users will see a consent screen on first login

### Step 4: Configure Redirect URIs for Production

1. **Add Production URL (when deploying)**
   - Go to "Authentication" in left sidebar
   - Under "Web" redirect URIs, click "+ Add URI"
   - Add your production URL: `https://yourdomain.com/api/outlook/callback`
   - Click "Save"

### Step 5: Update Environment Variables

1. **Edit your `.env` file** in the root directory:
   ```env
   # Microsoft Outlook Integration
   OUTLOOK_CLIENT_ID=paste-your-client-id-here
   OUTLOOK_CLIENT_SECRET=paste-your-client-secret-here
   OUTLOOK_TENANT_ID=common
   OUTLOOK_REDIRECT_URI=http://localhost:5000/api/outlook/callback
   ```

2. **Use "common" for multi-tenant**
   - `OUTLOOK_TENANT_ID=common` allows ANY Microsoft account to authenticate
   - This is the key to multi-tenant support!

3. **Restart your backend server**
   ```bash
   cd backend
   npm start
   ```

---

## 👥 How Users Connect Their Outlook

### User Experience Flow

1. **User visits Job Upload Page**
   - Clicks "Outlook" tab
   - Enters their Outlook email address
   - Clicks "Import from Outlook"

2. **OAuth Authentication Popup**
   - A popup window opens with Microsoft login
   - User signs in with their Microsoft/Outlook account
   - User sees permission request:
     ```
     ATS Resume Optimizer wants to:
     - View your basic profile info
     - Read your emails
     ```
   - User clicks "Accept"

3. **Automatic Job Search**
   - System searches recent emails for job descriptions
   - Looks for keywords: "job description", "hiring", "position", etc.
   - Uses AI to extract job details

4. **Job Import Complete**
   - Job details appear in the job upload form
   - Ready to match candidates!

---

## 🔐 Security & Privacy

### What We Access
- ✅ User's email address and name (for display)
- ✅ Email subject lines and bodies (to find job descriptions)
- ❌ We DO NOT store full email content
- ❌ We DO NOT access contacts, calendar, or other data

### Token Management
- OAuth tokens are stored in-memory (session-based)
- Tokens expire after 1 hour
- Users need to re-authenticate after token expires
- For production: Implement database storage with encryption

### Data Privacy
- Only job description content is extracted and saved
- No personal email content is stored
- Users can disconnect Outlook anytime

---

## 🧪 Testing the Integration

### Test Locally

1. **Start the backend server**
   ```bash
   cd backend
   npm start
   ```

2. **Start the frontend**
   ```bash
   cd frontend
   npm start
   ```

3. **Test the flow**
   - Go to http://localhost:3000
   - Navigate to Job Upload or Job Pipeline
   - Click "Outlook" tab
   - Enter your Outlook email
   - Complete authentication
   - System should find job-related emails

### Troubleshooting

**Problem: "Authentication failed"**
- Check that `OUTLOOK_CLIENT_ID` and `OUTLOOK_CLIENT_SECRET` are correct
- Verify redirect URI matches exactly: `http://localhost:5000/api/outlook/callback`
- Make sure `OUTLOOK_TENANT_ID=common` for multi-tenant

**Problem: "No job descriptions found"**
- Ensure you have emails with job-related keywords
- Keywords searched: "job description", "hiring", "position", "role", "vacancy"
- Try sending yourself a test email with a job posting

**Problem: "Popup blocked"**
- Allow popups for localhost in your browser
- Check browser console for errors

**Problem: "Invalid redirect URI"**
- Make sure redirect URI in Azure exactly matches your `.env`
- No trailing slashes
- Correct protocol (http vs https)

---

## 🚀 Deployment Considerations

### For Production Deployment

1. **Update Redirect URIs in Azure**
   - Add production URL: `https://yourdomain.com/api/outlook/callback`
   - Keep localhost for testing

2. **Update Environment Variables**
   ```env
   OUTLOOK_REDIRECT_URI=https://yourdomain.com/api/outlook/callback
   ```

3. **Implement Persistent Token Storage**
   - Current implementation uses in-memory storage
   - For production, store tokens in MongoDB with encryption
   - Implement token refresh logic

4. **Add Rate Limiting**
   - Microsoft Graph has rate limits
   - Implement request throttling
   - Cache common queries

5. **Enable HTTPS**
   - OAuth requires HTTPS in production
   - Use SSL certificate
   - Update all URIs to https://

---

## 📊 How It Works (Technical Details)

### OAuth 2.0 Flow with PKCE

```
1. User clicks "Import from Outlook"
   ↓
2. Frontend requests auth URL from backend
   ↓
3. Backend generates PKCE challenge and state
   ↓
4. User redirected to Microsoft login
   ↓
5. User authenticates and grants permissions
   ↓
6. Microsoft redirects to callback with auth code
   ↓
7. Backend exchanges code for access token
   ↓
8. Token stored and returned to frontend
   ↓
9. Frontend uses token to fetch job emails
```

### Job Description Detection

The system uses a two-step approach:

1. **Keyword Filtering** (Fast)
   - Searches emails with job-related keywords
   - Filters by subject and body preview
   - Validates with multiple job indicators

2. **AI Extraction** (Accurate)
   - Uses Groq AI to parse job details
   - Extracts: title, company, skills, requirements
   - Falls back to keyword extraction if AI fails

---

## 📝 Code Structure

### Backend Files
```
backend/
├── controllers/outlookController.js    # Handles API requests
├── services/outlookService.js          # OAuth and email logic
└── routes/outlookRoutes.js             # API endpoints
```

### Frontend Files
```
frontend/
├── components/upload/JobUpload.tsx     # UI for job import
└── services/jobService.ts              # API calls
```

### Key API Endpoints
```
POST /api/outlook/initiate-auth        # Start OAuth flow
GET  /api/outlook/callback             # OAuth callback handler
POST /api/outlook/import               # Import job from emails
GET  /api/outlook/auth-status          # Check auth status
```

---

## ✅ Success Checklist

Before going live, verify:

- [ ] Azure app registration created with multi-tenant support
- [ ] Client ID and secret added to `.env`
- [ ] Tenant ID set to "common"
- [ ] Redirect URI matches exactly
- [ ] API permissions granted (User.Read, Mail.Read)
- [ ] Backend server running and configured
- [ ] Frontend can open auth popup
- [ ] Users can authenticate successfully
- [ ] Job descriptions are detected and imported
- [ ] Tokens are stored securely
- [ ] Error handling works properly

---

## 🆘 Support

If you encounter issues:

1. Check backend console logs for errors
2. Check browser console for frontend errors
3. Verify Azure app configuration
4. Test with a simple email containing "job description"
5. Ensure all environment variables are set correctly

---

## 📚 Additional Resources

- [Microsoft Graph API Documentation](https://docs.microsoft.com/graph/)
- [Azure AD App Registration Guide](https://docs.microsoft.com/azure/active-directory/develop/quickstart-register-app)
- [OAuth 2.0 Flow Documentation](https://docs.microsoft.com/azure/active-directory/develop/v2-oauth2-auth-code-flow)
- [MSAL Node.js Documentation](https://github.com/AzureAD/microsoft-authentication-library-for-js/tree/dev/lib/msal-node)

---

## 🎉 You're All Set!

Once configured, any user can:
1. Connect their Outlook account
2. Import job descriptions automatically
3. Match candidates instantly

No manual copy-paste needed! 🚀
