const Cart = require('../models/Cart');
const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const AppError = require('../utils/appError');

class CartService {
  // Recalculate totals for a cart document
  static calculateTotals(cart, deliveryFeeRate = 0) {
    cart.subtotal = cart.items.reduce((acc, item) => acc + item.itemTotal, 0);
    cart.deliveryFee = cart.orderType === 'delivery' && cart.subtotal > 0 ? deliveryFeeRate : 0;
    cart.total = cart.subtotal + cart.deliveryFee;
    return cart;
  }

  // Get or initialize cart for a customer under a specific restaurant
  static async getOrCreateCart(restaurantId, whatsappId, customerId = null) {
    let cart = await Cart.findOne({ restaurantId, whatsappId }).populate('items.menuItemId');
    if (!cart) {
      cart = await Cart.create({
        restaurantId,
        whatsappId,
        customerId,
        items: [],
        subtotal: 0,
        deliveryFee: 0,
        total: 0,
        conversationStep: 'IDLE'
      });
    } else if (customerId && !cart.customerId) {
      cart.customerId = customerId;
      await cart.save();
    }
    return cart;
  }

  // Add Item to Cart
  static async addItem(restaurantId, whatsappId, menuItemId, quantity = 1, customerId = null) {
    const menuItem = await MenuItem.findOne({ _id: menuItemId, restaurantId });
    if (!menuItem || !menuItem.active || !menuItem.available) {
      throw new AppError('Menu item is currently unavailable or does not exist', 404);
    }

    const restaurant = await Restaurant.findById(restaurantId);
    let cart = await this.getOrCreateCart(restaurantId, whatsappId, customerId);

    const existingItemIndex = cart.items.findIndex(
      (item) => item.menuItemId.toString() === menuItemId.toString()
    );

    if (existingItemIndex > -1) {
      cart.items[existingItemIndex].quantity += Number(quantity);
      cart.items[existingItemIndex].itemTotal =
        cart.items[existingItemIndex].quantity * cart.items[existingItemIndex].price;
    } else {
      cart.items.push({
        menuItemId: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: Number(quantity),
        itemTotal: Number(quantity) * menuItem.price
      });
    }

    this.calculateTotals(cart, restaurant?.deliveryFee || 0);
    await cart.save();
    return cart;
  }

  // Update item quantity in cart
  static async updateItemQuantity(restaurantId, whatsappId, menuItemId, quantity) {
    const restaurant = await Restaurant.findById(restaurantId);
    const cart = await this.getOrCreateCart(restaurantId, whatsappId);

    const itemIndex = cart.items.findIndex(
      (item) => item.menuItemId.toString() === menuItemId.toString()
    );

    if (itemIndex === -1) {
      throw new AppError('Item not found in cart', 404);
    }

    if (quantity <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      cart.items[itemIndex].quantity = quantity;
      cart.items[itemIndex].itemTotal = quantity * cart.items[itemIndex].price;
    }

    this.calculateTotals(cart, restaurant?.deliveryFee || 0);
    await cart.save();
    return cart;
  }

  // Remove specific item from cart
  static async removeItem(restaurantId, whatsappId, menuItemId) {
    return await this.updateItemQuantity(restaurantId, whatsappId, menuItemId, 0);
  }

  // Clear entire cart
  static async clearCart(restaurantId, whatsappId) {
    const cart = await this.getOrCreateCart(restaurantId, whatsappId);
    cart.items = [];
    cart.subtotal = 0;
    cart.deliveryFee = 0;
    cart.total = 0;
    cart.conversationStep = 'IDLE';
    cart.sessionMetadata = {};
    await cart.save();
    return cart;
  }

  // Update conversation step / metadata
  static async updateConversationState(restaurantId, whatsappId, step, metadata = {}) {
    const cart = await this.getOrCreateCart(restaurantId, whatsappId);
    cart.conversationStep = step;
    cart.sessionMetadata = { ...cart.sessionMetadata, ...metadata };
    await cart.save();
    return cart;
  }
}

module.exports = CartService;
