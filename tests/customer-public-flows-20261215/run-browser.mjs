import { readFile, writeFile } from 'node:fs/promises'
import { writeSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { inspectPdf, pdfDiagnostic } from './pdf-review.mjs'
const API = 'http://127.0.0.1:8918', WEB = 'http://127.0.0.1:4176'
const ID = '18e0b859-d0d9-4e38-bbe0-448d332735b2', A = '10000000-0000-4000-8000-000000000001', B = '20000000-0000-4000-8000-000000000002'
let oversizeExceptionObservation = null, stopOversizeExceptionObservation = null, lastOwnedPage = null
const photoBoundary = [], faultDocuments = [], cancellationObservations = []
// Match fixed known error first lines only; never retain arbitrary exception text.
function classifyException(description) {
  const first = typeof description === 'string' && description.length <= 65536 ? description.split('\n',1)[0] : ''
  const known = new Map([['Unavailable public photo','PHOTO_UNAVAILABLE'],['Unsupported public photo','PHOTO_UNSUPPORTED'],['Photo size limit','PHOTO_SIZE_LIMIT'],['Photo export unavailable','PHOTO_EXPORT_UNAVAILABLE'],['Property PDF unavailable','PROPERTY_PDF_UNAVAILABLE'],['Photo dimensions unavailable','PHOTO_DIMENSIONS_UNAVAILABLE'],['Invalid document name','INVALID_DOCUMENT_NAME'],['Canceled','CANCELED']])
  for (const [message, code] of known) if (first === message || first === 'Error: '+message || first === 'DOMException: '+message || first === 'AbortError: '+message) return code
  return 'UNRECOGNIZED'
}
const contexts = [], closed = new Set(), journeys = [], documents = [], geometries = [], faultCases = []
let activeCopy = null
let browser, facts, photo, secondPhoto, photoMode = 'healthy', heldPhoto = null, heldPhotoSettlements = 0, photoFaultRequests = 0, stage = 'source', step = 'initial', unexpected = 0, externalWrites = 0, ownedWrites = 0, pageErrors = 0, blocked = 0, stopped = false
const check = (value, reason) => { if (!value) throw Error(reason) }
const emit = (kind, value) => writeSync(1, 'CUSTOMER_BROWSER_' + kind + ' ' + JSON.stringify(value) + '\n')
// One owned EN oversize window only. Never retain raw protocol events or error values.
async function observeOversizeExceptions(page) {
  check(!oversizeExceptionObservation, 'ONLY_ONE_OWNED_EXCEPTION_OBSERVER')
  const target = new URL(page.url())
  check(target.origin===WEB && ['/calculator','/calculator/'].includes(target.pathname) && target.searchParams.get('listing')===ID, 'OWNED_EXCEPTION_OBSERVER_TARGET')
  const evidence = { armed:false, paused_count:0, resume_attempts:0, truncated:false, mapping_truncated:false,
    command_failed:false, stop_complete:false, detached:false, events:[] }
  oversizeExceptionObservation = evidence
  const commands = new Set(['Debugger.enable','Debugger.setPauseOnExceptions','Debugger.resume','Debugger.disable'])
  const classes = new Set(['Error','TypeError','RangeError','ReferenceError','SyntaxError','URIError','EvalError','AggregateError','DOMException'])
  const scripts = new Map(), resuming = new Set()
  let session = null, timer = null, stopping = null, paused = false, pauseGeneration = 0
  async function bounded(operation, ms = 1000) {
    let expiry
    try { return await Promise.race([operation, new Promise((_, reject) => { expiry=setTimeout(() => reject(Error('OWNED_EXCEPTION_OBSERVER_COMMAND')), ms) })]) }
    finally { clearTimeout(expiry) }
  }
  async function command(method, params = {}) {
    check(commands.has(method) && session, 'OWNED_EXCEPTION_OBSERVER_COMMAND')
    return bounded(session.send(method, params))
  }
  function asset(value) {
    try {
      const url = new URL(value)
      if (url.origin !== WEB || url.username || url.password || url.search || url.hash || url.pathname.length > 240
        || !/^\/_next\/static\/chunks\/(?:[A-Za-z0-9_.()%\[\]-]+\/)*[A-Za-z0-9_.()%\[\]-]+\.js$/.test(url.pathname)
        || decodeURIComponent(url.pathname).split('/').some(part => part === '.' || part === '..')) return null
      return url.pathname
    } catch { return null }
  }
  function scriptParsed(event) {
    const path = asset(event.url)
    if (!path || typeof event.scriptId !== 'string' || event.scriptId.length > 40) return
    if (!scripts.has(event.scriptId) && scripts.size >= 512) { evidence.mapping_truncated=true; return }
    scripts.set(event.scriptId,path)
  }
  function resume() {
    const generation = pauseGeneration
    evidence.resume_attempts=Math.min(1000000,evidence.resume_attempts+1)
    const pending=command('Debugger.resume').then(() => { if (generation===pauseGeneration) paused=false })
      .catch(() => { evidence.command_failed=true }).finally(() => resuming.delete(pending))
    resuming.add(pending); return pending
  }
  function onPaused(event) {
    paused=true; pauseGeneration++
    // Resume before sanitizing, even for unknown/overflow events.
    void resume()
    try {
      evidence.paused_count=Math.min(1000000,evidence.paused_count+1)
      if (!evidence.armed || evidence.events.length >= 16) { evidence.truncated=true; return }
      const frames=[]; let unrecognized=false
      const sourceFrames=Array.isArray(event.callFrames) ? event.callFrames.slice(0,32) : []
      for (const frame of sourceFrames) {
        const path=scripts.get(frame.location?.scriptId) ?? asset(frame.url)
        const line=frame.location?.lineNumber, column=frame.location?.columnNumber
        if (!path || !Number.isInteger(line) || line<0 || line>1000000 || !Number.isInteger(column) || column<0 || column>10000000) { unrecognized=true; continue }
        if (frames.length<4) frames.push({ path, function:/^[A-Za-z_$][A-Za-z0-9_$]{0,47}$/.test(frame.functionName ?? '') ? frame.functionName : null, line, column })
      }
      const row={ index:evidence.events.length+1, reason:['exception','promiseRejection'].includes(event.reason) ? event.reason : 'other',
        class:classes.has(event.data?.className) ? event.data.className : 'unknown', uncaught:typeof event.data?.uncaught==='boolean' ? event.data.uncaught : null,
        classification:classifyException(event.data?.description), frames, unrecognized_frame_present:unrecognized || !Array.isArray(event.callFrames) || event.callFrames.length>32 }
      if (Buffer.byteLength(JSON.stringify({ ...evidence, events:[...evidence.events,row] })) <= 12000) evidence.events.push(row)
      else evidence.truncated=true
    } catch { evidence.truncated=true }
  }
  function stop() {
    if (stopping) return stopping
    stopping=(async () => {
      clearTimeout(timer); evidence.armed=false
      if (session) {
        await command('Debugger.setPauseOnExceptions',{ state:'none' }).catch(() => { evidence.command_failed=true })
        await bounded(Promise.all([...resuming])).catch(() => { evidence.command_failed=true })
        if (paused) await resume()
        await command('Debugger.disable').catch(() => { evidence.command_failed=true })
        await bounded(session.detach()).then(() => { evidence.detached=true }).catch(() => { evidence.command_failed=true })
        session.off('Debugger.scriptParsed',scriptParsed); session.off('Debugger.paused',onPaused)
      }
      scripts.clear(); evidence.stop_complete=evidence.detached && !evidence.command_failed && !paused
      if (Buffer.byteLength(JSON.stringify(evidence)) > 12288) evidence.stop_complete=false
      if (!evidence.stop_complete) {
        await bounded(page.close(),1500).catch(() => undefined)
        if (stopOversizeExceptionObservation === stop) stopOversizeExceptionObservation=null
        throw Error('OWNED_EXCEPTION_OBSERVER_CLEANUP')
      }
      if (stopOversizeExceptionObservation === stop) stopOversizeExceptionObservation=null
    })()
    // The timer and action-finally share this promise; only the caller reports failure.
    void stopping.catch(() => undefined)
    return stopping
  }
  stopOversizeExceptionObservation=stop
  try {
    session=await bounded(page.context().newCDPSession(page))
    session.on('Debugger.scriptParsed',scriptParsed); session.on('Debugger.paused',onPaused)
    await command('Debugger.enable')
    evidence.armed=true
    timer=setTimeout(() => { void stop() },20000)
    await command('Debugger.setPauseOnExceptions',{ state:'all' })
    return stop
  } catch {
    evidence.command_failed=true
    await stop()
    throw Error('OWNED_EXCEPTION_OBSERVER_CLEANUP')
  }
}
function failure(error) {
  if (stopped) return; stopped = true; clearTimeout(timeout)
  const reason = /^[A-Z][A-Z0-9_]{0,90}$/.test(error?.message ?? '') ? error.message : error?.name === 'TimeoutError' ? 'TIMEOUT' : 'PROCESS_ERROR'
  void (async () => {
    try { if (stopOversizeExceptionObservation) await stopOversizeExceptionObservation() } catch { /* Cleanup code is reflected in the finite observer. */ }
    const possible=browser?.contexts().flatMap(context=>context.pages()).filter(page=>!page.isClosed()) ?? []
    const target=lastOwnedPage && !lastOwnedPage.isClosed() ? lastOwnedPage : possible.reverse().find(page=>{
      try { const url=new URL(page.url());return url.origin===WEB && !url.pathname.startsWith('/__ci/') } catch {return false}
    })
    let ui = { owned_page_unavailable:true }
    try { if(target) ui=await Promise.race([ownedUi(target,activeCopy),new Promise(resolve=>setTimeout(()=>resolve({deadline:true}),1500))]) }
    catch {ui={unavailable:true}}
    emit('FAILURE', { stage, step, reason, pdf:pdfDiagnostic(error), unexpected, externalWrites, ownedWrites, pageErrors,
      photo_boundary:photoBoundary, cancellation_observations:cancellationObservations, ui, oversize_exception_observer:oversizeExceptionObservation })
    process.exit(1)
  })().catch(() => process.exit(1))
}
process.on('uncaughtException', failure); process.on('unhandledRejection', failure)
const timeout = setTimeout(() => failure(Error('TOTAL_BROWSER_TIMEOUT')), 480000)
async function control(action) {
  const response = await fetch(API + '/__ci/control', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Owned-Fixture': facts.nonce }, body: JSON.stringify({ action }), signal: AbortSignal.timeout(4000) })
  check(response.status === 200, 'CONTROL_FAILED'); return response.json()
}
async function ledger() {
  const response = await fetch(API + '/__ci/ledger', { headers: { 'X-Owned-Fixture': facts.nonce }, signal: AbortSignal.timeout(4000) })
  check(response.status === 200, 'LEDGER_FAILED'); return response.json()
}
async function observe(predicate) {
  for (let attempt = 0; attempt < 80; attempt++) { const value = await ledger(); if (predicate(value)) return value; await new Promise(resolve => setTimeout(resolve, 50)) }
  throw Error('BOUNDED_LEDGER_OBSERVATION_FAILED')
}
async function geometry(page, label, selector) {
  const value = await page.locator(selector).evaluate(element => {
    const rect = element.getBoundingClientRect()
    return { width: innerWidth, left: rect.left, right: rect.right, scroll: document.documentElement.scrollWidth,
      controls: [...element.querySelectorAll('input,select,button')].filter(item => item.getBoundingClientRect().width > 0).every(item => {
        const box = item.getBoundingClientRect(); return box.left >= -1 && box.right <= innerWidth + 1
      }) }
  })
  check(value.width === 390 && value.left >= -1 && value.right <= 391 && value.scroll <= 391 && value.controls, 'MOBILE_HORIZONTAL_GEOMETRY')
  geometries.push(label)
}
async function create(locale, width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: width===390, hasTouch: width===390,
    timezoneId: 'UTC', acceptDownloads: true, serviceWorkers: 'block' })
  contexts.push(context); context.setDefaultTimeout(12000); context.setDefaultNavigationTimeout(18000)
  context.on('page', page => { page.on('pageerror', () => pageErrors++); page.on('framenavigated', frame => { if (frame===page.mainFrame() && frame.url().startsWith(WEB+'/') && !frame.url().includes('/__ci/')) lastOwnedPage=page }) })
  await context.addInitScript(locale => {
    if (!['http://127.0.0.1:4176'].includes(location.origin)) return
    localStorage.setItem('ildr_lang', locale)
    Object.defineProperty(navigator, 'onLine', { configurable:true, get:() => true })
    Object.defineProperty(window,'__ownedDocumentToken',{value:crypto.randomUUID()})
    const fetchPhoto={started:0,resolved:0,rejected:0,ok:0,advertised_oversize:0,advertised_small:0,jpeg:0}
    Object.defineProperty(window,'__ownedPhotoFetch',{value:fetchPhoto})
    const originalFetch=window.fetch.bind(window)
    window.fetch=async (...args) => {
      let own=false
      try { const url=new URL(typeof args[0]==='string' ? args[0] : args[0].url); own=url.origin==='https://property-photos.example.com' && ['/cover.jpg','/garden.jpg'].includes(url.pathname) } catch {}
      if (!own) return originalFetch(...args)
      fetchPhoto.started++
      try {
        const response=await originalFetch(...args);fetchPhoto.resolved++;if(response.ok) fetchPhoto.ok++
        const size=Number(response.headers.get('content-length')??0)
        if(size>8*1024*1024) fetchPhoto.advertised_oversize++;else fetchPhoto.advertised_small++
        if(response.headers.get('content-type')?.startsWith('image/jpeg')) fetchPhoto.jpeg++
        return response
      } catch(error) {fetchPhoto.rejected++;throw error}
    }
    const original = window.createImageBitmap.bind(window), counter = { decodes: 0 }
    Object.defineProperty(window, '__ownedPhotoDecode', { value: counter })
    window.createImageBitmap = (...args) => { counter.decodes++; return original(...args) }
  }, locale)
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), method = request.method()
    if (url.origin === 'https://property-photos.example.com' && ['/cover.jpg','/garden.jpg'].includes(url.pathname) && method === 'GET' && !url.search) {
      const image = url.pathname === '/cover.jpg' ? photo : secondPhoto
      if (request.resourceType() === 'fetch' && photoMode !== 'healthy') {
        photoFaultRequests++
        check(photoBoundary.length < 24, 'FINITE_PHOTO_BOUNDARY')
        const boundary={ mode:photoMode, index:photoFaultRequests, request:true, body_bytes:null, advertised_bytes:null, fulfilled:false }; photoBoundary.push(boundary)
        if (photoMode === 'hold') {
          check(!heldPhoto, 'ONLY_ONE_HELD_PUBLIC_PHOTO')
          await new Promise(resolve => { heldPhoto = { resolve } })
          await route.abort('aborted').catch(() => undefined); heldPhotoSettlements++; return
        }
        const body = photoMode === 'oversize' ? Buffer.alloc(8 * 1024 * 1024 + 1) : image
        if (photoMode === 'oversize') image.copy(body)
        boundary.body_bytes=body.length; boundary.advertised_bytes=photoMode==='oversize' ? body.length : null
        await route.fulfill({ status: 200, contentType: 'image/jpeg', headers: photoMode === 'oversize'
          ? { 'Access-Control-Allow-Origin':'*', 'Content-Length':String(body.length) }
          : { 'Access-Control-Allow-Origin':'https://cors-denied.example.invalid' }, body }); boundary.fulfilled=true; return
      }
      await route.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'Access-Control-Allow-Origin': '*' }, body: image }); return
    }
    if (![API, WEB].includes(url.origin)) {
      if (method !== 'GET') { externalWrites++; unexpected++ }
      const known = (url.origin === 'https://fonts.googleapis.com' && url.pathname === '/css2')
        || (url.origin === 'https://accounts.google.com' && url.pathname === '/gsi/client')
        || (['https://code.tidio.co','http://code.tidio.co'].includes(url.origin) && url.pathname === '/31bscsjpyxzsm0q0fxc65bs1aba5dsf1.js' && !url.search && !url.hash)
        || (url.origin === 'https://cdnjs.cloudflare.com' && ['/ajax/libs/twemoji/14.0.2/svg/1f1e9-1f1f4.svg',
          '/ajax/libs/twemoji/14.0.2/svg/1f1e6-1f1f7.svg','/ajax/libs/twemoji/14.0.2/svg/1f1fa-1f1f8.svg'].includes(url.pathname) && !url.search && !url.hash)
        || (url.origin === 'https://open.er-api.com' && url.pathname === '/v6/latest/USD')
        || (url.origin === 'https://images.unsplash.com' && url.pathname === '/photo-1683336474667-420dabe065b5')
        || (url.origin === 'https://maps.google.com' && url.pathname === '/maps'
          && url.searchParams.get('q') === 'Cabarete, Puerto Plata, Dominican Republic'
          && url.searchParams.get('output') === 'embed' && [...url.searchParams.keys()].sort().join(',') === 'output,q' && !url.hash)
      if (!known) unexpected++
      blocked++; await route.abort('blockedbyclient'); return
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const allowed = url.origin === API && method === 'POST' && ['/leads/viewing-request', '/auth/register', '/listings/' + ID + '/view'].includes(url.pathname)
      if (!allowed) { unexpected++; ownedWrites++; await route.abort('blockedbyclient'); return }
    }
    await route.continue()
  })
  return context
}
async function close(context) { await context.close(); closed.add(context) }
async function listing(context, locale, path = '/listing/' + ID + '/') {
  step = 'listing_new_page'; const page = await context.newPage()
  step = 'listing_navigate'; await page.goto(WEB + path, { waitUntil: 'domcontentloaded' })
  step = 'listing_wait_viewing_button'; await page.getByRole('button', { name: locale.viewing_request.open, exact: true }).waitFor({ state: 'visible' })
  step = 'listing_selected_property'; check(await page.getByRole('heading', { level:1, name:'Owned Cabarete Villa', exact:true }).isVisible(), 'SELECTED_PROPERTY_VISIBLE')
  return page
}
async function enterPhone(field, number) {
  check(/^\+[0-9]{1,15}$/.test(number), 'FINITE_SYNTHETIC_PHONE_INPUT')
  await field.focus()
  await field.press('ControlOrMeta+A')
  await field.pressSequentially(number, { delay: 5 })
  let retained = false
  for (let attempt = 0; attempt < 40; attempt++) {
    if ((await field.inputValue()).replace(/\D/g, '') === number.slice(1)) { retained = true; break }
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  check(retained, 'COMPLETE_TYPED_PHONE_RETAINED')
}
async function fillGuest(dialog, copy, phone) {
  step = 'fill_guest_name'; await dialog.getByLabel(copy.name, { exact: true }).fill('OWNED viewing client')
  step = 'fill_guest_email'; await dialog.getByLabel(copy.email, { exact: true }).fill('owned@example.com')
  if (phone) { step = 'fill_guest_phone'; await enterPhone(dialog.locator('input[type="tel"]'), phone) }
  step = 'fill_guest_consent'; await dialog.getByRole('checkbox').check()
}
async function opaque(page) {
  const rows = await page.evaluate(() => Object.entries(sessionStorage).filter(([key]) => key.startsWith('ildr:viewing-request:v1:')))
  check(rows.length > 0, 'OPAQUE_REQUEST_CONTINUITY')
  for (const [, text] of rows) {
    const value = JSON.parse(text)
    check(Object.keys(value).every(key => ['version', 'request_id', 'digest', 'receipt'].includes(key)), 'OPAQUE_FIELDS_ONLY')
    check(!/OWNED|owned@|\+18095550100|\+5491123456789|contact_source|note/.test(text), 'NO_CONTACT_IN_SESSION_STORAGE')
  }
  return rows
}
async function download(page, context, locale, copy, scope, kind, action) {
  const pending = page.waitForEvent('download', { timeout: 25000 }); await action()
  const file = await pending
  check(file.suggestedFilename() === `ilovedrrealty-${ID}-${kind}-${locale}.pdf`, 'NATIVE_PDF_DOWNLOAD_NAME')
  const filename = `${locale}-${scope}-${kind}.pdf`
  await file.saveAs('/synthetic-evidence/' + filename)
  documents.push(await inspectPdf(context, filename, { kind, locale, scope, id: ID, canonical: 'https://ilovedrrealty.com/listing/' + ID + '/',
    title: 'OWNED Cabarete Villa', kindLabel: copy.pdf[kind], factsLabel: copy.facts, assumptionsLabel: copy.assumptions,
    missingLabel: copy.missing_title, cashFlowLabel: copy.metrics.annualCashFlow }))
}
async function photoFaults(page, context, locale, copy) {
  for (const mode of ['cors', 'oversize']) {
    check(photoMode === 'healthy' && !heldPhoto, 'PHOTO_FAULT_STARTS_IDLE')
    const beforeFetch=await page.evaluate(()=>({...window.__ownedPhotoFetch}))
    const before = await page.evaluate(() => window.__ownedPhotoDecode.decodes), priorRequests = photoFaultRequests
    photoMode = mode
    step='analysis_photo_fault_'+mode; const stopObserver=locale==='en' && mode==='oversize' ? await observeOversizeExceptions(page) : null
    // Observe the download immediately; poll only while this photo action owns the UI.
    // A successful photo case leaves no alert waiter that can see a later intentional cancel error.
    let receipt=null, download
    const pending=page.waitForEvent('download',{timeout:20000}).then(file=>{receipt={file}},error=>{receipt={error}})
    try {
      await page.getByTestId('property-analysis-pdf-basic').click()
      for(let attempt=0;!receipt && attempt<400;attempt++) {
        if(await page.getByRole('alert').filter({hasText:copy.pdf.error}).isVisible()) throw Error('KNOWN_PDF_ERROR_ALERT')
        await new Promise(resolve=>setTimeout(resolve,50))
      }
      await pending
      if(receipt.error) throw receipt.error
      download=receipt.file
    } finally { if(stopObserver) await stopObserver() }
    const path = await download.path()
    check(path && photoFaultRequests > priorRequests && await page.evaluate(() => window.__ownedPhotoDecode.decodes) === before, 'PHOTO_FAULT_REFUSED_BEFORE_PLATFORM_DECODE')
    const proof = await inspectPdf(context, `${locale}-partial-basic.pdf`, { kind:'basic', locale, scope:'partial', id:ID,
      canonical:'https://ilovedrrealty.com/listing/' + ID + '/', title:'OWNED Cabarete Villa', kindLabel:copy.pdf.basic,
      factsLabel:copy.facts, photoFault:true, unavailablePhotoLabel:copy.pdf.photo_unavailable, unavailableCountLabel:copy.pdf.unavailable_photos },
      { inputPath:path, retain:false, previewName:locale+'-fault-'+mode+'-basic' })
    check(proof.image_operators === 0 && !proof.retained_for_review, 'FAULT_PDF_EXPLICIT_PLACEHOLDER_NOT_REVIEW_ARTIFACT')
    proof.photo_fetch=await page.evaluate(()=>window.__ownedPhotoFetch)
    check(mode==='oversize' ? proof.photo_fetch.advertised_oversize===beforeFetch.advertised_oversize+1 : proof.photo_fetch.rejected===beforeFetch.rejected+1,'ACTUAL_PHOTO_RESPONSE_BOUNDARY_PROVED')
    faultDocuments.push(proof); photoMode = 'healthy'; faultCases.push(locale + '_photo_' + mode)
  }
}
async function ownedUi(page, copy) {
  return page.evaluate(({cancel,viewing,pdfError,id})=>{
    if(location.origin!=='http://127.0.0.1:4176') return {refused_non_owned_page:true}
    const visible=element=>{const rect=element.getBoundingClientRect();return rect.width>0 && rect.height>0}
    const normalized=value=>String(value??'').replace(/\s+/g,' ').trim()
    const buttons=[...document.querySelectorAll('button')].filter(visible)
    const basic=document.querySelector('[data-testid="property-analysis-pdf-basic"]')
    return {
      path:['/calculator','/calculator/','/signup','/signup/','/listing/'+id+'/'].includes(location.pathname)?location.pathname:'<redacted-owned-path>',
      ready_state:document.readyState, signup_ready:!!document.querySelector('#signup-name'), analysis_present:!!document.querySelector('[data-testid="property-deal-analysis"]'),
      export_present:!!basic, export_disabled:basic?basic.disabled:null, export_busy:basic?basic.getAttribute('aria-busy'):null,
      cancel_count:buttons.filter(button=>normalized(button.textContent)===normalized(cancel)).length,
      viewing_count:buttons.filter(button=>normalized(button.textContent)===normalized(viewing)).length,
      fixed_pdf_error:[...document.querySelectorAll('[role="alert"]')].some(element=>element.textContent?.includes(pdfError??'__never__')),
      decode_count:window.__ownedPhotoDecode?.decodes??null, photo_fetch:window.__ownedPhotoFetch??null,
    }
  },{cancel:copy?.property_deal?.cancel,viewing:copy?.viewing_request?.open,pdfError:copy?.property_deal?.pdf?.error,id:ID})
}
async function cancelProbe(page,locale,kind,phase,downloads) {
  check(cancellationObservations.length<24,'FINITE_CANCELLATION_OBSERVATIONS')
  const ui=await ownedUi(page,activeCopy)
  cancellationObservations.push({case:locale+'_pdf_'+kind,phase,downloads,held:!!heldPhoto,settlements:heldPhotoSettlements,ui})
}
async function cancellation(page, locale, copy) {
  lastOwnedPage=page
  const documentToken=await page.evaluate(()=>window.__ownedDocumentToken)
  check(typeof documentToken==='string','OWNED_DOCUMENT_TOKEN_PRESENT')
  let downloads = 0; const listener = () => downloads++
  page.on('download', listener)
  for (const kind of ['cancel', 'unmount']) {
    step='analysis_pdf_'+kind+'_ready_before_start'
    check(!heldPhoto && photoMode === 'healthy', 'PHOTO_CANCEL_STARTS_IDLE')
    await cancelProbe(page,locale,kind,'ready_before_start',downloads)
    photoMode = 'hold'; const beforeSettlements=heldPhotoSettlements, beforeRequests=photoFaultRequests
    step='analysis_pdf_'+kind+'_start_export'; await page.getByTestId('property-analysis-pdf-basic').click()
    step='analysis_pdf_'+kind+'_wait_photo_held'
    for (let attempt=0; !heldPhoto && attempt<80; attempt++) await new Promise(resolve => setTimeout(resolve,50))
    check(heldPhoto && photoFaultRequests===beforeRequests+1, 'ACTUAL_PUBLIC_PHOTO_FETCH_HELD')
    await cancelProbe(page,locale,kind,'request_held',downloads)
    step='analysis_pdf_'+kind+'_perform_action'
    if (kind === 'cancel') await page.getByRole('button', { name:copy.property_deal.cancel, exact:true }).click()
    else {
      // Navbar uses the real Next router; full document navigation does not prove React unmount cleanup.
      await page.getByRole('button',{name:copy.common.auth.signup,exact:true}).click()
      await page.getByRole('group',{name:copy.auth.signup.types.title,exact:true}).waitFor({state:'visible'})
      await page.getByTestId('property-deal-analysis').waitFor({state:'detached'})
      check(await page.evaluate(token=>window.__ownedDocumentToken===token,documentToken),'UNMOUNT_USES_SAME_DOCUMENT_CLIENT_NAVIGATION')
    }
    lastOwnedPage=page
    await cancelProbe(page,locale,kind,'action_completed',downloads)
    step='analysis_pdf_'+kind+'_release_owned_route'
    const held = heldPhoto; heldPhoto = null; photoMode = 'healthy'; held.resolve()
    step='analysis_pdf_'+kind+'_wait_owned_route_settled'
    for (let attempt=0; heldPhotoSettlements === beforeSettlements && attempt<80; attempt++) await new Promise(resolve => setTimeout(resolve,50))
    check(heldPhotoSettlements===beforeSettlements+1 && photoFaultRequests===beforeRequests+1, 'ACTUAL_HELD_PHOTO_ROUTE_SETTLED')
    await cancelProbe(page,locale,kind,'route_settled',downloads)
    step='analysis_pdf_'+kind+'_wait_owned_ui_ready'
    if (kind === 'cancel') {
      await page.waitForFunction(cancel=>{
        const button=document.querySelector('[data-testid="property-analysis-pdf-basic"]')
        const cancelVisible=[...document.querySelectorAll('button')].some(element=>{
          const rect=element.getBoundingClientRect();return rect.width>0 && rect.height>0 && element.textContent?.trim()===cancel
        })
        return !!button && !button.disabled && button.getAttribute('aria-busy')==='false' && !cancelVisible
      },copy.property_deal.cancel,{timeout:6000})
    } else {
      check(['/signup','/signup/'].includes(new URL(page.url()).pathname),'UNMOUNTED_EXPORT_DESTINATION_ROUTE')
      await page.getByRole('group',{name:copy.auth.signup.types.title,exact:true}).waitFor({state:'visible'})
      await page.locator('#signup-name').waitFor({state:'visible'})
      check(await page.getByTestId('property-deal-analysis').count()===0 && await page.evaluate(token=>window.__ownedDocumentToken===token,documentToken),'UNMOUNTED_EXPORT_SAME_DOCUMENT_ANALYZER_REMOVED')
    }
    await cancelProbe(page,locale,kind,'ui_ready',downloads)
    step='analysis_pdf_'+kind+'_zero_download_observation'
    // Negative observation after owned route settlement and UI readiness; no global network-idle heuristic.
    for(let attempt=0;attempt<15;attempt++) {
      check(downloads===0,'CANCELED_OR_UNMOUNTED_PHOTO_EXPORT_NEVER_DOWNLOADS')
      await new Promise(resolve=>setTimeout(resolve,50))
    }
    check(downloads===0 && !heldPhoto && photoMode==='healthy' && heldPhotoSettlements===beforeSettlements+1,'CANCELED_OR_UNMOUNTED_PHOTO_EXPORT_NEVER_DOWNLOADS')
    await cancelProbe(page,locale,kind,'no_download_window',downloads)
    faultCases.push(locale + '_pdf_' + kind)
  }
  page.off('download',listener)
  step='analysis_pdf_cancel_unmount_restore_analysis'
  await page.goto(WEB + '/calculator/?listing=' + ID, { waitUntil:'domcontentloaded' }); await page.getByTestId('property-deal-analysis').waitFor()
  lastOwnedPage=page;step='analysis_pdf_cancel_unmount_complete'
}

async function signup(locale, copy) {
  stage = locale + '_signup'; await control('reset')
  const context = await create(locale), page = await context.newPage(), fields = copy.auth.signup
  await page.goto(WEB + '/signup/', { waitUntil: 'domcontentloaded' })
  const choices = page.getByRole('group', { name: fields.types.title, exact: true })
  await choices.waitFor(); check(await choices.getByRole('checkbox').count() === 8 && await choices.getByRole('checkbox', { checked: true }).count() === 0, 'EXPLICIT_EMPTY_SIGNUP_SELECTION')
  await page.getByRole('button', { name: fields.form.submit, exact: true }).click()
  await page.getByRole('alert').filter({ hasText: fields.types.required }).waitFor()
  check((await ledger()).registrations.length === 0, 'EMPTY_SIGNUP_NEVER_POSTED')
  await choices.getByRole('checkbox', { name: fields.types.options.seller, exact: true }).check()
  await choices.getByRole('checkbox', { name: fields.types.options.professional, exact: true }).check()
  await page.locator('#signup-name').fill('OWNED signup')
  await enterPhone(page.locator('input[type="tel"]'), '+5491123456789')
  await page.locator('#signup-email').fill('owned-signup@example.com')
  const passwords = page.locator('input[type="password"]'); check(await passwords.count() === 2, 'TWO_PASSWORD_FIELDS')
  await passwords.nth(0).fill('Owned-Test-123!'); await passwords.nth(1).fill('Owned-Test-123!')
  await page.getByRole('checkbox').last().check()
  await geometry(page, locale + '_signup', 'fieldset')
  await page.getByRole('button', { name: fields.form.submit, exact: true }).click()
  const state = await observe(value => value.registrations.length === 1)
  check(state.registrations[0].signup_interests.join(',') === 'seller,professional' && state.registrations[0].phone === '+5491123456789', 'CHOICES_AND_COMPLETE_ARGENTINA_PHONE')
  journeys.push(stage); await close(context)
}

async function guest(locale, copy) {
  stage = locale + '_guest_uncertain_reload'; step = 'guest_reset'; await control('reset')
  step = 'guest_create_context'; const context = await create(locale)
  step = 'guest_open_property'; const page = await listing(context, copy), labels = copy.viewing_request
  let loseAck = true
  step = 'guest_install_ack_route'; await context.route(API + '/leads/viewing-request', async route => {
    if (loseAck) { loseAck = false; await route.fetch(); await route.abort('connectionfailed') }
    else await route.continue()
  })
  step = 'guest_open_initial_dialog'; await page.getByRole('button', { name: labels.open, exact: true }).click()
  let dialog = page.getByRole('dialog', { name: labels.open, exact: true })
  step = 'guest_selected_property'; check(await dialog.getByText('OWNED Cabarete Villa', { exact: true }).count() === 1, 'DIALOG_SELECTED_PROPERTY')
  step = 'guest_fill_initial'; await fillGuest(dialog, labels)
  step = 'guest_enter_partial_phone'; await enterPhone(dialog.locator('input[type="tel"]'), '+1809')
  step = 'guest_submit_partial_phone'; await dialog.getByRole('button', { name: labels.send, exact: true }).click()
  step = 'guest_wait_partial_invalid'; await dialog.getByRole('status').filter({ hasText: labels.states.invalid }).waitFor()
  step = 'guest_check_partial_ledger'; check((await ledger()).posts.length === 0, 'PARTIAL_PHONE_NEVER_POSTED')
  step = 'guest_enter_prefix_only'; await enterPhone(dialog.locator('input[type="tel"]'), '+1')
  step = 'guest_dialog_geometry'; await geometry(page, locale + '_viewing_dialog', '[role="dialog"]')
  step = 'guest_submit_email_only'; await dialog.getByRole('button', { name: labels.send, exact: true }).click()
  step = 'guest_wait_unknown_ack'; await dialog.getByRole('status').filter({ hasText: labels.states.unknown }).waitFor()
  step = 'guest_read_first_post'; const first = (await ledger()).posts[0]
  check(first && !('phone' in first) && !('preferred_at' in first) && first.tracking.page_path === '/listing/' + ID + '/', 'EMAIL_ONLY_PREFIX_OPTIONAL_CANONICAL_TRACKING')
  step = 'guest_check_opaque_before_reload'; await opaque(page)
  step = 'guest_reload'; await page.reload({ waitUntil: 'domcontentloaded' })
  step = 'guest_open_reloaded_dialog'; await page.getByRole('button', { name: labels.open, exact: true }).click()
  dialog = page.getByRole('dialog', { name: labels.open, exact: true })
  step = 'guest_reloaded_name_empty'; check(await dialog.getByLabel(labels.name, { exact: true }).inputValue() === '', 'RELOAD_DOES_NOT_STORE_PII')
  step = 'guest_fill_reloaded'; await fillGuest(dialog, labels)
  step = 'guest_resubmit_same_intent'; await dialog.getByRole('button', { name: labels.send, exact: true }).click()
  step = 'guest_wait_reloaded_receipt'; await page.getByRole('button', { name: labels.received, exact: true }).waitFor()
  step = 'guest_observe_two_posts'; const state = await observe(value => value.posts.length === 2)
  check(state.posts[1].submission_id === first.submission_id && state.receipts === 1, 'RELOAD_SAME_UUID_ONE_RECEIPT')
  step = 'guest_check_opaque_after_reload'; await opaque(page)
  journeys.push(stage); step = 'guest_close_context'; await close(context)
}

async function profile(locale, copy) {
  stage = locale + '_profile_held_identity'; await control('reset'); await control('profile_a')
  const context = await create(locale,1280), page = await context.newPage(), labels = copy.viewing_request
  await page.goto(WEB + '/listing/' + ID + '/', { waitUntil: 'domcontentloaded' })
  await page.getByText(labels.profile_consent, { exact: true }).waitFor()
  await control('hold'); await page.getByRole('button', { name: labels.profile_send, exact: true }).click()
  const pending = await observe(value => value.held && value.posts.length === 1)
  check(pending.posts[0].profile_user_id === A && !['name','email','phone'].some(key => key in pending.posts[0]), 'SERVER_DERIVED_PROFILE_CONTACT_PAYLOAD')
  await control('profile_b')
  await page.evaluate(() => { dispatchEvent(new Event('ildr:auth-changed')); dispatchEvent(new Event('focus')); dispatchEvent(new Event('pageshow')) })
  check((await ledger()).posts.length === 1, 'NO_SECOND_WRITE_WHILE_FIRST_UNKNOWN')
  await control('release')
  await page.getByRole('button', { name: labels.profile_send, exact: true }).waitFor({ state: 'visible' })
  check(await page.getByRole('button', { name: labels.received, exact: true }).count() === 0, 'OLD_ACTOR_RECEIPT_NOT_SHOWN_FOR_NEW_ACTOR')
  await page.getByRole('button', { name: labels.profile_send, exact: true }).click()
  await page.getByRole('button', { name: labels.received, exact: true }).waitFor()
  const state = await observe(value => value.posts.length === 2)
  check(state.posts[1].profile_user_id === B && state.posts[1].submission_id !== state.posts[0].submission_id && state.receipts === 2, 'NEW_ACTOR_SEPARATE_UUID')
  await opaque(page); journeys.push(stage); await close(context)
}

async function timeCorrection(locale, copy) {
  stage = locale + '_guest_time_correction'; await control('reset')
  const context = await create(locale), page = await listing(context, copy), labels = copy.viewing_request
  await page.getByRole('button', { name: labels.open, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: labels.open, exact: true })
  await dialog.getByLabel(labels.name, { exact: true }).fill('OWNED viewing client')
  await enterPhone(dialog.locator('input[type="tel"]'), '+5491123456789'); await dialog.getByRole('checkbox').check()
  await dialog.locator('input[type="datetime-local"]').fill('2020-01-02T14:00')
  await dialog.getByRole('button', { name: labels.send, exact: true }).click()
  await dialog.getByRole('status').filter({ hasText: labels.states.invalid }).waitFor()
  const rejected = await ledger()
  check(rejected.validation_rejections === 1 && rejected.posts.length === 0 && rejected.receipts === 0, 'PROVEN_PRESTORAGE_PAST_TIME_REJECTION')
  check(await page.evaluate(id => sessionStorage.getItem('ildr:viewing-request:v1:guest:' + id) === null, ID), 'PROVEN_PRESTORAGE_REJECTION_RELEASES_ONLY_INVALID_DRAFT')
  const future = new Date(Date.now() + 3 * 86400000).toISOString().slice(0,10) + 'T14:00'
  await dialog.locator('input[type="datetime-local"]').fill(future)
  await dialog.getByRole('button', { name: labels.send, exact: true }).click()
  await page.getByRole('button', { name: labels.received, exact: true }).waitFor()
  const saved = await ledger()
  check(saved.posts.length === 1 && saved.receipts === 1 && saved.posts[0].phone === '+5491123456789'
    && saved.posts[0].submission_id !== rejected.rejected_ids[0]
    && !('email' in saved.posts[0]) && saved.posts[0].preferred_at.endsWith('-04:00'), 'CORRECTED_TIME_PHONE_ONLY_ONE_DURABLE_INTENT')
  await opaque(page); journeys.push(stage); await close(context)
}

async function analysis(locale, copy) {
  stage = locale + '_property_pdf_analysis'; await control('reset')
  const context = await create(locale), page = await listing(context, copy), deal = copy.property_deal
  for (const kind of ['basic','detailed']) {
    await page.getByTestId('property-pdf-format').selectOption(kind)
    await download(page, context, locale, deal, 'listing', kind, () => page.getByTestId('property-pdf-download').click())
  }
  const analyze = page.getByRole('button', { name:copy.property_detail.sidebar.analyze, exact:true })
  check(await analyze.count() === 1, 'EXACT_PROPERTY_ANALYZE_CONTROL'); await analyze.click()
  const main = page.getByTestId('property-deal-analysis'); await main.waitFor()
  check(await main.getAttribute('data-listing-id') === ID && new URL(page.url()).searchParams.get('listing') === ID, 'EXACT_PROPERTY_ANALYSIS_CONTEXT')
  check(await page.locator('#property-deal-purchasePrice').inputValue() === '100000' && await page.locator('#property-deal-monthlyRent').inputValue() === '1000', 'CURRENT_PROPERTY_PREFILL')
  check(await page.locator('#property-deal-annualInsurance').inputValue() === '' && await page.getByTestId('property-deal-results').count() === 0, 'NO_GENERIC_DEFAULTS_OR_INVENTED_RETURNS')
  await page.getByTestId('property-deal-missing').waitFor()
  await geometry(page, locale + '_analysis', '[data-testid="property-deal-analysis"]')
  for (const kind of ['basic','detailed']) await download(page, context, locale, deal, 'partial', kind, () => page.getByTestId('property-analysis-pdf-' + kind).click())
  await page.locator('#property-deal-financing').selectOption('cash')
  check(await page.locator('#property-deal-loanAmount').inputValue() === '0' && await page.locator('#property-deal-interestRatePct').getAttribute('aria-required') === 'false', 'CASH_CONDITIONAL_DEPENDENCY')
  const inputs = { purchasePrice:100000, monthlyRent:1000, occupancyPct:80, closingCosts:5000, renovation:10000,
    otherInitialCosts:0, hoaPerMonth:0, associationPerMonth:0, annualTax:1000, annualInsurance:500,
    annualMaintenance:1500, utilitiesPerMonth:0, managementPct:10, taxExemptYears:0, rentGrowthPct:3, appreciationPct:5 }
  for (const [key, value] of Object.entries(inputs)) await page.locator('#property-deal-' + key).fill(String(value))
  for (const key of ['hoaPerMonth']) {
    const input = page.locator('#property-deal-' + key), row = input.locator('xpath=..')
    const confirm = row.getByRole('button', { name:deal.confirm, exact:true })
    step = 'analysis_confirm_monthly_' + key
    check(await input.inputValue() === '0' && await confirm.count() === 1 && await confirm.isVisible(), 'IMPORTED_ZERO_MONTHLY_PERIOD_REMAINS_UNCONFIRMED')
    check(await page.getByTestId('property-deal-results').count() === 0
      && await page.getByTestId('property-deal-missing').locator('a[href="#property-deal-' + key + '"]').count() === 1, 'UNCONFIRMED_MONTHLY_FEE_SUPPRESSES_RETURN')
    await confirm.click()
    check(await confirm.count() === 0
      && await page.getByTestId('property-deal-missing').locator('a[href="#property-deal-' + key + '"]').count() === 0, 'EXPLICIT_MONTHLY_FEE_CONFIRMATION_CLEARS_PENDING_FIELD')
  }
  check(await page.locator('#property-deal-associationPerMonth').inputValue() === '0'
    && await page.locator('#property-deal-associationPerMonth').locator('xpath=..').getByRole('button', { name:deal.confirm, exact:true }).count() === 0, 'USER_ENTERED_UNKNOWN_ASSOCIATION_CONFIRMED_BY_REAL_CHANGE')
  const results = page.getByTestId('property-deal-results'); await results.waitFor()
  check((await results.locator('[data-metric="annualCashFlow"]').textContent()).includes('5,640'), 'KNOWN_COMPLETE_CASH_ARITHMETIC')
  for (const kind of ['basic','detailed']) await download(page, context, locale, deal, 'complete', kind, () => page.getByTestId('property-analysis-pdf-' + kind).click())
  const shared = documents.at(-1).restore_url
  check(shared?.startsWith('https://ilovedrrealty.com/calculator/?listing=' + ID + '#deal='), 'PDF_RESTORE_LINK')
  const restored = await context.newPage()
  await restored.goto(shared.replace('https://ilovedrrealty.com', WEB), { waitUntil: 'domcontentloaded' })
  await restored.getByTestId('property-deal-results').waitFor()
  check(await restored.getByTestId('property-deal-analysis').getAttribute('data-listing-id') === ID
    && await restored.locator('#property-deal-financing').inputValue() === 'cash'
    && (await restored.locator('[data-metric="annualCashFlow"]').textContent()).includes('5,640'), 'REAL_COMPILED_PDF_SCENARIO_RESTORE')
  await restored.close()
  await page.locator('#property-deal-annualInsurance').fill('')
  await page.getByTestId('property-deal-missing').waitFor(); check(await results.count() === 0, 'CLEAR_INPUT_SUPPRESSES_RETURN')
  await page.locator('#property-deal-annualInsurance').fill('500')
  await page.locator('#property-deal-currency').selectOption('DOP')
  check(await page.locator('#property-deal-purchasePrice').inputValue() === '' && await page.locator('#property-deal-monthlyRent').inputValue() === '' && await page.locator('#property-deal-occupancyPct').inputValue() === '80', 'NO_SILENT_CURRENCY_CONVERSION')
  await photoFaults(page, context, locale, deal)
  await cancellation(page, locale, copy)
  await page.reload({ waitUntil: 'domcontentloaded' }); await main.waitFor()
  let unexpectedDownload = 0; page.on('download', () => unexpectedDownload++)
  await control('changed'); await page.getByTestId('property-analysis-pdf-basic').click()
  await page.getByRole('alert').filter({ hasText: deal.changed }).waitFor()
  check(await page.locator('#property-deal-purchasePrice').inputValue() === '110000' && unexpectedDownload === 0, 'CHANGED_SOURCE_REQUIRES_REVIEW_BEFORE_PDF')
  await control('hidden'); await page.getByTestId('property-analysis-pdf-basic').click()
  await page.getByRole('alert').filter({ hasText: deal.pdf.error }).waitFor()
  check(unexpectedDownload === 0, 'WITHDRAWN_SOURCE_NEVER_EXPORTED')
  journeys.push(stage); await close(context)
}

try {
  facts = JSON.parse(await readFile('/browser-run/owned.json', 'utf8'))
  check(facts.scope === 'owned-customer-public-flows-20261215', 'OWNED_FACTS_REQUIRED')
  browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage'] })
  const generator = await browser.newPage()
  const photos = await generator.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#20d020'; ctx.fillRect(0,0,640,360)
    ctx.fillStyle = '#2040e0'; ctx.fillRect(0,240,640,120); ctx.fillStyle = '#f04020'; ctx.fillRect(400,0,240,240)
    const first=canvas.toDataURL('image/jpeg',0.9).split(',')[1]
    ctx.fillStyle='#20d020';ctx.fillRect(0,0,640,360);ctx.fillStyle='#e0b020';ctx.fillRect(0,0,300,280)
    return [first,canvas.toDataURL('image/jpeg',0.9).split(',')[1]]
  })
  photo=Buffer.from(photos[0],'base64');secondPhoto=Buffer.from(photos[1],'base64');check(!photo.equals(secondPhoto),'TWO_DISTINCT_SYNTHETIC_PHOTOS');await generator.close()
  for (const locale of ['en','es']) {
    const copy = JSON.parse(await readFile('/browser-run/' + locale + '.json', 'utf8')); activeCopy=copy.landing
    step='signup'; await signup(locale, copy.landing); await guest(locale, copy.landing); await timeCorrection(locale, copy.landing); await profile(locale, copy.landing)
    await analysis(locale, copy.landing)
  }
  stage = 'final';check(cancellationObservations.length===24,'EXACT_CANCELLATION_OBSERVATION_COUNT'); check(unexpected === 0 && externalWrites === 0 && ownedWrites === 0 && pageErrors === 0, 'NO_UNEXPECTED_BROWSER_DISPATCH_OR_EXCEPTION')
  check(documents.length === 12 && geometries.length === 6 && journeys.length === 10 && faultCases.length === 8 && !heldPhoto && photoMode === 'healthy' && closed.size === contexts.length && browser.contexts().length === 0, 'EXACT_BOUNDED_JOURNEY_COUNTS')
  await browser.close(); clearTimeout(timeout); stopped = true
  const result = { status: 'PASS', frontend: facts.frontend, locales: 2, journeys, geometries, fault_cases: faultCases, pdfs: documents,
    unexpected_requests: unexpected, external_writes: externalWrites, unexpected_owned_writes: ownedWrites, page_errors: pageErrors,
    blocked_external_reads: blocked, contexts: contexts.length, closed_contexts: closed.size, remaining_contexts: 0,
    synthetic_HTTP_only: true, native_backend_connected: false, real_provider_calls: 0, visual_review_pending: true, retained_pdf_count:12, fault_pdf_count:4, fault_pdfs:faultDocuments, photo_boundary:photoBoundary, cancellation_observations:cancellationObservations, oversize_exception_observer:oversizeExceptionObservation }
  await writeFile('/synthetic-evidence/review.json', JSON.stringify(result,null,2)+'\n', {flag:'wx',mode:0o600}); emit('RESULT',result)
} catch (error) { failure(error) }
