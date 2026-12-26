const WhatsAppService = require('./whatsappService');
const CartService = require('./cartService');
const OrderService = require('./orderService');
const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Restaurant = require('../models/Restaurant');
const Customer = require('../models/Customer');

class BotService {
  static getSafeCurrency(restaurant) {
    const curr = restaurant?.currency?.trim();
    return !curr || curr === '40' ? '₹' : curr;
  }

  static getCleanPrice(rawPrice) {
    const num = Number(rawPrice) || 0;
    const str = String(num);
    if (str.startsWith('40') && str.length > 3) {
      return Number(str.slice(2));
    }
    return num;
  }

  static async handleIncomingMessage({
    restaurant,
    from,
    name,
    text = '',
    buttonId = '',
    mediaId = '',
    mediaType = ''
  }) {
    const rawInput = (buttonId || text || '').trim();

    if (!restaurant) {
      console.error('❌ BotService called without a matched restaurant tenant. Aborting.');
      return;
    }

    console.log(`🤖 [${restaurant.name}] Inbound from ${from}: "${rawInput}"`);

    // 1. Locate or initialize customer record under this restaurant
    let customer = await Customer.findOne({
      restaurantId: restaurant._id,
      $or: [{ whatsappId: from }, { phone: from }]
    });
    if (!customer) {
      customer = await Customer.create({
        restaurantId: restaurant._id,
        whatsappId: from,
        phone: from,
        name: name || 'WhatsApp Guest'
      });
      console.log(`👤 [${restaurant.name}] Created new customer ${customer._id} (${from})`);
    } else if (name && name !== 'WhatsApp Guest' && (!customer.name || customer.name === 'WhatsApp Guest')) {
      customer.name = name;
      await customer.save();
    }

    // 2. Locate or initialize active cart
    let cart = await CartService.getOrCreateCart(restaurant._id, from, customer._id);
    console.log(`🛒 [${restaurant.name}] Customer step="${cart.conversationStep}" | Cart items=${cart.items?.length || 0}`);

    // Global reset keywords
    if (['hi', 'hello', 'start', 'restart', 'reset', 'hey'].includes(rawInput.toLowerCase())) {
      await CartService.updateConversationState(restaurant._id, from, 'MAIN_MENU');
      return this.sendWelcomeMenu(restaurant, from, customer);
    }

    // Quick Action Shortcuts
    if (buttonId === 'ACTION_VIEW_CATEGORIES' || rawInput === 'ACTION_VIEW_CATEGORIES' || rawInput.toLowerCase().includes('browse menu')) {
      return this.sendCategoryList(restaurant, from);
    }
    if (buttonId === 'ACTION_VIEW_CART' || rawInput === 'ACTION_VIEW_CART' || rawInput.toLowerCase().includes('view cart')) {
      return this.sendCartSummary(restaurant, from, cart);
    }

    // FSM State Router
    switch (cart.conversationStep) {
      case 'MAIN_MENU':
      case 'IDLE':
        return this.handleMainMenuInput(restaurant, from, rawInput, cart, customer);

      case 'VIEWING_CATEGORY':
        return this.handleCategorySelection(restaurant, from, rawInput, cart);

      case 'SELECTING_QUANTITY':
        return this.handleQuantitySelection(restaurant, from, rawInput, cart);

      case 'IN_CART':
        return this.handleCartInput(restaurant, from, rawInput, cart, customer);

      case 'SELECTING_ORDER_TYPE':
        return this.handleOrderTypeInput(restaurant, from, rawInput, cart, customer);

      case 'ENTERING_ADDRESS':
        return this.handleAddressInput(restaurant, from, rawInput, cart, customer);

      case 'CONFIRMING_ORDER':
        return this.handleOrderConfirmation(restaurant, from, rawInput, cart, customer);

      default:
        await CartService.updateConversationState(restaurant._id, from, 'MAIN_MENU');
        return this.sendWelcomeMenu(restaurant, from, customer);
    }
  }

