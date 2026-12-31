import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BillInvoiceModal } from '@/components/patients/BillInvoiceModal';
import type { BillInvoiceView } from '@/types';

const previewBill: BillInvoiceView = {
  patientName: 'Test Test',
  patientId: 'GAN-DL-PT-0001',
  contactNumber: '9876543210',
  invoice: {
    clinicName: 'GANESHA AYURVEDAA',
    gstNo: '123',
    doctorName: 'Dr. Sweta Arya',
    doctorCredentials: 'BAMS',
    workingHours: '10-7',
    doctorPhone: '9308712380',
    invoiceNo: 'Preview',
    invoiceDate: '31/12/2026',
    paymentMode: 'Cash',
    amountDue: 861,
    items: [{ detail: 'Medicine', description: 'Paracetamol 500mg × 4', amount: 80 }],
    subtotal: 80,
    cgst: 2,
    sgst: 2,
    discount: 0,
    total: 84,
    conditions: '',
    address: 'New Delhi',
    email: 'clinic@example.com',
    website: 'www.example.com',
  },
};

describe('BillInvoiceModal', () => {
  it('shows a draft invoice preview without an invoice id', () => {
    render(
      <BillInvoiceModal
        open
        invoiceId={null}
        previewBill={previewBill}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByText('Test Test')).toBeInTheDocument();
    expect(screen.getByText('Paracetamol 500mg × 4')).toBeInTheDocument();
    expect(screen.getByText('Preview')).toBeInTheDocument();
  });
});
