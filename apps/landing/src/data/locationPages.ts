export type LocationSection = { heading: string; paragraphs: string[] }
export type LocationFaq = { q: string; a: string }
export type LocationLocale = {
  title: string
  description: string
  h1: string
  intro: string
  availableHeading: string
  /** `{n}` is "12 " when a count exists and "" otherwise, so the sentence still reads cleanly. */
  available: string
  sections: LocationSection[]
  faqs: LocationFaq[]
  placeName: string
  containedIn?: string
  cta: string
}

export type LocationPage = {
  slug: string
  locations: string[]
  en: LocationLocale
  es: LocationLocale
}

const articles = {
  en: [
    { href: '/article/can-americans-buy/', label: 'Can foreigners buy property in the DR?' },
    { href: '/article/closing-costs-dr/', label: 'Dominican Republic closing costs' },
    { href: '/article/punta-cana-airbnb-roi/', label: 'Punta Cana rental ROI method' },
    { href: '/calculator/', label: 'ROI calculator' },
  ],
  es: [
    { href: '/es/article/can-americans-buy/', label: '¿Pueden los extranjeros comprar en la RD?' },
    { href: '/es/article/closing-costs-dr/', label: 'Costos de cierre en República Dominicana' },
    { href: '/es/article/punta-cana-airbnb-roi/', label: 'Método de ROI de alquiler en Punta Cana' },
    { href: '/calculator/', label: 'Calculadora de ROI' },
  ],
}

