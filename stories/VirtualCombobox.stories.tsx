import { useId, useMemo, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  autoUpdate,
  flip,
  FloatingFocusManager,
  FloatingPortal,
  offset,
  size,
  useDismiss,
  useFloating,
  useInteractions,
  useListNavigation,
} from '@floating-ui/react';
import { definePlugin, List, type ListKey } from '../index';
import { virtualPlugin, type VirtualApi } from '../plugins/virtual';
import { makePeople } from './data';

const people = makePeople(1_000).map((person, index) => ({ ...person, disabled: index % 8 === 1 }));

const activeOptionPlugin = definePlugin<{ activeKey: ListKey | null }>(
  'combobox-active-option',
  ({ options }) => ({
    getPinnedKeys() {
      const { activeKey } = options();
      return activeKey === null ? [] : [activeKey];
    },
  }),
);

function VirtualComboboxExample() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const listboxId = useId();
  const virtualApi = useRef<VirtualApi>(null);
  const results = useMemo(() => {
    const search = query.trim().toLowerCase();
    return people.filter((person) => person.name.toLowerCase().includes(search));
  }, [query]);
  // Floating UI uses the array length for navigation bounds, including unmounted rows.
  const elementsRef = useMemo(() => ({ current: Array<HTMLElement | null>(results.length).fill(null) }), [results]);
  const indexByKey = useMemo(() => new Map(results.map((person, index) => [person.id, index])), [results]);
  const disabledIndices = useMemo(() => results.flatMap((person, index) => person.disabled ? [index] : []), [results]);
  const active = activeIndex === null ? undefined : results[activeIndex];

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) setActiveIndex(null);
  }

  function choose(key: ListKey) {
    const index = typeof key === 'string' ? indexByKey.get(key) : undefined;
    const person = index === undefined ? undefined : results[index];
    if (!person || person.disabled) return;
    setQuery(person.name);
    changeOpen(false);
  }

  function navigate(index: number | null) {
    setActiveIndex(index);
    const person = index === null ? undefined : results[index];
    if (person) virtualApi.current?.scrollToKey(person.id);
  }

  const { context, refs, floatingStyles } = useFloating({
    open,
    onOpenChange: changeOpen,
    placement: 'bottom-start',
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(4),
      flip(),
      size({
        apply({ rects, elements }) {
          elements.floating.style.width = `${rects.reference.width}px`;
        },
      }),
    ],
  });
  const { getReferenceProps, getFloatingProps, getItemProps } = useInteractions([
    useDismiss(context),
    useListNavigation(context, {
      listRef: elementsRef,
      activeIndex,
      onNavigate: navigate,
      disabledIndices,
      enabled: results.length > disabledIndices.length,
      focusItemOnHover: false,
      scrollItemIntoView: false,
    }),
  ]);

  return (
    <div className="demo-box">
      <input
        ref={refs.setReference}
        {...getReferenceProps({
          onKeyDownCapture(event) {
            if (event.nativeEvent.isComposing) event.stopPropagation();
          },
        })}
        className="demo-select"
        role="combobox"
        aria-label="Поиск исполнителя"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        placeholder="Поиск исполнителя"
        value={query}
        onClick={() => changeOpen(true)}
        onChange={(event) => {
          setQuery(event.currentTarget.value);
          setActiveIndex(null);
          if (results.length) virtualApi.current?.scrollToIndex(0);
          changeOpen(true);
        }}
      />
      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false} initialFocus={-1}>
            <div ref={refs.setFloating} style={floatingStyles} className="demo-popover" {...getFloatingProps()}>
              <List.Root
                id={listboxId}
                aria-label="Исполнители"
                items={results}
                isDisabled={(person) => person.disabled}
                selectedIds={active ? [active.id] : []}
                onAction={choose}
                plugins={[
                  virtualPlugin({ height: 240, itemSize: 44, apiRef: virtualApi }),
                  activeOptionPlugin({ activeKey: active?.id ?? null }),
                ]}
              >
                {(person) => {
                  const index = indexByKey.get(person.id)!;
                  const isActive = index === activeIndex;
                  return (
                    <List.Item
                      ref={(element) => {
                        elementsRef.current[index] = element;
                      }}
                      data-active={isActive || undefined}
                      tabIndex={isActive && !person.disabled ? 0 : -1}
                      {...getItemProps({
                        onMouseDown: (event) => event.preventDefault(),
                        onKeyDown(event) {
                          if (event.key !== 'Enter' && event.key !== ' ') return;
                          event.preventDefault();
                          choose(person.id);
                        },
                      })}
                    >
                      <List.ItemTitle>{person.name}</List.ItemTitle>
                    </List.Item>
                  );
                }}
                <List.Empty>Ничего не найдено</List.Empty>
              </List.Root>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </div>
  );
}

const meta = { title: 'List/Recipes/Virtual Combobox', component: VirtualComboboxExample } satisfies Meta;
export default meta;

export const VirtualCombobox: StoryObj<typeof meta> = {};
