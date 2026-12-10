// shared/data/sync-github.js: reading and writing one file in the private
// sync repository through GitHub's contents API (fetch stood in for).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

let S;
const cfg = { repo: 'me/data', token: 'tok', device: 'Mac' };
beforeEach(async () => {
  delete window.DFSyncParts;
  vi.resetModules();
  await import('../../../shared/data/sync-github.js');
  S = window.DFSyncParts;
});
afterEach(() => { vi.unstubAllGlobals(); });

// A fetch answering each call in turn: [status, body, headers].
function answers(...list) {
  const f = vi.fn(async () => {
    const [status, body, headers = {}] = list.shift();
    return {
      status,
      ok: status >= 200 && status < 300,
      headers: { get: (k) => headers[k.toLowerCase()] ?? null },
      json: async () => body,
      text: async () => body,
      arrayBuffer: async () => body,
    };
  });
  vi.stubGlobal('fetch', f);
  return f;
}

describe('toBase64 / fromBase64', () => {
  it('round-trips words with accents and emoji', () => {
    const t = 'Café shoot ✨ — “quotes”';
    expect(S.fromBase64(S.toBase64(t))).toBe(t);
  });
  it('gives plain base64 for plain text', () => {
    expect(S.toBase64('hi')).toBe('aGk=');
    expect(S.fromBase64('aGk=\n')).toBe('hi');
  });
  it('handles empty and very long text', () => {
    expect(S.toBase64('')).toBe('');
    const long = 'x'.repeat(100000);
    expect(S.fromBase64(S.toBase64(long))).toBe(long);
  });
});

