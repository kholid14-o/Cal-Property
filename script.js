const $ = id => document.getElementById(id);
const fmt = n => 'Rp' + Math.round(Math.abs(n)).toLocaleString('id-ID');
const fmtSigned = n => (n < 0 ? '- Rp' : '+ Rp') + Math.round(Math.abs(n)).toLocaleString('id-ID');
const fmtNum = n => Math.round(n).toLocaleString('id-ID');
const parseNum = s => { s = (s || '').replace(/[^\d,]/g, ''); if (!s) return 0; if (s.includes(',')) return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0; return parseInt(s.replace(/\./g, ''), 10) || 0 };
const pctFmt = n => n.toLocaleString('id-ID', { maximumFractionDigits: 2 }); // tampilan label/WA mengikuti angka: 2,5 tetap 2,5

const DEFAULTS = { luas:'', hargaM2:'', njop:'', targetNet:'', feePct:'', pphPct:'', pbb:'', npopWar:'', jasaWar:'', skw:'', npopJb:'', ajbPct:'', ajbRp:'', biayaLain:'', bphtbPct:'', bphtbTest:'' };
const LS_STATE = 'kalk-properti:v3:state', LS_SCN = 'kalk-properti:v3:scenarios';
let jalur = 'beres', warisDitanggung = true, ajbMode = 'pct', bearer = 'buyer', activeTab = 'agen', C = {}, saveTimer = null;

function formatInput(el){
  // Persentase: MANUAL — yang diketik persis itu yang tampil (koma tidak ditambah/dihapus otomatis)
  if(el.dataset.fmt==='pct'){
    el.value = el.value.replace(/\./g,',').replace(/[^\d,]/g,'').replace(/(,.*),/g,'$1');
    return;
  }
  const v=parseNum(el.value); el.value = v?fmtNum(v):'0';
}

function collectState(){ const s={jalur,warisDitanggung,ajbMode,bearer}; Object.keys(DEFAULTS).forEach(k=>s[k]=$(k).value); return s; }
function applyState(s){
  if(!s) return;
  Object.keys(DEFAULTS).forEach(k=>{ if(s[k]!=null) $(k).value=s[k] });
  jalur = s.jalur==='waris' ? 'waris' : 'beres';
  warisDitanggung = s.warisDitanggung!==false;
  ajbMode = s.ajbMode==='rp' ? 'rp':'pct';
  bearer = ['buyer','vendor','split'].includes(s.bearer) ? s.bearer : 'buyer';
  syncJalurUI(); syncAjbUI(); syncBearerUI(); syncWarisToggle();
}
function syncWarisToggle(){
  $('tglTurunWaris').classList.toggle('on',warisDitanggung);
  $('tglDesc').textContent = warisDitanggung ? 'Aktif: biaya pra-AJB dipotong dari harga deal sebelum net dan margin dihitung.' : 'Nonaktif: net vendor dan margin tidak dipotong biaya pra-AJB.';
}
function syncJalurUI(){
  document.querySelectorAll('#jalurMode button').forEach((b,i)=>b.classList.toggle('active',(i===0)===(jalur==='waris')));
  const info=$('jalurInfo');
  if(jalur==='beres'){
    info.className='jalurinfo beres';
    info.innerHTML='<b>✓ Legalitas beres — tinggal AJB</b>Sertifikat sudah atas nama vendor, PBB lunas, tidak ada waris/pra-AJB. Hitungan hanya: harga deal, PPh penjual, fee agen, BPHTB + AJB/PPAT + PNBP buyer. Card 3 dinonaktifkan otomatis.';
    $('cardWaris').classList.add('dim'); $('warisFields').style.display='none'; $('warisToggleRow').style.display='none';
  } else {
    info.className='jalurinfo waris';
    info.innerHTML='<b>Turun waris dulu, baru AJB</b>Biaya pra-AJB (BPHTB waris, PNBP, jasa notaris turun waris, SKW/cek, tunggakan PBB) dihitung di Card 3 — bisa ditanggung vendor (default) atau tidak dipotong.';
    $('cardWaris').classList.remove('dim'); $('warisFields').style.display=''; $('warisToggleRow').style.display='';
  }
}
function syncAjbUI(){
  document.querySelectorAll('#ajbMode button').forEach((b,i)=>b.classList.toggle('active',(i===0)===(ajbMode==='pct')));
  $('ajbPctWrap').hidden = ajbMode!=='pct'; $('ajbRpWrap').hidden = ajbMode!=='rp';
}
function syncBearerUI(){
  document.querySelectorAll('#ajbBearer button').forEach(b=>b.classList.toggle('active',b.textContent.toLowerCase().includes(bearer==='split'?'bagi':bearer)));
  $('bearerHint').textContent =
    bearer==='buyer' ? 'Penuh di buyer: masuk modal all-in buyer, net vendor tidak terpotong.' :
    bearer==='vendor' ? 'Penuh di vendor: dipotong dari penerimaan vendor, tidak masuk all-in buyer.' :
    'Dibagi 50:50 — separuh dipotong dari vendor, separuh masuk all-in buyer.';
}
function saveNow(){ try{ localStorage.setItem(LS_STATE,JSON.stringify(collectState())); $('autosaveNote').textContent='Tersimpan otomatis • '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}); return true }catch(e){ $('autosaveNote').textContent='Penyimpanan otomatis tidak tersedia'; return false } }
function autosave(){ clearTimeout(saveTimer); saveTimer=setTimeout(saveNow,150) }
window.addEventListener('beforeunload',saveNow);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') saveNow() });
function loadScenarios(){ try{return JSON.parse(localStorage.getItem(LS_SCN))||[]}catch(e){return[]} }
function storeScenarios(l){ try{localStorage.setItem(LS_SCN,JSON.stringify(l))}catch(e){} }
function saveScenario(){
  const name=$('scnName').value.trim()||('Skenario '+(loadScenarios().length+1));
  hitung(); const list=loadScenarios();
  list.unshift({id:Date.now(),name,when:new Date().toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),jalur,state:collectState(),snap:{gross:C.gross,net:C.netVendor,allIn:C.allIn,margin:C.margin}});
  storeScenarios(list.slice(0,30)); $('scnName').value=''; renderScenarios(); toast('Skenario “'+name+'” tersimpan');
}
function loadScenario(id){ const sc=loadScenarios().find(x=>x.id===id); if(!sc)return; applyState(sc.state); hitung(); autosave(); toast('Skenario “'+sc.name+'” dimuat'); }
function deleteScenario(id){ storeScenarios(loadScenarios().filter(x=>x.id!==id)); renderScenarios(); toast('Skenario dihapus'); }
function renderScenarios(){
  const list=loadScenarios(),wrap=$('scnList');
  if(!list.length){ wrap.innerHTML='<p class="empty">Belum ada skenario tersimpan.</p>'; return }
  wrap.innerHTML=list.map(sc=>`<div class="scn"><div class="info"><p class="name">${sc.name.replace(/</g,'&lt;')}</p><p class="meta">${sc.when} • ${sc.jalur==='waris'?'Turun Waris':'Legalitas Beres'} • Gross ${fmt(sc.snap.gross)} • Net ${fmt(sc.snap.net)} • All-in ${fmt(sc.snap.allIn)}</p></div><button class="iconbtn" onclick="loadScenario(${sc.id})" title="Muat" aria-label="Muat skenario"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg></button><button class="iconbtn danger" onclick="deleteScenario(${sc.id})" title="Hapus" aria-label="Hapus skenario"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1-2 2h4a2 2 0 0 1 2 2"/></svg></button></div>`).join('');
}

