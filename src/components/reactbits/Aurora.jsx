/** Soft aurora background made of drifting blurred blobs (ReactBits style). */
export default function Aurora({ className = '' }) {
  return (
    <div className={`rb-aurora ${className}`} aria-hidden="true">
      <span className="rb-aurora__blob rb-aurora__blob--1" />
      <span className="rb-aurora__blob rb-aurora__blob--2" />
      <span className="rb-aurora__blob rb-aurora__blob--3" />
    </div>
  );
}
