/**
 * Text of the screen of a TUI test. On a loaded machine the renderer may still
 * hold the buffer when the test reads it, and OpenTUI answers `OutputBusy`:
 * the read is repeated for up to five seconds instead of failing the test.
 */
export function readFrame(ui: { captureCharFrame(): string }): string {
  for (let i = 0; ; i++) {
    try {
      return ui.captureCharFrame();
    } catch (error) {
      if (i >= 500 || !String(error).includes("OutputBusy")) throw error;
      Bun.sleepSync(10);
    }
  }
}
