const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript'), React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(__dirname, '..'), source = 'apps/landing/src/'
const plain = value => JSON.parse(JSON.stringify(value))
const vectors = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/property-fact-filters.json'), 'utf8'))
function load(file, imports = {}, globals = {}) {
  const absolute = path.resolve(root, file), module = { exports: {} }
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { fileName:file, compilerOptions:{
    target:ts.ScriptTarget.ES2020, module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true,
  } }).outputText
  vm.runInNewContext(code, { module, exports:module.exports, URL, URLSearchParams, AbortController, Intl, BigInt, ...globals,
    require(name) {
      if (Object.hasOwn(imports,name)) return imports[name]
      if (name === 'react/jsx-runtime') return require(name)
      if (name.startsWith('.')) return load(path.relative(root,path.resolve(path.dirname(absolute),name+'.ts')),imports,globals)
      throw Error('Unapproved property-facts import '+name)
    } }, { filename:file, timeout:3000 })
  return module.exports
}
const facts = load(source+'data/searchFacts.ts'), filters = load(source+'data/searchFilters.ts')
const empty = () => facts.emptySearchFacts()
const copyFor = language => JSON.parse(fs.readFileSync(path.join(root,source,'locales',language,'search.json'),'utf8'))
function translator(copy) { return (key,args={}) => {
  const value=key.split('.').reduce((v,k)=>v?.[k],copy)
  return typeof value === 'string' ? value.replace(/\{\{(\w+)\}\}/g,(_,k)=>String(args[k]??'')) : key
} }
function walk(n,out=[]) {
  if(Array.isArray(n))n.forEach(x=>walk(x,out));else if(React.isValidElement(n)){out.push(n);walk(n.props.children,out)}
  return out
}
function hooksHarness() {
  const values=[],deps=[],cleanups=[],pending=[];let cursor=0,dirty=false,render,tree
  const hooks={...React,useId:()=>':facts:',useMemo:fn=>fn(),
    useState(initial){const key=cursor++;if(!(key in values))values[key]=typeof initial==='function'?initial():initial;return[values[key],next=>{const value=typeof next==='function'?next(values[key]):next;if(!Object.is(value,values[key])){values[key]=value;dirty=true}}]},
    useRef(initial){const key=cursor++;if(!(key in values))values[key]={current:initial};return values[key]},
    useEffect(fn,next){const key=cursor++;if(!deps[key]||next.some((value,i)=>!Object.is(value,deps[key][i]))){deps[key]=next;pending.push(()=>{cleanups[key]?.();cleanups[key]=fn()})}},
  }
  function flush(){for(let tick=0;tick<16;tick++){dirty=false;cursor=0;tree=render();pending.splice(0).forEach(fn=>fn());if(!dirty)return}throw Error('Unsettled property-facts fixture')}
  return {hooks,flush,start(fn){render=fn;flush()},get tree(){return tree},nodes:()=>walk(tree),async settle(){for(let tick=0;tick<10;tick++){await Promise.resolve();flush()}},close(){cleanups.forEach(fn=>fn?.())}}
}
test('strict typed facts preserve declared positives, canonical stages and shared legacy normalization',()=>{
  assert.deepEqual(plain(facts.factApiParams({})),{})
  for(const row of vectors.construction)assert.equal(facts.normalizedConstruction(row.value),row.normalized)
  for(const status of ['','pre_construction','under_construction','completed'])assert.equal(facts.validSearchFacts({...empty(),constructionStatus:status}),true)
  for(const [parameter,value] of vectors.invalid)assert.equal(facts.readSearchFacts(new URLSearchParams([[parameter,value]])).factsInvalid,true)
  for(const field of ['sellerFinancing','gatedCommunity','taxBenefit','constructionStatus'])for(const value of [null,false,true,[],{},0,'false','true'])assert.throws(()=>facts.factApiParams({[field]:value}),/Invalid listed/)
})
test('URL roundtrip and Clear preserve Oceanfront, dimensions, spatial, rental and currency inputs',()=>{
  const raw=new URLSearchParams('seller_financing=listed&gated_community=listed&tax_exempt=listed&construction_status=pre_construction&feature=Oceanfront&purpose=rent&rentalPeriod=day&baths=2.5&min_area=92.90304&area_unit=m2&spatial=radius%2C19.75%2C-70.45%2C4&page=3&campaign=keep')
  const value=filters.readSearchFilters(raw),written=filters.writeSearchFilters(value,raw)
  assert.equal(value.factsInvalid,false);assert.deepEqual(plain(value.amenities),['Oceanfront'])
  for(const key of raw.keys())assert.deepEqual(written.getAll(key),raw.getAll(key),key)
  const reset=filters.writeSearchFilters(filters.defaultSearchFilters(),raw)
  for(const key of ['seller_financing','gated_community','tax_exempt','construction_status','feature','baths','min_area','area_unit','spatial','page'])assert.equal(reset.has(key),false,key)
  assert.equal(reset.get('campaign'),'keep')
})
test('invalid or repeated raw URL facts remain blocked until explicit facts Apply or Clear',()=>{
  for(const query of ['seller_financing=false','construction_status=Completed','gated_community=&gated_community=','tax_exempt=listed&tax_exempt=listed','seller_financing[]=listed&construction_status[0]=completed','gated_community[choice]=listed&tax_exempt[]=listed']){
    const raw=new URLSearchParams(query+'&campaign[keep]=yes&seller_financing_note=keep'),value=filters.readSearchFilters(raw);assert.equal(value.factsInvalid,true)
    const preserved=filters.writeSearchFilters({...value,page:2},raw)
    for(const key of raw.keys())assert.deepEqual(preserved.getAll(key),raw.getAll(key))
    for(const factsValue of [empty(),{...empty(),sellerFinancing:'listed'}]){
      const corrected=filters.writeSearchFilters({...value,facts:factsValue,factsInvalid:false},raw)
      assert.equal([...corrected.keys()].some(key=>['seller_financing','gated_community','tax_exempt','construction_status'].some(parameter=>key.startsWith(parameter+'['))),false)
      assert.equal(corrected.get('campaign[keep]'),'yes');assert.equal(corrected.get('seller_financing_note'),'keep')
      assert.equal(filters.readSearchFilters(corrected).factsInvalid,false)
      assert.deepEqual(plain(filters.readSearchFilters(corrected).facts),plain(factsValue))
    }
  }
})
test('actual list and map API helpers serialize the same facts and reject invalid runtime values before transport',async()=>{
  const calls=[],client={get:async(url,options)=>{calls.push({url,options});return{data:url.endsWith('/map')?{items:[],total:0}:{items:[],total:0,page:1,page_size:24,median_price:null,avg_roi:null}}}}
  const api=load(source+'api/listings.ts',{'./axios':{__esModule:true,default:client}})
  const q={sellerFinancing:'listed',gatedCommunity:'listed',taxBenefit:'listed',constructionStatus:'under_construction',features:['Oceanfront'],baths:'2.5',minArea:'1000',areaUnit:'sqft',priceCurrency:'USD',rentalPeriod:'day',purpose:'rent',signal:new AbortController().signal}
  await api.fetchListings(q);await api.fetchListingMap(q)
  for(const call of calls){for(const [key,value] of Object.entries({seller_financing:'listed',gated_community:'listed',tax_exempt:'listed',construction_status:'under_construction',baths:'2.5',min_area:'1000',area_unit:'sqft',price_currency:'USD',rental_period:'day'}))assert.equal(call.options.params[key],value,key);assert.equal(call.options.signal,q.signal);assert.deepEqual(call.options.params.features,['Oceanfront'])}
  calls.length=0
  for(const value of [false,null,[],['listed'],'true']){await assert.rejects(api.fetchListings({sellerFinancing:value}),/Invalid listed/);await assert.rejects(api.fetchListingMap({sellerFinancing:value}),/Invalid listed/)}
  assert.equal(calls.length,0)
})
function controls(language='en',value=empty()) {
  const h=hooksHarness(),changes=[],copy=copyFor(language),props={value,resetKey:0,onApply:next=>changes.push(plain(next))}
  const {SearchFactControls}=load(source+'components/SearchFactControls.tsx',{'react':h.hooks,'react-i18next':{useTranslation:()=>({t:translator(copy)})},'../data/searchFacts':facts})
  h.start(()=>SearchFactControls(props))
  return {...h,props,changes,copy,select:key=>h.nodes().find(n=>n.type==='select'&&n.props.id.endsWith('-'+key)),submit(){h.tree.props.onSubmit({preventDefault(){}});h.flush()},get tree(){return h.tree}}
}
test('actual EN/ES controls hold draft changes until Apply and expose only Any/Listed positive choices',()=>{
  for(const language of ['en','es']){
    const h=controls(language)
    for(const key of ['sellerFinancing','gatedCommunity','taxBenefit']){assert.deepEqual(walk(h.select(key).props.children).filter(n=>n.type==='option').map(n=>n.props.value),['','listed']);h.select(key).props.onChange({target:{value:'listed'}});h.flush()}
    h.select('constructionStatus').props.onChange({target:{value:'pre_construction'}});h.flush();assert.equal(h.changes.length,0)
    h.submit();assert.deepEqual(h.changes,[{sellerFinancing:'listed',gatedCommunity:'listed',taxBenefit:'listed',constructionStatus:'pre_construction'}])
    const html=renderToStaticMarkup(h.tree);for(const key of ['sellerFinancing','gatedCommunity','taxBenefit','constructionStatus','help'])assert.ok(html.includes(h.copy.facts[key]))
    assert.ok(html.includes('for='));assert.equal(h.tree.props.noValidate,true);h.close()
  }
})
test('actual control reset clears unapplied drafts and restores newly applied URL values',()=>{
  const h=controls();h.select('sellerFinancing').props.onChange({target:{value:'listed'}});h.flush();assert.equal(h.changes.length,0)
  h.props.resetKey++;h.flush();assert.equal(h.select('sellerFinancing').props.value,'')
  h.props.value={...empty(),gatedCommunity:'listed',constructionStatus:'completed'};h.flush()
  assert.equal(h.select('gatedCommunity').props.value,'listed');assert.equal(h.select('constructionStatus').props.value,'completed')
  h.nodes().find(n=>n.type==='button'&&n.props.type==='button').props.onClick();h.flush();assert.deepEqual(h.changes,[plain(empty())]);h.close()
})
function search(query) {
  const h=hooksHarness(),calls=[],held=[];let url=new URL('https://synthetic.invalid/search/?'+query)
  const Sidebar=()=>null,Map=()=>null,copy=copyFor('en')
  const api={fetchListingFilterOptions:async()=>({locations:[],types:[]}),fetchListings:q=>new Promise(resolve=>{calls.push({kind:'list',q});held.push({q,resolve})}),fetchListingMap:async q=>{calls.push({kind:'map',q});return{items:[],areas:[],total:0,mapped_total:0,unmapped_total:0,limit:5000,viewport_total:0,returned:0,truncated:false,bounds:null}}}
  const window={location:{get search(){return url.search}},history:{replaceState(_a,_b,next){url=new URL(next,url)}},setTimeout:()=>1,clearTimeout(){}}
  const {default:Search}=load(source+'views/Search.tsx',{
    react:h.hooks,'react-i18next':{useTranslation:()=>({t:translator(copy)})},'next/navigation':{useSearchParams:()=>new URLSearchParams(url.search),usePathname:()=>url.pathname},'../hooks/useNav':{useNav:()=>()=>{}},
    'lucide-react':new Proxy({},{get:()=>()=>null}),'../api/listings':api,'../api/savedHomes':{getMySavedIds:async()=>{throw Error('synthetic anonymous')},saveHome:()=>{throw Error('No writes')},unsaveHome:()=>{throw Error('No writes')}},
    '../api/imgUrl':{supabaseImgUrl:x=>x},'../components/SearchFilterSidebar':{SearchFilterSidebar:Sidebar},'../components/SearchMapSidebar':{SearchMapSidebar:Map},
  },{window,fetch:async()=>({json:async()=>({rates:{DOP:59.5}})}),document:{body:{style:{overflow:''}}}})
  h.start(()=>Search());return{...h,calls,held,copy,sidebar:()=>h.nodes().find(n=>n.type===Sidebar).props,get url(){return url}}
}
test('actual Search invalid scalar/duplicate URLs dispatch neither list nor map before explicit correction',async()=>{
  for(const query of ['seller_financing=false','tax_exempt=listed&tax_exempt=listed','seller_financing%5B%5D=listed']){
    const h=search(query);await h.settle();assert.equal(h.calls.length,0);assert.ok(h.nodes().some(n=>n.props?.role==='alert'))
    h.sidebar().setFacts({...empty(),sellerFinancing:'listed'});h.flush();await h.settle()
    assert.equal(h.url.searchParams.get('seller_financing'),'listed');assert.equal(h.url.searchParams.has('tax_exempt'),false)
    assert.equal([...h.url.searchParams.keys()].some(key=>key.startsWith('seller_financing[')),false)
    assert.equal(filters.readSearchFilters(h.url.searchParams).factsInvalid,false)
    assert.ok(h.calls.some(x=>x.kind==='list')&&h.calls.some(x=>x.kind==='map'));h.close()
  }
  const h=search('seller_financing%5B%5D=listed&tax_exempt%5B0%5D=listed&campaign%5Bkeep%5D=yes');await h.settle();assert.equal(h.calls.length,0)
  h.nodes().find(n=>n.type==='button'&&n.props.children===h.copy.facts.clear).props.onClick();h.flush();await h.settle()
  assert.equal([...h.url.searchParams.keys()].some(key=>key.startsWith('seller_financing[')||key.startsWith('tax_exempt[')),false)
  assert.equal(h.url.searchParams.get('campaign[keep]'),'yes');assert.equal(filters.readSearchFilters(h.url.searchParams).factsInvalid,false)
  assert.ok(h.calls.some(x=>x.kind==='list')&&h.calls.some(x=>x.kind==='map'));h.close()
})
test('actual Search Apply resets pagination, aborts old reads, keeps list/map facts and supports removable chips',async()=>{
  const h=search('seller_financing=listed&page=3&feature=Oceanfront');await h.settle()
  const old=h.calls.filter(x=>x.kind==='list'||x.kind==='map');assert.equal(old.length,2);assert.equal(old.find(x=>x.kind==='list').q.page,3)
  h.sidebar().setFacts({...empty(),gatedCommunity:'listed',constructionStatus:'completed'});h.flush();await h.settle()
  assert.ok(old.every(x=>x.q.signal.aborted));assert.equal(h.url.searchParams.has('page'),false)
  const current=h.calls.slice(2);assert.equal(current.length,2)
  for(const call of current){assert.equal(call.q.sellerFinancing,'');assert.equal(call.q.gatedCommunity,'listed');assert.equal(call.q.constructionStatus,'completed');assert.deepEqual(plain(call.q.features),['Oceanfront'])}
  assert.equal(current.find(x=>x.kind==='list').q.page,1);assert.equal(current.find(x=>x.kind==='map').q.page,undefined)
  h.held[0].resolve({items:[],total:777,page:3,pageSize:24,medianPrice:9,avgRoi:9});await h.settle();assert.equal(h.sidebar().resultsCount,0)
  const chip=h.nodes().find(n=>n.type==='button'&&n.props['aria-label']===translator(h.copy)('remove_filter',{label:h.copy.facts.gatedCommunity}));assert.ok(chip);chip.props.onClick();h.flush();await h.settle()
  assert.equal(h.url.searchParams.has('gated_community'),false);assert.equal(h.url.searchParams.get('construction_status'),'completed')
  h.sidebar().clearAll();h.flush();await h.settle();for(const key of ['seller_financing','gated_community','tax_exempt','construction_status','feature'])assert.equal(h.url.searchParams.has(key),false)
  h.close()
})
