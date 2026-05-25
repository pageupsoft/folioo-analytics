const express = require('express');
const db = require('../db');
const validateAnalyticsEvent = require('../middleware/validateAnalyticsEvent');

const router = express.Router();

router.post('/event', validateAnalyticsEvent, async (req, res) => {
  const { user_id, session_id, event_type, url = null, duration_ms = null, metadata = null } = req.body;

  try {
    await db.query(
      `INSERT INTO analytics_events
        (user_id, session_id, event_type, url, duration_ms, metadata)
       VALUES
        ($1, $2, $3, $4, $5, $6)`,
      [
        user_id.trim(),
        session_id.trim(),
        event_type.trim(),
        url,
        duration_ms,
        metadata ? JSON.stringify(metadata) : null,
      ],
    );

    return res.status(204).send();
  } catch (error) {
    console.error('Failed to insert analytics event', {
      message: error.message,
      code: error.code,
    });

    return res.status(500).json({ error: 'Failed to store analytics event' });
  }
});

module.exports = router;
