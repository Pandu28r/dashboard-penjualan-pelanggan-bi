// Every page opens the same way: the conclusion as one sentence, then a short paragraph on why.
export default function PageHeader({ title, children }) {
  return (
    <>
      <h2 className="m-0 max-w-[36ch] text-balance conclusion font-bold">{title}</h2>
      {children && <p className="mb-0 mt-4 max-w-[70ch] text-muted">{children}</p>}
    </>
  );
}
