import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createClient} from '@supabase/supabase-js';
import {AnimatePresence,motion} from 'framer-motion';
import {Heart,ShoppingBag,Search,X,Plus,Minus} from 'lucide-react';
import './index.css';
// ===== Conexión con Supabase =====
const sb=createClient(import.meta.env.VITE_SUPABASE_URL||'http://localhost',import.meta.env.VITE_SUPABASE_ANON_KEY||'x');
// Lee una tabla y se actualiza sola con Supabase Realtime (productos, categorías, ajustes, pedidos)
function useLive(table:string,order='created_at'){
 const [rows,set]=useState<any[]>([]);
 const load=()=>sb.from(table).select('*').order(order).then(({data})=>set(data||[]));
 useEffect(()=>{load();const ch=sb.channel('rt-'+table+Math.random()).on('postgres_changes',{event:'*',schema:'public',table},load).subscribe();return()=>{sb.removeChannel(ch)}},[]);
 return [rows,load] as const}
const bs=(n:any)=>'Bs '+Number(n||0);
const pct=(p:any)=>p.old_price>p.price?Math.round(100-p.price*100/p.old_price):0;
async function upload(file:File,folder:string){const path=`${folder}/${crypto.randomUUID()}-${file.name.replace(/[^\w.]/g,'_')}`;const {error}=await sb.storage.from('cosmix').upload(path,file);if(error)throw error;return sb.storage.from('cosmix').getPublicUrl(path).data.publicUrl}

