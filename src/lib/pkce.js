import crypto from 'crypto';

/**
 * Generate PKCE Code Verifier and Code Challenge (S256).
 */
export const generatePKCE = () => {
  // Generate a random 32-byte verifier
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  
  // Create S256 challenge
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');

  return { codeVerifier, codeChallenge };
};
