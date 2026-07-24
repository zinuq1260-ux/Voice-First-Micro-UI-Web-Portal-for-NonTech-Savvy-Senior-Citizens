export type Language = 'en' | 'bn';

export type VoiceGender = 'female' | 'male';

export type UserRole = 'senior' | 'family';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface Medicine {
  id: string;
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
  title: string;
  titleBn: string;
  time: string;
  type: 'medicine' | 'water' | 'appointment' | 'exercise' | 'checkup';
  completed: boolean;
  date: string;
}

export interface Contact {
  id: string;
  name: string;
  relationship: string;
  relationshipBn: string;
  phone: string;
  isEmergency: boolean;
  avatarBg: string;
}

export interface AIMemory {
  id: string;
  category: 'Health' | 'Medication' | 'Preference' | 'Doctor' | 'Family';
  fact: string;
  factBn: string;
  timestamp: string;
}

export interface EmergencyLog {
  id: string;
  timestamp: string;
  trigger: string;
  status: 'ACTIVE EMERGENCY' | 'Notified' | 'Resolved' | 'Dispatched' | 'Acknowledged';
  familyNotified: boolean;
  acknowledged?: boolean;
}

export interface LocationRecord {
  latitude: number;
  longitude: number;
  accuracy: number;
  address?: string;
  addressBn?: string;
  timestamp: string;
  batteryLevel?: number;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  language: Language;
}
