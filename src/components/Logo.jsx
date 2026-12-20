import { Link } from 'react-router-dom';

// Animated ePlanner mark: the "e" is drawn once on load, an event "ping" dot lands, the wordmark follows.
// Hovering replays the draw. Clicking anywhere on the logo goes to the Home page ("/").
const E_PATH = 'M11.5 21.2H28.5C28.5 15.9 25 12.6 20 12.6C15 12.6 11.5 16.2 11.5 20.4C11.5 25.2 15.2 28.4 20 28.4C23 28.4 25.4 27.2 27 25.2';

export function LogoMark({ size = 40, theme = 'light', animated = true, className = '' }) {
  const tile = theme === 'dark' ? '#5ff28b' : '#0e2515';
  const stroke = theme === 'dark' ? '#0e2515' : '#5ff28b';
  const dot = theme === 'dark' ? '#0e2515' : '#8bf9f2';
  return (
    <svg className={`logo-mark ${animated ? 'is-animated' : ''} ${className}`} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill={tile} />
      <path className="logo-e" d={E_PATH} pathLength="1" fill="none" stroke={stroke} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="logo-ring" cx="30.5" cy="10" r="2.5" fill="none" stroke={theme === 'dark' ? '#0e2515' : '#8bf9f2'} strokeWidth="1.2" />
      <circle className="logo-dot" cx="30.5" cy="10" r="2.5" fill={dot} />
    </svg>
  );
}

export default function Logo({ theme = 'light', size = 38, mark = false, animated = true, to = '/', onClick }) {
  const inner = (
    <>
      <LogoMark size={size} theme={theme} animated={animated} />
      {!mark && <span className={`logo-word ${theme}`} style={{ fontSize: size * 0.58 }}>ePlanner</span>}
    </>
  );
  return (
    <Link to={to} className="logo" aria-label="ePlanner - go to home page" onClick={onClick}>{inner}</Link>
  );
}
