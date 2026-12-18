import React from 'react';
import { Language } from '../../types/lab';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface Bod5LabPadModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
}

export const Bod5LabPadModal: React.FC<Bod5LabPadModalProps> = ({
  open,
  onClose,
}) => {
  return (
    <UnifiedLabPadModal
      open={open}
      labId="bod5-water-demand"
      onClose={onClose}
      testId="bod5-labpad-modal"
    />
  );
};
