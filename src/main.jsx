// src/main.jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Firebase imports
import { initializeApp } from 'firebase/app'
import { getFirestore }   from 'firebase/firestore'
import { getStorage }     from 'firebase/storage'
import { getAuth, signInAnonymously } from 'firebase/auth'

// 1) Your Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyAO-NpnxjOhyEGvmfWuUSIKxjyisoo3y68",
  authDomain: "mrpl2-2c11f.firebaseapp.com",
  projectId: "mrpl2-2c11f",
  storageBucket: "mrpl2-2c11f.firebasestorage.app",
  messagingSenderId: "606981268892",
  appId: "1:606981268892:web:ea68b4b9b293f2931d1459"
}

// 2) Initialize Firebase
const app = initializeApp(firebaseConfig)
export const db      = getFirestore(app)
export const storage = getStorage(app)

// 3) Anonymous Auth for secure rules
const auth = getAuth(app)
signInAnonymously(auth).catch(err => console.error('Auth error:', err))

// 4) Mount React
const rootElement = document.getElementById('root')
const root = ReactDOM.createRoot(rootElement)
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
