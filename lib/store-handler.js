const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const PROJECT_DATA_DIR = process.env.TEBNO_DATA_DIR
  ? path.resolve(process.env.TEBNO_DATA_DIR)
  : path.join(ROOT_DIR, 'data');
const TMP_DATA_DIR = path.join(process.env.TMPDIR || process.env.TEMP || '/tmp', 'tebno-store');
const MAX_FILE_BACKUPS = 8;
const MAX_BLOB_SNAPSHOTS = 24;
const PRIMARY_STORE_NAMES = ['tebno-live-primary', 'tebno-live-replica-a', 'tebno-live-replica-b'];
const SNAPSHOT_STORE_NAMES = ['tebno-live-snapshots', 'tebno-live-audit'];

const globalState = global.__TEBNO_STORE_STATE || (global.__TEBNO_STORE_STATE = {
  memory: {},
  netlifyStores: undefined,
  writeQueue: Promise.resolve()
});

function clone(value){
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function nowIso(){ return new Date().toISOString(); }
function dayKey(){ const d = new Date(); return d.toISOString().slice(0, 10); }
function uid(){ return 'id' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }

function defaultData(){
  return {
    site:{name:'TeBno',tagline:'Celulares y tecnología',heroBadge:'Identidad premium',heroTitle:'Encuentra tu próximo celular al mejor precio',heroSubtitle:'Compra equipos nuevos y seminuevos con precios claros, atención rápida por WhatsApp y catálogo fácil de revisar. Diseñada para verse bien en móviles nuevos y también en dispositivos más antiguos.',heroPrimaryText:'Ver catálogo',heroSecondaryText:'Pedir por WhatsApp',highlightTitle:'Hasta 30% de descuento',highlightText:'Promociones en referencias seleccionadas. Consulta colores, memoria y disponibilidad.',catalogTitle:'Productos publicados',catalogSubtitle:'Usa el buscador y los filtros para ver precios y referencias.',chatPanelTitle:'Asistencia rápida',offerTitle:'Promociones activas',offerText:'Pregunta por referencias seleccionadas con descuento.',contactText:'Escríbenos para conocer precios, disponibilidad, promociones y asesoría personalizada.',phone:'3202033463',address:'Calle 18 # 4 - 07, Avenida del Hospital',city:'Cali, Colombia',schedule:'Lunes a sábado de 9:00 a. m. a 7:00 p. m.',paymentMethods:'Efectivo, transferencia, Nequi, Daviplata y pagos acordados en tienda.',deliveryInfo:'Entregas locales, envíos nacionales y coordinación por WhatsApp según disponibilidad.',warrantyInfo:'Garantía según referencia, estado del equipo y condiciones acordadas.',tradeInInfo:'Recibimos tu usado como parte de pago según revisión.',instagramUrl:'https://instagram.com/tebno.store',facebookUrl:'https://facebook.com/tebno.store',tiktokUrl:'https://tiktok.com/@tebno.store',footerText:'© 2026 TeBno. Todos los derechos reservados.',footerRight:'Cali, Colombia · Atención rápida',syncNote:'En Netlify, la tienda consulta cambios cada pocos segundos para mostrarlos a otros visitantes.',chatPlaceholder:'Pregunta por precio o referencia',advisorGreeting:'Hola, soy tu asesor virtual de TeBno. Dime el modelo o presupuesto y te ayudo.',advisorEscalation:'Puedo pasar tu caso a un asesor humano por WhatsApp.',floatingAvailableText:'Disponibles',floatingChatText:'Chat',floatingAdvisorText:'Asesor',faq1q:'¿Los equipos tienen garantía?',faq1a:'Sí. La garantía depende de la referencia y del estado del equipo. Puedes aclararla antes de comprar.',faq2q:'¿Manejan equipos seminuevos?',faq2a:'Sí. La tienda puede publicar equipos nuevos o seminuevos y el estado queda visible en cada producto.',faq3q:'¿Hacen envíos?',faq3a:'Sí. Puedes coordinar entrega local o envío nacional por WhatsApp.'},
    security:{adminPassword:'tebno123',advisorPassword:'asesor123'},
    products:[
      {id:uid(),name:'iPhone 13',brand:'Apple',category:'iPhone',price:2699000,status:'Disponible',memory:'128GB',description:'Excelente cámara, rendimiento alto y gran valor de reventa.',image:'https://images.unsplash.com/photo-1632661674596-df8be070a5c5?auto=format&fit=crop&w=900&q=80',published:true,featured:true},
      {id:uid(),name:'iPhone 11',brand:'Apple',category:'iPhone',price:1899000,status:'Seminuevo',memory:'128GB',description:'Muy buen equilibrio entre cámara, rendimiento y precio.',image:'https://images.unsplash.com/photo-1591337676887-a217a6970a8a?auto=format&fit=crop&w=900&q=80',published:true,featured:false},
      {id:uid(),name:'Samsung S23',brand:'Samsung',category:'Samsung',price:2899000,status:'Disponible',memory:'256GB',description:'Pantalla premium y cámara muy sólida.',image:'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=900&q=80',published:true,featured:true},
      {id:uid(),name:'Samsung A25',brand:'Samsung',category:'Samsung',price:1299000,status:'Nuevo',memory:'256GB',description:'Buena batería, pantalla fluida y precio competitivo.',image:'https://images.unsplash.com/photo-1616348436168-de43ad0db179?auto=format&fit=crop&w=900&q=80',published:true,featured:false},
      {id:uid(),name:'Redmi Note 13',brand:'Xiaomi',category:'Xiaomi',price:1199000,status:'Disponible',memory:'256GB',description:'Buen precio, buena batería y desempeño equilibrado.',image:'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=900&q=80',published:true,featured:true},
      {id:uid(),name:'Poco X6',brand:'Xiaomi',category:'Xiaomi',price:1699000,status:'Nuevo',memory:'256GB',description:'Potencia alta para juegos, pantalla llamativa y buena carga.',image:'https://images.unsplash.com/photo-1610792516307-ea5acd9c3b00?auto=format&fit=crop&w=900&q=80',published:true,featured:false},
      {id:uid(),name:'Motorola G84',brand:'Motorola',category:'Motorola',price:999000,status:'Disponible',memory:'256GB',description:'Ideal para uso diario y presupuesto ajustado.',image:'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=900&q=80',published:true,featured:false},
      {id:uid(),name:'Motorola Edge 40',brand:'Motorola',category:'Motorola',price:1799000,status:'Seminuevo',memory:'256GB',description:'Diseño premium, buen rendimiento y carga rápida.',image:'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=80',published:true,featured:false},
      {id:uid(),name:'Honor X8b',brand:'Honor',category:'Honor',price:1399000,status:'Nuevo',memory:'256GB',description:'Buena pantalla, equipo liviano y cámara frontal destacada.',image:'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=80',published:true,featured:false},
      {id:uid(),name:'Infinix Note 40',brand:'Infinix',category:'Infinix',price:1149000,status:'Disponible',memory:'256GB',description:'Opción económica con buena batería y bastante memoria.',image:'https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?auto=format&fit=crop&w=900&q=80',published:true,featured:false}
    ],
    testimonials:[
      {id:uid(),name:'Laura M.',title:'Muy buena atención',text:'Me respondieron rápido y el equipo salió muy bueno.'},
      {id:uid(),name:'Andrés C.',title:'Buenos precios',text:'Comparé con varias tiendas y aquí encontré mejor precio.'},
      {id:uid(),name:'Karina P.',title:'Lo recomiendo',text:'Compré un iPhone seminuevo y llegó en muy buen estado.'}
    ],
    categories:['Todas','iPhone','Samsung','Xiaomi','Motorola','Honor','Infinix'], analytics:{dailyVisits:{},dailySearches:{},topSearches:{},chatInterests:{},chatLogs:[],advisorNotes:[]}, inquiries:[], toggles:{showOffers:true,showOpinions:true,showFloatingAvailable:true,showFloatingChat:true,showFloatingAdvisor:true,showFeatured:true,showBrands:true,showBenefits:true,showFaqs:true}, updatedAt:null
  };
}

function defaultAnalytics(){
  return { dailyVisits:{}, dailySearches:{}, topSearches:{}, chatInterests:{}, chatLogs:[], advisorNotes:[] };
}

function mergeData(remote){
  const base = defaultData();
  if(!remote) return base;
  const copy = clone(remote);
  function merge(a,b){
    for(const k in b){
      if(b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])){
        if(!a[k] || typeof a[k] !== 'object' || Array.isArray(a[k])) a[k] = {};
        merge(a[k], b[k]);
      } else if(a[k] === undefined){
        a[k] = b[k];
      }
    }
    return a;
  }
  const merged = merge(copy, base);
  merged.categories = Array.from(new Set([...(merged.categories || []), ...(base.categories || [])]));
  merged.products = (merged.products || []).slice();
  (base.products || []).forEach((p) => { if(!merged.products.some((x) => x.name === p.name)) merged.products.push(p); });
  merged.testimonials = (merged.testimonials || []).slice();
  (base.testimonials || []).forEach((t) => { if(!merged.testimonials.some((x) => x.title === t.title && x.name === t.name)) merged.testimonials.push(t); });
  merged.analytics = mergeAnalytics(merged.analytics || {});
  return merged;
}

