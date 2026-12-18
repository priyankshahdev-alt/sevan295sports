import { cn } from "@/lib/utils";

export type PillarStripItem = {
  letter: string;
  title: string;
  description?: string;
};

export function PillarStrip({
  items,
  ariaLabel,
  columnsClassName = "grid-cols-2 sm:grid-cols-4 lg:grid-cols-7",
  className,
}: {
  items: PillarStripItem[];
  ariaLabel: string;
  columnsClassName?: string;
  className?: string;
}) {
  return (
    <ul
      aria-label={ariaLabel}
      className={cn(
        "grid gap-px border-t border-white/10 bg-white/15",
        columnsClassName,
        className,
      )}
    >
      {items.map((item, index) => (
        <li
          key={`${item.letter}-${item.title}-${index}`}
          className="group relative flex min-w-0 flex-col bg-ink px-4 py-4 transition-colors duration-300 hover:bg-[#121210] sm:px-5 sm:py-5"
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden
              className="font-display text-[28px] font-extrabold leading-none tracking-[-0.04em] text-accent transition-transform duration-300 group-hover:scale-105 sm:text-[32px]"
            >
              {item.letter}
            </span>
            <span className="min-w-0 text-[10px] font-bold uppercase leading-tight tracking-[0.14em] text-white sm:text-[11px]">
              {item.title}
            </span>
          </div>
          {item.description ? (
            <p className="mt-2.5 text-[11px] leading-[1.6] text-white/60">{item.description}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
