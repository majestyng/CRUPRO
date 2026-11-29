export default function Notice({
  error,
  notice,
  messages,
}: {
  error?: string;
  notice?: string;
  messages?: Record<string, string>;
}) {
  if (error) {
    return (
      <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
        {error}
      </p>
    );
  }
  const text = notice ? messages?.[notice] : undefined;
  if (!text) {
    return null;
  }
  return (
    <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
      {text}
    </p>
  );
}
