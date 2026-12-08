import { computed, makeObservable } from 'mobx';
import type { ListApi } from '../../core/store/ListApi';
import { definePlugin } from '../../core/plugin';
import type { ListKey, ListKeyboardEvent, PluginContext, PluginInstance } from '../../core/types';

const NAVIGATION_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End']);

/**
 * Tab, Shift+Tab, ↑, ↓, Home and End move focus over enabled items. Enter / Space activate
 * the focused item. A virtual list scrolls to unmounted items through `list.focus`.
 */
class KeyboardController implements PluginInstance {
  constructor(private list: ListApi) {
    makeObservable<KeyboardController, 'enabledKeys'>(this, { enabledKeys: computed });
  }

  private get enabledKeys(): ListKey[] {
    return this.list.items.filter((item) => !this.list.isDisabled(item.key)).map((item) => item.key);
  }

  getItemProps(key: ListKey) {
    return this.list.interactive ? { tabIndex: this.list.isDisabled(key) ? -1 : 0 } : {};
  }

  onKeyDown(event: ListKeyboardEvent) {
    const { list } = this;
    if (!list.interactive) return;
    if (event.key === 'Enter' || event.key === ' ') {
      const key = list.focusedKey;
      // Only on the item itself: a button inside it handles its own keys.
      if (key === null || event.target !== list.getElement({ type: 'item', key })) return;
      event.preventDefault();
      list.activate(key);
      return true;
    }
    if (event.key === 'Tab' && !list.viewport) return;
    if (event.key !== 'Tab' && !NAVIGATION_KEYS.has(event.key)) return;
    const enabled = this.enabledKeys;
    if (!enabled.length) return;
    const { focusedKey } = list;
    const index = focusedKey === null ? -1 : enabled.indexOf(focusedKey);
    if (event.key === 'Tab') {
      if (focusedKey === null || index < 0 || event.target !== list.getElement({ type: 'item', key: focusedKey })) return;

      // Let the browser handle mounted rows and moving out of the list.
      const next = enabled[index + (event.shiftKey ? -1 : 1)];
      if (next === undefined || list.getElement({ type: 'item', key: next })) return;
      event.preventDefault();
      list.focus(next);
      return true;
    }

    const last = enabled.length - 1;
    const next = {
      ArrowDown: index < 0 ? 0 : Math.min(index + 1, last),
      ArrowUp: index < 0 ? 0 : Math.max(index - 1, 0),
      Home: 0,
      End: last,
    }[event.key as 'ArrowDown'];
    event.preventDefault();
    list.focus(enabled[next]!);
    return true;
  }
}

/** Keyboard navigation and activation for interactive lists: `plugins={[keyboardPlugin()]}`. */
export const keyboardPlugin = /* @__PURE__ */ definePlugin('keyboard', ({ list }: PluginContext<undefined>) => new KeyboardController(list));
