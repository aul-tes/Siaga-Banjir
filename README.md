# SiagaBanjir (JavaScript + Firebase) — siap GitHub Pages

Versi statis dari SiagaBanjir: tanpa PHP/XAMPP/MySQL. Antarmuka = JavaScript (ES module), login = **Firebase Authentication**, data = **Cloud Firestore** (real-time, tanpa polling).

## Langkah pasang
1. **Buat proyek** di https://console.firebase.google.com → *Add app* → **Web** → salin `firebaseConfig` ke `js/firebase-config.js`.
2. **Authentication** → *Sign-in method* → aktifkan **Email/Password** (username diubah menjadi `username@siagabanjir.app`, jadi tidak perlu email asli).
3. **Firestore Database** → *Create database* → lalu tab **Rules** → tempel isi `firestore.rules` → **Publish**.
4. Jalankan lokal (modul ES butuh server, bukan klik ganda): `npx serve .` atau `python -m http.server`, buka `http://localhost:8000`.
5. Di halaman masuk, klik **“Isi data demo”** (muncul hanya saat database kosong). Ini membuat akun `admin/admin123`, `relawan1/relawan123`, `warga1/warga123` dan seluruh data awal. Setelah itu aturan Firestore otomatis mengunci pembuatan akun Admin/Relawan baru.
6. **GitHub Pages**: push folder ini ke repo → *Settings → Pages → Deploy from branch (main, /root)*. Lalu di Firebase → Authentication → *Settings → Authorized domains* tambahkan `USERNAME.github.io`.

> `apiKey` Firebase memang tampil di kode web; keamanan data dijaga oleh **Firestore Rules**, bukan oleh kerahasiaan key. Ganti kata sandi demo sebelum dipakai sungguhan.

## Pemetaan PHP → JavaScript/Firebase
| Sebelumnya | Sekarang |
|---|---|
| MySQL (`schema.sql`, `seed.sql`) | Koleksi Firestore: `users, sensors, levels, nodes, roads, roadlog, wilayah, logistics, reports, evac` (`js/seed.js`) |
| Session PHP + bcrypt | Firebase Auth; peran di `users/{uid}.role`; hak akses di `firestore.rules` |
| `api.php?action=state` (polling) | `onSnapshot` (pembaruan langsung) |
| `lib/structures.php` | `js/structures.js` — Stack, Queue, LinkedList, Tree (+ rekursi), Graph (Dijkstra min-heap) |
| `lib/services.php` / `actions.php` | `js/app.js` |
| `pages/*.php`, `map_svg.php` | fungsi render di `js/app.js` (CSS lama dipakai ulang di `assets/`) |

## Pendaftaran Relawan (menu pilih peran)
- Di halaman **Daftar** ada pilihan peran: **Warga** atau **Relawan**. Relawan mengisi No. HP, keahlian, dan ketersediaan.
- Demi keamanan, akun baru **selalu dibuat sebagai Warga**. Pendaftar relawan diberi `volunteer_status: "pending"` dan baru menjadi `Relawan` setelah **Admin menyetujui** di menu **Relawan baru** (ada lencana jumlah pendaftar).
- Warga yang sudah punya akun bisa mendaftar lewat menu **Jadi relawan**.
- Setelah disetujui, menu relawan terbuka otomatis (profil dipantau real-time, tidak perlu keluar-masuk).
- **Wajib**: tempel ulang isi `firestore.rules` yang baru ke Firebase Console → Firestore → Rules → **Publish**.

## Bantuan & masukan, peran Admin
- Menu **Bantuan & masukan** (Warga & Relawan): FAQ + form masukan. Admin melihat semua masukan dan menandainya *Ditangani*.
- Admin: Laporan hanya berisi laporan masuk; **Verifikasi** aktif setelah relawan menyelesaikan tugas. Evakuasi & rute tanpa form minta evakuasi. Koordinasi relawan menampilkan nama pelaksana, tanpa tombol ambil/selesaikan.
- Koleksi baru `feedback` — **tempel ulang `firestore.rules`** lalu Publish.

## Cek versi yang tayang
Footer aplikasi menampilkan penanda versi (mis. `v4`). Bila tidak muncul setelah hard refresh, berkas baru belum ter-deploy. Berkas CSS/JS diberi `?v=4` agar cache browser tidak memakai versi lama (naikkan angkanya tiap rilis).

## Verifikasi tugas (v6)
- Menu **Koordinasi relawan** hanya untuk Relawan (Admin tidak memilikinya).
- Relawan: di **Evakuasi & rute** tiap tugas aktif punya tombol **Selesaikan**; setelah selesai muncul **Minta verifikasi** (juga untuk tugas laporan).
- Admin memverifikasi tugas evakuasi di **Evakuasi & rute** (tombol aktif setelah Selesai; 🔔 + lencana bila diminta) dan laporan di **Laporan banjir**.

## Peran Relawan
- Menu Laporan banjir tidak ada untuk Relawan; laporan warga ditangani lewat **Koordinasi relawan** (antrean → ambil → selesaikan). Laporan yang sudah selesai punya tombol **Minta verifikasi** (Admin melihat penanda 🔔 dan lencana di menu Laporan banjir).
- Evakuasi & rute (Relawan): tanpa form minta evakuasi; berisi peta + daftar tugas yang diambil (permintaan evakuasi maupun laporan). Jalur dari lokasi tugas ke posko digambar merah muda beranimasi + panah.

## Alat sensor (ESP32)
`api.php?action=sensor_push` tidak ada lagi. Alat dapat memperbarui `sensors/{id}.water_cm` lewat Firestore REST API (butuh akun/token atau aturan khusus), atau gunakan Cloud Function HTTP bila ingin memakai kunci API per sensor.

## Belum dipindahkan
Halaman Cuaca & Panduan, editor tabel tingkat siaga (nilai default tetap di `js/seed.js`; ubah langsung di Firestore), pelacak nomor rumah, adegan laut di halaman depan, dan pengujian/benchmark PHP (`tests/`). Bisa ditambahkan bertahap.
