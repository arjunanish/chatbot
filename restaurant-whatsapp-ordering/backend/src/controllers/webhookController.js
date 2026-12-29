const crypto = require('crypto');
const Restaurant = require('../models/Restaurant');
const BotService = require('../services/botService');
const WhatsAppService = require('../services/whatsappService');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');

/**
 * Verify Meta X-Hub-Signature-256 HMAC-SHA256 header against raw request buffer.
 * Returns { valid: boolean, status?: number, reason?: string }.
 */
const verifyMetaSignature = (req) => {
  const appSecret = (process.env.META_APP_SECRET || '').trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (!appSecret) {
    if (isProd) {
      return {
        valid: false,
        status: 500,
        reason: 'META_APP_SECRET is not configured on the server.'
      };
    }
    console.warn('⚠️ [Webhook Security] META_APP_SECRET is not configured; skipping X-Hub-Signature-256 check in development.');
    return { valid: true };
  }

  const signature = req.get('X-Hub-Signature-256');
  if (!signature || !signature.startsWith('sha256=') || !req.rawBody) {
    return {
      valid: false,
      status: 401,
      reason: 'Missing or malformed X-Hub-Signature-256 header.'
    };
  }

  const expectedHash = crypto
    .createHmac('sha256', appSecret)
    .update(req.rawBody)
    .digest('hex');
  const expectedSignature = `sha256=${expectedHash}`;

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');

  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return {
      valid: false,
      status: 403,
      reason: 'Invalid X-Hub-Signature-256 signature.'
    };
  }

  return { valid: true };
};

// Extract human-readable preview of incoming message for top-level webhook logging
const extractInboundPreview = (message) => {
  if (!message) return { text: '', buttonId: '' };
  if (message.type === 'text') {
    return { text: message.text?.body?.trim() || '', buttonId: '' };
  }
  if (message.type === 'interactive') {
    if (message.interactive?.type === 'button_reply') {
      return {
        buttonId: message.interactive.button_reply.id || '',
        text: message.interactive.button_reply.title || ''
      };
    }
    if (message.interactive?.type === 'list_reply') {
      return {
        buttonId: message.interactive.list_reply.id || '',
        text: message.interactive.list_reply.title || ''
      };
    }
  }
  if (message.type === 'image') {
    return { text: message.image?.caption?.trim() || '[image]', buttonId: '' };
  }
  return { text: `[${message.type || 'unknown'}]`, buttonId: '' };
};

// Meta Webhook Verification (GET - public route, no auth/tabSessionId)
const verifyWebhook = (req, res) => {
  const urlSearch = req.originalUrl?.includes('?')
    ? new URLSearchParams(req.originalUrl.split('?')[1])
    : null;

  const mode = req.query['hub.mode'] || req.query.hub?.mode || urlSearch?.get('hub.mode');
  const token = req.query['hub.verify_token'] || req.query.hub?.verify_token || urlSearch?.get('hub.verify_token');
  const challenge = req.query['hub.challenge'] || req.query.hub?.challenge || urlSearch?.get('hub.challenge');

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  console.log(`🔍 [Webhook GET Verify] mode=${mode}, tokenMatch=${token === expectedToken}`);

  if (!expectedToken) {
    console.error('❌ WHATSAPP_VERIFY_TOKEN is not configured in server environment variables.');
    return res.status(500).send('Webhook verify token not configured');
  }

  if (mode && token) {
    if (mode === 'subscribe' && token === expectedToken) {
      console.log('✅ Webhook verified successfully by Meta!');
      return res.status(200).send(String(challenge));
    } else {
      console.error('❌ Webhook verification token mismatch.');
      return res.sendStatus(403);
    }
  }

  return res.sendStatus(400);
};

