// From client/: pnpm test.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sizeInWords } from '../src/utils/sizeInWords.ts'

const words = (bytes) => sizeInWords(bytes, 'en-GB')

test('a size is said in the largest unit it fills, and only nothing is 0', () => {
	assert.equal(words(0), '0 kB')
	assert.equal(words(1), '1 kB')
	assert.equal(words(310_000), '310 kB')
	assert.equal(words(999_600), '1 MB')
	assert.equal(words(4_240_000), '4.2 MB')
	assert.equal(words(312_400_000), '312 MB')
	assert.equal(words(1_500_000_000), '1.5 GB')
})
