const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript'), React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(__dirname, '..'), source = 'apps/landing/src/'
const plain = value => JSON.parse(JSON.stringify(value))
function load(file, imports = {}, globals = {}) {
  const absolute = path.resolve(root, file), module = { exports: {} }
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { fileName: file, compilerOptions: {
    target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } }).outputText
  vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, AbortController, Intl, BigInt, ...globals,
    require(name) {
      if (Object.hasOwn(imports, name)) return imports[name]
      if (name === 'react/jsx-runtime') return require(name)
      if (name.startsWith('.')) return load(path.relative(root, path.resolve(path.dirname(absolute), name + '.ts')), imports, globals)
      throw Error('Unapproved import ' + name)
    } }, { filename: file })
  return module.exports
}
const core = load(source + 'data/searchDimensions.ts')
const filters = load(source + 'data/searchFilters.ts')
const empty = () => core.emptySearchDimensions()
const id = '18e0b859-d0d9-4e38-bbe0-448d332735b2'
function wire(changes = {}) { return { id, title:'Synthetic listing', location:'Cabarete', type:'villa',transaction:'sale',status:'active',price:'100000',currency:'USD',bedrooms:3,bathrooms:0,area_sqft:1000,images:[],features:[],...changes } }
function apiHarness() {
  const calls = [], client = { get:async (url,options) => { calls.push({url,options});return { data:url.endsWith('/map')
    ? {items:[],total:1,spatial_excluded_unlocated:2} : {items:[wire()],total:1,page:2,page_size:24,median_price:100000,avg_roi:5,spatial_excluded_unlocated:2} } } }
  return {calls,api:load(source+'api/listings.ts',{'./axios':{__esModule:true,default:client},'../data/searchDimensions':core})}
}
test('exact decimal size validation retains half baths, explicit zero, eight places and inclusive limits',()=>{
  for(const value of [empty(),{...empty(),baths:'0',minArea:'0'},{...empty(),baths:'99.5',minArea:'2000000000',maxArea:'2000000000'},
    {...empty(),baths:'2.50000000',minArea:'92.90304000',maxArea:'92.90304000',areaUnit:'sqft'}])assert.equal(core.validSearchDimensions(value),true)
  for(const patch of [{baths:'2.25'},{baths:'100'},{baths:'-0'},{baths:'NaN'},{baths:'1e1'}, {minArea:'2000000000.00000001'},
    {minArea:'1.000000001'},{minArea:'Infinity'},{minArea:' 1 '},{minArea:'1e2'},{minArea:'2',maxArea:'1'},
    {minArea:'1999999999.99999999',maxArea:'1999999999.99999998'},{areaUnit:'ft2'}])assert.equal(core.validSearchDimensions({...empty(),...patch}),false,JSON.stringify(patch))
})
test('dimension URL parser rejects duplicates, blank/malformed inputs and does not silently widen a bad link',()=>{
  for(const query of ['baths=0&baths=0','min_area=1&min_area=1','max_area=1&max_area=1','area_unit=m2&area_unit=m2',
    'baths=','min_area=','area_unit=','baths=2.25','min_area=2&max_area=1','area_unit=ft2','min_area='+('1'.repeat(80))]) {
    const raw=new URLSearchParams(query),result=filters.readSearchFilters(raw)
    assert.equal(result.dimensionsInvalid,true,query)
    const written=filters.writeSearchFilters({...result,page:2},raw)
    for(const key of core.DIMENSION_KEYS)assert.deepEqual(written.getAll(key),raw.getAll(key),query)
  }
  assert.equal(core.readSearchDimensions(new URLSearchParams()).dimensionsInvalid,false)
})
test('public filter URL round trip preserves existing price/rent/location/type/spatial and exact size values',()=>{
  const params=new URLSearchParams('purpose=rent&type=Villa&type=Condo&location=Cabarete&location=Sos%C3%BAa&minPrice=100&budget=9000&beds=3&roi=6&feature=Pool&rentalPeriod=day&sort=low&page=2&spatial=radius%2C19.75%2C-70.4%2C5&campaign=keep&baths=0&min_area=92.90304000&max_area=92.90304000&area_unit=m2')
  const incoming=filters.readSearchFilters(params),out=filters.writeSearchFilters(incoming,params)
  assert.equal(incoming.dimensionsInvalid,false);assert.equal(incoming.dimensions.minArea,'92.90304000')
  assert.deepEqual(out.getAll('type'),['Villa','Condo']);assert.deepEqual(out.getAll('location'),['Cabarete','Sosúa'])
  for(const key of ['purpose','minPrice','budget','beds','roi','feature','rentalPeriod','sort','page','spatial','campaign','baths','min_area','max_area','area_unit'])assert.equal(out.get(key),params.get(key),key)
  const reset=filters.writeSearchFilters(filters.defaultSearchFilters(),params)
  for(const key of core.DIMENSION_KEYS)assert.equal(reset.has(key),false)
  assert.equal(reset.get('campaign'),'keep');assert.equal(reset.has('spatial'),false)
})
test('legacy requests omit all new wire fields while map and card requests carry identical exact dimensions',async()=>{
  const h=apiHarness();await h.api.fetchListings();assert.equal(Object.keys(h.calls[0].options.params).some(k=>core.DIMENSION_KEYS.includes(k)),false)
  const signal=new AbortController().signal,request={page:2,pageSize:24,purpose:'rent',types:['Villa','Condo'],locations:['Cabarete'],
    minPrice:100,maxPrice:9000,beds:3,features:['Pool'],priceCurrency:'USD',usdToDop:60,rentalPeriod:'day',spatial:'radius,19.75,-70.4,5',
    baths:'0',minArea:'92.90304000',maxArea:'92.90304000',areaUnit:'m2',signal}
  const page=await h.api.fetchListings(request);await h.api.fetchListingMap(request,{south:19,north:20,west:-71,east:-70})
  for(const call of h.calls.slice(1)) {
    assert.equal(call.options.signal,signal)
    for(const [key,value] of Object.entries({baths:'0',min_area:'92.90304000',max_area:'92.90304000',area_unit:'m2',purpose:'rent',rental_period:'day',spatial:request.spatial}))assert.equal(call.options.params[key],value,key)
  }
  assert.equal(h.calls[2].options.params.page,undefined);assert.equal(h.calls[2].options.params.south,19)
  assert.equal(page.items[0].bathrooms,0);assert.equal(page.items[0].areaSqft,1000)
})
test('malformed programmatic dimensions fail before either API transport',async()=>{
  const h=apiHarness()
  for(const patch of [{baths:'2.25'},{minArea:'2',maxArea:'1'},{minArea:'0.000000001'},{areaUnit:'ft2'}]) {
    await assert.rejects(h.api.fetchListings(patch),/Invalid bathroom/)
    await assert.rejects(h.api.fetchListingMap(patch),/Invalid bathroom/)
  }
  assert.equal(h.calls.length,0)
})
function mount(locale='en',value=empty()) {
  const copy=JSON.parse(fs.readFileSync(path.join(root,source,`locales/${locale}/search.json`),'utf8')).dimensions
  const states=[],effects=[],dependencies=[];let cursor=0,dirty=false,tree
  const changes=[],props={value,resetKey:0,onApply:next=>changes.push(plain(next))}
  const hooks={...React,useId:()=>':owned-size:',useState(initial){const key=cursor++;if(!(key in states))states[key]=typeof initial==='function'?initial():initial;return [states[key],next=>{const value=typeof next==='function'?next(states[key]):next;if(!Object.is(value,states[key])){states[key]=value;dirty=true}}]},
    useEffect(fn,deps){const key=cursor++;if(!dependencies[key]||deps.some((value,i)=>!Object.is(value,dependencies[key][i]))){dependencies[key]=deps;effects.push(fn)}}}
  const t=key=>copy[key.replace('dimensions.','')]
  const {SearchDimensionControls}=load(source+'components/SearchDimensionControls.tsx',{'react':hooks,'react-i18next':{useTranslation:()=>({t})},'../data/searchDimensions':core})
  function flush(){for(let tick=0;tick<8;tick++){dirty=false;cursor=0;tree=SearchDimensionControls(props);effects.splice(0).forEach(fn=>fn());if(!dirty)return}throw Error('Unsettled control fixture')}
  function walk(n,out){if(Array.isArray(n))n.forEach(x=>walk(x,out));else if(n&&typeof n==='object'){out.push(n);walk(n.props?.children,out)}return out}
  function nodes(){return walk(tree,[])}
  function input(suffix){return nodes().find(n=>n.type==='input'&&n.props.id.endsWith(suffix))}
  function change(key,value){input('-'+key).props.onChange({target:{value}});flush()}
  flush();return {copy,props,changes,flush,nodes,input,change,get tree(){return tree}}
}
test('actual EN/ES controls apply deliberate valid drafts, reject reversed ranges and preserve exact text',()=>{
  for(const locale of ['en','es']) {
    const h=mount(locale)
    h.change('baths','2.5');h.change('minArea','92.90304000');h.change('maxArea','92.90304000');assert.equal(h.changes.length,0)
    assert.equal(h.input('-minArea').props.step,'any')
    h.tree.props.onSubmit({preventDefault(){}});h.flush()
    assert.deepEqual(h.changes[0],{baths:'2.5',minArea:'92.90304000',maxArea:'92.90304000',areaUnit:'m2'})
    h.change('minArea','2');h.change('maxArea','1');h.tree.props.onSubmit({preventDefault(){}});h.flush()
    assert.equal(h.changes.length,1);assert.ok(h.nodes().some(n=>n.props?.role==='alert'&&n.props.children===h.copy.invalid))
    const markup=renderToStaticMarkup(h.tree);assert.ok(markup.includes(h.copy.baths)&&markup.includes(h.copy.unit));assert.ok(markup.includes('for='));assert.equal(h.tree.props.noValidate,true)
  }
})
test('actual unit draft change clears both area bounds without applying or relabeling current results',()=>{
  const h=mount('en',{baths:'0',minArea:'92.90304000',maxArea:'100',areaUnit:'m2'})
  h.nodes().find(n=>n.type==='select').props.onChange({target:{value:'sqft'}});h.flush()
  assert.equal(h.input('-minArea').props.value,'');assert.equal(h.input('-maxArea').props.value,'');assert.equal(h.changes.length,0)
  assert.equal(h.props.value.areaUnit,'m2');assert.equal(h.props.value.minArea,'92.90304000')
  assert.ok(h.nodes().some(n=>n.props?.role==='status'))
  h.change('minArea','0');h.tree.props.onSubmit({preventDefault(){}});h.flush()
  assert.deepEqual(h.changes[0],{baths:'0',minArea:'0',maxArea:'',areaUnit:'sqft'})
})
test('global clear resets unsaved drafts even when applied size criteria were already defaults',()=>{
  const h=mount();h.change('baths','3');h.change('minArea','100');assert.equal(h.changes.length,0)
  h.props.resetKey++;h.flush();assert.equal(h.input('-baths').props.value,'');assert.equal(h.input('-minArea').props.value,'')
  h.change('baths','0');h.nodes().find(n=>n.type==='button'&&n.props.type==='button').props.onClick();h.flush()
  assert.deepEqual(h.changes[0],plain(empty()));assert.equal(h.input('-baths').props.value,'')
})
