import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { cn } from '@/lib/utils';

export type SelectOption = string | { value: string; label: string };

type SelectPlacement = 'bottom' | 'top' | 'auto';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  placeholder?: string;
  options: readonly SelectOption[] | SelectOption[];
  fieldVariant?: 'default' | 'auth';
  /** Rendered at the bottom of the open menu, e.g. an inline "add new" row. Receives a close callback. */
  footer?: ReactNode | ((close: () => void) => ReactNode);
  /** Preferred placement of the dropdown menu. 'auto' will flip based on viewport space. */
  placement?: SelectPlacement;
  /** Show a search field in the open menu so the user can type to filter options. */
  searchable?: boolean;
  searchPlaceholder?: string;
}

function normalizeOption(option: SelectOption): { value: string; label: string } {
  if (typeof option === 'string') {
    return { value: option, label: option };
  }
  const value = String(option.value ?? '');
  const label = String(option.label ?? '').trim() || value;
  return { value, label };
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      error,
      id,
      placeholder = 'Select',
      options,
      fieldVariant = 'default',
      footer,
      value,
      defaultValue,
      onChange,
      onBlur,
      disabled,
      placement = 'auto',
      searchable = false,
      searchPlaceholder = 'Search',
      ...props
    },
    ref,
  ) => {
    const selectId = id ?? props.name;
    const labelClass =
      fieldVariant === 'auth'
        ? 'align-middle font-sans text-[13px] font-medium leading-none tracking-normal text-[#404040]'
        : 'field-label';
    const [open, setOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedValue, setSelectedValue] = useState(
      () => String(value ?? defaultValue ?? ''),
    );
    const [menuBox, setMenuBox] = useState<{
      top: number;
      left: number;
      width: number;
      placement: 'top' | 'bottom';
    }>({ top: 0, left: 0, width: 0, placement: 'bottom' });
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const searchRef = useRef<HTMLInputElement | null>(null);
    const hiddenRef = useRef<HTMLSelectElement | null>(null);

    useEffect(() => {
      if (value !== undefined) {
        setSelectedValue(String(value));
      }
    }, [value]);

    const updateMenuBox = useCallback(() => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const box = trigger.getBoundingClientRect();
      const menuHeight = menuRef.current?.offsetHeight || 224; // max-h-56 = 224px
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - box.bottom;
      const spaceAbove = box.top;

      let finalPlacement: 'top' | 'bottom' = 'bottom';
      let top = box.bottom + 4;

      if (placement === 'top') {
        finalPlacement = 'top';
        top = box.top - menuHeight - 4;
      } else if (placement === 'auto') {
        if (spaceBelow < menuHeight && spaceAbove >= menuHeight) {
          // Not enough space below, but enough above - flip to top
          finalPlacement = 'top';
          top = box.top - menuHeight - 4;
        } else if (spaceBelow < menuHeight && spaceAbove < menuHeight) {
          // Not enough space either way, use the side with more space
          if (spaceAbove > spaceBelow) {
            finalPlacement = 'top';
            top = box.top - menuHeight - 4;
          } else {
            finalPlacement = 'bottom';
            top = box.bottom + 4;
          }
        } else {
          // Enough space below
          finalPlacement = 'bottom';
          top = box.bottom + 4;
        }
      } else {
        // placement === 'bottom'
        finalPlacement = 'bottom';
        top = box.bottom + 4;
      }

      setMenuBox({
        top: Math.max(8, top),
        left: box.left,
        width: box.width,
        placement: finalPlacement,
      });
    }, [placement]);

    useLayoutEffect(() => {
      if (!open) return;
      updateMenuBox();
    }, [open, updateMenuBox, options, searchQuery]);

    useEffect(() => {
      if (!open) {
        setSearchQuery('');
        return;
      }
      if (searchable) {
        searchRef.current?.focus();
      }
    }, [open, searchable]);

    useEffect(() => {
      if (!open) return;
      const onWin = () => updateMenuBox();
      window.addEventListener('resize', onWin);
      window.addEventListener('scroll', onWin, true);
      return () => {
        window.removeEventListener('resize', onWin);
        window.removeEventListener('scroll', onWin, true);
      };
    }, [open, updateMenuBox]);

    useEffect(() => {
      const handleClick = (event: MouseEvent) => {
        const target = event.target as Node;
        if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) {
          return;
        }
        setOpen(false);
      };
      document.addEventListener('mousedown', handleClick);
      return () => document.removeEventListener('mousedown', handleClick);
    }, []);

    const setRefs = useCallback(
      (node: HTMLSelectElement | null) => {
        hiddenRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
        if (node && value === undefined) {
          setSelectedValue(node.value);
        }
      },
      [ref, value],
    );

    const handleChange = useCallback(
      (event: ChangeEvent<HTMLSelectElement>) => {
        setSelectedValue(event.target.value);
        onChange?.(event);
      },
      [onChange],
    );

    const pick = (next: string) => {
      setSelectedValue(next);
      setOpen(false);
      const node = hiddenRef.current;
      if (!node) {
        onChange?.({
          target: { value: next, name: props.name },
          currentTarget: { value: next, name: props.name },
        } as ChangeEvent<HTMLSelectElement>);
        return;
      }
      const setter = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        'value',
      )?.set;
      setter?.call(node, next);
      node.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const normalized = (options || [])
      .filter((option) => option != null)
      .map(normalizeOption)
      .filter((option) => option.value !== '');
    const selectedLabel =
      normalized.find((option) => option.value === selectedValue)?.label ?? '';
    const hasValue = selectedValue !== '';
    const query = searchQuery.trim().toLowerCase();
    const visibleOptions = query
      ? normalized.filter(
          (option) =>
            option.label.toLowerCase().includes(query) ||
            option.value.toLowerCase().includes(query),
        )
      : normalized;

    const menu = open ? (
      <div
        ref={menuRef}
        className="overflow-hidden rounded-lg border border-[#EFF0F6] bg-white shadow-[0_0_3px_1px_#BE880B26]"
        style={{
          position: 'fixed',
          top: menuBox.top,
          left: menuBox.left,
          width: menuBox.width,
          zIndex: 9999,
        }}
      >
        {searchable && (
          <div className="border-b border-[#EFF0F6] p-2">
            <input
              ref={searchRef}
              type="search"
              value={searchQuery}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full rounded-md border border-gray-200 bg-white px-3 py-2 font-sans text-xs text-[#161616] placeholder:text-gray-400 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20"
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setOpen(false);
                  return;
                }
                if (event.key === 'Enter') {
                  event.preventDefault();
                  const first = visibleOptions[0];
                  if (first) pick(first.value);
                }
              }}
            />
          </div>
        )}
        <ul className="max-h-72 overflow-auto py-1.5" role="listbox">
          {!query && (
            <li role="option" aria-selected={!hasValue}>
              <button
                type="button"
                className={cn(
                  'w-full px-4 py-2.5 text-left font-sans text-xs font-semibold',
                  !hasValue
                    ? 'bg-[#422C23] text-white'
                    : 'text-[#422C23] hover:bg-[#FBF6E8]',
                )}
                onClick={() => pick('')}
              >
                {placeholder}
              </button>
            </li>
          )}
          {visibleOptions.map((option, index) => {
            const active = option.value === selectedValue;
            return (
              <li
                key={`${option.value}-${index}`}
                role="option"
                aria-selected={active}
              >
                <button
                  type="button"
                  className={cn(
                    'w-full px-4 py-2.5 text-left font-sans text-xs font-semibold',
                    active
                      ? 'bg-[#422C23] text-white'
                      : 'text-[#422C23] hover:bg-[#FBF6E8]',
                  )}
                  onClick={() => pick(option.value)}
                >
                  {option.label}
                </button>
              </li>
            );
          })}
          {searchable && query && visibleOptions.length === 0 && (
            <li className="px-4 py-2.5 font-sans text-xs text-[#737373]">
              No matches found
            </li>
          )}
          {typeof footer === 'function' ? footer(() => setOpen(false)) : footer}
        </ul>
      </div>
    ) : null;

    return (
      <div ref={rootRef} className="relative flex w-full flex-col gap-1.5">
        {label && (
          <FieldLabel htmlFor={selectId} label={label} className={labelClass} />
        )}
        <select
          {...props}
          ref={setRefs}
          id={selectId}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          disabled={disabled}
          onChange={handleChange}
          onBlur={onBlur}
          {...(value !== undefined ? { value } : {})}
          {...(value === undefined && defaultValue !== undefined
            ? { defaultValue }
            : {})}
        >
          <option value="">{placeholder}</option>
          {normalized.map((option, index) => (
            <option key={`${option.value}-${index}`} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-labelledby={selectId}
          onBlur={() => {
            const node = hiddenRef.current;
            if (!node) return;
            onBlur?.({
              target: node,
              currentTarget: node,
            } as Parameters<NonNullable<typeof onBlur>>[0]);
          }}
          onClick={() => !disabled && setOpen((current) => !current)}
          className={cn(
            'select-trigger flex w-full items-center justify-between rounded-lg px-4 pr-3 text-left focus:outline-none focus:ring-2',
            fieldVariant === 'auth'
              ? 'border border-gray-200 bg-white py-2.5 text-[13px] focus:border-gold focus:ring-gold/20'
              : 'border border-[#EFF0F6] bg-white py-2 font-sans text-[12px] font-medium leading-6 focus:border-gold focus:ring-gold/20',
            hasValue
              ? 'text-[#161616]'
              : fieldVariant === 'auth'
                ? 'text-gray-400'
                : 'text-[#67554D]/70',
            error && 'border-danger focus:border-danger focus:ring-danger/20',
            disabled && 'cursor-not-allowed opacity-60',
            className,
          )}
        >
          <span className="min-w-0 truncate">
            {hasValue ? selectedLabel || selectedValue : placeholder}
          </span>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-[#422C23] transition-transform duration-150',
              open && menuBox.placement === 'top' && 'rotate-180',
            )}
          />
        </button>

        {open && typeof document !== 'undefined'
          ? createPortal(menu, document.body)
          : null}

        {error && (
          <p className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  },
);

Select.displayName = 'Select';
