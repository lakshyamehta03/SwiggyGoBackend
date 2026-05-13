import express from 'express';
import { authService } from '../services/auth/auth.service.js';
import { jwtService } from '../services/auth/jwt.service.js';

const router = express.Router();

/**
 * Initiate the Swiggy OAuth flow.
 * Returns: { sessionId, authorizeUrl }
 */
router.post('/start-auth', async (req, res) => {
  try {
    const result = await authService.startFlow();
    res.json(result);
  } catch (error) {
    console.error('[Route: StartAuth] Error:', error);
    res.status(500).json({ error: 'Failed to start auth flow' });
  }
});

/**
 * OAuth Callback from Swiggy.
 * Backend validates state and exchanges code for tokens.
 */
router.get('/callback', async (req, res) => {
  const { code, state } = req.query;

  if (!code || !state) {
    return res.status(400).send('Missing code or state');
  }

  try {
    await authService.handleCallback(code, state);
    
    // Success UI for the browser window (closes itself after 3 seconds)
    res.send(`
      <div style="font-family: sans-serif; text-align: center; margin-top: 100px; background: #121212; color: white; height: 100vh; padding-top: 50px;">
        <h1 style="color: #00D4AA;">Swiggy Authenticated!</h1>
        <p style="color: #888;">You can now return to the SwiggyGo app.</p>
        <div style="margin-top: 20px; color: #555; font-size: 0.8rem;">Closing window...</div>
        <script>setTimeout(() => window.close(), 3000);</script>
      </div>
    `);
  } catch (error) {
    console.error('[Route: Callback] Error:', error);
    res.status(400).send(`Authentication failed: ${error.message}`);
  }
});

/**
 * Polling endpoint for the mobile app to check auth status.
 */
router.get('/status/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const status = await authService.getStatus(sessionId);

    if (!status) {
      return res.status(404).json({ error: 'Session not found or expired' });
    }

    res.json(status);
  } catch (error) {
    console.error(`[Route: Status] Error checking status for ${req.params.sessionId}:`, error);
    res.status(500).json({ error: 'Internal server error checking session status' });
  }
});

/**
 * Protected 'me' endpoint to verify the backend session token.
 */
router.get('/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];
  const payload = await jwtService.verify(token);

  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  res.json({
    userId: payload.userId,
    authenticated: true
  });
});

export default router;
