// @vitest-environment jsdom
// 本機儲存：固定 codsim: 前綴；以前 /formal/ 存在 codsim-formal: 的資料一次性複製過來（舊 key 不刪、不覆蓋新的）
import { describe, it, expect, beforeEach } from 'vitest';
import { migrateFormalKeys, store } from '../src/core/storage';

describe('本機儲存前綴與舊資料搬移', () => {
  beforeEach(() => localStorage.clear());

  it('固定用 codsim: 前綴', () => {
    store.set('cfg', { a: 1 });
    expect(localStorage.getItem('codsim:cfg')).toBe('{"a":1}');
    expect(store.get('cfg', null)).toEqual({ a: 1 });
  });

  it('codsim: 沒有、codsim-formal: 有：複製過來，舊 key 保留', () => {
    localStorage.setItem('codsim-formal:cfg', '{"b":2}');
    localStorage.setItem('codsim-formal:log', '[1]');
    localStorage.setItem('codsim:log', '[9]');
    expect(migrateFormalKeys()).toBe(1);
    expect(localStorage.getItem('codsim:cfg')).toBe('{"b":2}');
    expect(localStorage.getItem('codsim:log')).toBe('[9]');
    expect(localStorage.getItem('codsim-formal:cfg')).toBe('{"b":2}');
    expect(migrateFormalKeys()).toBe(0);
  });
});
