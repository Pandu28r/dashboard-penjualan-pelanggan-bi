import ActionLink from "@/components/ui/ActionLink.jsx";
import SectionTitle from "@/components/ui/SectionTitle.jsx";

// "Kerjakan minggu ini": the few actions that follow from the numbers, each linked to its details.
export function ActionPanel({ title, className = "", children }) {
  return (
    <aside aria-labelledby="todo" className={`self-start rounded-panel bg-panel p-5 ${className}`}>
      <SectionTitle id="todo">{title}</SectionTitle>
      <ul className="m-0 mt-4 list-none space-y-5 p-0">{children}</ul>
    </aside>
  );
}

export function ActionItem({ lead, href, linkLabel, children }) {
  return (
    <li>
      <p className="m-0"><b>{lead}</b> {children}</p>
      <ActionLink href={href}>{linkLabel}</ActionLink>
    </li>
  );
}
