'use client'

import { useTranslation } from 'react-i18next'
import { ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, Compass, FileText, Key, Shield, Wallet } from 'lucide-react'
import { useWebsiteImage } from '../components/WebsiteSettingsProvider'
import { useNav } from '../hooks/useNav'
import { HERO_BG } from '../data/buyingData'
import { BUYER_GUIDE_COPY, BUYER_GUIDE_SOURCES } from '../data/buyerGuideContent'

const sectionIds = ['buying-roadmap', 'buying-due-diligence', 'buying-budget', 'buying-negotiation', 'buying-property-checks', 'buying-closing']
const supportIcons = [Compass, Shield, FileText]
const sectionClass = 'mx-auto max-w-310 px-5 py-16 sm:px-7 sm:py-20'
const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sea'

function SectionHeading({ id, eyebrow, title, body, light = false }: { id: string; eyebrow: string; title: string; body?: string; light?: boolean }) {
  return <div className="max-w-195">
    <p className={`text-[11px] font-bold uppercase tracking-[.18em] ${light ? 'text-gold' : 'text-sea'}`}>{eyebrow}</p>
    <h2 id={id} className={`mt-3 text-[clamp(28px,3.5vw,42px)] font-semibold leading-[1.13] tracking-[-.035em] ${light ? 'text-white' : 'text-ink'}`}>{title}</h2>
    {body && <p className={`mt-5 max-w-180 text-[15px] leading-[1.8] sm:text-base ${light ? 'text-white/75' : 'text-ink2'}`}>{body}</p>}
  </div>
}

function SourceLink({ href, children, light = false }: { href: string; children: string; light?: boolean }) {
  return <a href={href} target="_blank" rel="noopener noreferrer"
    className={`inline-flex items-center gap-1.5 text-xs font-semibold underline decoration-current/35 underline-offset-4 ${focusClass} ${light ? 'text-white/85 hover:text-white' : 'text-sea hover:text-sea-deep'}`}>
    {children}<ArrowUpRight size={13} aria-hidden="true" className="shrink-0" />
  </a>
}

