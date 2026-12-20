import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Modal, Nav, Row, Spinner, Tab, Table } from 'react-bootstrap';

import MainCard from 'components/Card/MainCard';
import { AuthContext } from 'contexts/AuthContext';
import { listEmployees } from 'api/employees';
import {
  adjustLeaveBalance,
  cancelLeave,
  getAllLeaves,
  getBalanceHistory,
  getEmployeeBalances,
  getMyBalances,
  getMyLeaves,
  grantAnnualQuota,
  requestLeave,
  updateLeaveStatus
} from 'api/leaves';

const getStatusBadge = (status) => {
  switch (status) {
    case 'approved':
      return <Badge bg="success">Approved</Badge>;
    case 'pending':
      return (
        <Badge bg="warning" text="dark">
          Pending
        </Badge>
      );
    case 'rejected':
      return <Badge bg="danger">Rejected</Badge>;
    case 'cancelled':
      return <Badge bg="secondary">Cancelled</Badge>;
    default:
      return (
        <Badge bg="light" text="dark">
          {status}
        </Badge>
      );
  }
};

const formatDate = (dateString) => {
  if (!dateString) return '-';
  return new Date(dateString).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

const calculateDays = (start, end) => {
  if (!start || !end) return 0;
  const s = new Date(start);
  const e = new Date(end);
  if (e < s) return 0;
  return Math.ceil(Math.abs(e - s) / (1000 * 60 * 60 * 24)) + 1;
};

export default function LeaveManagement() {
  const { hasPermission } = useContext(AuthContext);
  const canRequest = hasPermission('leaves.request');
  const canApprove = hasPermission('leaves.approve');
  const canManageBalances = hasPermission('leaves.balance.manage');
  const canReadEmployees = hasPermission('employees.read');

  const firstTab = canRequest ? 'my-leaves' : canApprove ? 'all-approvals' : 'manage-balances';
  const [activeTab, setActiveTab] = useState(firstTab);

  // Dynamic leave types + employee data states
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [myLeaves, setMyLeaves] = useState([]);
  const [balances, setBalances] = useState({});
  const [loadingMy, setLoadingMy] = useState(true);

  // Approver data states
  const [allLeaves, setAllLeaves] = useState([]);
  const [loadingAll, setLoadingAll] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // HR balance management states
  const [employees, setEmployees] = useState([]);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [empBalanceData, setEmpBalanceData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingBalances, setLoadingBalances] = useState(false);

  // Adjust balance modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [adjustForm, setAdjustForm] = useState({ leaveTypeCode: '', action: 'add', amount: '1', reason: '' });
  const [adjustError, setAdjustError] = useState(null);
  const [adjusting, setAdjusting] = useState(false);

  // Grant quota modal
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [grantForm, setGrantForm] = useState({ scope: 'selected', leaveTypeCode: '', mode: 'add', reason: 'Annual quota granted' });
  const [grantError, setGrantError] = useState(null);
  const [granting, setGranting] = useState(false);

  // Common UI states
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Request Modal state
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestForm, setRequestForm] = useState({ type: '', startDate: '', endDate: '', reason: '' });
  const [requestError, setRequestError] = useState(null);

  // Cancel Modal state
  const [pendingCancel, setPendingCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);

  // Status Action Modal (Approve / Reject)
  const [statusAction, setStatusAction] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState(null);

  const labelByCode = useMemo(() => {
    const map = {};
    for (const lt of leaveTypes) map[lt.code] = lt.label;
    return map;
  }, [leaveTypes]);

  const loadMyData = useCallback(async () => {
    if (!canRequest) {
      setLoadingMy(false);
      return;
    }
    setLoadingMy(true);
    try {
      const [leavesData, balanceData] = await Promise.all([getMyLeaves(), getMyBalances()]);
      setMyLeaves(leavesData || []);
      const dynamicTypes = balanceData?.leaveTypes || [];
      setLeaveTypes(dynamicTypes);
      setBalances(balanceData?.leaveBalances || {});
      setRequestForm((prev) => ({
        ...prev,
        type: prev.type && dynamicTypes.some((t) => t.code === prev.type) ? prev.type : dynamicTypes[0]?.code || ''
      }));
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load your leave information');
    } finally {
      setLoadingMy(false);
    }
  }, [canRequest]);

  const loadAllData = useCallback(async () => {
    if (!canApprove) return;
    setLoadingAll(true);
    try {
      const list = await getAllLeaves();
      setAllLeaves(list || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load all leave requests');
    } finally {
      setLoadingAll(false);
    }
  }, [canApprove]);

  const loadEmployeeBalancePanel = useCallback(
    async (empId) => {
      if (!canManageBalances || !empId) return;
      setLoadingBalances(true);
      try {
        const [bal, hist] = await Promise.all([getEmployeeBalances(empId), getBalanceHistory({ employeeId: empId, limit: 50 })]);
        setEmpBalanceData(bal);
        setHistory(hist || []);
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load employee balances');
      } finally {
        setLoadingBalances(false);
      }
    },
    [canManageBalances]
  );

  useEffect(() => {
    loadMyData();
    if (canApprove) loadAllData();
  }, [loadMyData, loadAllData, canApprove]);

  useEffect(() => {
    if (!canManageBalances || !canReadEmployees) return;
    (async () => {
      try {
        const res = await listEmployees({ page: 1, limit: 100 });
        const list = res.items || [];
        setEmployees(list);
        if (list.length > 0 && !selectedEmpId) {
          setSelectedEmpId(list[0]._id);
        }
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load employees');
      }
    })();
  }, [canManageBalances, canReadEmployees, selectedEmpId]);

  useEffect(() => {
    if (canManageBalances && selectedEmpId) {
      loadEmployeeBalancePanel(selectedEmpId);
    }
  }, [canManageBalances, selectedEmpId, loadEmployeeBalancePanel]);

  const requestedDays = useMemo(
    () => calculateDays(requestForm.startDate, requestForm.endDate),
    [requestForm.startDate, requestForm.endDate]
  );
  const availableBalanceForType = balances[requestForm.type] ?? 0;
  const isOverBalance = requestedDays > availableBalanceForType;

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    setRequestError(null);
    if (!requestForm.type) {
      setRequestError('Please select a leave type.');
      return;
    }
    if (!requestForm.startDate || !requestForm.endDate) {
      setRequestError('Please select both start date and end date.');
      return;
    }
    if (requestedDays <= 0) {
      setRequestError('End date must be on or after start date.');
      return;
    }
    if (isOverBalance) {
      setRequestError(
        `You requested ${requestedDays} days, but only have ${availableBalanceForType} days available for ${labelByCode[requestForm.type] || requestForm.type}.`
      );
      return;
    }
    if (!requestForm.reason.trim()) {
      setRequestError('Please provide a reason for the leave request.');
      return;
    }

    setSubmittingRequest(true);
    try {
      await requestLeave({
        type: requestForm.type,
        startDate: requestForm.startDate,
        endDate: requestForm.endDate,
        reason: requestForm.reason.trim()
      });
      setShowRequestModal(false);
      setRequestForm((prev) => ({ ...prev, startDate: '', endDate: '', reason: '' }));
      setSuccessMsg('Leave request submitted successfully.');
      await loadMyData();
      if (canApprove) await loadAllData();
    } catch (err) {
      setRequestError(err.message || 'Failed to submit leave request');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!pendingCancel) return;
    setCancelError(null);
    setCancelling(true);
    try {
      await cancelLeave(pendingCancel._id);
      setPendingCancel(null);
      setSuccessMsg('Leave request has been cancelled.');
      await loadMyData();
      if (canApprove) await loadAllData();
      if (canManageBalances && selectedEmpId) await loadEmployeeBalancePanel(selectedEmpId);
    } catch (err) {
      setCancelError(err.message || 'Failed to cancel leave request');
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmStatus = async () => {
    if (!statusAction) return;
    setStatusError(null);
    setUpdatingStatus(true);
    try {
      await updateLeaveStatus(statusAction.leave._id, statusAction.status);
      setStatusAction(null);
      setSuccessMsg(`Leave request has been ${statusAction.status}.`);
      await loadAllData();
      await loadMyData();
      if (canManageBalances && selectedEmpId) await loadEmployeeBalancePanel(selectedEmpId);
    } catch (err) {
      setStatusError(err.message || `Failed to update leave to ${statusAction.status}`);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const openAdjustModal = (code = '') => {
    setAdjustError(null);
    const defaultCode = code || empBalanceData?.leaveTypes?.[0]?.code || leaveTypes[0]?.code || '';
    setAdjustForm({ leaveTypeCode: defaultCode, action: 'add', amount: '1', reason: '' });
    setShowAdjustModal(true);
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEmpId) return;
    setAdjustError(null);
    setAdjusting(true);
    try {
      await adjustLeaveBalance({
        employeeId: selectedEmpId,
        leaveTypeCode: adjustForm.leaveTypeCode,
        action: adjustForm.action,
        amount: Number(adjustForm.amount),
        reason: adjustForm.reason.trim()
      });
      setShowAdjustModal(false);
      setSuccessMsg('Employee leave balance updated.');
      await loadEmployeeBalancePanel(selectedEmpId);
      await loadMyData();
    } catch (err) {
      setAdjustError(err.message || 'Failed to adjust leave balance');
    } finally {
      setAdjusting(false);
    }
  };

  const handleGrantQuota = async (e) => {
    e.preventDefault();
    setGrantError(null);
    setGranting(true);
    try {
      const payload = {
        mode: grantForm.mode,
        reason: grantForm.reason.trim() || 'Annual quota granted'
      };
      if (grantForm.scope === 'selected' && selectedEmpId) payload.employeeId = selectedEmpId;
      if (grantForm.leaveTypeCode) payload.leaveTypeCode = grantForm.leaveTypeCode;
      const result = await grantAnnualQuota(payload);
      setShowGrantModal(false);
      setSuccessMsg(`Granted quota across ${result.employeesUpdated} employee(s) (${result.adjustmentsCreated} adjustment(s)).`);
      if (selectedEmpId) await loadEmployeeBalancePanel(selectedEmpId);
      await loadMyData();
    } catch (err) {
      setGrantError(err.message || 'Failed to grant annual quota');
    } finally {
      setGranting(false);
    }
  };

  const pendingCount = useMemo(() => allLeaves.filter((l) => l.status === 'pending').length, [allLeaves]);
  const approvedCount = useMemo(() => allLeaves.filter((l) => l.status === 'approved').length, [allLeaves]);
  const rejectedCount = useMemo(() => allLeaves.filter((l) => l.status === 'rejected').length, [allLeaves]);

  const filteredAllLeaves = useMemo(() => {
    return allLeaves.filter((l) => {
      const matchStatus = statusFilter === 'ALL' || l.status.toLowerCase() === statusFilter.toLowerCase();
      const empName = l.employee?.name || l.user?.name || '';
      const empEmail = l.employee?.email || l.user?.email || '';
      const matchSearch =
        searchQuery === '' ||
        empName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        empEmail.toLowerCase().includes(searchQuery.toLowerCase());
      return matchStatus && matchSearch;
    });
  }, [allLeaves, statusFilter, searchQuery]);

  return (
    <Row>
      <Col sm={12}>
        {errorMsg && (
          <Alert variant="danger" dismissible onClose={() => setErrorMsg(null)}>
            {errorMsg}
          </Alert>
        )}
        {successMsg && (
          <Alert variant="success" dismissible onClose={() => setSuccessMsg(null)}>
            {successMsg}
          </Alert>
        )}

        <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
          {(canRequest || canApprove || canManageBalances) && (
            <Nav variant="pills" className="mb-4">
              {canRequest && (
                <Nav.Item>
                  <Nav.Link eventKey="my-leaves" className="me-2">
                    My Leaves &amp; Balance
                  </Nav.Link>
                </Nav.Item>
              )}
              {canApprove && (
                <Nav.Item>
                  <Nav.Link eventKey="all-approvals" className="me-2">
                    Leave Approvals{' '}
                    {pendingCount > 0 && (
                      <Badge bg="danger" className="ms-1">
                        {pendingCount}
                      </Badge>
                    )}
                  </Nav.Link>
                </Nav.Item>
              )}
              {canManageBalances && (
                <Nav.Item>
                  <Nav.Link eventKey="manage-balances">Employee Balances</Nav.Link>
                </Nav.Item>
              )}
            </Nav>
          )}

          <Tab.Content>
            {/* TAB 1: My Leaves & Balance */}
            {canRequest && (
              <Tab.Pane eventKey="my-leaves">
                <Row className="mb-4 g-3">
                  {leaveTypes.map((t) => (
                    <Col md={4} sm={6} key={t.code}>
                      <Card className="h-100 shadow-sm border-0">
                        <Card.Body className="d-flex align-items-center justify-content-between p-4">
                          <div>
                            <h6 className="text-muted text-uppercase mb-2" style={{ fontSize: '0.8rem', letterSpacing: '1px' }}>
                              {t.label}{' '}
                              {!t.isPaid && (
                                <Badge bg="secondary" className="ms-1">
                                  Unpaid
                                </Badge>
                              )}
                            </h6>
                            <h2 className="mb-0 text-dark fw-bold">
                              {balances[t.code] ?? 0} <span className="fs-6 fw-normal text-muted">days left</span>
                            </h2>
                          </div>
                          <Badge
                            bg={t.color || 'primary'}
                            className="p-3 fs-5 rounded-circle d-flex align-items-center justify-content-center"
                            style={{ width: 48, height: 48 }}
                          >
                            {t.label.charAt(0)}
                          </Badge>
                        </Card.Body>
                      </Card>
                    </Col>
                  ))}
                </Row>

                <MainCard title="My Leave History" isOption={false}>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <p className="text-muted mb-0">Review your past and upcoming leave applications.</p>
                    <Button variant="primary" onClick={() => setShowRequestModal(true)} disabled={leaveTypes.length === 0}>
                      + Request Leave
                    </Button>
                  </div>

                  {loadingMy ? (
                    <div className="text-center py-5">
                      <Spinner animation="border" role="status" aria-label="Loading leaves" />
                    </div>
                  ) : myLeaves.length === 0 ? (
                    <div className="text-center py-5">
                      <p className="text-muted mb-3">You have not requested any leaves yet.</p>
                      <Button variant="outline-primary" onClick={() => setShowRequestModal(true)} disabled={leaveTypes.length === 0}>
                        Apply for Leave
                      </Button>
                    </div>
                  ) : (
                    <Table responsive hover className="align-middle">
                      <thead>
                        <tr>
                          <th>Type</th>
                          <th>Dates</th>
                          <th>Days</th>
                          <th>Reason</th>
                          <th>Status</th>
                          <th>Applied On</th>
                          <th style={{ width: 120 }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myLeaves.map((leave) => {
                          const days = calculateDays(leave.startDate, leave.endDate);
                          const canCancel = ['pending', 'approved'].includes(leave.status);
                          return (
                            <tr key={leave._id}>
                              <td className="fw-semibold">{labelByCode[leave.type] || leave.type}</td>
                              <td>
                                {formatDate(leave.startDate)} &rarr; {formatDate(leave.endDate)}
                              </td>
                              <td>
                                {days} day{days > 1 ? 's' : ''}
                              </td>
                              <td style={{ maxWidth: 220 }} className="text-truncate" title={leave.reason}>
                                {leave.reason || '-'}
                              </td>
                              <td>{getStatusBadge(leave.status)}</td>
                              <td>{formatDate(leave.createdAt)}</td>
                              <td>
                                {canCancel ? (
                                  <Button variant="outline-danger" size="sm" onClick={() => setPendingCancel(leave)}>
                                    Cancel
                                  </Button>
                                ) : (
                                  <span className="text-muted small">-</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* TAB 2: Leave Approvals */}
            {canApprove && (
              <Tab.Pane eventKey="all-approvals">
                <Row className="mb-4">
                  <Col md={3} sm={6} className="mb-3">
                    <Card className="border-0 shadow-sm">
                      <Card.Body className="p-3">
                        <small className="text-muted">Total Requests</small>
                        <h4 className="mt-1 mb-0">{allLeaves.length}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={3} sm={6} className="mb-3">
                    <Card className="border-0 shadow-sm bg-warning bg-opacity-10 border-warning">
                      <Card.Body className="p-3">
                        <small className="text-warning-emphasis fw-semibold">Pending Approval</small>
                        <h4 className="mt-1 mb-0 text-warning-emphasis">{pendingCount}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={3} sm={6} className="mb-3">
                    <Card className="border-0 shadow-sm bg-success bg-opacity-10 border-success">
                      <Card.Body className="p-3">
                        <small className="text-success fw-semibold">Approved</small>
                        <h4 className="mt-1 mb-0 text-success">{approvedCount}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={3} sm={6} className="mb-3">
                    <Card className="border-0 shadow-sm bg-danger bg-opacity-10 border-danger">
                      <Card.Body className="p-3">
                        <small className="text-danger fw-semibold">Rejected</small>
                        <h4 className="mt-1 mb-0 text-danger">{rejectedCount}</h4>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>

                <MainCard title="All Leave Requests & Approvals" isOption={false}>
                  <Row className="mb-3 align-items-center">
                    <Col md={6} className="mb-2 mb-md-0">
                      <div className="btn-group" role="group">
                        {['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map((st) => (
                          <Button
                            key={st}
                            variant={statusFilter === st ? 'primary' : 'outline-secondary'}
                            size="sm"
                            onClick={() => setStatusFilter(st)}
                          >
                            {st}
                          </Button>
                        ))}
                      </div>
                    </Col>
                    <Col md={6}>
                      <Form.Control
                        type="text"
                        placeholder="Search by employee name or email..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        size="sm"
                      />
                    </Col>
                  </Row>

                  {loadingAll ? (
                    <div className="text-center py-5">
                      <Spinner animation="border" role="status" aria-label="Loading all leaves" />
                    </div>
                  ) : filteredAllLeaves.length === 0 ? (
                    <div className="text-center py-5 text-muted">No leave requests match the selected criteria.</div>
                  ) : (
                    <Table responsive hover className="align-middle">
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Type</th>
                          <th>Dates</th>
                          <th>Duration</th>
                          <th>Reason</th>
                          <th>Status</th>
                          <th>Applied On</th>
                          <th style={{ width: 180 }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAllLeaves.map((leave) => {
                          const days = calculateDays(leave.startDate, leave.endDate);
                          const empName = leave.employee?.name || leave.user?.name || 'Unknown';
                          const empEmail = leave.employee?.email || leave.user?.email || '';
                          const isPending = leave.status === 'pending';

                          return (
                            <tr key={leave._id}>
                              <td>
                                <div className="fw-semibold">{empName}</div>
                                <small className="text-muted">{empEmail}</small>
                              </td>
                              <td className="fw-semibold">{labelByCode[leave.type] || leave.type}</td>
                              <td>
                                {formatDate(leave.startDate)} &rarr; {formatDate(leave.endDate)}
                              </td>
                              <td>
                                {days} day{days > 1 ? 's' : ''}
                              </td>
                              <td style={{ maxWidth: 200 }} className="text-truncate" title={leave.reason}>
                                {leave.reason || '-'}
                              </td>
                              <td>{getStatusBadge(leave.status)}</td>
                              <td>{formatDate(leave.createdAt)}</td>
                              <td>
                                {isPending ? (
                                  <div className="d-flex gap-2">
                                    <Button variant="success" size="sm" onClick={() => setStatusAction({ leave, status: 'approved' })}>
                                      Approve
                                    </Button>
                                    <Button
                                      variant="outline-danger"
                                      size="sm"
                                      onClick={() => setStatusAction({ leave, status: 'rejected' })}
                                    >
                                      Reject
                                    </Button>
                                  </div>
                                ) : (
                                  <span className="text-muted small">Completed</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  )}
                </MainCard>
              </Tab.Pane>
            )}

            {/* TAB 3: HR Employee Balance Management */}
            {canManageBalances && (
              <Tab.Pane eventKey="manage-balances">
                <MainCard title="Manage Employee Leave Balances" isOption={false}>
                  <Row className="g-3 align-items-end mb-4">
                    <Col md={5}>
                      <Form.Group controlId="balance-emp-select">
                        <Form.Label>Select Employee</Form.Label>
                        <Form.Select value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)}>
                          {employees.length === 0 && <option value="">No employees found</option>}
                          {employees.map((emp) => (
                            <option key={emp._id} value={emp._id}>
                              {emp.name} ({emp.email})
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                    <Col md={7} className="d-flex flex-wrap gap-2">
                      <Button variant="primary" onClick={() => openAdjustModal()} disabled={!selectedEmpId}>
                        Add / Deduct / Set Balance
                      </Button>
                      <Button variant="outline-success" onClick={() => setShowGrantModal(true)}>
                        Grant Annual Quota
                      </Button>
                    </Col>
                  </Row>

                  {loadingBalances ? (
                    <div className="text-center py-4">
                      <Spinner animation="border" />
                    </div>
                  ) : empBalanceData ? (
                    <>
                      <Row className="g-3 mb-4">
                        {(empBalanceData.leaveTypes || []).map((lt) => (
                          <Col md={3} sm={6} key={lt.code}>
                            <Card className="border h-100">
                              <Card.Body className="p-3 d-flex justify-content-between align-items-center">
                                <div>
                                  <small className="text-muted d-block">
                                    {lt.label}{' '}
                                    {!lt.isActive && (
                                      <Badge bg="light" text="dark">
                                        Inactive
                                      </Badge>
                                    )}
                                  </small>
                                  <h4 className="mb-0 mt-1">{empBalanceData.leaveBalances?.[lt.code] ?? 0}</h4>
                                </div>
                                <Button size="sm" variant="outline-secondary" onClick={() => openAdjustModal(lt.code)}>
                                  Edit
                                </Button>
                              </Card.Body>
                            </Card>
                          </Col>
                        ))}
                      </Row>

                      <h6 className="mb-3">Balance Adjustment Audit History</h6>
                      {history.length === 0 ? (
                        <p className="text-muted mb-0">No balance adjustments recorded for this employee.</p>
                      ) : (
                        <Table responsive hover size="sm" className="align-middle mb-0">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Leave Type</th>
                              <th>Action</th>
                              <th>Change</th>
                              <th>Prev &rarr; New</th>
                              <th>Reason</th>
                              <th>By</th>
                            </tr>
                          </thead>
                          <tbody>
                            {history.map((h) => (
                              <tr key={h._id}>
                                <td>{formatDate(h.createdAt)}</td>
                                <td>{labelByCode[h.leaveTypeCode] || h.leaveTypeCode}</td>
                                <td>
                                  <Badge bg="secondary">{h.action}</Badge>
                                </td>
                                <td className={h.delta >= 0 ? 'text-success fw-semibold' : 'text-danger fw-semibold'}>
                                  {h.delta >= 0 ? `+${h.delta}` : h.delta}
                                </td>
                                <td>
                                  {h.previousBalance} &rarr; {h.newBalance}
                                </td>
                                <td>{h.reason}</td>
                                <td>{h.adjustedBy?.name || 'System'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      )}
                    </>
                  ) : null}
                </MainCard>
              </Tab.Pane>
            )}
          </Tab.Content>
        </Tab.Container>
      </Col>

      {/* REQUEST LEAVE MODAL */}
      <Modal show={showRequestModal} onHide={() => !submittingRequest && setShowRequestModal(false)} centered>
        <Form onSubmit={handleRequestSubmit}>
          <Modal.Header closeButton={!submittingRequest}>
            <Modal.Title>Apply for Leave</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {requestError && <Alert variant="danger">{requestError}</Alert>}
            <Form.Group className="mb-3" controlId="leave-type">
              <Form.Label>Leave Type</Form.Label>
              <Form.Select value={requestForm.type} onChange={(e) => setRequestForm({ ...requestForm, type: e.target.value })}>
                {leaveTypes.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.label} ({balances[t.code] ?? 0} days remaining) {!t.isPaid ? '[Unpaid]' : ''}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="leave-start-date">
                  <Form.Label>Start Date</Form.Label>
                  <Form.Control
                    type="date"
                    required
                    value={requestForm.startDate}
                    onChange={(e) => setRequestForm({ ...requestForm, startDate: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="leave-end-date">
                  <Form.Label>End Date</Form.Label>
                  <Form.Control
                    type="date"
                    required
                    min={requestForm.startDate}
                    value={requestForm.endDate}
                    onChange={(e) => setRequestForm({ ...requestForm, endDate: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>
            {requestedDays > 0 && (
              <div className="mb-3">
                <small className={isOverBalance ? 'text-danger fw-bold' : 'text-primary fw-semibold'}>
                  Total Duration: {requestedDays} day{requestedDays > 1 ? 's' : ''}{' '}
                  {isOverBalance && `(Exceeds ${availableBalanceForType} available days!)`}
                </small>
              </div>
            )}
            <Form.Group className="mb-3" controlId="leave-reason">
              <Form.Label>Reason</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                required
                maxLength={500}
                placeholder="State the reason for taking leave..."
                value={requestForm.reason}
                onChange={(e) => setRequestForm({ ...requestForm, reason: e.target.value })}
              />
              <Form.Text className="text-muted">{requestForm.reason.length}/500 characters</Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowRequestModal(false)} disabled={submittingRequest}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={submittingRequest || isOverBalance}>
              {submittingRequest ? 'Submitting…' : 'Submit Request'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ADJUST BALANCE MODAL */}
      <Modal show={showAdjustModal} onHide={() => !adjusting && setShowAdjustModal(false)} centered>
        <Form onSubmit={handleAdjustSubmit}>
          <Modal.Header closeButton={!adjusting}>
            <Modal.Title>Adjust Leave Balance</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {adjustError && <Alert variant="danger">{adjustError}</Alert>}
            <Form.Group className="mb-3" controlId="adj-type">
              <Form.Label>Leave Type</Form.Label>
              <Form.Select
                value={adjustForm.leaveTypeCode}
                onChange={(e) => setAdjustForm({ ...adjustForm, leaveTypeCode: e.target.value })}
              >
                {(empBalanceData?.leaveTypes || leaveTypes).map((lt) => (
                  <option key={lt.code} value={lt.code}>
                    {lt.label} (Current: {empBalanceData?.leaveBalances?.[lt.code] ?? 0})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Row className="g-3 mb-3">
              <Col md={6}>
                <Form.Group controlId="adj-action">
                  <Form.Label>Action</Form.Label>
                  <Form.Select value={adjustForm.action} onChange={(e) => setAdjustForm({ ...adjustForm, action: e.target.value })}>
                    <option value="add">Add Days (+)</option>
                    <option value="deduct">Deduct Days (-)</option>
                    <option value="set">Set Exact Balance (=)</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="adj-amount">
                  <Form.Label>Days</Form.Label>
                  <Form.Control
                    type="number"
                    min={adjustForm.action === 'set' ? '0' : '1'}
                    step="0.5"
                    required
                    value={adjustForm.amount}
                    onChange={(e) => setAdjustForm({ ...adjustForm, amount: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group controlId="adj-reason">
              <Form.Label>Reason (required for audit log)</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                required
                maxLength={500}
                value={adjustForm.reason}
                onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                placeholder="e.g. Comp-off credit, carry-forward adjustment..."
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowAdjustModal(false)} disabled={adjusting}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={adjusting}>
              {adjusting ? 'Saving…' : 'Apply Adjustment'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* GRANT ANNUAL QUOTA MODAL */}
      <Modal show={showGrantModal} onHide={() => !granting && setShowGrantModal(false)} centered>
        <Form onSubmit={handleGrantQuota}>
          <Modal.Header closeButton={!granting}>
            <Modal.Title>Grant Annual Leave Quota</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {grantError && <Alert variant="danger">{grantError}</Alert>}
            <Form.Group className="mb-3" controlId="grant-scope">
              <Form.Label>Apply To</Form.Label>
              <Form.Select value={grantForm.scope} onChange={(e) => setGrantForm({ ...grantForm, scope: e.target.value })}>
                <option value="selected">Selected Employee Only</option>
                <option value="all">All Employees</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="grant-type">
              <Form.Label>Leave Type</Form.Label>
              <Form.Select value={grantForm.leaveTypeCode} onChange={(e) => setGrantForm({ ...grantForm, leaveTypeCode: e.target.value })}>
                <option value="">All Active Leave Types</option>
                {leaveTypes.map((lt) => (
                  <option key={lt.code} value={lt.code}>
                    {lt.label} (+{lt.defaultAnnualQuota}/yr)
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="grant-mode">
              <Form.Label>Mode</Form.Label>
              <Form.Select value={grantForm.mode} onChange={(e) => setGrantForm({ ...grantForm, mode: e.target.value })}>
                <option value="add">Add Quota to Existing Balance</option>
                <option value="set">Reset Balance to Default Quota</option>
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="grant-reason">
              <Form.Label>Reason</Form.Label>
              <Form.Control
                type="text"
                maxLength={500}
                value={grantForm.reason}
                onChange={(e) => setGrantForm({ ...grantForm, reason: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowGrantModal(false)} disabled={granting}>
              Cancel
            </Button>
            <Button variant="success" type="submit" disabled={granting}>
              {granting ? 'Granting…' : 'Grant Quota'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ADJUST BALANCE MODAL */}
      <Modal show={showAdjustModal} onHide={() => !adjusting && setShowAdjustModal(false)} centered>
        <Form onSubmit={handleAdjustSubmit}>
          <Modal.Header closeButton={!adjusting}>
            <Modal.Title>Adjust Leave Balance</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {adjustError && <Alert variant="danger">{adjustError}</Alert>}
            <Form.Group className="mb-3" controlId="adj-type">
              <Form.Label>Leave Type</Form.Label>
              <Form.Select
                value={adjustForm.leaveTypeCode}
                onChange={(e) => setAdjustForm({ ...adjustForm, leaveTypeCode: e.target.value })}
              >
                {(empBalanceData?.leaveTypes || leaveTypes).map((lt) => (
                  <option key={lt.code} value={lt.code}>
                    {lt.label} (Current: {empBalanceData?.leaveBalances?.[lt.code] ?? 0})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Row className="g-3 mb-3">
              <Col md={6}>
                <Form.Group controlId="adj-action">
                  <Form.Label>Action</Form.Label>
                  <Form.Select value={adjustForm.action} onChange={(e) => setAdjustForm({ ...adjustForm, action: e.target.value })}>
                    <option value="add">Add Days (+)</option>
                    <option value="deduct">Deduct Days (-)</option>
                    <option value="set">Set Exact Balance (=)</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="adj-amount">
                  <Form.Label>Days</Form.Label>
                  <Form.Control
                    type="number"
                    min={adjustForm.action === 'set' ? '0' : '1'}
                    step="0.5"
                    required
                    value={adjustForm.amount}
                    onChange={(e) => setAdjustForm({ ...adjustForm, amount: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group controlId="adj-reason">
              <Form.Label>Reason (required for audit log)</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                required
                maxLength={500}
                value={adjustForm.reason}
                onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                placeholder="e.g. Comp-off credit, carry-forward adjustment..."
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowAdjustModal(false)} disabled={adjusting}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={adjusting}>
              {adjusting ? 'Saving…' : 'Apply Adjustment'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* GRANT ANNUAL QUOTA MODAL */}
      <Modal show={showGrantModal} onHide={() => !granting && setShowGrantModal(false)} centered>
        <Form onSubmit={handleGrantQuota}>
          <Modal.Header closeButton={!granting}>
            <Modal.Title>Grant Annual Leave Quota</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {grantError && <Alert variant="danger">{grantError}</Alert>}
            <Form.Group className="mb-3" controlId="grant-scope">
              <Form.Label>Apply To</Form.Label>
              <Form.Select value={grantForm.scope} onChange={(e) => setGrantForm({ ...grantForm, scope: e.target.value })}>
                <option value="selected">Selected Employee Only</option>
                <option value="all">All Employees</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="grant-type">
              <Form.Label>Leave Type</Form.Label>
              <Form.Select value={grantForm.leaveTypeCode} onChange={(e) => setGrantForm({ ...grantForm, leaveTypeCode: e.target.value })}>
                <option value="">All Active Leave Types</option>
                {leaveTypes.map((lt) => (
                  <option key={lt.code} value={lt.code}>
                    {lt.label} (+{lt.defaultAnnualQuota}/yr)
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3" controlId="grant-mode">
              <Form.Label>Mode</Form.Label>
              <Form.Select value={grantForm.mode} onChange={(e) => setGrantForm({ ...grantForm, mode: e.target.value })}>
                <option value="add">Add Quota to Existing Balance</option>
                <option value="set">Reset Balance to Default Quota</option>
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="grant-reason">
              <Form.Label>Reason</Form.Label>
              <Form.Control
                type="text"
                maxLength={500}
                value={grantForm.reason}
                onChange={(e) => setGrantForm({ ...grantForm, reason: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowGrantModal(false)} disabled={granting}>
              Cancel
            </Button>
            <Button variant="success" type="submit" disabled={granting}>
              {granting ? 'Granting…' : 'Grant Quota'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* CANCEL LEAVE CONFIRMATION MODAL */}
      <Modal
        show={Boolean(pendingCancel)}
        onHide={() => {
          if (!cancelling) {
            setPendingCancel(null);
            setCancelError(null);
          }
        }}
        centered
      >
        <Modal.Header closeButton={!cancelling}>
          <Modal.Title>Cancel Leave Request?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {cancelError && <Alert variant="danger">{cancelError}</Alert>}
          {pendingCancel && (
            <p className="mb-0">
              Are you sure you want to cancel your <strong>{labelByCode[pendingCancel.type] || pendingCancel.type}</strong> leave from{' '}
              <strong>{formatDate(pendingCancel.startDate)}</strong> to <strong>{formatDate(pendingCancel.endDate)}</strong>?
              {pendingCancel.status === 'approved' && (
                <span className="d-block mt-2 text-success fw-semibold">
                  Note: Since this request was approved, the deducted days will be refunded back to your balance.
                </span>
              )}
            </p>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() => {
              setPendingCancel(null);
              setCancelError(null);
            }}
            disabled={cancelling}
          >
            Keep Leave
          </Button>
          <Button variant="danger" onClick={handleConfirmCancel} disabled={cancelling}>
            {cancelling ? 'Cancelling…' : 'Yes, Cancel Leave'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* APPROVE / REJECT MODAL */}
      <Modal
        show={Boolean(statusAction)}
        onHide={() => {
          if (!updatingStatus) {
            setStatusAction(null);
            setStatusError(null);
          }
        }}
        centered
      >
        <Modal.Header closeButton={!updatingStatus}>
          <Modal.Title>{statusAction?.status === 'approved' ? 'Approve Leave Request' : 'Reject Leave Request'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {statusError && <Alert variant="danger">{statusError}</Alert>}
          {statusAction && (
            <p className="mb-0">
              Are you sure you want to <strong>{statusAction.status}</strong> the leave request for{' '}
              <strong>{statusAction.leave.employee?.name || statusAction.leave.user?.name}</strong> (
              {labelByCode[statusAction.leave.type] || statusAction.leave.type} from {formatDate(statusAction.leave.startDate)} to{' '}
              {formatDate(statusAction.leave.endDate)})?
              {statusAction.status === 'approved' && (
                <span className="d-block mt-2 text-muted small">
                  Approving will automatically deduct the requested days from the employee&apos;s balance.
                </span>
              )}
            </p>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() => {
              setStatusAction(null);
              setStatusError(null);
            }}
            disabled={updatingStatus}
          >
            Cancel
          </Button>
          <Button
            variant={statusAction?.status === 'approved' ? 'success' : 'danger'}
            onClick={handleConfirmStatus}
            disabled={updatingStatus}
          >
            {updatingStatus ? 'Updating…' : statusAction?.status === 'approved' ? 'Confirm Approval' : 'Confirm Rejection'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Row>
  );
}
