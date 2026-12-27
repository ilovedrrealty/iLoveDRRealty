import type { ProvinceISO } from './drProvinceProfiles'

export type ProvinceHighlight = Readonly<{ knownFor: { en: string; es: string }; attractions: readonly { name: { en: string; es: string }; summary: { en: string; es: string }; municipality: string | null; sharedWithISOs: readonly string[]; sources: readonly { url: string; title: string; association: string; scope: string; sourceKey?: string }[]; currentAccess?: string | null; currentOpeningHours?: string | null; accessLocality?: { en: string; es: string }; localityLabel?: string }[]; notes: readonly string[] }>

/** Original concise translations; associations are not current opening/access promises. */
export const PROVINCE_HIGHLIGHTS: Readonly<Record<ProvinceISO, ProvinceHighlight>> = {
  "DO-01": {
    "knownFor": {
      "en": "The national capital’s colonial heritage, museums and urban gardens.",
      "es": "Patrimonio colonial, museos y jardines de la capital nacional."
    },
    "attractions": [
      {
        "name": {
          "en": "Colonial City of Santo Domingo",
          "es": "Ciudad Colonial de Santo Domingo"
        },
        "summary": {
          "en": "Historic streets and a UNESCO World Heritage site.",
          "es": "Calles históricas y un sitio del Patrimonio Mundial."
        },
        "municipality": "Santo Domingo de Guzmán",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://whc.unesco.org/en/list/526",
            "title": "Colonial City of Santo Domingo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Colonial City and cathedral heritage; explicitly Distrito Nacional.",
            "sourceKey": "dn-unesco"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Primate Cathedral of the Americas",
          "es": "Catedral Primada de América"
        },
        "summary": {
          "en": "The cathedral within the Colonial City.",
          "es": "La catedral situada en la Ciudad Colonial."
        },
        "municipality": "Santo Domingo de Guzmán",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://whc.unesco.org/en/list/526",
            "title": "Colonial City of Santo Domingo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Colonial City and cathedral heritage; explicitly Distrito Nacional.",
            "sourceKey": "dn-unesco"
          },
          {
            "url": "https://www.godominicanrepublic.com/destinations/santo-domingo",
            "title": "Santo Domingo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Colonial landmarks and urban gardens; destination page also groups nearby areas, so it is not a province boundary source.",
            "sourceKey": "dn-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "National Botanical Garden",
          "es": "Jardín Botánico Nacional"
        },
        "summary": {
          "en": "Botanical collections and urban green space.",
          "es": "Colecciones botánicas y áreas verdes urbanas."
        },
        "municipality": "Santo Domingo de Guzmán",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://jbn.gob.do/transparencia/index.php",
            "title": "Jardín Botánico Nacional transparency portal",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Institution identifies its Santo Domingo,D.N. address; garden identity corroborated by official tourism.",
            "sourceKey": "dn-garden"
          },
          {
            "url": "https://www.godominicanrepublic.com/destinations/santo-domingo",
            "title": "Santo Domingo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Colonial landmarks and urban gardens; destination page also groups nearby areas, so it is not a province boundary source.",
            "sourceKey": "dn-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-02": {
    "knownFor": {
      "en": "South-coast beaches and landmarks of Dominican independence.",
      "es": "Playas del sur y lugares vinculados a la independencia dominicana."
    },
    "attractions": [
      {
        "name": {
          "en": "Monte Río Beach",
          "es": "Playa Monte Río"
        },
        "summary": {
          "en": "A coastal beach near the provincial capital.",
          "es": "Una playa cercana a la cabecera provincial."
        },
        "municipality": "Azua de Compostela",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientoazua.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists Monte Río,Caobita and19deMarzo monument as Azua attractions. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "azua-town"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "La Caobita Beach",
          "es": "Playa La Caobita"
        },
        "summary": {
          "en": "A named beach of Azua’s coast.",
          "es": "Una de las playas de la costa de Azua."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientoazua.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists Monte Río,Caobita and19deMarzo monument as Azua attractions. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "azua-town"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "19 de Marzo Monument",
          "es": "Monumento 19 de Marzo"
        },
        "summary": {
          "en": "An independence-history landmark in the city.",
          "es": "Un monumento de la historia independentista de la ciudad."
        },
        "municipality": "Azua de Compostela",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientoazua.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists Monte Río,Caobita and19deMarzo monument as Azua attractions. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "azua-town"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": [
      "LaCaobita municipality not independently verified here; leave null rather than infer."
    ]
  },
  "DO-03": {
    "knownFor": {
      "en": "Springs and mountain landscapes around the Neiba basin.",
      "es": "Manantiales y paisajes montañosos del entorno de Neiba."
    },
    "attractions": [
      {
        "name": {
          "en": "Las Marías Natural Monument",
          "es": "Monumento Natural Las Marías"
        },
        "summary": {
          "en": "Protected freshwater springs at the foot of Sierra de Neiba.",
          "es": "Manantiales protegidos al pie de la Sierra de Neiba."
        },
        "municipality": "Galván",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ambiente.gob.do/wp/download/2106/areas-protegidas/294266/monumento-natural-las-marias.pdf#page=2",
            "title": "Monumento Natural Las Marías",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Las Marías in municipalityGalván, provinceBahoruco; freshwater springs and protected landscape.",
            "sourceKey": "baoruco-springs"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Sierra de Neiba National Park",
          "es": "Parque Nacional Sierra de Neiba"
        },
        "summary": {
          "en": "A mountain park shared by four provinces.",
          "es": "Un parque montañoso compartido por cuatro provincias."
        },
        "municipality": null,
        "sharedWithISOs": [
          "DO-07",
          "DO-10",
          "DO-22"
        ],
        "sources": [
          {
            "url": "https://sinia.ambiente.gob.do/documentacion/descarga/julio-2026-mmarn-planmanejosierraneiba-2024/MMARN_PlanManejoSierraNeiba_2024.pdf#page=14",
            "title": "Plan de Manejo Sierra de Neiba2024",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "National park portions in Independencia,SanJuan,ElíasPiña andBahoruco. Shared site, not wholly one province.",
            "sourceKey": "sierra-neiba"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-04": {
    "knownFor": {
      "en": "River pools, pebble beaches and mountains on the southwest coast.",
      "es": "Balnearios fluviales, playas de piedras y montañas en la costa suroeste."
    },
    "attractions": [
      {
        "name": {
          "en": "San Rafael River and Beach",
          "es": "Río y Playa San Rafael"
        },
        "summary": {
          "en": "River pools meet a stone-covered coast.",
          "es": "Pozas fluviales junto a una costa de piedras."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/barahona",
            "title": "Barahona",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "SanRafael,LosPatos andQuemaito; broad destination also lists cross-province sites which were excluded.",
            "sourceKey": "barahona-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Los Patos Beach and River",
          "es": "Playa y Río Los Patos"
        },
        "summary": {
          "en": "A pebble beach beside the Los Patos River.",
          "es": "Una playa de piedras junto al río Los Patos."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/things-to-do/playa-los-patos",
            "title": "Playa Los Patos",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "LosPatos beach and adjacent river on Barahona coast.",
            "sourceKey": "barahona-patos"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "El Quemaito Beach",
          "es": "Playa El Quemaito"
        },
        "summary": {
          "en": "A coastal stop known for its pebble shoreline.",
          "es": "Un lugar costero reconocido por su orilla de piedras."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/barahona",
            "title": "Barahona",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "SanRafael,LosPatos andQuemaito; broad destination also lists cross-province sites which were excluded.",
            "sourceKey": "barahona-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": [
      "Submunicipal associations not asserted from a broad tourism destination page."
    ]
  },
  "DO-05": {
    "knownFor": {
      "en": "Restoration heritage and river landscapes near the frontier.",
      "es": "Patrimonio de la Restauración y paisajes fluviales de la frontera."
    },
    "attractions": [
      {
        "name": {
          "en": "Grito de Capotillo Monument",
          "es": "Monumento al Grito de Capotillo"
        },
        "summary": {
          "en": "A monument associated with the Restoration struggle.",
          "es": "Un monumento vinculado a la gesta restauradora."
        },
        "municipality": "Loma de Cabrera",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientolomadecabrera.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists BalnearioElSalto on Masacre/Dajabón river and MonumentoalGritodeCapotillo. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "dajabon-town"
          },
          {
            "url": "https://municipalidadentusmanos.gob.do/junta-municipal/junta-de-distrito-municipal-de-capotillo-d-m/",
            "title": "Capotillo(D.M.)",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Capotillo is municipal district of Loma de Cabrera,provinceDajabón; association only, no new geography imported.",
            "sourceKey": "dajabon-admin"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "El Salto River Bathing Area",
          "es": "Balneario El Salto"
        },
        "summary": {
          "en": "A local bathing spot on the Masacre/Dajabón River.",
          "es": "Un balneario local en el río Masacre o Dajabón."
        },
        "municipality": "Loma de Cabrera",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientolomadecabrera.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists BalnearioElSalto on Masacre/Dajabón river and MonumentoalGritodeCapotillo. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "dajabon-town"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-06": {
    "knownFor": {
      "en": "Cacao experiences and forested hills around San Francisco de Macorís.",
      "es": "Experiencias del cacao y montañas boscosas cerca de San Francisco de Macorís."
    },
    "attractions": [
      {
        "name": {
          "en": "El Sendero del Cacao",
          "es": "El Sendero del Cacao"
        },
        "summary": {
          "en": "A cacao-growing and chocolate interpretation experience.",
          "es": "Una experiencia de cultivo del cacao e interpretación del chocolate."
        },
        "municipality": "San Francisco de Macorís",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/blog/post/chocolate-route-exploring-the-taste-of-the-dominican-republic",
            "title": "Chocolate Route: Exploring the Taste of the Dominican Republic",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "SenderodelCacao at SanFranciscodeMacorís explicitly in Duarte.",
            "sourceKey": "duarte-cacao"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Loma Quita Espuela Scientific Reserve",
          "es": "Reserva Científica Loma Quita Espuela"
        },
        "summary": {
          "en": "A forest reserve shared with María Trinidad Sánchez.",
          "es": "Una reserva boscosa compartida con María Trinidad Sánchez."
        },
        "municipality": null,
        "sharedWithISOs": [
          "DO-14"
        ],
        "sources": [
          {
            "url": "https://ambiente.gob.do/informacion-ambiental/informacion-provincial/duarte/",
            "title": "Duarte provincial environmental information",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "LomaQuitaEspuela is present in Duarte; no population or area figures reused.",
            "sourceKey": "duarte-environment"
          },
          {
            "url": "https://ambiente.gob.do/wp/download/3013/proyecto-gef7/312519/mgas-gef7-rev-bm-rv-fr-nov-2025.pdf#page=116",
            "title": "MGAS integrated landscape project2025",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "LomaQuitaEspuela is between Duarte andMaríaTrinidadSánchez; shared reserve association, no boundary reconstruction.",
            "sourceKey": "quita-shared"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-07": {
    "knownFor": {
      "en": "Bánica’s religious heritage and historic landmarks in the borderlands.",
      "es": "Patrimonio religioso y lugares históricos de Bánica en la frontera."
    },
    "attractions": [
      {
        "name": {
          "en": "Cerro de San Francisco",
          "es": "Cerro de San Francisco"
        },
        "summary": {
          "en": "A hill and cave associated with local pilgrimage.",
          "es": "Un cerro y una cueva vinculados a la peregrinación local."
        },
        "municipality": "Bánica",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientobanica.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "CerrodeSanFrancisco pilgrimage cave and RelojdeSol; municipality footer specifies ElíasPiña. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "banica-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Bánica Sundial",
          "es": "Reloj de Sol de Bánica"
        },
        "summary": {
          "en": "A preserved historic sundial.",
          "es": "Un reloj de sol histórico conservado."
        },
        "municipality": "Bánica",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientobanica.gob.do/historia/",
            "title": "Historia",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Corroborates historic sundial and local religious heritage; no speculative construction date repeated.",
            "sourceKey": "banica-history"
          },
          {
            "url": "https://ayuntamientobanica.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "CerrodeSanFrancisco pilgrimage cave and RelojdeSol; municipality footer specifies ElíasPiña. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "banica-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-08": {
    "knownFor": {
      "en": "Miches’ Atlantic beaches, lagoons and panoramic hills.",
      "es": "Playas atlánticas, lagunas y montañas panorámicas de Miches."
    },
    "attractions": [
      {
        "name": {
          "en": "Montaña Redonda",
          "es": "Montaña Redonda"
        },
        "summary": {
          "en": "A hilltop viewpoint over coast and lagoons.",
          "es": "Un mirador de montaña hacia la costa y las lagunas."
        },
        "municipality": "Miches",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/blog/post/miches-50-kilometros-de-sol-y-playa",
            "title": "Miches:50kilómetros de sol y playa",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Explicitly places Miches in ElSeibo and names Esmeralda,MontañaRedonda and Redonda/Limón lagoons.",
            "sourceKey": "miches-admin"
          },
          {
            "url": "https://www.godominicanrepublic.com/destinations/miches",
            "title": "Miches",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "MontañaRedonda,PlayaEsmeralda andLagunaRedonda; nearby cross-province destinations are not assigned to ElSeibo.",
            "sourceKey": "miches-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Esmeralda Beach",
          "es": "Playa Esmeralda"
        },
        "summary": {
          "en": "A named beach on the Miches coast.",
          "es": "Una playa de la costa de Miches."
        },
        "municipality": "Miches",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/blog/post/miches-50-kilometros-de-sol-y-playa",
            "title": "Miches:50kilómetros de sol y playa",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Explicitly places Miches in ElSeibo and names Esmeralda,MontañaRedonda and Redonda/Limón lagoons.",
            "sourceKey": "miches-admin"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Laguna Redonda",
          "es": "Laguna Redonda"
        },
        "summary": {
          "en": "A coastal lagoon of the Miches area.",
          "es": "Una laguna costera del entorno de Miches."
        },
        "municipality": "Miches",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/blog/post/miches-50-kilometros-de-sol-y-playa",
            "title": "Miches:50kilómetros de sol y playa",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Explicitly places Miches in ElSeibo and names Esmeralda,MontañaRedonda and Redonda/Limón lagoons.",
            "sourceKey": "miches-admin"
          },
          {
            "url": "https://www.godominicanrepublic.com/destinations/miches",
            "title": "Miches",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "MontañaRedonda,PlayaEsmeralda andLagunaRedonda; nearby cross-province destinations are not assigned to ElSeibo.",
            "sourceKey": "miches-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-09": {
    "knownFor": {
      "en": "Moca’s cultural heritage, Jamao’s rivers and Gaspar Hernández’s coast.",
      "es": "Patrimonio cultural de Moca, ríos de Jamao y costa de Gaspar Hernández."
    },
    "attractions": [
      {
        "name": {
          "en": "President Ramón Cáceres Museum",
          "es": "Museo Presidente Ramón Cáceres"
        },
        "summary": {
          "en": "A museum of the president’s life and history.",
          "es": "Un museo sobre la vida e historia del presidente."
        },
        "municipality": "Moca",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://gobernacionespaillat.gob.do/cultura/",
            "title": "Cultura",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "MuseoPresidenteRamónCáceres in Moca and provincial cultural heritage.",
            "sourceKey": "espaillat-culture"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "El Chorro Bathing Area",
          "es": "Balneario El Chorro"
        },
        "summary": {
          "en": "A freshwater recreation site listed by the province.",
          "es": "Un balneario de agua dulce recogido por la provincia."
        },
        "municipality": "Jamao al Norte",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://gobernacionespaillat.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "ElChorro/LaRepresa at JamaoalNorte and PlayaRogelio at GasparHernández. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "espaillat-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Rogelio Beach",
          "es": "Playa Rogelio"
        },
        "summary": {
          "en": "A beach on the Atlantic coast.",
          "es": "Una playa de la costa atlántica."
        },
        "municipality": "Gaspar Hernández",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://gobernacionespaillat.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "ElChorro/LaRepresa at JamaoalNorte and PlayaRogelio at GasparHernández. Direct open unavailable; primary indexed text inspected.",
            "sourceKey": "espaillat-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-10": {
    "knownFor": {
      "en": "Lake Enriquillo landscapes, Indigenous rock art and freshwater springs.",
      "es": "Paisajes del Lago Enriquillo, arte rupestre indígena y manantiales."
    },
    "attractions": [
      {
        "name": {
          "en": "Las Caritas de los Indios",
          "es": "Las Caritas de los Indios"
        },
        "summary": {
          "en": "Rock art near Lake Enriquillo.",
          "es": "Arte rupestre junto al Lago Enriquillo."
        },
        "municipality": "La Descubierta",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://dgcine.gob.do/locaciones/locacion/las-caritas-de-los-indios/",
            "title": "Las Caritas de los Indios",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Places rock art at LaDescubierta in LagoEnriquillo park. No coordinates or travel estimates copied.",
            "sourceKey": "independencia-caritas"
          },
          {
            "url": "https://ayuntamientoladescubierta.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists LasCaritas,LasBarías and LagoEnriquillo/IslaCabritos; municipality footer specifies Independencia. Historical physical claims only, not present access.",
            "sourceKey": "independencia-town"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Las Barías Natural Monument",
          "es": "Monumento Natural Las Barías"
        },
        "summary": {
          "en": "A protected freshwater spring and wooded setting.",
          "es": "Un manantial protegido en un entorno arbolado."
        },
        "municipality": "La Descubierta",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientoladescubierta.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists LasCaritas,LasBarías and LagoEnriquillo/IslaCabritos; municipality footer specifies Independencia. Historical physical claims only, not present access.",
            "sourceKey": "independencia-town"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Lake Enriquillo and Isla Cabritos National Park",
          "es": "Parque Nacional Lago Enriquillo e Isla Cabritos"
        },
        "summary": {
          "en": "A lake-and-island protected area shared with Baoruco.",
          "es": "Un área protegida lacustre compartida con Baoruco."
        },
        "municipality": null,
        "sharedWithISOs": [
          "DO-03"
        ],
        "sources": [
          {
            "url": "https://ambiente.gob.do/app/uploads/wpfd/preview_files/Plan-de-Manejo-del-Parque-Nacional-Lago-Enriquillo-e-Isla-Cabritos-2026-2036%28de2e8b2ac205d6b4034b72388ee9aadc%29.pdf#page=16",
            "title": "Plan de Manejo LagoEnriquillo e IslaCabritos2026–2036",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lake/park spans Independencia andBahoruco; LaDescubierta is an access locality, not exclusive ownership of whole lake.",
            "sourceKey": "enriquillo-shared"
          },
          {
            "url": "https://ayuntamientoladescubierta.gob.do/turismo/",
            "title": "Turismo",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists LasCaritas,LasBarías and LagoEnriquillo/IslaCabritos; municipality footer specifies Independencia. Historical physical claims only, not present access.",
            "sourceKey": "independencia-town"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null,
        "accessLocality": {
          "en": "La Descubierta",
          "es": "La Descubierta"
        }
      }
    ],
    "notes": [
      "LasBarías had a municipal temporary closure notice inApril2025; current reopening/access is unverified. Do not display open-now or available activity claims."
    ]
  },
  "DO-11": {
    "knownFor": {
      "en": "Punta Cana–Bávaro beaches and Higüey’s pilgrimage heritage.",
      "es": "Playas de Punta Cana–Bávaro y tradición de peregrinación de Higüey."
    },
    "attractions": [
      {
        "name": {
          "en": "Basilica of Our Lady of La Altagracia",
          "es": "Basílica Nuestra Señora de La Altagracia"
        },
        "summary": {
          "en": "A national religious and architectural landmark.",
          "es": "Un referente religioso y arquitectónico nacional."
        },
        "municipality": "Higüey",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/things-to-do/basilica-cathedral-of-our-lady-of-la-altagracia",
            "title": "Basílica Catedral Nuestra Señora de La Altagracia",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Explicitly Higüey,LaAltagracia; religious and architectural landmark.",
            "sourceKey": "altagracia-basilica"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Bávaro Beach",
          "es": "Playa Bávaro"
        },
        "summary": {
          "en": "A beach of the Punta Cana–Bávaro area.",
          "es": "Una playa del entorno de Punta Cana–Bávaro."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/places-to-stay/iberostar-bavaro-hotel",
            "title": "Iberostar Selection Bávaro Suites location",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Official listing explicitly locates BávaroBeach in PuntaCana,LaAltagracia; used only for geographic association, no hotel recommendation/booking.",
            "sourceKey": "altagracia-bavaro"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null,
        "localityLabel": "Higüey"
      }
    ],
    "notes": [
      "Beach association is corroborated by an official tourism property location; no individual hotel is proposed as an attraction."
    ]
  },
  "DO-12": {
    "knownFor": {
      "en": "Altos de Chavón’s arts setting and coastal trips to Catalina.",
      "es": "Ambiente artístico de Altos de Chavón y excursiones costeras a Catalina."
    },
    "attractions": [
      {
        "name": {
          "en": "Altos de Chavón",
          "es": "Altos de Chavón"
        },
        "summary": {
          "en": "An arts and architectural village above the Chavón River.",
          "es": "Un conjunto artístico y arquitectónico sobre el río Chavón."
        },
        "municipality": "La Romana",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/que-hacer/altos-de-chavon",
            "title": "Altos de Chavón",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "AltosdeChavón addressLaRomana and arts/architecture; no fee,opening hours or occupancy copied.",
            "sourceKey": "romana-chavon"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Catalina Island",
          "es": "Isla Catalina"
        },
        "summary": {
          "en": "An island and marine natural attraction off La Romana.",
          "es": "Una isla y atractivo marino frente a La Romana."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/que-hacer/isla-catalina",
            "title": "Isla Catalina",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Island by LaRomana coast,beaches and reef activity; no current access guarantees.",
            "sourceKey": "romana-catalina"
          },
          {
            "url": "https://ambiente.gob.do/celebramos-el-dia-de-las-areas-protegidas-espacios-que-conectan-con-nuestra-esencia/",
            "title": "Día de las Áreas Protegidas",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Explicitly lists MonumentoNaturalIslaCatalina(LaRomana); province association only.",
            "sourceKey": "romana-environment"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-13": {
    "knownFor": {
      "en": "Carnival traditions and the waterfalls of the Cordillera Central.",
      "es": "Tradición de carnaval y cascadas de la Cordillera Central."
    },
    "attractions": [
      {
        "name": {
          "en": "Santo Cerro Sanctuary",
          "es": "Santuario del Santo Cerro"
        },
        "summary": {
          "en": "A landmark of local religious heritage.",
          "es": "Un lugar emblemático del patrimonio religioso local."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/la-vega",
            "title": "La Vega",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Carnival tradition and SantuarioSantoCerro; provincial mountain tourism context.",
            "sourceKey": "vega-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null,
        "localityLabel": "La Vega"
      },
      {
        "name": {
          "en": "Jimenoa Waterfalls",
          "es": "Saltos de Jimenoa"
        },
        "summary": {
          "en": "The Jimenoa waterfall sites in the mountains.",
          "es": "Las cascadas de Jimenoa en el entorno montañoso."
        },
        "municipality": "Jarabacoa",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/jarabacoa",
            "title": "Jarabacoa",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Explicitly Jarabacoa in LaVega; names JimenoaI/II andBaiguate waterfalls.",
            "sourceKey": "jarabacoa-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Baiguate Waterfall",
          "es": "Salto de Baiguate"
        },
        "summary": {
          "en": "A waterfall in the Jarabacoa area.",
          "es": "Una cascada del entorno de Jarabacoa."
        },
        "municipality": "Jarabacoa",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/jarabacoa",
            "title": "Jarabacoa",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Explicitly Jarabacoa in LaVega; names JimenoaI/II andBaiguate waterfalls.",
            "sourceKey": "jarabacoa-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-14": {
    "knownFor": {
      "en": "Atlantic beaches, Río San Juan’s lagoon and Cabrera’s freshwater caves.",
      "es": "Playas atlánticas, la laguna de Río San Juan y cenotes de Cabrera."
    },
    "attractions": [
      {
        "name": {
          "en": "Gri Gri Lagoon",
          "es": "Laguna Gri Gri"
        },
        "summary": {
          "en": "A coastal lagoon associated with Río San Juan.",
          "es": "Una laguna costera del entorno de Río San Juan."
        },
        "municipality": "Río San Juan",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/maria-trinidad-sanchez",
            "title": "María Trinidad Sánchez",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Province-specific page names PlayaGrande andLagunaGriGri/RíoSanJuan.",
            "sourceKey": "mts-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Playa Grande",
          "es": "Playa Grande"
        },
        "summary": {
          "en": "A beach on the province’s Atlantic coast.",
          "es": "Una playa de la costa atlántica provincial."
        },
        "municipality": "Río San Juan",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/maria-trinidad-sanchez",
            "title": "María Trinidad Sánchez",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Province-specific page names PlayaGrande andLagunaGriGri/RíoSanJuan.",
            "sourceKey": "mts-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Dudú Lagoon",
          "es": "Laguna Dudú"
        },
        "summary": {
          "en": "Freshwater lagoons and caves at Cabrera.",
          "es": "Lagunas de agua dulce y cuevas en Cabrera."
        },
        "municipality": "Cabrera",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/things-to-do/laguna-dudu",
            "title": "Laguna Dudú",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Freshwater lagoons and caves at Cabrera; no activity safety or admission claim.",
            "sourceKey": "dudu-tourism"
          },
          {
            "url": "https://es.godominicanrepublic.com/destinos/cabrera",
            "title": "Cabrera",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Explicitly Cabrera inMaríaTrinidadSánchez andLagunaDudú.",
            "sourceKey": "cabrera-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-15": {
    "knownFor": {
      "en": "El Morro’s coastal scenery, mangroves and offshore cays.",
      "es": "Paisajes costeros de El Morro, manglares y cayos marinos."
    },
    "attractions": [
      {
        "name": {
          "en": "El Morro de Montecristi",
          "es": "El Morro de Montecristi"
        },
        "summary": {
          "en": "A distinctive coastal hill and landscape.",
          "es": "Un cerro y paisaje costero característico."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/montecristi",
            "title": "Montecristi",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "ElMorro,mangroves andCayosSieteHermanos.",
            "sourceKey": "montecristi-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null,
        "localityLabel": "San Fernando de Monte Cristi"
      },
      {
        "name": {
          "en": "Siete Hermanos Cays",
          "es": "Cayos Siete Hermanos"
        },
        "summary": {
          "en": "A group of cays off Montecristi Bay.",
          "es": "Un conjunto de cayos frente a la Bahía de Montecristi."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/que-hacer/cayos-siete-hermanos",
            "title": "Cayos Siete Hermanos",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Cays northwest of Montecristi bay; no coordinates or boat availability copied.",
            "sourceKey": "montecristi-cayos"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-16": {
    "knownFor": {
      "en": "Protected southwest coast, Bahía de las Águilas and Oviedo’s lagoon.",
      "es": "Costa suroeste protegida, Bahía de las Águilas y Laguna de Oviedo."
    },
    "attractions": [
      {
        "name": {
          "en": "Bahía de las Águilas",
          "es": "Bahía de las Águilas"
        },
        "summary": {
          "en": "A protected-coast beach landscape.",
          "es": "Un paisaje de playa de la costa protegida."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/pedernales",
            "title": "Pedernales",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists BahíadelasÁguilas,LagunadeOviedo andCaboRojo.",
            "sourceKey": "pedernales-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      },
      {
        "name": {
          "en": "Oviedo Lagoon",
          "es": "Laguna de Oviedo"
        },
        "summary": {
          "en": "A lagoon known for its wildlife setting.",
          "es": "Una laguna reconocida por su entorno de fauna."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/pedernales",
            "title": "Pedernales",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists BahíadelasÁguilas,LagunadeOviedo andCaboRojo.",
            "sourceKey": "pedernales-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null,
        "localityLabel": "Oviedo"
      },
      {
        "name": {
          "en": "Cabo Rojo",
          "es": "Cabo Rojo"
        },
        "summary": {
          "en": "A named coastal and beach destination.",
          "es": "Un destino costero y de playa."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/pedernales",
            "title": "Pedernales",
            "association": "Located in or explicitly shared with this province; tourism content only, not a boundary or property filter.",
            "scope": "Lists BahíadelasÁguilas,LagunadeOviedo andCaboRojo.",
            "sourceKey": "pedernales-tourism"
          }
        ],
        "currentAccess": null,
        "currentOpeningHours": null
      }
    ],
    "notes": []
  },
  "DO-17": {
    "knownFor": {
      "en": "Coastal dunes, salt landscapes and Baní's cultural life.",
      "es": "Dunas costeras, paisajes salineros y vida cultural banileja."
    },
    "attractions": [
      {
        "name": {
          "en": "Baní Dunes",
          "es": "Dunas de Baní"
        },
        "summary": {
          "en": "Protected dune landscape on Las Calderas peninsula.",
          "es": "Paisaje de dunas protegido en la península de Las Calderas."
        },
        "municipality": "Matanzas",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://dgcine.gob.do/locaciones/locacion/dunes-of-bani-dunas-de-las-calderas/",
            "title": "DGCINE — Dunas de Baní",
            "association": "Explicit Peravia / Las Calderas peninsula association.",
            "scope": "national film authority official location directory; search-index reviewed"
          },
          {
            "url": "https://ayuntamientomatanzas.gob.do/turismo/",
            "title": "Ayuntamiento Municipal de Matanzas — Turismo",
            "association": "Explicitly places Las Calderas beaches and Baní dunes in Peravia.",
            "scope": "municipal government; search-index reviewed; direct access unverified"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Salinas Beach and Las Calderas Bay",
          "es": "Playa Salinas y bahía de Las Calderas"
        },
        "summary": {
          "en": "Peravia's southern coastal scenery.",
          "es": "Paisaje costero del sur de Peravia."
        },
        "municipality": "Matanzas",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientomatanzas.gob.do/turismo/",
            "title": "Ayuntamiento Municipal de Matanzas — Turismo",
            "association": "Explicitly places Las Calderas beaches and Baní dunes in Peravia.",
            "scope": "municipal government; search-index reviewed; direct access unverified"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": []
  },
  "DO-18": {
    "knownFor": {
      "en": "Atlantic beaches, historic Puerto Plata and river-waterfall landscapes.",
      "es": "Playas atlánticas, historia puertoplateña y paisajes de ríos y cascadas."
    },
    "attractions": [
      {
        "name": {
          "en": "San Felipe Fortress",
          "es": "Fortaleza San Felipe"
        },
        "summary": {
          "en": "Historic coastal fortress in Puerto Plata city.",
          "es": "Fortaleza histórica junto al mar en la ciudad de Puerto Plata."
        },
        "municipality": "San Felipe de Puerto Plata",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/puerto-plata",
            "title": "Ministry of Tourism — Puerto Plata",
            "association": "Lists San Felipe fortress, Damajagua and Cabarete in the Puerto Plata destination; no cable-car operation claim is reused.",
            "scope": "official tourism destination; direct page read"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Damajagua Waterfalls",
          "es": "Saltos de Damajagua"
        },
        "summary": {
          "en": "A waterfall landscape in Puerto Plata province.",
          "es": "Paisaje de cascadas de la provincia Puerto Plata."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/puerto-plata",
            "title": "Ministry of Tourism — Puerto Plata",
            "association": "Lists San Felipe fortress, Damajagua and Cabarete in the Puerto Plata destination; no cable-car operation claim is reused.",
            "scope": "official tourism destination; direct page read"
          },
          {
            "url": "https://gobernacionpuertoplata.gob.do/turismo/damajagua/",
            "title": "Gobernación Puerto Plata — Damajagua",
            "association": "Provincial government confirms Damajagua attraction.",
            "scope": "provincial government; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Cabarete",
          "es": "Cabarete"
        },
        "summary": {
          "en": "A north-coast beach destination.",
          "es": "Destino de playa de la costa norte."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/puerto-plata",
            "title": "Ministry of Tourism — Puerto Plata",
            "association": "Lists San Felipe fortress, Damajagua and Cabarete in the Puerto Plata destination; no cable-car operation claim is reused.",
            "scope": "official tourism destination; direct page read"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "Do not call Cabarete a municipality without verified official hierarchy; lower-level canonical codes are a separate prerequisite.",
      "Cable-car operation is deliberately not promised."
    ]
  },
  "DO-19": {
    "knownFor": {
      "en": "The Mirabal sisters' memory and public art.",
      "es": "Memoria de las hermanas Mirabal y arte público."
    },
    "attractions": [
      {
        "name": {
          "en": "Mirabal Sisters House Museum",
          "es": "Casa Museo Hermanas Mirabal"
        },
        "summary": {
          "en": "A place of memory in San José de Conuco.",
          "es": "Espacio de memoria en San José de Conuco."
        },
        "municipality": "Salcedo",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.presidencia.gob.do/noticias/abinader-llama-mantener-viva-en-la-memoria-nacional-las-hermanas-mirabal",
            "title": "Presidencia — Memoria de las hermanas Mirabal",
            "association": "Casa Museo in San José de Conuco, Salcedo, Hermanas Mirabal.",
            "scope": "national government; search-index reviewed"
          },
          {
            "url": "https://ayuntamientosalcedo.gob.do/turismo/",
            "title": "Ayuntamiento de Salcedo — Turismo",
            "association": "Places Casa Museo on Salcedo–Tenares road, memorial in Ojo de Agua, and provincial mural route.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Mural Route",
          "es": "Ruta de los Murales"
        },
        "summary": {
          "en": "Public art connected with the province's cultural identity.",
          "es": "Arte público vinculado a la identidad cultural provincial."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientosalcedo.gob.do/turismo/",
            "title": "Ayuntamiento de Salcedo — Turismo",
            "association": "Places Casa Museo on Salcedo–Tenares road, memorial in Ojo de Agua, and provincial mural route.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Mirabal Sisters Monument, Ojo de Agua",
          "es": "Monumento a las Hermanas Mirabal, Ojo de Agua"
        },
        "summary": {
          "en": "A memorial opposite the sisters' birthplace.",
          "es": "Memorial frente a la casa natal de las hermanas."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientosalcedo.gob.do/turismo/",
            "title": "Ayuntamiento de Salcedo — Turismo",
            "association": "Places Casa Museo on Salcedo–Tenares road, memorial in Ojo de Agua, and provincial mural route.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "No annual event date or current museum opening is promised."
    ]
  },
  "DO-20": {
    "knownFor": {
      "en": "Bay landscapes, waterfalls and Atlantic beaches.",
      "es": "Paisajes de bahía, cascadas y playas atlánticas."
    },
    "attractions": [
      {
        "name": {
          "en": "El Limón Waterfall",
          "es": "Salto El Limón"
        },
        "summary": {
          "en": "A waterfall destination on the Samaná peninsula.",
          "es": "Destino de cascada en la península de Samaná."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/samana",
            "title": "Ministry of Tourism — Samaná",
            "association": "Lists El Limón, Cayo Levantado and Playa Rincón in Samaná.",
            "scope": "official tourism destination; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Cayo Levantado",
          "es": "Cayo Levantado"
        },
        "summary": {
          "en": "An island in Samaná Bay.",
          "es": "Cayo de la bahía de Samaná."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/samana",
            "title": "Ministry of Tourism — Samaná",
            "association": "Lists El Limón, Cayo Levantado and Playa Rincón in Samaná.",
            "scope": "official tourism destination; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Rincón Beach",
          "es": "Playa Rincón"
        },
        "summary": {
          "en": "Coastal scenery near Las Galeras.",
          "es": "Paisaje costero cerca de Las Galeras."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/samana",
            "title": "Ministry of Tourism — Samaná",
            "association": "Lists El Limón, Cayo Levantado and Playa Rincón in Samaná.",
            "scope": "official tourism destination; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "Whale sightings are not guaranteed and seasonal access is not a live claim."
    ]
  },
  "DO-21": {
    "knownFor": {
      "en": "Rock-art heritage, Caribbean beaches and river landscapes.",
      "es": "Patrimonio rupestre, playas caribeñas y paisajes fluviales."
    },
    "attractions": [
      {
        "name": {
          "en": "Pomier Caves",
          "es": "Cuevas del Pomier"
        },
        "summary": {
          "en": "A rock-art heritage site; verify access before planning a visit.",
          "es": "Patrimonio rupestre; confirma el acceso antes de planificar una visita."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "currentAccess": "UNVERIFIED_AFTER_OFFICIAL_TEMPORARY_CLOSURE_NOTICE",
        "sources": [
          {
            "url": "https://ayuntamientosancristobal.gob.do/turismo/",
            "title": "Ayuntamiento de San Cristóbal — Turismo",
            "association": "Names Pomier, Palenque beach and La Toma. Unsupported historical superlatives and erroneous Columbus chronology are not reused.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          },
          {
            "url": "https://ambiente.gob.do/cierre-temporal-cuevas-del-pomier-restauracion-proteccion/",
            "title": "Medio Ambiente — Cierre temporal de Cuevas del Pomier",
            "association": "Official temporary-closure notice means current access must not be promised without a verified reopening.",
            "scope": "environment ministry; search-index reviewed; current reopening unverified"
          }
        ]
      },
      {
        "name": {
          "en": "Palenque Beach",
          "es": "Playa Palenque"
        },
        "summary": {
          "en": "Caribbean coastal scenery in San Cristóbal province.",
          "es": "Paisaje costero caribeño de la provincia San Cristóbal."
        },
        "municipality": "Sabana Grande de Palenque",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientosancristobal.gob.do/turismo/",
            "title": "Ayuntamiento de San Cristóbal — Turismo",
            "association": "Names Pomier, Palenque beach and La Toma. Unsupported historical superlatives and erroneous Columbus chronology are not reused.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "La Toma",
          "es": "La Toma"
        },
        "summary": {
          "en": "A local river-water recreation landscape.",
          "es": "Paisaje local de aguas fluviales."
        },
        "municipality": "San Cristóbal",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientosancristobal.gob.do/turismo/",
            "title": "Ayuntamiento de San Cristóbal — Turismo",
            "association": "Names Pomier, Palenque beach and La Toma. Unsupported historical superlatives and erroneous Columbus chronology are not reused.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "The official temporary Pomier closure was found; a current reopening was not verified. Do not render an open-now or book-now promise.",
      "Municipal source's historical superlatives and erroneous Columbus1520 assertion are excluded."
    ]
  },
  "DO-22": {
    "knownFor": {
      "en": "Indigenous ceremonial heritage and San Juan de la Maguana's historic center.",
      "es": "Patrimonio ceremonial indígena y centro histórico de San Juan de la Maguana."
    },
    "attractions": [
      {
        "name": {
          "en": "Corral de los Indios ceremonial site",
          "es": "Sitio ceremonial Corral de los Indios"
        },
        "summary": {
          "en": "An Indigenous ceremonial landscape near San Juan de la Maguana.",
          "es": "Paisaje ceremonial indígena cerca de San Juan de la Maguana."
        },
        "municipality": "San Juan de la Maguana",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ign.gob.do/wp-content/uploads/2024/11/GEOGRAFIA-DEL-TURISMO-primera-edicion-digital.pdf#page=190",
            "title": "IGN — Geografía del Turismo, San Juan",
            "association": "Locates Corral de los Indios near San Juan de la Maguana and discusses the city cathedral.",
            "scope": "national geographic institute published reference; indexed PDF page"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "San Juan Bautista Cathedral and Sánchez Park",
          "es": "Catedral San Juan Bautista y parque Sánchez"
        },
        "summary": {
          "en": "Landmarks of the city's historic center.",
          "es": "Referentes del centro histórico de la ciudad."
        },
        "municipality": "San Juan de la Maguana",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientosanjuan.gob.do/historia/",
            "title": "Ayuntamiento de San Juan de la Maguana — Historia",
            "association": "Names Catedral San Juan Bautista and Parque Sánchez in the city.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "No ceremonial legend is presented as established archaeology; no current redevelopment completion is claimed."
    ]
  },
  "DO-23": {
    "knownFor": {
      "en": "Caribbean beaches and the cultural life of San Pedro de Macorís.",
      "es": "Playas caribeñas y vida cultural de San Pedro de Macorís."
    },
    "attractions": [
      {
        "name": {
          "en": "Juan Dolio Beach",
          "es": "Playa Juan Dolio"
        },
        "summary": {
          "en": "A coastal destination in San Pedro de Macorís province.",
          "es": "Destino costero de la provincia San Pedro de Macorís."
        },
        "municipality": "Guayacanes",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/juan-dolio",
            "title": "Ministry of Tourism — Juan Dolio",
            "association": "Explicitly locates Juan Dolio in San Pedro de Macorís and lists nearby Guayacanes beach.",
            "scope": "official tourism destination; direct page read"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Guayacanes Beach",
          "es": "Playa Guayacanes"
        },
        "summary": {
          "en": "A nearby beach community on the same provincial coast.",
          "es": "Comunidad de playa de la misma costa provincial."
        },
        "municipality": "Guayacanes",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/juan-dolio",
            "title": "Ministry of Tourism — Juan Dolio",
            "association": "Explicitly locates Juan Dolio in San Pedro de Macorís and lists nearby Guayacanes beach.",
            "scope": "official tourism destination; direct page read"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "Cueva de las Maravillas is not administratively assigned from the tourism label 'between San Pedro and La Romana'; omitted pending exact association."
    ]
  },
  "DO-24": {
    "knownFor": {
      "en": "Hatillo reservoir landscapes and rural cultural routes.",
      "es": "Paisajes del embalse de Hatillo y rutas de cultura rural."
    },
    "attractions": [
      {
        "name": {
          "en": "Hatillo Reservoir",
          "es": "Embalse de Hatillo"
        },
        "summary": {
          "en": "A reservoir landscape associated with Cotuí and regulated recreation.",
          "es": "Paisaje de embalse vinculado a Cotuí y con recreación regulada."
        },
        "municipality": "Cotuí",
        "sharedWithISOs": [],
        "currentAccess": "REGULATED_VERIFY_CURRENT_RULES",
        "sources": [
          {
            "url": "https://prointeligencia.prodominicana.gob.do/apiv2/data/post/28c4c962-d596-4a5c-a77b-64b258c82130/pdf/Perfiles%20Productivos%20Provinciales%202024.pdf#page=244",
            "title": "ProDominicana — Perfiles Productivos Provinciales2024, Sánchez Ramírez",
            "association": "Provincial tourism section identifies Hatillo, Hoyo de Sanabe and rice tourism route.",
            "scope": "national export/investment agency; indexed PDF page; no investment-return claim reused"
          },
          {
            "url": "https://egehid.gob.do/egehid-firma-protocolo-para-el-uso-recreativo-de-la-presa-de-hatillo/",
            "title": "EGEHID — Protocolo para uso recreativo de Hatillo",
            "association": "Official recreational-use protocol is temporary/revisable; reservoir access is regulated.",
            "scope": "reservoir operator; indexed-only; direct web-reader unavailable"
          }
        ]
      },
      {
        "name": {
          "en": "Hoyo de Sanabe",
          "es": "Hoyo de Sanabe"
        },
        "summary": {
          "en": "A cave with Indigenous rock art near Hatillo.",
          "es": "Cueva con arte rupestre cerca de Hatillo."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://prointeligencia.prodominicana.gob.do/apiv2/data/post/28c4c962-d596-4a5c-a77b-64b258c82130/pdf/Perfiles%20Productivos%20Provinciales%202024.pdf#page=244",
            "title": "ProDominicana — Perfiles Productivos Provinciales2024, Sánchez Ramírez",
            "association": "Provincial tourism section identifies Hatillo, Hoyo de Sanabe and rice tourism route.",
            "scope": "national export/investment agency; indexed PDF page; no investment-return claim reused"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "Reservoir recreation has an official temporary/revisable protocol; no unrestricted access, boating service or current operating status is promised."
    ]
  },
  "DO-25": {
    "knownFor": {
      "en": "Restoration history, visual arts and Cibao cultural traditions.",
      "es": "Historia restauradora, artes visuales y tradiciones culturales cibaeñas."
    },
    "attractions": [
      {
        "name": {
          "en": "Monument to the Heroes of the Restoration",
          "es": "Monumento a los Héroes de la Restauración"
        },
        "summary": {
          "en": "A landmark of Santiago de los Caballeros.",
          "es": "Referente de Santiago de los Caballeros."
        },
        "municipality": "Santiago de los Caballeros",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/santiago-de-los-caballeros",
            "title": "Ministry of Tourism — Santiago",
            "association": "Lists Restoration monument, Centro León and Duarte Park in Santiago. Excursions to other provinces are not assigned to Santiago.",
            "scope": "official tourism destination; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Centro León",
          "es": "Centro León"
        },
        "summary": {
          "en": "A cultural center with exhibitions.",
          "es": "Centro cultural con exposiciones."
        },
        "municipality": "Santiago de los Caballeros",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/santiago-de-los-caballeros",
            "title": "Ministry of Tourism — Santiago",
            "association": "Lists Restoration monument, Centro León and Duarte Park in Santiago. Excursions to other provinces are not assigned to Santiago.",
            "scope": "official tourism destination; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Duarte Park and historic center",
          "es": "Parque Duarte y centro histórico"
        },
        "summary": {
          "en": "An urban heritage setting in Santiago.",
          "es": "Entorno de patrimonio urbano en Santiago."
        },
        "municipality": "Santiago de los Caballeros",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://es.godominicanrepublic.com/destinos/santiago-de-los-caballeros",
            "title": "Ministry of Tourism — Santiago",
            "association": "Lists Restoration monument, Centro León and Duarte Park in Santiago. Excursions to other provinces are not assigned to Santiago.",
            "scope": "official tourism destination; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "Jarabacoa/Constanza excursions listed by destination marketing are not reassigned to Santiago province."
    ]
  },
  "DO-26": {
    "knownFor": {
      "en": "Monción's casabe traditions and mountain-reservoir landscapes.",
      "es": "Tradición casabera de Monción y paisajes de montaña y embalse."
    },
    "attractions": [
      {
        "name": {
          "en": "Monción Reservoir",
          "es": "Presa de Monción"
        },
        "summary": {
          "en": "A reservoir landscape near Monción.",
          "es": "Paisaje de embalse cerca de Monción."
        },
        "municipality": "Monción",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientomoncion.gob.do/turismo/",
            "title": "Ayuntamiento de Monción — Turismo",
            "association": "Local address explicitly Santiago Rodríguez; lists Monción reservoir, casabe route and Durán cave. Jicomé in Santiago province is deliberately excluded.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Casabe Route",
          "es": "Ruta del Casabe"
        },
        "summary": {
          "en": "Local food heritage centered on cassava flatbread.",
          "es": "Patrimonio gastronómico local en torno al casabe."
        },
        "municipality": "Monción",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientomoncion.gob.do/turismo/",
            "title": "Ayuntamiento de Monción — Turismo",
            "association": "Local address explicitly Santiago Rodríguez; lists Monción reservoir, casabe route and Durán cave. Jicomé in Santiago province is deliberately excluded.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "The reservoir's full cross-boundary extent has not been established here; this is a Monción attraction association, not a whole-reservoir containment claim.",
      "Jicomé in San José de las Matas is excluded rather than misassigned to Santiago Rodríguez."
    ]
  },
  "DO-27": {
    "knownFor": {
      "en": "Mao's river landscapes and local outdoor recreation.",
      "es": "Paisajes fluviales de Mao y recreación local al aire libre."
    },
    "attractions": [
      {
        "name": {
          "en": "Los Palitos river area",
          "es": "Balneario Los Palitos"
        },
        "summary": {
          "en": "A named river recreation place in Mao.",
          "es": "Paraje fluvial de recreación citado en Mao."
        },
        "municipality": "Mao",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientomao.gob.do/turismo/",
            "title": "Ayuntamiento de Mao — Turismo",
            "association": "Explicit Valverde context and Mao river places Los Palitos, La Compuerta and El Paso de Jiménez.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable; no water-safety guarantee reused"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "La Compuerta river area",
          "es": "Balneario La Compuerta"
        },
        "summary": {
          "en": "Another locally documented Mao river place.",
          "es": "Otro paraje fluvial de Mao documentado localmente."
        },
        "municipality": "Mao",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientomao.gob.do/turismo/",
            "title": "Ayuntamiento de Mao — Turismo",
            "association": "Explicit Valverde context and Mao river places Los Palitos, La Compuerta and El Paso de Jiménez.",
            "scope": "municipal government; indexed-only; direct web-reader unavailable; no water-safety guarantee reused"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "No current river depth, swimming safety, services or opening/access conditions were verified. Do not copy the municipal page's low-risk claim."
    ]
  },
  "DO-28": {
    "knownFor": {
      "en": "Bonao's waterfalls, river landscapes and Cándido Bidó's artistic legacy.",
      "es": "Cascadas, paisajes fluviales y legado artístico de Cándido Bidó en Bonao."
    },
    "attractions": [
      {
        "name": {
          "en": "Jima Waterfalls",
          "es": "Saltos de Jima"
        },
        "summary": {
          "en": "A natural attraction near Bonao.",
          "es": "Atractivo natural cercano a Bonao."
        },
        "municipality": "Bonao",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/bonao",
            "title": "Ministry of Tourism — Bonao",
            "association": "Lists Jima waterfalls, Fula River and Plaza de la Cultura / Cándido Bidó legacy in Bonao.",
            "scope": "official tourism destination; direct page read"
          },
          {
            "url": "https://ayuntamientobonao.gob.do/historia/",
            "title": "Ayuntamiento de Bonao — Historia",
            "association": "Bonao is in Monseñor Nouel.",
            "scope": "municipal government; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Fula River",
          "es": "Río Fula"
        },
        "summary": {
          "en": "River landscapes associated with the Bonao destination.",
          "es": "Paisajes fluviales vinculados al destino Bonao."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/bonao",
            "title": "Ministry of Tourism — Bonao",
            "association": "Lists Jima waterfalls, Fula River and Plaza de la Cultura / Cándido Bidó legacy in Bonao.",
            "scope": "official tourism destination; direct page read"
          },
          {
            "url": "https://ayuntamientobonao.gob.do/historia/",
            "title": "Ayuntamiento de Bonao — Historia",
            "association": "Bonao is in Monseñor Nouel.",
            "scope": "municipal government; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Plaza de la Cultura",
          "es": "Plaza de la Cultura"
        },
        "summary": {
          "en": "A cultural space associated with Cándido Bidó's legacy.",
          "es": "Espacio cultural vinculado al legado de Cándido Bidó."
        },
        "municipality": "Bonao",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://www.godominicanrepublic.com/destinations/bonao",
            "title": "Ministry of Tourism — Bonao",
            "association": "Lists Jima waterfalls, Fula River and Plaza de la Cultura / Cándido Bidó legacy in Bonao.",
            "scope": "official tourism destination; direct page read"
          },
          {
            "url": "https://ayuntamientobonao.gob.do/historia/",
            "title": "Ayuntamiento de Bonao — Historia",
            "association": "Bonao is in Monseñor Nouel.",
            "scope": "municipal government; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": []
  },
  "DO-29": {
    "knownFor": {
      "en": "Waterfalls, wooded landscapes and local cultural heritage.",
      "es": "Cascadas, paisajes boscosos y patrimonio cultural local."
    },
    "attractions": [
      {
        "name": {
          "en": "Socoa Waterfall",
          "es": "Salto de Socoa"
        },
        "summary": {
          "en": "A waterfall near Sabana Grande de Boyá.",
          "es": "Cascada cercana a Sabana Grande de Boyá."
        },
        "municipality": "Sabana Grande de Boyá",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://gobernacionmonteplata.gob.do/turismo/",
            "title": "Gobernación de Monte Plata — Turismo",
            "association": "Socoa in Sabana Grande de Boyá; Salto Alto in Bayaguana; Los Haitises shared by Hato Mayor, Monte Plata and Samaná.",
            "scope": "provincial government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Salto Alto",
          "es": "Salto Alto"
        },
        "summary": {
          "en": "A waterfall landscape in Bayaguana.",
          "es": "Paisaje de cascada en Bayaguana."
        },
        "municipality": "Bayaguana",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://gobernacionmonteplata.gob.do/turismo/",
            "title": "Gobernación de Monte Plata — Turismo",
            "association": "Socoa in Sabana Grande de Boyá; Salto Alto in Bayaguana; Los Haitises shared by Hato Mayor, Monte Plata and Samaná.",
            "scope": "provincial government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "Los Haitises is shared with Hato Mayor and Samaná; do not label the entire park exclusively Monte Plata."
    ]
  },
  "DO-30": {
    "knownFor": {
      "en": "Karst caves, mangroves and access to shared Los Haitises landscapes.",
      "es": "Cuevas kársticas, manglares y acceso a los paisajes compartidos de Los Haitises."
    },
    "attractions": [
      {
        "name": {
          "en": "Los Haitises via Sabana de la Mar",
          "es": "Los Haitises desde Sabana de la Mar"
        },
        "summary": {
          "en": "A Hato Mayor gateway to a park shared with Monte Plata and Samaná.",
          "es": "Acceso hatomayorense a un parque compartido con Monte Plata y Samaná."
        },
        "municipality": "Sabana de la Mar",
        "sharedWithISOs": [
          "DO-20",
          "DO-29"
        ],
        "sources": [
          {
            "url": "https://ayuntamientohatomayor.gob.do/turismo/",
            "title": "Ayuntamiento de Hato Mayor — Turismo",
            "association": "Fun Fun at Rancho Capote on Hato Mayor–Yerba Buena road; Caño Hondo / Sabana de la Mar access to shared Los Haitises.",
            "scope": "municipal government; search-index reviewed; no excursion availability or safety guarantee reused"
          },
          {
            "url": "https://gobernacionmonteplata.gob.do/turismo/",
            "title": "Gobernación de Monte Plata — Turismo",
            "association": "Socoa in Sabana Grande de Boyá; Salto Alto in Bayaguana; Los Haitises shared by Hato Mayor, Monte Plata and Samaná.",
            "scope": "provincial government; indexed-only; direct web-reader unavailable"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Fun Fun Cave",
          "es": "Cueva Fun Fun"
        },
        "summary": {
          "en": "A cave landscape associated with Rancho Capote.",
          "es": "Paisaje de cueva vinculado a Rancho Capote."
        },
        "municipality": "Hato Mayor del Rey",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientohatomayor.gob.do/turismo/",
            "title": "Ayuntamiento de Hato Mayor — Turismo",
            "association": "Fun Fun at Rancho Capote on Hato Mayor–Yerba Buena road; Caño Hondo / Sabana de la Mar access to shared Los Haitises.",
            "scope": "municipal government; search-index reviewed; no excursion availability or safety guarantee reused"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "Shared national-park footprint must not be counted as wholly within one province. Guide/permit requirements and current cave operations were not verified."
    ]
  },
  "DO-31": {
    "knownFor": {
      "en": "Mountain agriculture, rivers and local ecotourism landscapes.",
      "es": "Agricultura de montaña, ríos y paisajes de ecoturismo local."
    },
    "attractions": [
      {
        "name": {
          "en": "Parra Waterfall",
          "es": "Salto de Parra"
        },
        "summary": {
          "en": "A natural attraction recorded in the municipal tourism plan.",
          "es": "Atractivo natural registrado en el plan turístico municipal."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientoocoa.gob.do/transparencia/wp-content/uploads/2022/01/PMD-CONSOLIDADO-SAN-JOSE-DE-OCOA-22-10-RFR-11-21.pdf#page=28",
            "title": "Ayuntamiento de San José de Ocoa — Plan Municipal de Desarrollo, sector turismo",
            "association": "Lists Salto de Parra, La Chorrera and Río Nizao among local natural attractions.",
            "scope": "municipal published planning reference2021/2022; indexed PDF page; not a current opening notice"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "La Chorrera",
          "es": "La Chorrera"
        },
        "summary": {
          "en": "A locally documented natural recreation place.",
          "es": "Paraje natural de recreación documentado localmente."
        },
        "municipality": null,
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientoocoa.gob.do/transparencia/wp-content/uploads/2022/01/PMD-CONSOLIDADO-SAN-JOSE-DE-OCOA-22-10-RFR-11-21.pdf#page=28",
            "title": "Ayuntamiento de San José de Ocoa — Plan Municipal de Desarrollo, sector turismo",
            "association": "Lists Salto de Parra, La Chorrera and Río Nizao among local natural attractions.",
            "scope": "municipal published planning reference2021/2022; indexed PDF page; not a current opening notice"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "The planning source is dated2021/2022, not live visitor information. Exact attraction coordinates and current access need verification before map pins or route links."
    ]
  },
  "DO-32": {
    "knownFor": {
      "en": "Cave-lake landscapes and Caribbean beaches around the capital district.",
      "es": "Paisajes de cuevas y lagos y playas caribeñas alrededor del distrito capital."
    },
    "attractions": [
      {
        "name": {
          "en": "Los Tres Ojos",
          "es": "Los Tres Ojos"
        },
        "summary": {
          "en": "A cave-and-lake landscape in Santo Domingo Este.",
          "es": "Paisaje de cuevas y lagos en Santo Domingo Este."
        },
        "municipality": "Santo Domingo Este",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://dgcine.gob.do/locaciones/locacion/los-tres-ojos/",
            "title": "DGCINE — Los Tres Ojos",
            "association": "Explicit Santo Domingo Este location, not Distrito Nacional.",
            "scope": "national film authority official location directory; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      },
      {
        "name": {
          "en": "Boca Chica Beach",
          "es": "Playa Boca Chica"
        },
        "summary": {
          "en": "A beach in Boca Chica municipality, Santo Domingo province.",
          "es": "Playa del municipio Boca Chica, provincia Santo Domingo."
        },
        "municipality": "Boca Chica",
        "sharedWithISOs": [],
        "sources": [
          {
            "url": "https://ayuntamientobocachica.gob.do/documentos/demografia/",
            "title": "Ayuntamiento de Boca Chica — Demografía",
            "association": "Explicitly Boca Chica municipality in Santo Domingo province and its namesake beach. Old census figures on this page are not reused.",
            "scope": "municipal government; search-index reviewed"
          }
        ],
        "currentAccess": "UNVERIFIED_NO_OPENING_OR_SERVICE_PROMISE"
      }
    ],
    "notes": [
      "This province is distinct from Distrito Nacional, where Santo Domingo de Guzmán is the national capital. The existing dated provincial seat is Santo Domingo Este; do not move Colonial City or capital marker into province32."
    ]
  }
}
