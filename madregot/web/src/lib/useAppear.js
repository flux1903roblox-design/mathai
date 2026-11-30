// A chart draws as it comes into view, not while it is still below the fold (v7): useAppear gives the element's ref and
// whether a third of it has been on the screen yet. Once seen it stays seen, so the drawing never runs twice. With no
// IntersectionObserver it is seen at once. The CSS pauses a chart's animation until its data-in attribute is set
// (styles/report.css), and plays none at all under reduced motion.
import { useEffect, useRef, useState } from 'react';

export function useAppear() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return undefined;
    if (typeof IntersectionObserver !== 'function') { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);
  return [ref, seen];
}
