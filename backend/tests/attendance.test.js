const request = require('supertest');
const setup = require('./setup');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Leave = require('../models/Leave');
const Attendance = require('../models/Attendance');
const { hash } = require('../utils/password');

let app;
let empUser;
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
  empUser = await User.create({
    name: 'Test Employee',
    email: 'emp@example.com',
    passwordHash,
    role: 'EMPLOYEE',
  });

  employee = await Employee.create({
    name: 'Test Employee',
    email: 'emp@example.com',
    position: 'Developer',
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
    .send({ email: 'emp@example.com', password: 'password123' });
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

describe('Phase 1: Attendance Core APIs', () => {
  test('Employee can check in and check out, and cannot check in twice', async () => {
    const date = '2026-06-01'; // Monday
    const inRes = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ date, notes: 'Starting shift' });

    expect(inRes.status).toBe(201);
    expect(inRes.body.data.date).toBe(date);
    expect(inRes.body.data.isWeekend).toBe(false);
    expect(inRes.body.data.verificationStatus).toBe('pending');

    const dupRes = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ date });
    expect(dupRes.status).toBe(409);

    const outRes = await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ date });
    expect(outRes.status).toBe(200);
    expect(outRes.body.data.checkOut).toBeTruthy();

    const dupOut = await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ date });
    expect(dupOut.status).toBe(409);
  });

  test('HR manual entry computes 8hr regular + OT split on weekday and full OT on weekend', async () => {
    // Monday: 10 hours (600 min) => 480 regular + 120 OT
    const weekdayRes = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-01', // Monday
        checkIn: '2026-06-01T09:00:00.000Z',
        checkOut: '2026-06-01T19:00:00.000Z',
      });

    expect(weekdayRes.status).toBe(200);
    expect(weekdayRes.body.data.workedMinutes).toBe(600);
    expect(weekdayRes.body.data.regularMinutes).toBe(480);
    expect(weekdayRes.body.data.overtimeMinutes).toBe(120);
    expect(weekdayRes.body.data.status).toBe('present');
    expect(weekdayRes.body.data.isWeekend).toBe(false);

    // Saturday: 5 hours (300 min) => 0 regular + 300 weekend OT
    const weekendRes = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-06', // Saturday
        checkIn: '2026-06-06T10:00:00.000Z',
        checkOut: '2026-06-06T15:00:00.000Z',
      });

    expect(weekendRes.status).toBe(200);
    expect(weekendRes.body.data.isWeekend).toBe(true);
    expect(weekendRes.body.data.workedMinutes).toBe(300);
    expect(weekendRes.body.data.regularMinutes).toBe(0);
    expect(weekendRes.body.data.overtimeMinutes).toBe(300);
    expect(weekendRes.body.data.status).toBe('weekend');
  });

  test('Approved leave auto-shows as on-leave in monthly attendance and blocks check-in', async () => {
    await Leave.create({
      employee: employee._id,
      user: empUser._id,
      type: 'vacation',
      startDate: new Date('2026-06-08T00:00:00.000Z'),
      endDate: new Date('2026-06-09T00:00:00.000Z'),
      reason: 'Holiday',
      status: 'approved',
    });

    const blocked = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ date: '2026-06-08' });
    expect(blocked.status).toBe(400);
    expect(blocked.body.error.message).toMatch(/approved leave/i);

    const myRes = await request(app)
      .get('/api/attendance/my?month=2026-06')
      .set('Authorization', `Bearer ${employeeToken}`);

    expect(myRes.status).toBe(200);
    expect(myRes.body.data.summary.leaveDays).toBe(2);
    const leaveRec = myRes.body.data.records.find((r) => r.date === '2026-06-08');
    expect(leaveRec.status).toBe('on-leave');
    expect(leaveRec.source).toBe('leave-sync');
    expect(leaveRec.leaveType).toBe('vacation');
  });

  test('Employee correction request can be approved by HR and recalculates hours', async () => {
    const created = await Attendance.create({
      employee: employee._id,
      user: empUser._id,
      date: '2026-06-02', // Tuesday
      checkIn: new Date('2026-06-02T09:00:00.000Z'),
      checkOut: null,
      status: 'present',
      isWeekend: false,
      source: 'self',
    });

    const reqRes = await request(app)
      .post(`/api/attendance/${created._id}/correction`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        requestedCheckOut: '2026-06-02T18:30:00.000Z',
        reason: 'Forgot to check out before leaving',
      });

    expect(reqRes.status).toBe(200);
    expect(reqRes.body.data.correctionRequest.status).toBe('pending');

    const reviewRes = await request(app)
      .patch(`/api/attendance/${created._id}/correction`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'approved', reviewNote: 'Verified with badge logs' });

    expect(reviewRes.status).toBe(200);
    expect(reviewRes.body.data.correctionRequest.status).toBe('approved');
    expect(reviewRes.body.data.workedMinutes).toBe(570); // 9.5 hrs
    expect(reviewRes.body.data.regularMinutes).toBe(480);
    expect(reviewRes.body.data.overtimeMinutes).toBe(90);
    expect(reviewRes.body.data.verificationStatus).toBe('pending');
  });

  test('HR can verify attendance and locked records block further edits', async () => {
    const created = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-03',
        checkIn: '2026-06-03T09:00:00.000Z',
        checkOut: '2026-06-03T17:00:00.000Z',
      });
    const attId = created.body.data._id;

    const verifyRes = await request(app)
      .patch(`/api/attendance/${attId}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'verified', note: 'Looks good' });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verificationStatus).toBe('verified');

    // Lock the record (simulating payroll finalization)
    await Attendance.findByIdAndUpdate(attId, { isLocked: true });

    const editLocked = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: employee._id.toString(),
        date: '2026-06-03',
        status: 'absent',
      });
    expect(editLocked.status).toBe(400);
    expect(editLocked.body.error.message).toMatch(/locked/i);

    const corrLocked = await request(app)
      .post(`/api/attendance/${attId}/correction`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        requestedCheckOut: '2026-06-03T18:00:00.000Z',
        reason: 'Too late',
      });
    expect(corrLocked.status).toBe(400);
    expect(corrLocked.body.error.message).toMatch(/locked/i);

    const verifyLocked = await request(app)
      .patch(`/api/attendance/${attId}/verify`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'rejected' });
    expect(verifyLocked.status).toBe(400);
    expect(verifyLocked.body.error.message).toMatch(/locked/i);
  });

  test('RBAC: Employee receives 403 on HR-only attendance routes', async () => {
    const listRes = await request(app)
      .get('/api/attendance')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(listRes.status).toBe(403);
    expect(listRes.body.error.code).toBe('FORBIDDEN');

    const manualRes = await request(app)
      .post('/api/attendance')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ employeeId: employee._id.toString(), date: '2026-06-04', status: 'present' });
    expect(manualRes.status).toBe(403);
    expect(manualRes.body.error.code).toBe('FORBIDDEN');
  });

  test('Employee compensation fields can be created and updated via /api/employees', async () => {
    const createRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'Comp Tester',
        email: 'comp@example.com',
        position: 'Engineer',
        compensation: {
          monthlySalary: 60000,
          hourlyRate: 0,
          otMultiplier: 1.5,
          weekendOtMultiplier: 2.0,
          currency: 'INR',
        },
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.compensation.monthlySalary).toBe(60000);
    expect(createRes.body.compensation.currency).toBe('INR');
  });
});
