import { getBestBadge } from '../../shared/utils/badgeUtils';
import { EMPTY_COMPETITION_STATS } from '../../shared/utils/competitionStats';
import type { LigaMatch } from '../ligasNacionales/types';
import type { Copa, CopaCompeticion, CopaDivision, CopaFase, CopaGrupo } from './types';

// Cup matches are best of 3 (two full sets + a 15-point tiebreak) per the competition rules.
export const COPA_MAX_SETS = 3;

interface Selection {
  copa: Copa;
  competicion: CopaCompeticion;
  division: CopaDivision;
  fase: CopaFase;
  grupo: CopaGrupo;
}

export function buildCopaMatchDetails(match: LigaMatch, { copa, competicion, division, fase, grupo }: Selection): Record<string, unknown> {
  const home = grupo.standings[match.homeTeam.toLowerCase()];
  const away = grupo.standings[match.awayTeam.toLowerCase()];
  // "Fase final · Final" would read as a stutter when fase and grupo share their name.
  const stage = fase.nombre.toLowerCase() === grupo.nombre.toLowerCase() ? [fase.nombre] : [fase.nombre, grupo.nombre];
  const divisionLabel = competicion.divisiones.length > 1 ? ` - División ${division.nombre}` : '';

  return {
    teamA: match.homeTeam,
    teamB: match.awayTeam,
    teamALogo: match.homeLogo || getBestBadge(match.homeTeam) || '',
    teamBLogo: match.awayLogo || getBestBadge(match.awayTeam) || '',
    matchHeader: `${competicion.nombreCompeticion}${divisionLabel}`,
    extendedInfo: [...stage, `Jornada ${match.jornadaNumero}`].join(' · '),
    stadium: match.venue,
    competitionLogo: copa.logo,
    maxSets: COPA_MAX_SETS,
    stats: {
      teamA: home?.stats ?? EMPTY_COMPETITION_STATS,
      teamB: away?.stats ?? EMPTY_COMPETITION_STATS,
    },
  };
}
