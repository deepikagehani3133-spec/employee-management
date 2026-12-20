const request = require('supertest');
const setup = require('./setup');

let app;

beforeAll(async () => {
  await setup.connect();
  app = require('./app')();
});

afterAll(async () => {
  await setup.disconnect();
});

beforeEach(async () => {
  await setup.clearDb();
  // Reset the rate-limit counter so prior test groups don't burn through
  // the 5-attempt budget before the explicit rate-limit test gets to it.
  app.resetLoginLimiter && app.resetLoginLimiter();
});

// ==============================|| REGISTER ||============================== //

describe('POST /api/auth/register', () => {
  const validBody = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correcthorse' };

  test('happy path: 201, returns { user, token }, user has no passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send(validBody);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'EMPLOYEE',
      permissions: expect.arrayContaining(['leaves.request', 'attendance.self', 'overtime.self', 'payroll.self'])
    });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test('validation: missing email returns 400 with details[].path === "email"', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', password: 'correcthorse' });
    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toContain('email');
  });

  test('duplicate email returns 409 DUPLICATE_KEY', async () => {
    await request(app).post('/api/auth/register').send(validBody);
    const res = await request(app).post('/api/auth/register').send(validBody);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_KEY');
  });
});

// ==============================|| LOGIN ||============================== //

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'correcthorse' });
  });

  test('happy path: 200, returns { user, token }', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'correcthorse' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('ada@example.com');
  });

  test('wrong password: 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'wrongpassword' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('unknown email: 401 INVALID_CREDENTIALS (same message — no enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever0000' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('rate limit: 6th login attempt returns 429 RATE_LIMITED', async () => {
    // Five wrong attempts should all be 401 (rate limiter allows up to 5).
    for (let i = 0; i < 5; i += 1) {
      const r = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ada@example.com', password: `wrongpass${i}` });
      expect(r.status).toBe(401);
    }
    const blocked = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ada@example.com', password: 'correcthorse' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});

// ==============================|| ME ||============================== //

describe('GET /api/auth/me', () => {
  let token;
  beforeEach(async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ada', email: 'ada@example.com', password: 'correcthorse' });
    token = res.body.token;
  });

  test('without token: 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('with valid token: 200, returns public user', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: expect.any(String),
      name: 'Ada',
      email: 'ada@example.com',
      role: 'EMPLOYEE',
      permissions: expect.arrayContaining(['leaves.request', 'attendance.self', 'overtime.self', 'payroll.self'])
    });
  });

  test('with bad token: 401 INVALID_CREDENTIALS', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});