document.querySelectorAll('.numin,.money').forEach(el=>{
  el.addEventListener('input',()=>{ el._pctDone=false; formatInput(el); hitung(); autosave() });
  el.addEventListener('focus',()=>el.select());
  el.addEventListener('blur',()=>{ el._pctDone=true; formatInput(el); hitung(); autosave() });
});
$('hargaSlider').addEventListener('input',e=>{ $('hargaM2').value=fmtNum(+e.target.value); hitung(); autosave() });
$('scnName').addEventListener('keydown',e=>{ if(e.key==='Enter') saveScenario() });
function syncSlider(){ const v=parseNum($('hargaM2').value),s=$('hargaSlider'); const c=Math.min(+s.max,Math.max(+s.min,v)); s.value=c; s.style.setProperty('--fill',((c-s.min)/(s.max-s.min)*100)+'%'); }
function setJalur(m,btn){ jalur=m; syncJalurUI(); hitung(); autosave(); toast(m==='beres'?'Jalur Legalitas Beres: biaya waris/PBB dimatikan':'Jalur Turun Waris: biaya pra-AJB dihitung'); }
function toggleWaris(){ warisDitanggung=!warisDitanggung; syncWarisToggle(); hitung(); autosave(); }
function setAjbMode(m){ ajbMode=m; syncAjbUI(); hitung(); autosave(); }
function setBearer(b){ bearer=b; syncBearerUI(); hitung(); autosave(); }
function navKe(t,btn){ document.querySelectorAll('.bottomnav button').forEach(b=>b.classList.remove('active')); if(btn)btn.classList.add('active'); if(t==='home')window.scrollTo({top:0,behavior:'smooth'}); else if(t==='input'){const el=document.querySelector('aside.side'); if(el)el.scrollIntoView({behavior:'smooth'})} else if(t==='laporan'){const el=document.querySelector('.kpis'); if(el)el.scrollIntoView({behavior:'smooth'})} else if(t==='wa')copyWA(); }
function showTab(t,btn){ activeTab=t; document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); ['agen','vendor','buyer','ppat'].forEach(x=>$('tab-'+x).hidden=x!==t); }
function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),2400) }
function row(label,val,opts={}){ const neg=val<0, txt=opts.signed?fmtSigned(val):(neg?'- '+fmt(val):fmt(val)); const cls=opts.green&&val>=0?'pos':(neg&&opts.redNeg?'bad':''); return `<div class="row ${opts.strong?'strong':''}"><span class="lab">${label}${opts.sub?`<small>${opts.sub}</small>`:''}</span><span class="num ${cls}">${txt}</span></div>`; }

