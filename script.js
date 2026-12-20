const $ = id => document.getElementById(id);
        const fmt = n => 'Rp' + Math.round(Math.abs(n)).toLocaleString('id-ID');
        const fmtSigned = n => (n < 0 ? '- Rp' : '+ Rp') + Math.round(Math.abs(n)).toLocaleString('id-ID');
        const fmtNum = n => Math.round(n).toLocaleString('id-ID');
        const parseNum = s => { s = (s || '').replace(/[^\d,]/g, ''); if (!s) return 0; if (s.includes(',')) return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0; return parseInt(s.replace(/\./g, ''), 10) || 0 };
        const pctFmt = n => n.toLocaleString('id-ID', { maximumFractionDigits: 2 });

        const DEFAULTS = { luas: '', hargaM2: '', njop: '', targetNet: '', feePct: '', pphPct: '', pbb: '', npopWar: '', jasaWar: '', skw: '', npopJb: '', ajbPct: '', ajbRp: '' };
        const LS_STATE = 'kalk-properti:v2:state', LS_SCN = 'kalk-properti:v2:scenarios';
        let warisDitanggung = true, ajbMode = 'pct', activeTab = 'agen', C = {}, saveTimer = null;

        function formatInput(el) { const v = parseNum(el.value); el.value = el.dataset.fmt === 'pct' ? pctFmt(v) : (v ? fmtNum(v) : '0') }


        function collectState() {
            const s = { warisDitanggung, ajbMode };
            Object.keys(DEFAULTS).forEach(k => s[k] = $(k).value);
            return s;
        }
        function applyState(s) {
            if (!s) return;
            Object.keys(DEFAULTS).forEach(k => { if (s[k] != null) $(k).value = s[k] });
            warisDitanggung = s.warisDitanggung !== false;
            $('tglTurunWaris').classList.toggle('on', warisDitanggung);
            $('tglDesc').textContent = warisDitanggung ? 'Aktif: biaya pra-AJB dipotong dari harga deal sebelum net dan margin dihitung.' : 'Nonaktif: net vendor dan margin tidak dipotong biaya pra-AJB.';
            ajbMode = s.ajbMode === 'rp' ? 'rp' : 'pct';
            document.querySelectorAll('#ajbMode button').forEach((b, i) => b.classList.toggle('active', (i === 0) === (ajbMode === 'pct')));
            $('ajbPctWrap').hidden = ajbMode !== 'pct'; $('ajbRpWrap').hidden = ajbMode !== 'rp';
        }
        function saveNow() {
            try {
                localStorage.setItem(LS_STATE, JSON.stringify(collectState()));
                $('autosaveNote').textContent = 'Tersimpan otomatis di perangkat ini • ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                return true;
            } catch (e) { $('autosaveNote').textContent = 'Penyimpanan otomatis tidak tersedia di browser ini'; return false }
        }
        function autosave() {
            clearTimeout(saveTimer);
            saveTimer = setTimeout(saveNow, 150);
        }

        window.addEventListener('beforeunload', saveNow);
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow() });
        function loadScenarios() { try { return JSON.parse(localStorage.getItem(LS_SCN)) || [] } catch (e) { return [] } }
        function storeScenarios(list) { try { localStorage.setItem(LS_SCN, JSON.stringify(list)) } catch (e) { } }
        function saveScenario() {
            const name = $('scnName').value.trim() || ('Skenario ' + (loadScenarios().length + 1));
            hitung();
            const list = loadScenarios();
            list.unshift({ id: Date.now(), name, when: new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), state: collectState(), snap: { gross: C.gross, net: C.netVendor, allIn: C.allIn, margin: C.margin } });
            storeScenarios(list.slice(0, 30));
            $('scnName').value = '';
            renderScenarios();
            toast('Skenario “' + name + '” tersimpan');
        }
        function loadScenario(id) {
            const sc = loadScenarios().find(x => x.id === id); if (!sc) return;
            applyState(sc.state); hitung(); autosave();
            toast('Skenario “' + sc.name + '” dimuat');
        }
        function deleteScenario(id) {
            storeScenarios(loadScenarios().filter(x => x.id !== id));
            renderScenarios(); toast('Skenario dihapus');
        }
        function renderScenarios() {
            const list = loadScenarios(), wrap = $('scnList');
            if (!list.length) { wrap.innerHTML = '<p class="empty">Belum ada skenario tersimpan.</p>'; return }
            wrap.innerHTML = list.map(sc => `
    <div class="scn">
      <div class="info">
        <p class="name">${sc.name.replace(/</g, '&lt;')}</p>
        <p class="meta">${sc.when} • Gross ${fmt(sc.snap.gross)} • Net ${fmt(sc.snap.net)} • All-in ${fmt(sc.snap.allIn)}</p>
      </div>
      <button class="iconbtn" onclick="loadScenario(${sc.id})" title="Muat skenario" aria-label="Muat ${sc.name.replace(/"/g, '')}"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg></button>
      <button class="iconbtn danger" onclick="deleteScenario(${sc.id})" title="Hapus skenario" aria-label="Hapus ${sc.name.replace(/"/g, '')}"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
    </div>`).join('');
        }

        /* ---------- Interaksi ---------- */
        document.querySelectorAll('.numin,.money').forEach(el => {
            el.addEventListener('input', () => { formatInput(el); hitung(); autosave() });
            el.addEventListener('focus', () => el.select());
        });
        $('hargaSlider').addEventListener('input', e => { $('hargaM2').value = fmtNum(+e.target.value); hitung(); autosave() });
        $('scnName').addEventListener('keydown', e => { if (e.key === 'Enter') saveScenario() });
        function syncSlider() {
            const v = parseNum($('hargaM2').value), s = $('hargaSlider');
            const c = Math.min(+s.max, Math.max(+s.min, v)); s.value = c;
            s.style.setProperty('--fill', ((c - s.min) / (s.max - s.min) * 100) + '%');
        }
        function toggleWaris() {
            warisDitanggung = !warisDitanggung;
            $('tglTurunWaris').classList.toggle('on', warisDitanggung);
            $('tglDesc').textContent = warisDitanggung ? 'Aktif: biaya pra-AJB dipotong dari harga deal sebelum net dan margin dihitung.' : 'Nonaktif: net vendor dan margin tidak dipotong biaya pra-AJB.';
            hitung(); autosave();
        }
        function setAjbMode(m, btn) {
            ajbMode = m;
            document.querySelectorAll('#ajbMode button').forEach(b => b.classList.remove('active')); btn.classList.add('active');
            $('ajbPctWrap').hidden = m !== 'pct'; $('ajbRpWrap').hidden = m !== 'rp';
            hitung(); autosave();
        }
        function navKe(t, btn) {
            document.querySelectorAll('.bottomnav button').forEach(b => b.classList.remove('active'));
            if (btn) btn.classList.add('active');
            if (t === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
            else if (t === 'input') { const el = document.querySelector('aside.side'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
            else if (t === 'laporan') { const el = document.querySelector('.kpis'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
            else if (t === 'wa') copyWA();
        }
        function showTab(t, btn) {
            activeTab = t;
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active');
            ['agen', 'vendor', 'buyer'].forEach(x => $('tab-' + x).hidden = x !== t);
        }
        function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2400) }
        function row(label, val, opts = {}) {
            const neg = val < 0, txt = opts.signed ? fmtSigned(val) : (neg ? '- ' + fmt(val) : fmt(val));
            const cls = opts.green && val >= 0 ? 'pos' : (neg && opts.redNeg ? 'bad' : '');
            return `<div class="row ${opts.strong ? 'strong' : ''}"><span class="lab">${label}${opts.sub ? `<small>${opts.sub}</small>` : ''}</span><span class="num ${cls}">${txt}</span></div>`;
        }

        /* ---------- Hitung ---------- */
        function hitung() {
            syncSlider();
            const luas = parseNum($('luas').value), hargaM2 = parseNum($('hargaM2').value), njopM2 = parseNum($('njop').value);
            const targetNet = parseNum($('targetNet').value), feePct = parseNum($('feePct').value), pphPct = parseNum($('pphPct').value);
            const pbb = parseNum($('pbb').value), npopWar = parseNum($('npopWar').value), jasaWar = parseNum($('jasaWar').value), skw = parseNum($('skw').value);
            const npopJb = parseNum($('npopJb').value), ajbPct = parseNum($('ajbPct').value), ajbRp = parseNum($('ajbRp').value);

            const gross = luas * hargaM2, njopTotal = luas * njopM2;
            const fee = feePct / 100 * gross;
            const dasarPph = Math.max(gross, njopTotal);
            const pph = pphPct / 100 * dasarPph;
            const bphtbWar = Math.max(0, 0.05 * (njopTotal - npopWar));
            const pnbpWar = njopTotal / 1000;
            const totalWar = pbb + bphtbWar + pnbpWar + jasaWar + skw;
            const warisDipotong = warisDitanggung ? totalWar : 0;
            const margin = gross - targetNet - fee - pph - warisDipotong;
            const netVendor = gross - fee - pph - warisDipotong;
            const denom = 1 - (feePct + pphPct) / 100;
            const bottomPrice = denom > 0 ? (targetNet + warisDipotong) / denom : 0;
            const bottomPerM2 = luas ? bottomPrice / luas : 0;
            const bphtbBuyer = Math.max(0, 0.05 * (Math.max(gross, njopTotal) - npopJb));
            const ajbBuyer = ajbMode === 'pct' ? ajbPct / 100 * gross : ajbRp;
            const pnbpBuyer = Math.max(gross, njopTotal) / 1000;
            const allIn = gross + bphtbBuyer + ajbBuyer + pnbpBuyer;

            C = { luas, hargaM2, njopM2, targetNet, feePct, pphPct, pbb, npopWar, jasaWar, skw, npopJb, ajbPct, ajbRp, gross, njopTotal, fee, pph, dasarPph, bphtbWar, pnbpWar, totalWar, warisDipotong, margin, netVendor, bottomPrice, bottomPerM2, bphtbBuyer, ajbBuyer, pnbpBuyer, allIn };

            $('grossMini').textContent = fmt(gross);
            $('njopTotalMini').textContent = fmt(njopTotal);
            $('miniBphtbWar').textContent = fmt(bphtbWar);
            $('miniPnbpWar').textContent = fmt(pnbpWar);
            $('miniTotalWar').textContent = fmt(totalWar);

            $('kpiGross').textContent = fmt(gross);
            $('kpiGrossSub').textContent = fmtNum(luas) + ' m² × ' + fmt(hargaM2) + '/m²';
            const kn = $('kpiNet'); kn.textContent = fmt(netVendor); kn.className = 'v ' + (netVendor >= targetNet ? 'green' : 'red');
            const selisih = netVendor - targetNet;
            $('kpiNetSub').innerHTML = selisih >= 0 ? '<span class="pos" style="font-weight:600">Di atas target ' + fmt(selisih) + '</span>' : '<span class="bad" style="font-weight:600">Di bawah target ' + fmt(Math.abs(selisih)) + '</span>';
            $('kpiFeeMargin').textContent = fmt(fee + Math.max(0, margin));
            $('kpiFeeSub').textContent = 'Fee ' + fmt(fee) + ' • Margin ' + fmtSigned(margin);
            $('kpiAllIn').textContent = fmt(allIn);

            const warn = $('warnMargin');
            if (margin < 0) { warn.classList.add('show'); $('warnText').textContent = 'Sisa margin negatif (' + fmt(Math.abs(margin)) + '). Dengan asumsi saat ini, harga deal belum mencukupi untuk target bersih pemilik setelah fee agen, pajak, dan biaya legalitas. Sebagai acuan hitung saja, harga minimalnya sekitar ' + fmt(bottomPrice) + ' (' + fmt(bottomPerM2) + '/m²). Sesuaikan kembali harga, target, fee, atau asumsi biaya sesuai kesepakatan masing-masing pihak pada setiap transaksi.' }
            else warn.classList.remove('show');

            /* Bar komposisi: komponen yang menjumlah ke gross */
            const segs = [
                { nm: 'Net diterima vendor', v: Math.max(0, netVendor), c: '#1d4ed8' },
                { nm: 'Fee agen', v: fee, c: '#7c9bd6' },
                { nm: 'PPh penjual', v: pph, c: '#b7c8e4' },
                { nm: 'Turun waris & PBB', v: warisDipotong, c: '#d9a441' },
            ];
            const totSeg = segs.reduce((a, s) => a + s.v, 0) || 1;
            $('compBar').innerHTML = segs.map(s => `<div style="width:${(s.v / totSeg * 100).toFixed(2)}%;background:${s.c}" title="${s.nm}: ${fmt(s.v)}"></div>`).join('');
            $('compLegend').innerHTML = segs.map(s => `<div class="it"><span class="dot" style="background:${s.c}"></span><span class="nm">${s.nm}</span><span class="vl">${fmt(s.v)}</span></div>`).join('')
                + `<div class="it" title="Sisa margin adalah bagian dari net vendor di atas"><span class="dot" style="background:${margin >= 0 ? '#177245' : '#b42318'}"></span><span class="nm">Sisa margin*</span><span class="vl" style="color:${margin >= 0 ? 'var(--green)' : 'var(--red)'}">${fmtSigned(margin)}</span></div>`;

            /* Tab agen */
            $('agenRows').innerHTML =
                row('Harga deal (gross)', gross, { strong: true }) +
                row('Target net vendor', targetNet, { sub: 'Target bersih yang ingin diterima vendor' }) +
                row('Fee agen (' + pctFmt(feePct) + '%)', fee) +
                row('PPh final penjual (' + pctFmt(pphPct) + '%)', pph, { sub: 'Dasar ' + fmt(dasarPph) + ' (maks. harga deal vs NJOP)' }) +
                row('Total biaya turun waris & PBB', warisDipotong, { sub: warisDitanggung ? 'Ditanggung dari margin / vendor' : 'Tidak dipotong dari vendor — total biaya tetap ' + fmt(totalWar) }) +
                row('Sisa margin / profit agen', margin, { strong: true, green: true, signed: true, redNeg: true }) +
                row('Net diterima vendor (aktual)', netVendor, { green: true });
            const am = $('agenMargin'); am.textContent = fmtSigned(margin); am.style.color = margin >= 0 ? 'var(--green)' : 'var(--red)';
            $('agenMarginNote').innerHTML = margin >= 0 ? '<span style="font-weight:600">Aman — target bersih pemilik tercapai dengan asumsi saat ini.</span>' : '<span style="font-weight:600;color:var(--red)">Defisit — sesuaikan harga, target, fee, atau asumsi biaya.</span>';
            $('agenBottom').textContent = fmt(bottomPrice);
            $('agenBottomSub').textContent = fmt(bottomPerM2) + ' per m² — harga aman minimal agar target net tercapai.';
            $('agenWarisDetail').innerHTML =
                row('Tunggakan PBB + denda', pbb) +
                row('BPHTB waris (5% dari NJOP − NPOPTKP waris)', bphtbWar) +
                row('PNBP balik nama waris (NJOP ÷ 1.000)', pnbpWar) +
                row('Jasa notaris / PPAT turun waris', jasaWar) +
                row('SKW, cek sertifikat & administrasi', skw) +
                row('Total biaya turun waris & PBB', totalWar, { strong: true });

            /* Tab vendor */
            $('vendorRows').innerHTML =
                row('Harga deal penjualan tanah', gross, { strong: true }) +
                row('PPh final penjual (' + pctFmt(pphPct) + '%)', -pph) +
                row('Fee agen (' + pctFmt(feePct) + '%)', -fee) +
                row('Biaya turun waris & PBB (pra-AJB)', warisDitanggung ? -totalWar : 0, { sub: warisDitanggung ? 'Termasuk BPHTB waris, PNBP, jasa notaris, dan tunggakan PBB' : 'Tidak dipotong dari penerimaan vendor' }) +
                row('Total uang bersih diterima', netVendor, { strong: true, green: true });
            $('vendorNet').textContent = fmt(netVendor);
            $('vendorNote').innerHTML = 'Dibandingkan target bersih Rp' + fmtNum(targetNet) + ': <b style="color:' + (selisih >= 0 ? 'var(--green)' : 'var(--red)') + '">' + (selisih >= 0 ? 'tercapai, lebih ' + fmt(selisih) : 'kurang ' + fmt(Math.abs(selisih))) + '</b>.';

            /* Tab buyer */
            $('buyerRows').innerHTML =
                row('Harga tanah (harga deal)', gross, { strong: true }) +
                row('BPHTB pembeli (5%)', bphtbBuyer, { sub: 'Dasar ' + fmt(Math.max(gross, njopTotal)) + ' − NPOPTKP ' + fmt(npopJb) }) +
                row(ajbMode === 'pct' ? 'Biaya AJB / jasa PPAT (' + pctFmt(ajbPct) + '%)' : 'Biaya AJB / jasa PPAT (nominal tetap)', ajbBuyer) +
                row('PNBP balik nama BPN', pnbpBuyer, { sub: 'NJOP / harga ÷ 1.000' }) +
                row('Total dana siap bayar (all-in)', allIn, { strong: true });
            $('buyerAllIn').textContent = fmt(allIn);
            $('buyerNote').textContent = 'Belum termasuk biaya lain bila ada, misalnya pengurusan di luar PNBP atau escrow. Estimasi pajak mengikuti validasi Bapenda dan BPN setempat.';
        }

        /* ---------- Salin WhatsApp ---------- */
        function buildWA() {
            const c = C;
            if (activeTab === 'vendor') return '*LAPORAN UNTUK VENDOR*\n*Rincian Penerimaan Bersih Penjualan Tanah*\n\n• Harga Deal: ' + fmt(c.gross) + '\n• PPh Final (' + pctFmt(c.pphPct) + '%): -' + fmt(c.pph) + '\n• Fee Agen (' + pctFmt(c.feePct) + '%): -' + fmt(c.fee) + '\n• Biaya Turun Waris & PBB: -' + fmt(c.warisDipotong) + '\n\n*TOTAL BERSIH DITERIMA: ' + fmt(c.netVendor) + '*\n\nCatatan: BPHTB/PNBP estimasi awal, mengikuti validasi resmi Bapenda & BPN.';
            if (activeTab === 'buyer') return '*LAPORAN UNTUK BUYER*\n*Estimasi Biaya All-in sampai SHM Jadi*\n\n• Harga Tanah: ' + fmt(c.gross) + '\n• BPHTB Pembeli (5%): ' + fmt(c.bphtbBuyer) + '\n• Biaya AJB/PPAT' + (c.ajbMode === 'pct' ? ' (' + pctFmt(c.ajbPct) + '%)' : '') + ': ' + fmt(c.ajbBuyer) + '\n• PNBP Balik Nama BPN: ' + fmt(c.pnbpBuyer) + '\n\n*TOTAL DANA SIAP BAYAR (ALL-IN): ' + fmt(c.allIn) + '*\n\nCatatan: estimasi awal, mengikuti validasi resmi Bapenda & BPN setempat.';
            return '*RINGKASAN AGEN (INTERNAL)*\n\n• Harga Deal: ' + fmt(c.gross) + '\n• Target Net Vendor: ' + fmt(c.targetNet) + '\n• Fee Agen (' + pctFmt(c.feePct) + '%): ' + fmt(c.fee) + '\n• PPh (' + pctFmt(c.pphPct) + '%): ' + fmt(c.pph) + '\n• Total Turun Waris & PBB: ' + fmt(c.warisDipotong) + '\n• Net Diterima Vendor: ' + fmt(c.netVendor) + '\n• Sisa Margin: ' + fmtSigned(c.margin) + '\n\n*Bottom Price Minimal: ' + fmt(c.bottomPrice) + ' (' + fmt(c.bottomPerM2) + '/m²)*\n*Modal Buyer All-in: ' + fmt(c.allIn) + '*';
        }
        async function copyWA() {
            const text = buildWA();
            try { await navigator.clipboard.writeText(text) }
            catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove() }
            toast('Ringkasan tersalin — siap ditempel ke WhatsApp');
        }
        function resetDefault() {
            Object.keys(DEFAULTS).forEach(k => $(k).value = DEFAULTS[k]);
            warisDitanggung = true; $('tglTurunWaris').classList.add('on');
            $('tglDesc').textContent = 'Aktif: biaya pra-AJB dipotong dari harga deal sebelum net dan margin dihitung.';
            ajbMode = 'pct';
            document.querySelectorAll('#ajbMode button').forEach((b, i) => b.classList.toggle('active', i === 0));
            $('ajbPctWrap').hidden = false; $('ajbRpWrap').hidden = true;
            try { localStorage.removeItem(LS_STATE) } catch (e) { }
            $('scnName').value = '';
            hitung();
            toast('Semua isian dikosongkan');
        }

        /* ---------- Init: pulihkan dari penyimpanan, fallback default ---------- */
        (function init() {
            let saved = null;
            try { saved = JSON.parse(localStorage.getItem(LS_STATE)) } catch (e) { }
            applyState(saved || { warisDitanggung: true, ajbMode: 'pct' });
            Object.keys(DEFAULTS).forEach(k => { if (saved && saved[k] != null) $(k).value = saved[k]; else if (!$(k).value) $(k).value = DEFAULTS[k] });
            document.querySelectorAll('.numin,.money').forEach(el => { if (el.value) formatInput(el) });
            if (saved) $('autosaveNote').textContent = 'Data terakhir dipulihkan dari penyimpanan perangkat ini';
            renderScenarios();
            hitung();
        })();