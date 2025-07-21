// uploadPrompts.js
import fs from 'fs';
import path from 'path';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

// 1) Firebase config (same as in your app)
const firebaseConfig = {
  apiKey: "AIzaSyAO-NpnxjOhyEGvmfWuUSIKxjyisoo3y68",
  authDomain: "mrpl2-2c11f.firebaseapp.com",
  projectId: "mrpl2-2c11f",
  storageBucket: "mrpl2-2c11f.firebasestorage.app",
  messagingSenderId: "606981268892",
  appId: "1:606981268892:web:ea68b4b9b293f2931d1459"
};

const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// 2) Read & parse your .data file
const dataPath = path.resolve('cmuarctic_subset.data');
const raw      = fs.readFileSync(dataPath, 'utf-8');

// New: extract both ID and text
const prompts = raw
  .split('\n')
  .map(line => {
    const m = line.match(/^\s*\(\s*(\S+)\s+"(.+)"\s*\)/);
    return m ? { id: m[1], text: m[2] } : null;
  })
  .filter(Boolean);

console.log(`Parsed ${prompts.length} prompts.`);

// 3) Upload to Firestore under config/prompts
async function upload() {
  const ref = doc(db, 'config', 'prompts');
  await setDoc(ref, { prompts });
  console.log('✅ Prompts uploaded to config/prompts');
}

upload().catch(err => {
  console.error(err);
  process.exit(1);
});