function hitung(){
  syncSlider();
  const luas=parseNum($('luas').value), hargaM2=parseNum($('hargaM2').value), njopM2=parseNum($('njop').value);
  const targetNet=parseNum($('targetNet').value), feePct=parseNum($('feePct').value), pphPct=parseNum($('pphPct').value);
  const pbb=parseNum($('pbb').value), npopWar=parseNum($('npopWar').value), jasaWar=parseNum($('jasaWar').value), skw=parseNum($('skw').value);
  const npopJb=parseNum($('npopJb').value), ajbPct=parseNum($('ajbPct').value), ajbRp=parseNum($('ajbRp').value), biayaLain=parseNum($('biayaLain').value);

  const beres = jalur==='beres';
  const gross=luas*hargaM2, njopTotal=luas*njopM2;
  const fee=feePct/100*gross;
  const dasarPph=Math.max(gross,njopTotal);
  const pph=pphPct/100*dasarPph;
  const bphtbWar=beres?0:Math.max(0,0.05*(njopTotal-npopWar));
  const pnbpWar=beres?0:njopTotal/1000;
  const totalWar=beres?0:(pbb+bphtbWar+pnbpWar+jasaWar+skw);
  const warisDipotong=(beres||!warisDitanggung)?0:totalWar;

  const ajbTotal=(ajbMode==='pct'?ajbPct/100*gross:ajbRp)+biayaLain;
  const ajbVendor = bearer==='vendor'?ajbTotal : bearer==='split'?ajbTotal/2 : 0;
  const ajbBuyer  = bearer==='buyer' ?ajbTotal : bearer==='split'?ajbTotal/2 : 0;

  const margin=gross-targetNet-fee-pph-warisDipotong-ajbVendor;
  const netVendor=gross-fee-pph-warisDipotong-ajbVendor;
  // bottom price: gross*(1-fee%-pph%) approx — PPh dasar pakai gross (asumsi gross>=NJOP) + biaya tetap
  const denom=1-(feePct+pphPct)/100;
  const bottomPrice=denom>0?(targetNet+warisDipotong+ajbVendor)/denom:0;
  const bottomPerM2=luas?bottomPrice/luas:0;

  const dasarBphtb=Math.max(gross,njopTotal);
  const bpRaw=($('bphtbPct')&&$('bphtbPct').value||'').trim();
  const bphtbPct=bpRaw===''?5:parseNum(bpRaw);
  const bphtbKena=Math.max(0,dasarBphtb-npopJb);
  const bphtbBuyer=bphtbPct/100*bphtbKena;
  const pnbpBuyer=dasarBphtb/1000;
  const pnbpDipakai = pnbpBuyer; // estimasi, mengikuti dasar maks
  const allIn=gross+bphtbBuyer+ajbBuyer+pnbpBuyer;
  // kalkulator coba BPHTB: harga transaksi lain, NJOP & NPOPTKP tetap
  const bpTest=parseNum(($('bphtbTest')&&$('bphtbTest').value)||'');
  const bpTestDasar=Math.max(bpTest,njopTotal);
  const bpTestKena=Math.max(0,bpTestDasar-npopJb);
  const bpTestVal=bphtbPct/100*bpTestKena;

  C={jalur,beres,luas,hargaM2,njopM2,targetNet,feePct,pphPct,pbb,npopWar,jasaWar,skw,npopJb,ajbPct,ajbRp,biayaLain,bphtbPct,bphtbKena,bpTest,bpTestDasar,bpTestVal,bearer,ajbMode,gross,njopTotal,fee,pph,dasarPph,bphtbWar,pnbpWar,totalWar,warisDipotong,ajbTotal,ajbVendor,ajbBuyer,margin,netVendor,bottomPrice,bottomPerM2,bphtbBuyer,pnbpBuyer,dasarBphtb,allIn};

  // panel cek BPHTB pembeli
  $('bphtbDasar').textContent=fmt(dasarBphtb);
  $('bphtbNpop').textContent=fmt(npopJb);
  $('bphtbKena').textContent=fmt(bphtbKena);
  $('bphtbNilai').textContent=fmt(bphtbBuyer);
  $('bphtbTestOut').textContent=bpTest>0?(fmt(bpTestVal)+' (dasar '+fmt(bpTestDasar)+')'):'— isi harga untuk mencoba';
  if($('buyerBphtb')) $('buyerBphtb').innerHTML=
    row('Harga transaksi (NPOP)',gross)+
    row('NJOP total (luas × NJOP/m²)',njopTotal)+
    row('Dasar pengenaan (harga atau NJOP, tertinggi)',dasarBphtb,{strong:true})+
    row('NPOPTKP (pengurang)',npopJb,{sub:'Sesuai ketentuan daerah — ubah di kartu Transaksi PPAT'})+
    row('NPOP kena pajak',bphtbKena,{sub:'Dasar pengenaan − NPOPTKP, minimal Rp0'})+
    '<div class="row"><span class="lab">Tarif BPHTB<small>Dikenakan atas NPOP kena pajak</small></span><span class="num">'+pctFmt(bphtbPct)+'%</span></div>'+
    row('BPHTB terutang pembeli',bphtbBuyer,{strong:true});

  $('grossMini').textContent=fmt(gross);
  $('njopTotalMini').textContent=fmt(njopTotal);
  $('miniBphtbWar').textContent=beres?'Rp0 — jalur beres':fmt(bphtbWar);
  $('miniPnbpWar').textContent=beres?'Rp0 — jalur beres':fmt(pnbpWar);
  $('miniTotalWar').textContent=beres?'Rp0':fmt(totalWar);
  $('warisNote').textContent=beres?'Dimatikan di jalur Legalitas Beres — sertifikat sudah bersih atas nama vendor.':'BPHTB waris dan PNBP BPN dihitung otomatis dari NJOP.';

  $('kpiGross').textContent=fmt(gross);
  $('kpiGrossSub').textContent=fmtNum(luas)+' m² × '+fmt(hargaM2)+'/m²';
  const kn=$('kpiNet'); kn.textContent=fmt(netVendor); kn.className='v '+(netVendor>=targetNet?'green':'red');
  const selisih=netVendor-targetNet;
  $('kpiNetSub').innerHTML=selisih>=0?'<span class="pos" style="font-weight:600">Di atas target '+fmt(selisih)+'</span>':'<span class="bad" style="font-weight:600">Di bawah target '+fmt(Math.abs(selisih))+'</span>';
  $('kpiFeeMargin').textContent=fmt(fee+Math.max(0,margin));
  $('kpiFeeSub').textContent='Fee '+fmt(fee)+' • Margin '+fmtSigned(margin);
  $('kpiAllIn').textContent=fmt(allIn);

  const warn=$('warnMargin');
  if(margin<0){ warn.classList.add('show'); $('warnText').textContent='Sisa margin negatif ('+fmt(Math.abs(margin))+'). Harga deal belum mencukupi target bersih pemilik setelah fee agen, pajak'+(beres?'':' , dan biaya legalitas')+'. Harga minimal sekitar '+fmt(bottomPrice)+' ('+fmt(bottomPerM2)+'/m²). Sesuaikan harga, target, fee, atau asumsi biaya.'; }
  else warn.classList.remove('show');

  $('compTitle').textContent=beres?'Komposisi harga deal — Legalitas Beres':'Komposisi harga deal — Turun Waris lalu AJB';
  $('compNote').textContent=beres?'Ke mana setiap rupiah harga deal pergi. Biaya PPAT dll. yang ditanggung buyer tidak mengurangi bar ini.':'Ke mana setiap rupiah dari harga deal pergi — ini yang dijelaskan ke vendor dan buyer. *Sisa margin bagian dari net vendor.';
  const segs=[
    {nm:'Net diterima vendor',v:Math.max(0,netVendor),c:'#1a7f4b'},
    {nm:'Fee agen',v:fee,c:'#6fae8a'},
    {nm:'PPh penjual',v:pph,c:'#b9d4c2'},
  ];
  if(!beres) segs.push({nm:'Turun waris & PBB',v:warisDipotong,c:'#d9a441'});
  if(ajbVendor>0) segs.push({nm:'AJB ditanggung vendor',v:ajbVendor,c:'#3f7d5c'});
  const totSeg=segs.reduce((a,s)=>a+s.v,0)||1;
  $('compBar').innerHTML=segs.map(s=>`<div style="width:${(s.v/totSeg*100).toFixed(2)}%;background:${s.c}" title="${s.nm}: ${fmt(s.v)}"></div>`).join('');
  $('compLegend').innerHTML=segs.map(s=>`<div class="it"><span class="dot" style="background:${s.c}"></span><span class="nm">${s.nm}</span><span class="vl">${fmt(s.v)}</span></div>`).join('')
    +`<div class="it"><span class="dot" style="background:${margin>=0?'#0b8a4b':'#d92d20'}"></span><span class="nm">Sisa margin*</span><span class="vl" style="color:${margin>=0?'var(--green)':'var(--red)'}">${fmtSigned(margin)}</span></div>`
    +(ajbBuyer>0?`<div class="it"><span class="dot" style="background:#f59e0b"></span><span class="nm">AJB di buyer (di luar gross)</span><span class="vl">${fmt(ajbBuyer)}</span></div>`:'<div class="it"><span class="dot" style="background:#f59e0b"></span><span class="nm">Legalitas</span><span class="vl">'+(beres?'Beres ✓':'Waris')+'</span></div>');

  const ajbLabel=(ajbMode==='pct'?'AJB / jasa PPAT ('+pctFmt(ajbPct)+'%)':'AJB / jasa PPAT (nominal)')+(biayaLain?' + biaya lain '+fmt(biayaLain):'');
  const bearerTxt=bearer==='buyer'?'ditanggung buyer':bearer==='vendor'?'ditanggung vendor':'dibagi 50:50 vendor:buyer';

  $('agenRows').innerHTML=
    row('Jalur transaksi',beres?1:0,{strong:true,sub:beres?'Legalitas beres — langsung AJB di PPAT':'Turun waris pra-AJB, lalu AJB'}) .replace(fmt(beres?1:0), beres?'Legalitas Beres ✓':'Turun Waris')+
    row('Harga deal (gross)',gross,{strong:true})+
    row('Target net vendor',targetNet,{sub:'Target bersih yang ingin diterima vendor'})+
    row('Fee agen ('+pctFmt(feePct)+'%)',fee)+
    row('PPh final penjual ('+pctFmt(pphPct)+'%)',pph,{sub:'Dasar '+fmt(dasarPph)+' (maks. harga deal vs NJOP)'})+
    (beres?'':row('Total biaya turun waris & PBB',warisDipotong,{sub:warisDitanggung?'Ditanggung dari margin / vendor':'Tidak dipotong dari vendor — total biaya tetap '+fmt(totalWar)}))+
    row(ajbLabel+' — '+bearerTxt,ajbTotal,{sub:'Porsi vendor '+fmt(ajbVendor)+' • porsi buyer '+fmt(ajbBuyer)})+
    row('Sisa margin / profit agen',margin,{strong:true,green:true,signed:true,redNeg:true})+
    row('Net diterima vendor (aktual)',netVendor,{green:true});
  const am=$('agenMargin'); am.textContent=fmtSigned(margin); am.style.color=margin>=0?'var(--green)':'var(--red)';
  $('agenMarginNote').innerHTML=margin>=0?'<span style="font-weight:600">Aman — target bersih tercapai.</span>':'<span style="font-weight:600;color:var(--red)">Defisit — sesuaikan harga/target/fee.</span>';
  $('agenBottom').textContent=fmt(bottomPrice);
  $('agenBottomSub').textContent=fmt(bottomPerM2)+' per m² — harga aman minimal agar target net tercapai.';
  $('agenWarisBox').style.display=beres?'none':'';
  if(!beres){ $('agenWarisTitle').textContent='Rincian biaya turun waris & PBB';
    $('agenWarisDetail').innerHTML=row('Tunggakan PBB + denda',pbb)+row('BPHTB waris (5% dari NJOP − NPOPTKP waris)',bphtbWar)+row('PNBP balik nama waris (NJOP ÷ 1.000)',pnbpWar)+row('Jasa notaris / PPAT turun waris',jasaWar)+row('SKW, cek sertifikat & administrasi',skw)+row('Total biaya turun waris & PBB',totalWar,{strong:true});
  }

  $('vendorRows').innerHTML=
    row('Harga deal penjualan tanah',gross,{strong:true})+
    row('PPh final penjual ('+pctFmt(pphPct)+'%)',-pph)+
    row('Fee agen ('+pctFmt(feePct)+'%)',-fee)+
    (beres?'':row('Biaya turun waris & PBB (pra-AJB)',warisDitanggung?-totalWar:0,{sub:warisDitanggung?'BPHTB waris, PNBP, jasa notaris, tunggakan PBB':'Tidak dipotong dari penerimaan vendor'}))+
    (ajbVendor>0?row('Biaya AJB/PPAT (porsi vendor)',-ajbVendor,{sub:bearer==='split'?'50% dari total AJB':'Ditanggung vendor penuh'}):'')+
    row('Total uang bersih diterima',netVendor,{strong:true,green:true});
  $('vendorNet').textContent=fmt(netVendor);
  $('vendorNote').innerHTML=(beres?'Legalitas sudah beres — tidak ada potongan turun waris/PBB. ':(!warisDitanggung?'Biaya turun waris tidak dipotong dari vendor (ditanggung terpisah). ':''))+'Dibandingkan target bersih <b>'+fmt(targetNet)+'</b>: <b style="color:'+(selisih>=0?'var(--green)':'var(--red)')+'">'+(selisih>=0?'tercapai, lebih '+fmt(selisih):'kurang '+fmt(Math.abs(selisih)))+'</b>.';

  $('buyerRows').innerHTML=
    row('Harga tanah (harga deal)',gross,{strong:true})+
    row('BPHTB pembeli ('+pctFmt(bphtbPct)+'%)',bphtbBuyer,{sub:'Dasar '+fmt(dasarBphtb)+' − NPOPTKP '+fmt(npopJb)})+
    (bphtbKena<=0&&dasarBphtb>0?row('Info BPHTB',0,{sub:'Dasar pengenaan tidak melebihi NPOPTKP — BPHTB Rp0'}):'')+
    (ajbBuyer>0?row(ajbLabel+' (porsi buyer)',ajbBuyer,{sub:'Total AJB '+fmt(ajbTotal)+' • '+bearerTxt}):row('Biaya AJB/PPAT',0,{sub:'Ditanggung vendor penuh — tidak masuk all-in buyer'}))+
    row('PNBP balik nama BPN',pnbpBuyer,{sub:'Dasar '+fmt(dasarBphtb)+' ÷ 1.000'})+
    row('Total dana siap bayar (all-in)',allIn,{strong:true});
  $('buyerAllIn').textContent=fmt(allIn);
  $('buyerNote').textContent='Estimasi sampai SHM balik nama. Belum termasuk biaya di luar perhitungan ini bila ada. Pajak mengikuti validasi Bapenda & BPN setempat.';

  const pajakDisetor=pph+bphtbBuyer+pnbpBuyer+(beres?0:(bphtbWar+pnbpWar));
  $('ppatRows').innerHTML=
    row('Harga transaksi (nilai AJB)',gross,{strong:true,sub:'Dasar pajak: '+fmt(dasarBphtb)+' (maks. harga vs NJOP total '+fmt(njopTotal)+')'})+
    row('PPh final penjual ('+pctFmt(pphPct)+'%) — setor via PPAT',pph,{sub:'Ditanggung vendor'})+
    row('BPHTB pembeli ('+pctFmt(bphtbPct)+'%)',bphtbBuyer,{sub:'Dasar '+fmt(dasarBphtb)+' − NPOPTKP '+fmt(npopJb)+' • setor via PPAT/Bapenda'})+
    row('PNBP balik nama BPN (dasar ÷ 1.000)',pnbpBuyer)+
    (beres?'':row('BPHTB + PNBP waris (pra-AJB)',bphtbWar+pnbpWar,{sub:'Untuk balik nama waris sebelum AJB'}))+
    row(ajbLabel,ajbTotal,{sub:'Diterima PPAT/Notaris • '+bearerTxt})+
    row('Porsi AJB dari vendor',ajbVendor)+
    row('Porsi AJB dari buyer',ajbBuyer)+
    row('Uang diterima vendor saat AJB (net)',netVendor,{strong:true,green:true})+
    row('Uang disiapkan buyer saat AJB (all-in)',allIn,{strong:true});
  $('ppatTax').textContent=fmt(pajakDisetor);
  $('ppatFee').textContent=fmt(ajbTotal);
  $('ppatFeeSub').textContent=(ajbMode==='pct'?pctFmt(ajbPct)+'% dari harga deal':'Nominal tetap')+(biayaLain?' + lain '+fmt(biayaLain):'')+' • '+bearerTxt;
  $('ppatFlow').innerHTML=
    row('Buyer menyerahkan ke PPAT / rekening bersama',allIn)+
    row('Diteruskan ke vendor (net)',netVendor)+
    row('Disetor pajak & PNBP AJB (PPh + BPHTB buyer + PNBP)',pph+bphtbBuyer+pnbpBuyer)+
    (beres?row('Biaya turun waris & PBB',0):row('Biaya turun waris & PBB (dari gross vendor)',warisDipotong,{sub:'Sudah termasuk BPHTB + PNBP waris '+fmt(bphtbWar+pnbpWar)}))+
    row('Diterima PPAT (jasa AJB + biaya lain)',ajbTotal)+
    row('Fee agen (di luar AJB, dari gross)',fee);
  $('ppatNote').textContent='Catatan untuk kantor PPAT: '+ (beres?'legalitas beres, langsung AJB. ':'turun waris diselesaikan dulu sebelum AJB. ') +'PPh ditanggung vendor, BPHTB & PNBP buyer, AJB '+bearerTxt+'. Nilai pajak resmi mengikuti SSP/BPHTB terverifikasi dan PNBP BPN setempat.';
  drawChart();
}

