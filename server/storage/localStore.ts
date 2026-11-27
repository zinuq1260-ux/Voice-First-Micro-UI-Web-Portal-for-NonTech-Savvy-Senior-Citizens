import fs from "fs";
import path from "path";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password: string;
  role: "senior" | "family";
  createdAt: string;
  linkedSeniorEmail?: string;
  linkedSeniorId?: string;
}

export interface LocationRecord {
  userId?: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  address?: string;
  addressBn?: string;
  timestamp: string;
  batteryLevel?: number;
}

export interface UserDataStore {
  medicines: any[];
  reminders: any[];
  contacts: any[];
  memories: any[];
  emergencyLogs: any[];
  moodTrends: any[];
  voiceMessages: any[];
  lastKnownLocation?: LocationRecord;
}

const DATA_FILE = path.join(process.cwd(), "carevoice_db.json");

export const users: UserRecord[] = [];
export const userStore: Record<string, UserDataStore> = {};

export function loadDbFromDisk(): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const data = JSON.parse(raw);

    if (Array.isArray(data.users)) {
      users.length = 0;
      users.push(...data.users);
    }
    if (data.userStore && typeof data.userStore === "object") {
      Object.assign(userStore, data.userStore);
    }
  } catch (err) {
    console.error("Failed to load local store from disk:", err);
  }
}

export function saveDbToDisk(): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ users, userStore }, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to save local store to disk:", err);
  }
}

export function getUserStore(userId: string): UserDataStore {
  if (!userStore[userId]) {
    userStore[userId] = {
      medicines: [],
      reminders: [],
      contacts: [],
      memories: [],
      emergencyLogs: [],
      moodTrends: [],
      voiceMessages: [],
      lastKnownLocation: {
        latitude: 23.8103,
        longitude: 90.4125,
        accuracy: 12,
        address: "Dhaka, Bangladesh (Home Area)",
        addressBn: "ঢাকা, বাংলাদেশ (বাসা সংলগ্ন এলাকা)",
        timestamp: new Date().toISOString(),
      },
    };
    saveDbToDisk();
  }
  return userStore[userId];
}

export function resetUserStore(userId: string): void {
  userStore[userId] = {
    medicines: [],
    reminders: [],
    contacts: [],
    memories: [],
    emergencyLogs: [],
    moodTrends: [],
    voiceMessages: [],
  };
  saveDbToDisk();
}

loadDbFromDisk();
