import { describe, it, expect } from 'vitest';
import type { Group } from '../../model';
import { csvInput, preview, exportCsv } from './csv';
const group: Group = {
  id: 'g',
  name: 'Grupo',
  type: 'Viagem',
  people: [
    { id: 'a', name: 'Ana' },
    { id: 'b', name: 'Bia' },
  ],
  ownerId: 'u',
  expenses: [],
  settlements: [],
  version: 1,
};
const header = 'Date,Description,Category,Cost,Currency,Ana,Bia\n';
describe('Importação e exportação', () => {
  it('reconstrói saldos líquidos de um pagador', () => {
    const data = csvInput(header + '2026-10-10,"Almoço, sábado",Food,40.25,BRL,12.25,-12.25');
    expect(data.splitwise).toBe(true);
    expect(preview(data, group, 'u')[0].expense).toMatchObject({
      paid: { a: 4025 },
      shares: { a: 2800, b: 1225 },
    });
  });
  it('recusa valores ambíguos, acertos e moedas diferentes', () => {
    const data = csvInput(
      header +
        [
          '2026-10-10,Mesa,Food,20,BRL,0,0',
          '2026-10-10,Mesa,Payment,20,BRL,10,-10',
          '2026-10-10,Mesa,Food,20,EUR,10,-10',
          '2026-10-10,Mesa,Food,20,BRL,11,-10',
          '2026-10-10,Mesa,Food,20,BRL,30,-30',
        ].join('\n'),
    );
    expect(preview(data, group, 'u').every((row) => !!row.error)).toBe(true);
  });
  it('mapeia colunas, isola rejeições e protege a planilha', () => {
    const data = csvInput(
      'Data;Gasto;Quem pagou;Valor\n20/05/2026;=1+1;Ana;5,11\n20/05/2026;=1+1;Ana;5,11\n31/02/2026;Teste;Bia;1',
    );
    data.mapping.title = 1;
    const [one, two, three] = preview(data, group, 'u');
    expect(one.expense?.shares).toEqual({ a: 256, b: 255 });
    expect(two.error).toMatch(/duplicata/);
    expect(three.error).toMatch(/data válida/);
    expect(exportCsv({ ...group, expenses: [one.expense!] })).toContain("'=1+1");
  });
});
