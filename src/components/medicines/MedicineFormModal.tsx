import { forwardRef, useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select, type SelectOption } from '@/components/ui/Select';
import {
  medicineSchema,
  type MedicineFormValues,
} from '@/lib/validation/medicine.schema';
import { cn } from '@/lib/utils';
import type { MedicineRecord } from '@/types';
import { getTodayIsoDate } from '@/lib/bookingConstraints';

interface MedicineFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: MedicineFormValues) => void | Promise<void>;
  onSubmitBulk?: (values: MedicineFormValues[]) => void | Promise<void>;
  medicine?: MedicineRecord | null;
  categoryOptions: SelectOption[];
  categoriesLoading?: boolean;
  /** Creates a category from a typed name and resolves to its code. */
  onAddCategory?: (name: string) => Promise<string>;
  submitting?: boolean;
}

function CategoryAddRow({
  onAdd,
  disabled,
}: {
  onAdd: (name: string) => Promise<void>;
  disabled: boolean;
}) {
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a category name');
      return;
    }
    setAdding(true);
    setError(null);
    try {
      await onAdd(trimmed);
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add category');
    } finally {
      setAdding(false);
    }
  };

  return (
    <li role="presentation" className="border-t border-[#EFF0F6] px-3 pb-2 pt-2">
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void submit();
            }
          }}
          placeholder="New category name"
          disabled={disabled || adding}
          className="min-w-0 flex-1 rounded-md border border-[#EFF0F6] bg-white px-3 py-1.5 font-sans text-xs text-[#161616] focus:border-gold focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={disabled || adding}
          className="rounded-md bg-[#422C23] px-3 py-1.5 font-sans text-xs font-semibold text-white disabled:opacity-50"
        >
          {adding ? 'Adding…' : 'Add'}
        </button>
      </div>
      {error && <p className="mt-1 font-sans text-[11px] text-red-600">{error}</p>}
    </li>
  );
}


const emptyValues: MedicineFormValues = {
  name: '',
  category: '',
  manufacturer: '',
  batchNumber: '',
  stockQuantity: '',
  expiryDate: '',
  purchasePrice: '',
  price: '',
  lowStockAlertEnabled: true,
  lowStockThreshold: '20',
};

function toInputDate(expiryDate: string): string {
  if (!expiryDate) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    return expiryDate;
  }
  if (expiryDate.includes('/')) {
    const [day, month, year] = expiryDate.split('/');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  const months: Record<string, string> = {
    Jan: '01', Feb: '02', Mar: '03', Apr: '04',
    May: '05', Jun: '06', Jul: '07', Aug: '08',
    Sep: '09', Oct: '10', Nov: '11', Dec: '12',
  };

  const match = expiryDate.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);

  if (match) {
    const [, day, month, year] = match;
    const monthNumber = months[month];

    if (monthNumber) {
      return `${year}-${monthNumber}-${day.padStart(2, '0')}`;
    }
  }

  return '';
}


function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <h3 className="text-sm font-semibold text-brown">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

const RupeeInput = forwardRef<HTMLInputElement, React.ComponentProps<typeof Input>>(
  function RupeeInput({ label, placeholder, error, className, ...props }, ref) {
    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label htmlFor={props.id ?? props.name} className="text-xs font-medium text-text-muted">
            {label}
          </label>
        )}
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-brown">
            ₹
          </span>
          <input
            ref={ref}
            {...props}
            id={props.id ?? props.name}
            placeholder={placeholder}
            className={cn(
              'w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-8 pr-4 text-sm text-brown placeholder:text-gray-400 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20',
              error && 'border-danger focus:border-danger focus:ring-danger/20',
              className,
            )}
            aria-invalid={Boolean(error)}
          />
        </div>
        {error && (
          <p className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);

function StockAlertToggle({
  checked,
  threshold,
  onChange,
}: {
  checked: boolean;
  threshold: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-brown">Low Stock Alert</h3>
      <p className="text-sm text-text-muted">
        Notify when stock below {threshold || '20'} units
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label="Low stock alert"
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-[23px] w-[50px] shrink-0 overflow-hidden rounded-full transition-colors',
          checked ? 'bg-brown' : 'bg-gray-300',
        )}
      >
        <span
          className={cn(
            'absolute top-[3px] h-[17px] w-[17px] rounded-full bg-white shadow-sm transition-[left] duration-200',
            checked ? 'left-[28px]' : 'left-[3px]',
          )}
        />
      </button>
    </section>
  );
}

function isMedicineFormComplete(values: MedicineFormValues): boolean {
  return medicineSchema.safeParse(values).success;
}

