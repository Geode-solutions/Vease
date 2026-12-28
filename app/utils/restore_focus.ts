// An element, or a component that gives the focus to one
type FocusTarget = Pick<HTMLElement, "focus">;

function isFocusLost(): boolean {
  return document.activeElement === null || document.activeElement === document.body;
}

/* Browsers give the focus to the page when the focused control is disabled or removed: the keyboard
   then starts again from the top. Gives it to the first of these that can take it, unless the user
   moved it elsewhere since. To call once the page shows the change */
function restoreFocus(...targets: (FocusTarget | null | undefined)[]): void {
  for (const target of targets) {
    if (!isFocusLost()) {
      return;
    }
    target?.focus();
  }
}

// To take before an action: the control that starts it
function focusedControl(): HTMLElement | undefined {
  return document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
}

export { focusedControl, restoreFocus };
