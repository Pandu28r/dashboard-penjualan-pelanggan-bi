import Button from "@/components/ui/Button.jsx";
import { fmt } from "@/lib/format.js";

// Long lists start with the top N; this toggles between the top N and everything.
export default function ShowMoreToggle({ expanded, onToggle, total, top = 10, noun }) {
  return (
    <Button variant="link" className="mt-3" onClick={onToggle} aria-expanded={expanded}>
      {expanded ? `Tampilkan ${top} teratas saja` : `Tampilkan semua ${fmt(total)} ${noun}`}
    </Button>
  );
}
