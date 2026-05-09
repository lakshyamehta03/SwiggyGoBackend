import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config/env.js';
import { authService } from './services/auth.service.js';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// --- Auth Routes ---

/**
 * Initiate the Swiggy OAuth flow.
 * Returns: { sessionId, authorizeUrl }
 */
app.post('/auth/start-auth', async (req, res) => {
  console.log("HIIIII in the backeeeend", req.body);
  try {
    const result = await authService.startFlow();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to start auth flow' });
  }
});

/**
 * OAuth Callback from Swiggy.
 * Backend validates state and exchanges code for tokens.
 */
app.get('/callback', async (req, res) => {
  const { code, state } = req.query;

  if (!code || !state) {
    return res.status(400).send('Missing code or state');
  }

  try {
    await authService.handleCallback(code, state);
    // Success UI for the browser window
    res.send(`
      <div style="font-family: sans-serif; text-align: center; margin-top: 100px;">
        <h1 style="color: #00D4AA;">Swiggy Authenticated!</h1>
        <p>You can now return to the SwiggyGo app.</p>
        <script>setTimeout(() => window.close(), 3000);</script>
      </div>
    `);
  } catch (error) {
    res.status(400).send(`Authentication failed: ${error.message}`);
  }
});

/**
 * Polling endpoint for the mobile app to check auth status.
 */
app.get('/auth/status/:sessionId', async (req, res) => {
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
app.get('/auth/me', async (req, res) => {
  console.log("Pinging the backend");
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];
  const payload = await authService.verifyJWT(token);

  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  res.json({
    userId: payload.userId,
    authenticated: true
  });
});

// --- Server Start ---
app.listen(config.port, '0.0.0.0', () => {
  console.log(`
  🚀 SwiggyGo Backend is running!
  --------------------------------------------------
  Port:        ${config.port}
  Base URL:    ${config.baseUrl}
  Redirect URI: ${config.swiggy.redirectUri}
  --------------------------------------------------
  `);
});
