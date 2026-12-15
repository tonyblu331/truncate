import { lazy, Suspense, useState } from "react";
import CoreDemos, { CoreDocs } from "./CoreDemos";
import PlaygroundHeader from "./PlaygroundHeader";
import PlaygroundTabs, { type PlaygroundTab } from "./PlaygroundTabs";
import { useFontsReady } from "./hooks";

const Compatibility = lazy(() => import("./PlaygroundDemos"));

export default function Playground() {
  const fontsReady = useFontsReady();
  const [tab, setTab] = useState<PlaygroundTab>("demos");
  return (
    <div>
      <PlaygroundHeader />
      <PlaygroundTabs value={tab} onChange={setTab} />
      <div hidden={tab !== "demos"}>{fontsReady && <CoreDemos />}</div>
      {tab === "api" && <CoreDocs />}
      {tab === "compat" && fontsReady && (
        <Suspense fallback={<p>Loading Pretext…</p>}>
          <Compatibility />
        </Suspense>
      )}
    </div>
  );
}