function drawChart(){
  const svg=$('chartSvg'); if(!svg) return;
  const W=720,H=300,L=104,R=20,T=18,B=38, iw=W-L-R, ih=H-T-B;
  const fmtShrt=v=>{ const a=Math.abs(v); if(a>=1e9) return 'Rp'+(v/1e9).toLocaleString('id-ID',{maximumFractionDigits:1})+' M'; if(a>=1e6) return 'Rp'+Math.round(v/1e6).toLocaleString('id-ID')+' jt'; if(a>=1e3) return 'Rp'+Math.round(v/1e3).toLocaleString('id-ID')+' rb'; return fmt(v) };
  const xMin=50000,xMax=1000000;
  // hitung ulang seria pada grid harga/m2 (asumsi lain tetap)
  const ptsN=[],ptsA=[]; let yMax=0;
  for(let i=0;i<=20;i++){
    const hm=xMin+(xMax-xMin)*i/20, g=C.luas*hm, dasar=Math.max(g,C.njopTotal);
    const fee2=C.feePct/100*g, pph2=C.pphPct/100*dasar;
    const ajb2=(C.ajbMode==='pct'?C.ajbPct/100*g:C.ajbRp)+C.biayaLain;
    const ajbV=C.bearer==='vendor'?ajb2:C.bearer==='split'?ajb2/2:0;
    const ajbB=C.bearer==='buyer'?ajb2:C.bearer==='split'?ajb2/2:0;
    const bp2=C.bphtbPct/100*Math.max(0,dasar-C.npopJb), pn2=dasar/1000;
    const net=g-fee2-pph2-C.warisDipotong-ajbV, all=g+bp2+ajbB+pn2;
    ptsN.push([hm,net]); ptsA.push([hm,all]); yMax=Math.max(yMax,net,all,C.targetNet);
  }
  yMax*=1.08; if(yMax<=0) yMax=1;
  const X=v=>L+(v-xMin)/(xMax-xMin)*iw, Y=v=>T+ih-(v/yMax)*ih;
  const path=pts=>pts.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+' '+Y(Math.max(0,p[1])).toFixed(1)).join(' ');
  const grid=[0,0.25,0.5,0.75,1].map(f=>{ const v=yMax*0.92*f; return `<line x1="${L}" y1="${Y(v)}" x2="${W-R}" y2="${Y(v)}" stroke="#e2e6ea"/><text x="${L-8}" y="${Y(v)+4}" font-size="11" fill="#8a97a5" text-anchor="end">${fmtShrt(v)}</text>` }).join('');
  const xlab=[50000,250000,500000,750000,1000000].map((v,i)=>{ const anch=i===0?'start':i===4?'end':'middle'; const xx=i===0?L:i===4?W-R:X(v); return `<text x="${xx}" y="${H-12}" font-size="11" fill="#8a97a5" text-anchor="${anch}">${fmt(v)}/m²</text>` }).join('');
  const curX=X(Math.min(xMax,Math.max(xMin,C.hargaM2||xMin))), curYN=Y(Math.max(0,C.netVendor)), curYA=Y(Math.max(0,C.allIn));
  const tgt = C.targetNet>0 ? `<line x1="${L}" y1="${Y(Math.min(yMax,C.targetNet))}" x2="${W-R}" y2="${Y(Math.min(yMax,C.targetNet))}" stroke="#166534" stroke-dasharray="5 5"/><text x="${W-R-4}" y="${Y(Math.min(yMax,C.targetNet))-6}" font-size="11" fill="#166534" text-anchor="end">target net ${fmt(C.targetNet)}</text>` : '';
  svg.innerHTML = grid
    + `<path d="${path(ptsA)}" fill="none" stroke="#d97706" stroke-width="2"/>`
    + `<path d="${path(ptsN)}" fill="none" stroke="#1a7f4b" stroke-width="2.5"/>`
    + tgt + xlab
    + `<line x1="${curX}" y1="${T}" x2="${curX}" y2="${T+ih}" stroke="#17202b" stroke-dasharray="3 4" opacity=".55"/>`
    + `<circle cx="${curX}" cy="${curYN}" r="5" fill="#1a7f4b" stroke="#fff" stroke-width="2"/><circle cx="${curX}" cy="${curYA}" r="5" fill="#d97706" stroke="#fff" stroke-width="2"/>`
    + `<text x="${Math.min(W-R-60,Math.max(L+60,curX))}" y="${T+12}" font-size="11" fill="#17202b" text-anchor="middle">sekarang ${fmt(C.hargaM2)}/m²</text>`;
  $('lgNet').textContent=fmt(C.netVendor); $('lgAllIn').textContent=fmt(C.allIn);
  $('chartNote').textContent = C.luas<=0 ? 'Isi luas tanah untuk mengaktifkan grafik.' : 'Rentang mengikuti slider harga (Rp50.000–Rp1.000.000/m²). Pada harga sekarang: vendor '+fmt(C.netVendor)+', buyer all-in '+fmt(C.allIn)+'.';
}

