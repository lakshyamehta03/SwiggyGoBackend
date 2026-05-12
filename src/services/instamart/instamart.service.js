import { mcpClient } from '../../lib/mcp.client.js';

class InstamartService {
  /**
   * Get all saved delivery addresses for the user.
   */
  async getAddresses(swiggyToken) {
    const response = await mcpClient.callTool(
      'im',
      'get_addresses',
      {},
      swiggyToken
    );

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to fetch addresses');
    }

    return {
      addresses: response.data.addresses.map(a => ({
        id: a.id,
        line: a.addressLine,
        tag: a.addressTag,
        category: a.addressCategory,
        phone: a.phoneNumber
      }))
    };
  }

  /**
   * Search for products in Instamart.
   */
  async searchProducts(query, addressId, swiggyToken) {
    const response = await mcpClient.callTool(
      'im',
      'search_products',
      { query, addressId },
      swiggyToken
    );

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to search products');
    }

    // Transform to clean DTO
    return {
      products: response.data.products.map(p => ({
        id: p.productId,
        name: p.displayName,
        brand: p.brand,
        variations: p.variations.map(v => ({
          spinId: v.spinId,
          quantity: v.quantityDescription,
          price: v.price.offerPrice,
          mrp: v.price.mrp,
          isAvailable: v.isInStockAndAvailable,
          imageUrl: v.imageUrl
        }))
      })),
      message: response.message
    };
  }

  /**
   * Get current cart details.
   * If addressId is provided, we sync the cart to that address first.
   */
  async getCart(swiggyToken, addressId = null) {
    const response = await mcpClient.callTool(
      'im',
      'get_cart',
      {},
      swiggyToken
    );

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to fetch cart');
    }

    // If no addressId provided, or it already matches, return as is
    if (!addressId || (response.data.selectedAddressDetails?.id === addressId)) {
      return this._formatCartResponse(response);
    }

    // If address changed, we need to call update_cart to sync the session
    const items = response.data.items?.map(item => ({
      spinId: item.spinId,
      quantity: item.quantity
    })) || [];

    const updateResponse = await mcpClient.callTool(
      'im',
      'update_cart',
      {
        selectedAddressId: addressId,
        items: items
      },
      swiggyToken
    );

    if (!updateResponse.success) {
      throw new Error(updateResponse.error?.message || 'Failed to sync cart address');
    }

    return this._formatCartResponse(updateResponse);
  }

  /**
   * Append an item to the cart.
   * Since update_cart replaces the entire cart, we must fetch first.
   */
  async addItemToCart(spinId, quantity, addressId, swiggyToken) {
    // 1. Get current cart
    const currentCartResponse = await mcpClient.callTool(
      'im',
      'get_cart',
      {},
      swiggyToken
    );

    let items = [];
    if (currentCartResponse.success && currentCartResponse.data.items) {
      items = currentCartResponse.data.items.map(item => ({
        spinId: item.spinId,
        quantity: item.quantity
      }));
    }

    // 2. Append or update new item
    const existingIndex = items.findIndex(i => i.spinId === spinId);
    if (existingIndex > -1) {
      items[existingIndex].quantity += quantity;
    } else {
      items.push({ spinId, quantity });
    }

    // 3. Update cart
    const updateResponse = await mcpClient.callTool(
      'im',
      'update_cart',
      {
        selectedAddressId: addressId,
        items: items
      },
      swiggyToken
    );

    if (!updateResponse.success) {
      throw new Error(updateResponse.error?.message || 'Failed to update cart');
    }

    return this._formatCartResponse(updateResponse);
  }

  /**
   * Update the entire cart.
   * If items is empty, calls clear_cart.
   */
  async updateCart(items, addressId, swiggyToken) {
    if (items.length === 0) {
      return this.clearCart(swiggyToken);
    }

    const response = await mcpClient.callTool(
      'im',
      'update_cart',
      {
        selectedAddressId: addressId,
        items: items
      },
      swiggyToken
    );

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to update cart');
    }

    return this._formatCartResponse(response);
  }

  /**
   * Clear the cart using the clear_cart tool.
   */
  async clearCart(swiggyToken) {
    const response = await mcpClient.callTool(
      'im',
      'clear_cart',
      {},
      swiggyToken
    );

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to clear cart');
    }

    // Swiggy's clear_cart returns success:true but might have empty data.
    // We return a default empty cart structure if data is missing.
    return {
      total: 0,
      items: [],
      billBreakdown: [],
      toPay: 0,
      address: null,
      message: response.message || 'Cart cleared successfully'
    };
  }

  /**
   * Helper to format cart responses consistently.
   */
  _formatCartResponse(response) {
    const data = response.data;
    return {
      total: data.cartTotalAmount,
      items: data.items.map(i => ({
        spinId: i.spinId,
        name: i.itemName,
        quantity: i.quantity,
        price: i.discountedFinalPrice,
        mrp: i.mrp
      })),
      billBreakdown: data.billBreakdown.lineItems.map(li => ({
        label: li.label,
        value: li.value
      })),
      toPay: data.billBreakdown.toPay.value,
      address: data.selectedAddressDetails ? {
        id: data.selectedAddressDetails.id,
        line: data.selectedAddressDetails.address,
        area: data.selectedAddressDetails.area
      } : null,
      message: response.message
    };
  }
}

export const instamartService = new InstamartService();
