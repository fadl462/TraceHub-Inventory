/** Official TraceHub logo with a subtle animated radar sweep.
 * `size` is the full logo height when withWordmark is true, or icon size otherwise.
 */
export default function TraceHubMark({ size = 44, withWordmark = false, tone = 'color', animate = true, className = '' }) {
  const logoSrc = tone === 'white'
    ? '/branding/tracehub-horizontal-white.png'
    : '/branding/tracehub-horizontal-color.png';
  const radarSrc = '/branding/tracehub-radar.png';
  const logoWidth = size * (6350 / 1864);

  return (
    <span
      className={`th-brand-mark ${withWordmark ? 'th-brand-mark-full' : 'th-brand-mark-icon'} ${animate ? 'th-brand-mark-animated' : ''} ${className}`}
      style={{ '--th-brand-size': `${size}px`, '--th-brand-width': `${logoWidth}px` }}
      aria-label="TraceHub Inventory"
      role="img"
    >
      {withWordmark ? (
        <img className="th-brand-artwork" src={logoSrc} alt="" draggable="false" />
      ) : (
        <img className="th-brand-artwork" src={radarSrc} alt="" draggable="false" />
      )}
      <span className="th-brand-sweep" aria-hidden="true" />
    </span>
  );
}
