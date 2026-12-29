/** Fades between sections of the app, such as from the library to Settings. */
export default function SectionTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-[fade_0.3s_ease_backwards]">{children}</div>;
}
