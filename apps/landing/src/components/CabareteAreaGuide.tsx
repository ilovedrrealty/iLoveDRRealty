import Link from 'next/link'

const copy = {
  en: {
    area: 'Cabarete · Puerto Plata · Dominican Republic',
    title: 'Cabarete real estate: buy, sell and rent',
    intro: 'Explore homes, villas, condos, apartments and land in Cabarete and the Dominican Republic’s North Coast. Tell I Love DR Realty what you are looking for and connect with our bilingual team.',
    buy: 'Property for sale in Cabarete',
    buyText: 'Compare villas, condos, apartments, land and commercial property using location, price, bedrooms and amenities. Share your budget and preferred property type so our team can help you review your options.',
    buyLink: 'Browse Cabarete properties for sale',
    rent: 'Cabarete rentals for your next stay',
    rentText: 'Looking for a monthly rental or a shorter stay? Search rental listings and tell us your dates, number of guests and preferred area. Ask our team to confirm current availability and rental terms before making plans.',
    rentLink: 'Explore Cabarete rentals',
    sell: 'Sell a home or property in Cabarete',
    sellText: 'Owners can start a selling inquiry with the property’s location, type and their preferred contact details. Our team can discuss the next steps for presenting the property and responding to interested buyers.',
    sellLink: 'Discuss selling your property',
    nearby: 'Explore the North Coast',
    nearbyText: 'Cabarete is in Puerto Plata province on the Dominican Republic’s North Coast. You can also compare listings in nearby Sosúa and across Puerto Plata, or read our local guides as you plan your search.',
    sosuaLink: 'Search Sosúa properties',
    guidesLink: 'Read local guides',
    contact: 'Talk to our team',
    contactText: 'Tell us whether you want to buy, sell or rent, and include your budget, timing and the areas you prefer. You can ask questions in English or Spanish.',
    contactLink: 'Contact I Love DR Realty',
    otherLanguage: 'Leer en español',
  },
  es: {
    area: 'Cabarete · Puerto Plata · República Dominicana',
    title: 'Bienes raíces en Cabarete: compra, venta y alquiler',
    intro: 'Explora casas, villas, condominios, apartamentos y terrenos en Cabarete y la costa norte de República Dominicana. Cuéntale a I Love DR Realty qué buscas y habla con nuestro equipo bilingüe.',
    buy: 'Propiedades en venta en Cabarete',
    buyText: 'Compara villas, condominios, apartamentos, terrenos y propiedades comerciales según ubicación, precio, habitaciones y comodidades. Comparte tu presupuesto y el tipo de inmueble que prefieres para recibir orientación sobre tus opciones.',
    buyLink: 'Ver propiedades en venta en Cabarete',
    rent: 'Alquileres en Cabarete para tu próxima estadía',
    rentText: '¿Buscas un alquiler mensual o una estadía más corta? Explora los anuncios de alquiler e indica las fechas, la cantidad de personas y la zona que prefieres. Consulta la disponibilidad y las condiciones actuales con nuestro equipo antes de hacer planes.',
    rentLink: 'Explorar alquileres en Cabarete',
    sell: 'Vende tu casa o propiedad en Cabarete',
    sellText: 'Los propietarios pueden iniciar una consulta con la ubicación, el tipo de inmueble y sus datos de contacto. Nuestro equipo puede conversar sobre los próximos pasos para presentar la propiedad y atender a los compradores interesados.',
    sellLink: 'Consultar sobre la venta de mi propiedad',
    nearby: 'Explora la costa norte',
    nearbyText: 'Cabarete está en la provincia de Puerto Plata, en la costa norte de República Dominicana. También puedes comparar propiedades en la cercana Sosúa y en Puerto Plata, o leer nuestras guías locales para preparar tu búsqueda.',
    sosuaLink: 'Buscar propiedades en Sosúa',
    guidesLink: 'Leer guías locales',
    contact: 'Habla con nuestro equipo',
    contactText: 'Indica si deseas comprar, vender o alquilar, tu presupuesto, el plazo y las zonas que te interesan. Puedes hacer tus preguntas en español o inglés.',
    contactLink: 'Contactar a I Love DR Realty',
    otherLanguage: 'Read in English',
  },
} as const

