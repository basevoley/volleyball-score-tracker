import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EsvoleySelector from '../EsvoleySelector';
import { parseDivision } from '../../../services/copasEspana/normalize';
import type { Copa } from '../../../services/copasEspana/types';
import { DIVISION_197, partido } from '../../../services/copasEspana/__tests__/fixtures';

vi.mock('../../../services/copasEspana/copasClient', () => ({
  fetchCopas: vi.fn(),
  fetchDivisionData: vi.fn(),
}));
vi.mock('../../../services/ligasNacionales/fontventaClient', () => ({
  fetchCompeticiones: vi.fn(),
  resolveFases: vi.fn(),
  resolveGrupos: vi.fn(),
  fetchGroupData: vi.fn(),
  fetchJornadaResults: vi.fn(),
}));

import { fetchCopas, fetchDivisionData } from '../../../services/copasEspana/copasClient';
import { fetchCompeticiones } from '../../../services/ligasNacionales/fontventaClient';

const COPA: Copa = {
  id: 3, nombre: 'Copa de España 2026 Almería', logo: 'poster.jpg',
  competiciones: [
    {
      id: 173, nombre: 'Cadete Masculino', nombreCompeticion: 'COPA DE ESPAÑA CADETE MASCULINO',
      divisiones: [{ competicionFinalId: 197, nombre: 'A' }, { competicionFinalId: 198, nombre: 'B' }],
    },
    {
      id: 180, nombre: 'Junior Masculino', nombreCompeticion: 'COPA DE ESPAÑA JUNIOR MASCULINO',
      divisiones: [{ competicionFinalId: 228, nombre: 'A' }],
    },
  ],
};

const TIPO = /^Tipo de competición/;
const COMPETICION = /^Competición/;
const DIVISION = /^División/;
const JORNADA = /^Jornada/;

async function pick(comboboxName: RegExp, optionName: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: comboboxName }));
  await userEvent.click(await screen.findByRole('option', { name: optionName }));
}

async function openCopa(onSelectMatch = vi.fn()) {
  render(<EsvoleySelector onSelectMatch={onSelectMatch} onClose={vi.fn()} />);
  await pick(TIPO, 'Copa de España 2026 Almería');
  return onSelectMatch;
}

describe('EsvoleySelector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchCompeticiones).mockResolvedValue([]);
    vi.mocked(fetchCopas).mockResolvedValue([COPA]);
    vi.mocked(fetchDivisionData).mockResolvedValue(parseDivision(DIVISION_197));
  });

  test('lists Ligas Nacionales and every copa in "Tipo de competición"', async () => {
    render(<EsvoleySelector onSelectMatch={vi.fn()} onClose={vi.fn()} />);
    await userEvent.click(await screen.findByRole('combobox', { name: TIPO }));

    expect(await screen.findByRole('option', { name: 'Ligas Nacionales' })).toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'Copa de España 2026 Almería' })).toBeInTheDocument();
  });

  test('keeps Ligas Nacionales usable and shows a warning when the copas fail to load', async () => {
    vi.mocked(fetchCopas).mockRejectedValue(new Error('esvoley caído'));
    render(<EsvoleySelector onSelectMatch={vi.fn()} onClose={vi.fn()} />);

    expect(await screen.findByText(/Copas de España no disponibles: esvoley caído/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: TIPO })).toHaveTextContent('Ligas Nacionales');
    await waitFor(() => expect(fetchCompeticiones).toHaveBeenCalled());
  });

  test('choosing a copa shows its competitions, not the Ligas cascade', async () => {
    await openCopa();

    await userEvent.click(await screen.findByRole('combobox', { name: COMPETICION }));
    expect(await screen.findByRole('option', { name: 'Cadete Masculino' })).toBeInTheDocument();
    expect(fetchCompeticiones).toHaveBeenCalledTimes(1); // only from the initial Ligas mount
  });

  test('a competition with several divisions waits for the operator to pick one', async () => {
    await openCopa();
    await pick(COMPETICION, 'Cadete Masculino');

    expect(fetchDivisionData).not.toHaveBeenCalled();
    await pick(DIVISION, 'A');
    await waitFor(() => expect(fetchDivisionData).toHaveBeenCalledWith(197, false));
  });

  test('a competition with a single division loads it straight away', async () => {
    await openCopa();
    await pick(COMPETICION, 'Junior Masculino');

    await waitFor(() => expect(fetchDivisionData).toHaveBeenCalledWith(228, false));
  });

  test('opens on the first playable jornada and selecting a match returns its details', async () => {
    const onSelectMatch = await openCopa();
    await pick(COMPETICION, 'Cadete Masculino');
    await pick(DIVISION, 'A');

    // Jornada 1 is already finished, so the list opens on jornada 2.
    const row = await screen.findByText('CV COLLADO VILLALBA vs CONQUERIDOR VALENCIA A');
    await userEvent.click(row);

    expect(onSelectMatch).toHaveBeenCalledWith(expect.objectContaining({
      teamA: 'CV COLLADO VILLALBA',
      matchHeader: 'COPA DE ESPAÑA CADETE MASCULINO - División A',
      competitionLogo: 'poster.jpg',
      maxSets: 3,
    }));
  });

  test('finished matches are listed with their score and cannot be selected', async () => {
    await openCopa();
    await pick(COMPETICION, 'Cadete Masculino');
    await pick(DIVISION, 'A');
    await screen.findByText('CV COLLADO VILLALBA vs CONQUERIDOR VALENCIA A');

    await pick(JORNADA, 'Jornada 1');

    expect(await screen.findByText(/FINALIZADO: 2-0/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CONQUERIDOR VALENCIA A vs C\.V\.PATERNA-LICEO LOBOS/ })).toHaveAttribute('aria-disabled', 'true');
  });

  test('matches whose teams are not known yet are shown but not selectable', async () => {
    vi.mocked(fetchDivisionData).mockResolvedValue(parseDivision({
      fases: [{
        id: 1, nombre: 'FINAL', grupos: [{
          id: 2, nombre: 'FINAL', Clasificacion: [],
          partidos: [partido({ id: 9, equipoLocalId: 0, equipoVisitanteId: 0, equipoLocal: 'PUESTOS 1-6 - GRUPO GRUPO 1 - 1', equipoVisitante: 'PUESTOS 1-6 - GRUPO GRUPO 2 - 1' })],
        }],
      }],
    }));
    await openCopa();
    await pick(COMPETICION, 'Junior Masculino');

    const row = await screen.findByRole('button', { name: /PUESTOS 1-6 - GRUPO 1 - 1 vs PUESTOS 1-6 - GRUPO 2 - 1/ });
    expect(row).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText(/Equipos por determinar/)).toBeInTheDocument();
  });

  test('shows the error when a division cannot be loaded', async () => {
    vi.mocked(fetchDivisionData).mockRejectedValue(new Error('Competición inexistente'));
    await openCopa();
    await pick(COMPETICION, 'Junior Masculino');

    expect(await screen.findByText('Competición inexistente')).toBeInTheDocument();
  });
});
