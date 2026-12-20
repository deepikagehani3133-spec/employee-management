// Login view. Submits to POST /api/auth/login via AuthContext.
import { useContext, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';

import { Alert, Button, Card, Col, Form, InputGroup, Row } from 'react-bootstrap';
import FeatherIcon from 'feather-icons-react';

import BrandLogo from 'components/BrandLogo';
import { AuthContext } from 'contexts/AuthContext';

export default function SignIn() {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate(fromPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-content text-center">
        <Card className="borderless shadow-sm">
          <Row className="align-items-center text-center">
            <Col>
              <Card.Body className="card-body p-4 p-sm-5">
                <div className="d-flex justify-content-center mb-4">
                  <BrandLogo variant="dark" showTagline size={40} />
                </div>
                <h4 className="mb-1 fw-semibold">Welcome back</h4>
                <p className="text-muted small mb-4">Sign in to manage employees, leaves, attendance, and payroll.</p>
                {error && (
                  <Alert variant="danger" className="text-start">
                    {error}
                  </Alert>
                )}
                <form onSubmit={handleSubmit}>
                  <InputGroup className="mb-3">
                    <InputGroup.Text>
                      <FeatherIcon icon="mail" size={16} />
                    </InputGroup.Text>
                    <Form.Control
                      type="email"
                      placeholder="Work email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </InputGroup>
                  <InputGroup className="mb-4">
                    <InputGroup.Text>
                      <FeatherIcon icon="lock" size={16} />
                    </InputGroup.Text>
                    <Form.Control
                      type="password"
                      placeholder="Password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </InputGroup>
                  <Button type="submit" className="w-100 btn-primary mb-3" disabled={submitting}>
                    {submitting ? 'Signing in…' : 'Sign In'}
                  </Button>
                </form>
                <p className="mb-0 text-muted small">
                  Don&apos;t have an account?{' '}
                  <NavLink to="/register" className="fw-semibold">
                    Create account
                  </NavLink>
                </p>
              </Card.Body>
            </Col>
          </Row>
        </Card>
      </div>
    </div>
  );
}
