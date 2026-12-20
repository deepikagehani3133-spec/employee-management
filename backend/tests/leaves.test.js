const request = require('supertest');
const setup = require('./setup');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Leave = require('../models/Leave');
const { hash } = require('../utils/password');

let app;
let employeeToken;
let hrToken;
let employeeId;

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

  // Create Employee User & Profile
  const empPasswordHash = await hash('password123');
  await User.create({
    name: 'Test Employee',
    email: 'emp@example.com',
    passwordHash: empPasswordHash,
    role: 'EMPLOYEE'
  });

  const employee = await Employee.create({
    name: 'Test Employee',
    email: 'emp@example.com',
    position: 'Developer',
    leaveBalances: {
      vacation: 10,
      sick: 5,
      personal: 2
    }
  });
  employeeId = employee._id;

  const empLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'emp@example.com', password: 'password123' });
  employeeToken = empLogin.body.token;

  // Create HR User
  const hrPasswordHash = await hash('password123');
  await User.create({
    name: 'HR Manager',
    email: 'hr@example.com',
    passwordHash: hrPasswordHash,
    role: 'HR'
  });

  const hrLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hr@example.com', password: 'password123' });
  hrToken = hrLogin.body.token;
});

describe('Leave Management APIs', () => {
  test('Employee can request leave when sufficient balance exists', async () => {
    const res = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        employeeId: employeeId.toString(),
        type: 'vacation',
        startDate: '2026-06-01',
        endDate: '2026-06-03',
        reason: 'Summer vacation'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending');
    expect(res.body.data.type).toBe('vacation');
  });

  test('Employee cannot request leave exceeding balance', async () => {
    const res = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        employeeId: employeeId.toString(),
        type: 'personal',
        startDate: '2026-06-01',
        endDate: '2026-06-05', // 5 days, but balance is only 2
        reason: 'Long personal break'
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Insufficient leave balance/);
  });

  test('HR can view all leaves and approve them, deducting balance', async () => {
    // 1. Request leave
    const reqRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        employeeId: employeeId.toString(),
        type: 'sick',
        startDate: '2026-07-01',
        endDate: '2026-07-02',
        reason: 'Flu'
      });

    const leaveId = reqRes.body.data._id;

    // 2. HR views leaves
    const listRes = await request(app)
      .get('/api/leaves')
      .set('Authorization', `Bearer ${hrToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);

    // 3. HR approves leave
    const patchRes = await request(app)
      .patch(`/api/leaves/${leaveId}/status`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'approved' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('approved');

    // 4. Verify balance deducted
    const updatedEmployee = await Employee.findById(employeeId);
    expect(updatedEmployee.leaveBalances.get('sick')).toBe(3); // Started with 5, took 2 (July 1 and 2)
  });

  test('Employee can request leave without employeeId (auto-resolved from user email)', async () => {
    const res = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        type: 'vacation',
        startDate: '2026-08-01',
        endDate: '2026-08-02',
        reason: 'Short trip'
      });

    expect(res.status).toBe(201);
    expect(res.body.data.employee.toString()).toBe(employeeId.toString());
    expect(res.body.data.status).toBe('pending');
  });

  test('Employee can fetch their leave balances', async () => {
    const res = await request(app)
      .get('/api/leaves/balances')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.leaveBalances).toEqual({
      vacation: 10,
      sick: 5,
      personal: 2
    });
  });

  test('Employee can cancel pending leave request', async () => {
    const reqRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        type: 'personal',
        startDate: '2026-09-01',
        endDate: '2026-09-01',
        reason: 'Personal day'
      });

    const leaveId = reqRes.body.data._id;

    const cancelRes = await request(app)
      .patch(`/api/leaves/${leaveId}/cancel`)
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');
  });

  test('Cancelling an approved leave refunds deducted balance', async () => {
    // 1. Request leave
    const reqRes = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        type: 'vacation',
        startDate: '2026-10-01',
        endDate: '2026-10-03', // 3 days
        reason: 'Trip'
      });

    const leaveId = reqRes.body.data._id;

    // 2. HR approves -> deducts 3 days from 10 = 7
    await request(app)
      .patch(`/api/leaves/${leaveId}/status`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'approved' });

    let emp = await Employee.findById(employeeId);
    expect(emp.leaveBalances.get('vacation')).toBe(7);

    // 3. Employee cancels approved leave -> refunds 3 days back to 10
    const cancelRes = await request(app)
      .patch(`/api/leaves/${leaveId}/cancel`)
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('cancelled');

    emp = await Employee.findById(employeeId);
    expect(emp.leaveBalances.get('vacation')).toBe(10);
  });

  test('Rejects request when endDate is before startDate', async () => {
    const res = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        type: 'vacation',
        startDate: '2026-11-10',
        endDate: '2026-11-05',
        reason: 'Invalid range'
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/End date must be on or after start date/);
  });

  test('Rejects request with invalid leave type', async () => {
    const res = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        type: 'sabbatical',
        startDate: '2026-11-01',
        endDate: '2026-11-02',
        reason: 'Invalid type'
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Unknown leave type/);
  });

  test('Employee receives 403 FORBIDDEN on HR-only endpoints', async () => {
    const listRes = await request(app)
      .get('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(listRes.status).toBe(403);
    expect(listRes.body.error.code).toBe('FORBIDDEN');
  });

  test('Employee cannot request leave for another employee profile', async () => {
    const otherEmployee = await Employee.create({
      name: 'Other Employee',
      email: 'other@example.com',
      position: 'Designer',
      leaveBalances: { vacation: 10, sick: 5, personal: 2 }
    });

    const res = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        employeeId: otherEmployee._id.toString(),
        type: 'vacation',
        startDate: '2026-11-01',
        endDate: '2026-11-02',
        reason: 'Unauthorized'
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('Rejects overlapping leave dates unless previous leave was rejected or cancelled', async () => {
    const first = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        type: 'vacation',
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        reason: 'First request'
      });
    expect(first.status).toBe(201);

    const overlap = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        type: 'sick',
        startDate: '2026-12-02',
        endDate: '2026-12-04',
        reason: 'Overlapping request'
      });
    expect(overlap.status).toBe(400);
    expect(overlap.body.error.message).toMatch(/overlaps/i);

    await request(app)
      .patch(`/api/leaves/${first.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${employeeToken}`);

    const afterCancel = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        type: 'sick',
        startDate: '2026-12-02',
        endDate: '2026-12-04',
        reason: 'Re-applying after cancel'
      });
    expect(afterCancel.status).toBe(201);
  });

  test('Employee cannot cancel another user leave request', async () => {
    const otherEmp = await Employee.create({
      name: 'Second Employee',
      email: 'second@example.com',
      position: 'QA',
      leaveBalances: { vacation: 10, sick: 5, personal: 2 }
    });
    const otherHash = await hash('password123');
    const otherUser = await User.create({
      name: 'Second Employee',
      email: 'second@example.com',
      passwordHash: otherHash,
      role: 'EMPLOYEE'
    });
    const otherLeave = await Leave.create({
      employee: otherEmp._id,
      user: otherUser._id,
      type: 'vacation',
      startDate: new Date('2026-12-10'),
      endDate: new Date('2026-12-11'),
      reason: 'Private trip',
      status: 'pending'
    });

    const res = await request(app)
      .patch(`/api/leaves/${otherLeave._id}/cancel`)
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
