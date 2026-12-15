/** Attach to a native button controlling a separate full-text region. */
export function reveal(button: HTMLButtonElement, region: HTMLElement) {
  if (!region.id) throw new Error("The full-text region needs a unique id");
  const controller = new AbortController();
  const opts = { signal: controller.signal };
  const controls = button.getAttribute("aria-controls");
  const expanded = button.getAttribute("aria-expanded");
  const action = button.style.touchAction;
  const hidden = region.hidden;
  const set = (open: boolean) => {
    button.setAttribute("aria-expanded", String(open));
    region.hidden = !open;
  };
  button.setAttribute("aria-controls", region.id);
  button.style.touchAction = "pan-y pinch-zoom";
  set(!hidden);
  let down: PointerEvent | undefined;
  let swiped = false;
  button.addEventListener(
    "pointerdown",
    (e) => {
      swiped = false;
      down = undefined;
      if (!e.isPrimary || e.button !== 0 || e.pointerType === "mouse") return;
      down = e;
      button.setPointerCapture(e.pointerId);
    },
    opts,
  );
  button.addEventListener(
    "pointercancel",
    () => {
      down = undefined;
    },
    opts,
  );
  button.addEventListener(
    "pointerup",
    (e) => {
      if (!down || down.pointerId !== e.pointerId) return;
      const dx = e.clientX - down.clientX;
      const dy = e.clientY - down.clientY;
      down = undefined;
      if (Math.abs(dx) < 32 || Math.abs(dx) <= Math.abs(dy)) return;
      swiped = true;
      set(getComputedStyle(button).direction === "rtl" ? dx < 0 : dx > 0);
    },
    opts,
  );
  button.addEventListener(
    "click",
    (e) => {
      if (!swiped || !e.detail) set(Boolean(region.hidden));
      swiped = false;
    },
    opts,
  );
  button.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") set(false);
    },
    opts,
  );
  return () => {
    controller.abort();
    region.hidden = hidden;
    button.style.touchAction = action;
    if (controls === null) button.removeAttribute("aria-controls");
    else button.setAttribute("aria-controls", controls);
    if (expanded === null) button.removeAttribute("aria-expanded");
    else button.setAttribute("aria-expanded", expanded);
  };
}
