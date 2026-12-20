import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Modal, Nav, Row, Spinner, Tab, Table } from 'react-bootstrap';

import MainCard from 'components/Card/MainCard';
import { AuthContext } from 'contexts/AuthContext';
import { listEmployees } from 'api/employees';
import {
  checkIn,
  checkOut,
  getMyAttendance,
  listAttendance,
  requestCorrection,
  reviewCorrection,
  upsertManualAttendance,
  verifyAttendance
} from 'api/attendance';
import { getMyOvertime, listOvertime, updateOvertimeStatus } from 'api/overtime';
import { getMyPayslips } from 'api/payroll';
import PayrollTab from './PayrollTab';

const currentMonthKey = () => new Date().toISOString().slice(0, 7);
const todayDateKey = () => new Date().toISOString().slice(0, 10);

const formatMinutes = (minutes) => {
  const total = Number(minutes) || 0;
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
};

const formatTime = (value) => {
  if (!value) return '-';
  return new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
};

const toDateTimeLocal = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatMoney = (amount, currency = 'INR') => {
  const value = Number(amount) || 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
};

const getStatusBadge = (status) => {
  switch (status) {
    case 'present':
      return <Badge bg="success">Present</Badge>;
    case 'half-day':
      return (
        <Badge bg="warning" text="dark">
          Half-Day
        </Badge>
      );
    case 'absent':
      return <Badge bg="danger">Absent</Badge>;
    case 'on-leave':
      return <Badge bg="info">On Leave</Badge>;
    case 'weekend':
      return <Badge bg="secondary">Weekend</Badge>;
    case 'holiday':
      return <Badge bg="dark">Holiday</Badge>;
    default:
      return (
        <Badge bg="light" text="dark">
          {status}
        </Badge>
      );
  }
};

const getVerifyBadge = (status) => {
  switch (status) {
    case 'verified':
      return <Badge bg="success">Verified</Badge>;
    case 'rejected':
      return <Badge bg="danger">Rejected</Badge>;
    default:
      return (
        <Badge bg="warning" text="dark">
          Pending
        </Badge>
      );
  }
};

