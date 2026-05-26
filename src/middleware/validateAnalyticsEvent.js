const ALLOWED_FIELDS = new Set([
  'subscriber_id',
  'user_id',
  'template_id',
  'session_id',
  'event_type',
  'url',
  'duration_ms',
  'metadata',
]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateAnalyticsEventPayload(body, { requireAllFields, allowPartial }) {
  const payload = body || {};
  const subscriber_id = payload.subscriber_id ?? payload.user_id;
  const { user_id, template_id, session_id, event_type, url, duration_ms, metadata } = payload;
  const errors = [];
  const providedFields = Object.keys(payload);
  const unknownFields = providedFields.filter((field) => !ALLOWED_FIELDS.has(field));

  if (!isPlainObject(payload)) {
    return ['Request body must be a JSON object'];
  }

  if (unknownFields.length > 0) {
    errors.push(`Unknown field(s): ${unknownFields.join(', ')}`);
  }

  if (payload.subscriber_id !== undefined && payload.user_id !== undefined) {
    errors.push('Provide only one of subscriber_id or user_id');
  }

  if (requireAllFields || subscriber_id !== undefined) {
    if (!isNonEmptyString(subscriber_id)) {
      errors.push('subscriber_id is required and must be a non-empty string');
    }
  }

  if (template_id !== undefined) {
    if (template_id !== null && (typeof template_id !== 'string' || !UUID_PATTERN.test(template_id.trim()))) {
      errors.push('template_id must be a valid UUID or null when provided');
    }
  }

  if (requireAllFields || session_id !== undefined) {
    if (!isNonEmptyString(session_id)) {
      errors.push('session_id is required and must be a non-empty string');
    }
  }

  if (requireAllFields || event_type !== undefined) {
    if (!isNonEmptyString(event_type)) {
      errors.push('event_type is required and must be a non-empty string');
    }
  }

  if (url !== undefined && url !== null && typeof url !== 'string') {
    errors.push('url must be a string or null when provided');
  }

  if (
    duration_ms !== undefined &&
    duration_ms !== null &&
    (typeof duration_ms !== 'number' || !Number.isFinite(duration_ms) || !Number.isInteger(duration_ms))
  ) {
    errors.push('duration_ms must be an integer number or null when provided');
  }

  if (metadata !== undefined && !isPlainObject(metadata)) {
    errors.push('metadata must be a JSON object when provided');
  }

  if (allowPartial && providedFields.length === 0) {
    errors.push('At least one field must be provided');
  }

  if (allowPartial) {
    const knownProvidedFields = providedFields.filter((field) => ALLOWED_FIELDS.has(field));
    if (knownProvidedFields.length === 0) {
      errors.push('At least one updatable field must be provided');
    }
  }

  return errors;
}

function validateAnalyticsEventId(req, res, next) {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ errors: ['id must be a positive integer'] });
  }

  return next();
}

function validateCreateAnalyticsEvent(req, res, next) {
  const errors = validateAnalyticsEventPayload(req.body, {
    requireAllFields: true,
    allowPartial: false,
  });

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  return next();
}

function validateReplaceAnalyticsEvent(req, res, next) {
  const errors = validateAnalyticsEventPayload(req.body, {
    requireAllFields: true,
    allowPartial: false,
  });

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  return next();
}

function validatePatchAnalyticsEvent(req, res, next) {
  const errors = validateAnalyticsEventPayload(req.body, {
    requireAllFields: false,
    allowPartial: true,
  });

  if (errors.length > 0) {
    return res.status(400).json({ errors });
  }

  return next();
}

module.exports = {
  validateAnalyticsEventId,
  validateCreateAnalyticsEvent,
  validateReplaceAnalyticsEvent,
  validatePatchAnalyticsEvent,
};
