export function Logo({ compact = false }) {
  return (
    <div className={`logo-lockup ${compact ? 'compact' : ''}`}>
      <img src="./my-pharma-logo.png" alt="My Pharma" />
      {!compact && (
        <div>
          <b>My Pharma</b>
          <span>Apotek Lindo Farma</span>
        </div>
      )}
    </div>
  );
}
