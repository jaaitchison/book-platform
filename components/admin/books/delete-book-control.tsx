"use client";

import {
  useActionState,
  useEffect,
  useRef,
} from "react";

import {
  initialBookActionState,
  softDeleteBook,
} from "@/lib/actions/books";

type DeleteBookControlProps = {
  bookId: string;
  bookTitle: string;
};

export function DeleteBookControl({
  bookId,
  bookTitle,
}: DeleteBookControlProps) {
  const [state, formAction, pending] =
    useActionState(
      softDeleteBook,
      initialBookActionState,
    );

  const detailsRef =
    useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (
      state.status === "success" &&
      detailsRef.current
    ) {
      detailsRef.current.open = false;
    }
  }, [state]);

  return (
    <details
      ref={detailsRef}
      className="group relative"
    >
      <summary
        className={[
          "cursor-pointer list-none rounded-lg",
          "border border-red-200 bg-white",
          "px-3 py-2 text-sm font-semibold",
          "text-red-700 transition",
          "hover:border-red-300 hover:bg-red-50",
          "focus:outline-none focus:ring-2",
          "focus:ring-red-500 focus:ring-offset-2",
        ].join(" ")}
      >
        Delete
      </summary>

      <div
        className={[
          "absolute right-0 z-40 mt-2",
          "w-[min(24rem,calc(100vw-2rem))]",
          "rounded-xl border border-red-200",
          "bg-white p-5 shadow-xl",
        ].join(" ")}
      >
        <h3 className="font-bold text-slate-950">
          Move this book to deleted books?
        </h3>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          This will remove the publishing product from
          active administration and storefront queries.
          Its database record will be retained and can be
          restored.
        </p>

        <form
          action={formAction}
          className="mt-4 space-y-4"
        >
          <input
            type="hidden"
            name="bookId"
            value={bookId}
          />

          <div>
            <label
              htmlFor={`delete-confirmation-${bookId}`}
              className="block text-sm font-semibold text-slate-800"
            >
              Enter the exact title to confirm
            </label>

            <p className="mt-1 break-words rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700">
              {bookTitle}
            </p>

            <input
              id={`delete-confirmation-${bookId}`}
              name="confirmationTitle"
              type="text"
              autoComplete="off"
              disabled={pending}
              className={[
                "mt-2 block w-full rounded-lg",
                "border border-slate-300 bg-white",
                "px-3 py-2 text-sm text-slate-950",
                "shadow-sm outline-none transition",
                "focus:border-red-500",
                "focus:ring-2 focus:ring-red-200",
                "disabled:cursor-wait",
                "disabled:bg-slate-100",
              ].join(" ")}
            />

            {state.fieldErrors
              ?.confirmationTitle?.map(
                (error) => (
                  <p
                    key={error}
                    className="mt-1 text-sm text-red-700"
                  >
                    {error}
                  </p>
                ),
              )}
          </div>

          {state.message ? (
            <p
              role={
                state.status === "error"
                  ? "alert"
                  : "status"
              }
              className={[
                "rounded-lg px-3 py-2 text-sm",
                state.status === "error"
                  ? "bg-red-50 text-red-800"
                  : "bg-emerald-50 text-emerald-800",
              ].join(" ")}
            >
              {state.message}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={pending}
              className={[
                "rounded-lg bg-red-700",
                "px-4 py-2 text-sm font-semibold",
                "text-white transition",
                "hover:bg-red-800",
                "focus:outline-none focus:ring-2",
                "focus:ring-red-500 focus:ring-offset-2",
                "disabled:cursor-wait",
                "disabled:opacity-60",
              ].join(" ")}
            >
              {pending
                ? "Deleting…"
                : "Move to deleted books"}
            </button>
          </div>
        </form>
      </div>
    </details>
  );
}