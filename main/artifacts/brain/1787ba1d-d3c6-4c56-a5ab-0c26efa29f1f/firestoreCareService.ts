import {
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  serverTimestamp,
  query,
  where,
  orderBy,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  User,
  UserRole,
  UserProfile,
  UserSettings,
  Medicine,
  Reminder,
  Contact,
  AIMemory,
  EmergencyLog,
  LocationRecord,
  VoiceMessage,
  MoodTrend,
  AdminUserRecord,
  AdminSpaceMember,
  AdminSpaceBundle,
  AdminOverviewData,
} from '../types';

export const ADMIN_EMAIL = 'zinuqhasan@gmail.com';

export const isAdminUser = (email?: string | null): boolean =>
  Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);

const formatFirestoreTs = (val: any): string | undefined => {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof val?.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch {
      return undefined;
    }
  }
  return undefined;
};

const clampStr = (val: unknown, max: number, fallback = ''): string => {
  const s = typeof val === 'string' ? val.trim() : val != null ? String(val).trim() : fallback;
  return s.slice(0, max);
};

const safeId = (prefix: string): string => {
  const rand = Math.random().toString(36).replace(/[^a-zA-Z0-9]/g, '').slice(0, 6);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
};

export const generateCareInviteCode = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'CV';
  for (let i = 0; i < 6; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
};

export const normalizeInviteCode = (code: string): string =>
  code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);

export interface CareSpaceSubscriptions {
  onMedicines: (items: Medicine[]) => void;
  onReminders: (items: Reminder[]) => void;
  onContacts: (items: Contact[]) => void;
  onMemories: (items: AIMemory[]) => void;
  onEmergencyLogs: (items: EmergencyLog[]) => void;
  onVoiceMessages: (items: VoiceMessage[]) => void;
  onMoodTrends: (items: MoodTrend[]) => void;
  onLocation: (loc: LocationRecord | null) => void;
  onMedicalProfile: (profile: UserProfile | null) => void;
}

