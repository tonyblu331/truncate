import ApiDocs from "./ApiDocs";
import CjkDemo from "./CjkDemo";
import CustomTruncationDemo from "./CustomTruncationDemo";
import FactoryDemo from "./FactoryDemo";
import LanguageDemo from "./LanguageDemo";
import LetterSpacingDemo from "./LetterSpacingDemo";
import LinesSection from "./LinesSection.tsx";
import TargetRangeDemo from "./TargetRangeDemo";
import WidthDemo from "./WidthDemo";
import { Code, Divider } from "./ui.tsx";

export default function PlaygroundDemos() {
  return (
    <>
      <div className="mb-12">
        <h2 className="text-l mb-3">Optional Pretext compatibility</h2>
        <p>
          These examples use the original API. Install the optional peer and import the named
          functions from the compatibility entry.
        </p>
        <Code code="npm install @chenglou/pretext@^0.0.7" />
        <Code
          code={
            'import { truncateByWidth, truncateMiddle, truncateAround, truncateRange, truncateByLines, createTruncator } from "@tonybonet/truncate/compat"'
          }
        />
        <a className="underline mt-4 block" href="#compat-reference">
          Jump to the compatibility reference
        </a>
      </div>
      <WidthDemo />
      <Divider />
      <CustomTruncationDemo />
      <Divider />
      <TargetRangeDemo />
      <Divider />
      <LinesSection />
      <Divider />
      <LanguageDemo />
      <Divider />
      <CjkDemo />
      <Divider />
      <LetterSpacingDemo />
      <Divider />
      <FactoryDemo />
      <div id="compat-reference">
        <ApiDocs />
      </div>
    </>
  );
}
