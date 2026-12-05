import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ResourceBar } from './components';

const renderBar = (maximum: number | null, current: number | null) =>
  renderToStaticMarkup(createElement(ResourceBar, { label: 'Vida', resourceKey: 'vida', maximum, current, onChange: () => {} }));

it('muestra únicamente los segmentos del máximo, incluidos los consumidos', () => {
  const markup = renderBar(7, 3);
  expect(markup.match(/class="segment filled"/g)).toHaveLength(3);
  expect(markup.match(/class="segment spent"/g)).toHaveLength(4);
  expect(markup).toContain('Restar uno a Vida');
  expect(markup).toContain('fijar actual en 7');
  expect(markup).not.toContain('fijar actual en 8');
});

it('oculta la barra si el máximo está pendiente', () => {
  const markup = renderBar(null, null);
  expect(markup).toContain('Pendiente');
  expect(markup).not.toContain('class="segments"');
});

it('permite escribir la Vida máxima directamente en un campo numérico', () => {
  const markup = renderToStaticMarkup(createElement(ResourceBar, {
    label: 'Vida', resourceKey: 'vida', maximum: 7, current: 3,
    onChange: () => {}, onMaximumChange: () => {},
  }));
  expect(markup).toContain('type="number"');
  expect(markup).toContain('min="1" max="12" step="1"');
  expect(markup).toContain('value="7"');
  expect(markup).toContain('fijar actual en 7');
  expect(markup).not.toContain('fijar actual en 8');
});
