export default function TraceHubMark({ size = 44, withWordmark = false, tone = 'color', animate = false, className = '' }) {
  const source = tone === 'white' ? '/branding/tracehub-logo-horizontal-white.png' : '/branding/tracehub-logo-horizontal.png';
  if (withWordmark) return <img src={source} alt="TraceHub Inventory" className={className} style={{ height: size, width: 'auto', maxWidth: 'min(100%, 240px)', objectFit: 'contain' }} />;
  return <img src="/branding/tracehub-icon.png" alt="TraceHub" className={className} style={{ width: size, height: size, objectFit: 'contain' }} />;
}
