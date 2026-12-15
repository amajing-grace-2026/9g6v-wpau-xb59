// Landmark Kota Malang.
// lat/lon dari link Google Maps yang diberikan pemain, atau dari OpenStreetMap / pencarian web.
// approx:true = lokasi perkiraan (alamat tidak ditemukan persis), silakan koreksi lat/lon-nya.
// kind: square | monument | station | mall | bank | campus | shop | street
window.LANDMARKS = [
  { id:'alun',    name:'Alun-Alun Kota Malang',       kind:'square',   lat:-7.9826131, lon:112.6308200, color:'#4caf50' },
  { id:'bi',      name:'Bank Indonesia Malang',       kind:'bank',     lat:-7.9815293, lon:112.6313758, color:'#f2efe6', sign:'#1d4f91' },
  { id:'ramayana',name:'Mall Ramayana',               kind:'mall',     lat:-7.9816613, lon:112.6322209, color:'#e8d9c4', sign:'#d32f2f', w:40, d:32, h:18 },
  { id:'mog',     name:'Mall Olympic Garden (MOG)',   kind:'mall',     lat:-7.9767798, lon:112.6239489, color:'#d9d4cc', sign:'#00897b', w:70, d:55, h:24 },
  { id:'matos',   name:'Malang Town Square (Matos)',  kind:'mall',     lat:-7.9569786, lon:112.6185925, color:'#ece7dc', sign:'#c62828', w:85, d:60, h:22 },
  { id:'dinoyo',  name:'Mall Dinoyo City',            kind:'mall',     lat:-7.9379616, lon:112.6070515, color:'#e3dfd6', sign:'#6a1b9a', w:65, d:50, h:20 },
  { id:'cyber',   name:'Cyber Mall Malang',           kind:'mall',     lat:-7.9737372, lon:112.6125464, color:'#cfd8dc', sign:'#0277bd', w:32, d:28, h:14 },
  { id:'ub',      name:'Universitas Brawijaya',       kind:'campus',   lat:-7.9524650, lon:112.6136770, color:'#f5f1e8', sign:'#0d47a1' },
  { id:'um',      name:'Universitas Negeri Malang',   kind:'campus',   lat:-7.9604093, lon:112.6185939, color:'#f5f1e8', sign:'#ef6c00' },
  { id:'unmer',   name:'Universitas Merdeka Malang',  kind:'campus',   lat:-7.9727033, lon:112.6093611, color:'#f5f1e8', sign:'#b71c1c' },
  { id:'stasiun', name:'Stasiun Malang Kota Baru',    kind:'station',  lat:-7.9775235, lon:112.6370458, color:'#f3efe4', sign:'#1a237e' },
  { id:'tugu',    name:'Bundaran Tugu (Balai Kota)',  kind:'monument', lat:-7.9771430, lon:112.6340478, color:'#eeeeee' },
  { id:'langsep', name:'Jalan Langsep',               kind:'street',   lat:-7.9763896, lon:112.6123408, street:'Jalan Raya Langsep', sign:'#2e7d32' },
  // Toko komputer & gadget
  { id:'asus',      name:'ASUS Service Center Malang',     kind:'shop', lat:-7.9446000, lon:112.6099500, sign:'#111111', approx:true },
  { id:'calosa_g',  name:'Calosa Gajayana',                kind:'shop', lat:-7.9452048, lon:112.6096970, sign:'#e53935' },
  { id:'alibaba',   name:'Alibaba Store Original (Jl. Kawi)', kind:'shop', lat:-7.9779000, lon:112.6234000, sign:'#ff6d00', approx:true },
  { id:'calosa_p',  name:'Calosa Panjaitan',               kind:'shop', lat:-7.9590282, lon:112.6250296, sign:'#e53935' },
  { id:'ijencomp',  name:'Ijen Computer',                  kind:'shop', lat:-7.9725000, lon:112.6217000, sign:'#1565c0', approx:true },
  { id:'level99',   name:'Level 99',                       kind:'shop', lat:-7.9622231, lon:112.6134851, sign:'#212121' },
  { id:'intel',     name:'Intel Store by Joe Laptop',      kind:'shop', lat:-7.9613803, lon:112.6134535, sign:'#0071c5' },
  { id:'gal_sum',   name:'Galaxy Solusindo Sumbersari',    kind:'shop', lat:-7.9524664, lon:112.6093335, sign:'#283593' },
  { id:'gal_kal',   name:'Galaxy Solusindo Kaliurang',     kind:'shop', lat:-7.9641809, lon:112.6341374, sign:'#283593' },
  { id:'gal_tlo',   name:'Galaxy Solusindo Tlogomas',      kind:'shop', lat:-7.9294720, lon:112.6030805, sign:'#283593' },
  { id:'gal_mth',   name:'Galaxy Solusindo MT. Haryono',   kind:'shop', lat:-7.9374401, lon:112.6092500, sign:'#283593' },
  { id:'expocomp',  name:'Expocomp Malang',                kind:'shop', lat:-7.9379541, lon:112.6065511, sign:'#00838f' },
  { id:'raharja',   name:'Raharja Notebook Malang',        kind:'shop', lat:-7.9420969, lon:112.6094630, sign:'#558b2f' },
  { id:'agres',     name:'Agres Malang',                   kind:'shop', lat:-7.9424483, lon:112.6096570, sign:'#c2185b' },
  { id:'meteor',    name:'Meteor Cell',                    kind:'shop', lat:-7.9435325, lon:112.6102280, sign:'#f9a825' },
  { id:'sardo',     name:'Swalayan Sardo',                 kind:'shop', lat:-7.9466456, lon:112.6086515, sign:'#d84315', w:30, d:24, h:10 }
  // Belum ada lokasi: Toba Komputer, Malang Computer Center. Tambahkan di sini bila sudah tahu koordinatnya.
];

// Rute balapan: urutan id landmark yang harus dilewati.
window.ROUTES = [
  { id:'pusat',   name:'Sprint Pusat Kota',      jarak:'dekat',  stops:['alun','bi','tugu','stasiun','ramayana'] },
  { id:'kawi',    name:'Kawi – Ijen – Langsep',  jarak:'dekat',  stops:['mog','alibaba','ijencomp','langsep','cyber','unmer'] },
  { id:'kampus',  name:'Jalur Kampus',           jarak:'sedang', stops:['matos','um','calosa_p','ub','gal_sum','intel','level99'] },
  { id:'gajayana',name:'Gajayana Tech Run',      jarak:'sedang', stops:['dinoyo','expocomp','gal_mth','raharja','agres','meteor','asus','calosa_g','sardo','gal_sum'] },
  { id:'tlogomas',name:'Tlogomas ➜ Alun-Alun',   jarak:'jauh',   stops:['gal_tlo','dinoyo','ub','matos','mog','alun'] },
  { id:'tour',    name:'Tour de Malang',         jarak:'jauh',   stops:['alun','mog','unmer','cyber','level99','ub','dinoyo','gal_tlo','gal_mth','matos','calosa_p','gal_kal','tugu','stasiun','alun'] }
];
