/**
 * Renders the app's own components to HTML, so a test can read the words a
 * person is shown. Node strips types but not JSX, so TypeScript compiles .tsx
 * files as they load. Every class in a CSS module is named after itself.
 */
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

registerHooks({
  // Next.js finds "next/link" by itself, and Node needs the whole file name.
  resolve: (specifier, context, nextResolve) => nextResolve(/^next\/\w+$/.test(specifier) ? `${specifier}.js` : specifier, context),
  load(url, context, nextLoad) {
    if (url.endsWith(".module.css")) {
      return { format: "module", shortCircuit: true, source: "export default new Proxy({}, { get: (_, name) => name });" };
    }
    if (!url.endsWith(".tsx")) return nextLoad(url, context);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 },
    });
    return { format: "module", shortCircuit: true, source: outputText };
  },
});

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { AnalysisResult } = await import("../../app/components/analysis-result.tsx");
const { ResultHead } = await import("../../app/components/result-parts.tsx");
const { ConfirmLink } = await import("../../app/components/confirm-link.tsx");
const { SampleFlags } = await import("../../app/(landing)/sample-flags.tsx");
const { SampleSheet } = await import("../../app/(landing)/sample-sheet.tsx");
const { AnswerTo } = await import("../../app/components/question-box.tsx");

type ResultProps = Parameters<typeof AnalysisResult>[0];

export function renderResult(props: ResultProps): string {
  return renderToStaticMarkup(createElement(AnalysisResult, props));
}

export function renderResultHead(props: Parameters<typeof ResultHead>[0]): string {
  return renderToStaticMarkup(createElement(ResultHead, props));
}

export function renderAnswer(props: Parameters<typeof AnswerTo>[0]): string {
  return renderToStaticMarkup(createElement(AnswerTo, props));
}

export function renderConfirmLink(props: Parameters<typeof ConfirmLink>[0]): string {
  return renderToStaticMarkup(createElement(ConfirmLink, props));
}

/** The sheet and the list of flags on the landing page. */
export function renderSample(sample: Parameters<typeof SampleSheet>[0]["sample"]): string {
  return renderToStaticMarkup(createElement(SampleSheet, { sample })) + renderToStaticMarkup(createElement(SampleFlags, { sample }));
}

/** The words alone, as a reader would meet them. */
export function wordsIn(html: string): string {
  return html
    .replace(/<\/?(?:p|li|h[23]|div|button|blockquote|ol|ul|section)\b[^>]*>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x27;|’/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n");
}