describe('readFile', () => {
  it('reads a file and sends the key', async () => {
    const f = answers([200, { sha: 's1', encoding: 'base64', content: S.toBase64('{"a":1}') }]);
    expect(await S.readFile(cfg, 'the-eye/the-eye.json')).toEqual({ sha: 's1', text: '{"a":1}' });
    const [url, opts] = f.mock.calls[0];
    expect(url).toBe('https://api.github.com/repos/me/data/contents/the-eye/the-eye.json');
    expect(opts.headers.Authorization).toBe('Bearer tok');
    expect(opts.headers.Accept).toBe('application/vnd.github+json');
    expect(opts.headers['X-GitHub-Api-Version']).toBe('2022-11-28');
    expect(opts.headers['If-None-Match']).toBeUndefined();
    expect(opts.headers['Content-Type']).toBeUndefined();
    expect(opts.cache).toBe('no-store');
  });
  it('no file yet in a repository that is there: text null', async () => {
    const f = answers([404, {}], [200, {}]);
    expect(await S.readFile(cfg, 'x.json')).toEqual({ sha: null, text: null });
    expect(f.mock.calls[1][0]).toBe('https://api.github.com/repos/me/data');
  });
  it('no repository (or the key cannot see it) throws in plain words', async () => {
    answers([404, {}], [404, {}]);
    await expect(S.readFile(cfg, 'x.json')).rejects.toMatchObject({ kind: 'repo', message: "GitHub can't find me/data, or the key can't see it." });
  });
  it('over 1 MB, asks for the file itself', async () => {
    const f = answers([200, { sha: 's2', encoding: 'none', content: '' }], [200, 'BIG']);
    expect(await S.readFile(cfg, 'x.json')).toEqual({ sha: 's2', text: 'BIG' });
    expect(f.mock.calls[1][1].headers.Accept).toBe('application/vnd.github.raw');
  });
  it('a failed raw read throws', async () => {
    answers([200, { sha: 's2', encoding: 'none' }], [500, '']);
    await expect(S.readFile(cfg, 'x.json')).rejects.toMatchObject({ kind: 'server' });
  });
  it('unchanged since the last look: "not modified" gives the copy it had', async () => {
    const f = answers([200, { sha: 's1', encoding: 'base64', content: S.toBase64('one') }, { etag: 'E1' }], [304, null]);
    await S.readFile(cfg, 'x.json');
    expect(await S.readFile(cfg, 'x.json')).toEqual({ sha: 's1', text: 'one' });
    expect(f.mock.calls[1][1].headers['If-None-Match']).toBe('E1');
  });
  it('forget() drops the copies, so the next look asks afresh', async () => {
    const f = answers([200, { sha: 's1', encoding: 'base64', content: S.toBase64('one') }, { etag: 'E1' }], [200, { sha: 's1', encoding: 'base64', content: S.toBase64('one') }]);
    await S.readFile(cfg, 'x.json');
    S.forget();
    await S.readFile(cfg, 'x.json');
    expect(f.mock.calls[1][1].headers['If-None-Match']).toBeUndefined();
  });
  it('offline: says so', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(S.readFile(cfg, 'x.json')).rejects.toMatchObject({ kind: 'offline', message: "Couldn't reach GitHub. It tries again once you're online." });
  });
  it('explains a key turned down, not allowed, or slowed down', async () => {
    answers([401, {}]);
    await expect(S.readFile(cfg, 'x')).rejects.toMatchObject({ kind: 'auth', message: expect.stringContaining('turned the key down') });
    answers([403, {}, { 'x-ratelimit-remaining': '0' }]);
    await expect(S.readFile(cfg, 'x')).rejects.toMatchObject({ kind: 'server', message: 'GitHub asked to slow down. It tries again in a few minutes.' });
    answers([403, {}, { 'x-ratelimit-remaining': '10' }]);
    await expect(S.readFile(cfg, 'x')).rejects.toMatchObject({ kind: 'auth', message: expect.stringContaining("isn't allowed to change me/data") });
    answers([502, {}]);
    await expect(S.readFile(cfg, 'x')).rejects.toMatchObject({ kind: 'server', message: 'GitHub answered with an error (502). It tries again by itself.' });
  });
  it('a slow-down says how long GitHub asked to wait', async () => {
    answers([429, {}, { 'retry-after': '20' }]);
    await expect(S.readFile(cfg, 'x')).rejects.toMatchObject({ kind: 'server', wait: 20000, message: 'GitHub asked to slow down. It tries again in a few minutes.' });
    answers([403, {}, { 'retry-after': '7' }]);
    await expect(S.readFile(cfg, 'x')).rejects.toMatchObject({ kind: 'server', wait: 7000 });
    answers([429, {}]);
    await expect(S.readFile(cfg, 'x')).rejects.toMatchObject({ wait: 60000 });
    const e = await (answers([502, {}]), S.readFile(cfg, 'x').catch((x) => x));
    expect(e.wait).toBeUndefined();
  });
  it('askedWait: retry-after first, then when the hour starts over, else a minute', () => {
    const res = (status, h) => ({ status, headers: { get: (k) => (k in h ? h[k] : null) } });
    expect(S.askedWait(res(429, { 'retry-after': '3' }), 0)).toBe(3000);
    expect(S.askedWait(res(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '100' }), 40000)).toBe(60000);
    expect(S.askedWait(res(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '100' }), 100000)).toBe(1000);
    expect(S.askedWait(res(403, { 'x-ratelimit-remaining': '0' }), 0)).toBe(60000);
    expect(S.askedWait(res(403, { 'x-ratelimit-remaining': '9' }), 0)).toBe(0);
    expect(S.askedWait(res(429, {}), 0)).toBe(60000);
    expect(S.askedWait(res(403, { 'retry-after': '0' }), 0)).toBe(0);
  });
  it('askedWait uses the clock when not given', () => {
    const at = Math.floor(Date.now() / 1000) + 120;
    const w = S.askedWait({ status: 403, headers: { get: (k) => ({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(at) }[k] || null) } });
    expect(w).toBeGreaterThan(100000);
    expect(w).toBeLessThanOrEqual(120000);
  });
  it('the error is a SyncError', async () => {
    answers([401, {}]);
    const e = await S.readFile(cfg, 'x').catch((x) => x);
    expect(e).toBeInstanceOf(S.SyncError);
    expect(e).toBeInstanceOf(Error);
  });
});

