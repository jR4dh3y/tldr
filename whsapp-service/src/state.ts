// Global-ish runtime state for the sidecar

export let lastQrDataUrl: string | null = null;
export let isReady = false;
export let isAuthenticated = false;

export type StoredMessage = {
  id: string;
  chatId: string;
  author?: string | null;
  fromMe: boolean;
  body: string;
  timestamp: number;
};

// setters
export function setQr(dataUrl: string | null) {
  lastQrDataUrl = dataUrl;
}
export function setReady(v: boolean) {
  isReady = v;
}
export function setAuthenticated(v: boolean) {
  isAuthenticated = v;
}