export function MedicineFormModal({
  open,
  onClose,
  onSubmit,
  onSubmitBulk,
  medicine,
  categoryOptions,
  categoriesLoading = false,
  onAddCategory,
  submitting = false,
}: MedicineFormModalProps) {
  const [pendingItems, setPendingItems] = useState<MedicineFormValues[]>([]);

  const {
    register,
    reset,
    watch,
    setValue,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<MedicineFormValues>({
    resolver: zodResolver(medicineSchema),
    defaultValues: emptyValues,
  });

  const lowStockAlertEnabled = watch('lowStockAlertEnabled');
  const lowStockThreshold = watch('lowStockThreshold');

  useEffect(() => {
    if (!open) {
      setPendingItems([]);
      return;
    }

    if (medicine) {
      console.log("medicine",medicine)
       console.log('Original expiry date:', medicine.expiryDate);
  console.log('Formatted expiry date:', toInputDate(medicine.expiryDate));
      reset({
        name: medicine.name,
        category: medicine.categoryCode,
        manufacturer: medicine.manufacturer ?? '',
        batchNumber: medicine.batchNumber ?? '',
        stockQuantity: String(medicine.stockQuantity),
        expiryDate: toInputDate(medicine.expiryDate),
        purchasePrice: String(medicine.purchasePrice ?? ''),
        price: String(medicine.price),
        lowStockAlertEnabled: medicine.lowStockAlertEnabled ?? true,
        lowStockThreshold: String(medicine.lowStockThreshold ?? 20),
      });
    } else {
      reset(emptyValues);
    }
  }, [medicine, reset, open]);

  const handleAddCategory = async (name: string) => {
    if (!onAddCategory) return;
    const code = await onAddCategory(name);
    setValue('category', code, { shouldValidate: true });
  };

  const handleClose = () => {
    reset(emptyValues);
    setPendingItems([]);
    onClose();
  };

  const handleAddMore = async () => {
    const valid = await trigger();
    if (!valid) return;

    const values = getValues();
    if (!isMedicineFormComplete(values)) return;

    setPendingItems((prev) => [...prev, values]);
    reset(emptyValues);
  };

  const handleConfirmClick = async () => {
    if (medicine) {
      const valid = await trigger();
      if (!valid) return;
      await onSubmit(getValues());
      return;
    }

    const currentValues = getValues();
    const currentComplete = isMedicineFormComplete(currentValues);
    const validPending = pendingItems.filter(isMedicineFormComplete);

    if (currentComplete) {
      const valid = await trigger(); 
      if (!valid) return;
    }

    const itemsToSubmit = currentComplete
      ? [...validPending, getValues()]
      : validPending;

    if (itemsToSubmit.length === 0) {
      await trigger();
      return;
    }

    if (itemsToSubmit.length > 1 && onSubmitBulk) {
      await onSubmitBulk(itemsToSubmit);
    } else {
      await onSubmit(itemsToSubmit[0]);
    }

    setPendingItems([]);
  };

  const isEdit = Boolean(medicine);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={isEdit ? 'Edit Medicine' : 'Add Medicine'}
      subtitle="Please fill out the medicine details"
      size="lg"
      footer={
        <Button
          type="button"
          onClick={() => void handleConfirmClick()}
          disabled={submitting || categoriesLoading}
        >
          {submitting ? 'Saving…' : isEdit ? 'Save Changes' : 'Confirm'}
        </Button>
      }
    >
      <form className="space-y-6" noValidate onSubmit={(e) => e.preventDefault()}>
        {pendingItems.length > 0 && (
          <p className="rounded-lg bg-cream px-4 py-2.5 text-sm text-brown">
            {pendingItems.length} medicine{pendingItems.length > 1 ? 's' : ''} queued
            {pendingItems.some((item) => item.name.trim())
              ? `: ${pendingItems.map((item) => item.name.trim()).filter(Boolean).join(', ')}`
              : ''}{' '}
            — click Confirm to save all.
          </p>
        )}

        <FormSection title="Medicine Information">
          <Input
            label="Medicine Name"
            placeholder="Medicine Name"
            error={errors.name?.message}
            {...register('name')}
          />
          <Select
            label="Medicine Category"
            name="category"
            id="medicine-category"
            placeholder={categoriesLoading ? 'Loading categories…' : 'Medicine Category'}
            options={categoryOptions}
            disabled={categoriesLoading || submitting}
            error={
              errors.category?.message ??
              (!categoriesLoading && categoryOptions.length === 0
                ? 'No categories yet. Add one from the dropdown.'
                : undefined)
            }
            value={watch('category')}
            onChange={(event) =>
              setValue('category', event.target.value, { shouldValidate: true })
            }
            footer={
              onAddCategory
                ? (close) => (
                    <CategoryAddRow
                      onAdd={async (name) => {
                        await handleAddCategory(name);
                        close();
                      }}
                      disabled={submitting}
                    />
                  )
                : undefined
            }
          />
          <Input
            label="Manufacturer"
            placeholder="Manufacturer"
            error={errors.manufacturer?.message}
            {...register('manufacturer')}
          />
          <Input
            label="Batch Number"
            placeholder="Batch Number"
            error={errors.batchNumber?.message}
            {...register('batchNumber')}
          />
        </FormSection>

        <FormSection title="Medicine Information">
          <Input
            label="Quantity"
            placeholder="Quantity"
            error={errors.stockQuantity?.message}
            {...register('stockQuantity')}
          />
          <Input
            label="Expiry Date"
            type="date"
            min={getTodayIsoDate()}
            error={errors.expiryDate?.message}
            {...register('expiryDate')}
          />
          <RupeeInput
            label="Purchase Price"
            placeholder="Purchase Price"
            error={errors.purchasePrice?.message}
            {...register('purchasePrice')}
          />
          <RupeeInput
            label="Selling Price"
            placeholder="Selling Price"
            error={errors.price?.message}
            {...register('price')}
          />
        </FormSection>

        <StockAlertToggle
          checked={lowStockAlertEnabled}
          threshold={lowStockThreshold}
          onChange={(checked) =>
            setValue('lowStockAlertEnabled', checked, { shouldValidate: true })
          }
        />
        <input type="hidden" {...register('lowStockThreshold')} />

        {!isEdit && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              className="gap-1.5"
              disabled={submitting || categoriesLoading}
              onClick={() => void handleAddMore()}
            >
              <Plus className="h-4 w-4" />
              Add More Medicine
            </Button>
          </div>
        )}
      </form>
    </Modal>
  );
}
