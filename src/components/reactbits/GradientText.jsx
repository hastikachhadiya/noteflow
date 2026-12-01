const DEFAULT_COLORS = ['#34d399', '#10b981', '#0ea5e9', '#8b5cf6', '#34d399'];

/** Animated gradient text (ReactBits style). */
export default function GradientText({ children, className = '', colors = DEFAULT_COLORS, speed = 7 }) {
  return (
    <span
      className={`rb-gradient-text ${className}`}
      style={{ backgroundImage: `linear-gradient(90deg, ${colors.join(', ')})`, animationDuration: `${speed}s` }}
    >
      {children}
    </span>
  );
}
