import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';

async function startServer() {
  try {
    await connectDatabase();
    console.log('Connected to MongoDB');

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`DocVault API listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start DocVault backend:', err?.message || err);
    process.exit(1);
  }
}

startServer();
