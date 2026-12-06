export default function SectionTitle({ id, className = "", children }) {
  return <h3 id={id} className={`m-0 text-title font-bold ${className}`}>{children}</h3>;
}
