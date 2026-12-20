const request = require('supertest');
const setup = require('./setup');
const User = require('../models/User');
const { hash } = require('../utils/password');

let app;
let hrToken;
let empToken;

beforeAll(async () => {
  await setup.connect();
  app = require('./app')();
});

afterAll(async () => {
  await setup.disconnect();
});

beforeEach(async () => {
  if (app.resetLoginLimiter) {
    app.resetLoginLimiter();
  }
  await setup.clearDb();

  const passwordHash = await hash('password123');
  await User.create({
    name: 'HR Manager',
    email: 'hr@example.com',
    passwordHash,
    role: 'HR',
  });
  await User.create({
    name: 'Jane Doe',
    email: 'jane@example.com',
    passwordHash,
    role: 'EMPLOYEE',
  });

  const hrLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hr@example.com', password: 'password123' });
  hrToken = hrLogin.body.token;

  const empLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'jane@example.com', password: 'password123' });
  empToken = empLogin.body.token;
});

describe('Phase 2: Dynamic Leave Types & HR Balance Adjustments', () => {
  test('Custom leave type auto-initializes quota on new employee and enforces maxDaysPerRequest', async () => {
    // Default types exist
    const listRes = await request(app)
      .get('/api/leave-types')
      .set('Authorization', `Bearer ${empToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.map((lt) => lt.code)).toEqual(
      expect.arrayContaining(['vacation', 'sick', 'personal'])
    );

    // HR adds a custom leave type: bereavement (5 days quota, max 3 per request)
    const createLt = await request(app)
      .post('/api/leave-types')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        code: 'bereavement',
        label: 'Bereavement Leave',
        color: 'secondary',
        defaultAnnualQuota: 5,
        isPaid: true,
        maxDaysPerRequest: 3,
      });
    expect(createLt.status).toBe(201);

    // Create new employee -> auto-initialized with active LeaveType quotas
    const empRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ name: 'Jane Doe', email: 'jane@example.com', position: 'Analyst' });
    expect(empRes.status).toBe(201);
    expect(empRes.body.leaveBalances.bereavement).toBe(5);
    expect(empRes.body.leaveBalances.vacation).toBe(15);

    // Exceeding maxDaysPerRequest (4 > 3) rejected
    const tooLong = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        type: 'bereavement',
        startDate: '2026-07-01',
        endDate: '2026-07-04',
        reason: 'Family loss',
      });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.message).toMatch(/at most 3 day/i);

    // Valid request succeeds
    const valid = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        type: 'bereavement',
        startDate: '2026-07-01',
        endDate: '2026-07-02',
        reason: 'Family loss',
      });
    expect(valid.status).toBe(201);
    expect(valid.body.data.type).toBe('bereavement');

    // Deleting a used leave type soft-deactivates it instead of destroying history
    const delLt = await request(app)
      .delete(`/api/leave-types/${createLt.body.data._id}`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(delLt.status).toBe(200);
    expect(delLt.body.data.deactivated).toBe(true);

    // New request for deactivated type is rejected
    const inactiveReq = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        type: 'bereavement',
        startDate: '2026-08-01',
        endDate: '2026-08-01',
        reason: 'Test inactive',
      });
    expect(inactiveReq.status).toBe(400);
    expect(inactiveReq.body.error.message).toMatch(/inactive/i);
  });

  test('HR can add, deduct, set, grant quota, and inspect adjustment audit history', async () => {
    const empRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ name: 'Jane Doe', email: 'jane@example.com', position: 'Analyst' });
    const empId = empRes.body._id;

    // Add 3 vacation days (15 -> 18)
    const addRes = await request(app)
      .post('/api/leaves/balances/adjust')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: empId,
        leaveTypeCode: 'vacation',
        action: 'add',
        amount: 3,
        reason: 'Comp-off credit',
      });
    expect(addRes.status).toBe(200);
    expect(addRes.body.data.leaveBalances.vacation).toBe(18);
    expect(addRes.body.data.adjustment.delta).toBe(3);

    // Deduct 5 vacation days (18 -> 13)
    const deductRes = await request(app)
      .post('/api/leaves/balances/adjust')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: empId,
        leaveTypeCode: 'vacation',
        action: 'deduct',
        amount: 5,
        reason: 'Correction',
      });
    expect(deductRes.status).toBe(200);
    expect(deductRes.body.data.leaveBalances.vacation).toBe(13);

    // Deducting more than available fails
    const overDeduct = await request(app)
      .post('/api/leaves/balances/adjust')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: empId,
        leaveTypeCode: 'vacation',
        action: 'deduct',
        amount: 99,
        reason: 'Too much',
      });
    expect(overDeduct.status).toBe(400);

    // Set personal balance to 8
    const setRes = await request(app)
      .post('/api/leaves/balances/adjust')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: empId,
        leaveTypeCode: 'personal',
        action: 'set',
        amount: 8,
        reason: 'Policy update',
      });
    expect(setRes.status).toBe(200);
    expect(setRes.body.data.leaveBalances.personal).toBe(8);

    // Grant annual quota (mode: add) -> vacation 13 + 15 = 28
    const grantRes = await request(app)
      .post('/api/leaves/balances/grant-quota')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: empId,
        leaveTypeCode: 'vacation',
        mode: 'add',
        reason: '2027 annual grant',
      });
    expect(grantRes.status).toBe(200);
    expect(grantRes.body.data.employeesUpdated).toBe(1);

    const checkBal = await request(app)
      .get(`/api/leaves/balances/${empId}`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(checkBal.body.data.leaveBalances.vacation).toBe(28);

    // Audit history contains all entries
    const histRes = await request(app)
      .get(`/api/leaves/balances/history?employeeId=${empId}`)
      .set('Authorization', `Bearer ${hrToken}`);
    expect(histRes.status).toBe(200);
    const actions = histRes.body.data.map((h) => h.action);
    expect(actions).toEqual(expect.arrayContaining(['init', 'add', 'deduct', 'set', 'grant-quota']));
  });

  test('Employee receives 403 on leave-type and balance management routes', async () => {
    const createLt = await request(app)
      .post('/api/leave-types')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ code: 'hack', label: 'Hack' });
    expect(createLt.status).toBe(403);

    const adjustRes = await request(app)
      .post('/api/leaves/balances/adjust')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ employeeId: '507f1f77bcf86cd799439011', leaveTypeCode: 'vacation', action: 'add', amount: 10, reason: 'Nope' });
    expect(adjustRes.status).toBe(403);

    const histRes = await request(app)
      .get('/api/leaves/balances/history')
      .set('Authorization', `Bearer ${empToken}`);
    expect(histRes.status).toBe(403);
  });
});
