"""Run from the repository root. See benchmarks/RESULTS.md for dependencies."""

import gzip
import json
import os
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

def bundle(entry, name=None):
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / "bundle.mjs"
        args = [
            os.environ.get("ROLLDOWN", "rolldown"),
            entry,
            "-m",
            "-p",
            "browser",
            "-o",
            out,
        ]
        args += ["-f", "iife", "-n", name] if name else ["-f", "esm"]
        subprocess.run(args, check=True, stdout=subprocess.DEVNULL)
        return out.read_bytes()


def gestures(page):
    page.set_content(
        '<button type="button">Text</button><div hidden id="full">Source</div>'
    )
    page.evaluate(
        "() => { window.dispose = reveal.reveal(document.querySelector('button'), document.querySelector('#full')) }"
    )
    button = page.locator("button")

    def check(opened):
        page.locator("#full").wait_for(
            state="visible" if opened else "hidden", timeout=2500
        )
        assert button.get_attribute("aria-expanded") == str(opened).lower()

    button.tap()
    check(True)
    button.press("Escape")
    check(False)
    button.press("Enter")
    check(True)
    button.press("Space")
    check(False)
    # Simulated pointer sequences cannot acquire native pointer capture.
    button.evaluate("el => {el.setPointerCapture = () => {}}")
    for rtl in (False, True):
        button.evaluate("(el,rtl) => el.dir = rtl ? 'rtl' : 'ltr'", rtl)
        for opened in (True, False):
            data = {
                "pointerId": 7,
                "pointerType": "touch",
                "isPrimary": True,
                "clientX": 80,
            }
            button.dispatch_event("pointerdown", data)
            data["clientX"] += 55 if rtl != opened else -55
            button.dispatch_event("pointerup", data)
            button.dispatch_event("click", {"detail": 1})
            check(opened)
    page.evaluate("dispose()")
    button.click()
    assert not page.locator("#full").is_visible()


def run():
    failed = False
    with tempfile.TemporaryDirectory(dir=".") as tmp:
        cut = Path(tmp) / "cut.ts"
        cut.write_text('export {createCut} from "../dist/index.mjs"')
        full = Path(tmp) / "full.ts"
        full.write_text('export {createFit} from "../dist/index.mjs"')
        builds = {
            "pretext": Path("benchmarks/node_modules/@chenglou/pretext/dist/layout.js"),
            **{key: Path(f"dist/{key}.mjs") for key in ("fit", "wrap", "reveal")},
            "root": Path("dist/index.mjs"),
        }
        scripts = [bundle(path, name).decode() for name, path in builds.items()]
        sizes = {
            k: len(gzip.compress(bundle(v), mtime=0))
            for k, v in {
                **builds,
                "cut": cut,
                "full": full,
            }.items()
        }
        print("Gzip bytes", sizes, flush=True)
        if max(sizes["full"], sizes["fit"]) >= 1000:
            raise SystemExit("Single-line size budget exceeded")
    with sync_playwright() as pw:
        for name in ("chromium", "firefox", "webkit"):
            engine = getattr(pw, name)
            browser = engine.launch(
                executable_path=os.getenv(name.upper() + "_BIN", engine.executable_path)
            )
            page = browser.new_page(has_touch=True)
            for script in scripts:
                page.add_script_tag(content=script)
            page.add_script_tag(path="benchmarks/wrap.js")
            report = page.evaluate("testWrap()")
            print(name, "wrap", json.dumps(report), flush=True)
            failed |= any(
                c["wrap"] != c["n"] or c["cap"] != c["n"] or c["wrapMax"] > 1 / 64
                for c in report["counts"]
            )
            if os.getenv("WRAP_ONLY"):
                browser.close()
                continue
            page.close()
            page = browser.new_page(has_touch=True)
            for script in scripts:
                page.add_script_tag(content=script)
            page.add_script_tag(path="benchmarks/parity.js")
            timing = page.evaluate("timings()")
            result = page.evaluate("runParity()")
            print(name, browser.version, timing, json.dumps(result), flush=True)
            gestures(page)
            print(name, "disclosure passed", flush=True)
            failed |= any(result["stats"][key] for key in ("cutErrors", "domErrors", "preOverflow"))
            browser.close()
    if failed:
        raise SystemExit(
            "Parity regression. Inspect reported examples and installed fonts."
        )


if __name__ == "__main__":
    run()
