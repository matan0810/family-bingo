/** The backend this build is made with (vite.config.ts). */
declare module '@backend' {
  export const backend: import('./store/backend').Actions;
  export const parts: import('./store/backend').Parts;
}
