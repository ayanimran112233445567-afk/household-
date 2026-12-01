export const firebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    'AIzaSyBDfiwNDpUp2WFkJ80wBZtm7OAkw9vaxF4',
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    'house-expences.firebaseapp.com',
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'house-expences',
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    'house-expences.firebasestorage.app',
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '691656595469',
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    '1:691656595469:web:bb3ef620b7240a77085d44',
  measurementId:
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || 'G-EENSN01TSE',
};

export const FIRESTORE_COLLECTIONS = {
  families: 'families',
  users: 'users',
  sessions: 'sessions',
  expenses: 'expenses',
  categoryBudgets: 'category_budgets',
  billReminders: 'bill_reminders',
  savingsGoals: 'savings_goals',
  appMeta: 'app_meta',
} as const;
