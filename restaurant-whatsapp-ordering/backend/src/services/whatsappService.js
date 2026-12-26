const axios = require('axios');

const GRAPH_API_VERSION = process.env.WHATSAPP_GRAPH_API_VERSION || 'v19.0';

class WhatsAppService {
  static getCredentials(customToken = null, customPhoneId = null) {
    const token = (customToken && String(customToken).trim()) || process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = (customPhoneId && String(customPhoneId).trim()) || process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (!token || !phoneNumberId) {
      throw new Error(
        `Meta WhatsApp credentials missing (tokenPresent=${Boolean(token)}, phoneNumberId=${phoneNumberId || 'missing'})`
      );
    }

    return { token: token.trim(), phoneNumberId: phoneNumberId.trim() };
  }

  static getClient(customToken = null, customPhoneId = null) {
    const { token, phoneNumberId } = this.getCredentials(customToken, customPhoneId);

    const client = axios.create({
      baseURL: `https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}`,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      timeout: 15000
    });

    return { client, phoneNumberId };
  }

  static get client() {
    return this.getClient().client;
  }

  static normalizeRecipient(to) {
    const cleaned = String(to || '').replace(/\D/g, '');
    if (!cleaned) {
      throw new Error(`Invalid WhatsApp recipient phone number: "${to}"`);
    }
    return cleaned;
  }

  // Send simple text message (supports optional custom tenant credentials)
  static async sendText(to, text, customToken = null, customPhoneId = null) {
    const recipient = this.normalizeRecipient(to);
    const { client, phoneNumberId } = this.getClient(customToken, customPhoneId);

    console.log(`📤 [Meta Outbound TEXT] From PhoneID=${phoneNumberId} -> To=${recipient}`);
    try {
      const response = await client.post('/messages', {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: { preview_url: false, body: String(text || '').substring(0, 4096) }
      });
      const msgId = response.data?.messages?.[0]?.id || 'unknown';
      console.log(`✅ [Meta Sent TEXT] To=${recipient} wamid=${msgId}`);
      return response.data;
    } catch (error) {
      console.error(`❌ [Meta Error TEXT] PhoneID=${phoneNumberId} To=${recipient}:`, error.response?.status, JSON.stringify(error.response?.data || error.message));
      throw error;
    }
  }

  // Alias helper
  static async sendTextMessage(to, text, customToken = null, customPhoneId = null) {
    return this.sendText(to, text, customToken, customPhoneId);
  }

