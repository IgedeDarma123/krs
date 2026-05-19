# RANCANGAN ARSITEKTUR SISTEM KRS AKADEMIK (SIADEK)

## 1. PRD (Product Requirements Document) Sistem
Sistem Informasi Akademik (SIADEK) Cloud adalah platform berbasis web untuk mengelola Rencana Studi (KRS) mahasiswa secara terintegrasi antara Mahasiswa, Dosen Pembimbing Akademik (PA), dan Admin/Pegawai.

### Fitur Utama:
- **Autentikasi & Otorisasi**: Login via Google & Email/Password dengan 3 role (Admin, Dosen, Mahasiswa).
- **Manajemen Data Master (Admin)**: CRUD Data Dosen, Mahasiswa, Mata Kuliah, Jadwal Kuliah, dan Kelas.
- **Workflow KRS (Mahasiswa)**: Memilih jadwal kuliah, monitoring total SKS, dan pengajuan KRS ke Dosen PA.
- **Workflow Persetujuan (Dosen)**: Review pengajuan KRS mahasiswa bimbingan, verifikasi SKS, serta Approval/Rejection.
- **Reporting**: Preview KRS digital yang siap cetak.

## 2. Iterasi PRD (Development Roadmap)
- **Iterasi 1 (Foundational)**: Setup Firebase, Auth, dan skema database dasar.
- **Iterasi 2 (Admin Console)**: Dashboard untuk mengelola data master agar sistem bisa berjalan.
- **Iterasi 3 (Student Journey)**: Flow pemilihan KRS, validasi batas SKS (maks 24).
- **Iterasi 4 (Dosen Loop)**: Panel approval dan sinkronisasi data bimbingan.
- **Iterasi 5 (Optimization)**: Pencarian fuzzy, kalkulasi SKS dinamis, dan UI Polish.

## 3. Architecture Decision Record (ADR)
- **Stack**: Next.js 15 (App Router) + TypeScript.
- **Database**: Cloud Firestore (NoSQL). *Alasan: Real-time, scalable, dan integrasi mulus dengan Firebase Auth.*
- **State Management**: React Context/Hooks. *Alasan: Aplikasi bersifat modular dan data tersentralisasi di Firestore.*
- **UI/UX**: Tailwind CSS + Lucide Icons + Motion (Framer). *Alasan: Kecepatan development dan desain "Swiss-Modern" yang clean.*

## 4. Fase Implementasi
- **Fase 0**: Inisialisasi Project & Environment Variables.
- **Fase 1**: Core Components & Firebase Config.
- **Fase 2**: Backend Logic (Server Actions / API Routes / DB Actions).
- **Fase 3**: Frontend UI (Slicing Components, Layouting).
- **Fase 4**: Integration & Data Persistence.

## 5. Stack Teknologi
- **Frontend**: React 19, Next.js 15, Tailwind CSS V4.
- **Backend API**: Next.js Server Components & Server Actions.
- **Database**: Google Cloud Firestore.
- **Auth**: Firebase Authentication (OAuth Google & Email).
- **Icons**: Lucide React.
- **Animation**: Motion (Framer Motion).

## 6. Skema Database (Firestore Collections)
- `/users`: Profile user, email, role, uid.
- `/mahasiswa`: NIM, nama, email, referensi dosenId.
- `/dosen`: NIDN, nama, email.
- `/mataKuliah`: Kode, Nama, SKS.
- `/jadwal`: referensi mkId, hari, jam, ruang.
- `/krs`: referensi mahasiswaId, items (array jadwalId), totalSks, status.
- `/registrationTokens`: Token unik untuk aktivasi role akun baru.

## 7. Kamus Data (Table/Collection Key Fields)
| Collection | Field | Type | Description |
|------------|-------|------|-------------|
| **KRS** | `mahasiswaId` | String | UID Firebase User (Mahasiswa) |
| | `items` | Array<String> | List ID Jadwal yang dipilih |
| | `totalSks` | Number | Total akumulasi SKS |
| | `status` | String | 'pending', 'approved', 'rejected' |
| **MK** | `kode` | String | Kode MK unik (misal: IF101) |
| | `sks` | Number | Bobot SKS mata kuliah |

## 8. Alur Data (Data Flow)
1. **Pendaftaran**: User login -> Input Token -> Role Assigned.
2. **KRS Flow**: Mahasiswa pilih Jadwal -> `saveKRS()` ke Firestore -> Status: 'pending'.
3. **Approval Flow**: Dosen filter bimbingan -> Fetch records dari Firestore -> `updateKRSStatus()` -> Status: 'approved'.

## 9. Strategi Caching & Modularisasi
- **Caching**: Menggunakan Firestore Persistence & `onSnapshot` (opsional) untuk update real-time. Data MK & Jadwal diload di level dashboard.
- **Modularisasi**:
  - `/components`: UI Atom (Table, Modal, Input).
  - `/lib`: Database Repositories (`db-actions.ts`), Utility functions.
  - `/app`: Pages & Layouts.

## 10. Autentikasi & RBAC
- **Auth**: Firebase Auth (Client Side SDK).
- **RBAC**: Middleware di `db-actions.ts` mengecek field `role` pada document `/users/{uid}` sebelum mengizinkan pengunduhan data sensitif.

---

## PROMPT FASE (Untuk AI Studio)

### Fase 0: Prompting Awal
> "Buatlah inisialisasi project sistem KRS dengan Next.js 15 dan Firebase. Susun folder /lib/firebase.ts untuk config dan /lib/db-actions.ts untuk CRUD dasar. Siapkan interface TypeScript untuk Mahasiswa, Dosen, MK, dan KRS."

### Fase 1: Inisialisasi Arsitektur
> "Implementasikan fungsi syncUserProfile yang akan mencocokkan email user login dengan data Mahasiswa/Dosen di Firestore. Tambahkan sistem Token Aktivasi agar user baru bisa memilih role mereka (RBAC)."

### Fase 2: Bangun Logic Data (Repository Layer)
> "Buat fungsi di db-actions.ts untuk getMyKRS, saveKRS, dan updateKRSStatus. Pastikan saveKRS mendukung update record jika sudah ada pengajuan sebelumnya."

### Fase 3: Bangun UI Frontend (Mahasiswa & Dosen)
> "Buat MahasiswaDashboard yang menampilkan katalog jadwal dan form pemilihan KRS. Secara paralel, buat DosenDashboard yang bisa memfilter mahasiswa bimbingan dan memberikan persetujuan KRS."
