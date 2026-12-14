# 🌊 SiagaBanjir — Peringatan Dini & Evakuasi Banjir

Aplikasi web untuk memantau ketinggian air, menutup jalan tergenang, mengatur antrean evakuasi, dan mengelola posko beserta logistiknya. Dibangun dengan **JavaScript (ES Module)**, **Firebase Authentication**, dan **Cloud Firestore** secara real-time, tanpa server sendiri, sehingga dapat langsung di-hosting di **GitHub Pages**.

Studi kasus: kawasan **Ketintang – Jemursari, Surabaya**.

---

## 📌 Daftar Isi
1. [Masalah](#1-masalah)
2. [Tujuan](#2-tujuan)
3. [Solusi](#3-solusi)
4. [Cara Menjalankan Web](#4-cara-menjalankan-web)
5. [Struktur Data yang Diterapkan](#5-struktur-data-yang-diterapkan)
6. [Struktur Folder](#6-struktur-folder)

---

## 1. Masalah

Saat banjir, warga dan petugas menghadapi beberapa kendala:

- **Informasi terlambat.** Warga tidak tahu kapan air di saluran atau kali mulai berbahaya, sehingga persiapan mengungsi terlambat.
- **Jalur evakuasi tidak pasti.** Jalan yang tergenang berubah cepat, dan warga bisa memilih rute yang sudah terputus.
- **Koordinasi relawan tidak teratur.** Permintaan evakuasi dan laporan warga masuk dari banyak arah tanpa urutan yang jelas, sehingga warga yang meminta lebih dulu bisa terlewat.
- **Posko dan logistik tidak terpantau.** Kapasitas pengungsi serta stok perahu karet, obat-obatan, makanan, dan air bersih sulit dilihat dalam satu tempat.
- **Perubahan status jalan sulit dilacak.** Jika petugas salah menandai sebuah jalan, tidak ada cara cepat untuk membatalkannya.

## 2. Tujuan

1. Memberi **peringatan dini bertingkat** (Waspada → Siaga → Awas → Evakuasi) berdasarkan data sensor, lengkap dengan sirine dan suara.
2. Menyediakan **rute evakuasi tercepat** ke posko terdekat yang masih punya kapasitas, dengan menghindari jalan banjir.
3. Mengatur **antrean tugas relawan** secara adil (siapa yang meminta lebih dulu dilayani lebih dulu).
4. Memantau **kapasitas posko dan logistik** secara real-time.
5. Menjadi sarana belajar penerapan **struktur data dan algoritma** pada kasus nyata.

## 3. Solusi

SiagaBanjir adalah aplikasi web dengan tiga peran pengguna:

| Peran | Hak akses utama |
|---|---|
| **Warga** | Melihat status sensor dan peta, mengirim laporan banjir, meminta evakuasi, mendaftar menjadi relawan, mengirim masukan |
| **Relawan** | Mengambil dan menyelesaikan tugas dari antrean, mengubah status jalan, mengelola posko dan logistik, meminta verifikasi tugas |
| **Admin** | Memantau seluruh data, memverifikasi laporan dan tugas evakuasi, menyetujui relawan baru, mengelola sensor dan sirine, menangani masukan |

**Fitur utama**

- **Dashboard** berisi level siaga sensor, jumlah antrean evakuasi, dan rekap kapasitas posko.
- **Peta kawasan (SVG)**: jalan tergenang berwarna biru, dan petugas dapat mengubah status jalan dengan satu klik. Tersedia tombol **Undo** untuk membatalkan perubahan terakhir.
- **Sensor & sirine**: ketika ketinggian air melewati ambang batas, jalan terkait **ditutup otomatis**, sirine berbunyi sesuai level, dan peringatan dibacakan lewat Speech Synthesis.
- **Evakuasi & rute**: rute terpendek dihitung ke posko terdekat yang kapasitasnya cukup. Rute digambar di peta.
- **Koordinasi relawan**: antrean tugas, lalu ambil, selesaikan, dan minta verifikasi Admin.
- **Posko & logistik**: pohon wilayah dengan rekap kapasitas dan daftar logistik tiap posko.
- **Pendaftaran relawan** dengan persetujuan Admin. Akun baru selalu dibuat sebagai Warga, dan peran Relawan baru aktif setelah disetujui.
- **Bantuan & masukan**: FAQ dan formulir masukan yang ditangani Admin.

---

## 4. Cara Menjalankan Web

Alur memakai SiagaBanjir dari membuka web sampai memakai fitur.

### Langkah 1 — Buka halaman Beranda
Halaman pertama adalah **Beranda**. Menu di kanan atas: **BERANDA | DAFTAR | MASUK**. Klik tombol **MASUK →** atau menu **MASUK** untuk mulai.

### Langkah 2 — Daftar atau Masuk

**Belum punya akun → klik DAFTAR**
1. Pilih peran:
   - **Warga**: isi nama lengkap, username (huruf kecil, angka, atau `_`, 3–30 karakter), kata sandi (minimal 6 karakter), dan **lokasi rumah**. Klik **Buat akun Warga**.
   - **Relawan**: isi nama, username, kata sandi, serta data relawan (No. HP, keahlian, ketersediaan). Klik **Kirim pendaftaran relawan**. Akun tetap berperan Warga sampai disetujui Admin.
2. Setelah akun jadi, klik **MASUK**.

**Sudah punya akun → klik MASUK**
1. Isi *Username* dan *Kata sandi*.
2. Klik **Masuk ke dashboard**.

Akun demo yang bisa langsung dipakai:

| Peran | Username | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Relawan | `relawan1` | `relawan123` |
| Warga | `warga1` | `warga123` |

> Jika akun demo belum ada, klik **"Isi data demo"** di halaman Masuk (tombol ini hanya muncul saat database masih kosong).

### Langkah 3 — Pakai fitur sesuai peran

| Peran | Alur yang disarankan |
|---|---|
| **Warga** | Overview (lihat level siaga) → Peta kawasan → Laporan banjir (kirim laporan) → Evakuasi & rute (minta evakuasi) → Jadi relawan (opsional) |
| **Relawan** | Koordinasi relawan (ambil tugas dari antrean) → Evakuasi & rute (selesaikan tugas, lalu **Minta verifikasi**) → Posko & logistik (ubah jumlah pengungsi dan stok) |
| **Admin** | Sensor & sirine (ubah tinggi air, jalan tertutup otomatis) → Relawan baru (setujui pendaftar) → Laporan banjir dan Evakuasi & rute (verifikasi tugas) → Bantuan & masukan (tandai *Ditangani*) |

Semua peran juga bisa memakai **Bantuan & masukan** (FAQ dan formulir masukan).

### Contoh alur lengkap (untuk demo)
1. **Warga** mengirim *permintaan evakuasi* → masuk ke antrean.
2. **Relawan** membuka *Koordinasi relawan* → **ambil** tugas paling awal di antrean → **selesaikan** → **minta verifikasi**.
3. **Admin** membuka *Evakuasi & rute* → **verifikasi** tugas.
4. **Admin** menaikkan tinggi air di *Sensor & sirine* → sirine berbunyi dan jalan terkait **tertutup otomatis** di *Peta kawasan*.

> Tip demo: buka dua browser (satu biasa, satu incognito) dan login dengan peran berbeda. Perubahan tampil langsung di kedua sisi tanpa refresh.

---

## 5. Struktur Data yang Diterapkan

Seluruh struktur data ditulis manual (tanpa library) di **`js/structures.js`**, lalu dipakai di **`js/app.js`**. Data mentah diambil dari Firestore, kemudian dibungkus oleh struktur data yang sesuai.

| Struktur | Dipakai untuk | Lokasi |
|---|---|---|
| Stack | Riwayat perubahan status jalan + Undo | `roadStack()`, `undoRoad()` |
| Queue | Antrean tugas relawan (FIFO) | `workQueue()`, `takeTask()` |
| Linked List | Daftar logistik posko, daftar laporan | `logistics()`, `P.reports` |
| Rekursif | Rekap kapasitas wilayah, penelusuran pohon | `Tree.rekap()`, `Tree.preorder()` |
| Tree | Hierarki wilayah (kota → kecamatan → kelurahan → posko) | `Tree`, `P.posko` |
| Graph | Peta jalan dan pencarian rute evakuasi | `Graph`, `findRoute()` |
| Koneksi database | Firebase Auth + Cloud Firestore | `app.js`, `firestore.rules`, `seed.js` |

### 5.1 Stack (LIFO) — Riwayat jalan & Undo

Setiap perubahan status jalan dicatat di koleksi `roadlog`. Catatan yang belum dibatalkan dimasukkan ke dalam Stack sesuai urutan waktu. Elemen paling atas adalah perubahan terakhir, sehingga tombol **Undo** cukup memanggil `peek()` untuk mengembalikan status jalan tersebut.

```js
const roadStack = () => {
  const st = new Stack();
  S.roadlog.filter(l => !l.undone).sort((a, b) => a.at - b.at).forEach(l => st.push(l));
  return st;
};

async function undoRoad() {
  const e = roadStack().peek();          // perubahan terakhir
  /* kembalikan status jalan ke e.old, tandai log e.undone = true */
}
```

Operasi: `push`, `pop`, `peek`, `isEmpty`, `size` (semua O(1)). Jumlah perubahan yang tersimpan ditampilkan di halaman **Peta kawasan**.

### 5.2 Queue (FIFO) — Antrean tugas relawan

Permintaan evakuasi dan laporan warga yang berstatus *Menunggu* dimasukkan ke Queue berdasarkan waktu dibuat. Relawan melihat jumlah dan urutan antrean di **Koordinasi relawan**. Jika relawan mengambil tugas yang bukan paling depan antrean, sistem meminta konfirmasi.

```js
const workQueue = () => {
  const q = new Queue();
  workItems(['Menunggu']).forEach(i => q.enqueue(i));   // sudah terurut berdasarkan waktu
  return q;
};

// takeTask(): bandingkan dengan elemen terdepan
const first = workQueue().peek();
if (first && first.key !== key && !confirm('Tugas ini bukan yang paling awal (FIFO). Tetap ambil?')) return;
```

Operasi: `enqueue`, `dequeue`, `peek`, `isEmpty`, `size`.

### 5.3 Linked List — Logistik posko & laporan

Setiap posko memiliki daftar logistik (perahu karet, selimut, obat-obatan, dan lainnya) yang dibaca berurutan sesuai field `seq`. Daftar ini dibangun dengan `insertLast()` lalu ditampilkan lewat `toArray()`. Daftar laporan banjir di halaman **Laporan** juga memakai Linked List.

```js
export class LinkedList {
  constructor() { this.head = null; this.n = 0; }
  insertLast(v) {
    const nd = { v, next: null };
    if (!this.head) this.head = nd;
    else { let c = this.head; while (c.next) c = c.next; c.next = nd; }
    this.n++;
  }
  toArray() { const r = []; for (let c = this.head; c; c = c.next) r.push(c.v); return r; }
}
```

Setiap node menyimpan nilai (`v`) dan penunjuk ke node berikutnya (`next`). `insertLast` berjalan O(n) karena harus menelusuri sampai node terakhir.

### 5.4 Rekursif — Rekap kapasitas & penelusuran pohon

Dua fungsi pada kelas `Tree` memakai rekursi:

- **`rekap(n)`** menjumlahkan kapasitas, jumlah pengungsi, dan jumlah posko dari seluruh keturunan sebuah node. *Base case*-nya adalah node daun (tanpa anak). Hasilnya dipakai pada dashboard dan halaman Posko.
- **`preorder(n, d, out)`** menelusuri pohon dari akar ke anak-anaknya sambil mencatat kedalaman `d`, yang dipakai untuk indentasi tampilan.

```js
rekap(n = this.root) {
  const t = { capacity: 0, occupants: 0, posko: 0 };
  if (!n) { t.sisa = 0; return t; }                       // pohon kosong
  if (n.type === 'posko') { t.capacity = n.capacity || 0; t.occupants = n.occupants || 0; t.posko = 1; }
  n.children.forEach(c => {                               // rekursi ke anak
    const r = this.rekap(c);
    t.capacity += r.capacity; t.occupants += r.occupants; t.posko += r.posko;
  });
  t.sisa = t.capacity - t.occupants;
  return t;
}
```

### 5.5 Tree — Hierarki wilayah

Data wilayah (koleksi `wilayah`) disimpan "datar" di Firestore dengan field `parent`. Kelas `Tree` menyusunnya menjadi pohon:

```
Kota Surabaya
├── Kecamatan Gayungan
│   └── Kelurahan Ketintang
│       ├── Posko Ketintang          (kapasitas 80)
│       └── Puskesmas Ketintang      (kapasitas 40)
└── Kecamatan Wonokromo
    └── Kelurahan Jemur Wonosari
        └── Titik Kumpul Evakuasi    (kapasitas 150)
```

Pembentukan pohon: setiap data dijadikan node `{ ...item, children: [] }`, lalu node yang punya `parent` dimasukkan ke `children` induknya, sedangkan node tanpa induk menjadi `root`. Pohon ini ditampilkan di **Posko & logistik** dan hasil `rekap()` muncul di dashboard.

### 5.6 Graph — Peta jalan & rute evakuasi (Dijkstra)

Peta kawasan dimodelkan sebagai **graph tak berarah berbobot**:

- **Node (simpul)** adalah titik lokasi: permukiman, kampus, pertokoan, simpang, dan posko (koleksi `nodes`).
- **Edge (sisi)** adalah ruas jalan beserta bobot jaraknya (koleksi `roads`).
- Ruas yang berstatus **banjir tidak dimasukkan** ke adjacency list, ibarat bobot tak terhingga, sehingga rute otomatis menghindari genangan.

Pencarian rute memakai **algoritma Dijkstra** dengan **Min-Heap** sebagai priority queue (`MinHeap` ditulis manual, kompleksitas O((V + E) log V)). Pencarian berhenti begitu salah satu posko tujuan tercapai.

```js
function findRoute(start, end, people = 1) {
  // target = posko yang sisa kapasitasnya cukup untuk jumlah orang yang mengungsi
  const sh = S.wilayah.filter(w => w.type === 'posko' && (w.capacity - w.occupants) >= people).map(w => w.node);
  const p = graph().dijkstra(start, end === 'nearest' ? sh : [end]);
  if (!p) return { ok: false, msg: 'Semua jalur menuju posko terputus oleh genangan.' };
  /* ... */
}
```

Graph, Tree, dan Queue bekerja sama: saat warga meminta evakuasi, Graph menghitung rute ke posko dengan sisa kapasitas cukup (data dari Tree), lalu permintaan masuk ke Queue untuk dikerjakan relawan.

### 5.7 Koneksi Database — Firebase Auth & Cloud Firestore

Aplikasi tidak memakai backend sendiri. Semua data disimpan di **Cloud Firestore** dan login memakai **Firebase Authentication**.

**Inisialisasi** (`js/app.js`):

```js
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword,
         createUserWithEmailAndPassword, signOut } from '.../firebase-auth.js';
import { getFirestore, collection, doc, onSnapshot, query, where,
         setDoc, updateDoc, addDoc, deleteDoc, getDoc, writeBatch } from '.../firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
```

**Koleksi Firestore**

| Koleksi | Isi |
|---|---|
| `users` | Profil pengguna, peran (`role`), status relawan |
| `sensors`, `levels` | Data sensor dan tabel tingkat siaga |
| `nodes`, `roads` | Simpul dan ruas jalan (graph) |
| `roadlog` | Riwayat perubahan jalan (stack) |
| `wilayah` | Hierarki wilayah dan posko (tree) |
| `logistics` | Stok logistik per posko (linked list) |
| `reports`, `evac` | Laporan banjir dan permintaan evakuasi (queue) |
| `feedback` | Masukan pengguna |
| `meta` | Penanda bahwa data demo sudah diisi (`meta/seeded`) |

**Pola penggunaan**

- **Real-time:** `onSnapshot` memasang listener pada tiap koleksi sehingga tampilan langsung berubah tanpa polling. Listener dipasang sesuai peran.
- **Operasi atomik:** `writeBatch` dipakai ketika beberapa dokumen harus berubah bersamaan, misalnya saat menutup jalan sekaligus mencatat `roadlog`, atau saat menyelesaikan evakuasi sekaligus menambah jumlah pengungsi.
- **CRUD:** `addDoc`, `setDoc`, `updateDoc`, dan `deleteDoc` untuk laporan, logistik, profil, dan lainnya.
- **Hak akses (Firestore Rules):** peran disimpan di `users/{uid}.role`, dan `firestore.rules` memastikan, misalnya, bahwa pendaftar baru selalu berperan *Warga*, hanya Admin yang dapat mengubah peran, dan warga hanya dapat membaca permintaan evakuasi miliknya sendiri.
- **Seeding:** `js/seed.js` berisi data awal (pengguna, node, jalan, sensor, tingkat siaga, wilayah, logistik) yang dimasukkan sekali lewat tombol **"Isi data demo"**.

---

## 6. Struktur Folder

```
siagabanjir-firebase/
├── index.html            # Titik masuk aplikasi
├── firestore.rules       # Aturan keamanan Firestore
├── .nojekyll             # Agar GitHub Pages tidak memproses dengan Jekyll
├── assets/
│   ├── style.css         # Gaya utama
│   └── ocean.css         # Gaya tema laut / halaman masuk
└── js/
    ├── app.js            # Logika aplikasi, tampilan, dan koneksi Firebase
    ├── structures.js     # Stack, Queue, LinkedList, Tree, MinHeap, Graph
    ├── seed.js           # Data awal untuk Firestore
    └── firebase-config.js# Konfigurasi proyek Firebase
```

---

## ℹ️ Catatan & Pengembangan Lanjutan

- Alat sensor (misalnya ESP32) dapat memperbarui `sensors/{id}.water_cm` lewat Firestore REST API (butuh autentikasi) atau Cloud Function HTTP.
- Belum tersedia: halaman cuaca & panduan, editor tabel tingkat siaga (ubah langsung di Firestore atau `seed.js`), serta pengujian otomatis.
- Setiap rilis, naikkan angka `?v=` pada `index.html` dan konstanta `BUILD` di `app.js` agar cache browser tidak memakai versi lama.
