import express, { Request, Response } from 'express';
import outlookService from '../services/outlookService';

const router = express.Router();

// Store user tokens temporarily (in production, use database or secure session)
const userTokens = new Map<string, { accessToken: string; expiresOn: Date }>();

/**
 * GET /api/outlook/auth/login
 * Get Outlook OAuth login URL
 */
router.get('/auth/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.query.userId as string || 'default-user';

    if (!outlookService.isConfigured()) {
      res.status(500).json({
        error: 'Outlook service not configured. Please check environment variables.',
        configured: false
      });
      return;
    }

    // Get OAuth URL
    const authUrl = await outlookService.getAuthUrl(userId);

    console.log(`🔗 Generated Outlook auth URL for user: ${userId}`);

    res.json({
      success: true,
      authUrl,
      message: 'Redirect user to this URL to authenticate with Outlook'
    });

  } catch (error: any) {
    console.error('❌ Error generating auth URL:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/outlook/auth/callback
 * OAuth callback endpoint - Microsoft redirects here after user login
 */
router.get('/auth/callback', async (req: Request, res: Response): Promise<void> => {
  try {
    const code = req.query.code as string;
    const state = req.query.state as string; // userId
    const error = req.query.error as string;

    // Handle authorization errors
    if (error) {
      console.error('❌ OAuth error:', error);
      res.redirect(`http://localhost:3000/resume-dashboard?outlook_error=${encodeURIComponent(error)}`);
      return;
    }

    if (!code) {
      res.status(400).json({ error: 'Authorization code is required' });
      return;
    }

    const userId = state || 'default-user';

    // Exchange code for access token
    const tokenResponse = await outlookService.acquireTokenByCode(code, userId);

    // Store token (in production, save to database with encryption)
    userTokens.set(userId, {
      accessToken: tokenResponse.accessToken,
      expiresOn: tokenResponse.expiresOn
    });

    console.log(`✅ User authenticated successfully: ${userId}`);

    // Redirect back to frontend with success
    res.redirect(`http://localhost:3000/resume-dashboard?outlook_connected=true`);

  } catch (error: any) {
    console.error('❌ OAuth callback error:', error);
    res.redirect(`http://localhost:3000/resume-dashboard?outlook_error=${encodeURIComponent(error.message)}`);
  }
});

/**
 * POST /api/outlook/sync
 * Sync resumes from Outlook emails
 */
router.post('/sync', async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId = 'default-user', syncPeriod = 'lastMonth' } = req.body;

    // Check if user is authenticated
    const tokenData = userTokens.get(userId);

    if (!tokenData) {
      res.status(401).json({
        error: 'Not authenticated. Please login with Outlook first.',
        authenticated: false
      });
      return;
    }

    // Check if token is expired
    if (new Date() >= tokenData.expiresOn) {
      userTokens.delete(userId);
      res.status(401).json({
        error: 'Token expired. Please login again.',
        authenticated: false
      });
      return;
    }

    console.log(`🔄 Starting Outlook sync for user ${userId} - Period: ${syncPeriod}`);

    // Get user email from token (you can store this during auth)
    const userEmail = userId; // In production, fetch from Microsoft Graph /me endpoint

    // Sync resumes
    const result = await outlookService.syncResumes(tokenData.accessToken, {
      syncPeriod: syncPeriod as 'lastMonth' | 'all',
      userEmail
    });

    res.json({
      success: true,
      message: `Successfully synced ${result.resumesProcessed} resume(s) from Outlook`,
      resumesProcessed: result.resumesProcessed,
      errors: result.errors,
      userEmail: result.userEmail
    });

  } catch (error: any) {
    console.error('❌ Outlook sync error:', error);

    // Handle specific Graph API errors
    if (error.statusCode === 401) {
      res.status(401).json({
        error: 'Authentication failed. Please login again.',
        authenticated: false
      });
      return;
    }

    res.status(500).json({
      error: error.message || 'Failed to sync resumes from Outlook'
    });
  }
});

/**
 * POST /api/outlook/sync-jobs
 * Sync job descriptions from Outlook emails
 */
