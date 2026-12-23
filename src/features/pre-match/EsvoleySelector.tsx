import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { fetchCopas } from '../../services/copasEspana/copasClient';
import type { Copa } from '../../services/copasEspana/types';
import LigasNacionalesMatchSelector from './LigasNacionalesMatchSelector';
import CopasEspanaMatchSelector from './CopasEspanaMatchSelector';

interface Props {
  onSelectMatch: (matchDetails: Record<string, unknown>) => void;
  onClose: () => void;
}

const LIGAS = 'ligas';
const copaKey = (copa: Copa) => `copa:${copa.id}`;

/**
 * The esvoley.es popup: a "Tipo de competición" dropdown (Ligas Nacionales, or one entry per
 * Copa de España) that decides which importer fills the rest of the dialog.
 */
export default function EsvoleySelector({ onSelectMatch, onClose }: Props) {
  const [tipo, setTipo] = useState(LIGAS);
  const [copas, setCopas] = useState<Copa[]>([]);
  const [copasError, setCopasError] = useState<string | null>(null);

  // Best-effort: if the cups can't be loaded Ligas Nacionales must keep working.
  useEffect(() => {
    fetchCopas()
      .then(setCopas)
      .catch(e => setCopasError(e instanceof Error ? e.message : 'No se pudieron cargar las copas'));
  }, []);

  const selectedCopa = copas.find(c => copaKey(c) === tipo);

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pr: 1 }}>
        esvoley.es
        <IconButton onClick={onClose} size="small"><CloseIcon /></IconButton>
      </DialogTitle>

      <DialogContent dividers>
        <FormControl size="small" fullWidth sx={{ mb: 2 }}>
          <InputLabel id="esvoley-tipo-label">Tipo de competición</InputLabel>
          <Select labelId="esvoley-tipo-label" value={tipo} label="Tipo de competición" onChange={e => setTipo(e.target.value)}>
            <MenuItem value={LIGAS}>Ligas Nacionales</MenuItem>
            {copas.map(c => (
              <MenuItem key={c.id} value={copaKey(c)}>{c.nombre}</MenuItem>
            ))}
          </Select>
        </FormControl>

        {copasError && (
          <Typography variant="caption" color="error" sx={{ display: 'block', mb: 1 }}>
            Copas de España no disponibles: {copasError}
          </Typography>
        )}

        {/* key: switching type or copa must start from a clean cascade, never reuse stale state */}
        {selectedCopa
          ? <CopasEspanaMatchSelector key={tipo} copa={selectedCopa} onSelectMatch={onSelectMatch} onClose={onClose} />
          : <LigasNacionalesMatchSelector key={LIGAS} onSelectMatch={onSelectMatch} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
