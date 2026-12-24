// A new layout's name: the title typed in the New layout guide, or, when
// that was skipped, the day it's made ("Layout, 24 Dec").
import { shortDate } from '../components/util.js';

export const TITLE_MAX = 80;

export const dayName = (now = new Date()) => `Layout, ${shortDate(now)}`;

export function layoutName(title, now = new Date()) {
  const typed = String(title ?? '').replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX).trim();
  return typed || dayName(now);
}
