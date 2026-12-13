'use client'
import { useTranslation } from 'react-i18next'
import { ArrowUpRight } from 'lucide-react'

export function VisitKaoba() {
  const es = useTranslation('landing').i18n.language.startsWith('es')
  return <aside className="bg-ink text-white">
    <a href="https://www.kaobahotel.com/" target="_blank" rel="noopener noreferrer"
      className="group mx-auto flex max-w-310 flex-wrap items-center justify-between gap-6 px-5 py-10 sm:px-7 focus-visible:outline-gold">
      <div className="max-w-2xl">
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-gold">El Kaoba Hotel &amp; Residence · Cabarete</p>
        <h2 className="text-3xl font-semibold leading-tight">{es ? '¿Vienes a conocer la República Dominicana?' : 'Visiting the Dominican Republic?'}</h2>
        <p className="mt-3 leading-relaxed text-white/90">{es
          ? 'Quédate en nuestro hotel a pasos de la playa. Recorre los barrios de la costa norte por la mañana y vuelve a la piscina por la tarde. Antes de elegir dónde vivir, descubre cómo se vive aquí.'
          : 'Stay at our hotel steps from the beach. Tour North Coast neighborhoods in the morning, then come back for a swim. Get a feel for life here before you choose a home.'}</p>
      </div>
      <span className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-ink group-hover:underline">
        {es ? 'Ver fechas en El Kaoba' : 'Check dates at El Kaoba'} <ArrowUpRight size={18} aria-hidden="true" />
      </span>
    </a>
  </aside>
}
