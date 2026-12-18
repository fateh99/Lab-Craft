import React from 'react';
import type { Language } from '../../types/lab';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface DisinfectantLabPadModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export const DisinfectantLabPadModal: React.FC<DisinfectantLabPadModalProps> = ({
  open,
  onClose,
}) => {
  return (
    <UnifiedLabPadModal
      open={open}
      labId="disinfectant-efficacy-en1276"
      onClose={onClose}
      testId="disinfectant-labpad-modal"
    />
  );
};
