import { test } from 'node:test';
import assert from 'node:assert/strict';
import { errorMessage } from '../src/lib/errorMessage.ts';
test('native Error', () => assert.equal(errorMessage(new Error('Failed')), 'Failed'));
test('PostgREST plain object', () => assert.equal(errorMessage({message:'Permission denied',code:'42501'}), 'Permission denied'));
test('string error', () => assert.equal(errorMessage('Offline'), 'Offline'));
test('unknown error has a safe useful fallback', () => {
  for (const input of [null, undefined, {}, {message:7}, {message:'  '}, '']) {
    assert.equal(errorMessage(input), 'The operation failed. Please try again.');
  }
});
