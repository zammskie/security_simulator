"use client";

import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
} from "react";
import { Send } from "lucide-react";
import { cn } from "../../../lib/cn";

export const MAX_CHAT_COMPOSER_LENGTH = 500;
const MAX_COMPOSER_HEIGHT_PX = 104; // Sekitar 4 baris teks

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
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Sesuaikan tinggi kolom otomatis hingga 4 baris, lalu gulir di dalam kolom
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(MAX_COMPOSER_HEIGHT_PX, Math.max(44, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
    el.style.overflowY =
      el.scrollHeight > MAX_COMPOSER_HEIGHT_PX ? "auto" : "hidden";
  }, [value]);

  // Autofokus saat dibuka & kembalikan fokus setelah kirim / balasan / galat / tutup panggilan
  useEffect(() => {
    if (disabled) return;
    const el = textareaRef.current;
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }, [disabled, focusTrigger]);

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    onRequestSend();
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onRequestSend();
  }

  const hasContent = value.trim().length > 0;
  const canSendActive = hasContent && !disabled && !isWaitingReply;

  return (
    <form
      onSubmit={handleSubmit}
      className="shrink-0 border-t border-line bg-surface px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom,0px))] sm:px-4"
    >
      <div className="flex items-end gap-2.5">
        <label htmlFor={id} className="sr-only">
          {inputAriaLabel}
        </label>
        <textarea
          ref={textareaRef}
          id={id}
          rows={1}
          maxLength={MAX_CHAT_COMPOSER_LENGTH}
          enterKeyHint="send"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={inputAriaLabel}
          className="min-h-11 min-w-0 flex-1 resize-none rounded-[22px] border border-line bg-[#EEF2F9] px-4 py-2.5 text-[15px] leading-snug text-fg placeholder:text-[#4B5872] transition-colors focus:border-brand focus:bg-surface focus:outline-none disabled:cursor-not-allowed disabled:opacity-65 dark:bg-[#1B233B] dark:placeholder:text-[#A9B6D3]"
        />
        <button
          type="submit"
          aria-label={sendAriaLabel}
          aria-disabled={!canSendActive}
          disabled={disabled}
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
    </form>
  );
}
