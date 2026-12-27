# Rangka CDE

Prototipe Common Data Environment (CDE) untuk proyek BIM, berbahasa Indonesia. Website ini dibuat untuk lomba dan berjalan langsung di browser, tanpa proses build. Data bersamanya memakai Supabase.

Buka websitenya: https://bakpaomega.github.io/rangka-cde/

## Isi

| Modul | Fungsi |
| --- | --- |
| Docs | Folder dan versi file, status ISO 19650 (WIP, Shared, Published, Archived), review dua tahap, transmittal |
| Koordinasi Model | Penampil IFC 3D, alat ukur, section box, Edit model, denah 2D, clash, isu, dan penggabungan beberapa IFC |
| Takeoff | Volume per kategori dan level |
| Timeliner | Jadwal Gantt, tautan ke elemen model, simulasi 4D, kurva S, impor CSV dan XML MS Project |
| Lean | Rapat pagi, rencana mingguan, kendala, PPC, pemborosan, audit 5R |

Selain itu ada buku harian proyek, obrolan tim, kode undangan proyek, dan hak akses tiap peran.

## Menjalankan di komputer sendiri

Website ini memakai modul JavaScript, jadi `index.html` tidak bisa dibuka dengan klik dua kali. Jalankan server kecil dari folder ini:

```
python -m http.server 8000
```

Lalu buka `http://localhost:8000`.

## Memasang di GitHub Pages

1. Buka **Settings**, lalu **Pages**.
2. Pada **Source**, pilih **Deploy from a branch**.
3. Pilih branch `main` dan folder `/ (root)`, lalu **Save**.

GitHub Pages untuk repositori privat memerlukan paket GitHub berbayar.

## Menyambungkan ke Supabase

Tanpa Supabase, semua data tersimpan di browser masing-masing. Dengan Supabase, akun, proyek, isu, jadwal, dan file terbagi ke semua anggota proyek.

1. Buat proyek di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, tempel seluruh isi `supabase/skema.sql`, lalu **Run**.
3. Buka **Authentication**, bagian **Sign In / Providers**, pilih **Email**, lalu matikan **Confirm email**. Akun di sini memakai username, jadi tidak ada email yang bisa dikonfirmasi.
4. Salin **Project URL** dan **Publishable key** ke `config.js`.

Publishable key boleh terlihat di kode, karena yang melindungi data adalah aturan akses di `skema.sql`. Jangan pernah menaruh **secret key** atau **service_role** di repositori ini.

Akun pertama yang masuk menjadi pemilik Proyek Test. Akun lain bergabung dengan kode undangan, lalu menunggu disetujui.

## Batasan

- Belum ada menu lupa sandi, karena akun tidak memakai email. Sandi hanya bisa diganti pemilik lewat dasbor Supabase.
- File di atas 50 MB tidak ikut dibagikan. Model IFC tetap dibagikan dalam versi ringan.
- Bila `config.js` kosong, login hanya berlaku di satu browser dan belum menjadi pengaman data.
- Jadwal, biaya, regu, isu, dan riwayat di Proyek Test adalah data contoh.
- Volume hanya dihitung dari elemen bergeometri tertutup, jadi bukan dasar RAB.
- IFC dan XML hasil ekspor belum dicoba di Revit, Navisworks, atau MS Project.

## Susunan file

| File | Isi |
| --- | --- |
| `index.html`, `app.css`, `app.js` | Kerangka halaman, tampilan, dan alur utama |
| `auth.js` | Masuk dan daftar akun |
| `config.js`, `supa.js`, `supabase/skema.sql` | Sambungan ke Supabase dan aturan aksesnya |
| `viewer.js`, `gizmo.js`, `section.js` | Penampil 3D, kubus pandang, dan section box |
| `model.js`, `props.js`, `fed.js` | Pembaca IFC, properti elemen, dan penggabungan model |
| `edit.js`, `collab.js` | Edit model dan Model Collaboration |
| `timeliner.js`, `lean.js` | Timeliner dan Lean |
| `human.js`, `figures.js` | Buku harian, obrolan, dan tokoh |
| `model.json`, `model.bin.json`, `seed.json` | Model Test.ifc versi ringan dan data contoh |

## Pustaka pihak ketiga

| Pustaka | Versi | Lisensi |
| --- | --- | --- |
| [three.js](https://github.com/mrdoob/three.js) | 0.170.0 | MIT |
| [web-ifc](https://github.com/ThatOpen/engine_web-ifc) | 0.0.77 | MPL 2.0 |
| [PDF.js](https://github.com/mozilla/pdf.js) | 4.10.38 | Apache 2.0 |
| [supabase-js](https://github.com/supabase/supabase-js) | 2.121.0 | MIT |

Teks lisensinya ada di `vendor/lisensi`. Huruf Archivo dan Shantell Sans dimuat dari Google Fonts.
