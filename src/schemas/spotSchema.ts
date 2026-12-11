import { z } from 'zod';

const beerBrandEnum = z.enum([
  'primus72',
  'turboking',
  'mutzig',
  'heineken',
  'skol',
  'nkoyi',
  'nkoyi_rousse',
  'castel',
  'beaufort',
  'doppel',
  'export33',
  'guinness',
  'simba',
  'tembo',
]);

const communeEnum = z.enum([
  'bandalungwa',
  'matonge',
  'limete',
  'gombe',
  'ngaliema',
  'kintambo',
]);

const paymentEnum = z.enum(['cash', 'mpesa', 'airtel', 'orange']);

const ambianceEnum = z.enum(['calme', 'animee', 'live_dj']);

export const priceReportSchema = z.object({
  placeId: z.string().min(1).max(128),
  commune: communeEnum,
  prices: z.record(
    beerBrandEnum,
    z
      .number()
      .int('Le prix doit être un nombre entier en CDF')
      .min(1000, 'Minimum 1 000 CDF')
      .max(60000, 'Maximum 60 000 CDF')
      .optional()
  ),
  isIceCold: z.boolean(),
  hasGenerator: z.boolean(),
  ambiance: ambianceEnum,
  paymentMethods: z.array(paymentEnum).min(1, 'Sélectionnez au moins un mode de paiement'),
  landmark: z.string().trim().max(140, 'Repère local limité à 140 caractères'),
  happyHourActive: z.boolean(),
  happyHourPromo: z.string().trim().max(120, 'Description promo limitée à 120 caractères'),
  happyHourUntil: z
    .string()
    .trim()
    .regex(/^(\d{2}:\d{2})?$/, 'Format attendu HH:MM'),
});

export const newNgandaSpotSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nom du spot requis (min 2 caractères)')
    .max(80, 'Nom trop long (max 80 caractères)'),
  commune: communeEnum,
  landmark: z
    .string()
    .trim()
    .min(4, 'Ajoutez un repère local précis (ex: En face de l’arrêt...)')
    .max(140, 'Repère local limité à 140 caractères'),
  lat: z.number().min(-4.6, 'Hors zone Kinshasa').max(-4.1, 'Hors zone Kinshasa'),
  lng: z.number().min(15.05, 'Hors zone Kinshasa').max(15.6, 'Hors zone Kinshasa'),
  primaryBrand: beerBrandEnum,
  primaryPrice: z
    .number()
    .int('Le prix doit être un entier en CDF')
    .min(1000, 'Minimum 1 000 CDF')
    .max(60000, 'Maximum 60 000 CDF'),
  isIceCold: z.boolean(),
  hasGenerator: z.boolean(),
  ambiance: ambianceEnum,
  paymentMethods: z.array(paymentEnum).min(1, 'Sélectionnez au moins un mode de paiement'),
  happyHourActive: z.boolean(),
  happyHourPromo: z.string().trim().max(120),
});

export const alertPreferencesSchema = z.object({
  enabled: z.boolean(),
  watchedCommunes: z.array(communeEnum).max(6),
  notifyPriceDrops: z.boolean(),
  notifyHappyHours: z.boolean(),
});

export function isSafeExternalHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
