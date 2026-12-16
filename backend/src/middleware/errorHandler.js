export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      error: 'An account with this email already exists.',
    });
  }

  if (err?.name === 'ValidationError') {
    const firstMessage =
      Object.values(err.errors || {})[0]?.message || 'Validation failed.';
    return res.status(400).json({ error: firstMessage });
  }

  if (err?.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed by CORS.' });
  }

  const statusCode = err?.statusCode || 500;
  const message =
    statusCode >= 500 ? 'Internal server error.' : err.message;

  if (statusCode >= 500) {
    console.error('[DocVault API Error]', err?.message || 'Unknown error');
  }

  return res.status(statusCode).json({ error: message });
}
