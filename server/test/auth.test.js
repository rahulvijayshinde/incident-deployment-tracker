import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import authMiddleware from '../src/middleware/authMiddleware.js';
import authRoutes from '../src/routes/authRoutes.js';
import generateToken from '../src/utils/generateToken.js';

const makeResponse = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

const withAuthServer = async (run) => {
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');

  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
};

const saveEnvironment = () => ({
  secret: process.env.JWT_SECRET,
  expiresIn: process.env.JWT_EXPIRES_IN
});

const restoreEnvironment = ({ secret, expiresIn }) => {
  if (secret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = secret;
  if (expiresIn === undefined) delete process.env.JWT_EXPIRES_IN;
  else process.env.JWT_EXPIRES_IN = expiresIn;
};

test('User schema stores the requested fields without roles', () => {
  const schema = User.schema;
  assert.equal(schema.path('name').isRequired, true);
  assert.equal(schema.path('email').options.unique, true);
  assert.equal(schema.path('email').options.lowercase, true);
  assert.equal(schema.path('password').options.select, false);
  assert.equal(schema.path('role'), undefined);
  assert.equal(schema.options.timestamps, true);
});

test('generateToken signs the user id with the seven-day fallback', () => {
  const originalEnvironment = saveEnvironment();
  process.env.JWT_SECRET = 'test-secret';
  delete process.env.JWT_EXPIRES_IN;

  try {
    const token = generateToken('user-123');
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    assert.equal(payload.userId, 'user-123');
    assert.equal(payload.exp - payload.iat, 7 * 24 * 60 * 60);
  } finally {
    restoreEnvironment(originalEnvironment);
  }
});

test('auth middleware rejects missing and invalid bearer tokens', async () => {
  const originalEnvironment = saveEnvironment();
  process.env.JWT_SECRET = 'test-secret';

  try {
    for (const headers of [{}, { authorization: 'Bearer invalid' }]) {
      const req = { headers };
      const res = makeResponse();
      let nextCalled = false;

      await authMiddleware(req, res, () => { nextCalled = true; });

      assert.equal(res.statusCode, 401);
      assert.equal(nextCalled, false);
    }
  } finally {
    restoreEnvironment(originalEnvironment);
  }
});

test('auth middleware loads the token user without selecting a password', async () => {
  const originalEnvironment = saveEnvironment();
  const originalFindById = User.findById;
  process.env.JWT_SECRET = 'test-secret';
  const expectedUser = { _id: 'user-123', email: 'person@example.com' };
  let selectedFields;

  User.findById = (id) => ({
    select: async (fields) => {
      assert.equal(id, expectedUser._id);
      selectedFields = fields;
      return expectedUser;
    }
  });

  try {
    const req = {
      headers: { authorization: `Bearer ${generateToken(expectedUser._id)}` }
    };
    const res = makeResponse();
    let nextCalled = false;

    await authMiddleware(req, res, () => { nextCalled = true; });

    assert.equal(selectedFields, '-password');
    assert.equal(req.user, expectedUser);
    assert.equal(nextCalled, true);
  } finally {
    User.findById = originalFindById;
    restoreEnvironment(originalEnvironment);
  }
});

test('register validates input and returns a token without the password', async () => {
  const originalEnvironment = saveEnvironment();
  const originalFindOne = User.findOne;
  const originalCreate = User.create;
  process.env.JWT_SECRET = 'test-secret';
  let createdUser;

  User.findOne = async () => null;
  User.create = async (data) => {
    createdUser = data;
    return {
      _id: 'user-123',
      toObject: () => ({ _id: 'user-123', ...data, password: data.password })
    };
  };

  try {
    await withAuthServer(async (baseUrl) => {
      const invalid = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: '', email: 'invalid', password: 'short' })
      });
      assert.equal(invalid.status, 400);

      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: ' Test User ',
          email: 'TEST@example.com',
          password: 'password123'
        })
      });
      const body = await response.json();
      assert.equal(response.status, 201);
      assert.equal(createdUser.name, 'Test User');
      assert.equal(createdUser.email, 'test@example.com');
      assert.equal(body.user.password, undefined);
      assert.equal(jwt.verify(body.token, process.env.JWT_SECRET).userId, 'user-123');
    });
  } finally {
    User.findOne = originalFindOne;
    User.create = originalCreate;
    restoreEnvironment(originalEnvironment);
  }
});

test('login validates input and only exposes a token and public user', async () => {
  const originalEnvironment = saveEnvironment();
  const originalFindOne = User.findOne;
  process.env.JWT_SECRET = 'test-secret';
  let selectedFields;
  const user = {
    _id: 'user-123',
    comparePassword: async (password) => password === 'password123',
    toObject: () => ({
      _id: 'user-123',
      email: 'test@example.com',
      password: 'hashed-password'
    })
  };
  User.findOne = () => ({
    select: async (fields) => {
      selectedFields = fields;
      return user;
    }
  });

  try {
    await withAuthServer(async (baseUrl) => {
      const invalid = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'invalid', password: '' })
      });
      assert.equal(invalid.status, 400);

      const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'TEST@example.com', password: 'password123' })
      });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(selectedFields, '+password');
      assert.equal(body.user.password, undefined);
      assert.equal(jwt.verify(body.token, process.env.JWT_SECRET).userId, 'user-123');
    });
  } finally {
    User.findOne = originalFindOne;
    restoreEnvironment(originalEnvironment);
  }
});