// ===== Tienda pública =====
const ls=(k:string,d:any)=>{try{return JSON.parse(localStorage.getItem(k)||'')??d}catch{return d}};
const Sheet=({onClose,children}:any)=><motion.div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-end justify-center" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={onClose}><motion.div className="glass w-full max-w-lg max-h-[90vh] overflow-auto p-5 bg-[#1d1035]/85" initial={{y:'100%'}} animate={{y:0}} exit={{y:'100%'}} transition={{type:'spring',damping:28,stiffness:260}} onClick={e=>e.stopPropagation()}>{children}</motion.div></motion.div>;
function Store(){
 const [prods]=useLive('products');const [cats]=useLive('categories','position');const [sets]=useLive('store_settings','id');
 const S=sets[0]||{name:'COSMIX',whatsapp:''};
 const [intro,setIntro]=useState(true);const [q,setQ]=useState('');const [cat,setCat]=useState('');const [sort,setSort]=useState('');const [stockOnly,setSO]=useState(false);
 const [cart,setCart]=useState<any[]>(()=>ls('cx_cart',[]));const [favs,setFavs]=useState<string[]>(()=>ls('cx_favs',[]));
 const [det,setDet]=useState<any>(null);const [panel,setPanel]=useState('');const [done,setDone]=useState<any>(null);const [toast,setToast]=useState('');
 const [opt,setOpt]=useState<any>({color:'',size:'',qty:1,img:0});const [zoom,setZoom]=useState('');
 const [f,setF]=useState({name:'',phone:'',address:'',pay:'efectivo'});const [err,setErr]=useState('');const [busy,setBusy]=useState(false);
 useEffect(()=>{localStorage.setItem('cx_cart',JSON.stringify(cart))},[cart]);
 useEffect(()=>{localStorage.setItem('cx_favs',JSON.stringify(favs))},[favs]);
 useEffect(()=>{const t=setTimeout(()=>setIntro(false),3500);return()=>clearTimeout(t)},[]);
 const say=(m:string)=>{setToast(m);setTimeout(()=>setToast(''),1800)};
 const cn=cats.find(c=>c.id===cat)?.name;
 const list=prods.filter(p=>(!cat||p.category_id===cat||(cn==='Ofertas'&&pct(p)>0)||(cn==='Novedades'&&p.tag==='NUEVO'))&&(!stockOnly||p.stock>0)&&(p.name+' '+p.description+' '+(p.tag||'')+' '+(cats.find(c=>c.id===p.category_id)?.name||'')).toLowerCase().includes(q.toLowerCase()))
  .sort((a,b)=>sort==='a'?a.price-b.price:sort==='d'?b.price-a.price:sort==='n'?+new Date(b.created_at)-+new Date(a.created_at):sort==='v'?b.sold-a.sold:0);
 const lines=cart.map(c=>({...c,p:prods.find(p=>p.id===c.id)})).filter(l=>l.p);
 const total=lines.reduce((a,l)=>a+l.p.price*l.qty,0);const count=lines.reduce((a,l)=>a+l.qty,0);
 const maxOff=Math.max(0,...prods.map(pct));
 const open=(p:any)=>{setDet(p);setOpt({color:p.colors?.[0]||'',size:'',qty:1,img:0})};
 const add=(p:any,o:any,buy=false)=>{
  if(p.stock<1)return;if(p.sizes?.length&&!o.size){say('Elige una talla');return}
  const variant=[o.color,o.size].filter(Boolean).join(' · ');const k=p.id+'|'+variant;
  setCart(c=>c.find(x=>x.k===k)?c.map(x=>x.k===k?{...x,qty:Math.min(p.stock,x.qty+o.qty)}:x):[...c,{k,id:p.id,variant,qty:Math.min(p.stock,o.qty)}]);
  setDet(null);say('Agregado al carrito 🛍');if(buy)setPanel('cart')};
 const qty=(k:string,d:number)=>setCart(c=>c.map(x=>x.k===k?{...x,qty:Math.min(prods.find(p=>p.id===x.id)?.stock||1,x.qty+d)}:x).filter(x=>x.qty>0));
 const fav=(id:string)=>setFavs(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
 const order=async()=>{setErr('');setBusy(true);
  const {data,error}=await sb.rpc('create_order',{p_name:f.name,p_phone:f.phone,p_address:f.address,p_payment:f.pay,p_items:lines.map(l=>({product_id:l.id,qty:l.qty,variant:l.variant}))});
  setBusy(false);if(error){setErr(error.message);return}
  setDone({n:data.number,total:data.total,lines,pay:f.pay,...f});setCart([]);setPanel('done')};
 const wa=()=>{const t=`Hola ${S.name} 💖 Pedido CX-${done.n}%0A`+done.lines.map((l:any)=>`• ${l.qty}x ${l.p.name}${l.variant?' ('+l.variant+')':''} - ${bs(l.p.price*l.qty)}`).join('%0A')+`%0ATotal: ${bs(done.total)}%0ACliente: ${done.name} - ${done.phone}%0AEntrega: ${done.address}%0A`+(done.pay==='qr'?'Pago: QR, te envío el comprobante.':'Pago: efectivo al recibir.');
  window.open(`https://wa.me/${String(S.whatsapp||'').replace(/\D/g,'')}?text=${t}`,'_blank')};
 const card=(p:any,i:number)=><motion.div key={p.id} layout initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{delay:Math.min(i,8)*.05}} whileTap={{scale:.97}} className="glass p-2.5 cursor-pointer" onClick={()=>open(p)}>
  <div className="relative h-32 rounded-2xl bg-gradient-to-br from-pink-300/30 to-violet-300/30 overflow-hidden flex items-center justify-center text-4xl">
   {p.image_urls?.[0]?<img src={p.image_urls[0]} loading="lazy" className="w-full h-full object-cover"/>:'🎀'}
   <span className="absolute top-1.5 left-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-pink-500">{p.stock<1?'AGOTADO':p.tag||(pct(p)?'-'+pct(p)+'%':'')}</span>
   <button className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full glass flex items-center justify-center text-pink-400" onClick={e=>{e.stopPropagation();fav(p.id)}}><Heart size={16} fill={favs.includes(p.id)?'currentColor':'none'}/></button>
  </div>
  <div className="text-[13px] font-semibold mt-2 truncate">{p.name}</div>
  <div className="text-sm font-bold">{bs(p.price)} {p.old_price>p.price&&<s className="text-xs font-normal opacity-60">{bs(p.old_price)}</s>}</div></motion.div>;
 const shown=panel==='fav'?prods.filter(p=>favs.includes(p.id)):list;
 return <div className="max-w-3xl mx-auto px-3 pb-10">
 <AnimatePresence>{intro&&<motion.div exit={{opacity:0,scale:1.1}} transition={{duration:.7}} className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#2b1745] via-[#150c2a] to-[#2a1f5c]">
  <motion.div initial={{scale:.6,opacity:0}} animate={{scale:1,opacity:1}} transition={{type:'spring',damping:12}} className="glass px-9 py-5 text-4xl font-extrabold tracking-[.4em] bg-gradient-to-r from-pink-300 to-violet-300 bg-clip-text text-transparent">{S.name}</motion.div>
  <motion.p initial={{opacity:0}} animate={{opacity:1}} transition={{delay:.5}} className="mt-4 text-sm tracking-widest text-purple-200">Beauty · Accessories · Gifts</motion.p>
  <button className="btn mt-8" onClick={()=>setIntro(false)}>Saltar introducción</button></motion.div>}</AnimatePresence>
 <header className="glass sticky top-2 z-30 mt-2 p-2.5 flex items-center gap-2">
  <b className="tracking-[.25em] text-sm bg-gradient-to-r from-pink-300 to-violet-300 bg-clip-text text-transparent">{S.name}</b>
  <div className="flex-1 relative"><Search size={16} className="absolute left-3 top-3 opacity-70"/><input className="inp pl-9 rounded-full" placeholder="¿Qué estás buscando?" value={q} onChange={e=>setQ(e.target.value)}/></div>
  <button className="btn !p-2.5 relative" onClick={()=>setPanel('fav')}><Heart size={18}/>{favs.length>0&&<i className="absolute -top-1 -right-1 not-italic text-[10px] bg-pink-500 rounded-full px-1.5">{favs.length}</i>}</button>
  <button className="btn !p-2.5 relative" onClick={()=>setPanel('cart')}><ShoppingBag size={18}/>{count>0&&<i className="absolute -top-1 -right-1 not-italic text-[10px] bg-pink-500 rounded-full px-1.5">{count}</i>}</button></header>
 <motion.section initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} className="glass my-4 p-6 bg-gradient-to-br from-pink-400/30 to-violet-400/30">
  <h1 className="text-2xl font-extrabold leading-tight">{maxOff?`Ofertas de hoy hasta -${maxOff}% ✨`:'Brilla con tu estilo ✨'}</h1><p className="text-sm text-purple-200 mt-1">Beauty · Accessories · Gifts</p></motion.section>
 <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]"><button className={'chip '+(!cat?'sel':'')} onClick={()=>setCat('')}>Todo</button>{cats.map(c=><button key={c.id} className={'chip '+(cat===c.id?'sel':'')} onClick={()=>setCat(c.id)}>{c.name}</button>)}</div>
 <div className="flex gap-2 overflow-x-auto py-2 [scrollbar-width:none]">{[['','Destacados'],['a','Precio bajo'],['d','Precio alto'],['n','Novedades'],['v','Más vendidos']].map(([k,t])=><button key={k} className={'chip '+(sort===k?'sel':'')} onClick={()=>setSort(k)}>{t}</button>)}<button className={'chip '+(stockOnly?'sel':'')} onClick={()=>setSO(!stockOnly)}>En stock</button></div>
 <h2 className="font-bold my-2">{panel==='fav'?'Tus favoritos':cn||'Productos'} <small className="opacity-60">({shown.length})</small></h2>
 {panel==='fav'&&<button className="chip mb-2" onClick={()=>setPanel('')}>← Volver a la tienda</button>}
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">{shown.map((p,i)=>card(p,i))}</div>
 {!shown.length&&<p className="text-center opacity-60 mt-8">No hay productos para mostrar</p>}
 <footer className="text-center text-xs opacity-70 mt-10">{S.info}<br/>WhatsApp {S.whatsapp&&'+'+S.whatsapp}</footer>
 <AnimatePresence>
 {det&&<Sheet key="det" onClose={()=>setDet(null)}>{(()=>{const p=prods.find(x=>x.id===det.id)||det;return <>
  <div className="h-52 rounded-2xl bg-white/10 overflow-hidden flex items-center justify-center text-7xl cursor-zoom-in" onClick={()=>p.image_urls?.[opt.img]&&setZoom(p.image_urls[opt.img])}>{p.image_urls?.[opt.img]?<img src={p.image_urls[opt.img]} className="w-full h-full object-cover"/>:'🎀'}</div>
  {p.image_urls?.length>1&&<div className="flex gap-2 mt-2">{p.image_urls.map((u:string,j:number)=><img key={j} src={u} onClick={()=>setOpt({...opt,img:j})} className={'w-14 h-14 rounded-xl object-cover border-2 '+(opt.img===j?'border-violet-300':'border-white/30')}/>)}</div>}
  <h3 className="text-lg font-bold mt-3">{p.name}</h3><div className="text-xl font-bold">{bs(p.price)} {p.old_price>p.price&&<><s className="text-sm opacity-60 font-normal">{bs(p.old_price)}</s> <span className="text-pink-300 text-sm">-{pct(p)}%</span></>}</div>
  <p className="text-sm my-2 text-purple-100">{p.description}</p>
  {p.colors?.length>0&&<><div className="text-sm font-semibold mt-2">Color: {opt.color}</div><div className="flex gap-2 flex-wrap mt-1">{p.colors.map((c:string)=><button key={c} className={'chip '+(opt.color===c?'sel':'')} onClick={()=>setOpt({...opt,color:c})}>{c}</button>)}</div></>}
  {p.sizes?.length>0&&<><div className="text-sm font-semibold mt-2">Talla {opt.size?': '+opt.size:'(elige una)'}</div><div className="flex gap-2 flex-wrap mt-1">{p.sizes.map((s:string)=><button key={s} className={'chip '+(opt.size===s?'sel':'')} onClick={()=>setOpt({...opt,size:s})}>{s}</button>)}</div></>}
  <div className="flex items-center justify-between mt-3 text-sm"><span>Cantidad</span><span className="flex items-center gap-3"><button className="btn !p-1.5" onClick={()=>setOpt({...opt,qty:Math.max(1,opt.qty-1)})}><Minus size={14}/></button>{opt.qty}<button className="btn !p-1.5" onClick={()=>setOpt({...opt,qty:Math.min(p.stock,opt.qty+1)})}><Plus size={14}/></button></span></div>
  <p className="text-xs opacity-70 mt-1">{p.stock<1?'AGOTADO':`Disponible: ${p.stock}${p.stock<=5?' · ¡quedan pocas!':''}`}</p>
  <div className="flex gap-2 mt-3 flex-wrap"><button className="btn" disabled={p.stock<1} onClick={()=>add(p,opt)}>Agregar al carrito</button><button className="btn sel" disabled={p.stock<1} onClick={()=>add(p,opt,true)}>Comprar ahora</button><button className="btn" onClick={()=>fav(p.id)}><Heart size={16} fill={favs.includes(p.id)?'currentColor':'none'}/></button></div></>})()}</Sheet>}
 {(panel==='cart'||panel==='pay')&&<Sheet key="cart" onClose={()=>setPanel('')}>
  <h3 className="text-lg font-bold mb-2">{panel==='pay'?'Finalizar compra':'Tu carrito'}</h3>
  {!lines.length?<p className="opacity-70 text-sm">Tu carrito está vacío</p>:<>
  {lines.map(l=><div key={l.k} className="flex items-center gap-2 py-2 border-b border-white/15 text-sm"><div className="flex-1"><div className="font-semibold">{l.p.name}</div><div className="text-xs opacity-70">{l.variant}</div></div>
   <button className="btn !p-1" onClick={()=>qty(l.k,-1)}><Minus size={12}/></button>{l.qty}<button className="btn !p-1" onClick={()=>qty(l.k,1)}><Plus size={12}/></button><b className="w-16 text-right">{bs(l.p.price*l.qty)}</b></div>)}
  <div className="flex justify-between font-bold my-3"><span>Total</span><span>{bs(total)}</span></div>
  {panel==='cart'?<div className="flex gap-2"><button className="btn" onClick={()=>setCart([])}>Vaciar</button><button className="btn sel flex-1" onClick={()=>setPanel('pay')}>Continuar</button></div>:<>
   <input className="inp mb-2" placeholder="Tu nombre" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/><input className="inp mb-2" type="tel" placeholder="Teléfono" value={f.phone} onChange={e=>setF({...f,phone:e.target.value})}/><input className="inp mb-2" placeholder="Dirección o punto de entrega" value={f.address} onChange={e=>setF({...f,address:e.target.value})}/>
   <div className="flex gap-2 my-2">{[['efectivo','Efectivo'],['qr','Pago por QR']].map(([k,t])=><button key={k} className={'chip '+(f.pay===k?'sel':'')} onClick={()=>setF({...f,pay:k})}>{t}</button>)}</div>
   {f.pay==='qr'&&<div className="glass p-3 text-center text-sm mb-2">{S.qr_url?<img src={S.qr_url} className="mx-auto max-h-56 rounded-xl"/>:<p className="opacity-70">La tienda aún no configuró el QR.</p>}<p className="mt-2 whitespace-pre-line">{S.pay_instructions}</p></div>}
   {err&&<p className="text-pink-300 text-sm mb-2">{err}</p>}
   <button className="btn sel w-full" disabled={busy} onClick={order}>{busy?'Enviando…':'Confirmar pedido'}</button></>}</>}</Sheet>}
 {panel==='done'&&done&&<Sheet key="done" onClose={()=>setPanel('')}><h3 className="text-lg font-bold">¡Pedido registrado! 🎉</h3><p className="text-sm my-2">Número de pedido: <b>CX-{done.n}</b><br/>Total: <b>{bs(done.total)}</b> · Pago: <b>{done.pay==='qr'?'QR':'Efectivo'}</b></p><button className="btn sel w-full" onClick={wa}>Enviar por WhatsApp</button></Sheet>}
 </AnimatePresence>
 <AnimatePresence>{zoom&&<motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4" onClick={()=>setZoom('')}><button className="absolute top-4 right-4"><X/></button><img src={zoom} className="max-h-full max-w-full rounded-2xl"/></motion.div>}</AnimatePresence>
 <AnimatePresence>{toast&&<motion.div initial={{y:-60,opacity:0}} animate={{y:0,opacity:1}} exit={{y:-60,opacity:0}} className="glass fixed top-3 left-1/2 -translate-x-1/2 z-[70] px-5 py-2 text-sm">{toast}</motion.div>}</AnimatePresence>
 <div className="flex justify-center mt-4"><a href="/admin" aria-label="Administrador" className="btn !p-2.5 opacity-60 text-xs">🔒</a></div>
 </div>}

