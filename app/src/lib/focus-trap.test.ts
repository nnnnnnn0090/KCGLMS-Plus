// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cycleTabFocus } from './focus-trap';

function setup() {
  document.body.innerHTML =
    '<button id="out">out</button><div id="box"><button id="a">a</button><button id="b">b</button></div>';
  const box = document.getElementById('box')!;
  const nodes = [...box.querySelectorAll<HTMLElement>('button')];
  return { box, nodes };
}

const key = (shiftKey: boolean, k = 'Tab') => ({ key: k, shiftKey, preventDefault: vi.fn() });

describe('cycleTabFocus', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('wraps from the last to the first and back', () => {
    const { box, nodes } = setup();
    nodes[1]!.focus();
    expect(cycleTabFocus(key(false), nodes, box)).toBe(true);
    expect(document.activeElement?.id).toBe('a');
    expect(cycleTabFocus(key(true), nodes, box)).toBe(true);
    expect(document.activeElement?.id).toBe('b');
  });

  it('brings focus back inside and leaves other keys alone', () => {
    const { box, nodes } = setup();
    document.getElementById('out')!.focus();
    expect(cycleTabFocus(key(false), nodes, box)).toBe(true);
    expect(document.activeElement?.id).toBe('a');
    nodes[0]!.focus();
    const e = key(false);
    expect(cycleTabFocus(e, nodes, box)).toBe(false);
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(cycleTabFocus(key(false, 'Enter'), nodes, box)).toBe(false);
  });
});