export const firestoreCareService = {
  async signInWithGoogle(preferredRole: UserRole = 'senior', inviteCodeInput?: string): Promise<User> {
    const result = await signInWithPopup(auth, googleProvider);
    return this.bootstrapOrLoadUser(result.user, preferredRole, inviteCodeInput);
  },

  async signOutUser(): Promise<void> {
    await signOut(auth);
  },

  async loadUserAccount(firebaseUser: FirebaseUser): Promise<User | null> {
    const uid = firebaseUser.uid;
    const userPath = `users/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (!snap.exists()) return null;
      const data = snap.data();
      return {
        id: uid,
        uid,
        name: data.name || firebaseUser.displayName || 'CareVoice User',
        email: data.email || firebaseUser.email || '',
        role: (data.role as UserRole) || 'senior',
        activeSpaceId: data.activeSpaceId || uid,
        careLinkCode: data.careLinkCode,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }
  },

  async bootstrapOrLoadUser(
    firebaseUser: FirebaseUser,
    preferredRole: UserRole = 'senior',
    inviteCodeInput?: string
  ): Promise<User> {
    const uid = firebaseUser.uid;
    const displayName = clampStr(firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'CareVoice User', 120, 'CareVoice User');
    const email = clampStr(firebaseUser.email || '', 160);
    const cleanInvite = inviteCodeInput ? normalizeInviteCode(inviteCodeInput) : '';

    const userRef = doc(db, 'users', uid);
    let existingSnap;
    try {
      existingSnap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    }

    if (existingSnap.exists()) {
      const data = existingSnap.data();
      let activeSpaceId: string = data.activeSpaceId || uid;
      let role: UserRole = preferredRole || (data.role as UserRole) || 'senior';
      let careLinkCode: string | undefined = data.careLinkCode;

      if (preferredRole === 'family' && cleanInvite) {
        const joinedSpaceId = await this.joinCareSpaceByCode(uid, displayName, cleanInvite);
        activeSpaceId = joinedSpaceId;
        role = 'family';
      } else if (role !== data.role) {
        try {
          await updateDoc(userRef, {
            role,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
        }
      }

      // Ensure personal care space exists if pointing to self
      if (activeSpaceId === uid) {
        await this.ensurePersonalSpaceDefaults(uid, displayName, careLinkCode);
      }

      return {
        id: uid,
        uid,
        name: data.name || displayName,
        email: data.email || email,
        role,
        activeSpaceId,
        careLinkCode,
      };
    }

    // New user registration
    if (preferredRole === 'family' && cleanInvite) {
      const inviteRef = doc(db, 'careInvites', cleanInvite);
      let inviteSnap;
      try {
        inviteSnap = await getDoc(inviteRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `careInvites/${cleanInvite}`);
      }

      if (!inviteSnap.exists() || inviteSnap.data().active !== true) {
        throw new Error('INVALID_CARE_CODE');
      }

      const targetSpaceId = inviteSnap.data().spaceId as string;
      const batch = writeBatch(db);
      const memberRef = doc(db, 'careSpaces', targetSpaceId, 'members', uid);

      batch.set(memberRef, {
        uid,
        spaceId: targetSpaceId,
        memberRole: 'family',
        displayName,
        inviteCode: cleanInvite,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(userRef, {
        uid,
        name: displayName,
        email,
        role: 'family',
        activeSpaceId: targetSpaceId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
      }

      return {
        id: uid,
        uid,
        name: displayName,
        email,
        role: 'family',
        activeSpaceId: targetSpaceId,
      };
    }

    // Create personal Care Space + Member + Invite + User atomically
    const careLinkCode = generateCareInviteCode();
    const spaceRef = doc(db, 'careSpaces', uid);
    const memberRef = doc(db, 'careSpaces', uid, 'members', uid);
    const inviteRef = doc(db, 'careInvites', careLinkCode);

    const batch = writeBatch(db);
    batch.set(spaceRef, {
      spaceId: uid,
      ownerUid: uid,
      seniorName: displayName,
      inviteCode: careLinkCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(memberRef, {
      uid,
      spaceId: uid,
      memberRole: 'senior',
      displayName,
      inviteCode: careLinkCode,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(inviteRef, {
      inviteCode: careLinkCode,
      spaceId: uid,
      ownerUid: uid,
      seniorName: displayName,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(userRef, {
      uid,
      name: displayName,
      email,
      role: preferredRole,
      activeSpaceId: uid,
      careLinkCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `careSpaces/${uid}`);
    }

    await this.ensurePersonalSpaceDefaults(uid, displayName, careLinkCode);

    return {
      id: uid,
      uid,
      name: displayName,
      email,
      role: preferredRole,
      activeSpaceId: uid,
      careLinkCode,
    };
  },

  async ensurePersonalSpaceDefaults(uid: string, displayName: string, careLinkCode?: string): Promise<void> {
    const spaceRef = doc(db, 'careSpaces', uid);
    try {
      const spaceSnap = await getDoc(spaceRef);
      if (!spaceSnap.exists()) {
        const code = careLinkCode || generateCareInviteCode();
        const batch = writeBatch(db);
        batch.set(spaceRef, {
          spaceId: uid,
          ownerUid: uid,
          seniorName: clampStr(displayName, 120, 'CareVoice User'),
          inviteCode: code,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'careSpaces', uid, 'members', uid), {
          uid,
          spaceId: uid,
          memberRole: 'senior',
          displayName: clampStr(displayName, 120, 'CareVoice User'),
          inviteCode: code,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'careInvites', code), {
          inviteCode: code,
          spaceId: uid,
          ownerUid: uid,
          seniorName: clampStr(displayName, 120, 'CareVoice User'),
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (error) {
      // Non-fatal if already exists or inspected before member doc
      console.warn('Space check skipped or failed:', error);
    }

    // Seed empty medicalProfile/main if missing
    try {
      const profileRef = doc(db, 'careSpaces', uid, 'medicalProfile', 'main');
      const profSnap = await getDoc(profileRef);
      if (!profSnap.exists()) {
        await setDoc(profileRef, {
          spaceId: uid,
          ownerUid: uid,
          name: clampStr(displayName, 120, ''),
          age: '',
          gender: 'পুরুষ',
          bloodGroup: 'O+',
          phone: '',
          emergencyPhone: '',
          emergencyContactName: '',
          location: '',
          medicalConditions: '',
          allergies: '',
          doctorName: '',
          doctorPhone: '',
          hospitalName: '',
          avatarUrl: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `careSpaces/${uid}/medicalProfile/main`);
    }
  },

  async joinCareSpaceByCode(uid: string, displayName: string, inviteCodeInput: string): Promise<string> {
    const cleanCode = normalizeInviteCode(inviteCodeInput);
    if (!cleanCode || cleanCode.length < 6) {
      throw new Error('INVALID_CARE_CODE');
    }

    const inviteRef = doc(db, 'careInvites', cleanCode);
    let inviteSnap;
    try {
      inviteSnap = await getDoc(inviteRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `careInvites/${cleanCode}`);
    }

    if (!inviteSnap.exists() || inviteSnap.data().active !== true) {
      throw new Error('INVALID_CARE_CODE');
    }

    const targetSpaceId = inviteSnap.data().spaceId as string;
    const memberRef = doc(db, 'careSpaces', targetSpaceId, 'members', uid);

    try {
      const memberSnap = await getDoc(memberRef);
      if (!memberSnap.exists()) {
        await setDoc(memberRef, {
          uid,
          spaceId: targetSpaceId,
          memberRole: 'family',
          displayName: clampStr(displayName, 120, 'Family Member'),
          inviteCode: cleanCode,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `careSpaces/${targetSpaceId}/members/${uid}`);
    }

    try {
      await updateDoc(doc(db, 'users', uid), {
        activeSpaceId: targetSpaceId,
        role: 'family',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }

    return targetSpaceId;
  },

  async switchActiveSpaceToOwn(uid: string, role: UserRole): Promise<void> {
    try {
      await updateDoc(doc(db, 'users', uid), {
        activeSpaceId: uid,
        role,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  },

  async updateUserRole(uid: string, role: UserRole): Promise<void> {
    try {
      await updateDoc(doc(db, 'users', uid), {
        role,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  },

  // Real-time Subscriptions
  subscribeCareSpace(spaceId: string, callbacks: CareSpaceSubscriptions): () => void {
    const unsubs: Unsubscribe[] = [];

    const medsPath = `careSpaces/${spaceId}/medicines`;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'careSpaces', spaceId, 'medicines'), where('spaceId', '==', spaceId)),
        (snap) => {
          const items = snap.docs.map((d) => d.data() as Medicine);
          callbacks.onMedicines(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, medsPath)
      )
    );

    const remsPath = `careSpaces/${spaceId}/reminders`;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'careSpaces', spaceId, 'reminders'), where('spaceId', '==', spaceId)),
        (snap) => {
          const items = snap.docs.map((d) => d.data() as Reminder);
          callbacks.onReminders(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, remsPath)
      )
    );

    const contactsPath = `careSpaces/${spaceId}/contacts`;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'careSpaces', spaceId, 'contacts'), where('spaceId', '==', spaceId)),
        (snap) => {
          const items = snap.docs.map((d) => d.data() as Contact);
          callbacks.onContacts(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, contactsPath)
      )
    );

    const memoriesPath = `careSpaces/${spaceId}/memories`;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'careSpaces', spaceId, 'memories'), where('spaceId', '==', spaceId)),
        (snap) => {
          const items = snap.docs.map((d) => d.data() as AIMemory);
          callbacks.onMemories(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, memoriesPath)
      )
    );

    const logsPath = `careSpaces/${spaceId}/emergencyLogs`;
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'careSpaces', spaceId, 'emergencyLogs'),
          where('spaceId', '==', spaceId),
          orderBy('timestamp', 'desc')
        ),
        (snap) => {
          const items = snap.docs.map((d) => d.data() as EmergencyLog);
          callbacks.onEmergencyLogs(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, logsPath)
      )
    );

    const voicePath = `careSpaces/${spaceId}/voiceMessages`;
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'careSpaces', spaceId, 'voiceMessages'),
          where('spaceId', '==', spaceId),
          orderBy('timestamp', 'asc')
        ),
        (snap) => {
          const items = snap.docs.map((d) => d.data() as VoiceMessage);
          callbacks.onVoiceMessages(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, voicePath)
      )
    );

    const moodPath = `careSpaces/${spaceId}/moodTrends`;
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'careSpaces', spaceId, 'moodTrends'),
          where('spaceId', '==', spaceId),
          orderBy('date', 'asc')
        ),
        (snap) => {
          const items = snap.docs.map((d) => d.data() as MoodTrend);
          callbacks.onMoodTrends(items.slice(-14));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, moodPath)
      )
    );

    const locPath = `careSpaces/${spaceId}/locations/current`;
    unsubs.push(
      onSnapshot(
        doc(db, 'careSpaces', spaceId, 'locations', 'current'),
        (snap) => {
          callbacks.onLocation(snap.exists() ? (snap.data() as LocationRecord) : null);
        },
        (err) => handleFirestoreError(err, OperationType.GET, locPath)
      )
    );

    const profilePath = `careSpaces/${spaceId}/medicalProfile/main`;
    unsubs.push(
      onSnapshot(
        doc(db, 'careSpaces', spaceId, 'medicalProfile', 'main'),
        (snap) => {
          callbacks.onMedicalProfile(snap.exists() ? (snap.data() as UserProfile) : null);
        },
        (err) => handleFirestoreError(err, OperationType.GET, profilePath)
      )
    );

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  },

  subscribeUserSettings(uid: string, callback: (settings: UserSettings | null) => void): () => void {
    const settingsPath = `users/${uid}/settings/app`;
    return onSnapshot(
      doc(db, 'users', uid, 'settings', 'app'),
      (snap) => {
        callback(snap.exists() ? (snap.data() as UserSettings) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, settingsPath)
    );
  },

  async saveUserSettings(uid: string, settings: Omit<UserSettings, 'uid'>): Promise<void> {
    const path = `users/${uid}/settings/app`;
    const ref = doc(db, 'users', uid, 'settings', 'app');
    const payload = {
      uid,
      language: settings.language,
      voiceGender: settings.voiceGender,
      textSize: settings.textSize,
      voiceVolume: Math.min(3, Math.max(0, Number(settings.voiceVolume) || 1.5)),
      speechRate: Math.min(2, Math.max(0.5, Number(settings.speechRate) || 1.0)),
      darkMode: Boolean(settings.darkMode),
      highContrast: Boolean(settings.highContrast),
      bengaliVoiceEnabled: settings.bengaliVoiceEnabled ?? true,
      familyVoiceEnabled: settings.familyVoiceEnabled ?? true,
      ttsRate: Math.min(2, Math.max(0.5, Number(settings.ttsRate) || 1.0)),
      ttsPitch: Math.min(2, Math.max(0.5, Number(settings.ttsPitch) || 1.0)),
      updatedAt: serverTimestamp(),
    };
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          language: payload.language,
          voiceGender: payload.voiceGender,
          textSize: payload.textSize,
          voiceVolume: payload.voiceVolume,
          speechRate: payload.speechRate,
          darkMode: payload.darkMode,
          highContrast: payload.highContrast,
          bengaliVoiceEnabled: payload.bengaliVoiceEnabled,
          familyVoiceEnabled: payload.familyVoiceEnabled,
          ttsRate: payload.ttsRate,
          ttsPitch: payload.ttsPitch,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, payload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // Medical Profile
  async saveMedicalProfile(spaceId: string, profile: UserProfile): Promise<void> {
    const path = `careSpaces/${spaceId}/medicalProfile/main`;
    const ref = doc(db, 'careSpaces', spaceId, 'medicalProfile', 'main');
    const allowedBlood = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
    const bloodGroup = allowedBlood.includes(profile.bloodGroup) ? profile.bloodGroup : 'O+';

    const sanitizedFields = {
      name: clampStr(profile.name, 120),
      age: clampStr(profile.age, 20),
      gender: clampStr(profile.gender, 40, 'পুরুষ'),
      bloodGroup,
      phone: clampStr(profile.phone, 40),
      emergencyPhone: clampStr(profile.emergencyPhone, 40),
      emergencyContactName: clampStr(profile.emergencyContactName, 120),
      location: clampStr(profile.location, 300),
      medicalConditions: clampStr(profile.medicalConditions, 1000),
      allergies: clampStr(profile.allergies, 500),
      doctorName: clampStr(profile.doctorName, 120),
      doctorPhone: clampStr(profile.doctorPhone, 40),
      hospitalName: clampStr(profile.hospitalName, 200),
      avatarUrl: clampStr(profile.avatarUrl || '', 250000),
    };

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          ...sanitizedFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          spaceId,
          ownerUid: spaceId,
          ...sanitizedFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // Medicines
  async addMedicine(spaceId: string, uid: string, med: Partial<Medicine>): Promise<Medicine> {
    const id = safeId('med');
    const path = `careSpaces/${spaceId}/medicines/${id}`;
    const validSlots = ['Morning', 'Afternoon', 'Evening', 'Night'];
    const timeSlot = validSlots.includes(med.timeSlot || '') ? (med.timeSlot as Medicine['timeSlot']) : 'Morning';

    const docData = {
      id,
      spaceId,
      ownerUid: spaceId,
      createdByUid: uid,
      name: clampStr(med.name, 160, 'Medicine'),
      dosage: clampStr(med.dosage, 100, '1 tablet'),
      timeSlot,
      time: clampStr(med.time, 40, '08:00 AM'),
      instructions: clampStr(med.instructions, 300, ''),
      taken: false,
      takenAt: '',
      color: clampStr(med.color, 80, 'bg-teal-100 text-teal-800'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'careSpaces', spaceId, 'medicines', id), docData);
      return {
        id,
        spaceId,
        name: docData.name,
        dosage: docData.dosage,
        timeSlot: docData.timeSlot,
        time: docData.time,
        instructions: docData.instructions,
        taken: false,
        takenAt: '',
        color: docData.color,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateMedicineTaken(spaceId: string, id: string, taken: boolean): Promise<void> {
    const path = `careSpaces/${spaceId}/medicines/${id}`;
    const takenAt = taken
      ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).slice(0, 40)
      : '';
    try {
      await updateDoc(doc(db, 'careSpaces', spaceId, 'medicines', id), {
        taken: Boolean(taken),
        takenAt,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteMedicine(spaceId: string, id: string): Promise<void> {
    const path = `careSpaces/${spaceId}/medicines/${id}`;
    try {
      await deleteDoc(doc(db, 'careSpaces', spaceId, 'medicines', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Reminders
  async addReminder(spaceId: string, uid: string, rem: Partial<Reminder>): Promise<Reminder> {
    const id = safeId('rem');
    const path = `careSpaces/${spaceId}/reminders/${id}`;
    const validTypes = ['medicine', 'water', 'appointment', 'exercise', 'checkup'];
    const type = validTypes.includes(rem.type || '') ? (rem.type as Reminder['type']) : 'water';
    const title = clampStr(rem.title, 200, 'Reminder');

    const docData = {
      id,
      spaceId,
      ownerUid: spaceId,
      createdByUid: uid,
      title,
      titleBn: clampStr(rem.titleBn, 200, title),
      time: clampStr(rem.time, 40, '10:00 AM'),
      type,
      completed: false,
      date: clampStr(rem.date, 30, new Date().toISOString().split('T')[0]),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'careSpaces', spaceId, 'reminders', id), docData);
      return {
        id,
        spaceId,
        title: docData.title,
        titleBn: docData.titleBn,
        time: docData.time,
        type: docData.type,
        completed: false,
        date: docData.date,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deleteReminder(spaceId: string, id: string): Promise<void> {
    const path = `careSpaces/${spaceId}/reminders/${id}`;
    try {
      await deleteDoc(doc(db, 'careSpaces', spaceId, 'reminders', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Contacts
  async addContact(spaceId: string, uid: string, contact: Partial<Contact>): Promise<Contact> {
    const id = safeId('cnt');
    const path = `careSpaces/${spaceId}/contacts/${id}`;
    const relationship = clampStr(contact.relationship, 80, 'Family');

    const docData = {
      id,
      spaceId,
      ownerUid: spaceId,
      createdByUid: uid,
      name: clampStr(contact.name, 120, 'Contact'),
      relationship,
      relationshipBn: clampStr(contact.relationshipBn, 80, relationship),
      phone: clampStr(contact.phone, 40, '999'),
      isEmergency: Boolean(contact.isEmergency),
      avatarBg: clampStr(contact.avatarBg, 60, contact.isEmergency ? 'bg-red-600' : 'bg-indigo-600'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'careSpaces', spaceId, 'contacts', id), docData);
      return {
        id,
        spaceId,
        name: docData.name,
        relationship: docData.relationship,
        relationshipBn: docData.relationshipBn,
        phone: docData.phone,
        isEmergency: docData.isEmergency,
        avatarBg: docData.avatarBg,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deleteContact(spaceId: string, id: string): Promise<void> {
    const path = `careSpaces/${spaceId}/contacts/${id}`;
    try {
      await deleteDoc(doc(db, 'careSpaces', spaceId, 'contacts', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // AI Memories
  async addMemory(
    spaceId: string,
    uid: string,
    mem: Pick<AIMemory, 'category' | 'fact' | 'factBn'>
  ): Promise<AIMemory> {
    const id = safeId('mem');
    const path = `careSpaces/${spaceId}/memories/${id}`;
    const validCategories = ['Health', 'Medication', 'Preference', 'Doctor', 'Family'];
    const category = validCategories.includes(mem.category) ? mem.category : 'Health';
    const fact = clampStr(mem.fact, 500, 'Health note');
    const timestamp = new Date().toISOString().split('T')[0];

    const docData = {
      id,
      spaceId,
      ownerUid: spaceId,
      createdByUid: uid,
      category,
      fact,
      factBn: clampStr(mem.factBn, 500, fact),
      timestamp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'careSpaces', spaceId, 'memories', id), docData);
      return {
        id,
        spaceId,
        category,
        fact: docData.fact,
        factBn: docData.factBn,
        timestamp,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deleteMemory(spaceId: string, id: string): Promise<void> {
    const path = `careSpaces/${spaceId}/memories/${id}`;
    try {
      await deleteDoc(doc(db, 'careSpaces', spaceId, 'memories', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Emergency SOS
  async triggerEmergency(spaceId: string, uid: string, trigger: string): Promise<EmergencyLog> {
    const id = safeId('sos');
    const path = `careSpaces/${spaceId}/emergencyLogs/${id}`;
    const timestamp = new Date().toISOString();
    const cleanTrigger = clampStr(trigger, 240, 'Senior SOS Emergency Pressed');

    const docData = {
      id,
      spaceId,
      ownerUid: spaceId,
      triggeredByUid: uid,
      timestamp,
      trigger: cleanTrigger,
      status: 'ACTIVE EMERGENCY' as const,
      familyNotified: true,
      acknowledged: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'careSpaces', spaceId, 'emergencyLogs', id), docData);
      return {
        id,
        spaceId,
        timestamp,
        trigger: cleanTrigger,
        status: 'ACTIVE EMERGENCY',
        familyNotified: true,
        acknowledged: false,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async acknowledgeAllEmergencies(spaceId: string, uid: string, logs: EmergencyLog[]): Promise<void> {
    const activeLogs = logs.filter((l) => l.status !== 'Resolved' && (l.status === 'ACTIVE EMERGENCY' || !l.acknowledged));
    if (activeLogs.length === 0) return;

    const batch = writeBatch(db);
    activeLogs.forEach((log) => {
      batch.update(doc(db, 'careSpaces', spaceId, 'emergencyLogs', log.id), {
        status: 'Acknowledged',
        acknowledged: true,
        acknowledgedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `careSpaces/${spaceId}/emergencyLogs`);
    }
  },

  // Location
  async updateLocation(
    spaceId: string,
    uid: string,
    latitude: number,
    longitude: number,
    accuracy: number,
    address: string,
    addressBn: string
  ): Promise<LocationRecord> {
    const path = `careSpaces/${spaceId}/locations/current`;
    const ref = doc(db, 'careSpaces', spaceId, 'locations', 'current');
    const lat = Math.min(90, Math.max(-90, Number(latitude) || 0));
    const lng = Math.min(180, Math.max(-180, Number(longitude) || 0));
    const acc = Math.min(100000, Math.max(0, Number(accuracy) || 10));
    const timestamp = new Date().toISOString();
    const cleanAddr = clampStr(address, 400, `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`);
    const cleanAddrBn = clampStr(addressBn, 400, `${lat.toFixed(4)}° উত্তর, ${lng.toFixed(4)}° পূর্ব`);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          updatedByUid: uid,
          latitude: lat,
          longitude: lng,
          accuracy: acc,
          address: cleanAddr,
          addressBn: cleanAddrBn,
          timestamp,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          spaceId,
          ownerUid: spaceId,
          updatedByUid: uid,
          latitude: lat,
          longitude: lng,
          accuracy: acc,
          address: cleanAddr,
          addressBn: cleanAddrBn,
          timestamp,
          updatedAt: serverTimestamp(),
        });
      }
      return {
        spaceId,
        latitude: lat,
        longitude: lng,
        accuracy: acc,
        address: cleanAddr,
        addressBn: cleanAddrBn,
        timestamp,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // Voice Messages
  async sendVoiceMessage(
    spaceId: string,
    uid: string,
    sender: 'senior' | 'family',
    audioData: string
  ): Promise<VoiceMessage> {
    if (!audioData || audioData.length < 20) {
      throw new Error('Audio data is empty');
    }
    if (audioData.length > 740000) {
      throw new Error('Voice clip is too large (max ~45 seconds). Please record a shorter message.');
    }

    const id = safeId('vm');
    const path = `careSpaces/${spaceId}/voiceMessages/${id}`;
    const timestamp = new Date().toISOString();

    const docData = {
      id,
      spaceId,
      ownerUid: spaceId,
      senderUid: uid,
      sender,
      audioData,
      timestamp,
      read: false,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'careSpaces', spaceId, 'voiceMessages', id), docData);
      return {
        id,
        spaceId,
        sender,
        audioData,
        timestamp,
        read: false,
        archived: false,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async markVoiceMessageRead(spaceId: string, id: string): Promise<void> {
    const path = `careSpaces/${spaceId}/voiceMessages/${id}`;
    try {
      await updateDoc(doc(db, 'careSpaces', spaceId, 'voiceMessages', id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async toggleVoiceMessageArchive(spaceId: string, id: string, archived: boolean): Promise<void> {
    const path = `careSpaces/${spaceId}/voiceMessages/${id}`;
    try {
      await updateDoc(doc(db, 'careSpaces', spaceId, 'voiceMessages', id), {
        archived: Boolean(archived),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteVoiceMessage(spaceId: string, id: string): Promise<void> {
    const path = `careSpaces/${spaceId}/voiceMessages/${id}`;
    try {
      await deleteDoc(doc(db, 'careSpaces', spaceId, 'voiceMessages', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Mood Trends
  async saveMoodTrend(
    spaceId: string,
    uid: string,
    sentiment: MoodTrend['sentiment'],
    score: number
  ): Promise<void> {
    const todayDate = new Date().toISOString().split('T')[0];
    const path = `careSpaces/${spaceId}/moodTrends/${todayDate}`;
    const ref = doc(db, 'careSpaces', spaceId, 'moodTrends', todayDate);
    const validSentiments = ['Happy', 'Neutral', 'Sad', 'Anxious', 'Angry'];
    const cleanSentiment = validSentiments.includes(sentiment) ? sentiment : 'Neutral';
    const cleanScore = Math.min(100, Math.max(1, Math.round(Number(score) || 50)));

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const prev = snap.data();
        const avgScore = Math.min(100, Math.max(1, Math.round((Number(prev.score || 50) + cleanScore) / 2)));
        await updateDoc(ref, {
          recordedByUid: uid,
          sentiment: cleanSentiment,
          score: avgScore,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          date: todayDate,
          spaceId,
          ownerUid: spaceId,
          recordedByUid: uid,
          sentiment: cleanSentiment,
          score: cleanScore,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  // Clear all data in CareSpace
  async clearSpaceData(spaceId: string): Promise<void> {
    const subcollections = [
      'medicines',
      'reminders',
      'contacts',
      'memories',
      'emergencyLogs',
      'voiceMessages',
      'moodTrends',
    ];

    try {
      const batch = writeBatch(db);
      for (const sub of subcollections) {
        const q = query(collection(db, 'careSpaces', spaceId, sub), where('spaceId', '==', spaceId));
        const snap = await getDocs(q);
        snap.docs.forEach((d) => batch.delete(d.ref));
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `careSpaces/${spaceId}`);
    }
  },

  // Admin Overview (Verified Platform Admin Only)
  async fetchAdminOverview(): Promise<AdminOverviewData> {
    let usersSnap;
    try {
      usersSnap = await getDocs(collection(db, 'users'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }

    let spacesSnap;
    try {
      spacesSnap = await getDocs(collection(db, 'careSpaces'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'careSpaces');
    }

    const users: AdminUserRecord[] = usersSnap.docs.map((d) => {
      const data = d.data();
      return {
        uid: data.uid || d.id,
        name: data.name || 'CareVoice User',
        email: data.email || '',
        role: (data.role as UserRole) || 'senior',
        activeSpaceId: data.activeSpaceId || d.id,
        careLinkCode: data.careLinkCode,
        createdAt: formatFirestoreTs(data.createdAt),
        updatedAt: formatFirestoreTs(data.updatedAt),
      };
    });

    users.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const spacesById: Record<string, AdminSpaceBundle> = {};

    const spaceEntries = await Promise.all(
      spacesSnap.docs.map(async (spaceDoc) => {
        const sData = spaceDoc.data();
        const spaceId = sData.spaceId || spaceDoc.id;

        const [
          membersSnap,
          medsSnap,
          remsSnap,
          contactsSnap,
          memoriesSnap,
          logsSnap,
          voiceSnap,
          moodSnap,
          profileSnap,
          locSnap,
        ] = await Promise.all([
          getDocs(collection(db, 'careSpaces', spaceId, 'members')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `careSpaces/${spaceId}/members`)
          ),
          getDocs(collection(db, 'careSpaces', spaceId, 'medicines')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `careSpaces/${spaceId}/medicines`)
          ),
          getDocs(collection(db, 'careSpaces', spaceId, 'reminders')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `careSpaces/${spaceId}/reminders`)
          ),
          getDocs(collection(db, 'careSpaces', spaceId, 'contacts')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `careSpaces/${spaceId}/contacts`)
          ),
          getDocs(collection(db, 'careSpaces', spaceId, 'memories')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `careSpaces/${spaceId}/memories`)
          ),
          getDocs(collection(db, 'careSpaces', spaceId, 'emergencyLogs')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `careSpaces/${spaceId}/emergencyLogs`)
          ),
          getDocs(collection(db, 'careSpaces', spaceId, 'voiceMessages')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `careSpaces/${spaceId}/voiceMessages`)
          ),
          getDocs(collection(db, 'careSpaces', spaceId, 'moodTrends')).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `careSpaces/${spaceId}/moodTrends`)
          ),
          getDoc(doc(db, 'careSpaces', spaceId, 'medicalProfile', 'main')).catch((err) =>
            handleFirestoreError(err, OperationType.GET, `careSpaces/${spaceId}/medicalProfile/main`)
          ),
          getDoc(doc(db, 'careSpaces', spaceId, 'locations', 'current')).catch((err) =>
            handleFirestoreError(err, OperationType.GET, `careSpaces/${spaceId}/locations/current`)
          ),
        ]);

        const members: AdminSpaceMember[] = membersSnap.docs.map((m) => {
          const md = m.data();
          return {
            uid: md.uid || m.id,
            spaceId: md.spaceId || spaceId,
            memberRole: (md.memberRole as UserRole) || 'senior',
            displayName: md.displayName || 'Member',
            inviteCode: md.inviteCode || '',
            joinedAt: formatFirestoreTs(md.joinedAt),
          };
        });

        const bundle: AdminSpaceBundle = {
          spaceId,
          ownerUid: sData.ownerUid || spaceId,
          seniorName: sData.seniorName || 'Senior Citizen',
          inviteCode: sData.inviteCode || '',
          createdAt: formatFirestoreTs(sData.createdAt),
          medicalProfile: profileSnap.exists() ? (profileSnap.data() as UserProfile) : null,
          location: locSnap.exists() ? (locSnap.data() as LocationRecord) : null,
          members,
          medicines: medsSnap.docs.map((d) => d.data() as Medicine),
          reminders: remsSnap.docs.map((d) => d.data() as Reminder),
          contacts: contactsSnap.docs.map((d) => d.data() as Contact),
          memories: memoriesSnap.docs.map((d) => d.data() as AIMemory),
          emergencyLogs: logsSnap.docs
            .map((d) => d.data() as EmergencyLog)
            .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')),
          voiceMessages: voiceSnap.docs
            .map((d) => d.data() as VoiceMessage)
            .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')),
          moodTrends: moodSnap.docs
            .map((d) => d.data() as MoodTrend)
            .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
        };

        return bundle;
      })
    );

    let totalMedicines = 0;
    let totalReminders = 0;
    let totalContacts = 0;
    let totalMemories = 0;
    let totalEmergencyLogs = 0;
    let activeEmergencyCount = 0;
    let totalVoiceMessages = 0;
    let totalMoodTrends = 0;

    for (const bundle of spaceEntries) {
      spacesById[bundle.spaceId] = bundle;
      totalMedicines += bundle.medicines.length;
      totalReminders += bundle.reminders.length;
      totalContacts += bundle.contacts.length;
      totalMemories += bundle.memories.length;
      totalEmergencyLogs += bundle.emergencyLogs.length;
      activeEmergencyCount += bundle.emergencyLogs.filter((l) => l.status === 'ACTIVE EMERGENCY').length;
      totalVoiceMessages += bundle.voiceMessages.length;
      totalMoodTrends += bundle.moodTrends.length;
    }

    return {
      users,
      spacesById,
      totals: {
        totalUsers: users.length,
        seniorUsers: users.filter((u) => u.role === 'senior').length,
        familyUsers: users.filter((u) => u.role === 'family').length,
        totalSpaces: spaceEntries.length,
        totalMedicines,
        totalReminders,
        totalContacts,
        totalMemories,
        totalEmergencyLogs,
        activeEmergencyCount,
        totalVoiceMessages,
        totalMoodTrends,
      },
      fetchedAt: new Date().toISOString(),
    };
  },
};
