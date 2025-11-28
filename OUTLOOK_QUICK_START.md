# 🚀 Quick Start: Outlook Job Import Setup

> **Goal**: Get Outlook job description import working in 10 minutes!

---

## ⚡ Super Quick Setup (5 Steps)

### Step 1: Register Azure App (5 minutes)

1. Go to https://portal.azure.com
2. Search "App registrations" → Click "+ New registration"
3. Fill in:
   - **Name**: `ATS Resume Optimizer`
   - **Account types**: Select **"Accounts in any organizational directory and personal Microsoft accounts"** ✅ (This is the multi-tenant option!)
   - **Redirect URI**: Select "Web" and enter: `http://localhost:5000/api/outlook/callback`
4. Click **"Register"**

### Step 2: Get Your Credentials (2 minutes)

After registration, you'll see the app overview page:

1. **Copy Application (client) ID**
   - You'll see it on the overview page
   - Save it for Step 4

2. **Create a Client Secret**
   - Click "Certificates & secrets" (left sidebar)
   - Click "+ New client secret"
   - Description: `Outlook Integration`
   - Expires: `24 months`
   - Click "Add"
   - **⚠️ COPY THE VALUE NOW** (you can't see it again!)
   - Save it for Step 4

### Step 3: Set Permissions (1 minute)

1. Click "API permissions" (left sidebar)
2. Click "+ Add a permission"
3. Select "Microsoft Graph"
4. Select "Delegated permissions"
5. Search and check:
   - ✅ `User.Read`
   - ✅ `Mail.Read`
6. Click "Add permissions"
7. (Optional) Click "Grant admin consent" if you're an admin

### Step 4: Configure Your App (1 minute)

Open the `.env` file in your project root directory and update these lines:

```env
OUTLOOK_CLIENT_ID=paste-your-client-id-here
OUTLOOK_CLIENT_SECRET=paste-your-client-secret-value-here
OUTLOOK_TENANT_ID=common
OUTLOOK_REDIRECT_URI=http://localhost:5000/api/outlook/callback
```

**⚠️ IMPORTANT**: 
- Use `OUTLOOK_TENANT_ID=common` (not your actual tenant ID)
- This allows ANY Microsoft account to authenticate!

### Step 5: Restart Your Server (1 minute)

```bash
# Stop the backend if running (Ctrl+C)
cd backend
npm start
```

---

## ✅ Test It Out!

1. Open your app: http://localhost:3000
2. Navigate to **Job Upload** or **Job Pipeline** page
3. Click the **"Outlook"** tab
4. Enter your Outlook email address
5. Click **"Import from Outlook"**
6. A popup will open for Microsoft login
7. Sign in and accept permissions
8. System searches your emails for job descriptions
9. Job details automatically imported! 🎉

---

## 📧 Prepare Test Emails (Optional)

To test the feature, send yourself an email with a job description:

**Subject**: `Software Engineer - Job Description`

**Body**:
```
We are hiring a Senior Software Engineer

Requirements:
- 5+ years of experience
- Python, JavaScript, React
- AWS, Docker, Kubernetes
- Bachelor's degree in Computer Science

Location: Remote
Salary: $120,000 - $150,000

Responsibilities:
- Build scalable web applications
- Lead technical projects
- Mentor junior developers
```

After sending, use the Outlook import feature to test!

---

## 🐛 Troubleshooting

### Problem: "Authentication failed"
**Solution**: 
- Double-check your `OUTLOOK_CLIENT_ID` and `OUTLOOK_CLIENT_SECRET`
- Make sure you copied the client secret VALUE, not the ID
- Verify `OUTLOOK_TENANT_ID=common` (not your actual tenant ID)

### Problem: "Redirect URI mismatch"
**Solution**:
- In Azure Portal, verify redirect URI is exactly: `http://localhost:5000/api/outlook/callback`
- No trailing slash
- Must be lowercase
- Must match your `.env` exactly

### Problem: "No job descriptions found"
**Solution**:
- Send yourself a test email with job-related keywords
- Keywords searched: "job description", "hiring", "position", "role", "opening"
- Make sure the email is in your inbox (not spam/trash)

### Problem: "Popup blocked"
**Solution**:
- Allow popups for `localhost` in your browser settings
- Chrome: Click the popup icon in address bar → Always allow
- Look for browser notifications about blocked popups

### Problem: "Backend not receiving requests"
**Solution**:
- Make sure backend is running on port 5000: `http://localhost:5000`
- Check backend console for errors
- Verify `PORT=5000` in your `.env`

---

## 🎯 What Happens Next?

Once setup is complete:

✅ **Any user** can connect their Outlook account  
✅ **No Azure tenant restrictions** (multi-tenant enabled)  
✅ **Automatic job detection** in recent emails  
✅ **AI extracts job details** (title, company, skills, requirements)  
✅ **One-click import** into your ATS  

---

## 🔐 Security Notes

- ✅ OAuth 2.0 with PKCE (most secure flow)
- ✅ Only reads emails with job keywords
- ✅ No email content stored permanently
- ✅ Tokens expire after 1 hour
- ✅ Users can revoke access anytime in Microsoft account settings

---

## 📚 Need More Details?

See the full documentation: [OUTLOOK_JOB_IMPORT_SETUP.md](./OUTLOOK_JOB_IMPORT_SETUP.md)

---

## ✨ Success!

If you completed all steps, you should now be able to:

1. ✅ Connect any Outlook/Microsoft account
2. ✅ Import job descriptions from emails automatically
3. ✅ Save hours of manual copy-pasting

**Questions?** Check the troubleshooting section above or the full setup guide.

---

**Happy Recruiting! 🎉**
