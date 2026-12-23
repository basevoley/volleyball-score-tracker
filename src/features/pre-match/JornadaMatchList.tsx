import { FormControl, InputLabel, List, ListItemButton, ListItemText, MenuItem, Select, Typography } from '@mui/material';
import type { LigaMatch, LigaMatchResult } from '../../services/ligasNacionales/types';
import { jornadaOptionLabel } from './jornadaSelection';

export function groupByJornada(matches: LigaMatch[]): Map<string, LigaMatch[]> {
  const map = new Map<string, LigaMatch[]>();
  for (const match of matches) {
    if (!map.has(match.jornadaNumero)) map.set(match.jornadaNumero, []);
    map.get(match.jornadaNumero)!.push(match);
  }
  return map;
}

interface Props {
  matches: LigaMatch[];
  results: Record<number, LigaMatchResult>;
  selectedJornada: string;
  currentJornada: string; // '' when the source doesn't say which jornada is current
  onJornadaChange: (jornada: string) => void;
  onSelectMatch: (match: LigaMatch) => void;
}

/**
 * Jornada dropdown + the match list of that jornada, shared by the Ligas Nacionales and
 * Copas de España selectors. Finished matches and matches whose teams aren't known yet
 * (`teamsPending`) are shown but can't be selected.
 */
export default function JornadaMatchList({ matches, results, selectedJornada, currentJornada, onJornadaChange, onSelectMatch }: Props) {
  const grouped = groupByJornada(matches);
  const jornadaKeys = Array.from(grouped.keys());
  const visibleMatches = selectedJornada ? (grouped.get(selectedJornada) ?? []) : [];

  return (
    <>
      {jornadaKeys.length > 1 && (
        <FormControl size="small" fullWidth sx={{ mb: 2 }}>
          <InputLabel id="jornada-label">Jornada</InputLabel>
          <Select labelId="jornada-label" value={selectedJornada} label="Jornada" onChange={e => onJornadaChange(e.target.value)}>
            {jornadaKeys.map(k => (
              <MenuItem key={k} value={k}>{jornadaOptionLabel(k, k === currentJornada)}</MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {visibleMatches.length > 0 && (
        <List dense disablePadding>
          {visibleMatches.map(match => {
            const result = results[match.id];
            const finished = result?.finished ?? false;
            const pending = match.teamsPending ?? false;
            const details = `${match.date} ${match.time} · ${match.venue}`;
            return (
              <ListItemButton
                key={match.id}
                onClick={() => onSelectMatch(match)}
                disabled={finished || pending}
                divider
                sx={{ opacity: finished || pending ? 0.5 : 1 }}
              >
                <ListItemText
                  primary={`${match.homeTeam} vs ${match.awayTeam}`}
                  secondary={
                    finished
                      ? <>{`${details} · `}<strong>FINALIZADO: {result.homeScore}-{result.awayScore}</strong></>
                      : pending
                        ? `${details} · Equipos por determinar`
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

      {(matches.length === 0 || (selectedJornada && visibleMatches.length === 0)) && (
        <Typography color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
          No hay partidos disponibles para esta jornada
        </Typography>
      )}
    </>
  );
}
