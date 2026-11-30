"use client";

import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { Send } from "lucide-react";
import { cn } from "../../../lib/cn";

export const MAX_CHAT_COMPOSER_LENGTH = 500;
const MAX_COMPOSER_HEIGHT_PX = 104; // Sekitar 4 baris teks

/**
 * Atribut penangkal asisten tulis browser (Microsoft Edge "Ask Edge to help me write",
 * Chrome "Help me write", Microsoft Editor, Grammarly, dan autofill riwayat form)
 * supaya kolom chat terasa murni seperti WhatsApp tanpa popup saran jawaban otomatis.
 */
const SUPPRESS_BROWSER_WRITING_ASSIST_ATTRS = {
  autoComplete: "off",
  autoCorrect: "off",
  autoCapitalize: "off",
  spellCheck: false,
  writingsuggestions: "false",
  "data-ms-editor": "false",
  "data-gramm": "false",
  "data-gramm_editor": "false",
  "data-enable-grammarly": "false",
  "data-form-type": "other",
  "data-lpignore": "true",
  "data-1p-ignore": "true",
} as const;

export interface ChatComposerBarProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  onRequestSend: () => void;
  disabled?: boolean;
  isWaitingReply?: boolean;
  placeholder?: string;
  inputAriaLabel?: string;
  sendAriaLabel?: string;
  /** Setiap kali angka ini bertambah (dan tidak disabled), fokus dikembalikan ke kolom tanpa menggeser halaman. */
  focusTrigger?: number;
}

export function ChatComposerBar({
  id = "simulator-free-text-input",
  value,
  onChange,
  onRequestSend,
  disabled = false,
  isWaitingReply = false,
  placeholder = "Ketik balasanmu",
  inputAriaLabel = "Ketik balasanmu",
  sendAriaLabel = "Kirim pesan",
  focusTrigger = 0,
}: ChatComposerBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingCursorPosRef = useRef<number | null>(null);

  // Gunakan <input type="text"> selama teks 1 baris agar Edge/Chromium sama sekali tidak
  // pernah mengaktifkan popup "Ask Edge to help me write" (yang hanya menargetkan <textarea> / contenteditable).
  // Begitu siswa menekan Shift+Enter (ada karakter '\n'), beralih mulus ke <textarea> hingga 4 baris.
  const isMultiline = value.includes("\n");

  const bindInputRef = useCallback((el: HTMLInputElement | null) => {
    inputRef.current = el;
    if (el) {
      el.setAttribute("writingsuggestions", "false");
    }
  }, []);

  const bindTextareaRef = useCallback((el: HTMLTextAreaElement | null) => {
    textareaRef.current = el;
    if (el) {
      el.setAttribute("writingsuggestions", "false");
    }
  }, []);

  // Sesuaikan tinggi otomatis saat mode multibaris (<textarea>) aktif hingga 4 baris
  useEffect(() => {
    if (!isMultiline) return;
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(
      MAX_COMPOSER_HEIGHT_PX,
      Math.max(44, el.scrollHeight),
    );
    el.style.height = `${nextHeight}px`;
    el.style.overflowY =
      el.scrollHeight > MAX_COMPOSER_HEIGHT_PX ? "auto" : "hidden";
  }, [value, isMultiline]);

  // Pulihkan posisi kursor tepat setelah peralihan Shift+Enter ke <textarea> atau kembali ke <input>
  useEffect(() => {
    if (disabled) return;
    const activeEl = isMultiline ? textareaRef.current : inputRef.current;
    if (!activeEl) return;
    if (pendingCursorPosRef.current !== null) {
      const pos = pendingCursorPosRef.current;
      pendingCursorPosRef.current = null;
      try {
        activeEl.focus({ preventScroll: true });
        activeEl.setSelectionRange(pos, pos);
      } catch {
        activeEl.focus();
      }
    }
  }, [isMultiline, disabled]);

  // Autofokus saat dibuka & kembalikan fokus setelah kirim / balasan / galat / tutup panggilan
  useEffect(() => {
    if (disabled) return;
    const activeEl = isMultiline ? textareaRef.current : inputRef.current;
    if (!activeEl) return;
    try {
      activeEl.focus({ preventScroll: true });
    } catch {
      activeEl.focus();
    }
  }, [disabled, focusTrigger, isMultiline]);

  function handleSingleLineKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();

    if (e.shiftKey) {
      const start = e.currentTarget.selectionStart ?? value.length;
      const end = e.currentTarget.selectionEnd ?? value.length;
      const nextVal = `${value.slice(0, start)}\n${value.slice(end)}`.slice(
        0,
        MAX_CHAT_COMPOSER_LENGTH,
      );
      pendingCursorPosRef.current = Math.min(start + 1, nextVal.length);
      onChange(nextVal);
      return;
    }

    onRequestSend();
  }

  function handleMultiLineKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    onRequestSend();
  }

  const hasContent = value.trim().length > 0;
  const canSendActive = hasContent && !disabled && !isWaitingReply;

  const sharedFieldClassName =
    "min-h-11 min-w-0 flex-1 rounded-[22px] border border-line bg-[#EEF2F9] px-4 py-2.5 text-[15px] leading-snug text-fg placeholder:text-[#4B5872] transition-colors focus:border-brand focus:bg-surface focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:bg-[#1B233B] dark:placeholder:text-[#A9B6D3]";

  return (
    <div
      role="group"
      aria-label="Kolom balasan pesan"
      className="shrink-0 border-t border-line bg-surface px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom,0px))] sm:px-4"
    >
      <div className="flex items-end gap-2.5">
        <label htmlFor={id} className="sr-only">
          {inputAriaLabel}
        </label>

        {isMultiline ? (
          <textarea
            ref={bindTextareaRef}
            id={id}
            rows={2}
            maxLength={MAX_CHAT_COMPOSER_LENGTH}
            enterKeyHint="send"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleMultiLineKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={inputAriaLabel}
            {...SUPPRESS_BROWSER_WRITING_ASSIST_ATTRS}
            className={cn(sharedFieldClassName, "chat-scroll resize-none")}
          />
        ) : (
          <input
            ref={bindInputRef}
            id={id}
            type="text"
            maxLength={MAX_CHAT_COMPOSER_LENGTH}
            enterKeyHint="send"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleSingleLineKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={inputAriaLabel}
            {...SUPPRESS_BROWSER_WRITING_ASSIST_ATTRS}
            className={sharedFieldClassName}
          />
        )}

        <button
          type="button"
          aria-label={sendAriaLabel}
          aria-disabled={!canSendActive}
          disabled={disabled}
          onClick={onRequestSend}
          onPointerDown={(e) => {
            // Cegah tombol kirim mencuri fokus sehingga papan ketik HP tidak menutup
            e.preventDefault();
          }}
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          className={cn(
            "inline-flex min-h-11 min-w-11 h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors",
            canSendActive
              ? "cursor-pointer bg-brand text-brand-ink shadow-xs hover:bg-brand-hover"
              : "cursor-default border border-line bg-surface-2 text-fg-muted",
          )}
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