// ===== Panel de administración (/admin) =====
const ST=['pendiente','confirmado','preparado','entregado','cancelado'];
const csv=(s:any)=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
const Field=({l,children}:any)=><label className="block mt-2"><span className="text-xs font-semibold opacity-80">{l}</span>{children}</label>;
function Admin(){
 const [ses,setSes]=useState<any>(undefined);const [ok,setOk]=useState<any>(null);const [tab,setTab]=useState('res');
 const [em,setEm]=useState('');const [pw,setPw]=useState('');const [err,setErr]=useState('');
 useEffect(()=>{sb.auth.getSession().then(({data})=>setSes(data.session));const {data:l}=sb.auth.onAuthStateChange((_e,s)=>setSes(s));return()=>l.subscription.unsubscribe()},[]);
 useEffect(()=>{setOk(null);if(ses)sb.from('profiles').select('role').eq('id',ses.user.id).single().then(({data})=>setOk(data?.role==='admin'))},[ses]);
 const login=async()=>{setErr('');const {error}=await sb.auth.signInWithPassword({email:em,password:pw});if(error)setErr('Correo o contraseña incorrectos')};
 if(ses===undefined)return <p className="p-6">Cargando…</p>;
 if(!ses)return <div className="min-h-screen flex items-center justify-center p-4"><div className="glass p-6 w-full max-w-sm"><h1 className="text-xl font-bold mb-3">Acceso administrador 🔐</h1>
  <input className="inp mb-2" type="email" placeholder="Correo" value={em} onChange={e=>setEm(e.target.value)}/><input className="inp mb-2" type="password" placeholder="Contraseña" value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={e=>e.key==='Enter'&&login()}/>
  {err&&<p className="text-pink-300 text-sm mb-2">{err}</p>}<button className="btn sel w-full" onClick={login}>Entrar</button><a href="/" className="block text-center text-xs mt-3 opacity-70">← Volver a la tienda</a></div></div>;
 if(ok===null)return <p className="p-6">Verificando…</p>;
 if(!ok)return <div className="p-6"><p>Esta cuenta no es de administrador.</p><button className="btn mt-3" onClick={()=>sb.auth.signOut()}>Salir</button></div>;
 const T=[['res','Resumen'],['pro','Productos'],['dsc','Descuentos'],['cat','Categorías'],['ped','Pedidos'],['cfg','Ajustes']];
 return <div className="max-w-3xl mx-auto p-3 pb-16"><div className="glass p-3 flex items-center gap-2"><b className="flex-1">COSMIX · Admin</b><a className="btn" href="/">Tienda</a><button className="btn" onClick={()=>sb.auth.signOut()}>Salir</button></div>
  <div className="flex gap-2 overflow-x-auto py-3 [scrollbar-width:none]">{T.map(([k,t])=><button key={k} className={'chip '+(tab===k?'sel':'')} onClick={()=>setTab(k)}>{t}</button>)}</div>
  {tab==='res'&&<Res/>}{tab==='pro'&&<Prods/>}{tab==='dsc'&&<Disc/>}{tab==='cat'&&<Cats/>}{tab==='ped'&&<Orders/>}{tab==='cfg'&&<Cfg/>}</div>}
