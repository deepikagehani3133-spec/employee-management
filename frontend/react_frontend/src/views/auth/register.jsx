// Register view. Submits to POST /api/auth/register via AuthContext.
import { useContext, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

import { Alert, Button, Card, Col, Form, InputGroup, Row } from 'react-bootstrap';
import FeatherIcon from 'feather-icons-react';

import BrandLogo from 'components/BrandLogo';
import { AuthContext } from 'contexts/AuthContext';

export default function SignUp() {
  const { register } = useContext(AuthContext);
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register({ name, email, password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed');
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
                <h4 className="mb-1 fw-semibold">Create your account</h4>
                <p className="text-muted small mb-4">Join your organization&apos;s employee portal.</p>
                {error && (
                  <Alert variant="danger" className="text-start">
                    {error}
                  </Alert>
                )}
                <form onSubmit={handleSubmit}>
                  <InputGroup className="mb-3">
                    <InputGroup.Text>
                      <FeatherIcon icon="user" size={16} />
                    </InputGroup.Text>
                    <Form.Control type="text" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
                  </InputGroup>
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
                      placeholder="Password (min 8 characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                    />
                  </InputGroup>
                  <Button type="submit" className="w-100 btn-primary mb-3" disabled={submitting}>
                    {submitting ? 'Creating account…' : 'Create Account'}
                  </Button>
                </form>
                <p className="mb-0 text-muted small">
                  Already have an account?{' '}
                  <NavLink to="/login" className="fw-semibold">
                    Sign in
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
