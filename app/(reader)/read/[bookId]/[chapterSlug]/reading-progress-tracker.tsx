"use client";

import { useEffect, useRef } from "react";

import { updateReadingProgress } from "@/lib/actions/reader";

type ReadingProgressTrackerProps = {
  bookId: string;
  chapterId: string;
  progressPercent: number;
};

export function ReadingProgressTracker({
  bookId,
  chapterId,
  progressPercent,
}: ReadingProgressTrackerProps) {
  const hasRecordedProgress = useRef(false);

  useEffect(() => {
    if (hasRecordedProgress.current) {
      return;
    }

    hasRecordedProgress.current = true;

    void updateReadingProgress(
      bookId,
      chapterId,
      progressPercent,
    ).catch((error: unknown) => {
      console.error(
        "Unable to update reading progress:",
        error,
      );
    });
  }, [bookId, chapterId, progressPercent]);

  return null;
}