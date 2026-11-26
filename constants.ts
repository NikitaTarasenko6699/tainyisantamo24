import type { GiftVibe, Questionnaire } from '../types';

export const AVATAR_EMOJIS = [
  '🦊',
  '🦌',
  '❄️',
  '🎅',
  '🤶',
  '🎄',
  '🧸',
  '🦉',
  '🍪',
  '🕯️',
  '🧦',
  '🌟',
  '⛄',
  '🐧',
  '🐻‍❄️',
  '🦝',
  '🦔',
  '🐇',
  '🐱',
  '🐶',
  '🎁',
  '🔔',
  '🛷',
  '🥂',
  '🍊',
  '🧣',
  '🎩',
  '🪄',
  '🪩',
  '🏔️',
];

export const AVATAR_COLORS = [
  '#9F1239',
  '#14532D',
  '#B45309',
  '#1E3A8A',
  '#4C1D95',
  '#0F766E',
  '#BE185D',
  '#0369A1',
  '#3F6212',
  '#7C2D12',
];

export const GIFT_VIBE_LABELS: Record<GiftVibe, string> = {
  cozy: 'Уют и тепло',
  practical: 'Полезное и практичное',
  funny: 'С юмором и приколом',
  surprise: 'Полный сюрприз',
};

export const EMPTY_QUESTIONNAIRE: Questionnaire = {
  hobbies: '',
  favoriteColor: '',
  musicGenre: '',
  dreamGift: '',
  dislikes: '',
  newYearSalad: '',
  mondaySavior: '',
  giftVibe: 'cozy',
  spiritAnimal: '',
};

export function formatPriceKzt(price: number | null): string {
  if (price === null || !Number.isFinite(price)) return '';
  return `${new Intl.NumberFormat('ru-RU').format(price)} ₸`;
}

export function isHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 1000,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать файл изображения.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Некорректный формат изображения.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Ошибка обработки изображения.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
