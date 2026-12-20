const request = require('supertest');
const setup = require('./setup');

let app;
let token;

const User = require('../models/User');

const registerAndGetToken = async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Ada', email: 'ada@example.com', password: 'correcthorse' });
  await User.updateOne({ email: 'ada@example.com' }, { $set: { role: 'HR' } });
  return res.body.token;
};

beforeAll(async () => {
  await setup.connect();
  app = require('./app')();
});

afterAll(async () => {
  await setup.disconnect();
});

beforeEach(async () => {
  await setup.clearDb();
  token = await registerAndGetToken();
});

// ==============================|| AUTH ||============================== //

describe('employees endpoints require auth', () => {
  test('GET /api/employees without token: 401', async () => {
    const res = await request(app).get('/api/employees');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});

// ==============================|| LIST ||============================== //

describe('GET /api/employees', () => {
  test('empty list returns the envelope with zero counts', async () => {
    const res = await request(app).get('/api/employees').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      items: [],
      page: 1,
      limit: 20,
      total: 0,
      hasMore: false
    });
  });

  test('pagination: 25 seeded docs, page 2 of 10 returns docs 11-20', async () => {
    // Seed 25 docs directly into the collection so we hit `count()` too.
    const Employee = require('../models/Employee');
    await Employee.insertMany(
      Array.from({ length: 25 }, (_, i) => ({
        name: `User ${String(i + 1).padStart(2, '0')}`,
        email: `user${i + 1}@example.com`,
        position: 'Engineer'
      }))
    );

    const res = await request(app)
      .get('/api/employees?page=2&limit=10')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.page).toBe(2);
    expect(res.body.limit).toBe(10);
    expect(res.body.total).toBe(25);
    expect(res.body.hasMore).toBe(true);
    expect(res.body.items).toHaveLength(10);
    // Sort is by _id ascending — first batch should be User 11..User 20.
    expect(res.body.items[0].name).toBe('User 11');
    expect(res.body.items[9].name).toBe('User 20');
  });
});

// ==============================|| CRUD ||============================== //

describe('employees CRUD', () => {
  test('POST /api/employees creates and returns 201 with the new doc', async () => {
    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Grace Hopper', email: 'grace@example.com', position: 'Compiler' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Grace Hopper');
    expect(res.body.email).toBe('grace@example.com');
    expect(res.body._id).toEqual(expect.any(String));
  });

  test('POST /api/employees with invalid body returns 400 with details', async () => {
    const res = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'X', email: 'not-an-email', position: '' });
    expect(res.status).toBe(400);
    expect(Array.isArray(res.body.error.details)).toBe(true);
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toContain('email');
  });

  test('PUT /api/employees/:id updates', async () => {
    const create = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ada', email: 'ada@example.com', position: 'Engineer' });
    const id = create.body._id;

    const update = await request(app)
      .put(`/api/employees/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ position: 'Principal Engineer' });
    expect(update.status).toBe(200);
    expect(update.body.position).toBe('Principal Engineer');
  });

  test('DELETE /api/employees/:id returns 204 and removes the doc', async () => {
    const create = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Ada', email: 'ada@example.com', position: 'Engineer' });
    const id = create.body._id;

    const del = await request(app)
      .delete(`/api/employees/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(204);

    const followUp = await request(app)
      .get(`/api/employees/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(followUp.status).toBe(404);
  });
});