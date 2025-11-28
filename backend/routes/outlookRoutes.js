const express = require('express');
const router = express.Router();
const outlookController = require('../controllers/outlookController');

// Initiate Outlook OAuth2 flow
router.post('/initiate-auth', outlookController.initiateAuth);

// Handle OAuth2 callback
router.get('/callback', outlookController.handleCallback);

// Import job description from Outlook
router.post('/import', outlookController.importJobDescription);

// Check authentication status
router.get('/auth-status', outlookController.checkAuthStatus);

module.exports = router;
