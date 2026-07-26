// app/global-error.tsx
'use client'; // 👈 MUST be a Client Component!

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center p-4">
        <h2 className="text-xl font-bold mb-4">Something went wrong!</h2>
        <button
          type="button"
          onClick={() => reset()}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
        >
          Try again
        </button>
      </body>
    </html>
  );
}