function buildWA(){
  const c=C; const jalurTxt=c.beres?'LEGALITAS BERES (langsung AJB)':'TURUN WARIS PRA-AJB';
  if(activeTab==='vendor') return '*LAPORAN UNTUK VENDOR* — '+jalurTxt+'\n\n• Harga Deal: '+fmt(c.gross)+'\n• PPh Final ('+pctFmt(c.pphPct)+'%): -'+fmt(c.pph)+'\n• Fee Agen ('+pctFmt(c.feePct)+'%): -'+fmt(c.fee)+(c.beres?'\n• Turun Waris & PBB: Rp0 (legalitas beres)':'\n• Biaya Turun Waris & PBB: -'+fmt(c.warisDipotong))+(c.ajbVendor>0?'\n• Porsi AJB/PPAT: -'+fmt(c.ajbVendor):'')+'\n\n*TOTAL BERSIH DITERIMA: '+fmt(c.netVendor)+'*\n\nCatatan: estimasi awal, mengikuti validasi Bapenda & BPN.';
  if(activeTab==='buyer') return '*LAPORAN UNTUK BUYER* — '+jalurTxt+'\n\n• Harga Tanah: '+fmt(c.gross)+'\n• BPHTB Pembeli ('+pctFmt(c.bphtbPct)+'%): '+fmt(c.bphtbBuyer)+'\n• Biaya AJB/PPAT (porsi buyer): '+fmt(c.ajbBuyer)+'\n• PNBP Balik Nama BPN: '+fmt(c.pnbpBuyer)+'\n\n*TOTAL DANA SIAP BAYAR (ALL-IN): '+fmt(c.allIn)+'*\n\nCatatan: estimasi awal, mengikuti validasi resmi setempat.';
  if(activeTab==='ppat') return '*REKAPAN PPAT/NOTARIS* — '+jalurTxt+'\n\n• Nilai AJB: '+fmt(c.gross)+' (dasar pajak '+fmt(c.dasarBphtb)+')\n• PPh Penjual ('+pctFmt(c.pphPct)+'%): '+fmt(c.pph)+'\n• BPHTB Buyer ('+pctFmt(c.bphtbPct)+'%): '+fmt(c.bphtbBuyer)+'\n• PNBP Balik Nama: '+fmt(c.pnbpBuyer)+(c.beres?'':'\n• BPHTB+PNBP Waris: '+fmt(c.bphtbWar+c.pnbpWar))+'\n• Jasa AJB/PPAT: '+fmt(c.ajbTotal)+' ('+(c.bearer==='split'?'bagi dua':c.bearer)+')\n\n*Vendor terima bersih: '+fmt(c.netVendor)+'*\n*Buyer siapkan all-in: '+fmt(c.allIn)+'*\n*Pajak+PNBP disetor: '+fmt(c.pph+c.bphtbBuyer+c.pnbpBuyer+(c.beres?0:c.bphtbWar+c.pnbpWar))+'*';
  return '*RINGKASAN AGEN (INTERNAL)* — '+jalurTxt+'\n\n• Harga Deal: '+fmt(c.gross)+'\n• Target Net Vendor: '+fmt(c.targetNet)+'\n• Fee Agen: '+fmt(c.fee)+'\n• PPh: '+fmt(c.pph)+(c.beres?'\n• Turun Waris & PBB: Rp0':''+'\n• Total Turun Waris & PBB: '+fmt(c.warisDipotong))+'\n• AJB Total '+fmt(c.ajbTotal)+' (vendor '+fmt(c.ajbVendor)+' / buyer '+fmt(c.ajbBuyer)+')\n• Net Vendor: '+fmt(c.netVendor)+'\n• Sisa Margin: '+fmtSigned(c.margin)+'\n\n*Bottom Price: '+fmt(c.bottomPrice)+' ('+fmt(c.bottomPerM2)+'/m²)*\n*Modal Buyer All-in: '+fmt(c.allIn)+'*';
}
async function copyWA(){ const text=buildWA(); try{await navigator.clipboard.writeText(text)}catch(e){const t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();document.execCommand('copy');t.remove()} toast('Ringkasan tersalin — siap ditempel ke WhatsApp'); }
function cetak(){
  try{ hitung(); window.print(); }
  catch(e){ toast('Dialog cetak tidak terbuka — tekan Ctrl+P (Windows) atau Cmd+P (Mac)'); }
}
function resetDefault(){
  Object.keys(DEFAULTS).forEach(k=>$(k).value=DEFAULTS[k]);
  jalur='beres'; warisDitanggung=true; ajbMode='pct'; bearer='buyer';
  syncJalurUI(); syncWarisToggle(); syncAjbUI(); syncBearerUI();
  try{localStorage.removeItem(LS_STATE)}catch(e){}
  $('scnName').value=''; hitung(); toast('Semua isian dikosongkan — jalur Legalitas Beres');
}
(function init(){
  let saved=null; try{saved=JSON.parse(localStorage.getItem(LS_STATE))}catch(e){}
  // migrasi dari v2 bila ada
  if(!saved){ try{saved=JSON.parse(localStorage.getItem('kalk-properti:v2:state'))}catch(e){} }
  applyState(saved||{jalur:'beres',warisDitanggung:true,ajbMode:'pct',bearer:'buyer'});
  Object.keys(DEFAULTS).forEach(k=>{ if(saved&&saved[k]!=null)$(k).value=saved[k]; else if(!$(k).value)$(k).value=DEFAULTS[k] });
  document.querySelectorAll('.numin,.money').forEach(el=>{ el._pctDone=true; if(el.value)formatInput(el) });
  if(saved)$('autosaveNote').textContent='Data terakhir dipulihkan dari penyimpanan perangkat ini';
  renderScenarios(); hitung();
})();
