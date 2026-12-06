// "8 dari 10" drawn literally: ten boxes, eight filled. No axis to learn.
export default function TenBoxes({ filled }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${filled} dari 10 pembeli`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={`h-3.5 w-2.5 rounded-[2px] border ${i < filled ? "border-base bg-base" : "border-context bg-ground"}`} />
      ))}
    </span>
  );
}
