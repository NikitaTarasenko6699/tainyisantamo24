import type { GiftVibe, Questionnaire } from '../types';
import { GIFT_VIBE_LABELS } from '../utils/constants';

interface QuestionnaireFieldsProps {
  value: Questionnaire;
  onChange: (next: Questionnaire) => void;
  idPrefix?: string;
}

const SALAD_PRESETS = [
  'Оливье (классика)',
  'Селёдка под шубой',
  'Цезарь с ананасами',
  'Тазик мандаринов',
];

const INPUT_CLASS =
  'w-full min-h-[44px] rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] px-3.5 py-2 text-sm text-[#18202C] dark:text-[#F4F1EA] placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-[#F8FAFC] dark:focus:bg-[#111827] transition-colors';

const TEXTAREA_CLASS =
  'w-full rounded-xl border border-[#BDC9D7] dark:border-[#2A3546] bg-[#E6ECF3] dark:bg-[#0E131B] px-3.5 py-2.5 text-sm text-[#18202C] dark:text-[#F4F1EA] placeholder:text-[#64748B] focus:outline-none focus:border-[#9F1239] dark:focus:border-[#FB7185] focus:bg-[#F8FAFC] dark:focus:bg-[#111827] transition-colors';

export function QuestionnaireFields({
  value,
  onChange,
  idPrefix = 'q',
}: QuestionnaireFieldsProps) {
  const setField = <K extends keyof Questionnaire>(
    key: K,
    val: Questionnaire[K],
  ) => {
    onChange({ ...value, [key]: val });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-hobbies`}
            className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
          >
            Хобби и увлечения <span className="text-[#9F1239] dark:text-[#FB7185]">*</span>
          </label>
          <textarea
            id={`${idPrefix}-hobbies`}
            rows={3}
            required
            value={value.hobbies}
            onChange={(e) => setField('hobbies', e.target.value)}
            placeholder="Настолки, керамика, бег, спешелти кофе, коллекционирую винил..."
            className={TEXTAREA_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-dreamGift`}
            className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
          >
            Что точно порадует в подарок <span className="text-[#9F1239] dark:text-[#FB7185]">*</span>
          </label>
          <textarea
            id={`${idPrefix}-dreamGift`}
            rows={3}
            required
            value={value.dreamGift}
            onChange={(e) => setField('dreamGift', e.target.value)}
            placeholder="Тёплый шарф, необычная кружка, свеча, набор вкусного чая или смешной сувенир..."
            className={TEXTAREA_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-color`}
            className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
          >
            Любимый цвет и эстетика
          </label>
          <input
            id={`${idPrefix}-color`}
            type="text"
            value={value.favoriteColor}
            onChange={(e) => setField('favoriteColor', e.target.value)}
            placeholder="Хвойный зелёный, сливочный, графитовый..."
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-music`}
            className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
          >
            Любимый жанр музыки
          </label>
          <input
            id={`${idPrefix}-music`}
            type="text"
            value={value.musicGenre}
            onChange={(e) => setField('musicGenre', e.target.value)}
            placeholder="Инди-рок, джаз, электроника, старый хип-хоп..."
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-dislikes`}
          className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
        >
          Чего точно не дарить (аллергии и табу)
        </label>
        <input
          id={`${idPrefix}-dislikes`}
          type="text"
          value={value.dislikes}
          onChange={(e) => setField('dislikes', e.target.value)}
          placeholder="Арахис, резкие духи, сувенирные статуэтки, кокос..."
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <span className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-2">
          Какой настрой подарка ближе всего?
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(Object.keys(GIFT_VIBE_LABELS) as GiftVibe[]).map((vibeKey) => {
            const active = value.giftVibe === vibeKey;
            return (
              <button
                key={vibeKey}
                type="button"
                onClick={() => setField('giftVibe', vibeKey)}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors text-center cursor-pointer ${
                  active
                    ? 'bg-[#9F1239] dark:bg-[#E11D48] text-white border-[#9F1239] dark:border-[#E11D48]'
                    : 'bg-[#FAF8F5] dark:bg-[#0E131B] text-[#1C1917] dark:text-[#F4F1EA] border-[#E6DFD5] dark:border-[#2A3546] hover:border-[#9F1239]/50 dark:hover:border-[#FB7185]/50'
                }`}
              >
                {GIFT_VIBE_LABELS[vibeKey]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-3 border-t border-[#E6DFD5] dark:border-[#2A3546]">
        <p className="text-xs font-semibold tracking-wide text-[#B45309] dark:text-[#FBBF24] mb-3">
          Новогодний блиц-опрос для настроения
        </p>

        <div className="space-y-4">
          <div>
            <label
              htmlFor={`${idPrefix}-salad`}
              className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
            >
              Какой вы новогодний салат по характеру?
            </label>
            <input
              id={`${idPrefix}-salad`}
              type="text"
              value={value.newYearSalad}
              onChange={(e) => setField('newYearSalad', e.target.value)}
              placeholder="Оливье, селёдка под шубой или тазик мандаринов..."
              className={INPUT_CLASS}
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {SALAD_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setField('newYearSalad', preset)}
                  className="px-2.5 py-1 text-xs rounded-lg border border-[#E6DFD5] dark:border-[#2A3546] bg-white dark:bg-[#1F2937] text-[#57534E] dark:text-[#CBD5E1] hover:text-[#1C1917] dark:hover:text-white hover:border-[#9F1239]/40 transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={`${idPrefix}-monday`}
                className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
              >
                Что спасёт вас в понедельник утром?
              </label>
              <input
                id={`${idPrefix}-monday`}
                type="text"
                value={value.mondaySavior}
                onChange={(e) => setField('mondaySavior', e.target.value)}
                placeholder="Двойной эспрессо, мем и ещё 10 минут сна..."
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-spirit`}
                className="block text-sm font-medium text-[#1C1917] dark:text-[#F4F1EA] mb-1.5"
              >
                Если бы ваш идеальный подарок был мемом или животным?
              </label>
              <input
                id={`${idPrefix}-spirit`}
                type="text"
                value={value.spiritAnimal}
                onChange={(e) => setField('spiritAnimal', e.target.value)}
                placeholder="Капибара в тёплой шапке с мандаринкой..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
