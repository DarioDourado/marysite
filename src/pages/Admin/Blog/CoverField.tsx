import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MediaPicker } from '@/src/components/cms/MediaPicker.tsx';
import { mediaUrl } from '@/src/lib/cms/mediaUrl.ts';
import type { ImageRef } from '@/src/types/cms/index.ts';

interface CoverFieldProps {
  value: ImageRef | null;
  onChange: (value: ImageRef | null) => void;
}

/** Imagem de capa: escolhida da biblioteca (ou enviada) com o MediaPicker. */
export const CoverField = ({ value, onChange }: CoverFieldProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <div>
      {value ? (
        <img src={mediaUrl(value.url)} alt={value.alt} className="w-full max-h-72 object-cover rounded-card" />
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full h-40 rounded-card bg-primary text-primary-dark font-medium"
        >
          {t('admin.blog.chooseCover')}
        </button>
      )}
      {value && (
        <div className="flex gap-2 mt-2">
          <button type="button" onClick={() => setOpen(true)} className="px-3 py-1 rounded-control border border-line text-sm bg-surface">
            {t('admin.blog.changeCover')}
          </button>
          <button type="button" onClick={() => onChange(null)} className="px-3 py-1 rounded-control border border-line text-sm bg-surface text-danger">
            {t('admin.blog.removeCover')}
          </button>
        </div>
      )}
      {open && (
        <MediaPicker
          onClose={() => setOpen(false)}
          onSelect={(media) => {
            onChange({ id: media.id, url: media.url, alt: media.altText });
            setOpen(false);
          }}
        />
      )}
    </div>
  );
};
