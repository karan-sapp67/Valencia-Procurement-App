import type { KeyboardEvent, WheelEvent } from "react";

/**
 * Prevents the default mouse-wheel value change on a number input. Pair with
 * onWheel on any number input that should not scroll-update its value.
 */
export function preventWheelChange(event: WheelEvent<HTMLInputElement>) {
  if (event.target instanceof HTMLInputElement && event.target.type === "number") {
    event.target.blur();
  }
}

/**
 * Stops up/down arrow keys from incrementing/decrementing a number input.
 */
export function preventArrowKeyChange(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
  }
}

/**
 * Common props to apply to any numeric input that should behave like a plain
 * text field (no spinners, no wheel-driven changes, no arrow-key changes).
 */
export const noSpinnerNumberProps = {
  onWheel: preventWheelChange,
  onKeyDown: preventArrowKeyChange,
} as const;
