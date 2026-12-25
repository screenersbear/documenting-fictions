// ref/data/incoming.js: what's in Ref's Incoming (Starky, 7 Dec): the boards asked for, not started yet.
import { describe, it, expect } from 'vitest';
import { incomingOf } from '../../../ref/data/incoming.js';

const ask = (id, more = {}) => ({ id, type: 'new-client', fromApp: 'rounds', toApp: 'ref', toId: '', name: id, createdAt: `2026-12-0${id.slice(1)}T10:00:00.000Z`, ...more });

describe('incomingOf', () => {
  it('splits the asks into slips still up and ones tucked away, newest first', () => {
    const r = incomingOf([ask('a1'), ask('a3'), ask('a2', { tuckedAt: '2026-12-04T00:00:00Z' }), ask('a4', { tuckedAt: '2026-12-05T00:00:00Z' })]);
    expect(r.waiting.map((l) => l.id)).toEqual(['a3', 'a1']);
    expect(r.tucked.map((l) => l.id)).toEqual(['a4', 'a2']);
  });
  it('leaves out a board already started: it is on Mood boards now', () => {
    const r = incomingOf([ask('a1', { toId: 'b1' }), ask('a2', { toId: 'b2', tuckedAt: '2026-12-04T00:00:00Z' })]);
    expect(r).toEqual({ waiting: [], tucked: [] });
  });
  it('leaves out what is not an ask for a board in Ref', () => {
    const r = incomingOf([
      ask('a1', { type: 'finals-ref' }),
      ask('a2', { toApp: 'contact-sheet' }),
      ask('a3', { type: 'moodboard' }),
      null,
      undefined,
    ]);
    expect(r).toEqual({ waiting: [], tucked: [] });
  });
  it('leaves out one whose shoot was postponed or canceled', () => {
    expect(incomingOf([ask('a1', { off: 'postponed', tuckedAt: 'x' }), ask('a2', { off: 'canceled' })])).toEqual({ waiting: [], tucked: [] });
  });
  it('is empty for nothing, an empty list, or not a list', () => {
    expect(incomingOf()).toEqual({ waiting: [], tucked: [] });
    expect(incomingOf([])).toEqual({ waiting: [], tucked: [] });
    expect(incomingOf('links')).toEqual({ waiting: [], tucked: [] });
    expect(incomingOf({ length: 2 })).toEqual({ waiting: [], tucked: [] });
  });
  it('keeps one ask with no time, after the ones that have one', () => {
    const r = incomingOf([{ ...ask('a1'), createdAt: undefined }, ask('a2')]);
    expect(r.waiting.map((l) => l.id)).toEqual(['a2', 'a1']);
  });
  it('takes a long list in order', () => {
    const many = Array.from({ length: 500 }, (_, i) => ({ ...ask('a1'), id: `x${i}`, createdAt: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString() }));
    const r = incomingOf(many);
    expect(r.waiting).toHaveLength(500);
    expect(r.waiting[0].id).toBe('x499');
    expect(r.waiting[499].id).toBe('x0');
  });
});
