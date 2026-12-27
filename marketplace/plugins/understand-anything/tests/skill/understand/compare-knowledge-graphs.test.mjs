import { describe, expect, it } from 'vitest';
import {
  edgeKey,
  nodeKey,
} from '../../../../../../scripts/compare-knowledge-graphs.mjs';

describe('compare-knowledge-graphs composite identities', () => {
  it('does not collide when semantic node fields contain the legacy delimiter', () => {
    const left = nodeKey({
      type: 'file',
      filePath: 'src|shared',
      qualifiedName: 'module',
    });
    const right = nodeKey({
      type: 'file',
      filePath: 'src',
      qualifiedName: 'shared|module',
    });

    expect(left).not.toBe(right);
  });

  it('does not collide when edge endpoint identities contain the legacy delimiter', () => {
    const identities = new Map([
      ['source-left', 'src|imports'],
      ['target-left', 'target'],
      ['source-right', 'src'],
      ['target-right', 'imports|target'],
    ]);
    const left = edgeKey({
      source: 'source-left',
      target: 'target-left',
      type: 'imports',
    }, identities);
    const right = edgeKey({
      source: 'source-right',
      target: 'target-right',
      type: 'imports',
    }, identities);

    expect(left).not.toBe(right);
  });

  it('matches equivalent edges when source and target node IDs change', () => {
    const identities = new Map([
      ['source-left', 'source-identity'],
      ['target-left', 'target-identity'],
      ['source-right', 'source-identity'],
      ['target-right', 'target-identity'],
    ]);
    const left = edgeKey({
      source: 'source-left',
      target: 'target-left',
      type: 'imports',
      weight: 0.5,
    }, identities);
    const right = edgeKey({
      source: 'source-right',
      target: 'target-right',
      type: 'imports',
      weight: 0.5,
    }, identities);

    expect(left).toBe(right);
  });

  it('keeps parallel edges with different metadata distinct', () => {
    const identities = new Map([
      ['source', 'source-identity'],
      ['target', 'target-identity'],
    ]);
    const first = edgeKey({
      source: 'source',
      target: 'target',
      type: 'imports',
      weight: 0.2,
    }, identities);
    const second = edgeKey({
      source: 'source',
      target: 'target',
      type: 'imports',
      weight: 0.8,
    }, identities);

    expect(first).not.toBe(second);
  });
});
