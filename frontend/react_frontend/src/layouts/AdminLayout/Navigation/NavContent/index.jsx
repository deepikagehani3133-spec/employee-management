import PropTypes from 'prop-types';
import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

// react-bootstrap
import { ListGroup } from 'react-bootstrap';

// project imports
import NavGroup from './NavGroup';
import BrandLogo from 'components/BrandLogo';
import { ConfigContext } from 'contexts/ConfigContext';
import { AuthContext } from 'contexts/AuthContext';
import { getSystemSettings } from 'api/settings';
import { APP_NAME } from 'config/constant';

// third party
import SimpleBar from 'simplebar-react';

// -----------------------|| NAV CONTENT ||-----------------------//

export default function NavContent({ navigation, activeNav }) {
  const configContext = useContext(ConfigContext);
  const { hasPermission, token } = useContext(AuthContext);
  const [companyName, setCompanyName] = useState(APP_NAME);

  const { collapseLayout } = configContext.state;

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const s = await getSystemSettings();
        if (!cancelled && s?.companyName) {
          setCompanyName(s.companyName);
        }
      } catch {
        // fallback to APP_NAME
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const filterByPermission = (items = []) =>
    items
      .filter((item) => {
        if (!item.permissions || item.permissions.length === 0) return true;
        return hasPermission(...item.permissions);
      })
      .map((item) => (item.children ? { ...item, children: filterByPermission(item.children) } : item))
      .filter((item) => item.type !== 'group' || (item.children && item.children.length > 0));

  const visibleNavigation = filterByPermission(navigation);

  const navItems = visibleNavigation.map((item) => {
    let navItem = <></>;
    switch (item.type) {
      case 'group':
        if (activeNav) {
          navItem = (
            <div key={`nav-group-${item.id}`}>
              <NavGroup group={item} />
            </div>
          );
        } else {
          navItem = <NavGroup group={item} key={`nav-group-${item.id}`} />;
        }
        return navItem;
      default:
        return false;
    }
  });

  let navContentNode = (
    <SimpleBar style={{ height: 'calc(100vh - 70px)' }}>
      <ListGroup variant="flush" as="ul" bsPrefix=" " className="pc-navbar">
        {navItems}
      </ListGroup>
    </SimpleBar>
  );

  if (collapseLayout) {
    navContentNode = (
      <ListGroup variant="flush" as="ul" bsPrefix=" " className="pc-navbar">
        {navItems}
      </ListGroup>
    );
  }

  return (
    <>
      <div className="m-header">
        <Link to="/dashboard" className="b-brand text-decoration-none">
          <BrandLogo name={companyName} variant="light" size={32} />
        </Link>
      </div>
      <div className="navbar-content next-scroll">{navContentNode}</div>
    </>
  );
}

NavContent.propTypes = { navigation: PropTypes.any, activeNav: PropTypes.any };
