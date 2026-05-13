import { mcpClient } from '../../lib/mcp.client.js';

class InstamartService {
  async getAddresses(swiggyToken) {
    const response = await mcpClient.callTool('im', 'get_addresses', {}, swiggyToken);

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

  async searchProducts(query, addressId, swiggyToken) {
    const response = await mcpClient.callTool(
      'im', 'search_products', { query, addressId }, swiggyToken
    );

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to search products');
    }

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

  async getCart(swiggyToken, addressId = null) {
    const response = await mcpClient.callTool('im', 'get_cart', {}, swiggyToken);

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to fetch cart');
    }

    if (!addressId || response.data.selectedAddressDetails?.id === addressId) {
      return this._formatCartResponse(response);
    }

    const items = this._extractItems(response);
    const updateResponse = await mcpClient.callTool(
      'im', 'update_cart', { selectedAddressId: addressId, items }, swiggyToken
    );

    if (!updateResponse.success) {
      throw new Error(updateResponse.error?.message || 'Failed to sync cart address');
    }

    return this._formatCartResponse(updateResponse);
  }

  async addItemToCart(spinId, quantity, addressId, swiggyToken) {
    const items = await this._fetchCartItems(swiggyToken);

    const existingIndex = items.findIndex(i => i.spinId === spinId);
    if (existingIndex > -1) {
      items[existingIndex].quantity += quantity;
    } else {
      items.push({ spinId, quantity });
    }

    const updateResponse = await mcpClient.callTool(
      'im', 'update_cart', { selectedAddressId: addressId, items }, swiggyToken
    );

    if (!updateResponse.success) {
      throw new Error(updateResponse.error?.message || 'Failed to update cart');
    }

    return this._formatCartResponse(updateResponse);
  }

  async updateCart(items, addressId, swiggyToken) {
    if (items.length === 0) {
      return this.clearCart(swiggyToken);
    }

    const response = await mcpClient.callTool(
      'im', 'update_cart', { selectedAddressId: addressId, items }, swiggyToken
    );

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to update cart');
    }

    return this._formatCartResponse(response);
  }

  async clearCart(swiggyToken) {
    const response = await mcpClient.callTool('im', 'clear_cart', {}, swiggyToken);

    if (!response.success) {
      throw new Error(response.error?.message || 'Failed to clear cart');
    }

    return {
      total: 0,
      items: [],
      billBreakdown: [],
      toPay: 0,
      address: null,
      message: response.message || 'Cart cleared successfully'
    };
  }

  async _fetchCartItems(swiggyToken) {
    const response = await mcpClient.callTool('im', 'get_cart', {}, swiggyToken);
    if (!response.success || !response.data.items) return [];
    return this._extractItems(response);
  }

  _extractItems(response) {
    return (response.data.items || []).map(item => ({
      spinId: item.spinId,
      quantity: item.quantity
    }));
  }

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
