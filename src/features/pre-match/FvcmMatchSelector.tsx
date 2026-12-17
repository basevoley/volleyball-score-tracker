import { useEffect, useRef, useState } from 'react';
import {
  Box,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
  ListSubheader,
  MenuItem,
  Select,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import Tooltip from '@mui/material/Tooltip';
import type { TeamCompetitionStats } from '../../types';
import { getBestBadge } from '../../shared/utils/badgeUtils';
import { fetchCompetitionData, fetchCompetitions } from '../../services/fvcm/fvcmClient';
import type { FvcmCompetition, FvcmCompetitionData, FvcmMatch } from '../../services/fvcm/types';
import { pickInitialJornada } from './jornadaSelection';

interface Props {
  onSelectMatch: (matchDetails: Record<string, unknown>) => void;
  onClose: () => void;
}

const FVCM_LOGO = 'https://fvcm.es/wp-content/uploads/logo-fvcm-png-1.png';

const EMPTY_STATS: TeamCompetitionStats = {
  ranking: 0, competitionPoints: 0, matchesPlayed: 0, totalMatchesWon: 0, won3Points: 0,
  won2Points: 0, totalMatchesLost: 0, lost1Point: 0, lost0Points: 0, totalPointsScored: 0, totalPointsReceived: 0,
};

// Ids of the two form selects can overlap, so a competition is identified by both.
const keyOf = (competition: FvcmCompetition) => `${competition.tipoCom}:${competition.id}`;

const errorMessage = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function buildMatchDetails(match: FvcmMatch, data: FvcmCompetitionData): Record<string, unknown> {
  const home = match.homeTeam.trim();
  const away = match.awayTeam.trim();
  return {
    teamA: home,
    teamB: away,
    // FVCM publishes no team logos, so the local badge library is the only source.
    teamALogo: getBestBadge(home) || '',
    teamBLogo: getBestBadge(away) || '',
    matchHeader: data.competition.name,
    extendedInfo: match.round,
    stadium: match.venue,
    competitionLogo: FVCM_LOGO,
    maxSets: 5,
    stats: {
      teamA: data.standings[home.toLowerCase()]?.stats ?? EMPTY_STATS,
      teamB: data.standings[away.toLowerCase()]?.stats ?? EMPTY_STATS,
    },
  };
}

// Round names are already complete ("Jornada 3", "SEMIFINALES … (IDA)"), unlike the bare
// numbers the shared jornadaOptionLabel expects, so only the "(actual)" marker is added.
const roundLabel = (round: string, isCurrent: boolean) => `${round}${isCurrent ? ' (actual)' : ''}`;

const matchDetailsLine = (match: FvcmMatch) =>
  [[match.date, match.time].filter(Boolean).join(' '), match.venue].filter(Boolean).join(' · ');

export default function FvcmMatchSelector({ onSelectMatch, onClose }: Props) {
  const [competitions, setCompetitions] = useState<FvcmCompetition[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedKey, setSelectedKey] = useState('');
  const [data, setData] = useState<FvcmCompetitionData | null>(null);
  const [selectedRound, setSelectedRound] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  // Bumped on every load so a slow response for a competition the operator already left
  // cannot overwrite the one they are looking at.
  const latestRequestRef = useRef(0);

  const resetResults = () => {
    setData(null);
    setSelectedRound('');
    setLastFetched(null);
    setError(null);
  };

  // `keepRound` is the round the operator was browsing: a refresh passes it so they aren't
  // yanked back to the current round; a freshly picked competition passes nothing.
  const loadCompetition = (competition: FvcmCompetition, forceRefresh = false, keepRound = '') => {
    const requestId = ++latestRequestRef.current;
    const isLatest = () => requestId === latestRequestRef.current;
    setLoading(true);
    setError(null);
    fetchCompetitionData(competition, forceRefresh)
      .then(result => {
        if (!isLatest()) return;
        const rounds = [...new Set(result.matches.map(m => m.round))];
        setData(result);
        setSelectedRound(pickInitialJornada(rounds, result.currentRound, keepRound));
        setLastFetched(new Date());
      })
      .catch(e => { if (isLatest()) setError(errorMessage(e, 'Error cargando los partidos')); })
      .finally(() => { if (isLatest()) setLoading(false); });
  };

  const handleCompetitionChange = (key: string, list: FvcmCompetition[] = competitions) => {
    setSelectedKey(key);
    resetResults();
    const competition = list.find(c => keyOf(c) === key);
    if (!competition) {
      latestRequestRef.current += 1; // abandon anything still in flight
      setLoading(false);
      return;
    }
    loadCompetition(competition);
  };

  useEffect(() => {
    fetchCompetitions()
      .then(list => {
        setCompetitions(list);
        // Nothing to choose between: go straight to the matches, as the other selectors do.
        if (list.length === 1) handleCompetitionChange(keyOf(list[0]), list);
      })
      .catch(e => setError(errorMessage(e, 'Error cargando las competiciones')))
      .finally(() => setLoadingList(false));
    // Runs once on open; handleCompetitionChange only reads state it is handed or sets it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-reads the list too, so a newly published phase (e.g. the finals) shows up without
  // closing the dialog.
  const handleRefresh = () => {
    setLoading(true);
    fetchCompetitions(true)
      .then(list => {
        setCompetitions(list);
        const current = list.find(c => keyOf(c) === selectedKey);
        if (current) {
          loadCompetition(current, true, selectedRound);
        } else {
          setSelectedKey('');
          resetResults();
          setLoading(false);
        }
      })
      .catch(e => { setError(errorMessage(e, 'Error actualizando')); setLoading(false); });
  };

  const handleMatchSelect = (match: FvcmMatch) => {
    // The list item is only disabled through CSS; a played match must never be importable.
    if (!data || match.finished) return;
    onSelectMatch(buildMatchDetails(match, data));
    onClose();
  };

  const rounds = data ? [...new Set(data.matches.map(m => m.round))] : [];
  const visibleMatches = data ? data.matches.filter(m => m.round === selectedRound) : [];

  const groups = [
    { title: 'Fases de grupos', items: competitions.filter(c => c.tipoCom === 1) },
    { title: 'Fases finales', items: competitions.filter(c => c.tipoCom === 2) },
  ].filter(group => group.items.length > 0);
  const showHeadings = groups.length > 1;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1 }}>
        FVCM
        <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
          <FormControl size="small" fullWidth disabled={loadingList}>
            <InputLabel id="fvcm-competicion-label">Competición</InputLabel>
            <Select
              labelId="fvcm-competicion-label"
              id="fvcm-competicion"
              value={selectedKey}
              label="Competición"
              onChange={e => handleCompetitionChange(String(e.target.value))}
            >
              <MenuItem value=""><em>Seleccionar</em></MenuItem>
              {groups.flatMap(group => [
                showHeadings && <ListSubheader key={group.title}>{group.title}</ListSubheader>,
                ...group.items.map(c => <MenuItem key={keyOf(c)} value={keyOf(c)}>{c.name}</MenuItem>),
              ])}
            </Select>
          </FormControl>
        </Box>

        {lastFetched && !loading && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Actualizado: {lastFetched.toLocaleTimeString()}
              {selectedRound ? ` · ${selectedRound}` : ''}
            </Typography>
            <Tooltip title="Actualizar (comprueba también si hay nuevas competiciones)">
              <span>
                <IconButton size="small" aria-label="Actualizar" onClick={handleRefresh} disabled={loading}>
                  <RefreshIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        )}

        {(loading || loadingList) && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={32} />
          </Box>
        )}

        {error && (
          <Typography color="error" sx={{ py: 2 }}>{error}</Typography>
        )}

        {!loadingList && !error && competitions.length === 0 && (
          <Typography color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            No hay competiciones disponibles
          </Typography>
        )}

        {data && !loading && rounds.length > 1 && (
          <FormControl size="small" fullWidth sx={{ mb: 2 }}>
            <InputLabel id="fvcm-jornada-label">Jornada</InputLabel>
            <Select
              labelId="fvcm-jornada-label"
              id="fvcm-jornada"
              value={selectedRound}
              label="Jornada"
              onChange={e => setSelectedRound(String(e.target.value))}
            >
              {rounds.map(round => (
                <MenuItem key={round} value={round}>{roundLabel(round, round === data.currentRound)}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        {data && !loading && visibleMatches.length > 0 && (
          <List dense disablePadding>
            {visibleMatches.map(match => {
              const details = matchDetailsLine(match);
              return (
                <ListItemButton
                  key={`${match.round}#${match.number}`}
                  onClick={() => handleMatchSelect(match)}
                  disabled={match.finished}
                  divider
                  sx={{ opacity: match.finished ? 0.5 : 1 }}
                >
                  <ListItemText
                    primary={`${match.homeTeam} vs ${match.awayTeam}`}
                    secondary={
                      match.finished
                        ? <>{details ? `${details} · ` : ''}<strong>FINALIZADO: {match.homeSets}-{match.awaySets}</strong></>
                        : details
                    }
                    primaryTypographyProps={{ fontSize: '0.875rem' }}
                    secondaryTypographyProps={{ fontSize: '0.75rem' }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        )}

        {data && !loading && visibleMatches.length === 0 && (
          <Typography color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            No hay partidos disponibles para esta jornada
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
}
