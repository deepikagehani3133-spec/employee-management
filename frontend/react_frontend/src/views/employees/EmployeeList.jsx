// List view. Paginates through the backend's `{ items, page, limit, total,
// hasMore }` envelope. Prev/Next are disabled at the boundaries. After a
// successful delete, if the current page would become empty we step back
// one page so the user doesn't see a flash of "no rows" before the next
// page loads.
import { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Alert, Badge, Button, Col, Modal, Row, Spinner, Table } from 'react-bootstrap';
import MainCard from 'components/Card/MainCard';
import { AuthContext } from 'contexts/AuthContext';
import { listEmployees, deleteEmployee } from 'api/employees';

const DEFAULT_LIMIT = 20;

const employmentStatusBadge = (status) => {
  switch (status) {
    case 'onboarding':
      return <Badge bg="primary">Onboarding</Badge>;
    case 'notice_period':
      return (
        <Badge bg="warning" text="dark">
          Notice Period
        </Badge>
      );
    case 'offboarded':
      return <Badge bg="secondary">Offboarded</Badge>;
    case 'active':
    default:
      return <Badge bg="success">Active</Badge>;
  }
};

// ==============================|| EMPLOYEES LIST ||============================== //

export default function EmployeeList() {
  const { hasPermission } = useContext(AuthContext);
  const canWrite = hasPermission('employees.write');
  const canDelete = hasPermission('employees.delete');

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      setError(null);
      try {
        const result = await listEmployees({ page: targetPage, limit: DEFAULT_LIMIT });
        setData(result);
        setPage(result.page);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [page]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const goPrev = () => {
    if (!data || data.page <= 1) return;
    load(data.page - 1);
  };
  const goNext = () => {
    if (!data || !data.hasMore) return;
    load(data.page + 1);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteEmployee(pendingDelete._id);
      setPendingDelete(null);
      // If we just deleted the last item on this page and there's a
      // previous page to fall back to, step back so the user lands on a
      // non-empty page.
      const wasLastOnPage = data && data.items.length === 1;
      if (wasLastOnPage && page > 1) {
        await load(page - 1);
      } else {
        await load(page);
      }
    } catch (err) {
      setError(err);
    } finally {
      setDeleting(false);
    }
  };

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const limit = data?.limit ?? DEFAULT_LIMIT;
  const showingFrom = total === 0 ? 0 : (page - 1) * limit + 1;
  const showingTo = Math.min(page * limit, total);

  return (
    <Row>
      <Col sm={12}>
        <MainCard title="Employees" isOption={false}>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <p className="text-muted mb-0">All employees in the system.</p>
            {canWrite && (
              <Button as={Link} to="/employees/new" variant="primary">
                + Add employee
              </Button>
            )}
          </div>

          {error && <Alert variant="danger">{error.message || 'Failed to load employees'}</Alert>}

          {data === null ? (
            <div className="py-5 text-center">
              <Spinner animation="border" role="status" aria-label="Loading employees" />
            </div>
          ) : total === 0 ? (
            <div className="text-center py-5">
              <p className="mb-2 text-muted">No employees yet.</p>
              {canWrite && (
                <Button as={Link} to="/employees/new" variant="outline-primary">
                  Add the first one
                </Button>
              )}
            </div>
          ) : (
            <>
              <Table responsive hover>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Position</th>
                    <th>Status</th>
                    {(canWrite || canDelete) && <th style={{ width: 160 }}>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {items.map((emp) => (
                    <tr key={emp._id}>
                      <td>{emp.name}</td>
                      <td>{emp.email}</td>
                      <td>{emp.position}</td>
                      <td>{employmentStatusBadge(emp.employmentStatus)}</td>
                      {(canWrite || canDelete) && (
                        <td>
                          {canWrite && (
                            <Button as={Link} to={`/employees/${emp._id}/edit`} size="sm" variant="outline-secondary" className="me-2">
                              Edit
                            </Button>
                          )}
                          {canDelete && (
                            <Button size="sm" variant="outline-danger" onClick={() => setPendingDelete(emp)}>
                              Delete
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </Table>
              <div className="d-flex justify-content-between align-items-center">
                <small className="text-muted">
                  Showing {showingFrom}–{showingTo} of {total}
                </small>
                <div className="d-flex gap-2">
                  <Button size="sm" variant="outline-secondary" onClick={goPrev} disabled={loading || page <= 1}>
                    ← Prev
                  </Button>
                  <span className="align-self-center small text-muted">Page {page}</span>
                  <Button size="sm" variant="outline-secondary" onClick={goNext} disabled={loading || !data.hasMore}>
                    Next →
                  </Button>
                </div>
              </div>
            </>
          )}
        </MainCard>
      </Col>

      <Modal show={Boolean(pendingDelete)} onHide={() => setPendingDelete(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Delete employee?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {pendingDelete && (
            <p className="mb-0">
              This will permanently remove <strong>{pendingDelete.name}</strong> ({pendingDelete.email}). This cannot be undone.
            </p>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setPendingDelete(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Row>
  );
}
