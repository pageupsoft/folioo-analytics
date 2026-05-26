const express = require('express');
const {
  validateAnalyticsEventId,
  validateCreateAnalyticsEvent,
  validateReplaceAnalyticsEvent,
  validatePatchAnalyticsEvent,
} = require('../middleware/validateAnalyticsEvent');
const {
  createAnalyticsEvent,
  replaceAnalyticsEvent,
  patchAnalyticsEvent,
} = require('../services/analyticsService');

const router = express.Router();

function handleAnalyticsWriteError(res, error, message) {
  console.error(message, {
    message: error.message,
    code: error.code,
  });

  return res.status(500).json({ error: message });
}

router.post('/event', validateCreateAnalyticsEvent, async (req, res) => {
  try {
    await createAnalyticsEvent(req.body);

    return res.status(204).send();
  } catch (error) {
    return handleAnalyticsWriteError(res, error, 'Failed to store analytics event');
  }
});

router.put(
  '/event/:id',
  validateAnalyticsEventId,
  validateReplaceAnalyticsEvent,
  async (req, res) => {
    try {
      const event = await replaceAnalyticsEvent(req.params.id, req.body);

      if (!event) {
        return res.status(404).json({ error: 'Analytics event not found' });
      }

      return res.status(200).json({ data: event });
    } catch (error) {
      return handleAnalyticsWriteError(res, error, 'Failed to replace analytics event');
    }
  },
);

router.patch(
  '/event/:id',
  validateAnalyticsEventId,
  validatePatchAnalyticsEvent,
  async (req, res) => {
    try {
      const event = await patchAnalyticsEvent(req.params.id, req.body);

      if (!event) {
        return res.status(404).json({ error: 'Analytics event not found' });
      }

      return res.status(200).json({ data: event });
    } catch (error) {
      return handleAnalyticsWriteError(res, error, 'Failed to update analytics event');
    }
  }
);

module.exports = router;
