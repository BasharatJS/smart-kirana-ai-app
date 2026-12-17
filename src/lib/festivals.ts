/**
 * Festivals that change what a kirana sells. Lunar dates move every year and can shift by a
 * day with the local panchang or moon sighting, so this list is checked and extended each year.
 * 2027 dates: Astrosage (New Delhi panchang) and published 2027 holiday lists, checked Dec 2026.
 * Gudi Padwa and Ganesh Chaturthi 2027 are left out until their dates are confirmed.
 */
export interface Festival {
  id: string;
  date: string; // YYYY-MM-DD
  name: { en: string; hi: string };
  /** Words matched against product names/aliases, in the order shown to the shopkeeper. */
  items: string[];
}

export const FESTIVALS: Festival[] = [
  { id: 'christmas-2026', date: '2026-12-25', name: { en: 'Christmas', hi: 'क्रिसमस' }, items: ['cake', 'bread', 'butter', 'biscuit', 'chocolate', 'cold drink'] },
  { id: 'newyear-2027', date: '2027-01-01', name: { en: 'New Year', hi: 'नया साल' }, items: ['cold drink', 'chips', 'namkeen', 'cake', 'paneer'] },
  { id: 'eid-2027', date: '2027-03-10', name: { en: 'Eid-ul-Fitr', hi: 'ईद-उल-फ़ितर' }, items: ['sevai', 'milk', 'sugar', 'dry fruits', 'ghee'] },
  { id: 'holi-2027', date: '2027-03-22', name: { en: 'Holi', hi: 'होली' }, items: ['sugar', 'maida', 'ghee', 'milk', 'oil', 'namkeen'] },
  { id: 'rakhi-2027', date: '2027-08-17', name: { en: 'Raksha Bandhan', hi: 'रक्षा बंधन' }, items: ['sweets', 'dry fruits', 'chocolate', 'ghee'] },
  { id: 'janmashtami-2027', date: '2027-08-25', name: { en: 'Janmashtami', hi: 'जन्माष्टमी' }, items: ['milk', 'curd', 'butter', 'makhana', 'sugar'] },
  { id: 'navratri-2027', date: '2027-09-30', name: { en: 'Navratri', hi: 'नवरात्रि' }, items: ['sabudana', 'peanuts', 'rock salt', 'singhada atta', 'ghee'] },
  { id: 'dussehra-2027', date: '2027-10-09', name: { en: 'Dussehra', hi: 'दशहरा' }, items: ['sweets', 'agarbatti', 'ghee', 'sugar'] },
  { id: 'diwali-2027', date: '2027-10-29', name: { en: 'Diwali', hi: 'दिवाली' }, items: ['ghee', 'besan', 'sugar', 'oil', 'dry fruits', 'maida', 'agarbatti'] },
];

const DAY = 86_400_000;

/** Festivals starting within `withinDays` from today (today included), nearest first. */
export function upcomingFestivals(now = Date.now(), withinDays = 30): (Festival & { inDays: number })[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return FESTIVALS.map((f) => {
    const [y, m, d] = f.date.split('-').map(Number);
    const inDays = Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / DAY);
    return { ...f, inDays };
  })
    .filter((f) => f.inDays >= 0 && f.inDays <= withinDays)
    .sort((a, b) => a.inDays - b.inDays);
}