function Res(){const [o]=useLive('orders');const [p]=useLive('products');
 const sales=o.filter(x=>x.status!=='cancelado').reduce((a,x)=>a+Number(x.total),0);
 const cards=[['Ventas',bs(sales)],['Pedidos',o.length],['Productos',p.length],['Agotados',p.filter(x=>x.stock<1).length],['Poco stock',p.filter(x=>x.stock>0&&x.stock<=5).length],['Pendientes',o.filter(x=>x.status==='pendiente').length]];
 const top=[...p].sort((a,b)=>b.sold-a.sold).slice(0,5);const mx=Math.max(1,...top.map(x=>x.sold));
 return <><div className="grid grid-cols-2 gap-2">{cards.map(([t,v])=><div key={t as string} className="glass p-3"><div className="text-xl font-bold">{v}</div><div className="text-xs opacity-70">{t}</div></div>)}</div>
 <h3 className="font-bold mt-4 mb-1">Más vendidos</h3>{top.map(x=><div key={x.id} className="text-xs my-1.5">{x.name} · {x.sold}<div className="h-2.5 rounded-full bg-gradient-to-r from-pink-400 to-violet-400" style={{width:Math.max(4,x.sold*100/mx)+'%'}}/></div>)}
 <h3 className="font-bold mt-4 mb-1">Últimos pedidos</h3>{[...o].reverse().slice(0,5).map(x=><div key={x.id} className="glass p-2 my-1 text-sm flex justify-between"><span>CX-{x.number} · {x.customer_name}</span><b>{bs(x.total)} · {x.status}</b></div>)}</>}
