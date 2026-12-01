/** Text with a light sheen sweeping across it (ReactBits style). */
export default function ShinyText({ children, className = '', speed = 4, disabled = false }) {
  return (
    <span
      className={`rb-shiny ${disabled ? 'rb-shiny--static' : ''} ${className}`}
      style={{ animationDuration: `${speed}s` }}
    >
      {children}
    </span>
  );
}
