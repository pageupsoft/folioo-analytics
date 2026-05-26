require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const analyticsRoutes = require('./routes/analytics');
const { pool } = require('./db');

const app = express();
const port = process.env.PORT || 3000;
const corsOrigin = process.env.CORS_ORIGIN;

function createJsonSyntaxError() {
  const error = new SyntaxError('Invalid JSON payload');
  error.body = true;
  return error;
}

app.use(
  helmet({
    // This API is intentionally called cross-origin by the website frontend.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || (corsOrigin && origin === corsOrigin)) {
        return callback(null, true);
      }

      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    optionsSuccessStatus: 200,
  }),
);
app.use(
  rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);
app.use(
  express.json({
    limit: '25kb',
    type: ['application/json', 'application/*+json'],
  }),
);
app.use(
  express.text({
    limit: '25kb',
    type: ['text/plain'],
  }),
);
app.use((req, res, next) => {
  if (typeof req.body !== 'string') {
    return next();
  }

  const trimmedBody = req.body.trim();

  if (!trimmedBody) {
    req.body = {};
    return next();
  }

  try {
    req.body = JSON.parse(trimmedBody);
    return next();
  } catch (error) {
    return next(createJsonSyntaxError());
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/analytics', analyticsRoutes);

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large' });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'CORS origin not allowed' });
  }

  console.error('Unhandled request error', {
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
  });

  return res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(port, () => {
  console.log(`Analytics API listening on port ${port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);

  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
