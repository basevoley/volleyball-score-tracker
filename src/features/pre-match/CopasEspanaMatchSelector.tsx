import { useState } from 'react';
import { Box, CircularProgress, FormControl, IconButton, InputLabel, MenuItem, Select, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import Tooltip from '@mui/material/Tooltip';
import { fetchDivisionData } from '../../services/copasEspana/copasClient';
import { buildCopaMatchDetails } from '../../services/copasEspana/matchDetails';
import { firstPlayableJornada, pickFaseAndGrupo } from '../../services/copasEspana/normalize';
import type { Copa, CopaCompeticion, CopaDivision, CopaDivisionData, CopaFase, CopaGrupo } from '../../services/copasEspana/types';
import type { LigaMatch } from '../../services/ligasNacionales/types';
import { pickInitialJornada } from './jornadaSelection';
import JornadaMatchList, { groupByJornada } from './JornadaMatchList';

interface Props {
  copa: Copa;
  onSelectMatch: (matchDetails: Record<string, unknown>) => void;
  onClose: () => void;
}

const errorMessage = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/**
 * Cascade for one copa: Competición → División → Fase → Grupo → Jornada → match.
 * Unlike Ligas Nacionales, a single request returns the whole division (all fases, groups,
 * matches, standings and results), so choosing a fase/grupo/jornada never hits the network.
 */
export default function CopasEspanaMatchSelector({ copa, onSelectMatch, onClose }: Props) {
  const [competicion, setCompeticion] = useState<CopaCompeticion | null>(null);
  const [division, setDivision] = useState<CopaDivision | null>(null);
  const [data, setData] = useState<CopaDivisionData | null>(null);
  const [faseId, setFaseId] = useState('');
  const [grupoId, setGrupoId] = useState('');
  const [selectedJornada, setSelectedJornada] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  const fase: CopaFase | undefined = data?.fases.find(f => f.id === faseId);
  const grupo: CopaGrupo | undefined = fase?.grupos.find(g => g.id === grupoId);

  // Opens a fase/grupo, landing on the jornada that still has something to play. `keepJornada`
  // preserves what the operator was browsing across a refresh.
  const showGrupo = (loaded: CopaDivisionData, target: CopaGrupo, targetFase: CopaFase, keepJornada = false) => {
    const keys = Array.from(groupByJornada(target.matches).keys());
    setFaseId(targetFase.id);
    setGrupoId(target.id);
    setSelectedJornada(previous =>
      pickInitialJornada(keys, firstPlayableJornada(target, loaded.results), keepJornada ? previous : undefined));
  };

  const loadDivision = async (div: CopaDivision, forceRefresh = false, preferFaseId?: string, preferGrupoId?: string) => {
    const loaded = await fetchDivisionData(div.competicionFinalId, forceRefresh);
    setData(loaded);
    setLastFetched(new Date());
    const picked = pickFaseAndGrupo(loaded.fases, loaded.results, preferFaseId, preferGrupoId);
    if (picked) showGrupo(loaded, picked.grupo, picked.fase, forceRefresh);
    else { setFaseId(''); setGrupoId(''); setSelectedJornada(''); }
  };

  const resetDivision = () => {
    setDivision(null);
    setData(null);
    setFaseId('');
    setGrupoId('');
    setSelectedJornada('');
    setLastFetched(null);
    setError(null);
  };

  const startLoading = (div: CopaDivision, force = false, preferFase?: string, preferGrupo?: string) => {
    setDivision(div);
    setError(null);
    setLoading(true);
    loadDivision(div, force, preferFase, preferGrupo)
      .catch(e => setError(errorMessage(e, 'Error cargando los partidos')))
      .finally(() => setLoading(false));
  };

  const handleCompeticionChange = (id: number) => {
    const next = copa.competiciones.find(c => c.id === id) ?? null;
    setCompeticion(next);
    resetDivision();
    // A single division needs no choosing — load it straight away.
    if (next?.divisiones.length === 1) startLoading(next.divisiones[0]);
  };

  const handleDivisionChange = (competicionFinalId: number) => {
    const next = competicion?.divisiones.find(d => d.competicionFinalId === competicionFinalId);
    if (!next) return;
    setData(null);
    setLastFetched(null);
    setError(null);
    startLoading(next);
  };

  const handleFaseChange = (id: string) => {
    const next = data?.fases.find(f => f.id === id);
    const first = next?.grupos[0];
    if (!data || !next || !first) return;
    showGrupo(data, first, next);
  };

  const handleGrupoChange = (id: string) => {
    const next = fase?.grupos.find(g => g.id === id);
    if (!data || !fase || !next) return;
    showGrupo(data, next, fase);
  };

  // Re-reads the division: new fases/groups appear as the bracket gets seeded.
  const handleRefresh = () => {
    if (division) startLoading(division, true, faseId, grupoId);
  };

  const handleMatchSelect = (match: LigaMatch) => {
    if (!competicion || !division || !fase || !grupo) return;
    onSelectMatch(buildCopaMatchDetails(match, { copa, competicion, division, fase, grupo }));
    onClose();
  };

  return (
    <>
      <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        <FormControl size="small" fullWidth>
          <InputLabel id="copa-competicion-label">Competición</InputLabel>
          <Select
            value={competicion?.id ?? ''}
            labelId="copa-competicion-label"
            label="Competición"
            onChange={e => handleCompeticionChange(Number(e.target.value))}
          >
            <MenuItem value=""><em>Seleccionar</em></MenuItem>
            {copa.competiciones.map(c => (
              <MenuItem key={c.id} value={c.id}>{c.nombre}</MenuItem>
            ))}
          </Select>
        </FormControl>

        {competicion && competicion.divisiones.length > 1 && (
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel id="copa-division-label">División</InputLabel>
            <Select
              value={division?.competicionFinalId ?? ''}
              labelId="copa-division-label"
            label="División"
              onChange={e => handleDivisionChange(Number(e.target.value))}
            >
              {competicion.divisiones.map(d => (
                <MenuItem key={d.competicionFinalId} value={d.competicionFinalId}>{d.nombre}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        {data && data.fases.length > 1 && (
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel id="copa-fase-label">Fase</InputLabel>
            <Select value={faseId} labelId="copa-fase-label"
            label="Fase" onChange={e => handleFaseChange(e.target.value)}>
              {data.fases.map(f => (
                <MenuItem key={f.id} value={f.id}>{f.nombre}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        {fase && fase.grupos.length > 1 && (
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel id="copa-grupo-label">Grupo</InputLabel>
            <Select value={grupoId} labelId="copa-grupo-label"
            label="Grupo" onChange={e => handleGrupoChange(e.target.value)}>
              {fase.grupos.map(g => (
                <MenuItem key={g.id} value={g.id}>{g.nombre}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </Box>

      {lastFetched && !loading && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Typography variant="caption" color="text.secondary">
            Actualizado: {lastFetched.toLocaleTimeString()}
            {selectedJornada ? ` · Jornada ${selectedJornada}` : ''}
          </Typography>
          <Tooltip title="Actualizar (comprueba también si hay nuevas fases)">
            <span>
              <IconButton size="small" aria-label="Actualizar" onClick={handleRefresh} disabled={loading}>
                <RefreshIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      )}

      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={32} />
        </Box>
      )}

      {error && <Typography color="error" sx={{ py: 2 }}>{error}</Typography>}

      {data && grupo && !loading && (
        <JornadaMatchList
          matches={grupo.matches}
          results={data.results}
          selectedJornada={selectedJornada}
          currentJornada="" // the API doesn't say which jornada is current; the list just opens on the first playable one
          onJornadaChange={setSelectedJornada}
          onSelectMatch={handleMatchSelect}
        />
      )}
    </>
  );
}
