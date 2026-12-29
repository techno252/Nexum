/**
 * Each page settles into place as you arrive, so moving around feels like one continuous app
 * rather than a series of reloads. Filters and searches change the address without replaying it.
 */
export default function PageTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-enter">{children}</div>;
}
