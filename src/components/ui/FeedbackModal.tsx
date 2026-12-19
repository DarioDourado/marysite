import { useTranslation } from 'react-i18next';
import { Modal } from './Modal.tsx';

export interface Feedback {
  kind: 'success' | 'error';
  message: string;
}

interface FeedbackModalProps {
  feedback: Feedback;
  onClose: () => void;
}

/** Resposta dos formulários públicos (enviado / erro) num modal, no lugar do `alert` do browser. */
export const FeedbackModal = ({ feedback, onClose }: FeedbackModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal
      title={feedback.kind === 'success' ? t('system.sentTitle') : t('system.errorTitle')}
      onClose={onClose}
      className="max-w-md"
    >
      <p role={feedback.kind === 'error' ? 'alert' : 'status'} className="text-text-light mb-6">
        {feedback.message}
      </p>
      <button type="button" autoFocus onClick={onClose} className="w-full py-3 btn-primary rounded-control font-serif font-normal text-lg shadow-button">
        {t('system.close')}
      </button>
    </Modal>
  );
};
