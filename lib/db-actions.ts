import { 
  collection, 
  getDocs, 
  getDoc,
  setDoc,
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp, 
  query, 
  orderBy,
  where,
  onSnapshot
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface UserProfile {
  uid: string;
  email: string;
  role: 'admin' | 'dosen' | 'mahasiswa' | null;
  displayName?: string;
  photoURL?: string;
  createdAt?: any;
}

export interface Dosen {
  id?: string;
  userId?: string;
  nama: string;
  nidn: string;
  email: string;
}

export interface Mahasiswa {
  id?: string;
  userId?: string;
  nama: string;
  nim: string;
  email: string;
  dosenId: string; // ID Dosen pembimbing
}

export interface MataKuliah {
  id?: string;
  kode: string;
  nama: string;
  sks: number;
}

export interface Jadwal {
  id?: string;
  mkId: string;
  dosenId: string;
  hari: string;
  jam: string;
  ruang: string;
}

export interface KRS {
  id?: string;
  mahasiswaId: string; // user uid
  semester: string;
  items: string[]; // array of jadwalIds
  totalSks: number;
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  updatedAt?: any;
}

export interface Pegawai {
  id?: string;
  userId?: string;
  nama: string;
  email: string;
  bagian: string;
}

export interface Kelas {
  id?: string;
  nama: string;
  kapasitas: number;
  lokasi: string;
}

export interface RegistrationToken {
  id?: string;
  token: string;
  role: 'admin' | 'dosen' | 'mahasiswa';
  targetEmail: string;
  isUsed: boolean;
  createdAt: any;
}

// --- Users & Profiles ---
export async function syncUserProfile(user: any): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  
  if (snap.exists()) {
    return { uid: user.uid, ...snap.data() } as UserProfile;
  } else {
    let role: UserProfile['role'] = null;
    
    // Check if admin email
    if (user.email === 'igdpdrma123@gmail.com' || user.email === 'pegawai1@gmail.com') {
      role = 'admin';
    } else {
      // Check if email exists in Dosen, Mahasiswa, or Pegawai collection
      const [dosenSnap, mhsSnap, pegawaiSnap] = await Promise.all([
        getDocs(query(collection(db, 'dosen'), where('email', '==', user.email))),
        getDocs(query(collection(db, 'mahasiswa'), where('email', '==', user.email))),
        getDocs(query(collection(db, 'pegawai'), where('email', '==', user.email)))
      ]);
      
      if (!dosenSnap.empty) {
        role = 'dosen';
        const dId = dosenSnap.docs[0].id;
        await updateDoc(doc(db, 'dosen', dId), { userId: user.uid });
      } else if (!mhsSnap.empty) {
        role = 'mahasiswa';
        const mId = mhsSnap.docs[0].id;
        await updateDoc(doc(db, 'mahasiswa', mId), { userId: user.uid });
      } else if (!pegawaiSnap.empty) {
        role = 'admin';
        const pId = pegawaiSnap.docs[0].id;
        await updateDoc(doc(db, 'pegawai', pId), { userId: user.uid });
      }
    }

    const profile: UserProfile = {
      uid: user.uid,
      email: user.email,
      role,
      displayName: user.displayName || '',
      photoURL: user.photoURL || '',
      createdAt: serverTimestamp()
    };
    await setDoc(userRef, profile);
    return profile;
  }
}

export async function activateUserRole(uid: string, role: UserProfile['role'], displayName: string) {
  await updateDoc(doc(db, 'users', uid), { role, displayName });
}

// --- Dosen ---
export async function getDosenList(): Promise<Dosen[]> {
  try {
    const snapshot = await getDocs(collection(db, 'dosen'));
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Dosen));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dosen');
    return [];
  }
}

export async function createDosen(data: Dosen) {
  try {
    return await addDoc(collection(db, 'dosen'), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'dosen');
  }
}

// --- Mahasiswa ---
export async function getMahasiswaList(): Promise<Mahasiswa[]> {
  try {
    const snapshot = await getDocs(collection(db, 'mahasiswa'));
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Mahasiswa));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mahasiswa');
    return [];
  }
}

export async function createMahasiswa(data: Mahasiswa) {
  try {
    return await addDoc(collection(db, 'mahasiswa'), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'mahasiswa');
  }
}

// --- Mata Kuliah ---
export async function getMataKuliahList(): Promise<MataKuliah[]> {
  try {
    const snapshot = await getDocs(collection(db, 'mataKuliah'));
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as MataKuliah));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mataKuliah');
    return [];
  }
}

export async function createMataKuliah(data: MataKuliah) {
  return addDoc(collection(db, 'mataKuliah'), data);
}

