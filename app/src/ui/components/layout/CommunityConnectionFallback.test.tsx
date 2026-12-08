// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messagesForLanguage } from '../../../domain/i18n/messages';
import {
  CommunityConnectionFallback,
  type CommunityConnectionReason,
} from './CommunityConnectionFallback';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const messages = messagesForLanguage('ja').community.connection;
let root: ReturnType<typeof createRoot> | null = null;

function render(reason: CommunityConnectionReason, onRetry = () => {}, onClose = () => {}) {
  document.body.innerHTML = '<div id="out"></div>';
  root = createRoot(document.getElementById('out')!);
  act(() => {
    root!.render(
      <CommunityConnectionFallback
        messages={messages}
        reason={reason}
        onRetry={onRetry}
        onClose={onClose}
      />,
    );
  });
  return {
    title: document.getElementById('community-connection-overlay-title')!.textContent,
    body: document.getElementById('community-connection-overlay-body')!.textContent,
    retry: document.querySelector<HTMLButtonElement>('.community-connection-retry')!,
    close: document.querySelector<HTMLButtonElement>('.community-connection-close')!,
  };
}

afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

describe('CommunityConnectionFallback', () => {
  it('shows a disabled retry button while reconnecting', () => {
    const view = render('reconnecting');
    expect(view.title).toBe(messages.reconnecting);
    expect(view.body).toBe(messages.checkingNetwork);
    expect(view.retry.disabled).toBe(true);
    expect(view.retry.textContent).toBe(messages.connecting);
    expect(document.querySelector('.community-connection-status')!.classList).toContain(
      'is-connecting',
    );
  });

  it.each([
    ['gate_failed', messages.gateFailed, messages.gateFailed],
    ['ready_timeout', messages.readyTimeout, messages.readyTimeout],
    ['health_failed', messages.serverUnavailable, messages.maintenanceHint],
    ['disconnected', messages.disconnected, messages.maintenanceHint],
  ] as const)('explains %s', (reason, title, body) => {
    const view = render(reason);
    expect(view.title).toBe(title);
    expect(view.body).toBe(body);
    expect(view.retry.disabled).toBe(false);
    expect(document.querySelector('.community-connection-status')!.classList).not.toContain(
      'is-connecting',
    );
  });

  it('calls retry and close', () => {
    const onRetry = vi.fn();
    const onClose = vi.fn();
    const view = render('disconnected', onRetry, onClose);
    act(() => view.retry.click());
    act(() => view.close.click());
    expect(onRetry).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
