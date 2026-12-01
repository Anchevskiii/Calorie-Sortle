import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CRITERIA, getCriterionInfo } from './criteria.ts';

describe('criteria metadata', () => {
  it('defines all five nutritional criteria in Slovenian', () => {
    assert.equal(CRITERIA.length, 5);
    assert.equal(getCriterionInfo('protein').label, 'Beljakovine');
    assert.equal(getCriterionInfo('fat').label, 'Maščobe');
    assert.equal(getCriterionInfo('calories').unit, 'kcal / 100 g');
  });

  it('falls back safely for unrecognized criterion keys', () => {
    const info = getCriterionInfo('other');
    assert.equal(info.label, 'other');
    assert.equal(info.unit, 'na 100 g');
  });
});
