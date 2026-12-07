import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { UI_MESSAGES } from '@/lib/uiMessages';

interface DeleteClinicItemModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  itemType: 'Doctor' | 'Therapy' | 'Therapist' | 'Consultation' | 'Category' | 'Treatment Plan Master' | 'Package Masters' | 'Dosha Master' | 'Role' | 'User';
}

export function DeleteClinicItemModal({
  open,
  onClose,
  onConfirm,
  itemType,
}: DeleteClinicItemModalProps) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      title={`Delete ${itemType}`}
      message={UI_MESSAGES.confirm.deleteMessage(`this ${itemType.toLowerCase()}`)}
      confirmLabel={UI_MESSAGES.confirm.delete}
    />
  );
}
