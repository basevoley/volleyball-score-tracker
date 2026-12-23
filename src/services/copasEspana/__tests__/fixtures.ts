import type { RawClasificacion, RawDivisionContent, RawPartido } from '../normalize';

// Trimmed from the live payload of /encuentros/getFasesGruposPartidos?competicionFinal_Id=197
// (Copa de España Cadete Masculino, división A).

export function partido(over: Partial<RawPartido> & { id: number }): RawPartido {
  return {
    jornada: 1, fecha: '27/12/2026', hora: '8:30', pabellon: 'PABELLÓN CENTRAL', estaFinalizado: false,
    equipoLocalId: 1, equipoVisitanteId: 2,
    equipoLocal: 'CONQUERIDOR VALENCIA A Cadete Masculino', equipoVisitante: 'C.V.PATERNA-LICEO LOBOS Cadete Masculino',
    imagenEquipoLocal: 'https://intranet.esvoley.es/api/escudos/local.png',
    imagenEquipoVisitante: 'https://intranet.esvoley.es/api/escudos/visitante.png',
    resultadoLocal: 0, resultadoVisitante: 0,
    set1Local: 0, set2Local: 0, set3Local: 0, set1Visitante: 0, set2Visitante: 0, set3Visitante: 0,
    ...over,
  };
}

export function clasificacion(over: Partial<RawClasificacion> & { nombre: string }): RawClasificacion {
  return {
    Posicion: 1, Puntos: 0, PartidosJugados: 0, PartidosGanados3: 0, PartidosGanados2: 0,
    PartidosPerdidos1: 0, PartidosPerdidos0: 0, PuntosAFavor: 0, PuntosEnContra: 0, imagen: '',
    ...over,
  };
}

export const DIVISION_197: RawDivisionContent = {
  fases: [
    {
      id: 559,
      nombre: 'FASE DE GRUPOS',
      grupos: [
        {
          id: 1628,
          nombre: 'GRUPO A ',
          Clasificacion: [
            clasificacion({
              nombre: 'CONQUERIDOR VALENCIA A Cadete Masculino', Posicion: 2, Puntos: 5, PartidosJugados: 2,
              PartidosGanados3: 1, PartidosGanados2: 0, PartidosPerdidos1: 1, PartidosPerdidos0: 0, PuntosAFavor: 130, PuntosEnContra: 120,
            }),
          ],
          partidos: [
            partido({ id: 1, jornada: 1, estaFinalizado: true, resultadoLocal: 2, resultadoVisitante: 0 }),
            partido({ id: 2, jornada: 2, equipoLocal: 'CV COLLADO VILLALBA Cadete Masculino', equipoVisitante: 'CONQUERIDOR VALENCIA A Cadete Masculino' }),
          ],
        },
      ],
    },
    {
      id: 560,
      nombre: 'PUESTOS 1-6',
      grupos: [
        {
          id: 1700,
          nombre: 'GRUPO 1',
          Clasificacion: [],
          partidos: [
            partido({
              id: 3, equipoLocalId: 0, equipoVisitanteId: 0,
              equipoLocal: 'FASE DE GRUPOS - GRUPO GRUPO A - 1', equipoVisitante: 'FASE DE GRUPOS - GRUPO GRUPO C - 1',
            }),
          ],
        },
      ],
    },
  ],
};
