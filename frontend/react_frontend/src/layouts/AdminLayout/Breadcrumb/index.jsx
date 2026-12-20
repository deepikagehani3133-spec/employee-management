import { useEffect, useState } from 'react';
import { Col, ListGroup, Row } from 'react-bootstrap';
import { Link, useLocation } from 'react-router-dom';

import navigation from 'menu-items';
import { APP_NAME, BASE_TITLE } from 'config/constant';

// -----------------------|| BREADCRUMB ||-----------------------//

export default function Breadcrumb() {
  const [currentItem, setCurrentItem] = useState(null);
  const location = useLocation();

  useEffect(() => {
    let matched = null;
    const path = location.pathname;

    const walk = (items = []) => {
      for (const entry of items) {
        if (
          entry.type === 'item' &&
          entry.url &&
          (path === entry.url || (entry.url !== '/dashboard' && path.startsWith(`${entry.url}/`)))
        ) {
          matched = entry;
          return;
        }
        if (entry.children) walk(entry.children);
      }
    };

    walk(navigation.items);
    if (!matched && path === '/') {
      matched = { title: 'Dashboard', url: '/dashboard', type: 'item' };
    }
    setCurrentItem(matched);
    document.title = matched ? `${matched.title}${BASE_TITLE}` : APP_NAME;
  }, [location.pathname]);

  if (!currentItem || currentItem.breadcrumbs === false) {
    return null;
  }

  return (
    <div className="page-header">
      <div className="page-block">
        <Row className="align-items-center">
          <Col md={12}>
            <div className="page-header-title">
              <h5 className="m-b-10">{currentItem.title}</h5>
            </div>
            <ListGroup as="ul" bsPrefix=" " className="breadcrumb">
              <ListGroup.Item as="li" bsPrefix=" " className="breadcrumb-item">
                <Link to="/dashboard">Home</Link>
              </ListGroup.Item>
              <ListGroup.Item as="li" bsPrefix=" " className="breadcrumb-item active">
                {currentItem.title}
              </ListGroup.Item>
            </ListGroup>
          </Col>
        </Row>
      </div>
    </div>
  );
}
