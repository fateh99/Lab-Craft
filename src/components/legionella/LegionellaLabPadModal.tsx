import React from 'react';
import { Language } from '../../types/lab';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface LegionellaLabPadModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export const LegionellaLabPadModal: React.FC<LegionellaLabPadModalProps> = ({
  open,
  onClose,
}) => {
  return (
    <UnifiedLabPadModal
      open={open}
      labId="legionella-iso11731"
      onClose={onClose}
      testId="legionella-labpad-modal"
    />
  );
};
