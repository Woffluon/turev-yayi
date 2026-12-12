import { test as base, expect } from '@playwright/test';
import { TurevAppPage } from '../pages/TurevAppPage';

export interface SignalMonitor {
  consoleErrors: string[];
  pageErrors: string[];
  requestFailed: string[];
  httpErrors: string[];
  externalRequests: string[];
}

export const test = base.extend<{ app: TurevAppPage; signals: SignalMonitor }>({
  signals: async ({ page }, use) => {
    const monitor: SignalMonitor = {
      consoleErrors: [],
      pageErrors: [],
      requestFailed: [],
      httpErrors: [],
      externalRequests: [],
    };

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        monitor.consoleErrors.push(msg.text());
      }
    });

    page.on('pageerror', (err) => {
      monitor.pageErrors.push(err.message);
    });

    page.on('request', (req) => {
      try {
        const url = new URL(req.url());
        if (url.protocol === 'http:' || url.protocol === 'https:') {
          if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
            monitor.externalRequests.push(req.url());
          }
        }
      } catch {
        // data:/blob: URI'ları yok sayılır
      }
    });

    page.on('requestfailed', (req) => {
      const reason = req.failure()?.errorText ?? 'unknown';
      monitor.requestFailed.push(`${req.method()} ${req.url()} (${reason})`);
    });

    page.on('response', (res) => {
      if (res.status() >= 400) {
        monitor.httpErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await use(monitor);

    expect(
      monitor.externalRequests,
      `Harici ağ isteği tespit edildi: ${monitor.externalRequests.join(', ')}`
    ).toEqual([]);
    expect(
      monitor.requestFailed,
      `Başarısız ağ isteği: ${monitor.requestFailed.join(' | ')}`
    ).toEqual([]);
    expect(
      monitor.httpErrors,
      `HTTP 4xx/5xx yanıtı: ${monitor.httpErrors.join(' | ')}`
    ).toEqual([]);
    expect(
      monitor.consoleErrors,
      `Konsol hataları: ${monitor.consoleErrors.join(' | ')}`
    ).toEqual([]);
    expect(
      monitor.pageErrors,
      `Sayfa hataları: ${monitor.pageErrors.join(' | ')}`
    ).toEqual([]);
  },

  app: async ({ page, signals: _signals }, use) => {
    const app = new TurevAppPage(page);
    await use(app);
  },
});

export { expect };