// --- Jadwal ---
export async function getJadwalList(): Promise<Jadwal[]> {
  try {
    const snapshot = await getDocs(collection(db, 'jadwal'));
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Jadwal));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'jadwal');
    return [];
  }
}

export async function createJadwal(data: Jadwal) {
  return addDoc(collection(db, 'jadwal'), data);
}

// --- Pegawai ---
export async function getPegawaiList(): Promise<Pegawai[]> {
  const snapshot = await getDocs(collection(db, 'pegawai'));
  return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Pegawai));
}

export async function createPegawai(data: Pegawai) {
  return addDoc(collection(db, 'pegawai'), data);
}

// --- Kelas ---
export async function getKelasList(): Promise<Kelas[]> {
  const snapshot = await getDocs(collection(db, 'kelas'));
  return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Kelas));
}

export async function createKelas(data: Kelas) {
  return addDoc(collection(db, 'kelas'), data);
}

// --- KRS ---
export async function getMyKRS(mahasiswaId: string): Promise<KRS[]> {
  try {
    const q = query(collection(db, 'krs'), where('mahasiswaId', '==', mahasiswaId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as KRS));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'krs');
    return [];
  }
}

export async function saveKRS(krs: KRSPayload) {
  if (krs.totalSks > 24) throw new Error('Maksimal 24 SKS');
  if (krs.id) {
    return updateDoc(doc(db, 'krs', krs.id), { ...krs, updatedAt: serverTimestamp() });
  } else {
    return addDoc(collection(db, 'krs'), { ...krs, updatedAt: serverTimestamp() });
  }
}

export async function updateKRSStatus(id: string, status: KRS['status']) {
  return updateDoc(doc(db, 'krs', id), { status, updatedAt: serverTimestamp() });
}

export async function deleteRecord(collectionName: string, id: string) {
  console.log(`[FIREBASE] Requesting DELETE for: ${collectionName}/${id}`);
  try {
    const docRef = doc(db, collectionName, id);
    await deleteDoc(docRef);
    console.log(`[FIREBASE] DELETE successful for: ${collectionName}/${id}`);
  } catch (error: any) {
    console.error(`[FIREBASE] DELETE FAILED for: ${collectionName}/${id}`, error);
    // Alert the error directly here too for visibility
    if (error.code === 'permission-denied') {
      alert('Firebase Error: Permission Denied. Anda tidak memiliki izin untuk menghapus data ini.');
    }
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }
}

export async function updateRecord(collectionName: string, id: string, data: any) {
  try {
    await updateDoc(doc(db, collectionName, id), { 
      ...data, 
      updatedAt: serverTimestamp() 
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${collectionName}/${id}`);
  }
}

// --- Registration Tokens ---
export async function createToken(role: RegistrationToken['role'], targetEmail?: string): Promise<string> {
  const token = Math.random().toString(36).substring(2, 8).toUpperCase();
  try {
    await addDoc(collection(db, 'registrationTokens'), {
      token,
      role,
      targetEmail: targetEmail || '',
      isUsed: false,
      createdAt: serverTimestamp()
    });
    return token;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'registrationTokens');
    throw error;
  }
}

export async function verifyToken(token: string, userEmail: string): Promise<RegistrationToken | null> {
  try {
    // Check both specific email match and global tokens (empty targetEmail)
    const q = query(
      collection(db, 'registrationTokens'), 
      where('token', '==', token), 
      where('targetEmail', 'in', [userEmail, '']),
      where('isUsed', '==', false)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() } as RegistrationToken;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'registrationTokens');
    return null;
  }
}

export async function useToken(tokenId: string) {
  await updateDoc(doc(db, 'registrationTokens', tokenId), { isUsed: true });
}

export async function getTokens(): Promise<RegistrationToken[]> {
  const snap = await getDocs(collection(db, 'registrationTokens'));
  return snap.docs.map(doc => ({ ...doc.data(), id: doc.id } as RegistrationToken));
}

export async function getPendingUsers(): Promise<UserProfile[]> {
  const q = query(collection(db, 'users'), where('role', '==', null));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ ...doc.data(), uid: doc.id } as UserProfile));
}

export async function deleteUser(uid: string) {
  console.log(`[FIREBASE] Attempting to delete user: users/${uid}`);
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      console.warn(`[FIREBASE] User users/${uid} does not exist.`);
    }
    await deleteDoc(userRef);
    console.log(`[FIREBASE] Delete user successful: users/${uid}`);
  } catch (err) {
    console.error(`[FIREBASE] Error deleting user users/${uid}:`, err);
    throw err;
  }
}

interface KRSPayload extends Omit<KRS, 'updatedAt'> {}