router.post('/sync-jobs', async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId = 'default-user', syncPeriod = 'lastMonth' } = req.body;

    // Check if user is authenticated
    const tokenData = userTokens.get(userId);

    if (!tokenData) {
      res.status(401).json({
        error: 'Not authenticated. Please login with Outlook first.',
        authenticated: false
      });
      return;
    }

    // Check if token is expired
    if (new Date() >= tokenData.expiresOn) {
      userTokens.delete(userId);
      res.status(401).json({
        error: 'Token expired. Please login again.',
        authenticated: false
      });
      return;
    }

    console.log(`🔄 Starting Outlook job sync for user ${userId} - Period: ${syncPeriod}`);

    // Get user email from token
    const userEmail = userId;

    // Sync jobs
    const result = await outlookService.syncJobs(tokenData.accessToken, {
      syncPeriod: syncPeriod as 'lastMonth' | 'all',
      userEmail
    });

    res.json({
      success: true,
      message: `Successfully synced ${result.jobsProcessed} job(s) from Outlook`,
      jobsProcessed: result.jobsProcessed,
      errors: result.errors,
      userEmail: result.userEmail
    });

  } catch (error: any) {
    console.error('❌ Outlook job sync error:', error);

    // Handle specific Graph API errors
    if (error.statusCode === 401) {
      res.status(401).json({
        error: 'Authentication failed. Please login again.',
        authenticated: false
      });
      return;
    }

    res.status(500).json({
      error: error.message || 'Failed to sync jobs from Outlook'
    });
  }
});

/**
 * GET /api/outlook/status
 * Check Outlook connection and sync status
 */
