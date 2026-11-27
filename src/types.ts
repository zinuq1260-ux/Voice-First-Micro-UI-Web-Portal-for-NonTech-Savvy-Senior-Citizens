export type Language = 'en' | 'bn';

export type VoiceGender = 'female' | 'male';

export type UserRole = 'senior' | 'family';

export interface User {
  id: string;
  uid?: string;
  name: string;
  email: string;
  role: UserRole;
  activeSpaceId?: string;
  careLinkCode?: string;
  createdAt?: string;
}

export interface UserSettings {
  uid: string;
  language: Language;
  voiceGender: VoiceGender;
  textSize: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra';
  voiceVolume: number;
  speechRate: number;
  darkMode?: boolean;
  highContrast?: boolean;
  bengaliVoiceEnabled?: boolean;
  familyVoiceEnabled?: boolean;
  ttsRate?: number;
  ttsPitch?: number;
}

export interface UserProfile {
  id?: string;
  name: string;
  age: string | number;
  gender: string;
  bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'O+' | 'O-' | 'AB+' | 'AB-';
  phone: string;
  emergencyPhone: string;
  emergencyContactName: string;
  location: string;
  medicalConditions: string;
  allergies: string;
  doctorName: string;
  doctorPhone: string;
  hospitalName: string;
  avatarUrl?: string;
}

export interface Medicine {
  id: string;
  userId?: string;
  spaceId?: string;
  name: string;
  dosage: string;
  timeSlot: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
  time: string;
  instructions: string;
  taken: boolean;
  takenAt?: string;
  color: string;
}

export interface Reminder {
  id: string;
  userId?: string;
  spaceId?: string;
  title: string;
  titleBn: string;
  time: string;
  type: 'medicine' | 'water' | 'appointment' | 'exercise' | 'checkup';
  completed: boolean;
  date: string;
}

export interface Contact {
  id: string;
  userId?: string;
  spaceId?: string;
  name: string;
  relationship: string;
  relationshipBn: string;
  phone: string;
  isEmergency: boolean;
  avatarBg: string;
}

export interface AIMemory {
  id: string;
  userId?: string;
  spaceId?: string;
  category: 'Health' | 'Medication' | 'Preference' | 'Doctor' | 'Family';
  fact: string;
  factBn: string;
  timestamp: string;
}

export interface EmergencyLog {
  id: string;
  userId?: string;
  spaceId?: string;
  timestamp: string;
  trigger: string;
  status: 'ACTIVE EMERGENCY' | 'Notified' | 'Resolved' | 'Dispatched' | 'Acknowledged';
  familyNotified: boolean;
  acknowledged?: boolean;
}

export interface LocationRecord {
  latitude: number;
  userId?: string;
  spaceId?: string;
  longitude: number;
  accuracy: number;
  address?: string;
  addressBn?: string;
  timestamp: string;
  batteryLevel?: number;
}

export interface ChatMessage {
  id: string;
  userId?: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  language: Language;
}

export interface VoiceMessage {
  id: string;
  userId?: string;
  spaceId?: string;
  sender: 'senior' | 'family';
  audioData: string;
  timestamp: string;
  read: boolean;
  archived?: boolean;
}

export interface MoodTrend {
  date: string;
  sentiment: 'Happy' | 'Neutral' | 'Sad' | 'Anxious' | 'Angry';
  score: number;
}

export interface AdminUserRecord {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  activeSpaceId: string;
  careLinkCode?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminSpaceMember {
  uid: string;
  spaceId: string;
  memberRole: UserRole;
  displayName: string;
  inviteCode: string;
  joinedAt?: string;
}

export interface AdminSpaceBundle {
  spaceId: string;
  ownerUid: string;
  seniorName: string;
  inviteCode: string;
  createdAt?: string;
  medicalProfile: UserProfile | null;
  location: LocationRecord | null;
  members: AdminSpaceMember[];
  medicines: Medicine[];
  reminders: Reminder[];
  contacts: Contact[];
  memories: AIMemory[];
  emergencyLogs: EmergencyLog[];
  voiceMessages: VoiceMessage[];
  moodTrends: MoodTrend[];
}

export interface AdminOverviewData {
  users: AdminUserRecord[];
  spacesById: Record<string, AdminSpaceBundle>;
  totals: {
    totalUsers: number;
    seniorUsers: number;
    familyUsers: number;
    totalSpaces: number;
    totalMedicines: number;
    totalReminders: number;
    totalContacts: number;
    totalMemories: number;
    totalEmergencyLogs: number;
    activeEmergencyCount: number;
    totalVoiceMessages: number;
    totalMoodTrends: number;
  };
  fetchedAt: string;
}

