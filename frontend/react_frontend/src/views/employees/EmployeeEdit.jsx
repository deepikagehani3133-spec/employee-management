// Edit view. Loads the existing employee by id, then renders the form
// pre-filled. Submits to PUT /api/employees/:id, then routes to the list.
import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';

import { Row, Col, Alert } from 'react-bootstrap';
import MainCard from 'components/Card/MainCard';
import Loader from 'components/Loader/Loader';
import EmployeeForm from './EmployeeForm';
import { getEmployee, updateEmployee } from 'api/employees';

export default function EmployeeEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getEmployee(id);
        if (!cancelled) setEmployee(data);
      } catch (err) {
        if (!cancelled) setLoadError(err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleSubmit = async (values) => {
    setSubmitting(true);
    setServerError(null);
    try {
      await updateEmployee(id, values);
      navigate('/employees');
    } catch (err) {
      setServerError(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <Row>
        <Col sm={12}>
          <Alert variant="danger">
            {loadError.message || 'Failed to load employee'} <Link to="/employees">Back to list</Link>
          </Alert>
        </Col>
      </Row>
    );
  }

  if (!employee) {
    return (
      <Row>
        <Col sm={12} className="text-center py-5">
          <Loader />
        </Col>
      </Row>
    );
  }

  return (
    <Row>
      <Col sm={12} lg={8} xl={6}>
        <MainCard title={`Edit ${employee.name}`}>
          <p className="text-muted">
            <Link to="/employees">← Back to employees</Link>
          </p>
          <EmployeeForm
            initialValues={employee}
            onSubmit={handleSubmit}
            submitLabel="Save changes"
            submitting={submitting}
            serverError={serverError}
          />
        </MainCard>
      </Col>
    </Row>
  );
}
