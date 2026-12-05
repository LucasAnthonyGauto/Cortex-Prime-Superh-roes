import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App';
import { CompetencyList, PowerList } from './components';
import { NotesPanel } from './NotesPanel';
import { createEmptyCharacter, STAT_GROUPS } from './model';

afterEach(() => vi.unstubAllGlobals());

it('abre la ficha en lectura con las tres barras activas y un solo lápiz', () => {
  const character = createEmptyCharacter();
  character.name = 'Centinela';
  character.stats.fuerza = 8;
  for (const key of [...STAT_GROUPS.fisicas, ...STAT_GROUPS.mentales]) character.stats[key] = 8;
  character.currentResources.esfuerzoFisico = 7;
  character.currentResources.esfuerzoMental = 6;
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => key === 'mundo-super-heroes:character:v1' ? JSON.stringify(character) : null,
  });

  const markup = renderToStaticMarkup(createElement(App));
  expect(markup).toContain('Centinela');
  expect(markup).not.toContain('Nombre del jugador');
  expect(markup).toContain('>Físico</span>');
  expect(markup).toContain('>Mental</span>');
  expect(markup).toContain('>d8</span>');
  expect(markup).not.toMatch(/<(input|select|textarea)\b/);
  expect(markup).not.toContain('aria-label="Vida máxima"');
  expect(markup).toContain('Vida, fijar actual en 4');
  expect(markup).toContain('Físico, fijar actual en 8');
  expect(markup).toContain('Mental, fijar actual en 8');
  expect(markup).not.toContain('>Recursos<');
  expect(markup).not.toContain('edit-toolbar');
  expect(markup).toContain('aria-label="Abrir lista de personajes"');
  expect(markup).toContain('aria-label="Editar ficha"');
  expect(markup.match(/class="edit-button"/g)).toHaveLength(1);
  expect(markup.indexOf('>Notas</h2>')).toBeGreaterThan(markup.indexOf('>Valores y motivaciones</h2>'));
});

it('muestra notas como texto y ofrece los campos para agregarlas o editarlas', () => {
  const props = {
    notes: [{ id: 'note-1', title: 'Motivaciones', text: 'Cuidar al equipo.\nVolver a casa.' }],
    onChange: () => {},
  };
  const reading = renderToStaticMarkup(createElement(NotesPanel, { ...props, editing: false }));
  const editing = renderToStaticMarkup(createElement(NotesPanel, { ...props, editing: true }));
  expect(reading).toContain('Cuidar al equipo.\nVolver a casa.');
  expect(reading).not.toContain('Agregar nota');
  expect(editing).toContain('Título');
  expect(editing).toContain('<textarea');
  expect(editing).toContain('Agregar nota');
});

it('muestra los controles de Poderes solo cuando esa sección está en edición', () => {
  const props = {
    powers: [
      { id: 'vuelo', name: 'Vuelo', die: 6 as const, description: 'Puede volar.' },
      { id: 'draft', name: '', die: null, description: '' },
    ],
    onChange: () => {},
  };
  const reading = renderToStaticMarkup(createElement(PowerList, { ...props, editing: false }));
  const editing = renderToStaticMarkup(createElement(PowerList, { ...props, editing: true }));
  expect(reading).toContain('Puede volar.');
  expect(reading).not.toContain('Agregar poder');
  expect(reading).not.toContain('Poder sin nombre');
  expect(editing).toContain('<select');
  expect(editing).toContain('Nombre del poder 2');
  expect(editing).toContain('Agregar poder');
});

it('muestra la descripción de una competencia como texto desplegable', () => {
  const props = {
    competencies: [{ id: 'medicina', name: 'Medicina', die: 6 as const, description: 'Primeros auxilios.\nAtención en campo.' }],
    onChange: () => {},
  };
  const reading = renderToStaticMarkup(createElement(CompetencyList, { ...props, editing: false }));
  expect(reading).toContain('<summary>Descripción</summary>');
  expect(reading).toContain('Primeros auxilios.\nAtención en campo.');
  const editing = renderToStaticMarkup(createElement(CompetencyList, { ...props, editing: true }));
  expect(editing).toContain('Editar descripción');
});
