'use client';

import { useEffect } from 'react';
import { getFirebaseApp, initFirebaseAnalytics } from '@/lib/firebase';

export default function FirebaseInit() {
  useEffect(() => {
    getFirebaseApp();
    initFirebaseAnalytics();
  }, []);

  return null;
}
