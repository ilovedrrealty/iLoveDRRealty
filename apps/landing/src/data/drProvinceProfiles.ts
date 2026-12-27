/**
 * Dated public province facts, joined by ISO code to local generalized boundaries.
 * Census/area: ONE2022 General edition. Seats: dated ONE2019-2021 references.
 * Coastal: MISPAS/COE2025 inventory. See drProvinceSources.json for provenance.
 * Density is population/official area, rounded to0.1; no live estimate is implied.
 */
export type ProvinceISO =
  "DO-01"
  | "DO-02"
  | "DO-03"
  | "DO-04"
  | "DO-05"
  | "DO-06"
  | "DO-07"
  | "DO-08"
  | "DO-09"
  | "DO-10"
  | "DO-11"
  | "DO-12"
  | "DO-13"
  | "DO-14"
  | "DO-15"
  | "DO-16"
  | "DO-17"
  | "DO-18"
  | "DO-19"
  | "DO-20"
  | "DO-21"
  | "DO-22"
  | "DO-23"
  | "DO-24"
  | "DO-25"
  | "DO-26"
  | "DO-27"
  | "DO-28"
  | "DO-29"
  | "DO-30"
  | "DO-31"
  | "DO-32";

export type ProvinceProfile = Readonly<{
  iso: ProvinceISO;
  name: string;
  region: string;
  population: number;
  populationYear: 2022;
  areaKm2: number;
  areaYear: 2022;
  densityPerKm2: number;
  capital: string | null;
  capitalYear: number | null;
  coastal: boolean | null;
  coastalYear: 2025 | null;
  sources: Readonly<{
    population: string;
    area: string;
    region: string;
    capital: string | null;
    coastal: string | null;
  }>;
}>;

