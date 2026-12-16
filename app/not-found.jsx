import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
        <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
          GLORY BIBLE · 404
        </p>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Page Not Found
        </h1>
        <p className="text-sm text-slate-500">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
