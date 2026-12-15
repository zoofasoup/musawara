// A blur that grows smoothly toward one edge: five layers of doubling blur, each visible through a gradient window.
// Use it behind floating phone chrome (top bar, tab bar). Decorative only, it never takes a tap. Styles: `.pblur` in index.css.
import type { CSSProperties } from "react";

const N = 5;

export function ProgressiveBlur({ edge, className = "" }: { edge: "top" | "bottom"; className?: string }) {
  return (
    <div aria-hidden data-edge={edge} className={`pblur ${className}`}>
      {Array.from({ length: N }, (_, i) => {
        // the strongest layer holds over the first half (where the bar's content sits) and fades by 80%; weaker ones reach further
        const hi = 0.5 + (N - 1 - i) * 0.1;
        const style = { "--b": `${1.5 * 2 ** i}px`, "--hi": `${hi * 100}%`, "--lo": `${(hi + 0.3) * 100}%` } as CSSProperties;
        return <span key={i} style={style} />;
      })}
    </div>
  );
}
