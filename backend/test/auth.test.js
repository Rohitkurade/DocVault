import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const { MongoMemoryServer: MemoryServer } = await import('mongodb-memory-server');

let mongo;
let app;
const externalTestUri = process.env.MONGO_TEST_URI;

if (externalTestUri) {
  const databaseName = new URL(externalTestUri).pathname.split('/').filter(Boolean)[0];
  if (!databaseName?.endsWith('_test')) {
    throw new Error('MONGO_TEST_URI must target a database ending in "_test".');
  }
  process.env.MONGO_URI = externalTestUri;
}

before(async () => {
  if (!externalTestUri) {
    const systemBinary = process.env.MONGOD_BINARY;
    mongo = await MemoryServer.create({
      ...(systemBinary
        ? {
            binary: {
              systemBinary,
              version: process.env.MONGOD_VERSION || '8.0.4',
            },
          }
        : {}),
      instance: {
        port: 27018,
        args: [
          '--wiredTigerCacheSizeGB',
          '0.25',
          '--setParameter',
          'diagnosticDataCollectionEnabled=false',
        ],
      },
    });
    process.env.MONGO_URI = mongo.getUri();
  }
  await mongoose.connect(process.env.MONGO_URI);
  const appModule = await import('../src/app.js');
  app = appModule.createApp();
});

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

async function agentWithCsrf() {
  const agent = request.agent(app);
  const csrfResponse = await agent.get('/api/auth/csrf');
  assert.equal(csrfResponse.status, 200);
  return { agent, csrfToken: csrfResponse.body.csrfToken };
}

async function register(agent, csrfToken, overrides = {}) {
  return agent.post('/api/auth/register')
    .set('X-CSRF-Token', csrfToken)
    .send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'StrongPass123',
      ...overrides,
    });
}

test('register creates a user and authenticates the session', async () => {
  const { agent, csrfToken } = await agentWithCsrf();
  const response = await register(agent, csrfToken);

  assert.equal(response.status, 201);
  assert.equal(response.body.user.email, 'test@example.com');

  const me = await agent.get('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'test@example.com');
});

test('duplicate email is rejected', async () => {
  const { agent, csrfToken } = await agentWithCsrf();
  assert.equal((await register(agent, csrfToken)).status, 201);

  const duplicate = await register(agent, csrfToken);
  assert.equal(duplicate.status, 409);
  assert.match(duplicate.body.error, /already exists/i);
});

test('invalid password is rejected during registration', async () => {
  const { agent, csrfToken } = await agentWithCsrf();
  const response = await register(agent, csrfToken, { password: 'short' });
  assert.equal(response.status, 400);
  assert.match(response.body.error, /8 characters/i);
});

test('login authenticates valid credentials', async () => {
  const registered = await agentWithCsrf();
  await register(registered.agent, registered.csrfToken);

  const loginSession = await agentWithCsrf();
  const response = await loginSession.agent.post('/api/auth/login')
    .set('X-CSRF-Token', loginSession.csrfToken)
    .send({ email: 'test@example.com', password: 'StrongPass123' });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.email, 'test@example.com');
});

test('invalid login credentials are rejected', async () => {
  const registered = await agentWithCsrf();
  await register(registered.agent, registered.csrfToken);

  const loginSession = await agentWithCsrf();
  const response = await loginSession.agent.post('/api/auth/login')
    .set('X-CSRF-Token', loginSession.csrfToken)
    .send({ email: 'test@example.com', password: 'WrongPassword123' });

  assert.equal(response.status, 401);
  assert.match(response.body.error, /invalid email or password/i);
});

test('logout clears the authenticated session', async () => {
  const { agent, csrfToken } = await agentWithCsrf();
  await register(agent, csrfToken);

  const logoutResponse = await agent.post('/api/auth/logout')
    .set('X-CSRF-Token', csrfToken);
  assert.equal(logoutResponse.status, 200);

  const me = await agent.get('/api/auth/me');
  assert.equal(me.status, 401);
});

test('protected routes reject unauthenticated users', async () => {
  const response = await request(app).get('/api/auth/me');
  assert.equal(response.status, 401);

  const vaultResponse = await request(app).get('/api/vault/session');
  assert.equal(vaultResponse.status, 401);
});

test('state-changing auth requests require a CSRF token', async () => {
  const { agent } = await agentWithCsrf();
  const missingTokenResponse = await agent.post('/api/auth/logout');
  assert.equal(missingTokenResponse.status, 403);
  assert.match(missingTokenResponse.body.error, /csrf token/i);

  const invalidTokenResponse = await agent.post('/api/auth/logout')
    .set('X-CSRF-Token', 'é'.repeat(64));
  assert.equal(invalidTokenResponse.status, 403);
  assert.match(invalidTokenResponse.body.error, /csrf token/i);
});