function Prods(){const [p,load]=useLive('products');const [cats]=useLive('categories','position');const [f,setF]=useState<any>(null);const [busy,setBusy]=useState(false);
 const edit=(x:any)=>setF({...x,colors:(x.colors||[]).join(', '),sizes:(x.sizes||[]).join(', '),old_price:x.old_price??''});
 const save=async()=>{if(!f.name||!(+f.price>=0)){alert('Pon nombre y precio');return}setBusy(true);
  const row:any={name:f.name,description:f.description||'',category_id:f.category_id||null,price:+f.price,old_price:f.old_price?+f.old_price:null,stock:Math.max(0,+f.stock||0),colors:csv(f.colors),sizes:csv(f.sizes),tag:f.tag||null,active:f.active!==false,featured:!!f.featured,image_urls:f.image_urls||[]};
  let id=f.id,old=0;if(id){old=p.find(x=>x.id===id)?.stock||0;const {error}=await sb.from('products').update(row).eq('id',id);if(error)alert(error.message)}
  else{const {data,error}=await sb.from('products').insert(row).select().single();if(error)alert(error.message);id=data?.id}
  if(id&&row.stock-old!==0)await sb.from('inventory_movements').insert({product_id:id,delta:row.stock-old,reason:f.id?'ajuste admin':'stock inicial'});
  setBusy(false);setF(null);load()};
 const photos=async(files:FileList|null)=>{if(!files)return;setBusy(true);try{const u=[];for(const fl of Array.from(files))u.push(await upload(fl,'productos'));setF((v:any)=>({...v,image_urls:[...(v.image_urls||[]),...u]}))}catch(e:any){alert(e.message)}setBusy(false)};
 const quick=async(x:any,patch:any)=>{await sb.from('products').update(patch).eq('id',x.id);if(patch.stock!==undefined)await sb.from('inventory_movements').insert({product_id:x.id,delta:patch.stock-x.stock,reason:'ajuste admin'});load()};
 if(f)return <div className="glass p-4"><button className="btn mb-2" onClick={()=>setF(null)}>← Volver</button>
  <Field l="Nombre"><input className="inp" value={f.name||''} onChange={e=>setF({...f,name:e.target.value})}/></Field>
  <Field l="Descripción"><textarea className="inp" rows={3} value={f.description||''} onChange={e=>setF({...f,description:e.target.value})}/></Field>
  <Field l="Categoría"><select className="inp" value={f.category_id||''} onChange={e=>setF({...f,category_id:e.target.value})}><option value="" className="text-black">Sin categoría</option>{cats.map(c=><option key={c.id} value={c.id} className="text-black">{c.name}</option>)}</select></Field>
  <div className="grid grid-cols-3 gap-2"><Field l="Precio (Bs)"><input className="inp" type="number" value={f.price??''} onChange={e=>setF({...f,price:e.target.value})}/></Field><Field l="Precio anterior"><input className="inp" type="number" value={f.old_price??''} onChange={e=>setF({...f,old_price:e.target.value})}/></Field><Field l="Stock"><input className="inp" type="number" value={f.stock??''} onChange={e=>setF({...f,stock:e.target.value})}/></Field></div>
  <Field l="Colores (separados por coma)"><input className="inp" value={f.colors||''} onChange={e=>setF({...f,colors:e.target.value})}/></Field>
  <Field l="Tallas (separadas por coma, solo ropa)"><input className="inp" value={f.sizes||''} onChange={e=>setF({...f,sizes:e.target.value})}/></Field>
  <Field l="Etiqueta"><select className="inp" value={f.tag||''} onChange={e=>setF({...f,tag:e.target.value})}>{['','NUEVO','OFERTA','MÁS VENDIDO'].map(t=><option key={t} value={t} className="text-black">{t||'Ninguna'}</option>)}</select></Field>
  <div className="flex gap-4 my-3 text-sm"><label><input type="checkbox" checked={f.active!==false} onChange={e=>setF({...f,active:e.target.checked})}/> Activo (visible)</label><label><input type="checkbox" checked={!!f.featured} onChange={e=>setF({...f,featured:e.target.checked})}/> Destacado</label></div>
  <Field l="Fotos (una o varias)"><input className="inp" type="file" accept="image/*" multiple onChange={e=>photos(e.target.files)}/></Field>
  <div className="flex gap-2 flex-wrap mt-2">{(f.image_urls||[]).map((u:string,i:number)=><div key={u} className="relative"><img src={u} className="w-16 h-16 rounded-xl object-cover"/><button className="absolute -top-1 -right-1 bg-pink-500 rounded-full w-5 h-5 text-xs" onClick={()=>setF({...f,image_urls:f.image_urls.filter((_:any,j:number)=>j!==i)})}>×</button></div>)}</div>
  <button className="btn sel w-full mt-4" disabled={busy} onClick={save}>{busy?'Guardando…':'Guardar producto'}</button></div>;
 return <><button className="btn sel mb-3" onClick={()=>setF({stock:0,active:true,image_urls:[]})}>+ Nuevo producto</button>
  {p.map(x=><div key={x.id} className={'glass p-3 mb-2 '+(x.active?'':'opacity-50')}><div className="flex gap-3">{x.image_urls?.[0]?<img src={x.image_urls[0]} className="w-14 h-14 rounded-xl object-cover"/>:<div className="w-14 h-14 rounded-xl bg-white/10 flex items-center justify-center">🎀</div>}
   <div className="flex-1 text-sm"><b>{x.name}</b><div className="text-xs opacity-70">{bs(x.price)}{pct(x)>0&&` (-${pct(x)}%)`} · {x.stock<1?'AGOTADO':x.stock+' uds'}{!x.active&&' · oculto'}</div></div></div>
   <div className="flex gap-2 flex-wrap mt-2 items-center text-xs">Stock<button className="btn !p-1.5" onClick={()=>quick(x,{stock:Math.max(0,x.stock-1)})}>−</button><button className="btn !p-1.5" onClick={()=>quick(x,{stock:x.stock+1})}>+</button><button className="btn !py-1.5" onClick={()=>edit(x)}>Editar</button><button className="btn !py-1.5" onClick={()=>quick(x,{active:!x.active})}>{x.active?'Ocultar':'Mostrar'}</button>
   <button className="btn !py-1.5" onClick={async()=>{if(confirm('¿Eliminar '+x.name+'?')){await sb.from('products').delete().eq('id',x.id);load()}}}>Eliminar</button></div></div>)}</>}
