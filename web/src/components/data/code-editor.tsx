/**
 * Monospace code editor with line numbers, Tab indentation and Esc blur
 * (spec 0088, T022).
 *
 * Uses a native `<textarea>` synced with an `aria-hidden` line-number gutter,
 * with zero external dependencies. `Tab` inserts two spaces at the selection
 * and `Esc` releases focus so keyboard navigation can leave the field.
 */
import { useRef, type KeyboardEvent } from "react";
import { cn } from "../../lib/cn.ts";

export interface CodeEditorProps {
  id?: string;
  value: string;
  onChange?(next: string): void;
  readOnly?: boolean;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel: string;
  ariaDescribedBy?: string;
  ariaInvalid?: boolean;
  /** 1-based line number highlighted in error tone when validation points at a line. */
  errorLine?: number;
  /** Minimum visible rows of the textarea. */
  minRows?: number;
  className?: string;
}

export function CodeEditor({
  id,
  value,
  onChange,
  readOnly = false,
  disabled = false,
  placeholder,
  ariaLabel,
  ariaDescribedBy,
  ariaInvalid = false,
  errorLine,
  minRows = 16,
  className,
}: CodeEditorProps) {
  const gutterRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const lines = value.split("\n");
  const lineCount = Math.max(lines.length, 1);

  const syncScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.blur();
      return;
    }
    if (event.key === "Tab" && !readOnly && !disabled && onChange) {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart ?? value.length;
      const end = target.selectionEnd ?? value.length;
      const next = `${value.slice(0, start)}  ${value.slice(end)}`;
      onChange(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  return (
    <div
      data-slot="code-editor"
      data-invalid={ariaInvalid ? "true" : undefined}
      className={cn(
        "flex min-h-64 w-full overflow-hidden rounded-lg border bg-paper-2 font-mono text-sm leading-6 transition-colors duration-(--dur-micro) focus-within:border-focus",
        ariaInvalid ? "border-error-line" : "border-rule",
        disabled && "opacity-60",
        className,
      )}
    >
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="select-none overflow-hidden border-r border-rule bg-well px-2.5 py-3 text-right text-xs leading-6 text-muted"
      >
        {Array.from({ length: lineCount }, (_, index) => {
          const lineNo = index + 1;
          const isError = errorLine === lineNo;
          return (
            <div
              key={lineNo}
              data-error-line={isError ? "true" : undefined}
              className={cn("num min-w-[2.5ch]", isError && "rounded-xs bg-error-soft px-1 font-semibold text-error")}
            >
              {lineNo}
            </div>
          );
        })}
      </div>
      <textarea
        ref={textareaRef}
        id={id}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={handleKeyDown}
        onScroll={syncScroll}
        readOnly={readOnly}
        disabled={disabled}
        placeholder={placeholder}
        rows={minRows}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid || undefined}
        className="min-h-64 w-full flex-1 resize-y bg-transparent px-3 py-3 font-mono text-sm leading-6 text-ink outline-none placeholder:text-muted"
      />
    </div>
  );
}
