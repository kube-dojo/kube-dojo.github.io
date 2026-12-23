import { describe, expect, it } from 'vitest';
import { studyUi, studyUiFor } from '../src/design-preview/study-ui';

describe('the interface text of the preview', () => {
  it('has every string in both languages (defect class: an empty label on Ukrainian pages)', () => {
    expect(Object.keys(studyUi.uk).sort()).toEqual(Object.keys(studyUi.en).sort());
    expect(Object.values(studyUi).flatMap((texts) => Object.values(texts)).filter((text) => !text.trim())).toEqual([]);
  });

  it('is Ukrainian on Ukrainian pages only (defect class: a page in two languages)', () => {
    expect(['/uk/', '/uk', '/uk/k8s/'].map(studyUiFor)).toEqual([studyUi.uk, studyUi.uk, studyUi.uk]);
    expect(['/', '/k8s/', '/ukraine/'].map(studyUiFor)).toEqual([studyUi.en, studyUi.en, studyUi.en]);
  });
});
