import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: process.env.PORT || 3000,
  baseUrl: process.env.BASE_URL || 'http://localhost:3000',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-key-change-me',
  
  swiggy: {
    clientId: process.env.SWIGGY_CLIENT_ID,
    redirectUri: process.env.SWIGGY_REDIRECT_URI,
    scopes: process.env.SWIGGY_SCOPES || 'mcp:tools mcp:resources mcp:prompts',
    authBaseUrl: 'https://mcp.swiggy.com/auth',
    mcpApiRoot: 'https://mcp.swiggy.com'
  }
};

// Validate required config
if (!config.swiggy.clientId) {
  console.warn('WARNING: SWIGGY_CLIENT_ID is not set in .env');
}
if (!config.swiggy.redirectUri) {
  console.warn('WARNING: SWIGGY_REDIRECT_URI is not set in .env');
}
