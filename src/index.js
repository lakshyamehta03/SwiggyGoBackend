import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import instamartRoutes from './routes/instamart.routes.js';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Routes
app.use('/auth', authRoutes);
app.use('/instamart', instamartRoutes);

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
