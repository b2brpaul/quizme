import Link from "next/link"
import { ArrowRight, Drama, PenLine, Sparkles, Upload } from "lucide-react"
import { getI18n } from "@/lib/i18n/server"

/** "Ajouter": the one entry point to add something to learn (audit UX lot 4). */
export default async function AddPage() {
  const { dict } = await getI18n()
  const a = dict.add
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{a.title}</h1>
        <p className="mt-1 text-muted-foreground">{a.subtitle}</p>
      </div>

      <Link
        href="/dashboard/par-coeur?new=1"
        className="group flex items-center gap-4 rounded-2xl bg-indigo-600 p-5 text-white shadow-sm transition hover:bg-indigo-700"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20">
          <Drama className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold">{a.text}</span>
          <span className="block text-sm text-white/80">{a.textSub}</span>
        </span>
        <ArrowRight className="h-5 w-5 shrink-0" />
      </Link>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{a.cardsTitle}</h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
          <Row href="/dashboard/knowledge?new=1" icon={<PenLine className="h-5 w-5" />} title={a.card} sub={a.cardSub} />
          <Row href="/dashboard/generate" icon={<Sparkles className="h-5 w-5" />} title={a.generate} sub={a.generateSub} />
          <Row href="/dashboard/import" icon={<Upload className="h-5 w-5" />} title={a.import} sub={a.importSub} />
        </div>
      </section>
    </div>
  )
}

function Row({ href, icon, title, sub }: { href: string; icon: React.ReactNode; title: string; sub: string }) {
  return (
    <Link href={href} className="flex items-center gap-4 p-4 transition hover:bg-indigo-50/50">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{sub}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
