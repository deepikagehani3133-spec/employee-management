import PropTypes from 'prop-types';
import { APP_NAME, APP_TAGLINE } from 'config/constant';

export default function BrandLogo({ name, variant = 'dark', showTagline = false, size = 34 }) {
  const isLight = variant === 'light';
  const titleColor = isLight ? '#ffffff' : '#1e293b';
  const subtitleColor = isLight ? 'rgba(255,255,255,0.72)' : '#64748b';
  const displayName = name || APP_NAME;

  return (
    <span className="d-inline-flex align-items-center gap-2 text-decoration-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect width="40" height="40" rx="10" fill={isLight ? '#4f7cff' : '#3b5bdb'} />
        <circle cx="16" cy="14" r="4.2" fill="#ffffff" />
        <path
          d="M9.5 27.5C9.5 23.634 12.41 20.5 16 20.5C19.59 20.5 22.5 23.634 22.5 27.5"
          stroke="#ffffff"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="26.5" cy="16.5" r="3" fill="rgba(255,255,255,0.85)" />
        <path
          d="M24 27.5C24 24.7 25.55 22.5 28 22.5C29.8 22.5 31 23.7 31.3 25.5"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <span className="d-flex flex-column lh-sm text-start">
        <span style={{ color: titleColor, fontWeight: 700, fontSize: size >= 38 ? '1.15rem' : '0.98rem', letterSpacing: '-0.01em' }}>
          {displayName}
        </span>
        {showTagline && <span style={{ color: subtitleColor, fontSize: '0.72rem', fontWeight: 500 }}>{APP_TAGLINE}</span>}
      </span>
    </span>
  );
}

BrandLogo.propTypes = {
  name: PropTypes.string,
  variant: PropTypes.oneOf(['light', 'dark']),
  showTagline: PropTypes.bool,
  size: PropTypes.number
};
