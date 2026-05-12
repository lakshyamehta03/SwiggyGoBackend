import express from 'express';
import { instamartService } from '../services/instamart/instamart.service.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

/**
 * Get User Addresses
 * GET /instamart/addresses
 */
router.get('/addresses', authenticate, async (req, res) => {
  try {
    const result = await instamartService.getAddresses(req.user.swiggyToken);
    res.json(result);
  } catch (error) {
    handleError(res, error, 'Failed to fetch addresses');
  }
});

/**
 * Search Products
 * GET /instamart/search?query=...&addressId=...
 */
router.get('/search', authenticate, async (req, res) => {
  const { query, addressId } = req.query;

  if (!query || !addressId) {
    return res.status(400).json({ error: 'Missing query or addressId' });
  }

  try {
    const result = await instamartService.searchProducts(query, addressId, req.user.swiggyToken);
    res.json(result);
  } catch (error) {
    handleError(res, error, 'Search failed');
  }
});

/**
 * Get Cart
 * GET /instamart/cart?addressId=...
 */
router.get('/cart', authenticate, async (req, res) => {
  const { addressId } = req.query;
  try {
    const result = await instamartService.getCart(req.user.swiggyToken, addressId);
    res.json(result);
  } catch (error) {
    handleError(res, error, 'Failed to fetch cart');
  }
});

/**
 * Add Item to Cart
 * POST /instamart/cart/add
 * Body: { spinId, quantity, addressId }
 */
router.post('/cart/add', authenticate, async (req, res) => {
  const { spinId, quantity, addressId } = req.body;

  if (!spinId || !quantity || !addressId) {
    return res.status(400).json({ error: 'Missing spinId, quantity, or addressId' });
  }

  try {
    const result = await instamartService.addItemToCart(
      spinId, 
      parseInt(quantity), 
      addressId, 
      req.user.swiggyToken
    );
    res.json(result);
  } catch (error) {
    handleError(res, error, 'Failed to add item to cart');
  }
});

/**
 * Update Cart (Generic replacement)
 * POST /instamart/cart/update
 * Body: { items, addressId }
 */
router.post('/cart/update', authenticate, async (req, res) => {
  const { items, addressId } = req.body;

  if (!Array.isArray(items) || !addressId) {
    return res.status(400).json({ error: 'Missing items array or addressId' });
  }

  try {
    const result = await instamartService.updateCart(
      items,
      addressId,
      req.user.swiggyToken
    );
    res.json(result);
  } catch (error) {
    handleError(res, error, 'Failed to update cart');
  }
});

/**
 * Global error handler for routes
 */
function handleError(res, error, defaultMessage) {
  if (error.status === 401) {
    return res.status(401).json({ 
      error: 'Swiggy session expired', 
      code: 'SWIGGY_AUTH_EXPIRED',
      details: error.message 
    });
  }
  
  console.error(`[InstamartRoute] Error:`, error.message);
  res.status(500).json({ error: error.message || defaultMessage });
}

export default router;
