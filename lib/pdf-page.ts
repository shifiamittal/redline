import type { PDFPageProxy } from "pdfjs-dist";

type Operations = typeof import("pdfjs-dist").OPS;
type Matrix = readonly [number, number, number, number, number, number];

/** What a page draws, as opposed to the text it says it has. */
export type PageDrawing = {
  hasPicture: boolean;
  /** Pictures cover at least half of the page. */
  isMostlyPicture: boolean;
  /** Characters that aren't spaces, drawn so that nobody can see them. */
  hiddenCharacters: number;
  /** Characters that aren't spaces, seen on top of any picture that covers most of the page. */
  shownCharacters: number;
  /** Characters in form answers and comments, which pdf.js leaves out of the page's text. */
  addedCharacters: number;
};

const NO_CHANGE: Matrix = [1, 0, 0, 1, 0, 0];
/** How the next thing is drawn. `fill` and `outline` are how solid it is: 0 can't be seen. */
type State = { matrix: Matrix; mode: number; fill: number; outline: number };
const START: State = { matrix: NO_CHANGE, mode: 0, fill: 1, outline: 1 };

/**
 * Scanning programs hide the words they guessed in two ways. Most draw them with
 * neither a fill nor an outline (modes 3 and 7). Apple's draw them fully see-through.
 */
function isHidden({ mode, fill, outline }: State): boolean {
  const isFilled = [0, 2, 4, 6].includes(mode) && fill > 0;
  const isOutlined = [1, 2, 5, 6].includes(mode) && outline > 0;
  return !isFilled && !isOutlined;
}

/** The page is checked at this many points across and down. */
const GRID = 20;

/**
 * Follows a page's drawing steps to see where its pictures are and whether its
 * text can be seen. A page with a letterhead or a background picture has text on
 * top that a person can read. A scanned page is a picture with hidden text.
 */
export async function lookAtPage(page: PDFPageProxy, ops: Operations): Promise<PageDrawing> {
  const { fnArray, argsArray } = await page.getOperatorList();
  const [x0, y0, x1, y1] = page.view as [number, number, number, number];
  const covered = new Set<number>();
  const drawing = { hasPicture: false, isMostlyPicture: false, hiddenCharacters: 0, shownCharacters: 0, addedCharacters: 0 };
  let isAnnotation = false;
  let state = { ...START };
  const saved: State[] = [];

  /** A picture fills the square from 0 to 1, wherever the matrix puts that. */
  function addPicture(matrix: Matrix): void {
    drawing.hasPicture = true;
    const [a, b, c, d, e, f] = matrix;
    const size = a * d - b * c;
    if (!size) return;
    for (let point = 0; point < GRID * GRID; point++) {
      const x = x0 + ((point % GRID + 0.5) / GRID) * (x1 - x0) - e;
      const y = y0 + ((Math.floor(point / GRID) + 0.5) / GRID) * (y1 - y0) - f;
      const across = (d * x - c * y) / size;
      const up = (a * y - b * x) / size;
      if (across >= 0 && across <= 1 && up >= 0 && up <= 1) covered.add(point);
    }
    if (!drawing.isMostlyPicture && covered.size >= (GRID * GRID) / 2) {
      drawing.isMostlyPicture = true;
      // What came before may be underneath.
      drawing.shownCharacters = 0;
    }
  }

  for (let i = 0; i < fnArray.length; i++) {
    const args = argsArray[i];
    switch (fnArray[i]) {
      case ops.save:
      case ops.beginGroup:
        saved.push({ ...state });
        break;
      case ops.restore:
      case ops.endGroup:
      case ops.paintFormXObjectEnd:
        state = saved.pop() ?? state;
        break;
      case ops.paintFormXObjectBegin:
        saved.push({ ...state });
        if (args[0]) state.matrix = multiply(state.matrix, args[0]);
        break;
      case ops.endAnnotation:
        isAnnotation = false;
        break;
      case ops.beginAnnotation:
        isAnnotation = true;
        state = { ...START, matrix: multiply(args[2] ?? NO_CHANGE, args[3] ?? NO_CHANGE) };
        break;
      case ops.transform:
        state.matrix = multiply(state.matrix, args);
        break;
      case ops.setTextRenderingMode:
        state.mode = args[0];
        break;
      case ops.setGState:
        for (const [name, value] of args[0]) {
          if (name === "ca") state.fill = value;
          if (name === "CA") state.outline = value;
        }
        break;
      case ops.showText: {
        const count = countCharacters(args[0]);
        if (isAnnotation) drawing.addedCharacters += count;
        else if (isHidden(state)) drawing.hiddenCharacters += count;
        else drawing.shownCharacters += count;
        break;
      }
      case ops.paintImageXObject:
      case ops.paintInlineImageXObject:
      case ops.paintImageMaskXObject:
      case ops.paintSolidColorImageMask:
        addPicture(state.matrix);
        break;
      // pdf.js joins runs of small pictures, such as a page scanned in strips, into one step.
      case ops.paintImageXObjectRepeat:
        for (const [x, y] of pairs(args[3])) addPicture(multiply(state.matrix, [args[1], 0, 0, args[2], x, y]));
        break;
      case ops.paintImageMaskXObjectRepeat:
        for (const [x, y] of pairs(args[5])) addPicture(multiply(state.matrix, [args[1], args[2], args[3], args[4], x, y]));
        break;
      case ops.paintInlineImageXObjectGroup:
        for (const { transform } of args[1]) addPicture(multiply(state.matrix, transform));
        break;
      case ops.paintImageMaskXObjectGroup:
        for (const { transform } of args[0]) addPicture(multiply(state.matrix, transform));
        break;
    }
  }
  return drawing;
}

function countCharacters(glyphs: ({ unicode?: string } | number | null)[]): number {
  return glyphs.filter((glyph) => typeof glyph === "object" && glyph?.unicode?.trim()).length;
}

function multiply([a, b, c, d, e, f]: Matrix, [g, h, i, j, k, l]: Matrix): Matrix {
  return [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
}

function pairs(numbers: ArrayLike<number>): [number, number][] {
  return Array.from({ length: numbers.length / 2 }, (_, i) => [numbers[i * 2]!, numbers[i * 2 + 1]!]);
}
