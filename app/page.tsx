'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  UserSquare2, 
  Plus, 
  Search, 
  FileText, 
  BarChart3, 
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Database,
  Activity,
  Mail,
  Edit2,
  Trash2,
  Settings,
  X,
  Loader2,
  AlertTriangle,
  RefreshCw,
  LogIn,
  LogOut,
  GraduationCap,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckCircle,
  Clock,
  Layers,
  ShieldCheck,
  Bell,
  UserPlus,
  Eye,
  Printer,
  Layout,
  User
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { auth, db } from '@/lib/firebase';
import { collection, getDocs } from 'firebase/firestore';
import { 
  syncUserProfile, 
  UserProfile,
  getDosenList,
  getMahasiswaList,
  getMataKuliahList,
  getJadwalList,
  getPegawaiList,
  getKelasList,
  getMyKRS,
  saveKRS,
  updateKRSStatus,
  createDosen,
  createMahasiswa,
  createMataKuliah,
  createJadwal,
  createPegawai,
  createKelas,
  deleteRecord,
  updateRecord,
  createToken,
  verifyToken,
  useToken,
  getTokens,
  activateUserRole,
  getPendingUsers,
  deleteUser,
  Dosen,
  Mahasiswa,
  MataKuliah,
  Jadwal,
  KRS,
  Pegawai,
  Kelas
} from '@/lib/db-actions';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginMode, setLoginMode] = useState<'google' | 'email'>('google');
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const profile = await syncUserProfile(firebaseUser);
        setUser(profile);
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error(err);
      alert('Gagal login dengan Google.');
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (isRegister) {
        const res = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(res.user, { displayName: name });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      console.error(err);
      let message = 'Terjadi kesalahan pada autentikasi.';
      if (err.code === 'auth/invalid-credential') {
        message = isRegister 
          ? 'Email atau Password tidak valid. Pastikan format email benar dan password minimal 6 karakter.'
          : 'Email atau Password salah. Jika Anda baru pertama kali, silahkan pilih menu "Registrasi" dan gunakan email terdaftar (misal: pegawai1@gmail.com).';
      } else if (err.code === 'auth/email-already-in-use') {
        message = 'Email ini sudah terdaftar. Silahkan Login.';
      } else if (err.code === 'auth/weak-password') {
        message = 'Password terlalu lemah (minimal 6 karakter).';
      } else if (err.code === 'auth/user-not-found') {
        message = 'Email belum terdaftar. Silahkan Registrasi terlebih dahulu.';
      }
      alert(message);
    }
  };

  const handleLogout = () => signOut(auth);

  const seedData = async () => {
    try {
      console.log('Starting intelligent seed process...');
      
      // 0. CLEAN OLD KRS DATA FIRST (to ensure 12 SKS is seen)
      const testIds = ['mhs@example.com', 'srikheart', 'budi mahasiswa', '2024001', 'budi'];
      if (user && user.uid) testIds.push(user.uid);
      if (user && user.email) testIds.push(user.email);

      console.log('Cleaning old KRS data for:', testIds);
      for (const tid of testIds) {
        const oldKrs = await getMyKRS(tid);
        for (const ok of oldKrs) {
          if (ok.id) await deleteRecord('krs', ok.id);
        }
      }

      // 1. Dosen
      const existingDosen = await getDosenList();
      let dRefId = existingDosen.find(d => d.nidn === '12345678')?.id;
      if (!dRefId) {
        const res = await createDosen({
          nama: 'Dr. Ahmad Dosen, M.T.',
          nidn: '12345678',
          email: 'dosen@example.com'
        });
        dRefId = res?.id;
      }
      
      // 2. Mahasiswa
      const existingMhs = await getMahasiswaList();
      if (!existingMhs.some(m => m.nim === '2024001')) {
        await createMahasiswa({
          nama: 'Budi Mahasiswa',
          nim: '2024001',
          email: 'mhs@example.com',
          dosenId: dRefId || 'manual-id'
        });
      }

      // Update current user to be in the same Dosen bimbingan if they are mahasiswa
      if (user && user.role === 'mahasiswa' && user.uid) {
        const mhsProfiles = await getMahasiswaList();
        const myProfile = mhsProfiles.find(m => m.userId === user.uid || m.email === user.email);
        if (myProfile && myProfile.id) {
          await updateRecord('mahasiswa', myProfile.id, { dosenId: dRefId });
        }
      }

      // 3. MKs
      const mksToSeed = [
        { kode: 'IF101', nama: 'Pemrograman Web', sks: 3 },
        { kode: 'IF201', nama: 'Algoritma & Struktur Data', sks: 3 },
        { kode: 'IF202', nama: 'Basis Data Terdistribusi', sks: 2 },
        { kode: 'MK001', nama: 'Bahasa Inggris Profesi', sks: 2 },
        { kode: 'MK002', nama: 'Pendidikan Pancasila', sks: 2 }
      ];

      const existingMksList = await getMataKuliahList();
      const mkMap = new Map();
      for (const item of mksToSeed) {
        let mkId = existingMksList.find(m => m.kode === item.kode)?.id;
        if (!mkId) {
          const res = await createMataKuliah(item);
          mkId = res?.id;
        }
        mkMap.set(item.kode, mkId);
      }

      // 4. Jadwal
      const existingJadwal = await getJadwalList();
      const scheduleIds: string[] = [];
      const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
      
      let dayIdx = 0;
      for (const [kode, mkId] of Array.from(mkMap.entries())) {
        let jId = existingJadwal.find(j => j.mkId === mkId && j.dosenId === dRefId)?.id;
        if (!jId) {
          const res = await createJadwal({
            mkId: mkId,
            kelasId: 'A101',
            hari: days[dayIdx % days.length],
            jam: '08:00 - 10:00',
            ruang: 'R. Kuliah 101',
            dosenId: dRefId || 'manual-dosen'
          });
          jId = res?.id;
        }
        if (jId) scheduleIds.push(jId);
        dayIdx++;
      }

      // 5. KRS (The critical part)
      const krsPayload = {
        semester: '2024/2025 Ganjil',
        items: scheduleIds,
        totalSks: 12,
        status: 'pending' as const
      };

      for (const tid of testIds) {
        await saveKRS({
          ...krsPayload,
          mahasiswaId: tid,
        });
      }
      
      alert('DATABASE UPDATED: 12 SKS (5 Mata Kuliah) telah disuntikkan ke sistem untuk semua akun demo dan akun Anda saat ini. Halaman akan memuat ulang.');
    } catch (err) {
      console.error(err);
      alert('Gagal seed data: ' + (err as Error).message);
    }
  };

  if (authLoading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600 mb-4" />
        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Inisialisasi Sistem...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#F8FAFC] flex-col gap-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 rounded-[32px] shadow-2xl border border-slate-100 w-full max-w-md"
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-100">
              <GraduationCap className="text-white w-10 h-10" />
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tighter">Sistem KRS Akademik</h1>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">Portal Integrasi Mahasiswa & Dosen</p>
          </div>

          {loginMode === 'google' ? (
            <div className="space-y-4">
              <button 
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-100 text-slate-700 font-bold py-4 rounded-2xl hover:bg-slate-50 transition-all active:scale-95"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
                Masuk dengan Google
              </button>
              <button 
                onClick={() => setLoginMode('email')}
                className="w-full text-slate-400 text-[10px] font-black uppercase tracking-widest hover:text-indigo-600 transition-colors"
              >
                Atau gunakan Email & Password
              </button>
            </div>
          ) : (
            <form onSubmit={handleEmailAuth} className="space-y-4">
              {isRegister && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nama Lengkap</label>
                  <input required value={name} onChange={e => setName(e.target.value)} type="text" className="w-full bg-slate-50 border border-slate-100 p-4 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Email Address</label>
                <input required value={email} onChange={e => setEmail(e.target.value)} type="email" className="w-full bg-slate-50 border border-slate-100 p-4 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Security Code (Password)</label>
                <input required value={password} onChange={e => setPassword(e.target.value)} type="password" className="w-full bg-slate-50 border border-slate-100 p-4 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
              </div>
              <button className="w-full bg-slate-900 text-white font-black py-4 rounded-2xl text-xs uppercase tracking-widest shadow-xl shadow-slate-200 hover:bg-indigo-600 transition-all">
                {isRegister ? 'Buat Akun Sekarang' : 'Masuk ke Dashboard'}
              </button>
              <div className="flex flex-col gap-2 pt-4">
                <button 
                  type="button"
                  onClick={() => setIsRegister(!isRegister)}
                  className="text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline"
                >
                  {isRegister ? 'Sudah punya akun? Login' : 'Belum punya akun? Registrasi'}
                </button>
                <button 
                  type="button"
                  onClick={() => setLoginMode('google')}
                  className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600"
                >
                  Kembali ke Google Login
                </button>
                
                <div className="mt-4 pt-4 border-t border-slate-50 flex flex-col items-center gap-2">
                  <p className="text-[9px] text-slate-300 font-bold uppercase tracking-widest leading-relaxed text-center">
                    Jika pertama kali: Gunakan email <span className="text-indigo-600">pegawai1@gmail.com</span> di menu Registrasi.
                  </p>
                  <button 
                    type="button"
                    onClick={seedData}
                    className="text-[9px] font-black text-slate-300 uppercase tracking-widest hover:text-indigo-600 transition-colors"
                  >
                    [ Inisialisasi Database ]
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="mt-10 pt-6 border-t border-slate-100 text-center">
            <p className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">Powered by Next.js 15 & Cloud Firestore</p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-[#F1F5F9]">
      {/* Universal Header */}
      <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0 z-50">
        <div className="flex items-center gap-4">
          <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-100">
            <GraduationCap className="text-white w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-black text-slate-900 tracking-tight leading-none uppercase">Sistem KRS</h1>
            <div className="flex items-center gap-1.5 mt-1">
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase text-white ${
                user.role === 'admin' ? 'bg-red-500' : user.role === 'dosen' ? 'bg-indigo-500' : 'bg-emerald-500'
              }`}>
                {user.role}
              </span>
              <span className="text-[10px] text-slate-400 font-bold uppercase">Online</span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-end">
            <p className="text-xs font-bold text-slate-900">{user.displayName}</p>
            <p className="text-[10px] text-slate-500 font-medium">{user.email}</p>
          </div>
          <button 
            onClick={handleLogout}
            className="p-2 text-slate-400 hover:text-red-500 transition-colors bg-slate-50 rounded-full border border-slate-100"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {user.role === 'admin' && <AdminDashboard onSeed={seedData} />}
      {user.role === 'mahasiswa' && <MahasiswaDashboard user={user} />}
      {user.role === 'dosen' && <DosenDashboard user={user} onSeed={seedData} />}
      {!user.role && <RoleActivationScreen user={user} onActivated={setUser} />}
    </div>
  );
}

// --- ACTIVATION SCREEN ---
function RoleActivationScreen({ user, onActivated }: { user: UserProfile, onActivated: (u: UserProfile) => void }) {
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleActivation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const tokenDoc = await verifyToken(token, user.email);
      if (!tokenDoc) {
        alert('Token tidak valid untuk email Anda atau sudah digunakan.');
        return;
      }
      
      await activateUserRole(user.uid, tokenDoc.role, user.displayName || 'User');
      await useToken(tokenDoc.id!);
      
      // Sync immediately without reload
      const updatedProfile = await syncUserProfile(auth.currentUser);
      onActivated(updatedProfile);
      alert('Akun berhasil diaktivasi sebagai ' + tokenDoc.role + '!');
    } catch (err) {
      console.error(err);
      alert('Gagal aktivasi akun.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-6 bg-slate-50">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white p-10 rounded-[40px] shadow-2xl border border-slate-100 text-center"
      >
        <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <ShieldCheck className="text-amber-500 w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black text-slate-800 tracking-tight">Aktivasi Akun</h2>
        <p className="text-slate-500 text-sm mt-2 mb-8 leading-relaxed">
          Akun Anda belum aktif. Silahkan masukkan <b>Token Registrasi</b> yang diberikan oleh Admin/Pegawai untuk mengaktifkan akses Anda.
        </p>

        <form onSubmit={handleActivation} className="space-y-4">
          <div className="space-y-1.5 text-left">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Token Aktivasi</label>
            <input 
              required 
              value={token} 
              onChange={e => setToken(e.target.value.toUpperCase())} 
              type="text" 
              placeholder="CONTOH: ABCD-123"
              className="w-full bg-slate-50 border border-slate-200 p-4 rounded-2xl text-sm font-mono font-bold focus:ring-2 focus:ring-indigo-500 outline-none text-center tracking-widest" 
            />
          </div>
          <button 
            disabled={loading}
            className="w-full bg-indigo-600 text-white text-xs font-black py-4 rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-50 uppercase tracking-widest"
          >
            {loading ? 'Memproses...' : 'Aktifkan Akun Saya'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

// --- SUB-DASHBOARDS ---

function AdminDashboard({ onSeed }: { onSeed?: () => Promise<void> }) {
  const [activeTab, setActiveTab] = useState<'dosen'|'mhs'|'mk'|'jadwal'|'pegawai'|'kelas'|'tokens'|'pending'>('pending');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<any>({});
  const [dosenList, setDosenList] = useState<Dosen[]>([]);
  const [mkList, setMkList] = useState<MataKuliah[]>([]);
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'dosen') {
        const list = await getDosenList();
        setData(list);
        setDosenList(list);
      } else if (activeTab === 'mhs') {
        const [mList, dList] = await Promise.all([getMahasiswaList(), getDosenList()]);
        setData(mList);
        setDosenList(dList);
      }
      else if (activeTab === 'mk') {
        const list = await getMataKuliahList();
        setData(list);
        setMkList(list);
      } else if (activeTab === 'jadwal') {
        const [sch, mkL, dL, kL] = await Promise.all([
          getJadwalList(),
          getMataKuliahList(),
          getDosenList(),
          getKelasList()
        ]);
        setData(sch);
        setMkList(mkL);
        setDosenList(dL);
        setKelasList(kL);
      } else if (activeTab === 'pegawai') setData(await getPegawaiList());
      else if (activeTab === 'kelas') setData(await getKelasList());
      else if (activeTab === 'tokens') {
        const tokens = await getTokens();
        setData(tokens.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)));
      } else if (activeTab === 'pending') {
        const users = await getPendingUsers();
        setData(users);
        setPendingCount(users.length);
      }
      
      // Sync pending count to show badge even in other tabs
      if (activeTab !== 'pending') {
        const pUsers = await getPendingUsers();
        setPendingCount(pUsers.length);
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, [activeTab]);

  const getCollectionName = (tab: string) => {
    const map: Record<string, string> = {
      mhs: 'mahasiswa',
      mk: 'mataKuliah',
      tokens: 'registrationTokens',
      dosen: 'dosen',
      pegawai: 'pegawai',
      kelas: 'kelas',
      jadwal: 'jadwal',
      pending: 'users'
    };
    return map[tab] || tab;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const coll = getCollectionName(activeTab);
      if (formData.id || formData.uid) {
        await updateRecord(coll, formData.id || formData.uid, formData);
      } else {
        if (activeTab === 'dosen') await createDosen(formData);
        else if (activeTab === 'mhs') await createMahasiswa(formData);
        else if (activeTab === 'mk') await createMataKuliah(formData);
        else if (activeTab === 'jadwal') await createJadwal(formData);
        else if (activeTab === 'pegawai') await createPegawai(formData);
        else if (activeTab === 'kelas') await createKelas(formData);
        else if (activeTab === 'tokens') await createToken(formData.role, formData.targetEmail);
      }
      
      setIsModalOpen(false);
      setFormData({});
      loadData();
    } catch (err) {
      alert('Gagal menyimpan data.');
    }
  };

  const handleEdit = (item: any) => {
    setFormData(item);
    setIsModalOpen(true);
  };

  const handleDelete = async (targetId: string, targetType: string) => {
    console.log(`[DELETE] Process started for ${targetType}/${targetId}`);
    if (!targetId) {
      console.error('[DELETE] Failed: No ID provided');
      return;
    }

    // Instant UI feedback (Optimistic Update)
    setData(prev => prev.filter(i => (i.id || i.uid) !== targetId));
    
    try {
      const coll = getCollectionName(targetType);
      
      if (targetType === 'pending') {
        await deleteUser(targetId);
      } else {
        await deleteRecord(coll, targetId);
      }
      
      console.log(`[DELETE] Successfully removed ${targetId} from ${targetType}`);
      // No alert for success to make it feel instant as requested
    } catch (err: any) {
      console.error('[DELETE] Operation failed:', err);
      // Revert if failed
      alert(`Gagal menghapus data: ${err.message || 'Izin ditolak'}`);
      await loadData();
    }
  };

  const handleGenerateTokenForPending = async (userItem: UserProfile, role: 'mahasiswa' | 'dosen' | 'admin') => {
    const token = await createToken(role, userItem.email);
    alert(`Token ${role.toUpperCase()} Berhasil Dibuat untuk ${userItem.email}: ${token}\n\nSilahkan berikan token ini kepada user terkait.`);
    setActiveTab('tokens');
  };

  return (
    <div className="flex flex-1 overflow-hidden">
      <div className="w-64 bg-white border-r border-slate-200 p-6 flex flex-col gap-1">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-4">Core Management</p>
        <div className="relative">
          <SidebarItem active={activeTab === 'pending'} icon={<Bell size={16}/>} label="Permintaan Akun" onClick={() => setActiveTab('pending')} />
          {pendingCount > 0 && <span className="absolute top-2.5 right-3 w-5 h-5 bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white shadow-sm pointer-events-none">{pendingCount}</span>}
        </div>
        <SidebarItem active={activeTab === 'dosen'} icon={<Users size={16}/>} label="Data Dosen" onClick={() => setActiveTab('dosen')} />
        <SidebarItem active={activeTab === 'mhs'} icon={<UserSquare2 size={16}/>} label="Data Mahasiswa" onClick={() => setActiveTab('mhs')} />
        <SidebarItem active={activeTab === 'mk'} icon={<BookOpen size={16}/>} label="Mata Kuliah" onClick={() => setActiveTab('mk')} />
        <SidebarItem active={activeTab === 'jadwal'} icon={<Calendar size={16}/>} label="Jadwal Kuliah" onClick={() => setActiveTab('jadwal')} />
        <SidebarItem active={activeTab === 'pegawai'} icon={<ShieldCheck size={16}/>} label="Data Pegawai" onClick={() => setActiveTab('pegawai')} />
        <SidebarItem active={activeTab === 'kelas'} icon={<Database size={16}/>} label="Master Kelas" onClick={() => setActiveTab('kelas')} />
        
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-4 mt-6">Auth & Security</p>
        <SidebarItem active={activeTab === 'tokens'} icon={<Activity size={16}/>} label="Token Registrasi" onClick={() => setActiveTab('tokens')} />
      </div>
      <main className="flex-1 overflow-auto p-8 bg-slate-50">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Manajemen {activeTab === 'pending' ? 'Permintaan Akun' : activeTab}</h2>
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-1">Sistem Informasi Akademik</p>
          </div>
          <div className="flex items-center gap-3">
            {activeTab !== 'pending' && (
            <button 
              onClick={() => { setFormData({}); setIsModalOpen(true); }}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest shadow-xl shadow-indigo-100 hover:scale-105 transition-transform"
            >
              <Plus size={16}/> Tambah Data
            </button>
          )}
          </div>
        </div>
        {loading ? <TableLoader /> : <DataTable items={data} type={activeTab} onEdit={handleEdit} onDelete={(id) => handleDelete(id, activeTab)} onGenerateToken={activeTab === 'pending' ? handleGenerateTokenForPending : undefined} />}
      </main>

      {/* Admin CRUD Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{scale:0.95,opacity:0}} animate={{scale:1,opacity:1}} exit={{scale:0.95,opacity:0}} className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-white/20">
              <div className="p-6 bg-slate-900 flex justify-between items-center text-white">
                <span className="font-black text-xs uppercase tracking-widest">Form Input {activeTab}</span>
                <button onClick={() => setIsModalOpen(false)} className="hover:rotate-90 transition-transform"><X size={20}/></button>
              </div>
              <form onSubmit={handleSubmit} className="p-8 space-y-5">
                {activeTab === 'mk' ? (
                  <>
                    <Input label="Kode MK" value={formData.kode} onChange={v => setFormData({...formData, kode: v})} />
                    <Input label="Nama Mata Kuliah" value={formData.nama} onChange={v => setFormData({...formData, nama: v})} />
                    <Input label="SKS" type="number" value={formData.sks} onChange={v => setFormData({...formData, sks: Number(v)})} />
                  </>
                ) : activeTab === 'dosen' ? (
                  <>
                    <Input label="NIDN" value={formData.nidn} onChange={v => setFormData({...formData, nidn: v})} />
                    <Input label="Nama Lengkap" value={formData.nama} onChange={v => setFormData({...formData, nama: v})} />
                    <Input label="Email" type="email" value={formData.email} onChange={v => setFormData({...formData, email: v})} />
                  </>
                ) : activeTab === 'mhs' ? (
                  <>
                    <Input label="NIM" value={formData.nim} onChange={v => setFormData({...formData, nim: v})} />
                    <Input label="Nama Lengkap" value={formData.nama} onChange={v => setFormData({...formData, nama: v})} />
                    <Input label="Email" type="email" value={formData.email} onChange={v => setFormData({...formData, email: v})} />
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Dosen PA</label>
                      <select required className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.dosenId} onChange={e => setFormData({...formData, dosenId: e.target.value})}>
                        <option value="">Pilih Dosen</option>
                        {dosenList.map(d => <option key={d.id} value={d.id}>{d.nama}</option>)}
                      </select>
                    </div>
                  </>
                ) : activeTab === 'pegawai' ? (
                  <>
                    <Input label="Nama Lengkap" value={formData.nama} onChange={v => setFormData({...formData, nama: v})} />
                    <Input label="Email" type="email" value={formData.email} onChange={v => setFormData({...formData, email: v})} />
                    <Input label="Bagian / Unit" value={formData.bagian} onChange={v => setFormData({...formData, bagian: v})} />
                  </>
                ) : activeTab === 'kelas' ? (
                  <>
                    <Input label="Nama Kelas/Ruang" value={formData.nama} onChange={v => setFormData({...formData, nama: v})} />
                    <Input label="Kapasitas" type="number" value={formData.kapasitas} onChange={v => setFormData({...formData, kapasitas: Number(v)})} />
                    <Input label="Lokasi Gedung" value={formData.lokasi} onChange={v => setFormData({...formData, lokasi: v})} />
                  </>
                ) : activeTab === 'tokens' ? (
                  <>
                    <Input label="Email Penerima" value={formData.targetEmail} onChange={v => setFormData({...formData, targetEmail: v})} />
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Role Token</label>
                      <select required className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})}>
                        <option value="">Pilih Role</option>
                        <option value="mahasiswa">Mahasiswa</option>
                        <option value="dosen">Dosen</option>
                        <option value="admin">Admin / Pegawai</option>
                      </select>
                    </div>
                    <p className="text-[10px] text-slate-400 italic">Hanya email di atas yang bisa menggunakan token ini.</p>
                  </>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Mata Kuliah</label>
                      <select required className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.mkId} onChange={e => setFormData({...formData, mkId: e.target.value})}>
                        <option value="">Pilih MK</option>
                        {mkList.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Dosen Pengampu</label>
                      <select required className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.dosenId} onChange={e => setFormData({...formData, dosenId: e.target.value})}>
                        <option value="">Pilih Dosen</option>
                        {dosenList.map(d => <option key={d.id} value={d.id}>{d.nama}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ruang / Kelas</label>
                      <select required className="w-full bg-slate-50 border border-slate-200 p-3 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none" value={formData.ruang} onChange={e => setFormData({...formData, ruang: e.target.value})}>
                        <option value="">Pilih Ruang</option>
                        {kelasList.map(k => <option key={k.id} value={k.nama}>{k.nama} ({k.lokasi})</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <Input label="Hari" placeholder="Contoh: Senin" value={formData.hari} onChange={v => setFormData({...formData, hari: v})} />
                      <Input label="Jam" placeholder="08:00 - 10:00" value={formData.jam} onChange={v => setFormData({...formData, jam: v})} />
                    </div>
                  </>
                )}
                <button type="submit" className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all mt-6 active:scale-95">Simpan Record</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Input({ label, type = 'text', value, onChange, placeholder }: any) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</label>
      <input 
        required 
        type={type} 
        value={value || ''} 
        onChange={e => onChange(e.target.value)} 
        placeholder={placeholder}
        className="w-full bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
      />
    </div>
  );
}

function MahasiswaDashboard({ user }: { user: UserProfile }) {
  const [activeTab, setActiveTab] = useState<'krs' | 'mhs' | 'dosen' | 'mk'>('krs');
  const [krs, setKrs] = useState<KRS[]>([]);
  const [jadwal, setJadwal] = useState<Jadwal[]>([]);
  const [mk, setMk] = useState<MataKuliah[]>([]);
  const [mhsList, setMhsList] = useState<Mahasiswa[]>([]);
  const [dosenList, setDosenList] = useState<Dosen[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [selectedJadwalIds, setSelectedJadwalIds] = useState<string[]>([]);

  const loadData = async () => {
    setLoading(true);
    const [krsList, jadwalList, mkList, dList, students] = await Promise.all([
      getMyKRS(user.uid),
      getJadwalList(),
      getMataKuliahList(),
      getDosenList(),
      getMahasiswaList()
    ]);
    
    // Sort KRS by latest if available
    const sortedKrsList = [...krsList].sort((a, b) => {
      const timeA = a.updatedAt?.seconds || 0;
      const timeB = b.updatedAt?.seconds || 0;
      return timeB - timeA;
    });

    setKrs(sortedKrsList);
    setJadwal(jadwalList);
    setMk(mkList);
    setDosenList(dList);
    setMhsList(students);
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const totalSksSelected = useMemo(() => {
    return selectedJadwalIds.reduce((sum, jId) => {
      const j = jadwal.find(item => item.id === jId);
      const m = mk.find(item => item.id === j?.mkId);
      return sum + (m?.sks || 0);
    }, 0);
  }, [selectedJadwalIds, jadwal, mk]);

  const toggleJadwal = (id: string) => {
    setSelectedJadwalIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const handleQuickAdd = (mkId: string) => {
    // Pre-populate with existing items to prevent accidental overwriting
    const existingItems = krs.length > 0 ? krs[0].items : [];
    
    const relevantJadwal = jadwal.filter(j => j.mkId === mkId);
    if (relevantJadwal.length > 0) {
      const scheduleId = relevantJadwal[0].id!;
      // Merge unique items
      const newSelection = Array.from(new Set([...existingItems, ...selectedJadwalIds, scheduleId]));
      setSelectedJadwalIds(newSelection);
      setActiveTab('krs');
      setIsModalOpen(true);
    } else {
      alert('Jadwal untuk mata kuliah ini belum tersedia.');
    }
  };

  const [isSaving, setIsSaving] = useState(false);

  const handleSaveKRS = async () => {
    if (totalSksSelected === 0) return alert('Pilih minimal 1 mata kuliah!');
    if (totalSksSelected > 24) return alert('Maksimal 24 SKS!');
    
    setIsSaving(true);
    console.log('[KRS] Saving KRS for user:', user.uid, {
      items: selectedJadwalIds,
      sks: totalSksSelected
    });

    try {
      await saveKRS({
        id: krs.length > 0 ? krs[0].id : undefined, // Update existing if exists
        mahasiswaId: user.uid,
        semester: '2024/2025 Ganjil',
        items: selectedJadwalIds,
        totalSks: totalSksSelected,
        status: 'pending'
      });
      console.log('[KRS] Save successful');
      setSelectedJadwalIds([]);
      setIsModalOpen(false);
      await loadData();
      alert('KRS Berhasil diajukan! Menunggu persetujuan dosen pembimbing.');
    } catch (err: any) {
      console.error('[KRS] Save failed:', err);
      alert(`Gagal menyimpan KRS: ${err.message || 'Error tidak diketahui'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const getMkByJadwal = (id: string) => {
    if (!id) return null;
    const cleanId = id.trim();
    const j = jadwal.find(item => item.id === cleanId);
    if (j) {
      const subject = mk.find(m => m.id === j.mkId);
      if (subject) return subject;
    }
    return mk.find(m => 
      m.id === cleanId || 
      (m.kode && m.kode.toLowerCase().trim() === cleanId.toLowerCase()) ||
      (m.nama && m.nama.toLowerCase().trim() === cleanId.toLowerCase())
    );
  };

  return (
    <div className="flex flex-1 h-full overflow-hidden bg-slate-50">
      {/* Sidebar Mahasiswa */}
      <div className="w-64 bg-white border-r border-slate-200 p-6 flex flex-col gap-1 shrink-0">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-4">Kemahasiswaan</p>
        <SidebarItem active={activeTab === 'krs'} icon={<BookOpen size={16}/>} label="KRS Saya" onClick={() => setActiveTab('krs')} />
        <SidebarItem active={activeTab === 'mhs'} icon={<UserSquare2 size={16}/>} label="Daftar Mahasiswa" onClick={() => setActiveTab('mhs')} />
        <SidebarItem active={activeTab === 'dosen'} icon={<Users size={16}/>} label="Daftar Dosen" onClick={() => setActiveTab('dosen')} />
        <SidebarItem active={activeTab === 'mk'} icon={<GraduationCap size={16}/>} label="Mata Kuliah" onClick={() => setActiveTab('mk')} />
      </div>

      <div className="flex-1 flex flex-col gap-6 p-8 overflow-auto">
        {activeTab === 'krs' && (
          <div className="max-w-5xl w-full mx-auto">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2 uppercase">
                  <BookOpen className="text-indigo-600" /> Rencana Studi Semester
                </h2>
                <p className="text-slate-400 text-xs font-bold uppercase mt-1 tracking-widest">Tahun Akademik 2024/2025</p>
              </div>
              <div className="flex gap-2">
                {krs.length > 0 && (
                  <button 
                    onClick={() => setIsPreviewOpen(true)}
                    className="bg-white border border-slate-200 text-slate-600 px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-slate-50 transition-all flex items-center gap-2"
                  >
                    <Eye size={14} /> Preview KRS
                  </button>
                )}
                {krs.length === 0 && (
                  <button 
                    onClick={() => setIsModalOpen(true)}
                    className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest hover:scale-105 transition-transform shadow-xl shadow-indigo-100"
                  >
                    Susun KRS
                  </button>
                )}
              </div>
            </div>
            
            {loading ? <TableLoader /> : (
              <div className="space-y-6">
                {krs.length === 0 ? (
                  <div className="py-20 bg-white border border-slate-200 rounded-3xl text-center text-slate-400 shadow-sm transition-all duration-500 hover:border-indigo-100">
                    <Activity className="mx-auto mb-4 opacity-20 w-12 h-12" />
                    <p className="font-bold uppercase tracking-widest text-[10px]">Belum Ada Data KRS</p>
                    <p className="text-sm mt-1">Silahkan klik tombol "Susun KRS" atau pilih dari katalog Mata Kuliah.</p>
                  </div>
                ) : krs.map(item => (
                  <div key={item.id} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
                    <div className="flex justify-between items-center mb-6 pb-6 border-b border-slate-100">
                      <div>
                        <span className={`px-4 py-1 rounded-full text-[10px] font-black uppercase text-white ${
                          item.status === 'approved' ? 'bg-emerald-500' : item.status === 'pending' ? 'bg-amber-500' : 'bg-red-500'
                        }`}>
                          {item.status}
                        </span>
                        {(() => {
                          const filteredItems = item.items;
                          const currentSks = filteredItems.reduce((acc, id) => acc + (getMkByJadwal(id)?.sks || 0), 0);
                          return (
                            <p className="text-base font-black text-slate-900 mt-2 tracking-tight">Seleksi Mata Kuliah ({currentSks} SKS)</p>
                          );
                        })()}
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Semester</p>
                        <p className="text-xs font-bold text-slate-600 mt-1">{item.semester}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {item.items.map(jId => {
                        const subject = getMkByJadwal(jId);
                        return (
                          <div key={jId} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 group">
                            <div className="flex items-center gap-4">
                              <div className="w-10 h-10 bg-white shadow-sm rounded-xl flex items-center justify-center shrink-0">
                                <BookOpen className="w-5 h-5 text-indigo-600" />
                              </div>
                              <div>
                                <p className="text-xs font-black text-slate-900">{subject?.nama}</p>
                                <p className="text-[10px] text-slate-400 font-bold uppercase">{subject?.kode} • {subject?.sks} SKS</p>
                              </div>
                            </div>
                            <button 
                              onClick={async () => {
                                if (confirm('Hapus mata kuliah ini dari rencana studi?')) {
                                  try {
                                    const newItems = item.items.filter(id => id !== jId);
                                    const newSks = newItems.reduce((acc, id) => acc + (getMkByJadwal(id)?.sks || 0), 0);
                                    await saveKRS({
                                      ...item,
                                      id: item.id!,
                                      items: newItems,
                                      totalSks: newSks,
                                      updatedAt: undefined // will be set by server
                                    } as any);
                                    await loadData();
                                  } catch (e) {
                                    alert('Gagal menghapus item');
                                  }
                                }
                              }}
                              className="opacity-0 group-hover:opacity-100 p-2 text-red-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'mhs' && (
          <div className="max-w-5xl w-full mx-auto">
            <h2 className="text-xl font-black text-slate-900 tracking-tight mb-8 uppercase">Daftar Rekan Mahasiswa</h2>
            <div className="flex flex-col gap-3">
              {mhsList.map(m => (
                <div key={m.id} className="bg-white px-6 py-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between hover:border-indigo-100 transition-all group">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                      <UserSquare2 size={24} />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-800">{m.nama}</h4>
                      <p className="text-[10px] font-mono font-bold text-slate-400">{m.nim}</p>
                    </div>
                  </div>
                  <div className="hidden md:block text-right">
                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Status Terdaftar</p>
                    <p className="text-[10px] font-bold text-indigo-500 uppercase">Mahasiswa Aktif</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'dosen' && (
          <div className="max-w-5xl w-full mx-auto">
            <h2 className="text-xl font-black text-slate-900 tracking-tight mb-8 uppercase">Daftar Dosen Pengajar</h2>
            <div className="flex flex-col gap-3">
              {dosenList.map(d => (
                <div key={d.id} className="bg-white px-6 py-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between hover:border-indigo-100 transition-all group">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <Users size={24} />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-800">{d.nama}</h4>
                      <p className="text-[10px] font-mono font-bold text-slate-400">NIDN: {d.nidn}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <button className="px-4 py-2 bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest rounded-xl hover:bg-slate-100 transition-colors">Lihat Detail</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'mk' && (
          <div className="max-w-5xl w-full mx-auto">
            <h2 className="text-xl font-black text-slate-900 tracking-tight mb-8 uppercase">Katalog Mata Kuliah</h2>
            <div className="flex flex-col gap-3">
              {mk.map(m => {
                const hasJadwal = jadwal.some(j => j.mkId === m.id);
                return (
                  <div key={m.id} className="bg-white px-6 py-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between hover:border-indigo-100 transition-all group">
                    <div className="flex items-center gap-6">
                      <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                        <BookOpen size={24} />
                      </div>
                      <div>
                        <div className="flex items-center gap-3">
                          <h4 className="text-sm font-black text-slate-800">{m.nama}</h4>
                          <span className="px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded text-[10px] font-black uppercase">{m.sks} SKS</span>
                        </div>
                        <p className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-tight">
                          {m.kode} {hasJadwal ? '• Jadwal Tersedia' : '• Belum Ada Jadwal'}
                        </p>
                      </div>
                    </div>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQuickAdd(m.id!);
                      }}
                      className="px-6 py-3 bg-indigo-600 text-[10px] font-black text-white uppercase tracking-widest rounded-xl hover:bg-indigo-700 hover:scale-105 transition-all shadow-lg shadow-indigo-100 disabled:opacity-30 disabled:grayscale transition-all"
                      disabled={!hasJadwal}
                    >
                      Tambahkan ke KRS
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {/* KRS Selection Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div initial={{scale:0.95,opacity:0}} animate={{scale:1,opacity:1}} className="bg-white rounded-[32px] shadow-2xl w-full max-w-4xl max-h-[80vh] flex flex-col overflow-hidden">
              <div className="p-8 bg-indigo-600 flex justify-between items-center text-white shrink-0">
                <div>
                  <h3 className="font-black text-lg uppercase tracking-tight leading-none">Pilih Mata Kuliah</h3>
                  <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest mt-2 leading-none">Maksimal 24 SKS Permohonan</p>
                </div>
                <div className="flex items-center gap-8">
                  <div className="text-right">
                    <p className="text-white/60 text-[9px] font-bold uppercase tracking-widest">Total Terpilih</p>
                    <p className={`text-2xl font-black ${totalSksSelected > 24 ? 'text-red-300' : 'text-white'}`}>{totalSksSelected} / 24</p>
                  </div>
                  <button onClick={() => setIsModalOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors"><X size={24}/></button>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-8 bg-slate-50">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {jadwal.map(j => {
                    const subject = mk.find(m => m.id === j.mkId);
                    const isSelected = selectedJadwalIds.includes(j.id!);
                    const dName = dosenList.find(d => d.id === j.dosenId)?.nama || 'Dosen Unknown';
                    return (
                      <div 
                        key={j.id} 
                        onClick={() => toggleJadwal(j.id!)}
                        className={`p-6 rounded-3xl border transition-all cursor-pointer relative group ${
                          isSelected ? 'bg-indigo-600 border-indigo-600 text-white shadow-xl shadow-indigo-100 scale-[1.02]' : 'bg-white border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-4">
                           <span className={`${isSelected ? 'text-white/60' : 'text-slate-400'} text-[10px] font-mono`}>{subject?.kode}</span>
                           <span className={`px-2 py-0.5 rounded text-[10px] font-black ${isSelected ? 'bg-white text-indigo-600' : 'bg-indigo-100 text-indigo-600'}`}>{subject?.sks} SKS</span>
                        </div>
                        <h4 className="font-black text-sm mb-2">{subject?.nama}</h4>
                        <div className={`flex items-center gap-2 mt-4 pt-4 border-t ${isSelected ? 'border-white/20 text-white/80' : 'border-slate-100 text-slate-500'}`}>
                          <Users size={12}/>
                          <span className="text-[10px] font-bold">{dName}</span>
                        </div>
                        <div className={`flex items-center gap-2 mt-2 ${isSelected ? 'text-white/80' : 'text-slate-500'}`}>
                          <Clock size={12}/>
                          <span className="text-[10px] font-bold uppercase tracking-widest">{j.hari}, {j.jam}</span>
                        </div>
                        {isSelected && <div className="absolute top-4 right-4 w-5 h-5 bg-white rounded-full flex items-center justify-center"><CheckCircle2 className="text-indigo-600 w-3.5 h-3.5" /></div>}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="p-8 bg-white border-t border-slate-100 flex justify-end gap-4 shrink-0">
                <button onClick={() => setIsModalOpen(false)} className="px-8 py-3 text-slate-400 font-bold text-xs uppercase tracking-widest hover:text-slate-600 transition-colors">Batal</button>
                <button 
                  onClick={handleSaveKRS}
                  disabled={selectedJadwalIds.length === 0 || totalSksSelected > 24 || isSaving}
                  className="px-10 py-3 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-indigo-100 disabled:opacity-50 disabled:shadow-none hover:bg-emerald-500 transition-colors flex items-center gap-2"
                >
                  {isSaving && <Loader2 size={16} className="animate-spin" />}
                  {isSaving ? 'Memproses...' : 'Ajukan KRS Sekarang'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* KRS Preview Modal */}
      {krs.length > 0 && (
        <KRSPreviewModal 
          isOpen={isPreviewOpen} 
          onClose={() => setIsPreviewOpen(false)} 
          student={mhsList.find(m => 
            m.userId === user.uid || 
            (m.email?.toLowerCase() === user.email?.toLowerCase()) ||
            (m.email?.toLowerCase() === user.displayName?.toLowerCase())
          ) || null}
          user={user} 
          allKrs={krs} 
          jadwalList={jadwal} 
          mkList={mk} 
        />
      )}
    </div>
  );
}

function DosenDashboard({ user, onSeed }: { user: UserProfile, onSeed?: () => Promise<void> }) {
  const [bimbingan, setBimbingan] = useState<Mahasiswa[]>([]);
  const [krsList, setKrsList] = useState<KRS[]>([]);
  const [jadwal, setJadwal] = useState<Jadwal[]>([]);
  const [mk, setMk] = useState<MataKuliah[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeMhsId, setActiveMhsId] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [mListRaw, dList, jList, mkList, usersSnap] = await Promise.all([
        getMahasiswaList(), 
        getDosenList(),
        getJadwalList(),
        getMataKuliahList(),
        getDocs(collection(db, 'users'))
      ]);
      
      const allUsersProfiles = usersSnap.docs.map(doc => ({ ...doc.data() } as UserProfile));
      
      // Combine explicit Mahasiswa collection with any users who have 'mahasiswa' role
      // This handles students who used activation tokens and aren't in the pre-defined list
      const mList: Mahasiswa[] = [...mListRaw];
      allUsersProfiles.filter(u => u.role === 'mahasiswa').forEach(u => {
        if (!mList.find(m => (m.userId === u.uid) || (m.email?.toLowerCase() === u.email?.toLowerCase()))) {
          mList.push({
            id: u.uid,
            userId: u.uid,
            nama: u.displayName || u.email.split('@')[0],
            email: u.email,
            nim: u.email.split('@')[0].toUpperCase(),
            dosenId: '' 
          });
        }
      });

      // Patch missing userId in mList using email or name from users table
      mList.forEach(m => {
        if (!m.userId) {
          const matchedUser = allUsersProfiles.find(u => 
            (u.email?.toLowerCase() === m.email?.toLowerCase()) ||
            (u.displayName?.toLowerCase() === m.nama?.toLowerCase()) ||
            (u.email?.split('@')[0].toLowerCase() === m.nama?.toLowerCase().replace(/\s/g, ''))
          );
          if (matchedUser) m.userId = matchedUser.uid;
        }
      });

      setJadwal(jList);
      setMk(mkList);

      const myDosenProfile = dList.find(d => 
        (d.email?.toLowerCase().trim() === user.email?.toLowerCase().trim()) ||
        (d.nama?.toLowerCase().trim() === user.displayName?.toLowerCase().trim())
      );

      // 1. Get explicitly assigned students
      let myMhs: Mahasiswa[] = [];
      if (myDosenProfile) {
        myMhs = mList.filter(m => 
          (m.dosenId === myDosenProfile.id) || 
          (m.dosenId === myDosenProfile.nama) ||
          (m.dosenId?.toLowerCase() === myDosenProfile.nama?.toLowerCase())
        );
      }

      // 2. Fallback: If no explicit students, check by user name/email match
      if (myMhs.length === 0) {
        myMhs = mList.filter(m => 
          (m.dosenId?.toLowerCase() === user.displayName?.toLowerCase()) ||
          (m.dosenId?.toLowerCase() === user.email?.split('@')[0].toLowerCase())
        );
      }

      // 3. Last Resort Fallback: If STILL empty, show ALL students who have any KRS record 
      // (This ensures that for this demo, the Dosen can see and approve 'srikheart')
      const krsSnap = await getDocs(collection(db, 'krs'));
      const allKrsRaw = krsSnap.docs.map(doc => ({ ...doc.data(), id: doc.id } as KRS));
      
      if (myMhs.length === 0) {
        const krsStudentIds = allKrsRaw.map(k => (k.mahasiswaId || '').toLowerCase());
        const studentIdsWithKrs = new Set(krsStudentIds);
        
        myMhs = mList.filter(m => {
          const uId = (m.userId || '').toLowerCase();
          const email = (m.email || '').toLowerCase();
          const emailPrefix = email.split('@')[0];
          const nama = (m.nama || '').toLowerCase();
          const sid = (m.id || '').toLowerCase();
          
          const hasDirectMatch = (uId && studentIdsWithKrs.has(uId)) || 
                 (sid && studentIdsWithKrs.has(sid)) || 
                 (email && studentIdsWithKrs.has(email)) || 
                 (nama && studentIdsWithKrs.has(nama)) ||
                 (emailPrefix && studentIdsWithKrs.has(emailPrefix));
          
          if (hasDirectMatch) return true;
          
          // Fuzzy match fallback
          return krsStudentIds.some(kid => 
            (nama.length > 3 && kid.includes(nama)) || 
            (kid.length > 3 && nama.includes(kid))
          );
        });
      }

      // 4. Extreme Fallback: If STILL empty, just show ALL students from the system 
      // who have a 'mahasiswa' role or are in the mahasiswa list, provided there are ANY KRS.
      if (myMhs.length === 0 && allKrsRaw.length > 0) {
        myMhs = mList.filter(m => allKrsRaw.some(k => 
          k.mahasiswaId === m.userId || 
          k.mahasiswaId === m.id || 
          k.mahasiswaId?.toLowerCase() === m.email?.toLowerCase() ||
          k.mahasiswaId?.toLowerCase() === m.nama?.toLowerCase()
        ));
      }

      setBimbingan(myMhs.sort((a, b) => (a.nama || '').localeCompare(b.nama || '')));
      setKrsList(allKrsRaw.sort((a,b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0)));

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user.email]);

  const handleApprove = async (id: string, status: KRS['status']) => {
    try {
      await updateKRSStatus(id, status);
      await loadData();
      alert(`KRS berhasil di-${status}!`);
    } catch (err) {
      alert('Gagal update status!');
    }
  };

  const getMkDetails = (id: string) => {
    if (!id) return null;
    const cleanId = id.trim();
    
    // 1. Try finding as a Schedule ID first
    const j = jadwal.find(item => item.id === cleanId);
    if (j) {
      const subject = mk.find(m => m.id === j.mkId);
      if (subject) return subject;
    }
    
    // 2. Fallback: Try finding directly in Mata Kuliah by ID, Kode, or Name
    return mk.find(m => 
      m.id === cleanId || 
      (m.kode && m.kode.toLowerCase().trim() === cleanId.toLowerCase()) || 
      (m.nama && m.nama.toLowerCase().trim() === cleanId.toLowerCase())
    );
  };

  const calculateSks = (items: string[] | undefined) => {
    if (!items || !Array.isArray(items)) return 0;
    return items.reduce((acc, id) => {
      const info = getMkDetails(id);
      return acc + (info?.sks || 0);
    }, 0);
  };

  return (
    <div className="flex-1 p-8 overflow-auto bg-slate-50">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tighter uppercase leading-none">Panel Peninjauan Akademik</h2>
            <p className="text-slate-400 text-sm font-bold uppercase tracking-widest mt-3">Dosen Pembimbing Akademik</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Bimbingan</p>
              <p className="text-lg font-black text-indigo-600">{bimbingan.length} Mahasiswa</p>
            </div>
            <div className="p-3 bg-white rounded-2xl border border-slate-100 shadow-sm">
              <Users className="text-indigo-600" />
            </div>
          </div>
        </div>

        {loading ? <TableLoader /> : (
          <div className="grid grid-cols-1 gap-6">
            {bimbingan.length === 0 ? (
              <div className="py-20 bg-white rounded-[32px] border border-slate-200 text-center text-slate-400">
                <Activity className="mx-auto mb-4 opacity-20 w-12 h-12" />
                <p className="font-bold uppercase tracking-widest text-[10px]">Antrian Mahasiswa Kosong</p>
                <p className="text-sm mt-1">Belum ada mahasiswa yang mengajukan KRS atau data mahasiswa tidak ditemukan.</p>
              </div>
            ) : bimbingan.map(mhs => {
              // Find the latest OR most complete KRS for this student. 
              const studentKrsList = krsList.filter(k => {
                const kid = (k.mahasiswaId || '').toLowerCase();
                const muid = (mhs.userId || '').toLowerCase();
                const mid = (mhs.id || '').toLowerCase();
                const memail = (mhs.email || '').toLowerCase();
                const memailPrefix = memail.split('@')[0];
                const mnama = (mhs.nama || '').toLowerCase();
                
                return kid && (
                  kid === muid || 
                  kid === mid || 
                  kid === memail || 
                  kid === memailPrefix ||
                  kid === mnama ||
                  (mnama.length > 3 && kid.includes(mnama)) ||
                  (kid.length > 3 && mnama.includes(kid))
                );
              }).sort((a, b) => {
                // Primary sort: prefer record with more SKS (likely more complete/newer draft)
                const sksA = Math.max(calculateSks(a.items), a.totalSks || 0);
                const sksB = Math.max(calculateSks(b.items), b.totalSks || 0);
                if (sksB !== sksA) return sksB - sksA;
                
                // Secondary sort: newest first
                const timeA = a.updatedAt?.seconds || 0;
                const timeB = b.updatedAt?.seconds || 0;
                return timeB - timeA;
              });
              
              const mhsKrs = studentKrsList.length > 0 ? studentKrsList[0] : null; 
              const isExpanded = activeMhsId === mhs.id;
              
              // Priority: explicitly saved totalSks if exists, fallback to calculated if more items found later
              const calculated = calculateSks(mhsKrs?.items || []);
              const displaySks = mhsKrs ? (Math.max(calculated, mhsKrs.totalSks || 0)) : 0;

              return (
                <div key={mhs.id} className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden transition-all hover:border-indigo-200">
                  <div className="p-8 flex flex-col lg:flex-row gap-8 items-start lg:items-center">
                    <div className="flex items-center gap-6 grow min-w-[250px]">
                      <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center shrink-0 shadow-inner group">
                        <UserSquare2 className="text-slate-300 w-8 h-8 group-hover:text-indigo-500 transition-colors" />
                      </div>
                      <div>
                        <p className="text-lg font-black text-slate-900 tracking-tight leading-tight uppercase">{mhs.nama}</p>
                        <p className="text-xs font-mono font-bold text-slate-400 mt-1 uppercase tracking-widest bg-slate-50 px-2 py-0.5 rounded-lg w-fit">{mhs.nim}</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-8 grow">
                      <div className="flex flex-col gap-1">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Beban SKS</p>
                        <p className={`text-xl font-black ${mhsKrs ? 'text-indigo-600' : 'text-slate-300'}`}>{displaySks} SKS</p>
                      </div>
                      
                      <div className="flex flex-col gap-2">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Status KRS</p>
                        {mhsKrs ? (
                          <span className={`w-fit px-3 py-1 rounded-full text-[9px] font-black uppercase shadow-sm ${
                            mhsKrs.status === 'approved' ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' : 
                            mhsKrs.status === 'pending' ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20' : 
                            'bg-red-500/10 text-red-600 border border-red-500/20'
                          }`}>
                            {mhsKrs.status === 'approved' ? 'DISETUJUI' : mhsKrs.status === 'pending' ? 'MENUNGGU ACC' : mhsKrs.status.toUpperCase()}
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold text-slate-300 italic uppercase">Belum Diajukan</span>
                        )}
                      </div>

                      <div className="hidden lg:flex flex-col gap-1">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Update Terakhir</p>
                        <p className="text-xs font-bold text-slate-500">
                          {mhsKrs?.updatedAt ? new Date(mhsKrs.updatedAt.seconds * 1000).toLocaleDateString('id-ID', {day: 'numeric', month: 'short'}) : '-'}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2 shrink-0 md:justify-end w-full lg:w-auto mt-4 lg:mt-0">
                      {mhsKrs && (
                        <button 
                          onClick={() => setActiveMhsId(isExpanded ? null : mhs.id!)}
                          className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${
                            isExpanded ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600'
                          }`}
                        >
                          {isExpanded ? <Eye size={14} /> : <Eye size={14} />} 
                          {isExpanded ? 'Sembunyikan' : 'Detail KRS'}
                        </button>
                      )}
                      {mhsKrs?.status === 'pending' && (
                        <div className="flex gap-2">
                          <button 
                            onClick={() => handleApprove(mhsKrs.id!, 'approved')}
                            className="px-5 py-3 bg-emerald-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-all hover:-translate-y-0.5 active:translate-y-0"
                          >
                            Setujui (ACC)
                          </button>
                          <button 
                            onClick={() => handleApprove(mhsKrs.id!, 'rejected')}
                            className="px-5 py-3 bg-white border border-red-100 text-red-500 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-red-50 transition-all"
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Detail Subjects Expansion */}
                  <AnimatePresence>
                    {isExpanded && mhsKrs && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="bg-slate-50/50 border-t border-slate-100 p-8"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {mhsKrs.items.map((jId, idx) => {
                            const info = getMkDetails(jId);
                            return (
                              <div key={idx} className="bg-white p-4 rounded-2xl border border-slate-200 flex items-center gap-4 shadow-sm group hover:border-indigo-400 transition-all">
                                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 shrink-0">
                                  <BookOpen size={18} />
                                </div>
                                <div className="overflow-hidden">
                                  <p className="text-xs font-black text-slate-900 truncate uppercase tracking-tight">{info?.nama || 'Mata Kuliah'}</p>
                                  <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">{info?.kode || 'MK-00'} • {info?.sks || 0} SKS</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// --- SHARED COMPONENTS ---

function KRSPreviewModal({ 
  isOpen, 
  onClose, 
  student,
  user, 
  allKrs, 
  jadwalList, 
  mkList 
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  student: Mahasiswa | null,
  user: UserProfile, 
  allKrs: KRS[], 
  jadwalList: Jadwal[], 
  mkList: MataKuliah[] 
}) {
  const getMkDetails = (id: string) => {
    if (!id) return null;
    const cleanId = id.trim();
    const j = jadwalList.find(item => item.id === cleanId);
    if (j) {
      const subject = mkList.find(m => m.id === j.mkId);
      if (subject) return subject;
    }
    return mkList.find(m => 
      m.id === cleanId || 
      (m.kode && m.kode.toLowerCase().trim() === cleanId.toLowerCase()) ||
      (m.nama && m.nama.toLowerCase().trim() === cleanId.toLowerCase())
    );
  };

  // Aggregate unique items from all KRS records
  const allItems = Array.from(new Set(allKrs.flatMap(k => k.items || [])));
  const totalSks = allItems.reduce((acc, id) => {
    const mkInfo = getMkDetails(id);
    return acc + (mkInfo?.sks || 0);
  }, 0);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/95 backdrop-blur-xl overflow-y-auto">
        <motion.div 
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 30, scale: 0.98 }}
          className="bg-[#0f0f0f] text-slate-300 w-full max-w-4xl rounded-[2.5rem] shadow-[0_0_80px_-15px_rgba(0,0,0,0.6)] overflow-hidden border border-white/10 my-8"
        >
          {/* Header Bar */}
          <div className="flex justify-between items-center p-6 border-b border-white/5 bg-white/[0.03] shrink-0">
            <div className="flex items-center gap-4">
              <div className="p-2.5 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 shadow-inner">
                <Layout className="text-indigo-400" size={20} />
              </div>
              <div>
                <h3 className="font-black text-white uppercase tracking-[0.2em] text-[11px]">Surat Rencana Studi Resmi</h3>
                <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">Universitas Teknologi Gungde</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => window.print()} 
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-[10px] font-black text-white transition-all uppercase tracking-widest shadow-lg shadow-indigo-900/20"
              >
                <Printer size={14} /> Cetak KRS
              </button>
              <button 
                onClick={onClose} 
                className="p-2.5 bg-white/5 hover:bg-red-500/10 hover:text-red-400 border border-white/5 rounded-xl transition-all"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Document Content */}
          <div className="p-10 md:p-14 max-w-[850px] mx-auto bg-[#0f0f0f] overflow-auto max-h-[calc(100vh-160px)]" id="krs-document">
            {/* Kop Surat */}
            <div className="text-center mb-14 border-b border-white/10 pb-12 relative">
              <h1 className="text-3xl font-black text-white tracking-[0.3em] uppercase mb-1">Kartu Rencana Studi</h1>
              <p className="text-[11px] font-black text-indigo-400 uppercase tracking-[0.5em] mt-4 opacity-80">Universitas Teknologi Gungde (UTG)</p>
            </div>

            {/* Student Meta */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-12 bg-white/[0.02] p-10 rounded-4xl border border-white/5 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-5">
                <User size={120} />
              </div>
              
              <div className="space-y-5 relative z-10">
                <div className="flex flex-col gap-1.5">
                  <span className="text-slate-500 font-black uppercase text-[9px] tracking-[0.2em]">Nama Mahasiswa</span>
                  <span className="text-white font-black text-xl tracking-tight uppercase leading-tight italic decoration-indigo-500 underline underline-offset-4 decoration-2">
                    {student?.nama || user.displayName || "NAMA TIDAK TERDAFTAR"}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-slate-500 font-black uppercase text-[9px] tracking-[0.2em]">Nomor Induk Mahasiswa (NIM)</span>
                  <span className="text-indigo-400 font-mono text-base font-black tracking-[0.2em] bg-indigo-500/5 px-2 py-0.5 rounded-lg w-fit">
                    {student?.nim || (user.email ? user.email.split('@')[0].toUpperCase() : "------------")}
                  </span>
                </div>
              </div>
              
              <div className="space-y-5 relative z-10">
                <div className="flex flex-col gap-1.5">
                  <span className="text-slate-500 font-black uppercase text-[9px] tracking-[0.2em]">Tahun Akademik</span>
                  <span className="text-white font-black text-base uppercase">Ganjil 2024 / 2025</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-slate-500 font-black uppercase text-[9px] tracking-[0.2em]">Status Verifikasi</span>
                  <div className="flex items-center gap-2">
                    <span className={`font-black uppercase text-[9px] tracking-[0.2em] px-4 py-1.5 rounded-full shadow-sm ${
                      allKrs.some(k => k.status === 'approved') 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}>
                      {allKrs.some(k => k.status === 'approved') ? 'DISETUJUI (VERIFIED)' : 'DRAFT / PENDING'}
                    </span>
                    {allKrs.some(k => k.status === 'approved') && <ShieldCheck size={14} className="text-emerald-400" />}
                  </div>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="border border-white/10 rounded-3xl overflow-hidden mb-12 shadow-2xl">
              <table className="w-full text-[12px] text-left border-collapse">
                <thead>
                  <tr className="bg-white/[0.05] border-b border-white/10">
                    <th className="p-5 font-black uppercase tracking-widest text-[10px] text-slate-500 text-center w-16">No</th>
                    <th className="p-5 font-black uppercase tracking-widest text-[10px] text-slate-500 w-32">Kode</th>
                    <th className="p-5 font-black uppercase tracking-widest text-[10px] text-slate-400">Mata Kuliah Diambil</th>
                    <th className="p-5 font-black uppercase tracking-widest text-[10px] text-slate-500 text-center w-24">SKS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.03]">
                  {allItems.length > 0 ? allItems.map((jId, index) => {
                    const mkInfo = getMkDetails(jId);
                    
                    return (
                      <tr key={jId} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="p-5 text-center text-slate-600 group-hover:text-slate-400 font-bold transition-colors">{index + 1}</td>
                        <td className="p-5 font-mono text-slate-400 font-bold tracking-tighter uppercase">{mkInfo?.kode || 'MK-NEW'}</td>
                        <td className="p-5 font-black text-white uppercase tracking-tight group-hover:pl-7 transition-all duration-300">
                          {mkInfo?.nama || `Mata Kuliah (${jId})`}
                        </td>
                        <td className="p-5 text-center font-black text-slate-400 group-hover:text-indigo-400 transition-colors">{mkInfo?.sks || 0}</td>
                      </tr>
                    );
                  }) : (
                    <tr>
                      <td colSpan={4} className="p-16 text-center text-slate-500 italic font-bold uppercase tracking-widest text-[10px]">Belum ada Mata Kuliah yang terdaftar.</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-white/[0.03] border-t-2 border-white/10">
                    <td colSpan={3} className="p-6 text-right font-black uppercase tracking-[0.3em] text-[11px] text-slate-400">Total Kredit Semester (SKS) :</td>
                    <td className="p-6 text-center font-black text-emerald-400 text-xl tracking-tighter">{totalSks}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Signature Area */}
            <div className="flex justify-end mt-20 pr-10">
              <div className="text-center">
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] mb-24 whitespace-pre leading-relaxed">
                  Denpasar, {new Date().toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' })}{'\n'}
                  <span className="text-[9px] text-slate-600 block mt-1 tracking-widest italic">Menyetujui,</span>
                  <span className="text-white block mt-1">Pembimbing Akademik</span>
                </p>
                <div className="w-56 border-t-2 border-white/20 pt-4 group">
                  <p className="text-[10px] font-black uppercase text-slate-600 tracking-widest group-hover:text-slate-400 transition-colors">( ........................................ )</p>
                  <p className="text-[8px] font-bold text-slate-700 uppercase tracking-widest mt-2">NIP. 19880123 201201 1 002</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

function SidebarItem({ active, icon, label, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-4 px-4 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
        active ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-100 translate-x-1' : 'text-slate-500 hover:bg-slate-50'
      }`}
    >
      {React.cloneElement(icon, { size: 14 })}
      {label}
    </button>
  );
}

function TableLoader() {
  return (
    <div className="py-20 flex flex-col items-center justify-center text-slate-300">
      <Loader2 className="w-8 h-8 animate-spin mb-4" />
      <span className="text-[10px] font-black uppercase tracking-widest">Memuat Baris...</span>
    </div>
  );
}

function DataTable({ items, type, onEdit, onDelete, onGenerateToken }: { items: any[], type: string, onEdit: (item: any) => void, onDelete: (id: string) => Promise<void>, onGenerateToken?: (item: any, role: any) => void }) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (items.length === 0) return (
    <div className="p-20 bg-white rounded-[40px] border border-slate-100 flex flex-col items-center justify-center text-slate-300">
      <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4">
        {type === 'pending' ? <CheckCircle size={32} className="text-emerald-300" /> : <Database size={32} />}
      </div>
      <p className="text-xs font-black uppercase tracking-widest">{type === 'pending' ? 'Bagus! Semua antrian bersih.' : `Data ${type} belum tersedia.`}</p>
    </div>
  );

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden p-2">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-slate-100">
            <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">{type === 'pending' ? 'Calon Pengguna & Status' : 'Identitas & Informasi'}</th>
            <th className="p-5 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Opsi</th>
          </tr>
        </thead>
        <tbody>
          {items.map(item => (
            <tr key={item.id || item.uid} className="hover:bg-slate-50 transition-colors group">
              <td className="p-5">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-sm font-black text-slate-800">{item.nama || item.displayName || item.kode || item.token || 'Anonymous User'}</p>
                    <div className="flex flex-col gap-0.5">
                      <p className="text-[10px] text-slate-500 font-mono font-bold">
                        {type === 'mk' ? `${item.kode} • ${item.sks} SKS` : 
                         type === 'pending' ? item.email : 
                         (item.nidn || item.nim || (type === 'kelas' ? `Kapasitas: ${item.kapasitas}` : type === 'tokens' ? `Untuk: ${item.role}` : `${item.hari} ${item.jam}`))}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {type === 'pending' ? (
                          <span className="text-[9px] font-black text-amber-500 uppercase tracking-widest bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
                            Menunggu Aktivasi
                          </span>
                        ) : type === 'tokens' ? (
                          <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg border ${item.isUsed ? 'text-slate-400 bg-slate-50 border-slate-200' : 'text-emerald-600 bg-emerald-50 border-emerald-100'}`}>
                            {item.isUsed ? 'Sudah Digunakan' : 'Ready / Aktif'}
                          </span>
                        ) : (
                          <p className="text-[10px] font-medium text-indigo-500">
                            {item.email || (type === 'jadwal' ? `Ruang ${item.ruang}` : item.lokasi ? `Lokasi: ${item.lokasi}` : '')}
                          </p>
                        )}
                        {type === 'tokens' && <span className="text-[9px] text-slate-400 italic font-medium ml-1">Penerima: {item.targetEmail}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              </td>
              <td className="p-5 text-right">
                <div className="flex justify-end gap-2 items-center">
                  {type === 'pending' && onGenerateToken && (
                    <div className="flex gap-1 bg-slate-100 p-1 rounded-xl mr-2">
                      <button onClick={() => onGenerateToken(item, 'mahasiswa')} className="px-3 py-1 bg-white text-[9px] font-black text-indigo-600 uppercase rounded-lg hover:bg-indigo-600 hover:text-white transition-colors">Generate Token MHS</button>
                      <button onClick={() => onGenerateToken(item, 'dosen')} className="px-3 py-1 bg-white text-[9px] font-black text-amber-600 uppercase rounded-lg hover:bg-amber-600 hover:text-white transition-colors">Generate Token Dosen</button>
                    </div>
                  )}
                  {type !== 'pending' && (
                    <button 
                      type="button"
                      disabled={deletingId === (item.id || item.uid)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(item);
                      }} 
                      className="p-2.5 text-slate-400 hover:text-indigo-600 transition-colors rounded-xl bg-slate-50 border border-slate-100 hover:border-indigo-100 hover:bg-white shadow-sm cursor-pointer disabled:opacity-20"
                      title="Edit Data"
                    >
                      <Edit2 size={16}/>
                    </button>
                  )}
                  <button 
                    type="button"
                    disabled={deletingId === (item.id || item.uid)}
                    onClick={async (e) => {
                      e.stopPropagation();
                      const id = item.id || item.uid;
                      console.log('[UI] Delete button clicked for ID:', id, 'Type:', type);
                      if (!id) {
                        alert('Error: ID data tidak ditemukan. Silahkan refresh halaman.');
                        return;
                      }
                      
                      setDeletingId(id);
                      try {
                        await onDelete(id);
                      } finally {
                        setDeletingId(null);
                      }
                    }} 
                    className="p-2.5 text-slate-400 hover:text-red-500 transition-colors rounded-xl bg-slate-50 border border-slate-100 hover:border-red-100 hover:bg-white shadow-sm cursor-pointer disabled:opacity-20 flex items-center justify-center min-w-[40px]"
                    title="Hapus Data"
                  >
                    {deletingId === (item.id || item.uid) ? <Loader2 size={16} className="animate-spin text-red-500" /> : <Trash2 size={16}/>}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

