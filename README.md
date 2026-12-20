# Kalkulator Transaksi & Legalitas Properti

Aplikasi web berbasis HTML, CSS, dan Vanilla JavaScript untuk membantu agen properti, penjual (vendor), dan pembeli (buyer) menghitung simulasi transaksi jual-beli tanah/properti secara cepat, transparan, dan akurat.

Seluruh perhitungan berjalan langsung di sisi klien (*client-side*) tanpa memerlukan server atau *backend*, sehingga data klien tetap aman dan tersimpan secara lokal di perangkat Anda.

---

## Fitur Utama

* **Simulasi Harga & Properti Interaktif**
  * Input luas tanah, NJOP per m² (SPPT PBB), dan harga jual per m² dilengkapi *slider* interaktif.
  * Perhitungan otomatis nilai NJOP total dan total harga jual (*gross*).
* **Pengaturan Vendor & Fee Agen**
  * Input target bersih (*net*) vendor, persentase fee agen, dan PPh final penjual.
  * *Toggle* fleksibel untuk menentukan apakah biaya turun waris & PBB ditanggung dari harga deal/vendor atau tidak.
* **Kalkulasi Legalitas Pra-AJB (Turun Waris & PBB)**
  * Estimasi otomatis **BPHTB Waris (5%)** berdasarkan `(NJOP - NPOPTKP Waris)` dan **PNBP Balik Nama Waris** (`NJOP ÷ 1.000`).
  * Dukungan input tunggakan PBB + denda, jasa notaris/PPAT turun waris, SKW, dan biaya cek sertifikat.
* **Estimasi Modal Buyer All-In**
  * Perhitungan BPHTB pembeli (5%), PNBP balik nama BPN, serta biaya AJB/PPAT dalam mode **persentase (%)** maupun **nominal tetap (Rp)**.
* **3 Tampilan Laporan Terpisah**
  * **Ringkasan Agen (Internal):** Menampilkan sisa margin/profit agen, *bottom price* minimal per m² agar target net tercapai, dan peringatan otomatis jika margin negatif.
  * **Laporan Vendor:** Rincian penerimaan bersih pemilik tanah setelah dipotong pajak, fee, dan biaya pra-AJB.
  * **Laporan Buyer:** Estimasi total dana yang harus disiapkan pembeli hingga SHM jadi.
* **Visualisasi & Produktivitas**
  * Diagram batang (*progress bar*) komposisi harga deal secara *real-time*.
  * **Salin Ringkasan WhatsApp:** Format teks rapi sesuai tab laporan yang sedang aktif, siap ditempel ke chat klien.
  * **Cetak / Simpan PDF:** Tampilan *print-friendly* khusus untuk laporan siap cetak.
  * **Autosave & Manajemen Skenario:** Isian terakhir tersimpan otomatis di `localStorage`, dilengkapi fitur simpan hingga 30 skenario bernama untuk perbandingan penawaran.
* **Responsif & Navigasi Mobile**
  * Desain bergaya *blueprint* modern dengan *bottom navigation bar* untuk kemudahan penggunaan di perangkat seluler saat survei atau negosiasi di lapangan.[cite: 1, 2, 3]

---

## Struktur Proyek

```text
├── INDEX.HTML      # Struktur antarmuka & layout kalkulator
├── styles.css      # Styling responsif, tema blueprint, dan mode cetak (print)
└── script.js       # Logika perhitungan, localStorage, skenario, & generator WA
