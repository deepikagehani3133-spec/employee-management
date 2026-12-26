import PropTypes from 'prop-types';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';

import MainCard from 'components/Card/MainCard';
import { assignAsset, createAsset, deleteAsset, listAssets, returnAsset } from 'api/assets';

const CATEGORIES = ['laptop', 'phone', 'id_card', 'access_key', 'monitor', 'other'];
const CONDITIONS = ['new', 'good', 'fair', 'damaged'];

const statusBadge = (status) => {
  switch (status) {
    case 'available':
      return <Badge bg="success">Available</Badge>;
    case 'assigned':
      return <Badge bg="primary">Assigned</Badge>;
    case 'returned':
      return <Badge bg="info">Returned</Badge>;
    case 'retired':
      return <Badge bg="secondary">Retired</Badge>;
    default:
      return <Badge bg="light">{status}</Badge>;
  }
};

export default function AssetsTab({ employees, onNotify, canManageAssets }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    assetTag: '',
    name: '',
    category: 'laptop',
    serialNumber: '',
    condition: 'new',
    notes: ''
  });
  const [createError, setCreateError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [assignTarget, setAssignTarget] = useState(null);
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignError, setAssignError] = useState(null);

  const [returnTarget, setReturnTarget] = useState(null);
  const [returnCondition, setReturnCondition] = useState('good');
  const [returnNotes, setReturnNotes] = useState('');
  const [returnError, setReturnError] = useState(null);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listAssets(statusFilter ? { status: statusFilter } : {});
      setAssets(list || []);
    } catch (err) {
      onNotify('danger', err.message || 'Failed to load company assets');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, onNotify]);

  useEffect(() => {
    loadAssets();
  }, [loadAssets]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError(null);
    setSaving(true);
    try {
      await createAsset(createForm);
      setShowCreate(false);
      setCreateForm({ assetTag: '', name: '', category: 'laptop', serialNumber: '', condition: 'new', notes: '' });
      onNotify('success', 'Asset added to inventory.');
      await loadAssets();
    } catch (err) {
      setCreateError(err.message || 'Failed to create asset');
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!assignTarget || !assignEmpId) return;
    setAssignError(null);
    setSaving(true);
    try {
      await assignAsset(assignTarget._id, { employeeId: assignEmpId });
      setAssignTarget(null);
      setAssignEmpId('');
      onNotify('success', `Asset ${assignTarget.assetTag} assigned.`);
      await loadAssets();
    } catch (err) {
      setAssignError(err.message || 'Failed to assign asset');
    } finally {
      setSaving(false);
    }
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    if (!returnTarget) return;
    setReturnError(null);
    setSaving(true);
    try {
      await returnAsset(returnTarget._id, { returnCondition, notes: returnNotes, markAvailable: true });
      setReturnTarget(null);
      setReturnNotes('');
      onNotify('success', `Asset ${returnTarget.assetTag} marked as returned.`);
      await loadAssets();
    } catch (err) {
      setReturnError(err.message || 'Failed to return asset');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (asset) => {
    try {
      await deleteAsset(asset._id);
      onNotify('success', `Asset ${asset.assetTag} removed.`);
      await loadAssets();
    } catch (err) {
      onNotify('danger', err.message || 'Failed to delete asset');
    }
  };

  return (
    <>
      <MainCard title="Company Asset Inventory" isOption={false}>
        <Row className="g-2 mb-3 align-items-center">
          <Col md={4} sm={6}>
            <Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="available">Available</option>
              <option value="assigned">Assigned</option>
              <option value="returned">Returned</option>
              <option value="retired">Retired</option>
            </Form.Select>
          </Col>
          <Col md={8} sm={6} className="text-sm-end">
            {canManageAssets && (
              <Button variant="primary" size="sm" onClick={() => setShowCreate(true)}>
                + Add Asset
              </Button>
            )}
          </Col>
        </Row>

        {loading ? (
          <div className="text-center py-4">
            <Spinner animation="border" />
          </div>
        ) : assets.length === 0 ? (
          <p className="text-muted text-center py-4 mb-0">No company assets found.</p>
        ) : (
          <Table responsive hover className="align-middle mb-0">
            <thead>
              <tr>
                <th>Asset Tag</th>
                <th>Name</th>
                <th>Category</th>
                <th>Condition</th>
                <th>Status</th>
                <th>Assigned To</th>
                {canManageAssets && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset._id}>
                  <td>
                    <code>{asset.assetTag}</code>
                  </td>
                  <td>
                    <div className="fw-semibold">{asset.name}</div>
                    {asset.serialNumber && <small className="text-muted">S/N: {asset.serialNumber}</small>}
                  </td>
                  <td className="text-capitalize">{asset.category.replace('_', ' ')}</td>
                  <td className="text-capitalize">{asset.condition}</td>
                  <td>{statusBadge(asset.status)}</td>
                  <td>{asset.assignedTo ? `${asset.assignedTo.name} (${asset.assignedTo.email})` : '-'}</td>
                  {canManageAssets && (
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        {asset.status === 'available' && (
                          <Button
                            size="sm"
                            variant="outline-primary"
                            onClick={() => {
                              setAssignError(null);
                              setAssignEmpId(employees[0]?._id || '');
                              setAssignTarget(asset);
                            }}
                          >
                            Assign
                          </Button>
                        )}
                        {asset.status === 'assigned' && (
                          <Button
                            size="sm"
                            variant="outline-success"
                            onClick={() => {
                              setReturnError(null);
                              setReturnCondition(asset.condition || 'good');
                              setReturnTarget(asset);
                            }}
                          >
                            Return
                          </Button>
                        )}
                        {asset.status !== 'assigned' && (
                          <Button size="sm" variant="outline-danger" onClick={() => handleDelete(asset)}>
                            Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </MainCard>

      {/* CREATE ASSET MODAL */}
      <Modal show={showCreate} onHide={() => !saving && setShowCreate(false)} centered>
        <Form onSubmit={handleCreate}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title>Add Company Asset</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {createError && <Alert variant="danger">{createError}</Alert>}
            <Row className="g-3">
              <Col md={6}>
                <Form.Group controlId="asset-tag">
                  <Form.Label>Asset Tag</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    placeholder="LAP-101"
                    value={createForm.assetTag}
                    onChange={(e) => setCreateForm({ ...createForm, assetTag: e.target.value.toUpperCase() })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="asset-category">
                  <Form.Label>Category</Form.Label>
                  <Form.Select value={createForm.category} onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.replace('_', ' ')}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group controlId="asset-name">
                  <Form.Label>Asset Name</Form.Label>
                  <Form.Control
                    type="text"
                    required
                    placeholder="MacBook Pro 14"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="asset-serial">
                  <Form.Label>Serial Number</Form.Label>
                  <Form.Control
                    type="text"
                    value={createForm.serialNumber}
                    onChange={(e) => setCreateForm({ ...createForm, serialNumber: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="asset-cond">
                  <Form.Label>Condition</Form.Label>
                  <Form.Select value={createForm.condition} onChange={(e) => setCreateForm({ ...createForm, condition: e.target.value })}>
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={12}>
                <Form.Group controlId="asset-notes">
                  <Form.Label>Notes</Form.Label>
                  <Form.Control
                    type="text"
                    value={createForm.notes}
                    onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowCreate(false)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Add Asset'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* ASSIGN MODAL */}
      <Modal show={Boolean(assignTarget)} onHide={() => !saving && setAssignTarget(null)} centered>
        <Form onSubmit={handleAssign}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title>Assign {assignTarget?.assetTag}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {assignError && <Alert variant="danger">{assignError}</Alert>}
            <Form.Group controlId="assign-emp">
              <Form.Label>Select Employee</Form.Label>
              <Form.Select required value={assignEmpId} onChange={(e) => setAssignEmpId(e.target.value)}>
                <option value="">Choose employee...</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.email})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setAssignTarget(null)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? 'Assigning…' : 'Assign'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* RETURN MODAL */}
      <Modal show={Boolean(returnTarget)} onHide={() => !saving && setReturnTarget(null)} centered>
        <Form onSubmit={handleReturn}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title>Return {returnTarget?.assetTag}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {returnError && <Alert variant="danger">{returnError}</Alert>}
            <Form.Group className="mb-3" controlId="return-cond">
              <Form.Label>Return Condition</Form.Label>
              <Form.Select value={returnCondition} onChange={(e) => setReturnCondition(e.target.value)}>
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="return-notes">
              <Form.Label>Notes</Form.Label>
              <Form.Control type="text" value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setReturnTarget(null)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="success" type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Confirm Return'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}

AssetsTab.propTypes = {
  employees: PropTypes.array.isRequired,
  onNotify: PropTypes.func.isRequired,
  canManageAssets: PropTypes.bool
};
