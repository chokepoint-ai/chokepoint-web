import Link from "next/link";

export default function CookiePlaceholderPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-slate-900">
      <h1 className="text-2xl font-semibold">Cookie Policy</h1>
      <p className="mt-4 text-sm text-slate-600">
        Struttura segnaposto: i testi definitivi della Cookie Policy verranno pubblicati dopo approvazione.
      </p>
      <Link href="/" className="mt-6 inline-block text-sm font-medium text-sky-700 underline">
        Torna alla home
      </Link>
    </main>
  );
}