  /* ---------------- STEP 1: WELCOME & MAIN MENU ---------------- */
  static async sendWelcomeMenu(restaurant, to, customer) {
    if (!restaurant.active) {
      return WhatsAppService.sendText(
        to,
        `👋 Hello ${customer.name}!\n\nWe are currently closed. Please check back during opening hours (${restaurant.openingHours || 'standard timings'}).`,
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    const greeting = `Welcome to *${restaurant.name || 'Our Restaurant'}*! 🍽️\n\nHow would you like to proceed?`;

    return WhatsAppService.sendButtons(
      to,
      greeting,
      [
        { id: 'ACTION_VIEW_CATEGORIES', title: '📋 Browse Menu' },
        { id: 'ACTION_VIEW_CART', title: '🛒 View Cart' }
      ],
      restaurant.name || 'Restaurant Order',
      '',
      restaurant.whatsappAccessToken,
      restaurant.whatsappPhoneNumberId
    );
  }

  static async handleMainMenuInput(restaurant, from, input, cart, customer) {
    if (input === 'ACTION_VIEW_CATEGORIES' || input.toLowerCase().includes('menu')) {
      return this.sendCategoryList(restaurant, from);
    }
    if (input === 'ACTION_VIEW_CART' || input.toLowerCase().includes('cart')) {
      return this.sendCartSummary(restaurant, from, cart);
    }
    return this.sendWelcomeMenu(restaurant, from, customer);
  }

  /* ---------------- STEP 2: CATEGORIES & DISHES ---------------- */
  static async sendCategoryList(restaurant, to) {
    const categories = await Category.find({
      restaurantId: restaurant._id,
      active: true
    }).sort({ displayOrder: 1 });

    if (!categories || categories.length === 0) {
      return WhatsAppService.sendText(
        to,
        '⚠️ Our menu catalog is updating. Please check back shortly!',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    await CartService.updateConversationState(restaurant._id, to, 'VIEWING_CATEGORY');

    const rows = categories.slice(0, 10).map((cat) => ({
      id: `CAT_${cat._id}`,
      title: cat.name.substring(0, 24),
      description: cat.description ? cat.description.substring(0, 72) : 'Browse dishes'
    }));

    return WhatsAppService.sendList(
      to,
      'Select a menu category to see available items:',
      'View Categories',
      [{ title: 'Menu Categories', rows }],
      'Our Menu',
      'Select one option',
      restaurant.whatsappAccessToken,
      restaurant.whatsappPhoneNumberId
    );
  }

  static async handleCategorySelection(restaurant, from, input, cart) {
    const currency = this.getSafeCurrency(restaurant);
    const categories = await Category.find({ restaurantId: restaurant._id, active: true });
    let categoryId = null;

    if (input.startsWith('CAT_')) {
      categoryId = input.replace('CAT_', '');
    } else {
      const index = parseInt(input, 10) - 1;
      if (!isNaN(index) && categories[index]) {
        categoryId = categories[index]._id;
      } else {
        const matched = categories.find((c) =>
          c.name.toLowerCase().includes(input.toLowerCase())
        );
        if (matched) categoryId = matched._id;
      }
    }

    if (categoryId) {
      const items = await MenuItem.find({
        restaurantId: restaurant._id,
        categoryId,
        active: true,
        available: true
      }).limit(10);

      if (!items || items.length === 0) {
        return WhatsAppService.sendButtons(
          from,
          'Dishes in this category are currently sold out. Check other categories?',
          [{ id: 'ACTION_VIEW_CATEGORIES', title: '📋 Other Categories' }],
          'Sold Out',
          '',
          restaurant.whatsappAccessToken,
          restaurant.whatsappPhoneNumberId
        );
      }

      await CartService.updateConversationState(restaurant._id, from, 'VIEWING_CATEGORY', {
        selectedCategoryId: categoryId
      });

      const rows = items.map((it) => {
        const cleanPrice = BotService.getCleanPrice(it.price);
        return {
          id: `ITEM_${it._id}`,
          title: `${it.name} - ${currency}${cleanPrice}`.substring(0, 24),
          description: it.description ? it.description.substring(0, 72) : 'Tap to customize & add'
        };
      });

      return WhatsAppService.sendList(
        from,
        'Choose a dish to add to your cart:',
        'Select Dish',
        [{ title: 'Available Dishes', rows }],
        'Dishes List',
        'Tap to choose quantity',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    if (input.startsWith('ITEM_')) {
      const menuItemId = input.replace('ITEM_', '');
      const item = await MenuItem.findOne({ _id: menuItemId, restaurantId: restaurant._id });

      if (!item) {
        return this.sendCategoryList(restaurant, from);
      }

      const cleanPrice = BotService.getCleanPrice(item.price);

      await CartService.updateConversationState(restaurant._id, from, 'SELECTING_QUANTITY', {
        selectedMenuItemId: menuItemId
      });

      return WhatsAppService.sendButtons(
        from,
        `*${item.name}*\nPrice: ${currency}${cleanPrice}\n${
          item.description ? `_${item.description}_\n\n` : '\n'
        }Select quantity to add:`,
        [
          { id: 'QTY_1', title: '1' },
          { id: 'QTY_2', title: '2' },
          { id: 'QTY_3', title: '3' }
        ],
        'Quantity Selection',
        'Or text 4, 5, etc.',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    return this.sendCategoryList(restaurant, from);
  }

  /* ---------------- STEP 3: QUANTITY SELECTION ---------------- */
  static async handleQuantitySelection(restaurant, from, input, cart) {
    let qty = 1;
    if (input.startsWith('QTY_')) {
      qty = parseInt(input.replace('QTY_', ''), 10);
    } else {
      const parsed = parseInt(input, 10);
      if (!isNaN(parsed) && parsed > 0 && parsed <= 20) {
        qty = parsed;
      }
    }

    const menuItemId = cart.sessionMetadata?.selectedMenuItemId;
    if (!menuItemId) {
      return this.sendCategoryList(restaurant, from);
    }

    const updatedCart = await CartService.addItem(restaurant._id, from, menuItemId, qty, cart.customerId);
    return this.sendCartSummary(restaurant, from, updatedCart);
  }

  /* ---------------- STEP 4: CART SUMMARY ---------------- */
  static async sendCartSummary(restaurant, to, cart) {
    const currency = this.getSafeCurrency(restaurant);

    if (!cart.items || cart.items.length === 0) {
      await CartService.updateConversationState(restaurant._id, to, 'MAIN_MENU');
      return WhatsAppService.sendButtons(
        to,
        'Your cart is currently empty! Explore our dishes to begin your order:',
        [{ id: 'ACTION_VIEW_CATEGORIES', title: '📋 Browse Menu' }],
        'Empty Cart',
        '',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    let summary = `🛒 *Your Shopping Cart:*\n\n`;
    cart.items.forEach((it, idx) => {
      summary += `${idx + 1}. *${it.name}* x ${it.quantity} = ${currency}${it.itemTotal}\n`;
    });

    summary += `\n*Subtotal:* ${currency}${cart.subtotal}`;
    if (cart.orderType === 'delivery') {
      summary += `\n*Delivery Fee:* ${currency}${restaurant.deliveryFee || 0}`;
    }
    summary += `\n*Estimated Total:* ${currency}${cart.total}\n`;

    await CartService.updateConversationState(restaurant._id, to, 'IN_CART');

    return WhatsAppService.sendButtons(
      to,
      summary,
      [
        { id: 'ACTION_CHECKOUT', title: '✅ Checkout' },
        { id: 'ACTION_VIEW_CATEGORIES', title: '➕ Add More' },
        { id: 'ACTION_CLEAR_CART', title: '🗑️ Clear Cart' }
      ],
      'Cart Overview',
      '',
      restaurant.whatsappAccessToken,
      restaurant.whatsappPhoneNumberId
    );
  }

  static async handleCartInput(restaurant, from, input, cart, customer) {
    if (input === 'ACTION_CLEAR_CART') {
      await CartService.clearCart(restaurant._id, from);
      return WhatsAppService.sendButtons(
        from,
        'Your cart has been cleared.',
        [{ id: 'ACTION_VIEW_CATEGORIES', title: '📋 Browse Menu' }],
        '',
        '',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    if (input === 'ACTION_VIEW_CATEGORIES') {
      return this.sendCategoryList(restaurant, from);
    }

    if (input === 'ACTION_CHECKOUT') {
      const minAmount = restaurant.minOrderAmount || 0;
      if (cart.subtotal < minAmount) {
        const currency = this.getSafeCurrency(restaurant);
        return WhatsAppService.sendText(
          from,
          `⚠️ Minimum order is ${currency}${minAmount}. Please add more items to proceed.`,
          restaurant.whatsappAccessToken,
          restaurant.whatsappPhoneNumberId
        );
      }

      await CartService.updateConversationState(restaurant._id, from, 'SELECTING_ORDER_TYPE');

      return WhatsAppService.sendButtons(
        from,
        'How would you like to receive your food?',
        [
          { id: 'TYPE_DELIVERY', title: '🛵 Delivery' },
          { id: 'TYPE_PICKUP', title: '🥡 Takeaway Pickup' }
        ],
        'Order Fulfillment',
        '',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    return this.sendCartSummary(restaurant, from, cart);
  }

  /* ---------------- STEP 5: ORDER TYPE & ADDRESS ---------------- */
  static async handleOrderTypeInput(restaurant, from, input, cart, customer) {
    if (input === 'TYPE_PICKUP') {
      cart.orderType = 'pickup';
      cart.deliveryFee = 0;
      cart.total = cart.subtotal;
      await cart.save();
      await CartService.updateConversationState(restaurant._id, from, 'CONFIRMING_ORDER');
      return this.sendPaymentAndConfirmation(restaurant, from, cart, customer);
    }

    if (input === 'TYPE_DELIVERY') {
      cart.orderType = 'delivery';
      cart.deliveryFee = restaurant.deliveryFee || 0;
      cart.total = cart.subtotal + cart.deliveryFee;
      await cart.save();

      if (customer.address && customer.address.fullAddress) {
        await CartService.updateConversationState(restaurant._id, from, 'ENTERING_ADDRESS');
        return WhatsAppService.sendButtons(
          from,
          `Deliver to your saved address?\n\n📍 *${customer.address.fullAddress}*`,
          [
            { id: 'USE_SAVED_ADDRESS', title: '✅ Use Saved' },
            { id: 'ENTER_NEW_ADDRESS', title: '✏️ Enter New' }
          ],
          'Delivery Address',
          '',
          restaurant.whatsappAccessToken,
          restaurant.whatsappPhoneNumberId
        );
      }

      await CartService.updateConversationState(restaurant._id, from, 'ENTERING_ADDRESS');
      return WhatsAppService.sendText(
        from,
        '📍 Please text your complete delivery address (House/Flat No, Street, Landmark):',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    return this.sendCartSummary(restaurant, from, cart);
  }

  static async handleAddressInput(restaurant, from, textInput, cart, customer) {
    if (textInput === 'ENTER_NEW_ADDRESS') {
      return WhatsAppService.sendText(
        from,
        '📍 Please type and send your complete new delivery address (House/Flat No, Street, Landmark):',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    if (textInput === 'USE_SAVED_ADDRESS' && customer.address?.fullAddress) {
      cart.deliveryAddress = customer.address.fullAddress;
      await cart.save();
      await CartService.updateConversationState(restaurant._id, from, 'CONFIRMING_ORDER');
      return this.sendPaymentAndConfirmation(restaurant, from, cart, customer);
    }

    if (textInput && textInput.trim().length >= 5) {
      const chosenAddress = textInput.trim();
      customer.address = { ...customer.address, fullAddress: chosenAddress };
      await customer.save();

      cart.deliveryAddress = chosenAddress;
      await cart.save();

      await CartService.updateConversationState(restaurant._id, from, 'CONFIRMING_ORDER');
      return this.sendPaymentAndConfirmation(restaurant, from, cart, customer);
    }

    return WhatsAppService.sendText(
      from,
      '⚠️ Please enter a complete delivery address (House/Flat number, Street, Landmark) to proceed:',
      restaurant.whatsappAccessToken,
      restaurant.whatsappPhoneNumberId
    );
  }

  /* ---------------- STEP 6: ORDER CONFIRMATION (COD ONLY) ---------------- */
  static async sendPaymentAndConfirmation(restaurant, to, cart, customer) {
    const currency = this.getSafeCurrency(restaurant);
    let orderReview = `📋 *Order Confirmation (Cash on Delivery)*\n\n`;
    orderReview += `Store: *${restaurant.name}*\n`;
    orderReview += `Fulfillment: *${cart.orderType === 'delivery' ? '🛵 Home Delivery' : '🥡 Takeaway Pickup'}*\n`;
    if (cart.orderType === 'delivery') {
      orderReview += `📍 Deliver To: *${cart.deliveryAddress || 'Address on file'}*\n`;
    }
    orderReview += `\n*Order Items:*\n`;
    cart.items.forEach((it, idx) => {
      orderReview += `${idx + 1}. *${it.name}* x ${it.quantity} = ${currency}${it.itemTotal}\n`;
    });
    orderReview += `\nSubtotal: *${currency}${cart.subtotal}*`;
    if (cart.orderType === 'delivery') {
      orderReview += `\nDelivery Fee: *${currency}${cart.deliveryFee || restaurant.deliveryFee || 0}*`;
    }
    orderReview += `\n💰 *Total Payable:* *${currency}${cart.total}*\n`;
    orderReview += `\nPayment Method: *Cash on Delivery (COD)* 💵\n`;
    orderReview += `Please tap below to place your order:`;

    await CartService.updateConversationState(restaurant._id, to, 'CONFIRMING_ORDER');

    return WhatsAppService.sendButtons(
      to,
      orderReview,
      [
        { id: 'PAY_COD', title: '✅ Confirm (COD)' },
        { id: 'ACTION_CLEAR_CART', title: '❌ Cancel' }
      ],
      'Confirm Your Order',
      '',
      restaurant.whatsappAccessToken,
      restaurant.whatsappPhoneNumberId
    );
  }

  static async handleOrderConfirmation(restaurant, from, input, cart, customer) {
    const currency = this.getSafeCurrency(restaurant);

    if (input === 'ACTION_CLEAR_CART' || input.toLowerCase().includes('cancel')) {
      await CartService.clearCart(restaurant._id, from);
      return WhatsAppService.sendButtons(
        from,
        'Your order has been cancelled and cart cleared.',
        [{ id: 'ACTION_VIEW_CATEGORIES', title: '📋 Browse Menu' }],
        '',
        '',
        restaurant.whatsappAccessToken,
        restaurant.whatsappPhoneNumberId
      );
    }

    if (input === 'PAY_COD' || input.toLowerCase().includes('confirm') || input.toLowerCase().includes('cod')) {
      try {
        const order = await OrderService.createOrderFromCart({
          restaurantId: restaurant._id,
          whatsappId: from,
          orderType: cart.orderType,
          deliveryAddress: cart.deliveryAddress,
          paymentMethod: 'cod',
          paymentStatus: 'pending',
          notes: `COD Order placed via WhatsApp by ${customer.name}`
        });

        const msg =
          `🎉 *Order Placed Successfully! (COD)*\n\n` +
          `Order ID: *#${order.orderNumber}*\n` +
          `Restaurant: *${restaurant.name}*\n` +
          `Total Payable: *${currency}${order.total}*\n` +
          `Fulfillment: *${order.orderType === 'delivery' ? '🛵 Home Delivery' : '🥡 Takeaway Pickup'}*\n` +
          (order.orderType === 'delivery' ? `Delivery to: *${order.deliveryAddress}*\n` : '') +
          `Status: *Pending Confirmation*\n\n` +
          `💵 Please keep cash ready upon ${order.orderType === 'delivery' ? 'delivery' : 'pickup'}. Our kitchen has received your order!`;

        return WhatsAppService.sendButtons(
          from,
          msg,
          [{ id: 'ACTION_VIEW_CATEGORIES', title: '🍽️ Order Again' }],
          'Order Confirmed',
          '',
          restaurant.whatsappAccessToken,
          restaurant.whatsappPhoneNumberId
        );
      } catch (err) {
        return WhatsAppService.sendText(
          from,
          `⚠️ Order failed: ${err.message}`,
          restaurant.whatsappAccessToken,
          restaurant.whatsappPhoneNumberId
        );
      }
    }

    return this.sendPaymentAndConfirmation(restaurant, from, cart, customer);
  }
}

module.exports = BotService;