function mergeAnalytics(remote){
  return Object.assign(defaultAnalytics(), clone(remote || {}));
}

function tokenise(s){
  return String(s || '').toLowerCase().replace(/[^a-z0-9áéíóúñü\s]/gi, ' ').split(/\s+/).filter(Boolean).filter((w) => w.length > 2).slice(0, 6);
}


async function ensureDir(dir){
  await fsp.mkdir(dir, { recursive:true });
}

async function isWritable(dir){
  try {
    await ensureDir(dir);
    const filePath = path.join(dir, `.write-test-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`);
    await fsp.writeFile(filePath, 'ok', 'utf8');
    await fsp.unlink(filePath).catch(() => {});
    return true;
  } catch (error) {
    return false;
  }
}

function jsonFileFor(baseDir, key){
  return path.join(baseDir, `${key.replace(/\//g, '__')}.json`);
}

function backupsDirFor(baseDir, key){
  return path.join(baseDir, 'backups', key.replace(/\//g, '__'));
}

async function latestBackupFile(dir){
  try {
    const entries = await fsp.readdir(dir, { withFileTypes:true });
    const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json')).map((entry) => entry.name).sort().reverse();
    return files.length ? path.join(dir, files[0]) : null;
  } catch (error) {
    return null;
  }
}

async function trimBackups(dir, maxBackups = MAX_FILE_BACKUPS){
  try {
    const entries = await fsp.readdir(dir, { withFileTypes:true });
    const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json')).map((entry) => entry.name).sort().reverse();
    await Promise.all(files.slice(maxBackups).map((name) => fsp.unlink(path.join(dir, name)).catch(() => {})));
  } catch (error) {
    // ignore
  }
}

async function writeJsonFileAtomic(filePath, value, backupDir){
  const payload = JSON.stringify(value, null, 2);
  await ensureDir(path.dirname(filePath));
  const tmpFile = `${filePath}.tmp`;
  await fsp.writeFile(tmpFile, payload, 'utf8');
  await fsp.rename(tmpFile, filePath);
  await ensureDir(backupDir);
  const snapshot = path.join(backupDir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`);
  await fsp.writeFile(snapshot, payload, 'utf8');
  await trimBackups(backupDir, MAX_FILE_BACKUPS);
}

async function readJsonFileWithBackups(filePath, backupDir){
  async function readOne(target){
    const raw = await fsp.readFile(target, 'utf8');
    return JSON.parse(raw);
  }
  try {
    return await readOne(filePath);
  } catch (error) {
    const backupFile = await latestBackupFile(backupDir);
    if(!backupFile) return null;
    try {
      const restored = await readOne(backupFile);
      await ensureDir(path.dirname(filePath));
      await fsp.copyFile(backupFile, filePath).catch(() => {});
      return restored;
    } catch (backupError) {
      return null;
    }
  }
}

async function getNetlifyStores(){
  if(globalState.netlifyStores !== undefined) return globalState.netlifyStores;
  try {
    const blobs = require('@netlify/blobs');
    if(!blobs || typeof blobs.getStore !== 'function'){
      globalState.netlifyStores = null;
      return null;
    }
    const open = (name) => blobs.getStore({ name, consistency:'strong' });
    globalState.netlifyStores = {
      replicas: PRIMARY_STORE_NAMES.map((name) => createBlobBackend(name, open(name))),
      snapshots: SNAPSHOT_STORE_NAMES.map((name) => createBlobBackend(name, open(name)))
    };
    return globalState.netlifyStores;
  } catch (error) {
    globalState.netlifyStores = null;
    return null;
  }
}

function createBlobBackend(storeName, store){
  return {
    name:`netlify:${storeName}`,
    storeName,
    persistent:true,
    kind:'blob',
    async get(key){
      return await store.get(key, { type:'json', consistency:'strong' });
    },
    async setJSON(key, value){
      await store.setJSON(key, value);
    },
    async list(prefix){
      if(typeof store.list !== 'function') return [];
      const result = await store.list({ prefix });
      if(!result || !Array.isArray(result.blobs)) return [];
      return result.blobs.map((entry) => entry.key).sort().reverse();
    },
    async delete(key){
      if(typeof store.delete !== 'function') return;
      await store.delete(key);
    }
  };
}

function createFileBackend(baseDir, name){
  return {
    name,
    baseDir,
    persistent:name !== 'tmp-file',
    kind:'file',
    async get(key){
      return await readJsonFileWithBackups(jsonFileFor(baseDir, key), backupsDirFor(baseDir, key));
    },
    async setJSON(key, value){
      await writeJsonFileAtomic(jsonFileFor(baseDir, key), value, backupsDirFor(baseDir, key));
    }
  };
}

const memoryBackend = {
  name:'memory',
  persistent:false,
  kind:'memory',
  async get(key){ return clone(globalState.memory[key] ?? null); },
  async setJSON(key, value){ globalState.memory[key] = clone(value); }
};

async function getReplicaBackends(){
  const list = [];
  const netlify = await getNetlifyStores();
  if(netlify && Array.isArray(netlify.replicas)) list.push(...netlify.replicas);
  if(await isWritable(PROJECT_DATA_DIR)) list.push(createFileBackend(PROJECT_DATA_DIR, 'local-file'));
  if(await isWritable(TMP_DATA_DIR)) list.push(createFileBackend(TMP_DATA_DIR, 'tmp-file'));
  list.push(memoryBackend);
  return list;
}

async function getSnapshotBackends(){
  const list = [];
  const netlify = await getNetlifyStores();
  if(netlify && Array.isArray(netlify.snapshots)) list.push(...netlify.snapshots);
  if(await isWritable(PROJECT_DATA_DIR)) list.push(createFileBackend(path.join(PROJECT_DATA_DIR, 'blob-snapshots'), 'local-snapshots'));
  return list;
}

async function getStorageSummary(){
  const replicas = await getReplicaBackends();
  const snapshots = await getSnapshotBackends();
  const persistent = replicas.filter((backend) => backend.persistent).map((backend) => backend.name);
  return {
    mode: replicas[0] ? replicas[0].name : 'memory',
    replicas: replicas.map((backend) => backend.name),
    persistentReplicas: persistent,
    snapshotTargets: snapshots.map((backend) => backend.name),
    consistency: persistent.some((name) => name.startsWith('netlify:')) ? 'strong' : 'best-effort'
  };
}

function withWriteLock(task){
  const next = globalState.writeQueue.catch(() => {}).then(task);
  globalState.writeQueue = next.catch(() => {});
  return next;
}

function defaultMeta(kind){
  return {
    kind,
    revision:0,
    updatedAt:null,
    reason:'bootstrap',
    clientRevision:0,
    source:'default',
    writeTargets:[]
  };
}

function normalizeMeta(kind, value, fallbackData){
  const meta = Object.assign(defaultMeta(kind), clone(value || {}));
  if((!meta.updatedAt || !meta.revision) && fallbackData){
    const sync = fallbackData.sync || {};
    meta.revision = Number(meta.revision || sync.revision || 0);
    meta.updatedAt = meta.updatedAt || sync.updatedAt || fallbackData.updatedAt || null;
  }
  return meta;
}

function attachSync(data, meta){
  const copy = mergeData(data);
  const cleanMeta = normalizeMeta('data', meta, copy);
  copy.updatedAt = cleanMeta.updatedAt || copy.updatedAt || null;
  copy.sync = Object.assign({}, clone(copy.sync || {}), cleanMeta, {
    revision:Number(cleanMeta.revision || 0),
    updatedAt:cleanMeta.updatedAt || copy.updatedAt || null
  });
  return copy;
}

async function repairReplicas(key, value, replicas, sourceName){
  if(value == null) return;
  await Promise.all((replicas || []).filter((backend) => backend.name !== sourceName).map((backend) => backend.setJSON(key, value).catch(() => {})));
}

async function readReplicatedKey(key){
  const replicas = await getReplicaBackends();
  for(const backend of replicas){
    try {
      const value = await backend.get(key);
      if(value != null){
        if(backend !== memoryBackend){
          await memoryBackend.setJSON(key, value).catch(() => {});
        }
        const repairTargets = replicas.filter((candidate) => candidate.persistent && candidate.name !== backend.name);
        if(repairTargets.length){
          repairReplicas(key, value, repairTargets, backend.name).catch(() => {});
        }
        return { value, source:backend.name };
      }
    } catch (error) {
      // try next backend
    }
  }
  return { value:null, source:'default' };
}

async function trimSnapshotPrefix(backend, prefix, maxCount = MAX_BLOB_SNAPSHOTS){
  if(!backend || typeof backend.list !== 'function' || typeof backend.delete !== 'function') return;
  try {
    const keys = await backend.list(prefix);
    await Promise.all((keys || []).slice(maxCount).map((key) => backend.delete(key).catch(() => {})));
  } catch (error) {
    // ignore snapshot trim failures
  }
}

async function writeSnapshots(kind, meta, value){
  const snapshots = await getSnapshotBackends();
  if(!snapshots.length) return { targets:[], errors:[] };
  const key = `${kind}/${String(meta.updatedAt || nowIso()).replace(/[:.]/g, '-')}-r${meta.revision || 0}.json`;
  const targets = [];
  const errors = [];
  for(const backend of snapshots){
    try {
      await backend.setJSON(key, value);
      targets.push(backend.name);
      trimSnapshotPrefix(backend, `${kind}/`).catch(() => {});
    } catch (error) {
      errors.push(`${backend.name}: ${error.message || 'snapshot error'}`);
    }
  }
  return { targets, errors };
}

async function writeReplicatedBundle(kind, value, meta){
  return await withWriteLock(async () => {
    const replicas = await getReplicaBackends();
    const writeTargets = [];
    const writeErrors = [];
    const currentKey = `${kind}/current`;
    const metaKey = `${kind}/meta`;

    for(const backend of replicas){
      try {
        await backend.setJSON(currentKey, value);
        await backend.setJSON(metaKey, meta);
        writeTargets.push(backend.name);
      } catch (error) {
        writeErrors.push(`${backend.name}: ${error.message || 'error'}`);
      }
    }

    if(!writeTargets.length){
      throw new Error(writeErrors[0] || 'No fue posible guardar en ningún respaldo');
    }

    const snapshotResult = await writeSnapshots(kind, meta, value);
    return {
      writeTargets,
      writeErrors,
      snapshotTargets:snapshotResult.targets,
      snapshotErrors:snapshotResult.errors
    };
  });
}

async function readBundle(kind, defaultsFactory, normalizer){
  const metaResult = await readReplicatedKey(`${kind}/meta`);
  const dataResult = await readReplicatedKey(`${kind}/current`);
  const baseValue = dataResult.value == null ? defaultsFactory() : normalizer(dataResult.value);
  const meta = normalizeMeta(kind, metaResult.value, baseValue);
  return {
    value: kind === 'data' ? attachSync(baseValue, meta) : baseValue,
    meta,
    source: dataResult.source !== 'default' ? dataResult.source : metaResult.source
  };
}

function itemKeyProduct(item){
  return String(item && (item.id || `${item.name || ''}|${item.brand || ''}|${item.memory || ''}`));
}

function itemKeyTestimonial(item){
  return String(item && (item.id || `${item.name || ''}|${item.title || ''}`));
}

function itemKeyInquiry(item){
  return String(item && (item.id || `${item.date || ''}|${item.message || ''}`));
}

function mergeArrayByIdentity(currentList, incomingList, getKey){
  const current = Array.isArray(currentList) ? currentList : [];
  const incoming = Array.isArray(incomingList) ? incomingList : [];
  const result = [];
  const used = new Set();
  incoming.forEach((item) => {
    const key = getKey(item);
    if(!key || used.has(key)) return;
    used.add(key);
    result.push(clone(item));
  });
  current.forEach((item) => {
    const key = getKey(item);
    if(!key || used.has(key)) return;
    used.add(key);
    result.push(clone(item));
  });
  return result;
}

function mergeIncomingWithCurrent(current, incoming, options = {}){
  const base = mergeData(current);
  const next = mergeData(incoming);
  const staleClient = Number(options.clientRevision || 0) < Number((base.sync && base.sync.revision) || 0);

  next.analytics = mergeAnalytics(base.analytics || next.analytics || {});
  next.inquiries = mergeArrayByIdentity(base.inquiries || [], next.inquiries || [], itemKeyInquiry);
  next.categories = Array.from(new Set([...(next.categories || []), ...(base.categories || [])]));

  if(staleClient){
    next.products = mergeArrayByIdentity(base.products || [], next.products || [], itemKeyProduct);
    next.testimonials = mergeArrayByIdentity(base.testimonials || [], next.testimonials || [], itemKeyTestimonial);
  }

  next.sync = Object.assign({}, clone(base.sync || {}), clone(next.sync || {}));
  next.updatedAt = base.updatedAt || next.updatedAt || null;
  return next;
}

async function getData(){
  return await readBundle('data', defaultData, mergeData);
}

async function getAnalytics(){
  return await readBundle('analytics', defaultAnalytics, mergeAnalytics);
}

async function saveData(data, options = {}){
  const current = await getData();
  const staleClient = Number(options.clientRevision || 0) < Number(current.meta.revision || 0);
  const merged = mergeIncomingWithCurrent(current.value, data, options);
  const meta = normalizeMeta('data', {
    revision:Number(current.meta.revision || 0) + 1,
    updatedAt:nowIso(),
    reason:options.reason || 'update',
    clientRevision:Number(options.clientRevision || 0),
    source:'server',
    staleClient,
    conflictResolved:staleClient
  }, merged);
  const finalData = attachSync(merged, meta);
  const result = await writeReplicatedBundle('data', finalData, meta);
  meta.writeTargets = result.writeTargets.slice();
  meta.snapshotTargets = result.snapshotTargets.slice();
  return {
    data:finalData,
    meta,
    writeTargets:result.writeTargets,
    writeErrors:result.writeErrors,
    snapshotTargets:result.snapshotTargets,
    snapshotErrors:result.snapshotErrors,
    conflictResolved:staleClient
  };
}

async function saveAnalytics(data, options = {}){
  const current = await getAnalytics();
  const merged = mergeAnalytics(data || current.value || {});
  const meta = normalizeMeta('analytics', {
    revision:Number(current.meta.revision || 0) + 1,
    updatedAt:nowIso(),
    reason:options.reason || 'analytics',
    source:'server'
  }, merged);
  const result = await writeReplicatedBundle('analytics', merged, meta);
  meta.writeTargets = result.writeTargets.slice();
  meta.snapshotTargets = result.snapshotTargets.slice();
  return {
    analytics:merged,
    meta,
    writeTargets:result.writeTargets,
    writeErrors:result.writeErrors,
    snapshotTargets:result.snapshotTargets,
    snapshotErrors:result.snapshotErrors
  };
}

function parseRequest(event){
  const method = String(event.httpMethod || event.method || 'GET').toUpperCase();
  let body = {};
  if(method !== 'GET' && method !== 'HEAD' && event.body){
    try {
      body = JSON.parse(event.body || '{}');
    } catch (error) {
      throw new Error('JSON inválido en la solicitud');
    }
  } else if(event.queryStringParameters){
    body.action = event.queryStringParameters.action;
    if(event.queryStringParameters.payload){
      try {
        body.payload = JSON.parse(event.queryStringParameters.payload);
      } catch (error) {
        body.payload = {};
      }
    }
  }
  return {
    method,
    action: body.action || (method === 'GET' ? 'health' : 'getData'),
    payload: body.payload || {}
  };
}

function json(body, statusCode = 200, extraHeaders = {}){
  return {
    statusCode,
    headers:Object.assign({
      'content-type':'application/json; charset=utf-8',
      'cache-control':'no-store',
      'access-control-allow-origin':'*',
      'access-control-allow-methods':'GET,POST,OPTIONS',
      'access-control-allow-headers':'content-type'
    }, extraHeaders),
    body: JSON.stringify(body)
  };
}

async function buildHealth(){
  const storage = await getStorageSummary();
  const dataMeta = await getData().then((result) => result.meta).catch(() => defaultMeta('data'));
  return {
    ok:true,
    mode:storage.mode,
    replicas:storage.replicas,
    persistentReplicas:storage.persistentReplicas,
    snapshotTargets:storage.snapshotTargets,
    consistency:storage.consistency,
    realtimeStrategy:'strong-meta-polling',
    currentRevision:Number(dataMeta.revision || 0),
    updatedAt:dataMeta.updatedAt || null,
    now: nowIso()
  };
}

async function handler(event = {}){
  if(String(event.httpMethod || event.method || '').toUpperCase() === 'OPTIONS'){
    return json({ ok:true });
  }

  try {
    const request = parseRequest(event);
    const action = request.action;
    const payload = request.payload || {};

    if(action === 'health'){
      return json(await buildHealth());
    }

    if(action === 'getMeta' || action === 'getVersion'){
      const result = await getData();
      return json({ ok:true, meta:result.meta, storage:{ source:result.source } });
    }

    if(action === 'getData'){
      const dataResult = await getData();
      const analyticsResult = await getAnalytics();
      const data = attachSync(dataResult.value, dataResult.meta);
      data.analytics = analyticsResult.value;
      return json({
        ok:true,
        data,
        meta:dataResult.meta,
        storage:{
          data:dataResult.source,
          analytics:analyticsResult.source,
          consistency:(await getStorageSummary()).consistency
        }
      });
    }

    if(action === 'saveData'){
      const analyticsResult = await getAnalytics();
      const incoming = mergeIncomingWithCurrent((await getData()).value, payload.data || {}, { clientRevision:payload.clientRevision || 0 });
      incoming.analytics = analyticsResult.value;
      const saved = await saveData(incoming, { reason:payload.reason || 'update', clientRevision:payload.clientRevision || 0 });
      return json({
        ok:true,
        data:saved.data,
        meta:saved.meta,
        conflictResolved:saved.conflictResolved,
        storage:{
          writeTargets:saved.writeTargets,
          writeErrors:saved.writeErrors,
          snapshotTargets:saved.snapshotTargets,
          snapshotErrors:saved.snapshotErrors
        }
      });
    }

    if(action === 'logVisit'){
      const analyticsState = await getAnalytics();
      const analytics = analyticsState.value;
      const dk = dayKey();
      analytics.dailyVisits[dk] = (analytics.dailyVisits[dk] || 0) + 1;
      const saved = await saveAnalytics(analytics, { reason:'logVisit' });
      return json({ ok:true, meta:saved.meta, storage:{ writeTargets:saved.writeTargets, writeErrors:saved.writeErrors } });
    }

    if(action === 'logSearch'){
      const analyticsState = await getAnalytics();
      const analytics = analyticsState.value;
      const dk = dayKey();
      const term = String(payload.term || '').trim().toLowerCase().slice(0, 120);
      if(term){
        analytics.dailySearches[dk] = (analytics.dailySearches[dk] || 0) + 1;
        analytics.topSearches[term] = (analytics.topSearches[term] || 0) + 1;
      }
      const saved = await saveAnalytics(analytics, { reason:'logSearch' });
      return json({ ok:true, meta:saved.meta, storage:{ writeTargets:saved.writeTargets, writeErrors:saved.writeErrors } });
    }

    if(action === 'logChat'){
      const analyticsState = await getAnalytics();
      const analytics = analyticsState.value;
      const text = String(payload.message || '').trim().slice(0, 2000);
      if(text){
        analytics.chatLogs.unshift({ id:uid(), message:text, date:nowIso() });
        analytics.chatLogs = analytics.chatLogs.slice(0, 400);
        tokenise(text).forEach((w) => { analytics.chatInterests[w] = (analytics.chatInterests[w] || 0) + 1; });
      }
      const saved = await saveAnalytics(analytics, { reason:'logChat' });
      return json({ ok:true, meta:saved.meta, storage:{ writeTargets:saved.writeTargets, writeErrors:saved.writeErrors } });
    }

    return json({ ok:false, error:'Acción no soportada' }, 400);
  } catch (error) {
    return json({ ok:false, error:error.message || 'Error interno' }, 500);
  }
}

module.exports = {
  handler,
  defaultData,
  mergeData,
  defaultAnalytics,
  mergeAnalytics,
  getData,
  getAnalytics,
  saveData,
  saveAnalytics,
  buildHealth,
  mergeIncomingWithCurrent,
  attachSync
};