// Incoming WhatsApp Webhook Events (POST - public route, no auth/tabSessionId)
const handleIncoming = asyncHandler(async (req, res) => {
  const { body } = req;
  const topValue = body?.entry?.[0]?.changes?.[0]?.value;
  const topPhoneNumberId = topValue?.metadata?.phone_number_id
    ? String(topValue.metadata.phone_number_id).trim()
    : '';
  const topMsg = topValue?.messages?.[0] || null;
  const topFrom = topMsg?.from || 'N/A';
  const topPreview = extractInboundPreview(topMsg);

  // Top-level webhook receipt log (before any signature check or early exit)
  console.log(
    `\n📨 [POST /api/webhook HIT] phone_number_id="${topPhoneNumberId || 'N/A'}" | from="${topFrom}" | text="${topPreview.text}" | statuses=${topValue?.statuses?.length || 0}`
  );

  // 1. Verify Meta HMAC-SHA256 signature before accepting event
  const sigCheck = verifyMetaSignature(req);
  if (!sigCheck.valid) {
    console.error(`🛑 [Webhook Security Rejected] ${sigCheck.reason}`);
    return res.status(sigCheck.status || 401).json({
      status: 'fail',
      message: sigCheck.reason
    });
  }

  // 2. Acknowledge receipt to Meta immediately within 3s
  res.status(200).send('EVENT_RECEIVED');

  try {
    if (!body?.object || !topValue) {
      console.log('ℹ️ [Webhook POST] Ignored non-WhatsApp or empty event payload.');
      return;
    }

    const value = topValue;
    const phoneNumberId = topPhoneNumberId;
    const displayPhone = value.metadata?.display_phone_number || '';

    // Log outbound delivery status callbacks (sent/delivered/read/failed) for visibility
    if (Array.isArray(value.statuses) && value.statuses.length > 0) {
      for (const st of value.statuses) {
        if (st?.status === 'failed') {
          console.error(
            `❌ [Webhook Status FAILED] PhoneID=${phoneNumberId} To=${st.recipient_id} wamid=${st.id} Errors=${JSON.stringify(st.errors)}`
          );
        } else {
          console.log(
            `📬 [Webhook Status ${String(st?.status || '').toUpperCase()}] PhoneID=${phoneNumberId} To=${st?.recipient_id} wamid=${st?.id}`
          );
        }
      }
      if (!Array.isArray(value.messages) || value.messages.length === 0) {
        return;
      }
    }

    const messages = value.messages;
    if (!Array.isArray(messages) || messages.length === 0) {
      console.log(`ℹ️ [Webhook POST] Event with no messages/statuses for PhoneID=${phoneNumberId}`);
      return;
    }

    if (!phoneNumberId) {
      console.warn('⚠️ [Webhook Ignored] Missing metadata.phone_number_id in incoming WhatsApp payload.');
      return;
    }

    const message = messages[0];
    const from = String(message?.from || '').trim();
    if (!message || !from) {
      console.warn('⚠️ [Webhook Ignored] Malformed message entry without sender "from".');
      return;
    }
    const customerName = value.contacts?.[0]?.profile?.name || 'WhatsApp Guest';

  // 3. Match restaurant strictly by trimmed String whatsappPhoneNumberId
  let restaurant = await Restaurant.findOne({ whatsappPhoneNumberId: phoneNumberId });
  if (!restaurant) {
    restaurant = await Restaurant.findOne({
      whatsappPhoneNumberId: { $regex: new RegExp(`^\\s*${escapeRegex(phoneNumberId)}\\s*$`) }
    });
  }

  if (!restaurant) {
    console.warn(
      `⚠️ [Webhook Unmapped] No restaurant matches whatsappPhoneNumberId="${phoneNumberId}". Ignoring event.`
    );
    return;
  }

  const isBotActive = restaurant.isBotActive === true;

  console.log(
    `🏪 [Webhook Restaurant Matched] id=${restaurant._id} | name="${restaurant.name}" | phoneNumberId="${String(restaurant.whatsappPhoneNumberId).trim()}" | isBotActive=${isBotActive} | storeActive=${restaurant.active} | suspended=${restaurant.isManuallySuspended} | from=${from} (${customerName}) | text="${topPreview.text}"`
  );

  // 4. Multi-tenant Subscription & Access Check
  if (!restaurant.isAccessAllowed()) {
    console.warn(`🛑 [Message Blocked] Restaurant '${restaurant.name}' access is suspended or subscription expired.`);
    try {
      await WhatsAppService.sendTextMessage(
        from,
        '⚠️ Service temporarily unavailable. Please contact the restaurant directly.',
        restaurant.whatsappAccessToken || null,
        restaurant.whatsappPhoneNumberId || null
      );
    } catch (e) {
      console.error('❌ Failed to send subscription-blocked notice via Meta API:', e.response?.data || e.message);
    }
    return;
  }

  // 5. Restaurant Chatbot ON/OFF Check (isBotActive)
  if (!isBotActive) {
    console.log(
      `🔴 Bot is OFF for this restaurant ("${restaurant.name}", isBotActive=${restaurant.isBotActive}). Skipping order flow for ${from}.`
    );
    if (restaurant.botClosedReplyEnabled !== false) {
      try {
        await WhatsAppService.sendTextMessage(
          from,
          'Sorry, online ordering is currently closed.',
          restaurant.whatsappAccessToken || null,
          restaurant.whatsappPhoneNumberId || null
        );
      } catch (e) {
        console.error('❌ Failed to send closed auto-reply via Meta API:', e.response?.data || e.message);
      }
    }
    return;
  }

  let text = topPreview.text;
  let buttonId = topPreview.buttonId;
  let mediaId = '';
  let mediaType = '';

  if (message.type === 'image') {
    mediaType = 'image';
    mediaId = message.image?.id || '';
    text = message.image?.caption?.trim() || '';
  }

  // 6. Trigger Branded Mini-Order Website CTA URL on greeting ("Hi", "Hello", "Menu", "Order", "Start")
  const normalizedGreeting = String(text || '').trim().toLowerCase();
  const isGreetingTrigger =
    message.type === 'text' &&
    ['hi', 'hii', 'hello', 'hey', 'start', 'restart', 'menu', 'order'].includes(normalizedGreeting);

  if (isGreetingTrigger) {
    const frontendBase = (
      process.env.FRONTEND_URL || 'https://chatbot-kappa-three-rcq524j2ip.vercel.app'
    )
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    const orderUrl = `${frontendBase}/order/${restaurant._id}?phone=${encodeURIComponent(from)}`;
    const welcomeBody = `Welcome to *${restaurant.name}*! 🍽️\n\nTap below to browse our menu and place your order.`;

    console.log(
      `🍔 [${restaurant.name}] Sending CTA URL "Order Food 🍔" -> ${orderUrl} to ${from}`
    );

    try {
      await WhatsAppService.sendCtaUrl(
        from,
        welcomeBody,
        'Order Food 🍔',
        orderUrl,
        restaurant.name,
        'Pay on Delivery / Pickup',
        restaurant.whatsappAccessToken || null,
        restaurant.whatsappPhoneNumberId || null
      );
    } catch (err) {
      console.error(
        `❌ [${restaurant.name}] CTA URL failed for ${from} (fallback to link text):`,
        err.response?.data || err.message
      );
      // Fallback plain text link if Meta rejects CTA URL in dev (e.g., localhost URL restriction)
      try {
        await WhatsAppService.sendTextMessage(
          from,
          `${welcomeBody}\n\n👉 *Order Food 🍔:* ${orderUrl}`,
          restaurant.whatsappAccessToken || null,
          restaurant.whatsappPhoneNumberId || null
        );
      } catch (fallbackErr) {
        console.error(
          `❌ [${restaurant.name}] Fallback link text also failed for ${from}:`,
          fallbackErr.response?.data || fallbackErr.message
        );
      }
    }
    return;
  }

  console.log(
    `🤖 [${restaurant.name}] Dispatching to BotService: "${text}" [Type: ${message.type}] [Action: ${buttonId || 'none'}] from ${from} (${displayPhone})`
  );

  try {
    await BotService.handleIncomingMessage({
      restaurant,
      from,
      name: customerName,
      text,
      buttonId,
      mediaId,
      mediaType
    });
    console.log(`✅ [${restaurant.name}] Bot handling completed for ${from}`);
  } catch (err) {
    console.error(`❌ [${restaurant.name}] Error processing conversational bot event for ${from}:`);
    if (err.response) {
      console.error('Meta API Error:', err.response.status, JSON.stringify(err.response.data, null, 2));
    } else {
      console.error(err.stack || err.message);
    }
  }
  } catch (postAckError) {
    console.error('❌ [Webhook Post-Ack Error]:', postAckError.stack || postAckError.message);
  }
});

module.exports = {
  verifyWebhook,
  handleIncoming
};
