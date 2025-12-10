import { Guest, Ticket, EventDetails } from '../types';

const GUESTS_KEY = 'tripass_guests_v1';
const EVENT_KEY = 'tripass_event_details_v1';

export const StorageService = {
  getGuests: (): Guest[] => {
    try {
      const data = localStorage.getItem(GUESTS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error("Failed to load guests", e);
      return [];
    }
  },

  saveGuests: (guests: Guest[]) => {
    localStorage.setItem(GUESTS_KEY, JSON.stringify(guests));
  },

  addGuest: (guest: Guest) => {
    const guests = StorageService.getGuests();
    guests.push(guest);
    StorageService.saveGuests(guests);
  },

  clearData: () => {
    localStorage.removeItem(GUESTS_KEY);
    // Optional: Keep event details or clear them too? Keeping them for convenience.
  },

  getEventDetails: (): EventDetails => {
    try {
        const data = localStorage.getItem(EVENT_KEY);
        return data ? JSON.parse(data) : { name: 'Evento Especial', date: '', time: '' };
    } catch (e) {
        return { name: 'Evento Especial', date: '', time: '' };
    }
  },

  saveEventDetails: (details: EventDetails) => {
      localStorage.setItem(EVENT_KEY, JSON.stringify(details));
  },

  // Helper to validate a specific ticket code
  findTicket: (code: string): { guest: Guest, ticket: Ticket } | null => {
    const guests = StorageService.getGuests();
    for (const guest of guests) {
      const ticket = guest.tickets.find(t => t.id === code);
      if (ticket) {
        return { guest, ticket };
      }
    }
    return null;
  },

  updateGuestTicket: (guestId: string, ticketId: string) => {
    const guests = StorageService.getGuests();
    const guestIndex = guests.findIndex(g => g.id === guestId);
    if (guestIndex === -1) return null;

    const guest = guests[guestIndex];
    const ticketIndex = guest.tickets.findIndex(t => t.id === ticketId);
    
    if (ticketIndex !== -1 && !guest.tickets[ticketIndex].isScanned) {
        guest.tickets[ticketIndex].isScanned = true;
        guest.tickets[ticketIndex].scannedAt = new Date().toISOString();
        
        // Update guest entry status logic
        const scannedCount = guest.tickets.filter(t => t.isScanned).length;
        guest.scannedCount = scannedCount;
        
        if (scannedCount === 3) {
            guest.entryStatus = 'admitted';
        } else if (scannedCount > 0) {
            guest.entryStatus = 'partial';
        }
        
        guests[guestIndex] = guest;
        StorageService.saveGuests(guests);
        return guest;
    }
    return guest;
  }
};