export default function Buying() {
  const { i18n } = useTranslation('buying')
  const copy = BUYER_GUIDE_COPY[i18n.language.startsWith('es') ? 'es' : 'en']
  const go = useNav()
  const buyingHero = useWebsiteImage('buying_hero', HERO_BG)
  const buyingStory = useWebsiteImage('buying_story', 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&q=80&auto=format&fit=crop')
  const inquire = () => go('get-started', undefined, { intent: 'buy' })

  return <div className="bg-paper text-ink">
    <section className="overflow-hidden bg-ink text-white" aria-labelledby="buying-title">
      <div className={`${sectionClass} grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-16 lg:py-18`}>
        <div>
          <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[.16em] text-gold"><span className="h-px w-8 bg-gold" aria-hidden="true" />{copy.hero.eyebrow}</p>
          <h1 id="buying-title" className="mt-5 whitespace-pre-line text-[clamp(42px,5.4vw,68px)] font-semibold leading-[1.04] tracking-[-.045em]">{copy.hero.title}</h1>
          <p className="mt-6 max-w-140 text-base leading-[1.8] text-white/75 sm:text-lg">{copy.hero.body}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={inquire} className={`inline-flex cursor-pointer items-center gap-3 rounded-full bg-coral px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-coral-deep ${focusClass}`}>{copy.hero.primary}<ArrowRight size={17} aria-hidden="true" /></button>
            <button type="button" onClick={() => go('search')} className={`cursor-pointer rounded-full border border-white/30 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 ${focusClass}`}>{copy.hero.secondary}</button>
          </div>
          <a href="#buyer-guide" className={`mt-8 inline-flex items-center gap-2 text-sm text-white/70 hover:text-white ${focusClass}`}>{copy.hero.read}<ChevronDown size={16} aria-hidden="true" /></a>
        </div>
        <div className="relative min-h-88 overflow-hidden rounded-[28px] bg-sea-deep sm:min-h-110 lg:min-h-130">
          <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${buyingHero})` }} />
          <div className="absolute inset-0 bg-linear-to-t from-ink/95 via-ink/15 to-transparent" />
          <p className="absolute right-5 top-5 rounded-full border border-white/35 bg-ink/35 px-4 py-2 text-[11px] font-medium backdrop-blur-sm">iLoveDRRealty · EN / ES</p>
          <div className="relative flex min-h-88 flex-col justify-end p-6 sm:min-h-110 sm:p-8 lg:min-h-130">
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-[.14em] text-white/70">{copy.hero.imageCaption}</p>
            <h2 className="max-w-80 text-xl font-semibold leading-snug">{copy.hero.panelTitle}</h2>
            <ul className="mt-5 space-y-3">{copy.hero.panelItems.map(item => <li key={item} className="flex items-center gap-2.5 text-sm text-white/85"><Check size={15} className="text-gold" aria-hidden="true" />{item}</li>)}</ul>
          </div>
        </div>
      </div>
    </section>

    <section id="buyer-guide" className={`${sectionClass} scroll-mt-28`} aria-labelledby="buyer-guide-heading">
      <div className="grid gap-5 lg:grid-cols-[.7fr_1.3fr] lg:gap-16">
        <p className="flex items-start gap-2.5 pt-1 text-[11px] font-bold uppercase tracking-[.16em] text-sea"><BookOpen size={17} aria-hidden="true" />{copy.intro.eyebrow}</p>
        <div>
          <h2 id="buyer-guide-heading" className="text-[clamp(28px,3.5vw,42px)] font-semibold leading-[1.15] tracking-[-.035em]">{copy.intro.title}</h2>
          <p className="mt-5 text-base leading-[1.8] text-ink2">{copy.intro.body}</p>
        </div>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {copy.intro.cards.map((item, index) => {
          const Icon = supportIcons[index]
          return <div key={item.title} className="flex flex-col rounded-2xl border border-line bg-paper2/55 p-6 sm:p-7">
            <div className="mb-6 flex items-center justify-between"><Icon size={25} strokeWidth={1.5} className="text-sea" aria-hidden="true" /><span className="text-xs font-semibold tabular-nums text-ink/35">0{index + 1}</span></div>
            <h3 className="text-xl font-semibold tracking-[-.02em]">{item.title}</h3>
            <p className="mt-3 flex-1 text-sm leading-[1.8] text-ink2">{item.body}</p>
            <p className="mt-6 border-t border-line pt-4 text-xs font-semibold leading-relaxed text-sea">{item.result}</p>
          </div>
        })}
      </div>
      <p className="mt-6 max-w-250 text-xs leading-[1.8] text-ink2">{copy.intro.representation}</p>
      <nav aria-label={copy.navigation.label} className="mt-10 rounded-2xl border border-line p-5 sm:p-6">
        <p className="mb-4 text-[10px] font-bold uppercase tracking-[.16em] text-ink2">{copy.navigation.label}</p>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {copy.navigation.items.map((item, index) => <li key={item}><a href={`#${sectionIds[index]}`} className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-paper2 ${focusClass}`}><span className="text-[11px] font-semibold text-coral">0{index + 1}</span>{item}<ArrowRight size={14} className="ml-auto text-ink/35 transition-transform group-hover:translate-x-1" aria-hidden="true" /></a></li>)}
        </ol>
      </nav>
    </section>

    <section id="buying-roadmap" className="scroll-mt-24 bg-paper2" aria-labelledby="roadmap-heading">
      <div className={sectionClass}>
        <SectionHeading id="roadmap-heading" eyebrow={copy.journey.eyebrow} title={copy.journey.title} body={copy.journey.body} />
        <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {copy.journey.items.map((item, index) => <li key={item.title} className="flex flex-col rounded-2xl bg-white p-6 sm:p-7">
            <span className="mb-5 text-3xl font-medium tracking-[-.05em] text-sea/40" aria-hidden="true">0{index + 1}</span>
            <h3 className="text-lg font-semibold">{item.title}</h3>
            <p className="mt-3 flex-1 text-sm leading-[1.8] text-ink2">{item.body}</p>
            <p className="mt-5 border-t border-line-soft pt-4 text-xs font-medium leading-relaxed text-sea">{item.milestone}</p>
          </li>)}
        </ol>
      </div>
    </section>

    <section id="buying-due-diligence" className="scroll-mt-24 bg-ink" aria-labelledby="diligence-heading">
      <div className={`${sectionClass} grid items-start gap-10 lg:grid-cols-[.85fr_1.15fr] lg:gap-16`}>
        <div>
          <Shield size={32} strokeWidth={1.4} className="mb-6 text-gold" aria-hidden="true" />
          <SectionHeading id="diligence-heading" light eyebrow={copy.diligence.eyebrow} title={copy.diligence.title} body={copy.diligence.body} />
          <aside className="mt-8 rounded-2xl border border-gold/35 bg-gold/8 p-6">
            <h3 className="text-lg font-semibold text-gold">{copy.diligence.gateTitle}</h3>
            <p className="mt-3 text-sm leading-[1.8] text-white/80">{copy.diligence.gateBody}</p>
            <p className="mt-4 border-t border-gold/20 pt-4 text-xs font-medium leading-[1.8] text-gold">{copy.diligence.gateNote}</p>
          </aside>
        </div>
        <div>
          <div className="divide-y divide-white/15">
            {copy.diligence.items.map((item, index) => <div key={item.title} className="py-6 first:pt-0">
              <div className="flex items-center gap-3"><span className="text-[11px] font-semibold text-gold">0{index + 1}</span><h3 className="text-lg font-semibold text-white">{item.title}</h3></div>
              <p className="mt-3 text-sm leading-[1.85] text-white/75">{item.body}</p>
            </div>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3"><SourceLink light href={BUYER_GUIDE_SOURCES.title}>{copy.diligence.source}</SourceLink><SourceLink light href={BUYER_GUIDE_SOURCES.certificate}>{copy.diligence.certificateSource}</SourceLink></div>
        </div>
      </div>
    </section>

    <section id="buying-budget" className={`${sectionClass} scroll-mt-24`} aria-labelledby="budget-heading">
      <SectionHeading id="budget-heading" eyebrow={copy.budget.eyebrow} title={copy.budget.title} body={copy.budget.body} />
      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.2fr_.8fr] lg:gap-10">
        <div>
          <div className="overflow-hidden rounded-2xl border border-line">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{copy.budget.title}</caption>
              <thead className="bg-ink text-white"><tr>{copy.budget.columns.map(label => <th key={label} scope="col" className="px-4 py-4 text-xs font-semibold sm:px-5">{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-line-soft">{copy.budget.rows.map(([label, body]) => <tr key={label} className="align-top even:bg-paper2/50"><th scope="row" className="w-[32%] px-4 py-5 text-sm font-semibold leading-relaxed sm:px-5">{label}</th><td className="px-4 py-5 leading-[1.75] text-ink2 sm:px-5">{body}</td></tr>)}</tbody>
            </table>
          </div>
          <div className="mt-6 rounded-2xl bg-paper2 p-6">
            <h3 className="text-base font-semibold">{copy.budget.taxTitle}</h3>
            <p className="mt-3 text-sm leading-[1.8] text-ink2">{copy.budget.taxBody}</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3"><SourceLink href={BUYER_GUIDE_SOURCES.transfer}>{copy.budget.taxSource}</SourceLink><SourceLink href={BUYER_GUIDE_SOURCES.ipi}>{copy.budget.ipiSource}</SourceLink></div>
          </div>
        </div>
        <div>
          <div className="rounded-2xl border border-sea/20 bg-sea/5 p-6 sm:p-7">
            <Wallet size={27} strokeWidth={1.5} className="mb-5 text-sea" aria-hidden="true" />
            <h3 className="text-xl font-semibold leading-snug">{copy.budget.financeTitle}</h3>
            <ul className="mt-5 space-y-5">{copy.budget.financeItems.map(item => <li key={item} className="flex gap-3 text-sm leading-[1.8] text-ink2"><Check size={16} className="mt-1 shrink-0 text-sea" aria-hidden="true" /><span>{item}</span></li>)}</ul>
          </div>
          <div className="mt-6 px-1"><h3 className="text-base font-semibold">{copy.budget.rentalTitle}</h3><p className="mt-3 text-sm leading-[1.8] text-ink2">{copy.budget.rentalBody}</p></div>
        </div>
      </div>
    </section>

    <section id="buying-negotiation" className="scroll-mt-24 bg-paper2" aria-labelledby="negotiation-heading">
      <div className={sectionClass}>
        <SectionHeading id="negotiation-heading" eyebrow={copy.negotiation.eyebrow} title={copy.negotiation.title} body={copy.negotiation.body} />
        <div className="mt-10 grid gap-8 lg:grid-cols-[1.2fr_.8fr] lg:gap-10">
          <div className="grid gap-5 sm:grid-cols-2">
            {copy.negotiation.items.map((item, index) => <div key={item.title} className="rounded-2xl border border-line bg-white p-6">
              <p className="mb-5 text-[11px] font-bold tracking-[.12em] text-coral">0{index + 1}</p>
              <h3 className="text-lg font-semibold leading-snug">{item.title}</h3><p className="mt-3 text-sm leading-[1.8] text-ink2">{item.body}</p>
            </div>)}
          </div>
          <aside className="flex flex-col rounded-2xl bg-ink p-7 text-white sm:p-8">
            <FileText size={29} strokeWidth={1.5} className="mb-6 text-gold" aria-hidden="true" />
            <h3 className="text-2xl font-semibold tracking-[-.02em]">{copy.negotiation.offerTitle}</h3><p className="mt-3 text-sm leading-[1.8] text-white/70">{copy.negotiation.offerBody}</p>
            <ul className="mt-6 space-y-4">{copy.negotiation.offerItems.map(item => <li key={item} className="flex items-start gap-3 text-sm leading-relaxed"><Check size={15} className="mt-1 shrink-0 text-gold" aria-hidden="true" />{item}</li>)}</ul>
            <p className="mt-7 border-t border-white/20 pt-5 text-sm font-medium leading-[1.8] text-gold">{copy.negotiation.outcome}</p>
          </aside>
        </div>
      </div>
    </section>

    <section id="buying-property-checks" className={`${sectionClass} scroll-mt-24`} aria-labelledby="property-checks-heading">
      <SectionHeading id="property-checks-heading" eyebrow={copy.property.eyebrow} title={copy.property.title} body={copy.property.body} />
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {copy.property.items.map((item, index) => <div key={item.title} className="rounded-2xl border border-line p-6 sm:p-7">
          <div className="mb-6 h-1 w-10 rounded-full bg-sea" style={{ opacity: 1 - index * 0.2 }} aria-hidden="true" />
          <h3 className="text-xl font-semibold leading-snug">{item.title}</h3>
          <ul className="mt-5 space-y-5">{item.points.map(point => <li key={point} className="border-l-2 border-line-soft pl-4 text-sm leading-[1.8] text-ink2">{point}</li>)}</ul>
        </div>)}
      </div>
      <aside className="mt-8 grid overflow-hidden rounded-2xl border border-sea/20 bg-sea/5 md:grid-cols-[.45fr_1fr]">
        <div className="flex flex-col justify-between bg-sea-deep p-7 text-white sm:p-8"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-white/70">{copy.property.confotur.eyebrow}</p><p className="mt-8 text-3xl font-semibold tracking-[-.035em]">CONFOTUR<span className="mt-2 block h-1 w-12 rounded-full bg-gold" aria-hidden="true" /></p></div>
        <div className="p-7 sm:p-8">
          <h3 className="text-xl font-semibold leading-snug">{copy.property.confotur.title}</h3><p className="mt-4 text-sm leading-[1.8] text-ink2">{copy.property.confotur.body}</p><p className="mt-4 text-sm font-medium leading-[1.8] text-ink">{copy.property.confotur.note}</p>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3"><SourceLink href={BUYER_GUIDE_SOURCES.confotur}>{copy.property.confotur.source}</SourceLink><SourceLink href={BUYER_GUIDE_SOURCES.confoturTax}>{copy.property.confotur.taxSource}</SourceLink></div>
        </div>
      </aside>
    </section>

    <section id="buying-closing" className="scroll-mt-24 bg-paper2" aria-labelledby="closing-heading">
      <div className={sectionClass}>
        <div className="grid items-start gap-8 lg:grid-cols-[.85fr_1.15fr] lg:gap-16">
          <div>
            <Key size={29} strokeWidth={1.5} className="mb-5 text-sea" aria-hidden="true" />
            <SectionHeading id="closing-heading" eyebrow={copy.closing.eyebrow} title={copy.closing.title} body={copy.closing.body} />
            <div className="mt-8 h-48 rounded-2xl bg-ink bg-cover bg-center sm:h-64" style={{ backgroundImage: `url(${buyingStory})` }} />
          </div>
          <ol className="space-y-6">
            {copy.closing.items.map((item, index) => <li key={item.title} className="flex gap-4"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-sea/20 bg-white text-xs font-semibold text-sea" aria-hidden="true">{index + 1}</span><div className="border-b border-line pb-6"><h3 className="text-lg font-semibold">{item.title}</h3><p className="mt-3 text-sm leading-[1.8] text-ink2">{item.body}</p></div></li>)}
          </ol>
        </div>
      </div>
    </section>

    <section className={sectionClass} aria-labelledby="glossary-heading">
      <SectionHeading id="glossary-heading" eyebrow={copy.glossary.eyebrow} title={copy.glossary.title} />
      <dl className="mt-8 grid gap-x-10 md:grid-cols-2">
        {copy.glossary.items.map(([term, translation, meaning]) => <div key={term} className="border-t border-line py-6"><dt><span className="block text-base font-semibold" lang="es">{term}</span><span className="mt-1 block text-xs font-medium text-sea" lang="en">{translation}</span></dt><dd className="mt-3 text-sm leading-[1.8] text-ink2">{meaning}</dd></div>)}
      </dl>
    </section>

    <section className="bg-ink" aria-labelledby="buying-next-step">
      <div className={`${sectionClass} grid gap-9 lg:grid-cols-[1.2fr_.8fr] lg:items-center lg:gap-16`}>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[.18em] text-gold">{copy.next.eyebrow}</p>
          <h2 id="buying-next-step" className="mt-3 text-[clamp(28px,3.5vw,42px)] font-semibold leading-[1.15] tracking-[-.035em] text-white">{copy.next.title}</h2>
          <p className="mt-5 text-base leading-[1.8] text-white/75">{copy.next.body}</p>
        </div>
        <div>
          <button type="button" onClick={inquire} className={`inline-flex w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-coral px-6 py-4 text-sm font-semibold text-white transition-colors hover:bg-coral-deep ${focusClass}`}>{copy.next.primary}<ArrowRight size={17} aria-hidden="true" /></button>
          <button type="button" onClick={() => go('search')} className={`mt-3 w-full cursor-pointer rounded-full border border-white/30 px-6 py-4 text-sm font-semibold text-white transition-colors hover:bg-white/10 ${focusClass}`}>{copy.next.secondary}</button>
          <p className="mt-5 text-xs leading-[1.8] text-white/65">{copy.next.preparation}</p>
        </div>
      </div>
    </section>
    <aside className="bg-paper2">
      <div className="mx-auto max-w-310 px-5 py-9 sm:px-7">
        <p className="max-w-260 text-xs leading-[1.8] text-ink2">{copy.next.note}</p>
        <h2 className="mt-6 text-sm font-semibold">{copy.next.sourcesTitle}</h2><p className="mt-2 text-xs leading-[1.8] text-ink2">{copy.next.sourcesBody}</p>
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3"><SourceLink href={BUYER_GUIDE_SOURCES.title}>Registro Inmobiliario</SourceLink><SourceLink href={BUYER_GUIDE_SOURCES.transfer}>{copy.budget.taxSource}</SourceLink><SourceLink href={BUYER_GUIDE_SOURCES.ipi}>{copy.budget.ipiSource}</SourceLink><SourceLink href={BUYER_GUIDE_SOURCES.confotur}>MITUR · CONFOTUR</SourceLink></div>
      </div>
    </aside>
  </div>
}
