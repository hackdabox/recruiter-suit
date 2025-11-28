const axios = require('axios');
const { PublicClientApplication, CryptoProvider } = require('@azure/msal-node');

// Load config from environment variables to support multi-tenant
const msalConfig = {
  auth: {
    clientId: process.env.OUTLOOK_CLIENT_ID || 'a56f8e7f-3970-4f0a-b3b5-016e4a623ec1',
    // Use 'common' for multi-tenant (any Microsoft account can authenticate)
    authority: `https://login.microsoftonline.com/${process.env.OUTLOOK_TENANT_ID || 'common'}`,
    clientSecret: process.env.OUTLOOK_CLIENT_SECRET || 'vKw8Q~hnagoECLOGLrqlLkd_aJf96KsFleJ7gcMw',
  },
  system: {
    loggerOptions: {
      loggerCallback(loglevel, message, containsPii) {
        if (process.env.NODE_ENV === 'development') {
          console.log(message);
        }
      },
      piiLoggingEnabled: false,
      logLevel: process.env.NODE_ENV === 'development' ? 'Info' : 'Error',
    },
  },
};

const SCOPES = ['User.Read', 'Mail.Read'];
const REDIRECT_URI = process.env.OUTLOOK_REDIRECT_URI || 'http://localhost:5000/api/outlook/callback';

const pca = new PublicClientApplication(msalConfig);
const cryptoProvider = new CryptoProvider();

// In-memory store for auth state (replace with a proper database in production)
const authStates = new Map();
const tokenCache = new Map();

class OutlookService {
  async getAuthUrl(email) {
    const state = cryptoProvider.createNewGuid();
    const pkceCodes = await cryptoProvider.generatePkceCodes();
    
    // Store the PKCE codes and email
    authStates.set(state, { 
      verifier: pkceCodes.verifier,
      email
    });

    const authUrl = await pca.getAuthCodeUrl({
      scopes: SCOPES,
      redirectUri: REDIRECT_URI,
      state,
      codeChallenge: pkceCodes.challenge,
      codeChallengeMethod: 'S256',
    });

    return { authUrl, state };
  }

  async acquireTokenByCode(state, code) {
    const authState = authStates.get(state);
    if (!authState) {
      throw new Error('Invalid state');
    }

    const { verifier, email } = authState;
    
    try {
      const tokenResponse = await pca.acquireTokenByCode({
        code,
        scopes: SCOPES,
        redirectUri: REDIRECT_URI,
        codeVerifier: verifier,
      });

      // Store the token with the email as key
      tokenCache.set(email, {
        accessToken: tokenResponse.accessToken,
        expiresOn: tokenResponse.expiresOn,
        account: tokenResponse.account,
      });

      return { success: true, email };
    } catch (error) {
      console.error('Error acquiring token:', error);
      throw error;
    } finally {
      // Clean up the state
      authStates.delete(state);
    }
  }

  async getUserProfile(accessToken) {
    try {
      const response = await axios.get('https://graph.microsoft.com/v1.0/me', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      return response.data;
    } catch (error) {
      console.error('Error getting user profile:', error);
      throw error;
    }
  }

  async searchEmails(accessToken, searchQuery = '') {
    try {
      const response = await axios.get(
        `https://graph.microsoft.com/v1.0/me/messages?$search="${encodeURIComponent(searchQuery)}"&$select=subject,from,receivedDateTime,body`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      return response.data.value || [];
    } catch (error) {
      console.error('Error searching emails:', error);
      throw error;
    }
  }

  isAuthenticated(email) {
    const tokenData = tokenCache.get(email);
    if (!tokenData) return false;
    
    // Check if token is expired
    return new Date(tokenData.expiresOn) > new Date();
  }

  getAccessToken(email) {
    const tokenData = tokenCache.get(email);
    if (!tokenData || new Date(tokenData.expiresOn) <= new Date()) {
      return null;
    }
    return tokenData.accessToken;
  }
}

module.exports = new OutlookService();
