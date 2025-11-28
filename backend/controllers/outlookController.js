const outlookService = require('../services/outlookService');
const { parseJobDescription } = require('../services/parserService');

class OutlookController {
  async initiateAuth(req, res) {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      const { authUrl, state } = await outlookService.getAuthUrl(email);
      
      // Return the auth URL for frontend to redirect
      res.json({ 
        success: true,
        authUrl,
        message: 'Please complete authentication in the popup window'
      });
    } catch (error) {
      console.error('Error initiating auth:', error);
      res.status(500).json({ error: 'Failed to initiate authentication' });
    }
  }

  async handleCallback(req, res) {
    try {
      const { code, state } = req.query;
      if (!code || !state) {
        return res.status(400).json({ error: 'Invalid request' });
      }

      const result = await outlookService.acquireTokenByCode(state, code);
      
      // Redirect to frontend with success status
      res.redirect(`http://localhost:3000/dashboard?outlookAuth=success&email=${encodeURIComponent(result.email)}`);
    } catch (error) {
      console.error('Error in auth callback:', error);
      res.redirect('http://localhost:3000/dashboard?outlookAuth=error');
    }
  }

  async importJobDescription(req, res) {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      if (!outlookService.isAuthenticated(email)) {
        return res.status(401).json({ error: 'Not authenticated with Outlook' });
      }

      const accessToken = outlookService.getAccessToken(email);
      if (!accessToken) {
        return res.status(401).json({ error: 'Invalid or expired token' });
      }

      // Search for job-related emails
      const emails = await outlookService.searchEmails(
        accessToken,
        'job description OR job posting OR hiring OR career'
      );

      if (!emails || emails.length === 0) {
        return res.status(404).json({ error: 'No job-related emails found' });
      }

      // Get the most recent email with job description
      const latestEmail = emails[0];
      const emailContent = latestEmail.body.content || '';
      
      // Parse the job description
      const jobData = await parseJobDescription(emailContent);
      
      // Add email metadata
      jobData.source = {
        type: 'outlook',
        email: latestEmail.from.emailAddress.address,
        receivedDate: latestEmail.receivedDateTime,
        subject: latestEmail.subject
      };

      res.json({
        success: true,
        job: jobData
      });
    } catch (error) {
      console.error('Error importing from Outlook:', error);
      res.status(500).json({ error: 'Failed to import job description from Outlook' });
    }
  }

  async checkAuthStatus(req, res) {
    try {
      const { email } = req.query;
      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      const isAuthenticated = outlookService.isAuthenticated(email);
      res.json({ authenticated: isAuthenticated });
    } catch (error) {
      console.error('Error checking auth status:', error);
      res.status(500).json({ error: 'Failed to check authentication status' });
    }
  }
}

module.exports = new OutlookController();