export default function AttendanceManagement() {
  const { user, hasPermission } = useContext(AuthContext);
  const canSelfAtt = hasPermission('attendance.self');
  const canSelfOt = hasPermission('overtime.self');
  const canSelfPayroll = hasPermission('payroll.self');
  const canMyExtras = canSelfOt || canSelfPayroll;
  const canVerify = hasPermission('attendance.verify', 'attendance.manage');
  const canApproveOt = hasPermission('overtime.approve');
  const canPayroll = hasPermission('payroll.manage', 'payroll.finalize', 'payroll.export');
  const canReadEmployees = hasPermission('employees.read');

  const firstTab = canSelfAtt
    ? 'my-attendance'
    : canMyExtras
      ? 'my-ot-payslips'
      : canVerify
        ? 'hr-verify'
        : canApproveOt
          ? 'hr-ot'
          : 'hr-payroll';

  const [activeTab, setActiveTab] = useState(firstTab);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);

  const [notice, setNotice] = useState(null); // { variant, message }
  const notify = useCallback((variant, message) => {
    setNotice({ variant, message });
  }, []);

  // Employee attendance state
  const [myData, setMyData] = useState(null);
  const [loadingMy, setLoadingMy] = useState(true);
  const [punching, setPunching] = useState(false);
  const [punchNotes, setPunchNotes] = useState('');

  // Employee OT & payslips state
  const [myOt, setMyOt] = useState({ records: [], summary: {} });
  const [myPayslips, setMyPayslips] = useState([]);
  const [loadingMyExtras, setLoadingMyExtras] = useState(false);

  // HR / Admin states
  const [employees, setEmployees] = useState([]);
  const [hrAttendance, setHrAttendance] = useState([]);
  const [loadingHrAtt, setLoadingHrAtt] = useState(false);
  const [verifyFilter, setVerifyFilter] = useState('');
  const [corrFilter, setCorrFilter] = useState('');

  const [hrOvertime, setHrOvertime] = useState([]);
  const [loadingHrOt, setLoadingHrOt] = useState(false);
  const [otStatusFilter, setOtStatusFilter] = useState('ALL');

  // Correction Request Modal (Employee)
  const [corrTarget, setCorrTarget] = useState(null);
  const [corrForm, setCorrForm] = useState({ requestedCheckIn: '', requestedCheckOut: '', reason: '' });
  const [submittingCorr, setSubmittingCorr] = useState(false);
  const [corrError, setCorrError] = useState(null);

  // Manual Attendance Modal (HR/Admin)
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: '',
    date: todayDateKey(),
    checkIn: '',
    checkOut: '',
    status: 'present',
    notes: ''
  });
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState(null);

  // Review Correction Modal (HR/Admin)
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState(null);

  const loadMyData = useCallback(async () => {
    if (!canSelfAtt) {
      setLoadingMy(false);
      return;
    }
    setLoadingMy(true);
    try {
      const data = await getMyAttendance(selectedMonth);
      setMyData(data);
    } catch (err) {
      notify('danger', err.message || 'Failed to load your attendance');
    } finally {
      setLoadingMy(false);
    }
  }, [canSelfAtt, selectedMonth, notify]);

  const loadMyExtras = useCallback(async () => {
    if (!canMyExtras) {
      setLoadingMyExtras(false);
      return;
    }
    setLoadingMyExtras(true);
    try {
      const [otData, payslips] = await Promise.all([
        canSelfOt ? getMyOvertime(selectedMonth) : Promise.resolve({ records: [], summary: {} }),
        canSelfPayroll ? getMyPayslips() : Promise.resolve([])
      ]);
      setMyOt(otData || { records: [], summary: {} });
      setMyPayslips(payslips || []);
    } catch (err) {
      notify('danger', err.message || 'Failed to load overtime and payslips');
    } finally {
      setLoadingMyExtras(false);
    }
  }, [canMyExtras, canSelfOt, canSelfPayroll, selectedMonth, notify]);

  const loadHrAttendance = useCallback(async () => {
    if (!canVerify) return;
    setLoadingHrAtt(true);
    try {
      const params = { month: selectedMonth };
      if (verifyFilter) params.verificationStatus = verifyFilter;
      if (corrFilter) params.correctionStatus = corrFilter;
      const list = await listAttendance(params);
      setHrAttendance(list || []);
    } catch (err) {
      notify('danger', err.message || 'Failed to load attendance queue');
    } finally {
      setLoadingHrAtt(false);
    }
  }, [canVerify, selectedMonth, verifyFilter, corrFilter, notify]);

  const loadHrOvertime = useCallback(async () => {
    if (!canApproveOt) return;
    setLoadingHrOt(true);
    try {
      const params = { month: selectedMonth };
      if (otStatusFilter !== 'ALL') params.status = otStatusFilter;
      const list = await listOvertime(params);
      setHrOvertime(list || []);
    } catch (err) {
      notify('danger', err.message || 'Failed to load overtime records');
    } finally {
      setLoadingHrOt(false);
    }
  }, [canApproveOt, selectedMonth, otStatusFilter, notify]);

  useEffect(() => {
    loadMyData();
    loadMyExtras();
  }, [loadMyData, loadMyExtras]);

  useEffect(() => {
    if (canVerify) loadHrAttendance();
    if (canApproveOt) loadHrOvertime();
  }, [canVerify, canApproveOt, loadHrAttendance, loadHrOvertime]);

  useEffect(() => {
    if (!canVerify || !canReadEmployees) return;
    (async () => {
      try {
        const res = await listEmployees({ page: 1, limit: 100 });
        setEmployees(res.items || []);
      } catch {
        // non-fatal
      }
    })();
  }, [canVerify, canReadEmployees]);

  const todayRecord = useMemo(() => {
    const today = todayDateKey();
    return (myData?.records || []).find((r) => r.date === today) || null;
  }, [myData]);

  const pendingVerifyCount = useMemo(() => hrAttendance.filter((r) => r.verificationStatus === 'pending').length, [hrAttendance]);
  const pendingOtCount = useMemo(() => hrOvertime.filter((o) => o.status === 'pending').length, [hrOvertime]);

  const handleCheckIn = async () => {
    setPunching(true);
    try {
      await checkIn({ notes: punchNotes });
      setPunchNotes('');
      notify('success', 'Checked in successfully.');
      await loadMyData();
      if (canVerify) await loadHrAttendance();
    } catch (err) {
      notify('danger', err.message || 'Check-in failed');
    } finally {
      setPunching(false);
    }
  };

  const handleCheckOut = async () => {
    setPunching(true);
    try {
      await checkOut({ notes: punchNotes });
      setPunchNotes('');
      notify('success', 'Checked out successfully.');
      await loadMyData();
      if (canVerify) await loadHrAttendance();
    } catch (err) {
      notify('danger', err.message || 'Check-out failed');
    } finally {
      setPunching(false);
    }
  };

  const openCorrectionModal = (record) => {
    setCorrTarget(record);
    setCorrError(null);
    setCorrForm({
      requestedCheckIn: toDateTimeLocal(record.checkIn),
      requestedCheckOut: toDateTimeLocal(record.checkOut),
      reason: ''
    });
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    if (!corrTarget) return;
    setCorrError(null);
    setSubmittingCorr(true);
    try {
      const payload = { reason: corrForm.reason.trim() };
      if (corrForm.requestedCheckIn) payload.requestedCheckIn = new Date(corrForm.requestedCheckIn).toISOString();
      if (corrForm.requestedCheckOut) payload.requestedCheckOut = new Date(corrForm.requestedCheckOut).toISOString();
      await requestCorrection(corrTarget._id, payload);
      setCorrTarget(null);
      notify('success', 'Correction request submitted for HR review.');
      await loadMyData();
      if (canVerify) await loadHrAttendance();
    } catch (err) {
      setCorrError(err.message || 'Failed to submit correction request');
    } finally {
      setSubmittingCorr(false);
    }
  };

  const openManualModal = (record = null) => {
    setManualError(null);
    if (record) {
      setManualForm({
        employeeId: record.employee?._id || record.employee || '',
        date: record.date,
        checkIn: toDateTimeLocal(record.checkIn),
        checkOut: toDateTimeLocal(record.checkOut),
        status: record.status || 'present',
        notes: record.notes || ''
      });
    } else {
      setManualForm({
        employeeId: employees[0]?._id || '',
        date: todayDateKey(),
        checkIn: '',
        checkOut: '',
        status: 'present',
        notes: ''
      });
    }
    setShowManualModal(true);
  };

  const handleSaveManual = async (e) => {
    e.preventDefault();
    setManualError(null);
    setSavingManual(true);
    try {
      await upsertManualAttendance({
        employeeId: manualForm.employeeId,
        date: manualForm.date,
        checkIn: manualForm.checkIn ? new Date(manualForm.checkIn).toISOString() : undefined,
        checkOut: manualForm.checkOut ? new Date(manualForm.checkOut).toISOString() : undefined,
        status: manualForm.status,
        notes: manualForm.notes
      });
      setShowManualModal(false);
      notify('success', 'Attendance record saved.');
      await loadHrAttendance();
      await loadHrOvertime();
      await loadMyData();
    } catch (err) {
      setManualError(err.message || 'Failed to save attendance record');
    } finally {
      setSavingManual(false);
    }
  };

  const handleVerify = async (recordId, status) => {
    try {
      await verifyAttendance(recordId, status);
      notify('success', `Attendance marked as ${status}.`);
      await loadHrAttendance();
      await loadHrOvertime();
      await loadMyData();
      await loadMyExtras();
    } catch (err) {
      notify('danger', err.message || `Failed to mark attendance as ${status}`);
    }
  };

  const handleReviewCorrection = async (status) => {
    if (!reviewTarget) return;
    setReviewError(null);
    setReviewing(true);
    try {
      await reviewCorrection(reviewTarget._id, status, reviewNote);
      setReviewTarget(null);
      setReviewNote('');
      notify('success', `Correction request ${status}.`);
      await loadHrAttendance();
      await loadHrOvertime();
      await loadMyData();
    } catch (err) {
      setReviewError(err.message || `Failed to ${status} correction`);
    } finally {
      setReviewing(false);
    }
  };

  const handleOtDecision = async (otId, status) => {
    try {
      await updateOvertimeStatus(otId, status);
      notify('success', `Overtime request ${status}.`);
      await loadHrOvertime();
      await loadMyExtras();
    } catch (err) {
      notify('danger', err.message || `Failed to update overtime to ${status}`);
    }
  };

  const summary = myData?.summary || {};

  return (
    <Row>
      <Col sm={12}>
        {notice && (
          <Alert variant={notice.variant} dismissible onClose={() => setNotice(null)}>
            {notice.message}
          </Alert>
        )}

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
          <div>
            <h4 className="mb-0">Attendance, Overtime &amp; Payroll</h4>
            <small className="text-muted">Mark daily attendance, verify hours, approve OT, and run monthly payroll.</small>
          </div>
          <div style={{ minWidth: 180 }}>
            <Form.Control type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} aria-label="Select month" />
          </div>
        </div>

        <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
          <Nav variant="pills" className="mb-4">
            {canSelfAtt && (
              <Nav.Item>
                <Nav.Link eventKey="my-attendance" className="me-2">
                  My Attendance
                </Nav.Link>
              </Nav.Item>
            )}
            {canMyExtras && (
              <Nav.Item>
                <Nav.Link eventKey="my-ot-payslips" className="me-2">
                  My OT &amp; Payslips
                </Nav.Link>
              </Nav.Item>
            )}
            {canVerify && (
              <Nav.Item>
                <Nav.Link eventKey="hr-verify" className="me-2">
                  Verify Attendance{' '}
                  {pendingVerifyCount > 0 && (
                    <Badge bg="warning" text="dark" className="ms-1">
                      {pendingVerifyCount}
                    </Badge>
                  )}
                </Nav.Link>
              </Nav.Item>
            )}
            {canApproveOt && (
              <Nav.Item>
                <Nav.Link eventKey="hr-ot" className="me-2">
                  OT Approvals{' '}
                  {pendingOtCount > 0 && (
                    <Badge bg="danger" className="ms-1">
                      {pendingOtCount}
                    </Badge>
                  )}
                </Nav.Link>
              </Nav.Item>
            )}
            {canPayroll && (
              <Nav.Item>
                <Nav.Link eventKey="hr-payroll">Payroll</Nav.Link>
              </Nav.Item>
            )}
          </Nav>

          <Tab.Content>
            {/* TAB 1: My Attendance */}
            {canSelfAtt && (
              <Tab.Pane eventKey="my-attendance">
                <Card className="border-0 shadow-sm mb-4">
                  <Card.Body className="d-flex flex-wrap justify-content-between align-items-center gap-3 p-4">
                    <div>
                      <h5 className="mb-1">Today ({todayDateKey()})</h5>
                      {todayRecord ? (
                        <div className="text-muted">
                          Check-In: <strong>{formatTime(todayRecord.checkIn)}</strong> &nbsp;|&nbsp; Check-Out:{' '}
                          <strong>{formatTime(todayRecord.checkOut)}</strong> &nbsp;|&nbsp; Status: {getStatusBadge(todayRecord.status)}
                        </div>
                      ) : (
                        <div className="text-muted">You have not marked attendance today.</div>
                      )}
                    </div>
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <Form.Control
                        type="text"
                        size="sm"
                        placeholder="Optional note..."
                        value={punchNotes}
                        onChange={(e) => setPunchNotes(e.target.value)}
                        style={{ width: 200 }}
                      />
                      <Button
                        variant="primary"
                        onClick={handleCheckIn}
                        disabled={punching || !myData?.employee || Boolean(todayRecord?.checkIn) || todayRecord?.status === 'on-leave'}
                      >
                        {punching ? 'Working…' : 'Check In'}
                      </Button>
                      <Button
                        variant="outline-success"
                        onClick={handleCheckOut}
                        disabled={punching || !todayRecord?.checkIn || Boolean(todayRecord?.checkOut) || todayRecord?.isLocked}
                      >
                        Check Out
                      </Button>
                    </div>
                  </Card.Body>
                </Card>

                <Row className="g-3 mb-4">
                  <Col md={2} sm={4} xs={6}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted">Present</small>
                        <h4 className="mb-0 mt-1">{summary.presentDays ?? 0}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={2} sm={4} xs={6}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted">Half-Day</small>
                        <h4 className="mb-0 mt-1">{summary.halfDays ?? 0}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={2} sm={4} xs={6}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted">On Leave</small>
                        <h4 className="mb-0 mt-1 text-info">{summary.leaveDays ?? 0}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={3} sm={6} xs={6}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted">Regular Hours</small>
                        <h4 className="mb-0 mt-1">{formatMinutes(summary.totalRegularMinutes)}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={3} sm={6} xs={12}>
                    <Card className="border-0 shadow-sm h-100">
                      <Card.Body className="p-3">
                        <small className="text-muted">Overtime Hours</small>
                        <h4 className="mb-0 mt-1 text-primary">{formatMinutes(summary.totalOvertimeMinutes)}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>

                <MainCard title={`Attendance Log — ${selectedMonth}`} isOption={false}>
                  {loadingMy ? (
                    <div className="text-center py-5">
                      <Spinner animation="border" role="status" aria-label="Loading attendance" />
                    </div>
                  ) : !myData?.employee ? (
                    <Alert variant="info" className="mb-0">
                      No employee profile is linked to your account email ({user?.email}). Ask HR to create an employee profile with the
                      same email.
                    </Alert>
                  ) : myData.records.length === 0 ? (
                    <p className="text-muted text-center py-4 mb-0">No attendance or leave records for {selectedMonth}.</p>
                  ) : (
                    <Table responsive hover className="align-middle">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Check-In</th>
                          <th>Check-Out</th>
                          <th>Regular</th>
                          <th>OT</th>
                          <th>Status</th>
                          <th>Verification</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myData.records.map((rec) => (
                          <tr key={rec._id || `${rec.date}-${rec.source}`}>
                            <td>
                              <div className="fw-semibold">{rec.date}</div>
                              {rec.isHoliday && (
                                <Badge bg="dark" className="me-1">
                                  Holiday
                                </Badge>
                              )}
                              {rec.isWeekend && <Badge bg="secondary">Weekend</Badge>}
                              {rec.isLocked && (
                                <Badge bg="dark" className="ms-1">
                                  Locked
                                </Badge>
                              )}
                            </td>
                            <td>{formatTime(rec.checkIn)}</td>
                            <td>{formatTime(rec.checkOut)}</td>
                            <td>{formatMinutes(rec.regularMinutes)}</td>
                            <td>{formatMinutes(rec.overtimeMinutes)}</td>
                            <td>
                              {getStatusBadge(rec.status)}
                              {rec.leaveType && <small className="d-block text-muted text-capitalize">{rec.leaveType}</small>}
                              {rec.holidayName && <small className="d-block text-muted">{rec.holidayName}</small>}
                            </td>
                            <td>
                              {rec.isVirtual ? <Badge bg="info">Auto-Synced</Badge> : getVerifyBadge(rec.verificationStatus)}
                              {rec.correctionRequest?.status && (
                                <small className="d-block text-muted">Correction: {rec.correctionRequest.status}</small>
                              )}
                            </td>
                            <td>
                              {!rec.isVirtual && !rec.isLocked ? (
                                <Button size="sm" variant="outline-secondary" onClick={() => openCorrectionModal(rec)}>
                                  Request Correction
                                </Button>
                              ) : (
                                <span className="text-muted small">-</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* TAB 2: My OT & Payslips */}
            {canMyExtras && (
              <Tab.Pane eventKey="my-ot-payslips">
                <MainCard title={`My Overtime — ${selectedMonth}`} isOption={false}>
                  {loadingMyExtras ? (
                    <div className="text-center py-4">
                      <Spinner animation="border" role="status" />
                    </div>
                  ) : (
                    <>
                      <Row className="g-3 mb-3">
                        <Col sm={4}>
                          <Card className="border-0 bg-light">
                            <Card.Body className="p-3">
                              <small className="text-muted">Pending OT Hrs</small>
                              <h5 className="mb-0 mt-1">{myOt.summary?.pendingHours ?? 0}</h5>
                            </Card.Body>
                          </Card>
                        </Col>
                        <Col sm={4}>
                          <Card className="border-0 bg-success bg-opacity-10">
                            <Card.Body className="p-3">
                              <small className="text-success fw-semibold">Approved OT Hrs</small>
                              <h5 className="mb-0 mt-1 text-success">{myOt.summary?.approvedHours ?? 0}</h5>
                            </Card.Body>
                          </Card>
                        </Col>
                        <Col sm={4}>
                          <Card className="border-0 bg-light">
                            <Card.Body className="p-3">
                              <small className="text-muted">Rejected OT Hrs</small>
                              <h5 className="mb-0 mt-1">{myOt.summary?.rejectedHours ?? 0}</h5>
                            </Card.Body>
                          </Card>
                        </Col>
                      </Row>
                      {myOt.records.length === 0 ? (
                        <p className="text-muted mb-0">No overtime records for {selectedMonth}.</p>
                      ) : (
                        <Table responsive hover className="align-middle mb-0">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Type</th>
                              <th>OT Hours</th>
                              <th>Multiplier</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {myOt.records.map((ot) => (
                              <tr key={ot._id}>
                                <td>{ot.date}</td>
                                <td>{ot.isHoliday ? 'Holiday' : ot.isWeekend ? 'Weekend' : 'Weekday'}</td>
                                <td>{ot.overtimeHours} hrs</td>
                                <td>{ot.rateMultiplier}x</td>
                                <td>
                                  <Badge
                                    bg={ot.status === 'approved' ? 'success' : ot.status === 'rejected' ? 'danger' : 'warning'}
                                    text={ot.status === 'pending' ? 'dark' : undefined}
                                  >
                                    {ot.status}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      )}
                    </>
                  )}
                </MainCard>

                <MainCard title="My Finalized Payslips" isOption={false}>
                  {myPayslips.length === 0 ? (
                    <p className="text-muted mb-0">No finalized payslips available yet.</p>
                  ) : (
                    <Table responsive hover className="align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Month</th>
                          <th>Payable Days</th>
                          <th>Regular Hrs</th>
                          <th>OT Hrs</th>
                          <th>Base Pay</th>
                          <th>OT Pay</th>
                          <th>Bonus</th>
                          <th>Deductions</th>
                          <th>Net Pay</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myPayslips.map((slip) => (
                          <tr key={slip._id}>
                            <td className="fw-semibold">{slip.month}</td>
                            <td>
                              {slip.payableDays} / {slip.workingDaysInMonth}
                            </td>
                            <td>{slip.regularHours}</td>
                            <td>{slip.weekdayOtHours + slip.weekendOtHours}</td>
                            <td>{formatMoney(slip.basePay, slip.currency)}</td>
                            <td>{formatMoney(slip.otPay, slip.currency)}</td>
                            <td>{formatMoney(slip.bonus, slip.currency)}</td>
                            <td>{formatMoney(slip.deductions, slip.currency)}</td>
                            <td className="fw-bold text-success">{formatMoney(slip.netPay, slip.currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* TAB 3: HR Verify Attendance */}
            {canVerify && (
              <Tab.Pane eventKey="hr-verify">
                <MainCard title={`Attendance Verification — ${selectedMonth}`} isOption={false}>
                  <Row className="g-2 mb-3 align-items-center">
                    <Col md={3} sm={6}>
                      <Form.Select size="sm" value={verifyFilter} onChange={(e) => setVerifyFilter(e.target.value)}>
                        <option value="">All Verification States</option>
                        <option value="pending">Pending</option>
                        <option value="verified">Verified</option>
                        <option value="rejected">Rejected</option>
                      </Form.Select>
                    </Col>
                    <Col md={3} sm={6}>
                      <Form.Select size="sm" value={corrFilter} onChange={(e) => setCorrFilter(e.target.value)}>
                        <option value="">All Corrections</option>
                        <option value="pending">Pending Correction</option>
                        <option value="approved">Approved Correction</option>
                        <option value="rejected">Rejected Correction</option>
                      </Form.Select>
                    </Col>
                    <Col md={6} className="text-md-end">
                      <Button variant="primary" size="sm" onClick={() => openManualModal()}>
                        + Add / Edit Entry
                      </Button>
                    </Col>
                  </Row>

                  {loadingHrAtt ? (
                    <div className="text-center py-5">
                      <Spinner animation="border" role="status" />
                    </div>
                  ) : hrAttendance.length === 0 ? (
                    <p className="text-muted text-center py-4 mb-0">No attendance records match the current filters.</p>
                  ) : (
                    <Table responsive hover className="align-middle">
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Date</th>
                          <th>In / Out</th>
                          <th>Reg / OT</th>
                          <th>Status</th>
                          <th>Verification</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hrAttendance.map((rec) => (
                          <tr key={rec._id}>
                            <td>
                              <div className="fw-semibold">{rec.employee?.name || 'Unknown'}</div>
                              <small className="text-muted">{rec.employee?.email || ''}</small>
                            </td>
                            <td>
                              <div>{rec.date}</div>
                              {rec.isWeekend && <Badge bg="secondary">Weekend</Badge>}
                              {rec.isLocked && (
                                <Badge bg="dark" className="ms-1">
                                  Locked
                                </Badge>
                              )}
                            </td>
                            <td>
                              {formatTime(rec.checkIn)} / {formatTime(rec.checkOut)}
                            </td>
                            <td>
                              {formatMinutes(rec.regularMinutes)} /{' '}
                              <span className={rec.overtimeMinutes > 0 ? 'text-primary fw-semibold' : ''}>
                                {formatMinutes(rec.overtimeMinutes)}
                              </span>
                            </td>
                            <td>{getStatusBadge(rec.status)}</td>
                            <td>
                              {getVerifyBadge(rec.verificationStatus)}
                              {rec.correctionRequest?.status === 'pending' && (
                                <div className="mt-1">
                                  <Badge bg="info">Correction Pending</Badge>
                                </div>
                              )}
                            </td>
                            <td>
                              {rec.isLocked ? (
                                <span className="text-muted small">Locked</span>
                              ) : (
                                <div className="d-flex flex-wrap gap-1">
                                  <Button size="sm" variant="success" onClick={() => handleVerify(rec._id, 'verified')}>
                                    Verify
                                  </Button>
                                  <Button size="sm" variant="outline-danger" onClick={() => handleVerify(rec._id, 'rejected')}>
                                    Reject
                                  </Button>
                                  <Button size="sm" variant="outline-secondary" onClick={() => openManualModal(rec)}>
                                    Edit
                                  </Button>
                                  {rec.correctionRequest?.status === 'pending' && (
                                    <Button
                                      size="sm"
                                      variant="outline-info"
                                      onClick={() => {
                                        setReviewTarget(rec);
                                        setReviewNote('');
                                        setReviewError(null);
                                      }}
                                    >
                                      Review
                                    </Button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* TAB 4: HR OT Approvals */}
            {canApproveOt && (
              <Tab.Pane eventKey="hr-ot">
                <MainCard title={`Overtime Approvals — ${selectedMonth}`} isOption={false}>
                  <div className="btn-group mb-3" role="group">
                    {['ALL', 'pending', 'approved', 'rejected'].map((st) => (
                      <Button
                        key={st}
                        size="sm"
                        variant={otStatusFilter === st ? 'primary' : 'outline-secondary'}
                        onClick={() => setOtStatusFilter(st)}
                        className="text-uppercase"
                      >
                        {st}
                      </Button>
                    ))}
                  </div>

                  {loadingHrOt ? (
                    <div className="text-center py-5">
                      <Spinner animation="border" role="status" />
                    </div>
                  ) : hrOvertime.length === 0 ? (
                    <p className="text-muted text-center py-4 mb-0">No overtime records for {selectedMonth}.</p>
                  ) : (
                    <Table responsive hover className="align-middle">
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Date</th>
                          <th>Day Type</th>
                          <th>OT Hours</th>
                          <th>Rate Multiplier</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {hrOvertime.map((ot) => (
                          <tr key={ot._id}>
                            <td>
                              <div className="fw-semibold">{ot.employee?.name || 'Unknown'}</div>
                              <small className="text-muted">{ot.employee?.email || ''}</small>
                            </td>
                            <td>
                              {ot.date}{' '}
                              {ot.isLocked && (
                                <Badge bg="dark" className="ms-1">
                                  Locked
                                </Badge>
                              )}
                            </td>
                            <td>{ot.isHoliday ? 'Holiday' : ot.isWeekend ? 'Weekend' : 'Weekday'}</td>
                            <td className="fw-semibold">{ot.overtimeHours} hrs</td>
                            <td>{ot.rateMultiplier}x</td>
                            <td>
                              <Badge
                                bg={ot.status === 'approved' ? 'success' : ot.status === 'rejected' ? 'danger' : 'warning'}
                                text={ot.status === 'pending' ? 'dark' : undefined}
                              >
                                {ot.status}
                              </Badge>
                            </td>
                            <td>
                              {ot.isLocked ? (
                                <span className="text-muted small">Locked</span>
                              ) : (
                                <div className="d-flex gap-1">
                                  <Button
                                    size="sm"
                                    variant="success"
                                    disabled={ot.status === 'approved'}
                                    onClick={() => handleOtDecision(ot._id, 'approved')}
                                  >
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline-danger"
                                    disabled={ot.status === 'rejected'}
                                    onClick={() => handleOtDecision(ot._id, 'rejected')}
                                  >
                                    Reject
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* TAB 5: HR Payroll */}
            {canPayroll && (
              <Tab.Pane eventKey="hr-payroll">
                <PayrollTab selectedMonth={selectedMonth} onMonthChange={setSelectedMonth} onNotify={notify} />
              </Tab.Pane>
            )}
          </Tab.Content>
        </Tab.Container>
      </Col>

      {/* REQUEST CORRECTION MODAL (Employee) */}
      <Modal
        show={Boolean(corrTarget)}
        onHide={() => {
          if (!submittingCorr) {
            setCorrTarget(null);
            setCorrError(null);
          }
        }}
        centered
      >
        <Form onSubmit={handleSubmitCorrection}>
          <Modal.Header closeButton={!submittingCorr}>
            <Modal.Title>Request Correction — {corrTarget?.date}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {corrError && <Alert variant="danger">{corrError}</Alert>}
            <Form.Group className="mb-3" controlId="corr-checkin">
              <Form.Label>Requested Check-In</Form.Label>
              <Form.Control
                type="datetime-local"
                value={corrForm.requestedCheckIn}
                onChange={(e) => setCorrForm({ ...corrForm, requestedCheckIn: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="corr-checkout">
              <Form.Label>Requested Check-Out</Form.Label>
              <Form.Control
                type="datetime-local"
                value={corrForm.requestedCheckOut}
                onChange={(e) => setCorrForm({ ...corrForm, requestedCheckOut: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-0" controlId="corr-reason">
              <Form.Label>Reason</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                required
                maxLength={500}
                value={corrForm.reason}
                onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })}
                placeholder="Explain the missed check-in or check-out..."
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => {
                setCorrTarget(null);
                setCorrError(null);
              }}
              disabled={submittingCorr}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submittingCorr}>
              {submittingCorr ? 'Submitting…' : 'Submit Request'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* MANUAL ENTRY / EDIT MODAL (HR/Admin) */}
      <Modal
        show={showManualModal}
        onHide={() => {
          if (!savingManual) {
            setShowManualModal(false);
            setManualError(null);
          }
        }}
        centered
      >
        <Form onSubmit={handleSaveManual}>
          <Modal.Header closeButton={!savingManual}>
            <Modal.Title>Manual Attendance Entry</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {manualError && <Alert variant="danger">{manualError}</Alert>}
            <Form.Group className="mb-3" controlId="manual-emp">
              <Form.Label>Employee</Form.Label>
              <Form.Select
                required
                value={manualForm.employeeId}
                onChange={(e) => setManualForm({ ...manualForm, employeeId: e.target.value })}
              >
                <option value="">Select employee...</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.email})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="manual-date">
                  <Form.Label>Date</Form.Label>
                  <Form.Control
                    type="date"
                    required
                    value={manualForm.date}
                    onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="manual-status">
                  <Form.Label>Status</Form.Label>
                  <Form.Select value={manualForm.status} onChange={(e) => setManualForm({ ...manualForm, status: e.target.value })}>
                    <option value="present">Present</option>
                    <option value="half-day">Half-Day</option>
                    <option value="absent">Absent</option>
                    <option value="on-leave">On Leave</option>
                    <option value="weekend">Weekend</option>
                    <option value="holiday">Holiday</option>
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="manual-in">
                  <Form.Label>Check-In</Form.Label>
                  <Form.Control
                    type="datetime-local"
                    value={manualForm.checkIn}
                    onChange={(e) => setManualForm({ ...manualForm, checkIn: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="manual-out">
                  <Form.Label>Check-Out</Form.Label>
                  <Form.Control
                    type="datetime-local"
                    value={manualForm.checkOut}
                    onChange={(e) => setManualForm({ ...manualForm, checkOut: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-0" controlId="manual-notes">
              <Form.Label>Notes</Form.Label>
              <Form.Control
                type="text"
                maxLength={500}
                value={manualForm.notes}
                onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => {
                setShowManualModal(false);
                setManualError(null);
              }}
              disabled={savingManual}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={savingManual}>
              {savingManual ? 'Saving…' : 'Save Entry'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* REVIEW CORRECTION MODAL (HR/Admin) */}
      <Modal
        show={Boolean(reviewTarget)}
        onHide={() => {
          if (!reviewing) {
            setReviewTarget(null);
            setReviewError(null);
          }
        }}
        centered
      >
        <Modal.Header closeButton={!reviewing}>
          <Modal.Title>Review Correction — {reviewTarget?.employee?.name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {reviewError && <Alert variant="danger">{reviewError}</Alert>}
          {reviewTarget && (
            <>
              <p className="mb-2">
                <strong>Date:</strong> {reviewTarget.date}
              </p>
              <p className="mb-2">
                <strong>Requested In:</strong> {formatTime(reviewTarget.correctionRequest?.requestedCheckIn)} &nbsp;|&nbsp;{' '}
                <strong>Requested Out:</strong> {formatTime(reviewTarget.correctionRequest?.requestedCheckOut)}
              </p>
              <p className="mb-3">
                <strong>Reason:</strong> {reviewTarget.correctionRequest?.reason}
              </p>
              <Form.Group controlId="review-note">
                <Form.Label>Review Note</Form.Label>
                <Form.Control as="textarea" rows={2} maxLength={500} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} />
              </Form.Group>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-danger" onClick={() => handleReviewCorrection('rejected')} disabled={reviewing}>
            Reject
          </Button>
          <Button variant="success" onClick={() => handleReviewCorrection('approved')} disabled={reviewing}>
            {reviewing ? 'Saving…' : 'Approve'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Row>
  );
}
