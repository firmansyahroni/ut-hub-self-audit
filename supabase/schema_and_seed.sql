-- SKRIP DATABASE & STORAGE SELF AUDIT HUB NASIONAL - PT UNITED TRACTORS Tbk
-- Jalankan seluruh skrip ini di Supabase SQL Editor (pilih 'Run without RLS')

CREATE TABLE IF NOT EXISTS master_checklist (
  no INT PRIMARY KEY,
  dimension TEXT NOT NULL,
  weight NUMERIC NOT NULL,
  element TEXT NOT NULL,
  sub_element TEXT NOT NULL,
  description TEXT NOT NULL,
  standard_evidence TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS master_hub (
  hub_code TEXT PRIMARY KEY,
  hub_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_users (
  username TEXT PRIMARY KEY,
  password TEXT NOT NULL,
  role TEXT NOT NULL,
  hub_code TEXT NOT NULL,
  hub_name TEXT NOT NULL,
  status TEXT DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS audit_data (
  row_key TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  hub_name TEXT NOT NULL,
  tahun INT NOT NULL,
  kuartal TEXT NOT NULL,
  no INT NOT NULL,
  dimension TEXT NOT NULL,
  element TEXT NOT NULL,
  sub_element TEXT NOT NULL,
  yes_no TEXT DEFAULT '',
  kondisi TEXT DEFAULT '',
  remarks TEXT DEFAULT '',
  evidence_url TEXT DEFAULT '',
  pica_status TEXT DEFAULT '',
  target_date TEXT DEFAULT '',
  follow_up_note TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS summary_submit (
  session_id TEXT PRIMARY KEY,
  hub_name TEXT NOT NULL,
  tahun INT NOT NULL,
  kuartal TEXT NOT NULL,
  status_audit TEXT DEFAULT 'Draft',
  tools_score NUMERIC DEFAULT 0,
  infrastructur_score NUMERIC DEFAULT 0,
  operation_score NUMERIC DEFAULT 0,
  people_score NUMERIC DEFAULT 0,
  ci_score NUMERIC DEFAULT 0,
  total_score NUMERIC DEFAULT 0,
  jumlah_pica INT DEFAULT 0,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- Nonaktifkan RLS agar aplikasi frontend dapat langsung membaca & menulis data
ALTER TABLE master_checklist DISABLE ROW LEVEL SECURITY;
ALTER TABLE master_hub DISABLE ROW LEVEL SECURITY;
ALTER TABLE app_users DISABLE ROW LEVEL SECURITY;
ALTER TABLE audit_data DISABLE ROW LEVEL SECURITY;
ALTER TABLE summary_submit DISABLE ROW LEVEL SECURITY;

-- Buat Storage Bucket Public untuk Foto Bukti Audit
INSERT INTO storage.buckets (id, name, public)
VALUES ('evidence-photos', 'evidence-photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public Access Evidence" ON storage.objects;
CREATE POLICY "Public Access Evidence" ON storage.objects
FOR ALL USING (bucket_id = 'evidence-photos') WITH CHECK (bucket_id = 'evidence-photos');

-- Seed 9 Master HUB Nasional
INSERT INTO master_hub (hub_code, hub_name) VALUES
  ('HCK1', 'HUB Jakarta (HCK1)'),
  ('HBPN', 'HUB Balikpapan (HBPN)'),
  ('HBJM', 'HUB Banjarmasin (HBJM)'),
  ('HBTL', 'HUB Batu Licin (HBTL)'),
  ('HTJG', 'HUB Tanjung (HTJG)'),
  ('HTJR', 'HUB Tanjung Redep (HTJR)'),
  ('HSGT', 'HUB Sangatta (HSGT)'),
  ('HPLB', 'HUB Palembang (HPLB)'),
  ('HUPG', 'HUB Ujung Pandang (HUPG)')
ON CONFLICT (hub_code) DO UPDATE SET hub_name = EXCLUDED.hub_name;

-- Seed 10 Akun Login (1 HO + 9 HUB)
INSERT INTO app_users (username, password, role, hub_code, hub_name, status) VALUES
  ('admin_ho', 'HO2026!', 'HO', 'ALL', 'Head Office (All HUB)', 'Active'),
  ('hub_hck1', 'HCK12026', 'HUB', 'HCK1', 'HUB Jakarta (HCK1)', 'Active'),
  ('hub_hbpn', 'HBPN2026', 'HUB', 'HBPN', 'HUB Balikpapan (HBPN)', 'Active'),
  ('hub_hbjm', 'HBJM2026', 'HUB', 'HBJM', 'HUB Banjarmasin (HBJM)', 'Active'),
  ('hub_hbtl', 'HBTL2026', 'HUB', 'HBTL', 'HUB Batu Licin (HBTL)', 'Active'),
  ('hub_htjg', 'HTJG2026', 'HUB', 'HTJG', 'HUB Tanjung (HTJG)', 'Active'),
  ('hub_htjr', 'HTJR2026', 'HUB', 'HTJR', 'HUB Tanjung Redep (HTJR)', 'Active'),
  ('hub_hsgt', 'HSGT2026', 'HUB', 'HSGT', 'HUB Sangatta (HSGT)', 'Active'),
  ('hub_hplb', 'HPLB2026', 'HUB', 'HPLB', 'HUB Palembang (HPLB)', 'Active'),
  ('hub_hupg', 'HUPG2026', 'HUB', 'HUPG', 'HUB Ujung Pandang (HUPG)', 'Active')
ON CONFLICT (username) DO NOTHING;

-- Seed 93 Master Checklist Self Audit HUB
INSERT INTO master_checklist (no, dimension, weight, element, sub_element, description, standard_evidence) VALUES
  (1, 'Tools', 0.2, '1.1. Forklift', '1.1.1.', 'Forklift tersedia di gudang sesuai dengan kebutuhan dan forklift yang akan digunakan harus memiliki pengesahan pemakaian sesuai peraturan perundangan yang berlaku.', ''),
  (2, 'Tools', 0.2, '1.1. Forklift', '1.1.2.', 'Terdapat laporan atau ceklis point mengenai kondisi fisik dan fungsional Forklift, termasuk tindakan perbaikan yang perlu dilakukan.', ''),
  (3, 'Tools', 0.2, '1.2. PDT Barcode', '1.2.1.', 'Kru atau pengguna telah mendapatkan pelatihan yang tepat tentang cara menggunakan PDT Barcode, termasuk cara pemindaian yang benar dan prosedur jika alat mengalami gangguan.', ''),
  (4, 'Tools', 0.2, '1.2. PDT Barcode', '1.2.2.', 'PDT Barcode dapat memindai berbagai jenis barcode secara akurat dan cepat.', ''),
  (5, 'Tools', 0.2, '1.3. Timbangan', '1.3.1.', 'Terdapat timbangan yang telah dikalibrasi dengan benar sesuai jadwal yang ditentukan.', ''),
  (6, 'Tools', 0.2, '1.3. Timbangan', '1.3.2.', 'Timbangan yang digunakan sesuai dengan kapasitas barang yang diukur.', ''),
  (7, 'Tools', 0.2, '1.4. Camera', '1.4.1.', 'Tersedia camera yang memadai selama operasional berlangsung (camera digital / camera HP).', ''),
  (8, 'Tools', 0.2, '1.5. Meteran', '1.5.1.', 'Alat ukur dimensi (Meteran) tersedia dan dapat berfungsi dengan baik.', ''),
  (9, 'Tools', 0.2, '1.6. PC', '1.6.1.', 'Terdapat set PC (Monitor, CPU, Keyboard, Mouse) yang dapat berfungsi dengan baik.', ''),
  (10, 'Tools', 0.2, '1.7. Printer Dot Matrix', '1.7.1.', 'Terdapat printer dot matrix yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (11, 'Tools', 0.2, '1.8. Printer Laser Jat', '1.8.1', 'Terdapat printer laser jat yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (12, 'Tools', 0.2, '1.9. Trolly', '1.9.1', 'Terdapat trolly yang sesuai dengan kapasitas beban trolly yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (13, 'Tools', 0.2, '1.10. Stand Plastik', '1.10.1.', 'Terdapat stand plastik yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (14, 'Tools', 0.2, '1.11. Strapping Tensioner Sealer (Alat Packing Strapping Band)', '1.11.1.', 'Terdapat stapping tensioner sealer yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (15, 'Tools', 0.2, '1.12. Gunting Plat', '1.12.1.', 'Terdapat gunting plat yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (16, 'Tools', 0.2, '1.13. Gunting tang pemotong Gembok', '1.13.1.', 'Terdapat gunting tang pemotong gembok yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (17, 'Tools', 0.2, '1.14. Pisau Cutter', '1.14.1.', 'Terdapat pisau cutter yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (18, 'Tools', 0.2, '1.15. Roll Lakban', '1.15.1.', 'Terdapat roll lakban yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (19, 'Tools', 0.2, '1.16. Stappler', '1.16.1.', 'Terdapat stappler yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (20, 'Tools', 0.2, '1.17. Stappler Gun', '1.17.1.', 'Terdapat stappler gun yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (21, 'Tools', 0.2, '1.18. Palu', '1.18.1.', 'Terdapat palu yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (22, 'Tools', 0.2, '1.19. TV LCD ( PC LCD Dasboard)', '1.19.1.', 'Terdapat TV LCD yang dapat berfungsi dengan baik sesuai kebutuhan.', ''),
  (23, 'Infrastructur', 0.2, '2.1. CCTV', '2.1.1.', 'Terdapat CCTV yang dapat mencakup seluruh area kerja dan dapat diakses oleh PIC HUB / Security.', ''),
  (24, 'Infrastructur', 0.2, '2.2. Loading Unloading Dock', '2.2.1.', 'Terdapat Area Loading Dock yang baik yang dapat digunakan untuk poses Loading Unloading.', ''),
  (25, 'Infrastructur', 0.2, '2.3 Roffing Area Loading Unloading', '2.3.1.', 'Terdapat Roofing Area Loading Unloading.', ''),
  (26, 'Infrastructur', 0.2, '2.4 Lay Out', '2.4.1.', 'Terdapat layout warehouse yang memperhatikan aspek keamanan dan keselamatan kerja serta mendukung aliran material yang efisien dari penerimaan barang (receiving) hingga pengiriman (shipping).', ''),
  (27, 'Infrastructur', 0.2, '2.4 Lay Out', '2.4.2.', 'Barang disimpan sesuai dengan area pengiriman untuk memudahkan pengelolaan dan pengambilan.', ''),
  (28, 'Infrastructur', 0.2, '2.5. Demarkasi', '2.5.1.', 'Terdapat area demarkasi di HUB untuk mendukung tata letak barang yang efisien dan efektif.', ''),
  (29, 'Infrastructur', 0.2, '2.5. Demarkasi', '2.5.2.', 'Barang-barang ditangani dengan safety dan sesuai dengan prosedur selama proses bongkar muat di area dembarkasi.', ''),
  (30, 'Infrastructur', 0.2, '2.6. Atap Bangunan HUB', '2.6.1.', 'Terdapat atap bangunan HUB yang memenuhi standar keselamatan dan konstruksi yang berlaku.', ''),
  (31, 'Infrastructur', 0.2, '2.7. Penerangan', '2.7.1.', 'Terdapat penerangan yang baik dan mencukupi di seluruh area.', ''),
  (32, 'Infrastructur', 0.2, '2.8. Ventilasi Udara', '2.8.1.', 'Terdapat ventilasi udara yang dapat berfungsi dengan baik untuk menjaga sirkulasi udara.', ''),
  (33, 'Infrastructur', 0.2, '2.9. Lantai HUB', '2.9.1', 'Cat lantai dan demarkasi dalam kondisi baik.', ''),
  (34, 'Infrastructur', 0.2, '2.9. Lantai HUB', '2.9.2.', 'Lantai mampu menahan beban alat berat seperti forklift, palet, dan barang-barang berat lainnya yang sering berada di HUB.', ''),
  (35, 'Infrastructur', 0.2, '2.9. Lantai HUB', '2.9.3.', 'Terdapat Jalur untuk pejalan kaki (pedestrian) di dalam area HUB.', ''),
  (36, 'Infrastructur', 0.2, '2.10. Jaringan Internet', '2.10.1.', 'Terdapat jaringan intranet yang dapat dijangkau dan diakses seluruh area yang diperlukan untuk mendukung operasional HUB.', ''),
  (37, 'Infrastructur', 0.2, '2.11. Ceklis kebersihan Bangunan HUB', '2.11.1.', 'Alat dan peralatan kebersihan tersimpan dengan baik dan dapat digunakan sesuai fungsinya.', ''),
  (38, 'Infrastructur', 0.2, '2.11. Ceklis kebersihan Bangunan HUB', '2.11.2.', 'Kondisi area luar bangunan (seperti parkir dan jalur masuk) bersih dan terawat.', ''),
  (39, 'Infrastructur', 0.2, '2.11. Ceklis kebersihan Bangunan HUB', '2.11.3.', 'Sistem ventilasi dalam keadaan baik dan bersih.', ''),
  (40, 'Infrastructur', 0.2, '2.11. Ceklis kebersihan Bangunan HUB', '2.11.4.', 'Lantai bersih dari kotoran dan debu.', ''),
  (41, 'Infrastructur', 0.2, '2.11. Ceklis kebersihan Bangunan HUB', '2.11.5.', 'Area kerja bersih dan nyaman untuk staff.', ''),
  (42, 'Infrastructur', 0.2, '2.12. APAR', '2.12.1.', 'Terdapat APAR dan dipasang di lokasi yang mudah dijangkau.', ''),
  (43, 'Infrastructur', 0.2, '2.12. APAR', '2.12.2.', 'Adanya training penggunaan APAR untuk memastikan mengetahui cara menggunakan apar dengan benar.', ''),
  (44, 'Infrastructur', 0.2, '2.12. APAR', '2.12.3.', 'Terdapat Kartu Inspeksi Periodik (KIP) dan terupdate sesuai periodenya.', ''),
  (45, 'Infrastructur', 0.2, '2.14. Signage HUB', '2.14.1.', 'Terdapat signage yang ada di warehouse sudah memenuhi standar keselamatan dan regulasi yang berlaku.', ''),
  (46, 'Infrastructur', 0.2, '2.15. Dispenser', '2.15.1.', 'Terdapat Dispenser air minum dilokasi kerja yang berfungsi dengan baik.', ''),
  (47, 'Infrastructur', 0.2, '2.16. P3K', '2.16.1.', 'P3K tersedia di setiap area kerja sesuai dengan standar keselamatan dan ditempatkan di tempat yang mudah ditemukan.', ''),
  (48, 'Infrastructur', 0.2, '2.16. P3K', '2.16.2.', 'Terdapat laporan atau ceklis point mengenai P3K, termasuk  program untuk penggantian dan pemeliharaan isi kotak P3K.', ''),
  (49, 'Operation', 0.25, '3.1. Manifest SAP', '3.1.1.', 'Manifest yang diterbitkan sebagai lampiran pengiriman adalah manifest yang terbentuk dari sistem SAP.', ''),
  (50, 'Operation', 0.25, '3.2. Logbook', '3.2.1.', 'Terdapat logbook yang rutin diisi (terupdate) atas barang yang masuk dan keluar HUB.', ''),
  (51, 'Operation', 0.25, '3.3. Hub Area Terbatas', '3.3.1.', 'Terdapat buku tamu di HUB untuk diisi setiap tamu yang berkunjung ke area HUB.', ''),
  (52, 'Operation', 0.25, '3.3. Hub Area Terbatas', '3.3.2.', 'Terdapat signage didepan area HUB yang menyatakan "AREA TERBATAS".', ''),
  (53, 'Operation', 0.25, '3.4. Unload Proses', '3.4.1.', 'Proses unloading  sesuai dengan SOP (Standard Operating Prosedure).', ''),
  (54, 'Operation', 0.25, '3.4. Unload Proses', '3.4.2.', 'Semua dokumen barang masuk seperti SPB (Surat Pengiriman Barang) dan Manifest lengkap dan sesuai.', ''),
  (55, 'Operation', 0.25, '3.5. BA Claim & Pica ketika ada ketidaksesuaian', '3.5.1.', 'Setiap barang yang diajukan dalam proses klaim sudah sesuai dengan SOP (Berita Acara Klaim dan PICA).', ''),
  (56, 'Operation', 0.25, '3.6. Menempatkan Colly / Case ke kaveling sesuai tujuan', '3.6.1.', 'Barang ditempatkan di kaveling yang sesuai berdasarkan tujuan pengiriman (domestik, internasional, atau berdasarkan rute).', ''),
  (57, 'Operation', 0.25, '3.6. Menempatkan Colly / Case ke kaveling sesuai tujuan', '3.6.2.', 'Setiap Coli/Case yang ada di kaveling area intransit sudah dilengkapi dengan label tujuan pengiriman.', ''),
  (58, 'Operation', 0.25, '3.6. Menempatkan Colly / Case ke kaveling sesuai tujuan', '3.6.3.', 'Barang dengan prioritas tinggi (urgent) yang ada di kaveling area intransit sudah tertempel label EO/RSPD.', ''),
  (59, 'Operation', 0.25, '3.7. SOP atau WI', '3.7.1.', 'Semua SOP/WI yang relevan dengan aktivitas di HUB tertempel di area HUB dan mudah diakses oleh seluruh staff (dilihat dan dibaca).', ''),
  (60, 'Operation', 0.25, '3.7. SOP atau WI', '3.7.2.', 'Adanya KPI (Key Performance Indicators) yang ditetapkan untuk mengukur efektivitas SOP/WI.', ''),
  (61, 'Operation', 0.25, '3.8. GR Intransit', '3.8.1.', 'Prosedur penerimaan barang intransit diproses menggunakan sistem (PDT/SAP).', ''),
  (62, 'Operation', 0.25, '3.9. Proses QI', '3.9.1.', 'Dilakukan proses pengecekan kualitas dan kuantitas Case/Coli setiap barang yang masuk ke HUB.', ''),
  (63, 'Operation', 0.25, '3.10. Proses BAST dengan Driver', '3.10.1.', 'Prosedur BAST dengan pihak transporter sudah sesuai dengan SOP nya (PIC HUB, Petugas Security dan Driver Ekspedisi menandatangani Manifest dan memberi cap stempel).', ''),
  (64, 'Operation', 0.25, '3.11. Update data Incoming By Template (Report)', '3.11.1.', 'Laporan data incoming diisi sesuai prosedure pengisiannya di dalam template yang sudah tersedia.', ''),
  (65, 'Operation', 0.25, '3.12. Update data Outgoing By Template (Report)', '3.12.1.', 'Template diperiksa dan diperbarui secara berkala untuk memastikan relevansi dan efektivitasnya serta mudah diakses oleh staff.', ''),
  (66, 'Operation', 0.25, '3. 13. Update data Load Factor By Template (Report)', '3.13.1.', 'Template yang digunakan untuk mencatat load factor sesuai dengan standar yang ditetapkan oleh perusahaan.', ''),
  (67, 'Operation', 0.25, '3.14. Lead Time Proses (EO,RSPD) Max 1x24 Jam', '3.14.1.', 'Target Lead Time proses untuk tipe order barang Emergency (EO/RSPD) harus terproses 1x24 jam.', ''),
  (68, 'Operation', 0.25, '3.15. Lead Time Proses (SEO,BOH,SO) Max 3x24 Jam', '3.15.1.', 'Target Lead Time proses untuk tipe order barang  SEO,BOH,SO harus terproses 3x24 jam.', ''),
  (69, 'Operation', 0.25, '3.16. Pending Shipment', '3.16.1.', 'Atas pengiriman yang tertunda (tidak sesuai dengan target Lead Time) tercatat dengan benar dan baik di dalam template yang sudah disediakan.', ''),
  (70, 'Operation', 0.25, '3.16. Pending Shipment', '3.16.2.', 'Terdapat laporan dalam bentuk PICA atas permasalahan yang ada di HUB (target KPI yang tidak tercapai, issue pengiriman, dll).', ''),
  (71, 'Operation', 0.25, '3.17. Load Factor', '3.17.1.', 'Terdapat report Load Factor yang terupdate secara berkala di dalam template yang sudah ditentukan.', ''),
  (72, 'Operation', 0.25, '3.18. Stiker EO', '3.18.1.', 'Stiker EO/RSPD tertempel dibarang dengan status pengiriman emergency.', ''),
  (73, 'Operation', 0.25, '3.19. Proses Loading', '3.19.1.', 'Proses loading sesuai dengan SOP (Standard Operating Prosedure).', ''),
  (74, 'Operation', 0.25, '3.20. Proses Loading', '3.20.1.', 'Kapasitas muatan kendaraan yang akan digunakan untuk pengiriman sudah sesuai dengan kapasitas maksimalnya.', ''),
  (75, 'Operation', 0.25, '3.21. Create Manifest', '3.21.1.', 'Dokumen manifest dicetak secara sistem (SAP).', ''),
  (76, 'Operation', 0.25, '3.21. Create Manifest', '3.21.2.', 'Manifest sistem dan SPB dari Warehouse pengirim tersedia sebagai prosedure kelengkapan dokumen pengiriman.', ''),
  (77, 'Operation', 0.25, '3.22. Seal Container/Gembok', '3.22.1.', 'Terdapat seal atau gembok di setiap armada kendaraan ekspedisi yang menjadi standard operasional pengiriman.', ''),
  (78, 'People', 0.2, '4.1. Struktur Organisasi', '4.1.1.', 'Terdapat struktur organisasi dan tanggung jawab pekerjaan (job description) yang diketahui oleh seluruh tim yang ada di HUB.', ''),
  (79, 'People', 0.2, '4.1. Struktur Organisasi', '4.1.2.', 'Struktur organisasi dan tanggung jawab pekerjaan (job description) dapat dilihat/diakses oleh seluruh tim yang ada di HUB.', ''),
  (80, 'People', 0.2, '4.2. Job Description', '4.2.1.', 'Setiap Staff mengikuti tanggung jawab pekerjaan (job description) dan menjalankan tugas sesuai dengan yang telah ditetapkan.', ''),
  (81, 'People', 0.2, '4.3. Jumlah Staff', '4.3.1.', 'Jumlah staff yang ada sesuai dengan kebutuhan operasional HUB.', ''),
  (82, 'People', 0.2, '4.4. Competency Assesment', '4.4.1.', 'Proses penilaian kompetensi dilakukan dengan metode yang objektif dan adil serta kriteria kompetensi yang dinilai sesuai dengan kebutuhan dan tanggung jawab setiap posisi.', ''),
  (83, 'People', 0.2, '4.4. Competency Assesment', '4.4.2.', 'Program pengembangan kompetensi dirancang dan dilaksanakan berdasarkan hasil penilaian kompetensi.', ''),
  (84, 'People', 0.2, '4.5. Schedule Training', '4.5.1.', 'Pelatihan yang dijadwalkan secara berkala dan mencakup pelatihan yang relevan dengan kebutuhan pengembangan kompetensi karyawan di HUB.', ''),
  (85, 'People', 0.2, '4.5. Schedule Training', '4.5.2.', 'Jadwal pelatihan tidak mengganggu produktivitas staff dan sesuai dengan jam kerja, sehingga staff dapat hadir dalam pelatihan yang sudah dijadwalkan.', ''),
  (86, 'People', 0.2, '4.6. Cross Training', '4.6.1.', 'Terdapat program cross training (pelatihan lintas fungsi) dilaksanakan di perusahaan sesuai dengan rencana untuk membantu mengatasi kekosongan posisi di HUB.', ''),
  (87, 'People', 0.2, '4.6. Cross Training', '4.6.2.', 'Materi cross training mencakup keterampilan dan pengetahuan yang relevan untuk berbagai posisi di HUB.', ''),
  (88, 'Continuous Improvements', 0.15, '5.1. KPI Dasboard', '5.1.1.', 'Terdapat dashboard Key Performance Indicators (KPI) yang diupdate secara berkala.', ''),
  (89, 'Continuous Improvements', 0.15, '5.2. Morning Meeting', '5.2.1.', 'Morning meeting (P5M) dilakukan secara rutin setiap hari kerja untuk membahas perkembangan operasional harian.', ''),
  (90, 'Continuous Improvements', 0.15, '5.3. Pic KPI Dasboard', '5.3.1.', 'Terdapat dashboard KPI (Key Performance Indicator) yang dapat diakses oleh pihak yang berkepentingan dan data yang ditampilkan valid atau dapat dipercayai dan mudah dipahami.', ''),
  (91, 'Continuous Improvements', 0.15, '5.4. Visi,Misi dan kebijakan Mutu', '5.4.1.', 'Terdapat visi dan misi perusahaan dan dipublikasikan dengan jelas di area kerja.', ''),
  (92, 'Continuous Improvements', 0.15, '5.5. Weekly meeting', '5.5.1.', 'Terdapat rapat secara rutin (weekly/monthly) untuk membahas pencapaian KPI HUB.', ''),
  (93, 'Continuous Improvements', 0.15, '5.6. Notulen Transport Meeting', '5.6.1.', 'Adanya notulensi dari setiap rapat yang didistribusikan kepada semua pihak yang berkepentingan.', '')
ON CONFLICT (no) DO UPDATE SET dimension = EXCLUDED.dimension, weight = EXCLUDED.weight, element = EXCLUDED.element, sub_element = EXCLUDED.sub_element, description = EXCLUDED.description;

-- Berikan hak akses penuh ke role API Supabase (anon & authenticated)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE
  app_users,
  master_checklist,
  master_hub,
  audit_data,
  summary_submit
TO anon, authenticated;

-- Tambahan v5: Kolom Email PIC HUB & Tabel Log Pengiriman Notifikasi Kuartalan
ALTER TABLE master_hub ADD COLUMN IF NOT EXISTS pic_email TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS email_logs (
  id BIGSERIAL PRIMARY KEY,
  tahun INT NOT NULL,
  kuartal TEXT NOT NULL,
  hub_code TEXT NOT NULL,
  hub_name TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  status TEXT NOT NULL,
  error_message TEXT DEFAULT '',
  sent_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE email_logs DISABLE ROW LEVEL SECURITY;
GRANT ALL PRIVILEGES ON TABLE email_logs TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Reload schema cache PostgREST agar kolom baru langsung terbaca API
NOTIFY pgrst, 'reload schema';
