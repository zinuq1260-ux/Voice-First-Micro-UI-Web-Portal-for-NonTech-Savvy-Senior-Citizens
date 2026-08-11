const fs = require('fs');
let code = fs.readFileSync('src/types.ts', 'utf8');

const toReplace = [
  "export interface Medicine {\n  id: string;",
  "export interface Reminder {\n  id: string;",
  "export interface Contact {\n  id: string;",
  "export interface AIMemory {\n  id: string;",
  "export interface EmergencyLog {\n  id: string;",
  "export interface LocationRecord {\n  latitude: number;",
  "export interface ChatMessage {\n  id: string;",
  "export interface VoiceMessage {\n  id: string;"
];

toReplace.forEach(search => {
  const replace = search + "\n  userId?: string;";
  code = code.replace(search, replace);
});

fs.writeFileSync('src/types.ts', code);