const button = 'inline-flex min-h-11 items-center justify-center rounded-full bg-sea px-5 py-3 text-sm font-semibold text-white'

export default function CabareteAreaGuide({ language }: { language: 'en' | 'es' }) {
  const t = copy[language]
  return <main lang={language} className="mx-auto max-w-310 space-y-12 px-4 py-12 text-ink sm:px-6 sm:py-16">
    <header className="max-w-3xl space-y-5">
      <p className="text-sm font-semibold text-sea">{t.area}</p>
      <h1 className="text-4xl font-bold leading-tight sm:text-5xl">{t.title}</h1>
      <p className="text-base leading-relaxed text-ink2">{t.intro}</p>
      <Link href={language === 'en' ? '/es/bienes-raices-cabarete/' : '/cabarete-real-estate/'} hrefLang={language === 'en' ? 'es-DO' : 'en'} className="inline-flex min-h-11 items-center font-semibold text-sea underline">{t.otherLanguage}</Link>
    </header>
    <div className="grid gap-8 md:grid-cols-2">
      <section className="space-y-4 rounded-2xl border border-line p-5 sm:p-7"><h2 className="text-2xl font-semibold">{t.buy}</h2><p className="text-base leading-relaxed text-ink2">{t.buyText}</p><Link className={button} href="/search/?location=Cabarete">{t.buyLink}</Link></section>
      <section className="space-y-4 rounded-2xl border border-line p-5 sm:p-7"><h2 className="text-2xl font-semibold">{t.rent}</h2><p className="text-base leading-relaxed text-ink2">{t.rentText}</p><Link className={button} href="/search/?purpose=rent&location=Cabarete">{t.rentLink}</Link></section>
      <section className="space-y-4 rounded-2xl border border-line p-5 sm:p-7"><h2 className="text-2xl font-semibold">{t.sell}</h2><p className="text-base leading-relaxed text-ink2">{t.sellText}</p><Link className={button} href="/selling/">{t.sellLink}</Link></section>
      <section className="space-y-4 rounded-2xl border border-line p-5 sm:p-7"><h2 className="text-2xl font-semibold">{t.nearby}</h2><p className="text-base leading-relaxed text-ink2">{t.nearbyText}</p><div className="flex flex-wrap gap-4"><Link className="inline-flex min-h-11 items-center font-semibold text-sea underline" href="/search/?location=Sos%C3%BAa">{t.sosuaLink}</Link><Link className="inline-flex min-h-11 items-center font-semibold text-sea underline" href="/local-guides/">{t.guidesLink}</Link></div></section>
    </div>
    <section className="max-w-3xl space-y-4"><h2 className="text-2xl font-semibold">{t.contact}</h2><p className="text-base leading-relaxed text-ink2">{t.contactText}</p><Link className={button} href="/contact/">{t.contactLink}</Link></section>
  </main>
}

export function CabareteAreaLinks() {
  return <section className="mx-auto max-w-310 border-t border-line px-4 py-12 text-ink sm:px-6">
    <div className="grid gap-8 md:grid-cols-2">
      <div lang="en" className="space-y-3"><h2 className="text-2xl font-semibold">Buy, sell or rent property in Cabarete</h2><p className="text-base leading-relaxed text-ink2">Explore Cabarete homes, villas, condos and land, with links to property searches and our local team.</p><Link href="/cabarete-real-estate/" className="inline-flex min-h-11 items-center font-semibold text-sea underline">Cabarete real estate guide</Link></div>
      <div lang="es" className="space-y-3"><h2 className="text-2xl font-semibold">Compra, vende o alquila en Cabarete</h2><p className="text-base leading-relaxed text-ink2">Explora casas, villas, apartamentos y terrenos en Cabarete, con acceso a las búsquedas y a nuestro equipo local.</p><Link href="/es/bienes-raices-cabarete/" hrefLang="es-DO" className="inline-flex min-h-11 items-center font-semibold text-sea underline">Guía de bienes raíces en Cabarete</Link></div>
    </div>
  </section>
}
