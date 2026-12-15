import { useMemo, useState } from "react";
import { createFit, createWrap, type FitOptions } from "@tonybonet/truncate";
import { Code, Divider, RadioGroup, Section, Slider, Textarea, T } from "./ui";

const font = "18px Geist, sans-serif";
const quoted = JSON.stringify;
const fitImport = 'import { createFit } from "@tonybonet/truncate"';
const wrapImport = 'import { createWrap } from "@tonybonet/truncate"';
const match = "invoice #1042";
const sample =
  "The revised receipt for invoice #1042 includes the shipping adjustment and a second delivery address.";

function Preview({ value, width }: { value: string; width: number }) {
  return (
    <div className="my-5 overflow-x-auto py-2" aria-live="polite">
      <div
        className="border-x border-base/40 bg-base/5 py-3 whitespace-pre"
        style={{ width, font, lineHeight: "26px", boxSizing: "content-box" }}
      >
        {value || "\u00a0"}
      </div>
    </div>
  );
}

export default function CoreDemos() {
  const fit = useMemo(() => createFit(font), []);
  const [file, setFile] = useState(
    "Archive/2026/Editorial/Photography/Contact-sheet-final-03.tiff",
  );
  const [width, setWidth] = useState(260);
  const [cut, setCut] = useState("middle");
  const [marker, setMarker] = useState("…");
  const [target, setTarget] = useState(match);
  const [context, setContext] = useState(8);
  const [text, setText] = useState(
    "The first contact sheet arrived on Friday. By Monday the editor had circled three frames, all taken in the same minute, just before the light disappeared.",
  );
  const [box, setBox] = useState(300);
  const [lines, setLines] = useState(2);
  const [height, setHeight] = useState(62);
  const [mode, setMode] = useState("lines");
  const paragraph = useMemo(() => createWrap(font, { lineHeight: 26 }).prepare(text), [text]);
  const budget = mode === "lines" ? { maxLines: lines } : { maxHeight: height };
  const result = paragraph.layout(box, budget);
  const options: FitOptions = { cut: cut === "start" || cut === "end" ? cut : "middle", marker };
  const fitCode = fitImport + "\nconst fit = createFit(" + quoted(font) + ")\n";
  return (
    <>
      <Section
        id="fit"
        title="Fit a single line"
        desc="Move the cut to keep the filename, its extension, or both. The vertical rules mark the available width."
      >
        <Textarea label="Filename" value={file} onChange={setFile} />
        <div className="flex flex-wrap gap-5 items-end mt-4">
          <Slider label="Width" value={width} min={60} max={600} suffix="px" onChange={setWidth} />
          <label className="text-s font-mono">
            Marker{" "}
            <input
              className="ring-1 ring-base/20 p-1 w-20"
              value={marker}
              onChange={(e) => setMarker(e.target.value)}
            />
          </label>
          <RadioGroup
            name="Cut"
            options={["start", "middle", "end"]}
            value={cut}
            onChange={setCut}
          />
        </div>
        <Preview value={fit(file, width, options)} width={width} />
        <Code
          code={fitCode + "fit(" + quoted(file) + ", " + width + ", " + quoted(options) + ")"}
        />
      </Section>
      <Divider />
      <Section
        id="target"
        title="Keep a search result"
        desc="Change the target or the amount of surrounding text. A missing target falls back to an end cut."
      >
        <p className="mb-4">{sample}</p>
        <div className="flex flex-wrap gap-5 items-end">
          <label className="font-mono text-s">
            Target{" "}
            <input
              className="ring-1 ring-base/20 w-40 p-1"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </label>
          <Slider label="Context" min={0} max={18} value={context} onChange={setContext} />
        </div>
        <Preview value={fit(sample, 280, { keep: target, context })} width={280} />
        <Code
          code={
            fitCode +
            "fit(" +
            quoted(sample) +
            ", 280, { keep: " +
            quoted(target) +
            ", context: " +
            context +
            " })"
          }
        />
      </Section>
      <Divider />
      <Section
        id="wrap"
        title="Wrap and measure"
        desc="Resize the paragraph or switch between a line limit and a height limit. Each complete line takes 26 px."
      >
        <Textarea label="Paragraph" value={text} onChange={setText} rows={4} />
        <div className="flex flex-wrap gap-5 items-end mt-4">
          <Slider
            label="Paragraph width"
            value={box}
            min={100}
            max={600}
            suffix="px"
            onChange={setBox}
          />
          {mode === "lines" ? (
            <Slider label="Line budget" value={lines} min={1} max={8} onChange={setLines} />
          ) : (
            <Slider
              label="Height budget"
              suffix="px"
              value={height}
              min={0}
              max={208}
              onChange={setHeight}
            />
          )}
          <RadioGroup name="Limit" options={["lines", "height"]} value={mode} onChange={setMode} />
        </div>
        <Preview value={result.text} width={box} />
        <T mono size="s">
          Showing {result.lineCount} of {result.fullLineCount} lines · {result.height} of{" "}
          {result.fullHeight} px
          {mode === "height" ? " · " + budget.maxHeight + " px available" : ""}
        </T>
        <Code
          code={
            wrapImport +
            "\nconst wrap = createWrap(" +
            quoted(font) +
            ", { lineHeight: 26 })\nconst p = wrap.prepare(" +
            quoted(text) +
            ")\np.layout(" +
            box +
            ", " +
            quoted(budget) +
            ")\np.height(" +
            box +
            ")"
          }
        />
      </Section>
    </>
  );
}

export function CoreDocs() {
  return (
    <>
      <Section
        id="core-api"
        title="Single-line API"
        desc="Pass a Canvas font or a width function. createCut supports start, middle and end. createFit also accepts a target, a signed offset or a half-open grapheme range. Choose cut or keep."
      >
        <Code
          code={`import { createFit, createCut } from "@tonybonet/truncate"
const fit = createFit("16px Arial")
fit("invoice #1042 sent today", 130, { keep: "#1042", context: 5 })
fit("production-file.psd", 90, { keep: [11, 15] })
createCut("16px Arial")("production-file.psd", 90, { cut: "middle" })`}
        />
      </Section>
      <Section
        id="wrap-api"
        title="Multiline API"
        desc="Use layout for visible lines, full height and truncation status. Use height for unrestricted measurement. Choose maxHeight or maxLines. Recreate prepared paragraphs after a font change."
      >
        <Code
          code={
            wrapImport +
            '\nconst wrap = createWrap("16px Arial", { lineHeight: 20 })\nconst p = wrap.prepare("A preview of the next issue")\np.layout(100, { maxHeight: 40 })\np.height(100)'
          }
        />
      </Section>
      <Section
        id="migration"
        title="Upgrading from 0.4"
        desc="The original named functions and the old width, lines, range and factory entry points move to /compat. Open the Pretext tab for their examples and API reference."
      >
        <Code code={"npm install @chenglou/pretext@^0.0.7"} />
        <Code
          code={'import { truncateByLines, truncateAround } from "@tonybonet/truncate/compat"'}
        />
      </Section>
    </>
  );
}
