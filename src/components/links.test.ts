import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Work } from '../schema';
import { sample } from '../test/sample';
import { DetailSheet } from './DetailSheet';
import type { RowContext } from './WorkRow';

const base = sample.works[0]!;
const linked: Work = { ...base, links: [{ label: '見本の公式', url: 'https://example.com/a' }] };
const WARNING = 'リンク先にはネタバレがあるかもしれません';

const sheet = (work: Work, over: Partial<RowContext> = {}) =>
  renderToStaticMarkup(
    createElement(DetailSheet, {
      series: sample,
      work,
      routes: [],
      row: {
        seriesId: sample.id,
        watched: {},
        hideSpoilers: true,
        today: '2026-12-23',
        onToggle: () => {},
        onOpen: () => {},
        ...over,
      },
      onClose: () => {},
    }),
  );

describe('詳細シートのリンク', () => {
  it('新しいタブで開き、そのことを文字で伝える', () => {
    const html = sheet(linked);
    expect(html).toContain('href="https://example.com/a"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('見本の公式');
    expect(html).toContain('新しいタブで開く');
  });

  it('注意は、未視聴でネタバレを隠す設定のときだけ', () => {
    expect(sheet(linked)).toContain(WARNING);
    expect(sheet(linked, { hideSpoilers: false })).not.toContain(WARNING);
    expect(sheet(linked, { watched: { [base.id]: { at: null } } })).not.toContain(WARNING);
  });

  it('リンクがなければ欄を出さない', () => {
    const html = sheet({ ...base, links: [] });
    expect(html).not.toContain('公式ページ');
    expect(html).not.toContain('target="_blank"');
  });
});
