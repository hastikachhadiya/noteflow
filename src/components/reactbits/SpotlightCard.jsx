import { useRef } from 'react';

/**
 * Pointer-tracking spotlight card (ReactBits style, lightweight).
 * Renders a radial glow + glowing border that follow the cursor.
 */
export default function SpotlightCard({
  as: Tag = 'div',
  className = '',
  children,
  style,
  spotlightColor = 'rgba(16, 185, 129, .22)',
  borderColor = 'rgba(16, 185, 129, .75)',
  size = 260,
  ...rest
}) {
  const ref = useRef(null);
  const frame = useRef(0);

  const onPointerMove = (event) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty('--rb-x', `${x}px`);
      el.style.setProperty('--rb-y', `${y}px`);
    });
  };

  return (
    <Tag
      ref={ref}
      onPointerMove={onPointerMove}
      className={`rb-spotlight ${className}`}
      style={{ '--rb-color': spotlightColor, '--rb-border': borderColor, '--rb-size': `${size}px`, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
