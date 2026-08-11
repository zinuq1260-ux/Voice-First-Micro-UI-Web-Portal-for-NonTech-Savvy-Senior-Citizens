import { Medicine, Reminder, Contact, EmergencyLog, LocationRecord, User } from '../types';

// Storage key namespacing helper
export const getScopedKey = (userId: string | null, key: string) => {
  return userId ? `carevoice_${userId}_${key}` : `carevoice_guest_${key}`;
};

export const userStorage = {
  getItem: <T>(userId: string | null, key: string, defaultValue: T): T => {
    const scopedKey = getScopedKey(userId, key);
    const val = localStorage.getItem(scopedKey);
    if (val === null) return defaultValue;
    try {
      if (typeof defaultValue === 'string' && !val.startsWith('"') && !val.startsWith('{') && !val.startsWith('[')) {
        return val as unknown as T;
      }
      return JSON.parse(val) as T;
    } catch {
      return val as unknown as T;
    }
  },
  setItem: <T>(userId: string | null, key: string, value: T): void => {
    const scopedKey = getScopedKey(userId, key);
    const val = typeof value === 'string' ? value : JSON.stringify(value);
    localStorage.setItem(scopedKey, val);
  },
  removeItem: (userId: string | null, key: string): void => {
    const scopedKey = getScopedKey(userId, key);
    localStorage.removeItem(scopedKey);
  }
};

// Global Auth Storage to determine who is logged in
export const authStorage = {
  getUser: (): User | null => {
    const savedUser = localStorage.getItem('carevoice_user');
    if (!savedUser) return null;
    try {
      return JSON.parse(savedUser);
    } catch {
      return null;
    }
  },
  getToken: (): string | null => {
    return localStorage.getItem('carevoice_token');
  },
  setSession: (user: User, token: string) => {
    localStorage.setItem('carevoice_user', JSON.stringify(user));
    localStorage.setItem('carevoice_token', token);
  },
  clearSession: () => {
    localStorage.removeItem('carevoice_user');
    localStorage.removeItem('carevoice_token');
  }
};

// API Fetch service wrapper
export class ApiService {
  private token: string | null = null;
  private userId: string | null = null;

  constructor() {
    this.token = authStorage.getToken();
    const user = authStorage.getUser();
    this.userId = user ? user.id : null;
  }

  setCredentials(token: string | null, userId: string | null) {
    this.token = token;
    this.userId = userId;
  }