  // Send Quick Reply Buttons (max 3 buttons)
  static async sendButtons(to, bodyText, buttons, headerText = '', footerText = '', customToken = null, customPhoneId = null) {
    const recipient = this.normalizeRecipient(to);
    const { client, phoneNumberId } = this.getClient(customToken, customPhoneId);

    const payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: recipient,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: String(bodyText || '').substring(0, 1024) },
        action: {
          buttons: (buttons || []).slice(0, 3).map((b) => ({
            type: 'reply',
            reply: {
              id: String(b.id).substring(0, 256),
              title: String(b.title || '').substring(0, 20)
            }
          }))
        }
      }
    };

    if (headerText && String(headerText).trim()) {
      payload.interactive.header = {
        type: 'text',
        text: String(headerText).trim().substring(0, 60)
      };
    }
    if (footerText && String(footerText).trim()) {
      payload.interactive.footer = {
        text: String(footerText).trim().substring(0, 60)
      };
    }

    console.log(`📤 [Meta Outbound BUTTONS] From PhoneID=${phoneNumberId} -> To=${recipient} (${payload.interactive.action.buttons.length} buttons)`);
    try {
      const response = await client.post('/messages', payload);
      const msgId = response.data?.messages?.[0]?.id || 'unknown';
      console.log(`✅ [Meta Sent BUTTONS] To=${recipient} wamid=${msgId}`);
      return response.data;
    } catch (error) {
      console.error(`❌ [Meta Error BUTTONS] PhoneID=${phoneNumberId} To=${recipient}:`, error.response?.status, JSON.stringify(error.response?.data || error.message));
      throw error;
    }
  }

  // Send Interactive List Menu (Sections and Items)
  static async sendList(to, bodyText, buttonLabel, sections, headerText = '', footerText = '', customToken = null, customPhoneId = null) {
    const recipient = this.normalizeRecipient(to);
    const { client, phoneNumberId } = this.getClient(customToken, customPhoneId);

    const sanitizedSections = (sections || []).map((sec) => ({
      title: String(sec.title || 'Options').substring(0, 24),
      rows: (sec.rows || []).slice(0, 10).map((r) => ({
        id: String(r.id).substring(0, 200),
        title: String(r.title).substring(0, 24),
        description: r.description ? String(r.description).substring(0, 72) : 'Tap to select'
      }))
    }));

    const interactivePayload = {
      type: 'list',
      body: { text: String(bodyText || '').substring(0, 1024) },
      action: {
        button: String(buttonLabel || 'Select').substring(0, 20),
        sections: sanitizedSections
      }
    };

    if (headerText && String(headerText).trim()) {
      interactivePayload.header = {
        type: 'text',
        text: String(headerText).trim().substring(0, 60)
      };
    }

    if (footerText && String(footerText).trim()) {
      interactivePayload.footer = {
        text: String(footerText).trim().substring(0, 60)
      };
    }

    console.log(`📤 [Meta Outbound LIST] From PhoneID=${phoneNumberId} -> To=${recipient}`);
    try {
      const response = await client.post('/messages', {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'interactive',
        interactive: interactivePayload
      });
      const msgId = response.data?.messages?.[0]?.id || 'unknown';
      console.log(`✅ [Meta Sent LIST] To=${recipient} wamid=${msgId}`);
      return response.data;
    } catch (error) {
      console.error(`❌ [Meta Error LIST] PhoneID=${phoneNumberId} To=${recipient}:`, error.response?.status, JSON.stringify(error.response?.data || error.message));
      throw error;
    }
  }

  // Send Interactive CTA URL Button Message (used for branded mini-order web menu trigger)
  static async sendCtaUrl(
    to,
    bodyText,
    displayText,
    url,
    headerText = '',
    footerText = '',
    customToken = null,
    customPhoneId = null
  ) {
    const recipient = this.normalizeRecipient(to);
    const { client, phoneNumberId } = this.getClient(customToken, customPhoneId);

    const interactivePayload = {
      type: 'cta_url',
      body: { text: String(bodyText || '').substring(0, 1024) },
      action: {
        name: 'cta_url',
        parameters: {
          display_text: String(displayText || 'Order Food 🍔').substring(0, 20),
          url: String(url || '').trim()
        }
      }
    };

    if (headerText && String(headerText).trim()) {
      interactivePayload.header = {
        type: 'text',
        text: String(headerText).trim().substring(0, 60)
      };
    }

    if (footerText && String(footerText).trim()) {
      interactivePayload.footer = {
        text: String(footerText).trim().substring(0, 60)
      };
    }

    console.log(
      `📤 [Meta Outbound CTA_URL] From PhoneID=${phoneNumberId} -> To=${recipient} | Label="${interactivePayload.action.parameters.display_text}" | URL=${interactivePayload.action.parameters.url}`
    );

    try {
      const response = await client.post('/messages', {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'interactive',
        interactive: interactivePayload
      });
      const msgId = response.data?.messages?.[0]?.id || 'unknown';
      console.log(`✅ [Meta Sent CTA_URL] To=${recipient} wamid=${msgId}`);
      return response.data;
    } catch (error) {
      console.error(
        `❌ [Meta Error CTA_URL] PhoneID=${phoneNumberId} To=${recipient}:`,
        error.response?.status,
        JSON.stringify(error.response?.data || error.message)
      );
      throw error;
    }
  }

  // Notify customer of real-time order status transitions
  static async sendOrderStatusUpdate(to, order, status, customToken = null, customPhoneId = null) {
    const statusMessages = {
      confirmed: `✅ *Order Confirmed!*\n\nYour order *#${order.orderNumber}* has been accepted by the restaurant and sent to the kitchen.`,
      preparing: `👨‍🍳 *Kitchen Update!*\n\nOur chefs are now preparing your order *#${order.orderNumber}*. It will be ready shortly!`,
      ready: `🥡 *Order Ready!*\n\nYour order *#${order.orderNumber}* is freshly prepared and packed.`,
      out_for_delivery: `🛵 *Out for Delivery!*\n\nYour order *#${order.orderNumber}* is on its way to your address! Please keep your phone accessible.`,
      delivered: `🎉 *Order Delivered!*\n\nYour order *#${order.orderNumber}* has been delivered. Enjoy your meal! Thank you for choosing us.`,
      cancelled: `❌ *Order Cancelled*\n\nYour order *#${order.orderNumber}* could not be fulfilled and has been cancelled. If you have questions, please reach out to us directly.`
    };

    const message = statusMessages[status];
    if (!message) return;

    try {
      return await this.sendText(to, message, customToken, customPhoneId);
    } catch (err) {
      console.error(`❌ Failed to send WhatsApp status notification (${status}) to ${to}:`, err.response?.data || err.message);
    }
  }
}

module.exports = WhatsAppService;
