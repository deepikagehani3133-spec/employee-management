const request = require('supertest');
const setup = require('./setup');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Overtime = require('../models/Overtime');
const { hash } = require('../utils/password');

let app;
let employee;
let employeeToken;
let hrToken;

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
    name: 'OT Employee',
    email: 'ot-emp@example.com',
    passwordHash,
    role: 'EMPLOYEE',
  });

  employee = await Employee.create({
    name: 'OT Employee',
    email: 'ot-emp@example.com',
    position: 'Engineer',
    leaveBalances: { vacation: 10, sick: 5, personal: 2 },
    compensation: {
      monthlySalary: 88000,
      hourlyRate: 0,
      otMultiplier: 1.5,
      weekendOtMultiplier: 2.0,
      currency: 'INR',
    },
  });

  const empLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'ot-emp@example.com', password: 'password123' });
  employeeToken = empLogin.body.token;

  await User.create({
    name: 'HR Manager',
    email: 'hr@example.com',
    passwordHash,
    role: 'HR',
  });

  const hrLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hr@example.com', password: 'password123' });
  hrToken = hrLogin.body.token;
});

describe('Phase 2: Overtime (OT) Approval APIs', () => {
  test('Verifying weekday attendance with >8 hrs creates pending OT record (1.5x)', async () => {
    const attRes = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-01', // Monday
        checkIn: '2026-06-01T09:00:00.000Z',
        checkOut: '2026-06-01T19:30:00.000Z', // 10.5 hrs => 2.5 hrs OT
      });

    // No OT record before verification
    expect(await Overtime.countDocuments()).toBe(0);

    await request(app)
      .patch(`/api/attendance/${attRes.body.data._id}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'verified' });

    const listRes = await request(app)
      .get('/api/overtime?month=2026-06')
      .set('Authorization', `Bearer ${hrToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].status).toBe('pending');
    expect(listRes.body.data[0].overtimeMinutes).toBe(150);
    expect(listRes.body.data[0].overtimeHours).toBe(2.5);
    expect(listRes.body.data[0].rateMultiplier).toBe(1.5);
    expect(listRes.body.data[0].isWeekend).toBe(false);
  });

  test('Verifying weekend attendance creates pending OT with weekend multiplier (2.0x)', async () => {
    const attRes = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-06', // Saturday
        checkIn: '2026-06-06T10:00:00.000Z',
        checkOut: '2026-06-06T14:00:00.000Z', // 4 hrs weekend OT
      });

    await request(app)
      .patch(`/api/attendance/${attRes.body.data._id}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'verified' });

    const listRes = await request(app)
      .get('/api/overtime?month=2026-06')
      .set('Authorization', `Bearer ${hrToken}`);

    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].isWeekend).toBe(true);
    expect(listRes.body.data[0].overtimeHours).toBe(4);
    expect(listRes.body.data[0].rateMultiplier).toBe(2.0);
  });

  test('Rejecting or editing verified attendance removes stale unlocked OT record', async () => {
    const attRes = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-02',
        checkIn: '2026-06-02T09:00:00.000Z',
        checkOut: '2026-06-02T19:00:00.000Z',
      });
    const attId = attRes.body.data._id;

    await request(app)
      .patch(`/api/attendance/${attId}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'verified' });
    expect(await Overtime.countDocuments()).toBe(1);

    // Rejecting attendance removes OT record
    await request(app)
      .patch(`/api/attendance/${attId}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'rejected', note: 'Inaccurate punch' });
    expect(await Overtime.countDocuments()).toBe(0);

    // Re-verify creates OT again, then manual edit resets status to pending & removes stale OT
    await request(app)
      .patch(`/api/attendance/${attId}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'verified' });
    expect(await Overtime.countDocuments()).toBe(1);

    await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-02',
        checkIn: '2026-06-02T09:00:00.000Z',
        checkOut: '2026-06-02T18:00:00.000Z',
      });
    expect(await Overtime.countDocuments()).toBe(0);
  });

  test('HR approves OT, employee views summary, and locked OT blocks changes', async () => {
    const attRes = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-03',
        checkIn: '2026-06-03T09:00:00.000Z',
        checkOut: '2026-06-03T19:00:00.000Z', // 2 hrs OT
      });
    await request(app)
      .patch(`/api/attendance/${attRes.body.data._id}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'verified' });

    const [ot] = await Overtime.find({});

    const approveRes = await request(app)
      .patch(`/api/overtime/${ot._id}/status`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'approved', reviewNote: 'Approved for release' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');

    const myRes = await request(app)
      .get('/api/overtime/my?month=2026-06')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(myRes.status).toBe(200);
    expect(myRes.body.data.records).toHaveLength(1);
    expect(myRes.body.data.summary.approvedHours).toBe(2);
    expect(myRes.body.data.summary.weekdayApprovedHours).toBe(2);
    expect(myRes.body.data.summary.weekendApprovedHours).toBe(0);

    // Lock OT
    await Overtime.findByIdAndUpdate(ot._id, { isLocked: true });

    const lockedRes = await request(app)
      .patch(`/api/overtime/${ot._id}/status`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'rejected' });
    expect(lockedRes.status).toBe(400);
    expect(lockedRes.body.error.message).toMatch(/locked/i);
  });

  test('RBAC: Employee receives 403 on HR-only OT endpoints', async () => {
    const listRes = await request(app)
      .get('/api/overtime')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(listRes.status).toBe(403);
    expect(listRes.body.error.code).toBe('FORBIDDEN');

    const fakeId = '507f1f77bcf86cd799439011';
    const patchRes = await request(app)
      .patch(`/api/overtime/${fakeId}/status`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ status: 'approved' });
    expect(patchRes.status).toBe(403);
    expect(patchRes.body.error.code).toBe('FORBIDDEN');
  });
});
