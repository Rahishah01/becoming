import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getYearLifecycle, getLatestOpenYear, getOpenYearOptions, getNextLockedYears, isRecapOfficiallyUnlocked } from '../src/utils/calendar.ts';

test('2027 preview and future lock', () => {
  const now = new Date(2026,11,29,12);
  assert.equal(getYearLifecycle(2027,now),'preview');
  assert.equal(getYearLifecycle(2028,now),'locked');
  assert.deepEqual(getOpenYearOptions(2027,now),[2025,2026,2027]);
  assert.deepEqual(getNextLockedYears(now),[2028,2029]);
});
test('new years unlock at local midnight and selector follows', () => {
  assert.equal(getYearLifecycle(2028,new Date(2027,11,31,23,59,59)),'locked');
  const now=new Date(2028,0,1,0,0);
  assert.equal(getYearLifecycle(2028,now),'active');
  assert.equal(getYearLifecycle(2027,now),'past');
  assert.equal(getLatestOpenYear(now),2028);
  assert.deepEqual(getOpenYearOptions(2028,now),[2026,2027,2028]);
  assert.deepEqual(getNextLockedYears(now),[2029,2030]);
  assert.deepEqual(getOpenYearOptions(2029,now),[2026,2027,2028]);
});
test('recap opens December 15', () => {
  assert.equal(isRecapOfficiallyUnlocked(2027,new Date(2027,11,14,23,59)),false);
  assert.equal(isRecapOfficiallyUnlocked(2027,new Date(2027,11,15)),true);
});