function Disc(){const [p,load]=useLive('products');const [cats]=useLive('categories','position');const [pc,setPc]=useState(20);const [sc,setSc]=useState('all');const [cs,setCs]=useState<string[]>([]);const [sel,setSel]=useState<string[]>([]);
 const tg=p.filter(x=>sc==='all'||(sc==='cat'&&cs.includes(x.category_id))||(sc==='sel'&&sel.includes(x.id)));
 const tog=(a:string[],set:any,v:string)=>set(a.includes(v)?a.filter(x=>x!==v):[...a,v]);
 const apply=async()=>{if(!tg.length||!(pc>=1&&pc<=95)){alert('Elige productos y un % entre 1 y 95');return}await Promise.all(tg.map(x=>{const b=Number(x.old_price||x.price);return sb.from('products').update({old_price:b,price:Math.max(1,Math.round(b*(1-pc/100))),tag:'OFERTA'}).eq('id',x.id)}));load()};
 const quit=async()=>{if(!tg.length){alert('Elige productos');return}await Promise.all(tg.filter(x=>x.old_price>x.price).map(x=>sb.from('products').update({price:x.old_price,old_price:null,tag:x.tag==='OFERTA'?null:x.tag}).eq('id',x.id)));load()};
 return <><div className="flex gap-2 flex-wrap">{[10,20,30,50].map(n=><button key={n} className={'chip '+(pc===n?'sel':'')} onClick={()=>setPc(n)}>{n}%</button>)}</div>
 <input className="inp mt-2" type="number" min={1} max={95} value={pc} onChange={e=>setPc(+e.target.value)}/>
 <div className="flex gap-2 flex-wrap my-3">{[['all','Todos los productos'],['cat','Por categoría'],['sel','Elegir productos']].map(([k,t])=><button key={k} className={'chip '+(sc===k?'sel':'')} onClick={()=>setSc(k)}>{t}</button>)}</div>
 {sc==='cat'&&<div className="flex gap-2 flex-wrap mb-3">{cats.map(c=><button key={c.id} className={'chip '+(cs.includes(c.id)?'sel':'')} onClick={()=>tog(cs,setCs,c.id)}>{c.name}</button>)}</div>}
 {sc==='sel'&&<div className="mb-3"><div className="flex gap-2 mb-2"><button className="btn" onClick={()=>setSel(p.map(x=>x.id))}>Todos</button><button className="btn" onClick={()=>setSel([])}>Ninguno</button></div>{p.map(x=><label key={x.id} className="flex justify-between text-sm py-1"><span><input type="checkbox" checked={sel.includes(x.id)} onChange={()=>tog(sel,setSel,x.id)}/> {x.name}</span><span className="opacity-70">{bs(x.price)}{pct(x)>0&&` · -${pct(x)}%`}</span></label>)}</div>}
 <p className="text-xs opacity-70 mb-2">Se aplicará a {tg.length} producto(s)</p><div className="flex gap-2"><button className="btn sel" onClick={apply}>Aplicar descuento</button><button className="btn" onClick={quit}>Quitar descuento</button></div></>}
