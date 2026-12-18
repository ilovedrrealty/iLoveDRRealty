import EsLangSync from '../../components/EsLangSync'

export default function SpanishLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.lang='es'" }} />
      <EsLangSync />
      {children}
    </>
  )
}