export const LOCATION_PAGES: LocationPage[] = [
  {
    slug: 'cabarete',
    locations: ['Cabarete'],
    en: {
      title: 'Cabarete Real Estate for Sale: Condos, Villas, Land',
      description: 'Browse Cabarete real estate: beachfront condos, villas and land near Kite Beach and Encuentro. Local bilingual team based in Cabarete.',
      h1: 'Cabarete real estate for sale',
      placeName: 'Cabarete',
      containedIn: 'Puerto Plata Province',
      intro: 'Cabarete is a small town on the north coast of the Dominican Republic, in Puerto Plata province, known for kitesurfing, windsurfing and surf. Cabarete Bay has hosted major water sports events, and the town keeps a lively mix of beach cafes, restaurants and local shops. It is also where I Love DR Realty began. Our team started at El Kaoba Hotel & Residence in Cabarete, so when you ask us about the area, you are asking people who live here.',
      availableHeading: 'Cabarete properties available now',
      available: 'Browse {n}listings in Cabarete, from condos near the beach to villas in gated communities and building land. Use the filters for price, bedrooms and property type. Every listing on our platform is checked by our admin team before it goes live, and prices are subject to change, so we confirm current availability with you.',
      sections: [
        { heading: 'Why buy in Cabarete', paragraphs: ['Buyers choose Cabarete for the beach lifestyle, a year-round outdoor sports scene and a walkable town centre. The Puerto Plata airport is about 25 minutes away by car (distance as stated by El Kaoba Hotel & Residence). Some buyers want a home for part of the year, some want a rental investment, and some want a place to live full time. Our ROI calculator helps you compare these paths before you spend any money.'] },
        { heading: 'Cabarete neighborhoods and beaches', paragraphs: ['Kite Beach and Encuentro are the best-known beach areas. Cabarete Centro offers the most walkable lifestyle, while areas toward Sosúa and the hills offer more space.'] },
        { heading: 'Buying in Cabarete as a foreigner', paragraphs: ['Foreign buyers can generally buy property in the Dominican Republic without residency. Read our guide on whether Americans can buy property in the DR, check the closing costs breakdown, and speak with an independent attorney before you pay a deposit. We introduce you to vetted bilingual attorneys and review every contract in English and Spanish.'] },
      ],
      faqs: [
        { q: 'Can foreigners buy property in Cabarete?', a: 'Generally yes, without residency. See our guide for the process and documents.' },
        { q: 'What does it cost to close?', a: 'See the closing costs article. Budget for the 3% transfer tax, attorney and notary fees.' },
      ],
      cta: 'Message us on WhatsApp or call (809) 610-8094. We reply within 24 hours in English and Spanish.',
    },
    es: {
      title: 'Bienes Raíces en Cabarete: Casas, Condos y Terrenos',
      description: 'Casas, apartamentos y terrenos en venta en Cabarete, cerca de Kite Beach y Encuentro. Equipo bilingüe con sede en Cabarete.',
      h1: 'Bienes raíces en venta en Cabarete',
      placeName: 'Cabarete',
      containedIn: 'Provincia de Puerto Plata',
      intro: 'Cabarete es un pueblo de la costa norte de la República Dominicana, en la provincia de Puerto Plata, conocido por el kitesurf, el windsurf y el surf. La bahía de Cabarete ha sido sede de grandes eventos de deportes acuáticos, y el pueblo mantiene un ambiente animado con cafés frente a la playa, restaurantes y comercios locales. Aquí también nació I Love DR Realty: nuestro equipo comenzó en El Kaoba Hotel & Residence, en Cabarete, así que cuando nos preguntas por la zona, hablas con personas que viven aquí.',
      availableHeading: 'Propiedades disponibles ahora',
      available: 'Explora {n}propiedades en Cabarete, desde apartamentos cerca de la playa hasta villas en residenciales cerrados y terrenos para construir. Filtra por precio, habitaciones y tipo. Cada anuncio de nuestra plataforma es verificado por el equipo antes de publicarse. Los precios pueden cambiar, por eso confirmamos la disponibilidad actual contigo.',
      sections: [
        { heading: 'Por qué comprar en Cabarete', paragraphs: ['Los compradores eligen Cabarete por el estilo de vida de playa, los deportes al aire libre durante todo el año y un centro donde se puede caminar. El aeropuerto de Puerto Plata queda a unos 25 minutos en carro (distancia indicada por El Kaoba Hotel & Residence). Unos buscan una casa para temporadas, otros una inversión de alquiler y otros un lugar para vivir todo el año. Nuestra calculadora de ROI te ayuda a comparar estas opciones antes de gastar dinero.'] },
        { heading: 'Zonas y playas', paragraphs: ['Kite Beach y Encuentro son las playas más conocidas. El centro de Cabarete ofrece el estilo de vida más caminable; las zonas hacia Sosúa y las lomas ofrecen más espacio.'] },
        { heading: 'Comprar en Cabarete siendo extranjero', paragraphs: ['En general, un extranjero puede comprar propiedades en la República Dominicana sin residencia. Lee nuestra guía sobre si los estadounidenses pueden comprar, revisa el desglose de costos de cierre y habla con un abogado independiente antes de pagar un depósito. Te presentamos abogados bilingües verificados y revisamos cada contrato en inglés y español.'] },
      ],
      faqs: [
        { q: '¿Puede un extranjero comprar propiedad en Cabarete?', a: 'En general sí, sin residencia. Consulta nuestra guía para el proceso y los documentos.' },
        { q: '¿Cuánto cuesta cerrar la compra?', a: 'Mira el artículo de costos de cierre: impuesto de transferencia del 3%, honorarios del abogado y notaría.' },
      ],
      cta: 'Escríbenos por WhatsApp o llama al (809) 610-8094. Respondemos en 24 horas, en español e inglés.',
    },
  },
  {
    slug: 'sosua',
    locations: ['Sosúa'],
    en: {
      title: 'Sosúa Real Estate for Sale: Villas, Condos, Land',
      description: 'Sosúa homes, condos, villas and land for sale on the Dominican Republic north coast. Bilingual local team and verified listings.',
      h1: 'Sosúa real estate for sale',
      placeName: 'Sosúa',
      intro: 'Sosúa sits on the north coast of the Dominican Republic between Puerto Plata and Cabarete. It has a calm bay, a long-established international community and a dense town centre with restaurants and services. For many buyers it is the practical middle ground: more services than a small beach town, and more space than the city.',
      availableHeading: 'Sosúa properties available now',
      available: 'We list {n}properties in Sosúa, including villas with private pools, condos in managed communities and building land. Use the filters to narrow by price, bedrooms and type. Listings are reviewed by our admin team before publication, and prices are subject to change.',
      sections: [
        { heading: 'Why buy in Sosúa', paragraphs: ['Buyers often tell us they want a base with everyday services close by: supermarkets, clinics, restaurants and beach access within a short drive. Sosúa also works well for buyers who plan to rent their property part of the year. Before you decide, run the numbers in our ROI calculator and read our Punta Cana rental ROI article as a method example for occupancy, costs and downside cases.'] },
        { heading: 'Areas of Sosúa', paragraphs: ['Sosúa is commonly described by its beach area and surrounding residential communities, with hillside and ocean-view developments inland. Ask us for the area that fits your budget and lifestyle.'] },
        { heading: 'Buying in Sosúa as a foreigner', paragraphs: ['Foreign buyers can generally purchase property without residency. Start with our guide on whether Americans can buy property in the Dominican Republic, then read the closing costs article. We recommend an independent attorney, a title search before any deposit, and a bilingual contract review. Our team introduces vetted attorneys and walks you through the steps.'] },
      ],
      faqs: [
        { q: 'Is Sosúa good for investment property?', a: 'It can be, but returns depend on price, occupancy and costs. Model them in the ROI calculator first.' },
        { q: 'Do I need residency to buy in Sosúa?', a: 'Generally no.' },
        { q: 'How do I get started?', a: 'Message us on WhatsApp or call (809) 610-8094.' },
      ],
      cta: 'Message us on WhatsApp or call (809) 610-8094.',
    },
    es: {
      title: 'Bienes Raíces en Sosúa: Villas, Apartamentos, Terrenos',
      description: 'Casas, villas, apartamentos y terrenos en venta en Sosúa, costa norte de República Dominicana. Equipo bilingüe y anuncios verificados.',
      h1: 'Bienes raíces en venta en Sosúa',
      placeName: 'Sosúa',
      intro: 'Sosúa está en la costa norte de la República Dominicana, entre Puerto Plata y Cabarete. Tiene una bahía tranquila, una comunidad internacional de larga data y un centro con restaurantes y servicios. Para muchos compradores es el punto medio práctico: más servicios que un pueblo de playa pequeño y más espacio que la ciudad.',
      availableHeading: 'Propiedades disponibles ahora',
      available: 'Tenemos {n}propiedades en Sosúa, entre ellas villas con piscina privada, apartamentos en residenciales administrados y terrenos para construir. Usa los filtros por precio, habitaciones y tipo. Nuestro equipo revisa los anuncios antes de publicarlos, y los precios pueden cambiar.',
      sections: [
        { heading: 'Por qué comprar en Sosúa', paragraphs: ['Muchos compradores nos dicen que buscan una base con servicios cerca: supermercados, clínicas, restaurantes y playa a poca distancia. Sosúa también funciona para quien piensa alquilar la propiedad parte del año. Antes de decidir, calcula los números en nuestra calculadora de ROI y lee nuestro artículo sobre ROI de alquiler en Punta Cana como ejemplo del método con el que modelamos ocupación, costos y escenarios adversos.'] },
        { heading: 'Zonas de Sosúa', paragraphs: ['Sosúa se describe normalmente por su zona de playa y las comunidades residenciales cercanas, con desarrollos de colina y vista al mar hacia el interior. Pregúntanos qué zona se ajusta a tu presupuesto y estilo de vida.'] },
        { heading: 'Comprar en Sosúa siendo extranjero', paragraphs: ['En general, los extranjeros pueden comprar sin residencia. Empieza con nuestra guía sobre si los estadounidenses pueden comprar propiedad en la República Dominicana y luego lee el artículo de costos de cierre. Recomendamos un abogado independiente, un estudio de título antes de cualquier depósito y revisión bilingüe del contrato. Te presentamos abogados verificados y te acompañamos en cada paso.'] },
      ],
      faqs: [
        { q: '¿Es Sosúa buena para invertir?', a: 'Puede serlo, pero el retorno depende del precio, la ocupación y los costos. Calcúlalo primero en la calculadora de ROI.' },
        { q: '¿Necesito residencia para comprar en Sosúa?', a: 'En general no.' },
        { q: '¿Cómo empiezo?', a: 'Escríbenos por WhatsApp o llama al (809) 610-8094.' },
      ],
      cta: 'Escríbenos por WhatsApp o llama al (809) 610-8094.',
    },
  },
  {
    slug: 'samana-las-terrenas',
    locations: ['Samaná', 'Las Terrenas'],
    en: {
      title: 'Samaná & Las Terrenas Real Estate for Sale',
      description: 'Villas, condos and land for sale in Samaná and Las Terrenas on the Dominican Republic\'s northeast coast. Bilingual guidance.',
      h1: 'Samaná and Las Terrenas real estate for sale',
      placeName: 'Samaná and Las Terrenas',
      intro: 'The Samaná peninsula, on the Dominican Republic\'s northeast coast, is known for green hills, long beaches and Samaná Bay. Las Terrenas, on the north shore of the peninsula, is a beach town with a strong international community and a lively restaurant scene, and it is one of the most searched places on the peninsula for buyers.',
      availableHeading: 'Properties available now',
      available: 'We list {n}properties in Samaná and Las Terrenas, including villas, condos near the beach and land. Filter by price, bedrooms and type. Our admin team reviews each listing before it is published, and prices are subject to change.',
      sections: [
        { heading: 'Why buy in Samaná or Las Terrenas', paragraphs: ['Buyers choose this part of the country for a quieter, greener alternative to the big resort zones. Some buy a villa for personal use, others buy to rent part of the year. Because rental returns vary widely by location and season, we recommend you model scenarios in our ROI calculator before you commit. Our Punta Cana rental article shows the method we use for occupancy, costs and downside cases.'] },
        { heading: 'Areas', paragraphs: ['Las Terrenas has the most services and restaurants. Samaná town sits on the bay and is the peninsula\'s main port.'] },
        { heading: 'Buying checklist', paragraphs: ['Foreign buyers can generally buy without residency. Verify title and boundaries, hire an independent attorney, review the contract in English and Spanish, and budget for closing costs, including the 3% transfer tax. Read our guides on buying as an American and on closing costs.'] },
      ],
      faqs: [
        { q: 'Is Las Terrenas a good place to buy?', a: 'It depends on your goals. Start with the ROI calculator and speak with our team.' },
        { q: 'Can foreigners buy land in Samaná?', a: 'Generally yes, with proper title checks.' },
        { q: 'How do I arrange a visit?', a: 'WhatsApp or (809) 610-8094.' },
      ],
      cta: 'WhatsApp or call (809) 610-8094 to arrange a visit.',
    },
    es: {
      title: 'Bienes Raíces en Samaná y Las Terrenas',
      description: 'Villas, apartamentos y terrenos en venta en Samaná y Las Terrenas, costa noreste de República Dominicana. Asesoría bilingüe.',
      h1: 'Bienes raíces en venta en Samaná y Las Terrenas',
      placeName: 'Samaná y Las Terrenas',
      intro: 'La península de Samaná, en la costa noreste de la República Dominicana, es conocida por sus colinas verdes, sus playas largas y la bahía de Samaná. Las Terrenas, en la costa norte de la península, es un pueblo de playa con una fuerte comunidad internacional y una oferta de restaurantes animada, y es uno de los lugares más buscados de la península por los compradores.',
      availableHeading: 'Propiedades disponibles ahora',
      available: 'Tenemos {n}propiedades en Samaná y Las Terrenas, entre ellas villas, apartamentos cerca de la playa y terrenos. Filtra por precio, habitaciones y tipo. Nuestro equipo revisa cada anuncio antes de publicarlo, y los precios pueden cambiar.',
      sections: [
        { heading: 'Por qué comprar en Samaná o Las Terrenas', paragraphs: ['Los compradores eligen esta zona como una alternativa más tranquila y verde que las grandes zonas turísticas. Algunos compran una villa para uso personal y otros para alquilarla parte del año. Como el retorno de un alquiler varía mucho según la ubicación y la temporada, te recomendamos modelar escenarios en nuestra calculadora de ROI antes de comprometerte. Nuestro artículo sobre alquiler en Punta Cana muestra el método que usamos para ocupación, costos y escenarios adversos.'] },
        { heading: 'Zonas', paragraphs: ['Las Terrenas tiene más servicios y restaurantes. Samaná ciudad está en la bahía y es el puerto principal de la península.'] },
        { heading: 'Lista para comprar', paragraphs: ['En general, los extranjeros pueden comprar sin residencia. Verifica el título y los linderos, contrata un abogado independiente, revisa el contrato en inglés y español y presupuesta los costos de cierre, incluido el impuesto de transferencia del 3%. Lee nuestras guías sobre compra para estadounidenses y costos de cierre.'] },
      ],
      faqs: [
        { q: '¿Es buena idea comprar en Las Terrenas?', a: 'Depende de tus metas. Empieza con la calculadora de ROI y habla con nuestro equipo.' },
        { q: '¿Pueden los extranjeros comprar terrenos en Samaná?', a: 'En general sí, con verificación de título.' },
        { q: '¿Cómo organizo una visita?', a: 'Por WhatsApp o al (809) 610-8094.' },
      ],
      cta: 'Escríbenos por WhatsApp o llama al (809) 610-8094.',
    },
  },
  {
    slug: 'santiago',
    locations: ['Santiago'],
    en: {
      title: 'Santiago, DR Real Estate: Houses, Apartments, Land',
      description: 'Houses, apartments and land for sale in Santiago de los Caballeros, the Dominican Republic\'s second city. Bilingual guidance.',
      h1: 'Santiago de los Caballeros real estate for sale',
      placeName: 'Santiago de los Caballeros',
      containedIn: 'Cibao valley',
      intro: 'Santiago de los Caballeros is the second-largest city in the Dominican Republic and the commercial centre of the Cibao valley, in the north of the country. It has universities, hospitals, businesses and the Cibao international airport. Unlike resort areas, Santiago is a working city, so most demand comes from people who live and work here, from Dominican families, and from the diaspora returning home.',
      availableHeading: 'Properties available now',
      available: 'We list {n}properties in Santiago. Filter by price, bedrooms and type. Our admin team reviews listings before they are published, and prices are subject to change.',
      sections: [
        { heading: 'Why look at Santiago', paragraphs: ['Buyers consider Santiago for full-time living, for rental income from long-term tenants rather than tourists, and for a base with city services and lower seasonality than a beach town. Because rental assumptions are different from a tourist rental, use our ROI calculator with conservative scenarios, and do not apply beach-rental occupancy numbers to a city apartment.'] },
        { heading: 'Who buys here', paragraphs: ['Dominican residents, diaspora families in the United States and Puerto Rico, and foreign professionals who prefer a city base. Our team is bilingual, so contracts and questions can be handled in English or Spanish.'] },
        { heading: 'Buying checklist', paragraphs: ['Foreign buyers can generally buy without residency. Confirm the title certificate and any liens, check the building\'s maintenance fees and legal status for apartments, use an independent attorney, and budget for closing costs, including the 3% transfer tax. Read our closing costs article and our guide for American buyers.'] },
      ],
      faqs: [
        { q: 'Is Santiago cheaper than the coast?', a: 'Prices vary by neighborhood. Compare current listings on our search page.' },
        { q: 'Can foreigners buy in Santiago?', a: 'Generally yes.' },
        { q: 'Do you have an office in Santiago?', a: 'The team is based in Cabarete. We arrange visits with local partners.' },
      ],
      cta: 'Message us on WhatsApp or call (809) 610-8094.',
    },
    es: {
      title: 'Bienes Raíces en Santiago, RD: Casas y Apartamentos',
      description: 'Casas, apartamentos y terrenos en venta en Santiago de los Caballeros, República Dominicana. Anuncios verificados y asesoría bilingüe.',
      h1: 'Casas y apartamentos en venta en Santiago, República Dominicana',
      placeName: 'Santiago de los Caballeros',
      containedIn: 'Valle del Cibao',
      intro: 'Santiago de los Caballeros es la segunda ciudad más grande de la República Dominicana y el centro comercial del valle del Cibao, en el norte del país. Tiene universidades, hospitales, empresas y el aeropuerto internacional del Cibao. A diferencia de las zonas turísticas, Santiago es una ciudad de trabajo, por eso la mayor parte de la demanda viene de personas que viven y trabajan aquí, de familias dominicanas y de la diáspora que regresa.',
      availableHeading: 'Propiedades disponibles ahora',
      available: 'Tenemos {n}propiedades en Santiago. Filtra por precio, habitaciones y tipo. Nuestro equipo revisa los anuncios antes de publicarlos, y los precios pueden cambiar.',
      sections: [
        { heading: 'Por qué mirar Santiago', paragraphs: ['Los compradores consideran Santiago para vivir todo el año, para generar ingresos de alquiler con inquilinos de larga estadía en lugar de turistas, y como base con servicios de ciudad y menos estacionalidad que un pueblo de playa. Como los supuestos de alquiler son distintos a los de un alquiler turístico, usa nuestra calculadora de ROI con escenarios conservadores y no apliques cifras de ocupación de playa a un apartamento de ciudad.'] },
        { heading: 'Quién compra aquí', paragraphs: ['Residentes dominicanos, familias de la diáspora en Estados Unidos y Puerto Rico, y profesionales extranjeros que prefieren una base urbana. Nuestro equipo es bilingüe, así que los contratos y las dudas se resuelven en español o en inglés.'] },
        { heading: 'Lista para comprar', paragraphs: ['En general, los extranjeros pueden comprar sin residencia. Confirma el certificado de título y los gravámenes, revisa las cuotas de mantenimiento y la situación legal del edificio en el caso de apartamentos, usa un abogado independiente y presupuesta los costos de cierre, incluido el impuesto de transferencia del 3%. Lee nuestro artículo de costos de cierre y la guía para compradores estadounidenses.'] },
      ],
      faqs: [
        { q: '¿Es Santiago más barata que la costa?', a: 'Los precios varían por sector. Compara los anuncios actuales en nuestra búsqueda.' },
        { q: '¿Pueden comprar los extranjeros en Santiago?', a: 'En general sí.' },
        { q: '¿Tienen oficina en Santiago?', a: 'Hoy el equipo está en Cabarete. Coordinamos visitas con aliados locales.' },
      ],
      cta: 'Escríbenos por WhatsApp o llama al (809) 610-8094.',
    },
  },
  {
    slug: 'puerto-plata',
    locations: ['Puerto Plata'],
    en: {
      title: 'Puerto Plata Real Estate: Homes, Condos, Beach Land',
      description: 'Houses, condos and land for sale in Puerto Plata, Playa Dorada and the Amber Coast. Verified listings and a bilingual local team.',
      h1: 'Puerto Plata real estate for sale',
      placeName: 'Puerto Plata',
      intro: 'Puerto Plata is the provincial capital of the north coast, on the stretch known as the Amber Coast. It is home to the Gregorio Luperón international airport, the historic city centre, the Malecón seafront and the cable car up Isabel de Torres mountain. Nearby beach areas such as Playa Dorada, Costambar and Cofresí are among the best-known places to look for a home or an investment on the north coast.',
      availableHeading: 'Puerto Plata properties available now',
      available: 'We list {n}properties around Puerto Plata, including apartments in resort communities, houses in residential areas and land. Filter by price, bedrooms and type. Our admin team reviews every listing before it goes live, and prices are subject to change.',
      sections: [
        { heading: 'Why buy in Puerto Plata', paragraphs: ['The city offers hospitals, banks, shopping and a major airport, with beaches close by, which makes it practical for full-time residents and for owners who travel. Buyers also compare Puerto Plata with its neighbours Sosúa and Cabarete, which are quieter and smaller. Our team is based in Cabarete, so we can arrange visits across the whole area in one trip.'] },
        { heading: 'Areas to know', paragraphs: ['Playa Dorada, Costambar, Cofresí and the city centre are the places buyers ask about most often on this part of the coast.'] },
        { heading: 'Buying checklist', paragraphs: ['Verify the title certificate, check for liens and boundary surveys, use an independent attorney and plan for closing costs, including the 3% transfer tax. Read our guides on whether Americans can buy and on closing costs, and use the ROI calculator before making an offer.'] },
      ],
      faqs: [
        { q: 'Is Puerto Plata good for foreign buyers?', a: 'Foreigners can generally buy without residency. See our guide.' },
        { q: 'Which airport is closest?', a: 'Puerto Plata\'s international airport.' },
      ],
      cta: 'Message us on WhatsApp or call (809) 610-8094.',
    },
    es: {
      title: 'Bienes Raíces en Puerto Plata: Casas y Apartamentos',
      description: 'Casas, apartamentos y terrenos en venta en Puerto Plata, Playa Dorada y la Costa de Ámbar. Anuncios verificados y equipo bilingüe.',
      h1: 'Bienes raíces en venta en Puerto Plata',
      placeName: 'Puerto Plata',
      intro: 'Puerto Plata es la capital provincial de la costa norte, en el tramo conocido como la Costa de Ámbar. Allí están el aeropuerto internacional Gregorio Luperón, el centro histórico, el Malecón y el teleférico a la montaña Isabel de Torres. Zonas de playa cercanas como Playa Dorada, Costambar y Cofresí están entre las más conocidas para buscar una casa o una inversión en la costa norte.',
      availableHeading: 'Propiedades disponibles ahora',
      available: 'Tenemos {n}propiedades en la zona de Puerto Plata, entre ellas apartamentos en residenciales turísticos, casas en zonas residenciales y terrenos. Filtra por precio, habitaciones y tipo. Nuestro equipo revisa cada anuncio antes de publicarlo, y los precios pueden cambiar.',
      sections: [
        { heading: 'Por qué comprar en Puerto Plata', paragraphs: ['La ciudad cuenta con hospitales, bancos, comercios y un aeropuerto importante, con playas cerca, lo que la hace práctica para residentes permanentes y para propietarios que viajan. Muchos compradores la comparan con Sosúa y Cabarete, que son más pequeñas y tranquilas. Nuestro equipo está en Cabarete y podemos organizar visitas por toda la zona en un solo viaje.'] },
        { heading: 'Zonas que conviene conocer', paragraphs: ['Playa Dorada, Costambar, Cofresí y el centro son las zonas por las que más preguntan los compradores en este tramo de la costa.'] },
        { heading: 'Lista para comprar', paragraphs: ['Verifica el certificado de título, revisa gravámenes y planos de deslinde, usa un abogado independiente y prevé los costos de cierre, incluido el impuesto de transferencia del 3%. Lee nuestras guías sobre si los estadounidenses pueden comprar y sobre costos de cierre, y usa la calculadora de ROI antes de hacer una oferta.'] },
      ],
      faqs: [
        { q: '¿Es buena Puerto Plata para compradores extranjeros?', a: 'En general, los extranjeros pueden comprar sin residencia. Consulta nuestra guía.' },
        { q: '¿Qué aeropuerto queda más cerca?', a: 'El aeropuerto internacional de Puerto Plata.' },
      ],
      cta: 'Escríbenos por WhatsApp o llama al (809) 610-8094.',
    },
  },
  {
    slug: 'punta-cana',
    locations: ['Punta Cana', 'Cap Cana'],
    en: {
      title: 'Punta Cana Real Estate for Sale: Condos and Villas',
      description: 'Condos, villas and land for sale in Punta Cana, Bávaro and Cap Cana. Bilingual guidance, ROI tools and verified listings.',
      h1: 'Punta Cana real estate for sale',
      placeName: 'Punta Cana',
      intro: 'Punta Cana, at the eastern tip of the Dominican Republic, is the country\'s largest resort region. It includes Bávaro, Cap Cana and Uvero Alto, a major international airport and a long line of beaches. It is the most active market in the country for vacation rentals and condo investments, which also makes it the most competitive.',
      availableHeading: 'Properties available now',
      available: 'We list {n}properties in Punta Cana and Cap Cana. Filter by price, bedrooms and type. Prices and availability are subject to change, so we confirm current details with you. Some listings are project renderings or community images; see each original listing.',
      sections: [
        { heading: 'Why Punta Cana', paragraphs: ['Buyers come for the beach, the airport access and the established rental market. If you plan to rent your property, treat any marketing yield as a claim to test, not a promise. Our guide on Punta Cana rental ROI shows how to verify occupancy and nightly rates, separate revenue from net cash flow, and compare downside scenarios, and the ROI calculator lets you run conservative, moderate and optimistic cases.'] },
        { heading: 'Areas', paragraphs: ['Bávaro, Cap Cana and Uvero Alto are part of this region, as described above.'] },
        { heading: 'CONFOTUR', paragraphs: ['Some tourism projects may qualify for CONFOTUR tax benefits. These are not automatic: we check eligibility before you buy and walk you through the paperwork. See our closing costs article.'] },
        { heading: 'Based in Cabarete, working across the country', paragraphs: ['Our team is based in Cabarete on the north coast. If you are comparing Punta Cana with the north coast, we can show you both.'] },
      ],
      faqs: [
        { q: 'Can foreigners buy in Punta Cana?', a: 'Generally yes, without residency.' },
        { q: 'Is a Punta Cana Airbnb a good investment?', a: 'It depends on price, occupancy and costs. See the ROI guide.' },
        { q: 'What are the closing costs?', a: 'See the closing costs article. Budget for the 3% transfer tax and fees.' },
      ],
      cta: 'Message us on WhatsApp or call (809) 610-8094.',
    },
    es: {
      title: 'Bienes Raíces en Punta Cana: Apartamentos y Villas',
      description: 'Apartamentos, villas y terrenos en venta en Punta Cana, Bávaro y Cap Cana. Asesoría bilingüe, herramientas de ROI y anuncios verificados.',
      h1: 'Apartamentos y villas en venta en Punta Cana',
      placeName: 'Punta Cana',
      intro: 'Punta Cana, en el extremo este de la República Dominicana, es la mayor región turística del país. Incluye Bávaro, Cap Cana y Uvero Alto, un gran aeropuerto internacional y una larga franja de playas. Es el mercado más activo del país para alquileres vacacionales e inversión en apartamentos, y por eso también es el más competitivo.',
      availableHeading: 'Propiedades disponibles ahora',
      available: 'Tenemos {n}propiedades en Punta Cana y Cap Cana. Filtra por precio, habitaciones y tipo. Los precios y la disponibilidad pueden cambiar, por eso confirmamos los detalles actuales contigo. Algunos anuncios usan renders de proyectos o imágenes de la comunidad; consulta cada anuncio original.',
      sections: [
        { heading: 'Por qué Punta Cana', paragraphs: ['Los compradores vienen por la playa, el acceso al aeropuerto y un mercado de alquiler establecido. Si piensas alquilar tu propiedad, trata cualquier rentabilidad de folleto como una afirmación que debes comprobar, no como una promesa. Nuestra guía de ROI de alquiler en Punta Cana muestra cómo verificar ocupación y tarifas, separar ingresos de flujo neto y comparar escenarios adversos, y la calculadora te permite correr casos conservador, moderado y optimista.'] },
        { heading: 'Zonas', paragraphs: ['Bávaro, Cap Cana y Uvero Alto forman parte de esta región, como se describe arriba.'] },
        { heading: 'CONFOTUR', paragraphs: ['Algunos proyectos turísticos pueden calificar para beneficios fiscales de CONFOTUR. No son automáticos: verificamos la elegibilidad antes de comprar y te guiamos con el papeleo. Consulta nuestro artículo de costos de cierre.'] },
        { heading: 'Con sede en Cabarete, trabajando en todo el país', paragraphs: ['Nuestro equipo está en Cabarete, en la costa norte. Si comparas Punta Cana con la costa norte, podemos mostrarte ambas.'] },
      ],
      faqs: [
        { q: '¿Pueden comprar los extranjeros en Punta Cana?', a: 'En general sí, sin residencia.' },
        { q: '¿Es buena inversión un Airbnb en Punta Cana?', a: 'Depende del precio, la ocupación y los costos. Consulta la guía de ROI.' },
        { q: '¿Cuáles son los costos de cierre?', a: 'Consulta el artículo. Presupuesta el impuesto de transferencia del 3% y los honorarios.' },
      ],
      cta: 'Escríbenos por WhatsApp o llama al (809) 610-8094.',
    },
  },
]

export const LOCATION_ROUTES = LOCATION_PAGES.map(page => ({
  slug: page.slug,
  en: `/real-estate/${page.slug}/`,
  es: `/es/bienes-raices/${page.slug}/`,
}))

export const LOCATION_GUIDE_LINKS = {
  en: LOCATION_PAGES.map(page => ({ href: `/real-estate/${page.slug}/`, label: page.en.h1 })),
  es: LOCATION_PAGES.map(page => ({ href: `/es/bienes-raices/${page.slug}/`, label: page.es.h1 })),
}

export function locationBySlug(slug: string): LocationPage | undefined {
  return LOCATION_PAGES.find(page => page.slug === slug)
}

export { articles as LOCATION_ARTICLES }
