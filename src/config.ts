/**
 * The site's own constants: the Firebase project, the one-time migration seed and the welcome
 * screen's card. The game's numbers are in shared/game/config.ts, texts in src/i18n/.
 */

export const FIREBASE = {
  apiKey: 'AIzaSyCvZu7ozy2-NFuE1ysuIU_EnFbO12LntVE',
  authDomain: 'family-bingo-4c8e7.firebaseapp.com',
  projectId: 'family-bingo-4c8e7',
  storageBucket: 'family-bingo-4c8e7.firebasestorage.app',
  messagingSenderId: '564240750544',
  appId: '1:564240750544:web:706f367543d2903c660bd5',
};

/**
 * Title, players, founders and admins all come from config/settings. LEGACY is only a one-time
 * migration from the first version, where they were fixed in the code: when config/settings does
 * not exist yet, the app creates it from these, so the running game carries on unchanged.
 */
export const LEGACY = {
  title: '',
  players: ['אבא', 'אמא', 'מתן', 'אורי', 'עדי', 'הדר'],
  founders: ['מתן', 'אורי'],
  admins: [] as string[],
};

/** The welcome screen's little card. */
export const MINI = ['🚗', '☕', '📸', '😴', '🍕', '🎵', '🗺️', '🍦', '🏖️'] as const;
