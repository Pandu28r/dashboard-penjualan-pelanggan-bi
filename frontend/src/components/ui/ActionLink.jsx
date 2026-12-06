// Link from an action to the page that holds its details.
export default function ActionLink({ href, children }) {
  return <a href={href} className="mt-1 inline-block font-semibold text-base underline underline-offset-2">{children}</a>;
}
