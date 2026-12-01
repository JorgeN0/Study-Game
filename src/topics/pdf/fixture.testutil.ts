/** An original, made-up mini lecture used by the tests (not from any course). */
import type { PdfPage } from './types';

const H = { text: 'CS 101 — Memory Systems — Lecture 4', size: 9 };
const page = (n: number, title: string, body: string[]): PdfPage => ({
  lines: [H, { text: title, size: 24 }, ...body.map((text) => ({ text, size: 12 })), { text: String(n), size: 9 }],
});

export const LECTURE: PdfPage[] = [
  page(1, 'Why Caches Exist', [
    'A cache is a small, fast memory that keeps copies of recently used data.',
    '• Main memory is large but slow compared to the processor.',
    '• The processor checks the cache before it reads main memory.',
    'When the data is found in the cache, the access is a cache hit.',
    'When the data is missing, the access is a cache miss and main memory is read.',
  ]),
  page(2, 'Locality', [
    'Temporal locality means recently used data is likely to be used again soon.',
    'Spatial locality means data near a recent access is likely to be used soon.',
    '• Loops create temporal locality because the same instructions run again.',
    '• Arrays create spatial locality because elements sit next to each other.',
    'Good programs exploit locality so the cache hit rate stays high.',
  ]),
  page(3, 'Cache Lines', [
    'A cache line is the unit of data moved between main memory and the cache.',
    '• A larger cache line helps spatial locality but wastes space on a miss.',
    'The tag identifies which block of main memory a cache line holds.',
    'The valid bit records whether a cache line holds real data.',
    'Each address is split into a tag, an index, and an offset for the cache.',
  ]),
  page(4, 'Mapping', [
    'Direct mapping: each block of main memory can go in exactly one cache line.',
    '• Fully associative mapping lets a block go in any cache line.',
    '• Set associative mapping is a compromise between the two designs.',
    'Direct mapping is simple but can cause conflict misses when two blocks share a line.',
    'The index selects the set, and the tag is compared to find a cache hit.',
  ]),
  page(5, 'Writes', [
    'Write-through updates main memory on every write to the cache.',
    'Write-back updates main memory only when a dirty cache line is evicted.',
    '• The dirty bit marks a cache line that changed since it was loaded.',
    '• Write-back saves memory traffic, but the cache must track the dirty bit.',
    'A write miss can either allocate a cache line or write around the cache to main mem-',
    'ory directly.',
  ]),
  page(6, 'Replacement', [
    'LRU replacement evicts the cache line that was used least recently.',
    '• Random replacement is cheaper to build than LRU in hardware.',
    '• FIFO replacement evicts the oldest cache line regardless of use.',
    'A good replacement policy keeps the cache hit rate high on real programs.',
    'Conflict misses happen when blocks compete for the same set in the cache.',
  ]),
];