router.get('/status', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.query.userId as string || 'default-user';

    const tokenData = userTokens.get(userId);
    const isAuthenticated = tokenData && new Date() < tokenData.expiresOn;

    // Get sync stats
    const stats = await outlookService.getSyncStats();

    res.json({
      success: true,
      configured: outlookService.isConfigured(),
      authenticated: isAuthenticated,
      tokenExpiry: tokenData?.expiresOn || null,
      stats: {
        totalResumes: stats.total,
        lastMonthResumes: stats.lastMonth,
        lastSync: stats.lastSync,
        lastSyncBy: stats.lastSyncBy
      }
    });

  } catch (error: any) {
    console.error('❌ Error checking Outlook status:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/outlook/disconnect
 * Disconnect Outlook and clear tokens
 */
router.delete('/disconnect', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.body.userId || 'default-user';

    // Remove stored token
    userTokens.delete(userId);

    console.log(`🔌 User disconnected from Outlook: ${userId}`);

    res.json({
      success: true,
      message: 'Successfully disconnected from Outlook'
    });

  } catch (error: any) {
    console.error('❌ Error disconnecting Outlook:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/outlook/resumes/clear
 * Clear all Outlook-synced resumes
 */
router.delete('/resumes/clear', async (req: Request, res: Response): Promise<void> => {
  try {
    const deletedCount = await outlookService.clearOutlookResumes();

    res.json({
      success: true,
      message: `Successfully deleted ${deletedCount} Outlook resume(s)`,
      deletedCount
    });

  } catch (error: any) {
    console.error('❌ Error clearing Outlook resumes:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/outlook/initiate-auth
 * Initiate OAuth flow for job description import
 */
router.post('/initiate-auth', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    if (!outlookService.isConfigured()) {
      res.status(500).json({
        error: 'Outlook service not configured. Please check environment variables.',
        configured: false
      });
      return;
    }

    const authUrl = await outlookService.getAuthUrl(email);
    
    res.json({ 
      success: true,
      authUrl,
      message: 'Please complete authentication in the popup window'
    });
  } catch (error: any) {
    console.error('Error initiating auth:', error);
    res.status(500).json({ error: 'Failed to initiate authentication' });
  }
});

/**
 * GET /api/outlook/callback
 * OAuth callback for job description import (alternative to /auth/callback)
 */
router.get('/callback', async (req: Request, res: Response): Promise<void> => {
  try {
    const { code, state, error: oauthError } = req.query;
    
    if (oauthError) {
      console.error('OAuth error:', oauthError);
      res.send(`
        <html>
          <body>
            <script>
              window.opener.postMessage({ type: 'outlook-auth', success: false, error: '${oauthError}' }, '*');
              window.close();
            </script>
            <p>Authentication failed. You can close this window.</p>
          </body>
        </html>
      `);
      return;
    }

    if (!code || !state) {
      res.send(`
        <html>
          <body>
            <script>
              window.opener.postMessage({ type: 'outlook-auth', success: false, error: 'Invalid callback parameters' }, '*');
              window.close();
            </script>
            <p>Invalid request. You can close this window.</p>
          </body>
        </html>
      `);
      return;
    }

    // The TypeScript service uses different method signature
    const result = await outlookService.acquireTokenByCode(code as string, state as string);
    
    // Store the token for this user (email)
    userTokens.set(state as string, {
      accessToken: result.accessToken,
      expiresOn: result.expiresOn
    });
    
    console.log(`✅ Token stored for user: ${state}`);
    
    // Send message to parent window and close popup
    res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage({ 
              type: 'outlook-auth', 
              success: true, 
              email: '${state}'
            }, '*');
            setTimeout(() => window.close(), 1000);
          </script>
          <div style="font-family: Arial; text-align: center; padding: 50px;">
            <h2 style="color: #10B981;">✓ Authentication Successful!</h2>
            <p>You can now close this window and return to the application.</p>
            <p style="color: #6B7280; font-size: 14px;">This window will close automatically...</p>
          </div>
        </body>
      </html>
    `);
  } catch (error: any) {
    console.error('Error in auth callback:', error);
    res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage({ type: 'outlook-auth', success: false, error: 'Authentication failed' }, '*');
            window.close();
          </script>
          <p>Authentication failed. You can close this window.</p>
        </body>
      </html>
    `);
  }
});

/**
 * POST /api/outlook/import
 * Import job description from LOCAL Outlook (no OAuth needed)
 * Accesses Outlook directly via COM automation if Outlook is installed
 */
router.post('/import', async (req: Request, res: Response): Promise<void> => {
  try {
    console.log('📧 Accessing local Outlook application...');
    
    // Use local Outlook service (no authentication needed)
    const localOutlookService = require('../../services/localOutlookService');
    
    // Check if Outlook is available
    const isAvailable = await localOutlookService.isOutlookAvailable();
    if (!isAvailable) {
      res.status(503).json({ 
        error: 'Outlook is not running on this computer. Please open Outlook and try again.',
        success: false
      });
      return;
    }

    // Get the latest job description attachment
    const attachment = await localOutlookService.getLatestJobDescription();
    
    if (!attachment) {
      res.status(404).json({ 
        error: 'No job description files found in recent Outlook emails',
        success: false
      });
      return;
    }

    console.log(`📎 Found: ${attachment.FileName} from "${attachment.Subject}"`);

    // Parse the file using existing parser service
    const parserService = require('../services/parserService').default;
    let parsedJob: any = {};

    try {
      // Extract text from the file
      const text = await parserService.extractText(attachment.FilePath);
      
      // Try AI parsing first
      const groqService = require('../services/groqService').default;
      try {
        parsedJob = await groqService.parseJobDescriptionFromEmail(text);
      } catch (aiError) {
        console.log('⚠️ AI parsing failed, using basic extraction');
        // Basic fallback
        parsedJob = {
          title: attachment.Subject.replace(/^(re:|fwd?:|fw:)\s*/i, '').trim(),
          company: 'Company',
          description: text.substring(0, 500),
          requirements: {
            skills: []
          }
        };
      }
    } catch (parseError: any) {
      console.error('Failed to parse attachment:', parseError);
      parsedJob = {
        title: attachment.Subject,
        company: 'Company',
        description: attachment.Body,
        requirements: {
          skills: []
        }
      };
    }

    // Add email metadata
    parsedJob.source = {
      type: 'outlook-local',
      email: attachment.From,
      receivedDate: attachment.ReceivedDate,
      subject: attachment.Subject,
      fileName: attachment.FileName
    };

    // Cleanup temp file
    localOutlookService.cleanupTempFiles(attachment.FilePath);

    res.json({
      success: true,
      job: parsedJob,
      message: `Imported from: ${attachment.FileName}`
    });

  } catch (error: any) {
    console.error('❌ Error importing from Outlook:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to import job description from Outlook',
      success: false
    });
  }
});

/**
 * GET /api/outlook/auth-status
 * Check if user is authenticated
 */
router.get('/auth-status', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.query;
    
    if (!email) {
      res.json({ 
        authenticated: false,
        configured: outlookService.isConfigured()
      });
      return;
    }

    const tokenData = userTokens.get(email as string);
    const isAuthenticated = tokenData && new Date(tokenData.expiresOn) > new Date();

    res.json({ 
      authenticated: isAuthenticated,
      configured: outlookService.isConfigured(),
      email: email
    });
  } catch (error: any) {
    console.error('Error checking auth status:', error);
    res.status(500).json({ 
      error: 'Failed to check authentication status',
      authenticated: false
    });
  }
});

export default router;