  private getHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...extraHeaders
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    return headers;
  }

  // Getters & Setters for user preferences namespaced to current user
  getVoiceGender(customUserId?: string | null): 'female' | 'male' {
    const uid = customUserId !== undefined ? customUserId : this.userId;
    return userStorage.getItem<'female' | 'male'>(uid, 'voice_gender', 'female');
  }

  setVoiceGender(gender: 'female' | 'male', customUserId?: string | null) {
    const uid = customUserId !== undefined ? customUserId : this.userId;
    userStorage.setItem(uid, 'voice_gender', gender);
  }

  getTextSize(customUserId?: string | null): 'low' | 'normal' | 'large' | 'xlarge' | 'ultra' {
    const uid = customUserId !== undefined ? customUserId : this.userId;
    return userStorage.getItem<'low' | 'normal' | 'large' | 'xlarge' | 'ultra'>(uid, 'text_size', 'large');
  }

  setTextSize(size: 'low' | 'normal' | 'large' | 'xlarge' | 'ultra', customUserId?: string | null) {
    const uid = customUserId !== undefined ? customUserId : this.userId;
    userStorage.setItem(uid, 'text_size', size);
  }

  getVoiceVolume(customUserId?: string | null): number {
    const uid = customUserId !== undefined ? customUserId : this.userId;
    const val = userStorage.getItem<string>(uid, 'voice_volume', '1.5');
    return parseFloat(val);
  }

  setVoiceVolume(volume: number, customUserId?: string | null) {
    const uid = customUserId !== undefined ? customUserId : this.userId;
    userStorage.setItem(uid, 'voice_volume', volume.toString());
  }

  getSpeechRate(customUserId?: string | null): number {
    const uid = customUserId !== undefined ? customUserId : this.userId;
    const val = userStorage.getItem<string>(uid, 'speech_rate', '1.0');
    return parseFloat(val);
  }

  setSpeechRate(rate: number, customUserId?: string | null) {
    const uid = customUserId !== undefined ? customUserId : this.userId;
    userStorage.setItem(uid, 'speech_rate', rate.toString());
  }

  // API methods
  async fetchMedicines(): Promise<Medicine[]> {
    if (!this.token) return [];
    const res = await fetch('/api/medicines', { headers: this.getHeaders() });
    return res.ok ? res.json() : [];
  }

  async addMedicine(med: Partial<Medicine>): Promise<Medicine> {
    const res = await fetch('/api/medicines', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(med)
    });
    if (!res.ok) throw new Error('Failed to add medicine');
    return res.json();
  }

  async updateMedicine(id: string, taken: boolean): Promise<Medicine> {
    const res = await fetch(`/api/medicines/${id}`, {
      method: 'PATCH',
      headers: this.getHeaders(),
      body: JSON.stringify({ taken })
    });
    if (!res.ok) throw new Error('Failed to update medicine');
    return res.json();
  }

  async deleteMedicine(id: string): Promise<void> {
    const res = await fetch(`/api/medicines/${id}`, {
      method: 'DELETE',
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete medicine');
  }

  async fetchReminders(): Promise<Reminder[]> {
    if (!this.token) return [];
    const res = await fetch('/api/reminders', { headers: this.getHeaders() });
    return res.ok ? res.json() : [];
  }

  async addReminder(reminder: Partial<Reminder>): Promise<Reminder> {
    const res = await fetch('/api/reminders', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(reminder)
    });
    if (!res.ok) throw new Error('Failed to add reminder');
    return res.json();
  }

  async deleteReminder(id: string): Promise<void> {
    const res = await fetch(`/api/reminders/${id}`, {
      method: 'DELETE',
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete reminder');
  }

  async fetchContacts(): Promise<Contact[]> {
    if (!this.token) return [];
    const res = await fetch('/api/contacts', { headers: this.getHeaders() });
    return res.ok ? res.json() : [];
  }

  async addContact(contact: Partial<Contact>): Promise<Contact> {
    const res = await fetch('/api/contacts', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(contact)
    });
    if (!res.ok) throw new Error('Failed to add contact');
    return res.json();
  }

  async deleteContact(id: string): Promise<void> {
    const res = await fetch(`/api/contacts/${id}`, {
      method: 'DELETE',
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error('Failed to delete contact');
  }

  async fetchEmergencyLogs(): Promise<EmergencyLog[]> {
    if (!this.token) return [];
    const res = await fetch('/api/emergency/logs', { headers: this.getHeaders() });
    return res.ok ? res.json() : [];
  }

  async checkEmergencyStatus(): Promise<{ hasActiveEmergency: boolean; activeLog: EmergencyLog | null; logs: EmergencyLog[] }> {
    if (!this.token) return { hasActiveEmergency: false, activeLog: null, logs: [] };
    const res = await fetch('/api/emergency/status', { headers: this.getHeaders() });
    if (!res.ok) return { hasActiveEmergency: false, activeLog: null, logs: [] };
    return res.json();
  }

  async acknowledgeEmergency(): Promise<{ success: boolean; logs: EmergencyLog[] }> {
    const res = await fetch('/api/emergency/acknowledge', {
      method: 'POST',
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error('Failed to acknowledge emergency');
    return res.json();
  }

  async triggerEmergency(trigger: string): Promise<EmergencyLog> {
    const res = await fetch('/api/emergency/trigger', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({
        trigger,
        timestamp: new Date().toISOString()
      })
    });
    if (!res.ok) throw new Error('Failed to trigger emergency');
    return res.json();
  }

  async fetchLastKnownLocation(): Promise<LocationRecord | null> {
    if (!this.token) return null;
    const res = await fetch('/api/location/last-known', {
      headers: this.getHeaders({ 'x-family-access': 'true' })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.success ? data.location : null;
  }

  async updateLocation(lat: number, lng: number, accuracy: number, address: string, addressBn: string): Promise<LocationRecord | null> {
    const res = await fetch('/api/location/update', {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({
        latitude: lat,
        longitude: lng,
        accuracy,
        address,
        addressBn
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.success ? data.location : null;
  }

  async fetchVoiceMessages(): Promise<any[]> {
    if (!this.token) return [];
    const res = await fetch('/api/voice-messages', { headers: this.getHeaders() });
    return res.ok ? res.json() : [];
  }

  async clearAllData(): Promise<void> {
    const res = await fetch('/api/data/all', {
      method: 'DELETE',
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error('Failed to clear all data');
  }

  async logout(): Promise<void> {
    try {
      await fetch('/api/auth/logout', { method: 'POST', headers: this.getHeaders() });
    } catch (e) {
      console.warn("Logout request failed", e);
    }
  }
}

export const api = new ApiService();
