/** French labels of the codes the API returns for offers (types and categories). */

const LISTING_TYPES: Record<string, string> = {
  APARTMENT: 'Appartement',
  CONDO: 'Appartement',
  LOFT: 'Loft',
  HOUSE: 'Maison',
  TOWNHOUSE: 'Maison de ville',
  VILLA: 'Villa',
  STUDIO: 'Studio',
  ROOM: 'Chambre privée',
  CABIN: 'Cabane',
  SHARED_ROOM: 'Chambre partagée',
  PRIVATE_ROOM_STUDENTS: 'Chambre étudiante',
  SHARED_ROOM_STUDENTS: 'Chambre partagée étudiante',
  ENTIRE_MAISON_STUDENTS: 'Maison étudiante',
};

const CATEGORIES: Record<string, string> = {
  adventure: 'Aventure',
  cultural: 'Culture',
  'water-sports': 'Sports nautiques',
  desert: 'Désert',
  gastronomy: 'Gastronomie',
  nature: 'Nature',
  wellness: 'Bien-être',
  photography: 'Photographie',
  crafts: 'Artisanat',
  music: 'Musique',
  cleaning: 'Ménage',
  catering: 'Traiteur',
  transport: 'Transport',
  beauty: 'Beauté',
  sport: 'Sport',
  cooking: 'Cuisine',
  workshop: 'Atelier',
  chef: 'Chef à domicile',
  massage: 'Massage',
};

const humanize = (code: string) => {
  const s = code.replace(/[_-]+/g, ' ').toLowerCase().trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const listingTypeLabel = (code?: string) => (code ? LISTING_TYPES[code] || humanize(code) : '');
export const categoryLabel = (code?: string) => (code ? CATEGORIES[code] || CATEGORIES[code.toLowerCase()] || humanize(code) : '');
export const isStudentType = (code?: string) => !!code && code.includes('STUDENTS');

/** "120" or "120 min" → "2 h"; "90" → "1 h 30". */
export const formatDuration = (value?: number | string) => {
  const minutes = Number(String(value ?? '').replace(/[^\d.]/g, ''));
  if (!minutes) return '';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
};
