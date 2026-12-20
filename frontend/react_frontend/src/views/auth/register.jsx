// Register view. Mirrors login.jsx: validates locally that password is at
// least 8 chars, calls AuthContext.register, and navigates on success.
// Backend returns 409 DUPLICATE_KEY if the email is already taken; the
// Alert surfaces that without any special handling here.
import { useContext, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

// react-bootstrap
import { Alert, Button, Card, Col, Form, InputGroup, Row } from 'react-bootstrap';

// third party
import FeatherIcon from 'feather-icons-react';

// project imports
import { AuthContext } from 'contexts/AuthContext';

// assets
import logoDark from 'assets/images/logo-dark.svg';

// -----------------------|| SignUp 1 ||-----------------------//

export default function SignUp1() {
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
      navigate('/dashboard/sales', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-content text-center">
        <Card className="borderless">
          <Row className="align-items-center text-center">
            <Col>
              <Card.Body className="card-body">
                <img src={logoDark} alt="" className="img-fluid mb-4" />
                <h4 className="mb-3 f-w-400">Sign up</h4>
                {error && (
                  <Alert variant="danger" className="text-left">
                    {error}
                  </Alert>
                )}
                <form onSubmit={handleSubmit}>
                  <InputGroup className="mb-3">
                    <InputGroup.Text>
                      <FeatherIcon icon="user" />
                    </InputGroup.Text>
                    <Form.Control type="text" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
                  </InputGroup>
                  <InputGroup className="mb-3">
                    <InputGroup.Text>
                      <FeatherIcon icon="mail" />
                    </InputGroup.Text>
                    <Form.Control
                      type="email"
                      placeholder="Email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </InputGroup>
                  <InputGroup className="mb-4">
                    <InputGroup.Text>
                      <FeatherIcon icon="lock" />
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
                  <Button type="submit" className="btn-block mb-4" disabled={submitting}>
                    {submitting ? 'Creating…' : 'Sign up'}
                  </Button>
                </form>
                <p className="mb-2">
                  Already have an account?{' '}
                  <NavLink to="/login" className="f-w-400">
                    Signin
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