function Cats(){const [c,load]=useLive('categories','position');const [n,setN]=useState('');
 const move=async(i:number,d:number)=>{const a=c[i],b=c[i+d];if(!b)return;await sb.from('categories').update({position:b.position}).eq('id',a.id);await sb.from('categories').update({position:a.position}).eq('id',b.id);load()};
 return <>{c.map((x,i)=><div key={x.id} className="glass p-2 mb-2 flex gap-2 items-center"><input className="inp flex-1" defaultValue={x.name} onBlur={async e=>{if(e.target.value&&e.target.value!==x.name){await sb.from('categories').update({name:e.target.value}).eq('id',x.id);load()}}}/>
  <button className="btn !p-2" onClick={()=>move(i,-1)}>Subir</button><button className="btn !p-2" onClick={()=>move(i,1)}>Bajar</button><button className="btn !p-2" onClick={async()=>{if(confirm('¿Eliminar '+x.name+'?')){await sb.from('categories').delete().eq('id',x.id);load()}}}>Eliminar</button></div>)}
  <div className="flex gap-2 mt-3"><input className="inp" placeholder="Nueva categoría" value={n} onChange={e=>setN(e.target.value)}/><button className="btn sel" onClick={async()=>{if(!n.trim())return;await sb.from('categories').insert({name:n.trim(),position:(c.at(-1)?.position||0)+1});setN('');load()}}>Agregar</button></div></>}
