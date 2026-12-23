import { describe, expect, it } from 'vitest';
import { listenStatus, type ListenCheck } from '../system/listen';
import { isApple, isAppleNotSafari } from '../system/recognizer';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const MAC_FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = IPHONE.replace('Version/18.0', 'CriOS/140.0.0.0');

describe('listening setup check', () => {
  const ready: ListenCheck = { browser: true, secure: true, mic: 'granted', pack: 'unknown', online: true, lastError: null };

  it('knows which browsers use the Apple recogniser', () => {
    expect([MAC, IPHONE, IPHONE_CHROME].every((ua) => isApple(ua))).toBe(true);
    expect([MAC_CHROME, MAC_FIREFOX].some((ua) => isApple(ua))).toBe(false);
    expect(isAppleNotSafari(IPHONE_CHROME)).toBe(true);
    expect([MAC, IPHONE, MAC_CHROME].some((ua) => isAppleNotSafari(ua))).toBe(false);
  });

  it('is only ready once nothing is missing', () => {
    expect(listenStatus(ready)).toBe('ok');
    expect(listenStatus({ ...ready, untested: true })).toBe('setup');
    expect(listenStatus({ ...ready, mic: 'none' })).toBe('setup');
    expect(listenStatus({ ...ready, lastError: 'service-not-allowed' })).toBe('setup');
    expect(listenStatus({ ...ready, browser: false })).toBe('none');
  });
});
