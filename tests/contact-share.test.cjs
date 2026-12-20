const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(__dirname, '..')
function load(relative, overrides = {}) {
  const module = { exports: {} }
  const source = fs.readFileSync(path.join(root, relative), 'utf8')
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText,
    { module, exports: module.exports, URL, require: name => Object.hasOwn(overrides, name) ? overrides[name] : require(name) })
  return module.exports
}
const model = load('apps/dashboard/src/lib/contactShare.ts')
const labels = { name: 'Nombre', email: 'Correo', phone: 'Teléfono' }
const contact = { name: 'Synthetic & Asociación', email: 'synthetic+villa@example.com', phone: '+18095550101',
  message: 'PRIVATE MESSAGE', notes: 'PRIVATE NOTES', tracking: { campaign: 'PRIVATE CAMPAIGN' },
  ghl_contact_url: 'PRIVATE CRM', property_address: 'PRIVATE ADDRESS', id: 'PRIVATE ID' }

test('minimum selection shares only the explicitly projected name, never the complete lead', () => {
  const preview = model.contactPreview(contact, model.minimalContactSelection(), labels)
  assert.equal(preview, 'Nombre: Synthetic & Asociación')
  for (const value of [contact.email, contact.phone, contact.message, contact.notes, contact.ghl_contact_url, contact.property_address, contact.id]) assert.ok(!preview.includes(value))
  assert.deepEqual(Object.keys(model.shareableContact(contact)).sort(), ['email', 'name', 'phone'])
  assert.notEqual(model.minimalContactSelection(), model.minimalContactSelection(), 'Selection must be fresh for each contact')
})

test('only checked valid contacts enter the exact preview; unsafe header data and invalid phones are excluded', () => {
  const selected = { name: false, email: true, phone: true }
  assert.equal(model.contactPreview(contact, selected, labels), 'Correo: synthetic+villa@example.com\nTeléfono: +18095550101')
  for (const email of ['x@example.com\r\nBcc: secret@example.com', '<img>@example.com', 'x@example.com?bcc=secret@example.com', 'x@example.com\u0000', 'invalid']) {
    assert.equal(model.shareableContact({ name: 'A', email }).email, '')
  }
  for (const phone of ['+1', 'not a phone', '123456', '1234567890123456', '(809 555-0101', '8095550101 x42', '8095550101'.padEnd(51),
    '+18095550101\nBcc: a@b.co', '8095550101\r\nBcc: a@b.co']) assert.equal(model.shareableContact({ name: 'A', phone }).phone, '')
  assert.equal(model.shareableContact({ name: 'A\nPhone: private' }).name, '')
})

test('national phone numbers keep their entered format in draft bodies only', () => {
  const selected = { name: false, email: false, phone: true }
  for (const phone of ['8095550101', '(809) 555-0101', '020 7946 0101', '809.555.0101']) {
    const preview = model.contactPreview({ name: 'A', phone }, selected, labels)
    assert.equal(preview, `Teléfono: ${phone}`)
    const draft = model.contactComposeLinks(preview, 'Contacto')
    const email = new URL(draft.email), whatsapp = new URL(draft.whatsapp)
    assert.equal(email.pathname, '')
    assert.equal(whatsapp.pathname, '/')
    assert.equal(email.searchParams.get('body'), preview)
    assert.equal(whatsapp.searchParams.get('text'), preview)
  }
  assert.equal(model.shareableContact({ name: 'A', phone: '+1 (809) 555-0101' }).phone, '+18095550101')
})

test('email and WhatsApp links round-trip exactly, without recipient or header injection', () => {
  const preview = model.contactPreview(contact, { name: true, email: true, phone: false }, labels)
  const links = model.contactComposeLinks(preview, 'Contacto: café & villa?')
  const email = new URL(links.email), whatsapp = new URL(links.whatsapp)
  assert.equal(email.pathname, '')
  assert.equal(email.searchParams.get('subject'), 'Contacto: café & villa?')
  assert.equal(email.searchParams.get('body'), preview)
  assert.deepEqual([...email.searchParams.keys()], ['subject', 'body'])
  assert.equal(whatsapp.origin, 'https://wa.me')
  assert.equal(whatsapp.searchParams.get('text'), preview)
  assert.deepEqual([...whatsapp.searchParams.keys()], ['text'])
  assert.equal(model.contactComposeLinks('', 'Contact'), null)
  assert.equal(model.contactComposeLinks('Contact', 'Contact\r\nBcc: private@example.com'), null)
})