function Orders(){const [o,load]=useLive('orders');const [open,setOpen]=useState('');const [items,setItems]=useState<any[]>([]);
 const show=async(id:string)=>{if(open===id){setOpen('');return}const {data}=await sb.from('order_items').select('*').eq('order_id',id);setItems(data||[]);setOpen(id)};
 const setSt=async(x:any,s:string)=>{if(s==='cancelado'&&x.status!=='cancelado'){const {data}=await sb.from('order_items').select('*').eq('order_id',x.id);for(const it of data||[]){if(!it.product_id)continue;const {data:pr}=await sb.from('products').select('stock,sold').eq('id',it.product_id).single();if(pr){await sb.from('products').update({stock:pr.stock+it.qty,sold:Math.max(0,pr.sold-it.qty)}).eq('id',it.product_id);await sb.from('inventory_movements').insert({product_id:it.product_id,delta:it.qty,reason:'cancelado CX-'+x.number})}}}await sb.from('orders').update({status:s}).eq('id',x.id);load()};
 return <>{[...o].reverse().map(x=><div key={x.id} className="glass p-3 mb-2 text-sm"><div className="flex justify-between" onClick={()=>show(x.id)}><b>CX-{x.number} · {x.customer_name}</b><b>{bs(x.total)}</b></div><div className="text-xs opacity-70">{x.phone} · {x.address} · {x.payment==='qr'?'QR':'Efectivo'}</div>
  {open===x.id&&<div className="my-2 text-xs">{items.map(i=><div key={i.id}>• {i.qty}x {i.name}{i.variant?` (${i.variant})`:''} — {bs(i.price*i.qty)}</div>)}</div>}
  <div className="flex gap-2 flex-wrap mt-2">{ST.map(s=><button key={s} className={'chip '+(x.status===s?'sel':'')} onClick={()=>setSt(x,s)}>{s}</button>)}</div></div>)}{!o.length&&<p className="opacity-70">Aún no hay pedidos</p>}</>}
function Cfg(){const [s,load]=useLive('store_settings','id');const [f,setF]=useState<any>(null);const x=f||s[0];
 if(!x)return <p>Cargando…</p>;const set=(k:string,v:any)=>setF({...x,[k]:v});
 const up=async(k:string,fl:File|undefined)=>{if(!fl)return;try{set(k,await upload(fl,'tienda'))}catch(e:any){alert(e.message)}};
 const save=async()=>{const {error}=await sb.from('store_settings').update({name:x.name,whatsapp:String(x.whatsapp||'').replace(/\D/g,''),pay_instructions:x.pay_instructions,info:x.info,logo_url:x.logo_url,qr_url:x.qr_url}).eq('id',1);if(error)alert(error.message);else{alert('Guardado ✅');setF(null);load()}};
 return <div className="glass p-4"><Field l="Nombre de la tienda"><input className="inp" value={x.name||''} onChange={e=>set('name',e.target.value)}/></Field><Field l="WhatsApp (con código de país, sin +)"><input className="inp" type="tel" value={x.whatsapp||''} onChange={e=>set('whatsapp',e.target.value)}/></Field>
  <Field l="Instrucciones de pago QR"><textarea className="inp" rows={3} value={x.pay_instructions||''} onChange={e=>set('pay_instructions',e.target.value)}/></Field><Field l="Información de la tienda (pie de página)"><textarea className="inp" rows={2} value={x.info||''} onChange={e=>set('info',e.target.value)}/></Field>
  <Field l="Imagen del QR"><input className="inp" type="file" accept="image/*" onChange={e=>up('qr_url',e.target.files?.[0])}/></Field>{x.qr_url&&<img src={x.qr_url} className="h-24 mt-2 rounded-xl"/>}
  <Field l="Logotipo"><input className="inp" type="file" accept="image/*" onChange={e=>up('logo_url',e.target.files?.[0])}/></Field>{x.logo_url&&<img src={x.logo_url} className="h-16 mt-2 rounded-xl"/>}
  <button className="btn sel w-full mt-4" onClick={save}>Guardar ajustes</button></div>}

createRoot(document.getElementById('root')!).render(location.pathname.startsWith('/admin')?<Admin/>:<Store/>);
