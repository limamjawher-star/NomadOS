import React, { useState } from 'react';
import { Compass } from 'lucide-react';
import { CountryFlag } from '../../components/ui/CountryFlag';
import lisbonImg from '../../assets/images/dest_lisbon_1796074011868.jpg';
import barcelonaImg from '../../assets/images/dest_barcelona_1796074011548.jpg';
import tokyoImg from '../../assets/images/dest_tokyo_1796074011793.jpg';
import baliImg from '../../assets/images/dest_bali_1796074013103.jpg';
import tunisImg from '../../assets/images/dest_tunis_1796074012621.jpg';
import communityImg from '../../assets/images/community_hub_1796074013443.jpg';

export interface DestinationVisual {
  code: string;
  city: string;
  country: string;
  image: string;
  source?: string;
}

export const destinationPhotos: readonly DestinationVisual[] = [
  { code: 'PT', city: 'Lisbon', country: 'Portugal', image: lisbonImg },
  { code: 'ES', city: 'Barcelona', country: 'Spain', image: barcelonaImg },
  { code: 'JP', city: 'Tokyo', country: 'Japan', image: tokyoImg },
  { code: 'ID', city: 'Bali', country: 'Indonesia', image: baliImg },
  { code: 'TN', city: 'Sidi Bou Said', country: 'Tunisia', image: tunisImg },
  {
    code: 'TH',
    city: 'Bangkok',
    country: 'Thailand',
    image: 'https://images.unsplash.com/photo-1691220777425-0d79ff69d83b?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/X2Ij5olh5rg',
  },
];

export const countryPhotosByCode: Readonly<Record<string, DestinationVisual>> = {
  PT: destinationPhotos[0],
  ES: destinationPhotos[1],
  JP: destinationPhotos[2],
  ID: destinationPhotos[3],
  TN: destinationPhotos[4],
  TH: destinationPhotos[5],
  VN: {
    code: 'VN',
    city: 'Da Nang',
    country: 'Vietnam',
    image: 'https://images.unsplash.com/photo-1723142282970-1fd415eec1ad?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/a-beach-with-a-city-in-the-background-qvAyg0KW8DI',
  },
  FR: {
    code: 'FR',
    city: 'Paris',
    country: 'France',
    image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/Q0-fOL2nqZc',
  },
  DE: {
    code: 'DE',
    city: 'Berlin',
    country: 'Germany',
    image: 'https://images.unsplash.com/photo-1560969184-10fe8719e047?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/1_CMoFsPfso',
  },
  IT: {
    code: 'IT',
    city: 'Rome',
    country: 'Italy',
    image: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/VFRTXGw1VjU',
  },
  GB: {
    code: 'GB',
    city: 'London',
    country: 'United Kingdom',
    image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/mOEqOtMUpg8',
  },
  MX: {
    code: 'MX',
    city: 'Mexico City',
    country: 'Mexico',
    image: 'https://images.unsplash.com/photo-1518105779142-d975f22f1b0a?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/p6rNTdAPbuk',
  },
  MA: {
    code: 'MA',
    city: 'Marrakech',
    country: 'Morocco',
    image: 'https://images.unsplash.com/photo-1597212618440-806262de4f6b?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/2d4lAQAlbDA',
  },
  CO: {
    code: 'CO',
    city: 'Medellín',
    country: 'Colombia',
    image: 'https://images.unsplash.com/photo-1599818818581-2292f750d7ca?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/8tTh9is6R3U',
  },
  AE: {
    code: 'AE',
    city: 'Dubai',
    country: 'United Arab Emirates',
    image: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/Fr6zexbmjmc',
  },
  GR: {
    code: 'GR',
    city: 'Santorini',
    country: 'Greece',
    image: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/6-C0VRsagUw',
  },
  US: {
    code: 'US',
    city: 'New York',
    country: 'United States',
    image: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/wh-7GeXxItI',
  },
  CA: {
    code: 'CA',
    city: 'Vancouver',
    country: 'Canada',
    image: 'https://images.unsplash.com/photo-1559511260-66a654ae982a?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/Y8lCoTRgHPE',
  },
  AU: {
    code: 'AU',
    city: 'Sydney',
    country: 'Australia',
    image: 'https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/7F65HDP0-E0',
  },
  NL: {
    code: 'NL',
    city: 'Amsterdam',
    country: 'Netherlands',
    image: 'https://images.unsplash.com/photo-1534351590666-13e3e96b5017?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/7bVMdNYzH_8',
  },
  CH: {
    code: 'CH',
    city: 'Zurich',
    country: 'Switzerland',
    image: 'https://images.unsplash.com/photo-1515488764276-beab7607c1e6?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/70YxSTpmZog',
  },
  KR: {
    code: 'KR',
    city: 'Seoul',
    country: 'South Korea',
    image: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/8xAA0f9yQnE',
  },
  TR: {
    code: 'TR',
    city: 'Istanbul',
    country: 'Turkey',
    image: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/6-C0VRsagUw',
  },
  CR: {
    code: 'CR',
    city: 'Tamarindo',
    country: 'Costa Rica',
    image: 'https://images.unsplash.com/photo-1518182170546-07661fd94144?auto=format&fit=crop&w=900&q=80',
    source: 'https://unsplash.com/photos/L7en7Lb-Ovc',
  },
};

export const defaultJourneyHeroPhoto: DestinationVisual = destinationPhotos[0];

export const communityLifestylePhoto = {
  image: communityImg,
};

export function findCountryPhoto(countryCode: string): DestinationVisual | undefined {
  const key = countryCode.trim().toUpperCase();
  return countryPhotosByCode[key];
}

export function findDestinationPhoto(city: string, countryCode: string): DestinationVisual | undefined {
  const code = countryCode.trim().toUpperCase();
  const normalizedCity = city.trim().toLowerCase();
  const exact = destinationPhotos.find(
    (p) => p.code === code && p.city.toLowerCase() === normalizedCity
  );
  if (exact) return exact;
  return countryPhotosByCode[code];
}

function isRemoteSizedUrl(image: string): boolean {
  return /^https?:\/\//i.test(image) && /[?&]w=\d+/.test(image);
}

function sizedImage(image: string, width: number): string {
  return image.replace(/([?&]w=)\d+/, (_match, prefix: string) => prefix + width);
}

export function DestinationPhoto({
  image,
  label,
  countryCode,
  priority = false,
}: {
  image?: string;
  label: string;
  countryCode?: string;
  priority?: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string>();
  const canRenderImg = Boolean(image && failedImage !== image);
  const srcSet =
    image && isRemoteSizedUrl(image)
      ? `${sizedImage(image, 480)} 480w, ${sizedImage(image, 720)} 720w, ${sizedImage(image, 1200)} 1200w`
      : undefined;

  return (
    <span className="nd-destination-photo">
      {canRenderImg ? (
        <img
          src={image}
          srcSet={srcSet}
          sizes={srcSet ? '(max-width: 640px) 90vw, 45vw' : undefined}
          alt={label}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedImage(image)}
        />
      ) : (
        <span className="nd-photo-fallback" aria-hidden="true">
          {countryCode ? (
            <CountryFlag code={countryCode} name={label} size="md" />
          ) : (
            <Compass size={30} strokeWidth={1.35} />
          )}
          <span>{label}</span>
        </span>
      )}
    </span>
  );
}
