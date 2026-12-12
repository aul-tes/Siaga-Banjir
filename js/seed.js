// Data awal (ilustratif) — dipindahkan dari database/seed.sql
export const USERS = [
  { username: 'warga1',   password: 'warga123',   name: 'Siti Rahayu',        role: 'Warga',   home_node: 'home' },
  { username: 'relawan1', password: 'relawan123', name: 'Budi Santoso',       role: 'Relawan' },
  { username: 'admin',    password: 'admin123',   name: 'Operator Pintu Air', role: 'Admin' }
];
const N = (id, name, x, y, kind, sensor_id = null) => ({ id, name, x, y, kind, sensor_id });
export const NODES = [
  N('home','Permukiman Warga',90,310,'start',2), N('campus','Gerbang Kampus',690,100,'start',3), N('market','Area Pertokoan',910,310,'start',1),
  N('posko','Posko Pengungsian',142,205,'shelter',2), N('clinic','Puskesmas Ketintang',850,205,'shelter',3), N('field','Titik Kumpul Evakuasi',877,420,'shelter',1),
  N('j1','Simpang Ketintang Barat',300,205,'junction',2), N('j2','Simpang Gang 2',500,205,'junction',3), N('j3','Simpang Kampus',690,205,'junction',3),
  N('j4','Simpang Permukiman',300,310,'junction',2), N('j5','Simpang Tengah',500,310,'junction',3), N('j6','Simpang Jemursari',690,310,'junction',1),
  N('j7','Simpang Ketintang Baru Barat',300,420,'junction',2), N('j8','Simpang Gang 3',500,420,'junction',1), N('j9','Simpang Jemursari Selatan',690,420,'junction',1)
];
const R = (id, name, from, to, w, sensor_id, flooded = 0) => ({ id, name, from, to, w, sensor_id, flooded: !!flooded, auto_blocked: false });
export const ROADS = [
  R('r1','Jalan Ketintang','j1','j2',5,2), R('r2','Gang Ketintang Barat','j1','j4',3,2,1), R('r3','Jalan Ketintang Baru','j7','j8',5,1),
  R('r4','Gang 3 Ketintang','j5','j8',3,3), R('r5','Jalan Jemursari','j6','market',5,1), R('r6','Akses Kampus','campus','j3',3,3),
  R('r7','Jalan Menuju Posko','posko','j1',4,2), R('r8','Jalan Ketintang Timur','j2','j3',5,3), R('r9','Jalan Menuju Puskesmas','j3','clinic',4,3),
  R('r10','Jalan Permukiman','home','j4',5,2), R('r11','Jalan Tengah Barat','j4','j5',5,2), R('r12','Jalan Tengah Timur','j5','j6',5,3),
  R('r13','Jalan Ketintang Baru Timur','j8','j9',5,1), R('r14','Jalan Menuju Titik Kumpul','j9','field',5,1), R('r15','Gang Ketintang Barat Selatan','j4','j7',3,2),
  R('r16','Gang 2 Ketintang','j2','j5',3,3), R('r17','Jalan Kampus Selatan','j3','j6',3,3), R('r18','Jalan Jemursari Selatan','j6','j9',3,1)
];
export const SENSORS = [
  { id: 1, name: 'Pintu Air Wonokromo', zone: 'Jemursari Selatan', water_cm: 10, kind: 'jalan' },
  { id: 2, name: 'Saluran Ketintang', zone: 'Ketintang Barat', water_cm: 5, kind: 'jalan' },
  { id: 3, name: 'Sensor Genangan Ketintang Utara', zone: 'Ketintang Utara & Tengah', water_cm: 0, kind: 'jalan' },
  { id: 4, name: 'Kali Jagir (hulu)', zone: 'Kali Jagir', water_cm: 20, kind: 'kali', covers: [1, 2] },
  { id: 5, name: 'Selokan Utama Ketintang', zone: 'Selokan Utama', water_cm: 15, kind: 'kali', covers: [2, 3] }
];
export const LEVELS = {
  jalan: [
    { level: 1, min_cm: 30, label: 'Waspada', beeps: 1, close: false, advice: 'Air mulai naik. Amankan barang berharga dan dokumen ke tempat yang lebih tinggi.' },
    { level: 2, min_cm: 50, label: 'Siaga', beeps: 2, close: true, advice: 'Naikkan perabot dan elektronik, siapkan tas siaga. Hindari jalan yang tergenang.' },
    { level: 3, min_cm: 80, label: 'Awas', beeps: 3, close: true, advice: 'Matikan listrik, kumpulkan keluarga, dan bersiap mengungsi ke posko.' },
    { level: 4, min_cm: 120, label: 'Evakuasi', beeps: 4, close: true, advice: 'Segera mengungsi ke posko melalui rute aman. Utamakan lansia, anak, dan penyandang disabilitas.' }],
  kali: [
    { level: 1, min_cm: 100, label: 'Waspada', beeps: 1, close: false, advice: 'Air kali mulai naik. Pantau terus informasi dan amankan dokumen penting.' },
    { level: 2, min_cm: 150, label: 'Siaga', beeps: 2, close: false, advice: 'Air kali terus naik. Naikkan perabot dan elektronik, siapkan tas siaga.' },
    { level: 3, min_cm: 200, label: 'Awas', beeps: 3, close: false, advice: 'Air kali hampir meluap. Matikan listrik, kumpulkan keluarga, siap mengungsi.' },
    { level: 4, min_cm: 250, label: 'Bahaya', beeps: 4, close: false, advice: 'Air kali meluap. Segera mengungsi ke posko melalui rute aman.' }]
};
export const WILAYAH = [
  { id: 'w1', parent: null, name: 'Kota Surabaya', type: 'kota' },
  { id: 'w2', parent: 'w1', name: 'Kecamatan Gayungan', type: 'kecamatan' }, { id: 'w3', parent: 'w1', name: 'Kecamatan Wonokromo', type: 'kecamatan' },
  { id: 'w4', parent: 'w2', name: 'Kelurahan Ketintang', type: 'kelurahan' }, { id: 'w5', parent: 'w3', name: 'Kelurahan Jemur Wonosari', type: 'kelurahan' },
  { id: 'w6', parent: 'w4', name: 'Posko Ketintang', type: 'posko', capacity: 80, occupants: 32, node: 'posko' },
  { id: 'w7', parent: 'w4', name: 'Puskesmas Ketintang', type: 'posko', capacity: 40, occupants: 12, node: 'clinic' },
  { id: 'w8', parent: 'w5', name: 'Titik Kumpul Evakuasi', type: 'posko', capacity: 150, occupants: 0, node: 'field' }
];
export const LOGISTICS = [
  ['w6','Perahu karet',4,1], ['w6','Selimut',60,25], ['w6','Obat-obatan',30,10], ['w6','Makanan siap saji',100,40],
  ['w7','Obat-obatan',50,20], ['w7','Tabung oksigen',5,2], ['w8','Terpal',20,5], ['w8','Air bersih (liter)',200,80]
].map(([posko, item, needed, avail], i) => ({ posko, item, needed, avail, seq: i + 1 }));
