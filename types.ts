export interface Ticket {
  id: string; // The QR code content
  guestId: string;
  index: number; // 1, 2, or 3
  isScanned: boolean;
  scannedAt?: string;
}

export interface Guest {
  id: string;
  name: string;
  accountNumber: string;
  email: string;
  tickets: Ticket[];
  emailSent: boolean;
  entryStatus: 'pending' | 'partial' | 'admitted';
  scannedCount: number;
}

export interface AppState {
  user: 'admin' | null;
  currentView: 'login' | 'dashboard' | 'guests' | 'scanner' | 'history';
}

export interface ImportRow {
  Nombre: string;
  Cuenta: string | number;
  Correo: string;
  [key: string]: any;
}

export interface EventDetails {
  name: string;
  date: string;
  time: string;
}