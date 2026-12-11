import { useEffect, useMemo, useRef, useState } from "react";

/**
 * Galileo's 1610 anagram turns into the sentence he was hiding. Both strings
 * use exactly the same letters (u and v were one letter in his Latin), so each
 * letter really flies from its place in the anagram to its place in the
 * sentence.
 */
const ANAGRAM = "smaismrmilmepoetaleumibunenugttauiras";
const WORDS = ["altissimum", "planetam", "tergeminum", "observavi"];

const norm = (c: string) => (c === "v" ? "u" : c);

type Glyph = { char: string; from: number; to: number; word: number; idx: number };

function buildGlyphs(): Glyph[] {
  const target: { char: string; word: number; idx: number; pos: number }[] = [];
  let pos = 0;
  WORDS.forEach((w, wi) =>
    [...w].forEach((c, ci) => target.push({ char: c, word: wi, idx: ci, pos: pos++ })),
  );
  const used = new Set<number>();
  return [...ANAGRAM].map((c, from) => {
    const t = target.find((x) => !used.has(x.pos) && norm(x.char) === norm(c))!;
    used.add(t.pos);
    return { char: t.char, from, to: t.pos, word: t.word, idx: t.idx };
  });
}

export function Anagram() {
  const glyphs = useMemo(buildGlyphs, []);
  const [solved, setSolved] = useState(false);
  const [typeset, setTypeset] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [cell, setCell] = useState(22);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = window.setTimeout(() => setSolved(true), reduce ? 0 : 3400);
    const b = window.setTimeout(() => setTypeset(true), reduce ? 0 : 3400 + 2700);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);

  useEffect(() => {
    const measure = () => {
      const w = boxRef.current?.clientWidth ?? 800;
      setCell(Math.max(7, Math.min(26, w / 40)));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Anagram: one line, centred. Sentence: two lines of two words each.
  const lineWidth = ANAGRAM.length * cell;
  const lines = [
    [0, 1],
    [2, 3],
  ];
  const wordX = (w: number) => {
    const line = lines.find((l) => l.includes(w))!;
    const widths = line.map((i) => WORDS[i].length * cell * 1.25);
    const total = widths.reduce((a, b) => a + b, 0) + cell * 1.4;
    let x = (lineWidth - total) / 2;
    for (const i of line) {
      if (i === w) return x;
      x += WORDS[i].length * cell * 1.25 + cell * 1.4;
    }
    return x;
  };

  return (
    <div className="fl-anagram" ref={boxRef}>
      <div
        className={`fl-anagram-stage${typeset ? " is-text" : ""}`}
        style={{ width: lineWidth, height: cell * 4.4 }}
        role="img"
        aria-label={
          solved
            ? "Altissimum planetam tergeminum observavi: I have observed the highest planet three-formed"
            : "smaismrmilmepoetaleumibunenugttauiras"
        }
      >
        {glyphs.map((g) => {
          const line = lines.findIndex((l) => l.includes(g.word));
          const x = solved ? wordX(g.word) + g.idx * cell * 1.25 : g.from * cell;
          const y = solved ? line * cell * 2.1 + cell * 0.3 : cell * 1.3;
          const delay = solved ? (g.from * 37) % 900 : 0;
          return (
            <span
              key={g.from}
              className={`fl-glyph${solved ? " is-solved" : ""}`}
              style={{
                transform: `translate(${x}px, ${y}px)`,
                transitionDelay: `${delay}ms`,
                fontSize: solved ? cell * 1.5 : cell * 1.05,
              }}
            >
              {solved ? g.char : ANAGRAM[g.from]}
            </span>
          );
        })}
        <div
          className={`fl-anagram-sentence${typeset ? " is-on" : ""}`}
          style={{ fontSize: cell * 1.5, lineHeight: `${cell * 2.1}px`, paddingTop: cell * 0.05 }}
          aria-hidden="true"
        >
          <span>Altissimum planetam</span>
          <span>tergeminum observavi</span>
        </div>
      </div>
      <p className={`fl-anagram-gloss${solved ? " is-on" : ""}`}>
        “I have observed the highest planet three-formed.” Galileo, 1610, hiding
        Saturn’s rings in plain sight until he was sure.
      </p>
    </div>
  );
}
