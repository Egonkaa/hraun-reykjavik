// Illustrative sample listings. Numbers live here; words live in src/i18n/<locale>.ts
// so a translation never has to touch prices or sizes.

/** ECB euro reference rate. Update both values together. */
export const FX = { iskPerEur: 136.8, asOf: '2026-12-11', source: 'ECB reference rate' } as const;

export type Listing = {
  id: 'thingholt' | 'loft' | 'shore' | 'laugardalur' | 'hlidarendi';
  district: 'midborg' | 'vesturbaer' | 'laugardalur' | 'hlidarendi';
  postcode: string;
  sizeM2: number;
  rooms: number;
  bedrooms: number;
  bathrooms: number;
  built: number;
  priceIsk: number;
  exterior: string; // image id in config/images.json
  interior: string;
  featured?: boolean;
  isNew?: boolean;
};

export const listings: Listing[] = [
  { id: 'thingholt', district: 'midborg', postcode: '101', sizeM2: 168, rooms: 5, bedrooms: 3, bathrooms: 2, built: 1912,
    priceIsk: 189_000_000, exterior: 'thingholt-exterior', interior: 'thingholt-interior', featured: true },
  { id: 'loft', district: 'midborg', postcode: '101', sizeM2: 96, rooms: 3, bedrooms: 2, bathrooms: 1, built: 1934,
    priceIsk: 99_500_000, exterior: 'loft-exterior', interior: 'loft-interior' },
  { id: 'shore', district: 'vesturbaer', postcode: '107', sizeM2: 212, rooms: 6, bedrooms: 4, bathrooms: 3, built: 2019,
    priceIsk: 245_000_000, exterior: 'shore-exterior', interior: 'shore-interior' },
  { id: 'laugardalur', district: 'laugardalur', postcode: '104', sizeM2: 184, rooms: 5, bedrooms: 3, bathrooms: 2, built: 1964,
    priceIsk: 176_500_000, exterior: 'laugardalur-exterior', interior: 'laugardalur-interior' },
  { id: 'hlidarendi', district: 'hlidarendi', postcode: '102', sizeM2: 118, rooms: 4, bedrooms: 3, bathrooms: 2, built: 2026,
    priceIsk: 112_900_000, exterior: 'hlidarendi-exterior', interior: 'hlidarendi-interior', isNew: true },
];

export const districts = [
  { id: 'midborg', postcode: '101', image: 'district-midborg' },
  { id: 'vesturbaer', postcode: '107', image: 'district-vesturbaer' },
  { id: 'laugardalur', postcode: '104', image: 'district-laugardalur' },
  { id: 'hlidarendi', postcode: '102', image: 'district-hlidarendi' },
] as const;

export function toEur(isk: number) {
  return Math.round(isk / FX.iskPerEur / 1000) * 1000;
}
