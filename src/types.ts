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
  category: 'Health' | 'Medication' | 'Preference' | 'Doctor' | 'Family';
  fact: string;
  factBn: string;
  timestamp: string;
}

export interface EmergencyLog {
  id: string;
  userId?: string;
  timestamp: string;
  trigger: string;
  status: 'ACTIVE EMERGENCY' | 'Notified' | 'Resolved' | 'Dispatched' | 'Acknowledged';
  familyNotified: boolean;
  acknowledged?: boolean;
}

export interface LocationRecord {
  latitude: number;
  userId?: string;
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
  sender: 'senior' | 'family';
  audioData: string;
  timestamp: string;
  read: boolean;
  archived?: boolean;
}
