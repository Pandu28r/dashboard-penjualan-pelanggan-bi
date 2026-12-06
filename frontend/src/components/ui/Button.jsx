// Four button looks, one per role. "link" buttons look like links but act in place (show more, reset).
const VARIANT = {
  primary: "min-h-10 rounded-control border border-base bg-base px-4 text-small font-semibold text-ground hover:bg-ord-1",
  secondary: "rounded-control border border-rule bg-ground px-3 py-1 text-small text-ink hover:border-muted",
  link: "min-h-10 border-0 bg-transparent px-0 text-body font-semibold text-base underline underline-offset-2",
  linkSmall: "min-h-9 border-0 bg-transparent px-0 text-small font-semibold text-base underline underline-offset-2",
};

export default function Button({ variant = "secondary", className = "", ...props }) {
  return <button type="button" className={`cursor-pointer ${VARIANT[variant]} ${className}`} {...props} />;
}