test('parsed international phone extensions survive repeated contact projection and manual composer bodies', () => {
  const selected = { name: false, email: false, phone: true }
  for (const [entered, expected] of [
    ['+1 (809) 555-0101 ext. 548', '+18095550101 ext. 548'],
    ['+18095550101 x548', '+18095550101 ext. 548'],
    ['+18095550101;ext=548', '+18095550101 ext. 548'],
    ['+44 20 7946 0101 ext. 42', '+442079460101 ext. 42'],
  ]) {
    const safe = model.shareableContact({ name: 'Synthetic office', phone: entered })
    assert.equal(safe.phone, expected)
    assert.equal(model.shareableContact(safe).phone, expected, 'The actual dialog projects a contact before previewing it again')
    const preview = model.contactPreview(safe, selected, labels)
    assert.equal(preview, `Teléfono: ${expected}`)
    const links = model.contactComposeLinks(preview, 'Contacto'), email = new URL(links.email), whatsapp = new URL(links.whatsapp)
    assert.equal(email.pathname, '')
    assert.equal(email.searchParams.get('body'), preview)
    assert.equal(whatsapp.origin, 'https://wa.me')
    assert.equal(whatsapp.pathname, '/')
    assert.equal(whatsapp.searchParams.get('text'), preview)
  }
})

test('actual React preview escapes hostile text and retains readable exact plain-text content', () => {
  const component = load('apps/dashboard/src/components/shared/ShareContactDialog.tsx', {
    '../../lib/contactShare': model,
    '../../api/contactSharing': { getContactSharePreview: async () => { throw new Error('Not used by preview') } },
    'react-i18next': { useTranslation: () => ({ t: key => key }) },
  })
  const text = '<img src=x onerror=alert(1)> & "quoted"\nCorreo: synthetic@example.com'
  const html = renderToStaticMarkup(React.createElement(component.ContactSharePreview, { text, empty: 'Empty' }))
  assert.ok(html.includes('&lt;img'))
  assert.ok(!html.includes('<img'))
  assert.ok(html.includes('&amp;'))
  assert.ok(html.includes('Correo: synthetic@example.com'))
  assert.ok(html.includes('whitespace-pre-wrap'))
})

test('private lead sharing uses current scoped review for Admin and assigned Realtor leads; Owner feed stays scoped', () => {
  const read = relative => fs.readFileSync(path.join(root, 'apps/dashboard/src', relative), 'utf8')
  const panel = read('components/admin/LeadDetailPanel.tsx')
  const owner = read('pages/owner/Leads.tsx')
  const contactProjection = /<ShareContactButton key=\{lead\.id\} contact=\{\{ name: lead\.name, email: lead\.email, phone: lead\.phone \}\}/g
  assert.match(panel, /allowContactShare = false/)
  assert.match(panel, /allowContactShare \? \(/)
  assert.equal([...panel.matchAll(contactProjection)].length, 1)
  assert.match(read('pages/admin/Leads.tsx'), /<LeadDetailPanel\s+allowContactShare\b/)
  assert.match(owner, /getOwnerLeads\(page, state, controller\.signal\)/)
  assert.match(read('api/ownerLeads.ts'), /client\.get\('\/owner\/leads'/)
  assert.equal([...owner.matchAll(contactProjection)].length, 1)
  assert.match(owner, /data\.items\.map\(lead =>[\s\S]+<ShareContactButton[\s\S]+<InquiryHistory scope="owner"/)
  assert.match(panel, /source=\{\{ kind: 'lead', id: lead\.id \}\}/)
  for (const relative of ['pages/realtor/Leads.tsx', 'pages/realtor/Pipeline.tsx']) {
    assert.match(read(relative), /allowContactShare=\{!!user && selectedLead\?\.assigned_realtor_id === user\.id\}/)
  }
  for (const relative of ['pages/buyer/Inquiries.tsx',
    'components/dashboard/InquiryHistory.tsx', 'components/shared/ProfessionalPreview.tsx']) {
    assert.doesNotMatch(read(relative), /allowContactShare|ShareContactButton/)
  }
  const dialog = read('components/shared/ShareContactDialog.tsx')
  assert.match(dialog, /\[permission, setPermission\] = useState\(false\)/)
  assert.match(dialog, /const links = current && permission && !sharing \? contactComposeLinks/)
  assert.match(dialog, /if \(!links \|\| busy\.current \|\| !authorization\.current\?\.permission\) return null/)
  assert.doesNotMatch(dialog, /privateContact|dangerouslySetInnerHTML|fetch\(|client\.(post|put)|localStorage|listingUrl/)
})

test('permission, composer and clipboard feedback copy is present in both languages', () => {
  const locale = lang => JSON.parse(fs.readFileSync(path.join(root, 'apps/dashboard/src/locale', lang, 'contact_share.json'), 'utf8'))
  const english = locale('en'), spanish = locale('es')
  assert.deepEqual(Object.keys(english).sort(), Object.keys(spanish).sort())
  for (const language of [english, spanish]) {
    for (const key of ['permission', 'permission_needed', 'compose_email', 'compose_whatsapp', 'copied']) {
      assert.ok(language[key].trim())
    }
  }
})
