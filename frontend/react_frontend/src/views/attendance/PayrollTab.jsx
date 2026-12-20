import PropTypes from 'prop-types';
import { useCallback, useContext, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';

import MainCard from 'components/Card/MainCard';
import { AuthContext } from 'contexts/AuthContext';
import {
  exportPayrollCsv,
  finalizePayrollRun,
  generatePayrollRun,
  getPayrollRunDetails,
  listPayrollRuns,
  updatePayrollItem
} from 'api/payroll';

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

export default function PayrollTab({ selectedMonth, onMonthChange, onNotify }) {
  const { hasPermission } = useContext(AuthContext);
  const canManage = hasPermission('payroll.manage');
  const canFinalize = hasPermission('payroll.finalize');
  const canExport = hasPermission('payroll.export');

  const [runs, setRuns] = useState([]);
  const [loadingRuns, setLoadingRuns] = useState(true);
  const [selectedRunData, setSelectedRunData] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Edit draft item modal
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({ bonus: '0', deductions: '0', notes: '' });
  const [savingItem, setSavingItem] = useState(false);
  const [itemError, setItemError] = useState(null);

  // Finalize modal
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState(null);

  const loadRuns = useCallback(async () => {
    setLoadingRuns(true);
    try {
      const list = await listPayrollRuns();
      setRuns(list || []);
    } catch (err) {
      onNotify('danger', err.message || 'Failed to load payroll runs');
    } finally {
      setLoadingRuns(false);
    }
  }, [onNotify]);

  const loadRunDetails = useCallback(
    async (runId) => {
      setLoadingDetails(true);
      try {
        const data = await getPayrollRunDetails(runId);
        setSelectedRunData(data);
      } catch (err) {
        onNotify('danger', err.message || 'Failed to load payroll run details');
      } finally {
        setLoadingDetails(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const data = await generatePayrollRun(selectedMonth);
      setSelectedRunData(data);
      onNotify('success', `Draft payroll run generated for ${selectedMonth}.`);
      await loadRuns();
    } catch (err) {
      onNotify('danger', err.message || 'Failed to generate payroll run');
    } finally {
      setGenerating(false);
    }
  };

  const openEditItem = (item) => {
    setEditingItem(item);
    setItemError(null);
    setItemForm({
      bonus: String(item.bonus ?? 0),
      deductions: String(item.deductions ?? 0),
      notes: item.notes || ''
    });
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!editingItem) return;
    setItemError(null);
    setSavingItem(true);
    try {
      const { item: updatedItem, run: updatedRun } = await updatePayrollItem(editingItem._id, {
        bonus: Number(itemForm.bonus || 0),
        deductions: Number(itemForm.deductions || 0),
        notes: itemForm.notes
      });
      setSelectedRunData((prev) =>
        prev
          ? {
              run: updatedRun,
              items: prev.items.map((it) => (it._id === updatedItem._id ? updatedItem : it))
            }
          : prev
      );
      setEditingItem(null);
      onNotify('success', 'Payroll item updated.');
      await loadRuns();
    } catch (err) {
      setItemError(err.message || 'Failed to update payroll item');
    } finally {
      setSavingItem(false);
    }
  };

  const handleFinalize = async () => {
    if (!selectedRunData?.run) return;
    setFinalizeError(null);
    setFinalizing(true);
    try {
      const data = await finalizePayrollRun(selectedRunData.run._id);
      setSelectedRunData(data);
      setShowFinalizeModal(false);
      onNotify('success', `Payroll run for ${data.run.month} finalized. Attendance and OT records are now locked.`);
      await loadRuns();
    } catch (err) {
      setFinalizeError(err.message || 'Failed to finalize payroll run');
    } finally {
      setFinalizing(false);
    }
  };

  const handleExport = async () => {
    if (!selectedRunData?.run) return;
    setExporting(true);
    try {
      await exportPayrollCsv(selectedRunData.run._id);
    } catch (err) {
      onNotify('danger', err.message || 'Failed to export payroll CSV');
    } finally {
      setExporting(false);
    }
  };

  const activeRun = selectedRunData?.run;
  const activeItems = selectedRunData?.items || [];
  const defaultCurrency = activeItems[0]?.currency || 'INR';

  return (
    <>
      <MainCard title="Payroll Runs" isOption={false}>
        <Row className="g-3 align-items-end mb-4">
          <Col md={4} sm={6}>
            <Form.Group controlId="payroll-month">
              <Form.Label>Payroll Month</Form.Label>
              <Form.Control type="month" value={selectedMonth} onChange={(e) => onMonthChange(e.target.value)} />
            </Form.Group>
          </Col>
          <Col md={8} sm={6}>
            {canManage && (
              <Button variant="primary" onClick={handleGenerate} disabled={generating || !selectedMonth}>
                {generating ? 'Generating…' : 'Generate / Recalculate Draft Run'}
              </Button>
            )}
          </Col>
        </Row>

        {loadingRuns ? (
          <div className="text-center py-4">
            <Spinner animation="border" role="status" aria-label="Loading payroll runs" />
          </div>
        ) : runs.length === 0 ? (
          <p className="text-muted mb-0">No payroll runs yet. Select a month and generate a draft run.</p>
        ) : (
          <Table responsive hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>Month</th>
                <th>Status</th>
                <th>Employees</th>
                <th>Regular Hrs</th>
                <th>OT Hrs</th>
                <th>Net Pay</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run._id} className={activeRun?._id === run._id ? 'table-active' : ''}>
                  <td className="fw-semibold">{run.month}</td>
                  <td>
                    <Badge bg={run.status === 'finalized' ? 'success' : 'warning'} text={run.status === 'finalized' ? undefined : 'dark'}>
                      {run.status}
                    </Badge>
                  </td>
                  <td>{run.totalEmployees}</td>
                  <td>{run.totalRegularHours}</td>
                  <td>{run.totalOtHours}</td>
                  <td>{formatMoney(run.totalNetPay, defaultCurrency)}</td>
                  <td>
                    <Button size="sm" variant="outline-primary" onClick={() => loadRunDetails(run._id)}>
                      View Details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </MainCard>

      {loadingDetails && (
        <div className="text-center py-4">
          <Spinner animation="border" role="status" aria-label="Loading payroll details" />
        </div>
      )}

      {!loadingDetails && activeRun && (
        <MainCard title={`Payroll Details — ${activeRun.month}`} isOption={false}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div>
              <Badge
                bg={activeRun.status === 'finalized' ? 'success' : 'warning'}
                text={activeRun.status === 'finalized' ? undefined : 'dark'}
                className="me-2 text-uppercase"
              >
                {activeRun.status}
              </Badge>
              {activeRun.finalizedAt && (
                <small className="text-muted">Finalized on {new Date(activeRun.finalizedAt).toLocaleString()}</small>
              )}
            </div>
            <div className="d-flex gap-2">
              {canExport && (
                <Button variant="outline-secondary" size="sm" onClick={handleExport} disabled={exporting}>
                  {exporting ? 'Exporting…' : 'Export CSV'}
                </Button>
              )}
              {canFinalize && activeRun.status === 'draft' && (
                <Button variant="success" size="sm" onClick={() => setShowFinalizeModal(true)}>
                  Finalize &amp; Lock
                </Button>
              )}
            </div>
          </div>

          {activeRun.warnings?.length > 0 && (
            <Alert variant="warning">
              <ul className="mb-0 ps-3">
                {activeRun.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </Alert>
          )}

          <Row className="g-3 mb-4">
            <Col md={2} sm={4} xs={6}>
              <Card className="border-0 bg-light h-100">
                <Card.Body className="p-3">
                  <small className="text-muted">Employees</small>
                  <h5 className="mb-0 mt-1">{activeRun.totalEmployees}</h5>
                </Card.Body>
              </Card>
            </Col>
            <Col md={2} sm={4} xs={6}>
              <Card className="border-0 bg-light h-100">
                <Card.Body className="p-3">
                  <small className="text-muted">Regular Hrs</small>
                  <h5 className="mb-0 mt-1">{activeRun.totalRegularHours}</h5>
                </Card.Body>
              </Card>
            </Col>
            <Col md={2} sm={4} xs={6}>
              <Card className="border-0 bg-light h-100">
                <Card.Body className="p-3">
                  <small className="text-muted">OT Hrs</small>
                  <h5 className="mb-0 mt-1">{activeRun.totalOtHours}</h5>
                </Card.Body>
              </Card>
            </Col>
            <Col md={2} sm={4} xs={6}>
              <Card className="border-0 bg-light h-100">
                <Card.Body className="p-3">
                  <small className="text-muted">Gross Pay</small>
                  <h6 className="mb-0 mt-1">{formatMoney(activeRun.totalGrossPay, defaultCurrency)}</h6>
                </Card.Body>
              </Card>
            </Col>
            <Col md={2} sm={4} xs={6}>
              <Card className="border-0 bg-light h-100">
                <Card.Body className="p-3">
                  <small className="text-muted">Deductions</small>
                  <h6 className="mb-0 mt-1">{formatMoney(activeRun.totalDeductions, defaultCurrency)}</h6>
                </Card.Body>
              </Card>
            </Col>
            <Col md={2} sm={4} xs={6}>
              <Card className="border-0 bg-success bg-opacity-10 h-100">
                <Card.Body className="p-3">
                  <small className="text-success fw-semibold">Net Pay</small>
                  <h6 className="mb-0 mt-1 text-success">{formatMoney(activeRun.totalNetPay, defaultCurrency)}</h6>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Table responsive hover className="align-middle">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Payable Days</th>
                <th>Reg Hrs</th>
                <th>OT Hrs (Wk / Wknd)</th>
                <th>Base Pay</th>
                <th>OT Pay</th>
                <th>Bonus</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {activeItems.map((item) => (
                <tr key={item._id}>
                  <td>
                    <div className="fw-semibold">{item.employee?.name || 'Unknown'}</div>
                    <small className="text-muted">{item.employee?.email || ''}</small>
                  </td>
                  <td>
                    {item.payableDays} / {item.workingDaysInMonth}
                    <small className="d-block text-muted">
                      P:{item.presentDays} H:{item.halfDays} L:{item.leaveDays}
                      {item.holidayDays > 0 ? ` Hol:${item.holidayDays}` : ''}
                      {item.unpaidLeaveDays > 0 ? ` UPL:${item.unpaidLeaveDays}` : ''}
                    </small>
                  </td>
                  <td>{item.regularHours}</td>
                  <td>
                    {item.weekdayOtHours} / {item.weekendOtHours}
                    {item.holidayOtHours > 0 ? ` (Hol:${item.holidayOtHours})` : ''}
                  </td>
                  <td>{formatMoney(item.basePay, item.currency)}</td>
                  <td>{formatMoney(item.otPay, item.currency)}</td>
                  <td>{formatMoney(item.bonus, item.currency)}</td>
                  <td>{formatMoney(item.deductions, item.currency)}</td>
                  <td className="fw-semibold">{formatMoney(item.netPay, item.currency)}</td>
                  <td>
                    {activeRun.status === 'draft' ? (
                      canManage ? (
                        <Button size="sm" variant="outline-secondary" onClick={() => openEditItem(item)}>
                          Adjust
                        </Button>
                      ) : (
                        <Badge bg="warning" text="dark">
                          Draft
                        </Badge>
                      )
                    ) : (
                      <Badge bg="secondary">Locked</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </MainCard>
      )}

      {/* EDIT DRAFT ITEM MODAL */}
      <Modal
        show={Boolean(editingItem)}
        onHide={() => {
          if (!savingItem) {
            setEditingItem(null);
            setItemError(null);
          }
        }}
        centered
      >
        <Form onSubmit={handleSaveItem}>
          <Modal.Header closeButton={!savingItem}>
            <Modal.Title>Adjust Payroll — {editingItem?.employee?.name}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {itemError && <Alert variant="danger">{itemError}</Alert>}
            <Form.Group className="mb-3" controlId="payroll-item-bonus">
              <Form.Label>Bonus</Form.Label>
              <Form.Control
                type="number"
                min="0"
                step="0.01"
                value={itemForm.bonus}
                onChange={(e) => setItemForm({ ...itemForm, bonus: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="payroll-item-deductions">
              <Form.Label>Deductions</Form.Label>
              <Form.Control
                type="number"
                min="0"
                step="0.01"
                value={itemForm.deductions}
                onChange={(e) => setItemForm({ ...itemForm, deductions: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-0" controlId="payroll-item-notes">
              <Form.Label>Notes</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                maxLength={500}
                value={itemForm.notes}
                onChange={(e) => setItemForm({ ...itemForm, notes: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => {
                setEditingItem(null);
                setItemError(null);
              }}
              disabled={savingItem}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={savingItem}>
              {savingItem ? 'Saving…' : 'Save Adjustment'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* FINALIZE CONFIRMATION MODAL */}
      <Modal
        show={showFinalizeModal}
        onHide={() => {
          if (!finalizing) {
            setShowFinalizeModal(false);
            setFinalizeError(null);
          }
        }}
        centered
      >
        <Modal.Header closeButton={!finalizing}>
          <Modal.Title>Finalize Payroll Run — {activeRun?.month}?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {finalizeError && <Alert variant="danger">{finalizeError}</Alert>}
          <p className="mb-0">
            Finalizing this payroll run will permanently <strong>lock</strong> all included attendance and overtime records for{' '}
            <strong>{activeRun?.month}</strong> and publish payslips to employees. This cannot be undone.
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() => {
              setShowFinalizeModal(false);
              setFinalizeError(null);
            }}
            disabled={finalizing}
          >
            Cancel
          </Button>
          <Button variant="success" onClick={handleFinalize} disabled={finalizing}>
            {finalizing ? 'Finalizing…' : 'Confirm & Lock'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

PayrollTab.propTypes = {
  selectedMonth: PropTypes.string.isRequired,
  onMonthChange: PropTypes.func.isRequired,
  onNotify: PropTypes.func.isRequired
};
