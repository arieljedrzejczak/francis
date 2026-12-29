// Turns the name into shapes, straight from the site's own font, when the site is built.
// Why shapes and not text: the giant name must touch both edges of the page exactly, and the dot
// over the "i" has to be its own shape, because pictures open from it and return to it.
import { openSync, type Font } from 'fontkit';

const FONT = 'public/fonts/overused-grotesk/overused-grotesk-latin-500-normal.woff2';
const TRACKING = -0.026; // letter spacing at this size, in em

type Command = { command: string; args: number[] };
export type Box = { x: number; y: number; width: number; height: number };
export type Wordmark = { width: number; height: number; letters: { char: string; d: string }[]; dot: Box & { d: string }; baseline: number; size: number };

const round = (n: number) => Math.round(n * 10) / 10;
const LETTER = { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' } as Record<string, string>;

/** Font units (y up) to page units (y down), moved by x and y. */
const toPath = (commands: Command[], x: number, y: number) =>
  commands.map(({ command, args }) => LETTER[command] + args.map((n, i) => round(i % 2 ? y - n : x + n)).join(' ')).join('');

const contours = (commands: Command[]) =>
  commands.reduce<Command[][]>((all, c) => (c.command === 'moveTo' ? all.push([c]) : all.at(-1)!.push(c), all), []);

const bounds = (commands: Command[]) => {
  const xs = commands.flatMap((c) => c.args.filter((_, i) => !(i % 2)));
  const ys = commands.flatMap((c) => c.args.filter((_, i) => i % 2));
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
};

export function wordmark(name: string): Wordmark {
  const font = openSync(FONT) as Font;
  const em = font.unitsPerEm;
  // The first i or j lends its dot. A name without one ends with a full stop instead.
  const dotted = [...name].findIndex((c) => 'ij'.includes(c));
  const text = dotted < 0 ? `${name}.` : name;
  const run = font.layout(text);

  let pen = 0;
  const shapes = run.glyphs.map((glyph, i) => {
    const commands = glyph.path.commands as Command[];
    const shape = { char: text[i], commands, x: pen + run.positions[i].xOffset };
    pen += run.positions[i].xAdvance + TRACKING * em;
    return shape;
  });

  const last = shapes.length - 1;
  const isDot = (i: number, c: Command[]) => (dotted < 0 ? i === last : i === dotted && bounds(c).bottom > font.xHeight);
  const boxes = shapes.filter((s) => s.commands.length).map((s) => ({ ...bounds(s.commands), x: s.x }));
  const left = Math.min(...boxes.map((b) => b.x + b.left));
  const right = Math.max(...boxes.map((b) => b.x + b.right));
  const top = Math.max(...boxes.map((b) => b.top));
  const bottom = Math.min(...boxes.map((b) => b.bottom));

  let dot: Wordmark['dot'] | undefined;
  const letters = shapes.map((s, i) => {
    const parts = contours(s.commands);
    const point = parts.find((c) => isDot(i, c));
    if (point) {
      const b = bounds(point);
      dot = { x: round(s.x - left + b.left), y: round(top - b.top), width: round(b.right - b.left), height: round(b.top - b.bottom), d: toPath(point, s.x - left, top) };
    }
    return { char: s.char, d: parts.filter((c) => c !== point).map((c) => toPath(c, s.x - left, top)).join('') };
  });

  return { width: round(right - left), height: round(top - bottom), baseline: round(top), size: em, letters: letters.filter((l) => l.d), dot: dot! };
}
