import EsLangSync from '../../components/EsLangSync'

export default function SpanishLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <EsLangSync />
      {children}
    </>
  )
}
