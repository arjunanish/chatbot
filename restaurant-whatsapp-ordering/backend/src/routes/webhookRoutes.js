const express = require('express');
const { verifyWebhook, handleIncoming } = require('../controllers/webhookController');
const { webhookLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.get('/', verifyWebhook);
router.post('/', webhookLimiter, handleIncoming);

module.exports = router;