export const PROVINCE_PROFILES: readonly ProvinceProfile[] = [
  {
    "iso": "DO-01",
    "name": "Distrito Nacional",
    "region": "Ozama",
    "population": 1029110,
    "populationYear": 2022,
    "areaKm2": 91.22,
    "areaYear": 2022,
    "densityPerKm2": 11281.6,
    "capital": "Santo Domingo de Guzmán",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=64",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=27",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-02",
    "name": "Azua",
    "region": "El Valle",
    "population": 240209,
    "populationYear": 2022,
    "areaKm2": 2670.07,
    "areaYear": 2022,
    "densityPerKm2": 90.0,
    "capital": "Azua",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=61",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=36",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-03",
    "name": "Baoruco",
    "region": "Enriquillo",
    "population": 108717,
    "populationYear": 2022,
    "areaKm2": 1313.5,
    "areaYear": 2022,
    "densityPerKm2": 82.8,
    "capital": "Neiba",
    "capitalYear": 2020,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=60",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/s5gdl00n/divisi%C3%B3n-territorial-2020-t.pdf#page=53",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-04",
    "name": "Barahona",
    "region": "Enriquillo",
    "population": 200884,
    "populationYear": 2022,
    "areaKm2": 1773.84,
    "areaYear": 2022,
    "densityPerKm2": 113.2,
    "capital": "Barahona",
    "capitalYear": 2019,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=60",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/bp0fwcsm/cartograf%C3%ADadivisi%C3%B3nterritorial2019.pdf#page=78",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-05",
    "name": "Dajabón",
    "region": "Cibao Noroeste",
    "population": 74810,
    "populationYear": 2022,
    "areaKm2": 1017.01,
    "areaYear": 2022,
    "densityPerKm2": 73.6,
    "capital": "Dajabón",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=58",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=82",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-06",
    "name": "Duarte",
    "region": "Cibao Nordeste",
    "population": 308353,
    "populationYear": 2022,
    "areaKm2": 1651.16,
    "areaYear": 2022,
    "densityPerKm2": 186.7,
    "capital": "San Francisco de Macorís",
    "capitalYear": 2020,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=57",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/s5gdl00n/divisi%C3%B3n-territorial-2020-t.pdf#page=88",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-07",
    "name": "Elías Piña",
    "region": "El Valle",
    "population": 64614,
    "populationYear": 2022,
    "areaKm2": 1395.29,
    "areaYear": 2022,
    "densityPerKm2": 46.3,
    "capital": "Comendador",
    "capitalYear": 2020,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=61",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/s5gdl00n/divisi%C3%B3n-territorial-2020-t.pdf#page=108",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-08",
    "name": "El Seibo",
    "region": "Yuma",
    "population": 99169,
    "populationYear": 2022,
    "areaKm2": 1788.47,
    "areaYear": 2022,
    "densityPerKm2": 55.4,
    "capital": "El Seibo",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=62",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=126",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-09",
    "name": "Espaillat",
    "region": "Cibao Norte",
    "population": 241058,
    "populationYear": 2022,
    "areaKm2": 860.28,
    "areaYear": 2022,
    "densityPerKm2": 280.2,
    "capital": "Moca",
    "capitalYear": 2019,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=55",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/bp0fwcsm/cartograf%C3%ADadivisi%C3%B3nterritorial2019.pdf#page=156",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-10",
    "name": "Independencia",
    "region": "Enriquillo",
    "population": 60689,
    "populationYear": 2022,
    "areaKm2": 1948.5,
    "areaYear": 2022,
    "densityPerKm2": 31.1,
    "capital": "Jimaní",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=60",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=153",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-11",
    "name": "La Altagracia",
    "region": "Yuma",
    "population": 446060,
    "populationYear": 2022,
    "areaKm2": 2997.18,
    "areaYear": 2022,
    "densityPerKm2": 148.8,
    "capital": "Higüey",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=62",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=162",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-12",
    "name": "La Romana",
    "region": "Yuma",
    "population": 287914,
    "populationYear": 2022,
    "areaKm2": 651.81,
    "areaYear": 2022,
    "densityPerKm2": 441.7,
    "capital": "La Romana",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=62",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=178",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-13",
    "name": "La Vega",
    "region": "Cibao Sur",
    "population": 442719,
    "populationYear": 2022,
    "areaKm2": 2293.51,
    "areaYear": 2022,
    "densityPerKm2": 193.0,
    "capital": "La Vega",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=56",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=187",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-14",
    "name": "María Trinidad Sánchez",
    "region": "Cibao Nordeste",
    "population": 156633,
    "populationYear": 2022,
    "areaKm2": 1205.52,
    "areaYear": 2022,
    "densityPerKm2": 129.9,
    "capital": "Nagua",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=57",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=210",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-15",
    "name": "Monte Cristi",
    "region": "Cibao Noroeste",
    "population": 123519,
    "populationYear": 2022,
    "areaKm2": 1874.85,
    "areaYear": 2022,
    "densityPerKm2": 65.9,
    "capital": "Monte Cristi",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=58",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=223",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-16",
    "name": "Pedernales",
    "region": "Enriquillo",
    "population": 34375,
    "populationYear": 2022,
    "areaKm2": 1918.65,
    "areaYear": 2022,
    "densityPerKm2": 17.9,
    "capital": "Pedernales",
    "capitalYear": 2019,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=60",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/bp0fwcsm/cartograf%C3%ADadivisi%C3%B3nterritorial2019.pdf#page=262",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-17",
    "name": "Peravia",
    "region": "Valdesia",
    "population": 209372,
    "populationYear": 2022,
    "areaKm2": 783.04,
    "areaYear": 2022,
    "densityPerKm2": 267.4,
    "capital": "Baní",
    "capitalYear": 2020,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=59",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/s5gdl00n/divisi%C3%B3n-territorial-2020-t.pdf#page=230",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-18",
    "name": "Puerto Plata",
    "region": "Cibao Norte",
    "population": 338355,
    "populationYear": 2022,
    "areaKm2": 1789.7,
    "areaYear": 2022,
    "densityPerKm2": 189.1,
    "capital": "Puerto Plata",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=55",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=254",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-19",
    "name": "Hermanas Mirabal",
    "region": "Cibao Nordeste",
    "population": 96441,
    "populationYear": 2022,
    "areaKm2": 427.54,
    "areaYear": 2022,
    "densityPerKm2": 225.6,
    "capital": "Salcedo",
    "capitalYear": 2020,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=57",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/s5gdl00n/divisi%C3%B3n-territorial-2020-t.pdf#page=264",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-20",
    "name": "Samaná",
    "region": "Cibao Nordeste",
    "population": 114468,
    "populationYear": 2022,
    "areaKm2": 892.71,
    "areaYear": 2022,
    "densityPerKm2": 128.2,
    "capital": "Samaná",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=57",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=286",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-21",
    "name": "San Cristóbal",
    "region": "Valdesia",
    "population": 688828,
    "populationYear": 2022,
    "areaKm2": 1241.79,
    "areaYear": 2022,
    "densityPerKm2": 554.7,
    "capital": "San Cristóbal",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=59",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=297",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-22",
    "name": "San Juan",
    "region": "El Valle",
    "population": 244667,
    "populationYear": 2022,
    "areaKm2": 3359.44,
    "areaYear": 2022,
    "densityPerKm2": 72.8,
    "capital": "San Juan de la Maguana",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=61",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=319",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-23",
    "name": "San Pedro de Macorís",
    "region": "Higuamo",
    "population": 337146,
    "populationYear": 2022,
    "areaKm2": 1253.01,
    "areaYear": 2022,
    "densityPerKm2": 269.1,
    "capital": "San Pedro de Macorís",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=63",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=342",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-24",
    "name": "Sánchez Ramírez",
    "region": "Cibao Sur",
    "population": 162642,
    "populationYear": 2022,
    "areaKm2": 1177.63,
    "areaYear": 2022,
    "densityPerKm2": 138.1,
    "capital": "Cotuí",
    "capitalYear": 2019,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=56",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/bp0fwcsm/cartograf%C3%ADadivisi%C3%B3nterritorial2019.pdf#page=394",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-25",
    "name": "Santiago",
    "region": "Cibao Norte",
    "population": 1074679,
    "populationYear": 2022,
    "areaKm2": 2804.87,
    "areaYear": 2022,
    "densityPerKm2": 383.1,
    "capital": "Santiago",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=55",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=371",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-26",
    "name": "Santiago Rodríguez",
    "region": "Cibao Noroeste",
    "population": 64635,
    "populationYear": 2022,
    "areaKm2": 1149.67,
    "areaYear": 2022,
    "densityPerKm2": 56.2,
    "capital": "Sabaneta",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=58",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=409",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-27",
    "name": "Valverde",
    "region": "Cibao Noroeste",
    "population": 184069,
    "populationYear": 2022,
    "areaKm2": 818.45,
    "areaYear": 2022,
    "densityPerKm2": 224.9,
    "capital": "Mao",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=58",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=420",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-28",
    "name": "Monseñor Nouel",
    "region": "Cibao Sur",
    "population": 195547,
    "populationYear": 2022,
    "areaKm2": 1002.88,
    "areaYear": 2022,
    "densityPerKm2": 195.0,
    "capital": "Bonao",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=56",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=431",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-29",
    "name": "Monte Plata",
    "region": "Higuamo",
    "population": 205498,
    "populationYear": 2022,
    "areaKm2": 2619.25,
    "areaYear": 2022,
    "densityPerKm2": 78.5,
    "capital": "Monte Plata",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=63",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=444",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-30",
    "name": "Hato Mayor",
    "region": "Higuamo",
    "population": 100133,
    "populationYear": 2022,
    "areaKm2": 1277.5,
    "areaYear": 2022,
    "densityPerKm2": 78.4,
    "capital": "Hato Mayor",
    "capitalYear": 2021,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=63",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=464",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-31",
    "name": "San José de Ocoa",
    "region": "Valdesia",
    "population": 69082,
    "populationYear": 2022,
    "areaKm2": 842.73,
    "areaYear": 2022,
    "densityPerKm2": 82.0,
    "capital": "San José de Ocoa",
    "capitalYear": 2021,
    "coastal": false,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=59",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/zsrmjfzp/divisi%C3%B3n-territorial-2021.pdf#page=474",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  },
  {
    "iso": "DO-32",
    "name": "Santo Domingo",
    "region": "Ozama",
    "population": 2769588,
    "populationYear": 2022,
    "areaKm2": 1304.82,
    "areaYear": 2022,
    "densityPerKm2": 2122.6,
    "capital": "Santo Domingo Este",
    "capitalYear": 2020,
    "coastal": true,
    "coastalYear": 2025,
    "sources": {
      "population": "https://www.one.gob.do/media/vw4cxetq/informe-general-xcnpv-version-digital.pdf#page=33",
      "area": "https://www.one.gob.do/media/xebmyq12/informe-general-xcnpv.pdf#page=64",
      "region": "https://infotep.gob.do/wp-content/uploads/2026/04/Informe-de-Gestion-y-Seguimiento-al-Plan-Estrategico-enero-marzo-2026.pdf#page=8",
      "capital": "https://www.one.gob.do/media/s5gdl00n/divisi%C3%B3n-territorial-2020-t.pdf#page=468",
      "coastal": "https://repositorio.msp.gob.do/bitstream/handle/123456789/2366/MISPAS_PCS_PPP_662025_2306.pdf?isAllowed=y&sequence=3#page=40"
    }
  }
];