describe('writeFile', () => {
  it('writes on top of the version read and gives the new one', async () => {
    const f = answers([200, { content: { sha: 'new' } }]);
    expect(await S.writeFile(cfg, 'x.json', 'hi', 'old')).toBe('new');
    const [url, opts] = f.mock.calls[0];
    expect(url).toBe('https://api.github.com/repos/me/data/contents/x.json');
    expect(opts.method).toBe('PUT');
    expect(opts.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(opts.body)).toEqual({ message: 'Sync from Mac', content: 'aGk=', sha: 'old' });
  });
  it('a first write has no version, and names "a device" when it has no name', async () => {
    const f = answers([201, { content: { sha: 'new' } }]);
    await S.writeFile({ repo: 'me/data', token: 't' }, 'x.json', 'hi', null);
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ message: 'Sync from a device', content: 'aGk=' });
  });
  it('another device wrote first: null, to read again', async () => {
    answers([409, {}]);
    expect(await S.writeFile(cfg, 'x.json', 'hi', 'old')).toBeNull();
    answers([422, {}]);
    expect(await S.writeFile(cfg, 'x.json', 'hi', 'old')).toBeNull();
  });
  it('any other error throws', async () => {
    answers([401, {}]);
    await expect(S.writeFile(cfg, 'x.json', 'hi', 'old')).rejects.toMatchObject({ kind: 'auth' });
  });
  it('after a write the next read asks afresh', async () => {
    const f = answers(
      [200, { sha: 's1', encoding: 'base64', content: S.toBase64('one') }, { etag: 'E1' }],
      [200, { content: { sha: 's2' } }],
      [200, { sha: 's2', encoding: 'base64', content: S.toBase64('two') }],
    );
    await S.readFile(cfg, 'x.json');
    await S.writeFile(cfg, 'x.json', 'two', 's1');
    expect(await S.readFile(cfg, 'x.json')).toEqual({ sha: 's2', text: 'two' });
    expect(f.mock.calls[2][1].headers['If-None-Match']).toBeUndefined();
  });
});

describe('bytesToBase64 / base64ToBytes', () => {
  it('round-trips bytes of every value', () => {
    const b = Uint8Array.from({ length: 256 }, (_, i) => i);
    expect([...S.base64ToBytes(S.bytesToBase64(b))]).toEqual([...b]);
  });
  it('takes an ArrayBuffer too, and gives plain base64', () => {
    expect(S.bytesToBase64(new Uint8Array([104, 105]).buffer)).toBe('aGk=');
    expect([...S.base64ToBytes('aG\nk=')]).toEqual([104, 105]);
  });
  it('empty and very large', () => {
    expect(S.bytesToBase64(new Uint8Array(0))).toBe('');
    expect(S.base64ToBytes('').length).toBe(0);
    const big = new Uint8Array(200000).fill(7);
    expect(S.base64ToBytes(S.bytesToBase64(big)).length).toBe(200000);
  });
});

describe('putBytes', () => {
  it('writes a picture once, as base64, with no version', async () => {
    const f = answers([201, {}]);
    expect(await S.putBytes(cfg, 'ref/photos/p.jpg', new Uint8Array([104, 105]))).toBe(true);
    const [url, opts] = f.mock.calls[0];
    expect(url).toBe('https://api.github.com/repos/me/data/contents/ref/photos/p.jpg');
    expect(opts.method).toBe('PUT');
    expect(JSON.parse(opts.body)).toEqual({ message: 'Photo from Mac', content: 'aGk=' });
  });
  it('a picture already there counts as sent', async () => {
    answers([422, {}]);
    expect(await S.putBytes({ ...cfg, device: '' }, 'x.jpg', new Uint8Array(1))).toBe(true);
  });
  it('another write at the same moment: not sent yet', async () => {
    answers([409, {}]);
    expect(await S.putBytes(cfg, 'x.jpg', new Uint8Array(1))).toBe(false);
  });
  it('a key turned down throws', async () => {
    answers([401, {}]);
    await expect(S.putBytes(cfg, 'x.jpg', new Uint8Array(1))).rejects.toMatchObject({ kind: 'auth' });
  });
  it('names a device it does not know', async () => {
    const f = answers([200, {}]);
    await S.putBytes({ repo: 'me/data', token: 't' }, 'x.jpg', new Uint8Array(1));
    expect(JSON.parse(f.mock.calls[0][1].body).message).toBe('Photo from a device');
  });
});

describe('getBytes', () => {
  it('fetches the picture itself', async () => {
    const f = answers([200, new Uint8Array([1, 2]).buffer]);
    expect([...(await S.getBytes(cfg, 'ref/photos/p.jpg'))]).toEqual([1, 2]);
    expect(f.mock.calls[0][1].headers.Accept).toBe('application/vnd.github.raw');
  });
  it('null while no device has sent it', async () => {
    answers([404, {}]);
    expect(await S.getBytes(cfg, 'x.jpg')).toBeNull();
  });
  it('any other error throws', async () => {
    answers([500, {}]);
    await expect(S.getBytes(cfg, 'x.jpg')).rejects.toMatchObject({ kind: 'server' });
  });
});
