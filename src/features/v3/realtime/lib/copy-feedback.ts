export interface CopyFeedbackTimerRef {
  current: ReturnType<typeof setTimeout> | null;
}

export interface MountedRef {
  current: boolean;
}

export interface CopyTextWithFeedbackOptions {
  text: string;
  writeText: (text: string) => Promise<void>;
  isMountedRef: MountedRef;
  copyTimeoutRef: CopyFeedbackTimerRef;
  onCopiedChange: (copied: boolean) => void;
  onSuccess: () => void;
  onError: () => void;
  resetDelayMs?: number;
}

/** Clears any active copy-feedback timeout and nulls the timer reference */
export function clearCopyFeedbackTimer(
  copyTimeoutRef: CopyFeedbackTimerRef,
): void {
  if (copyTimeoutRef.current !== null) {
    clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = null;
  }
}

/** Copies text to clipboard and schedules feedback reset only while mounted */
export async function copyTextWithFeedback({
  text,
  writeText,
  isMountedRef,
  copyTimeoutRef,
  onCopiedChange,
  onSuccess,
  onError,
  resetDelayMs = 2000,
}: CopyTextWithFeedbackOptions): Promise<boolean> {
  try {
    await writeText(text);
    if (!isMountedRef.current) return false;

    onCopiedChange(true);
    onSuccess();

    clearCopyFeedbackTimer(copyTimeoutRef);
    copyTimeoutRef.current = setTimeout(() => {
      copyTimeoutRef.current = null;
      if (isMountedRef.current) {
        onCopiedChange(false);
      }
    }, resetDelayMs);

    return true;
  } catch {
    if (!isMountedRef.current) return false;
    onError();
    return false;
  }
}
