import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TagInput } from '@/components/ui/TagInput';

function Harness({ initial }: { initial: string[] }) {
  const [value, setValue] = useState(initial);
  return (
    <TagInput
      label="Past Medical Conditions"
      value={value}
      onChange={setValue}
      options={['Hypertension', 'Diabetes Type II', 'None']}
    />
  );
}

describe('TagInput', () => {
  it('clears other selections when None is chosen', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['Hypertension']} />);

    await user.selectOptions(screen.getByRole('combobox'), 'None');

    expect(screen.getByRole('button', { name: 'Remove None' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Hypertension' })).not.toBeInTheDocument();
  });

  it('removes None when another condition is chosen', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['None']} />);

    await user.selectOptions(screen.getByRole('combobox'), 'Hypertension');

    expect(screen.getByRole('button', { name: 'Remove Hypertension' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove None' })).not.toBeInTheDocument();
  });
});
