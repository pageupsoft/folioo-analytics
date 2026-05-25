function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function validateAnalyticsEvent(req, res, next) {
  const { user_id, session_id, event_type, url, duration_ms, metadata } = req.body || {};
  const errors = [];

  if (!isNonEmptyString(user_id)) {
    errors.push('user_id is required');
  }

  if (!isNonEmptyString(session_id)) {
    errors.push('session_id is required');
  }

  if (!isNonEmptyString(event_type)) {
    errors.push('event_type is required');
  }

  if (url !== undefined && typeof url !== 'string') {
    errors.push('url must be a string when provided');
  }

  if (
    duration_ms !== undefined &&
    (typeof duration_ms !== 'number' || !Number.isFinite(duration_ms) || !Number.isInteger(duration_ms))
  ) {
    errors.push('duration_ms must be an integer number when provided');
  }

  if (
    metadata !== undefined &&
    (metadata === null || typeof metadata !== 'object' || Array.isArray(metadata))
  ) {
    errors.push('metadata must be a JSON object when provided');
  }

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  return next();
}

module.exports = validateAnalyticsEvent;
