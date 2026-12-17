import { Box, Typography, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useConfig } from '../../contexts/ConfigContext';
import type { SeasonMode } from '../../types';

const OPTIONS: { value: SeasonMode; label: string }[] = [
    { value: 'auto',  label: 'Auto' },
    { value: 'on',    label: 'Activado' },
    { value: 'off',   label: 'Desactivado' },
];

/** Operator switch for the overlay's seasonal (Christmas) look. */
export const SeasonSection = () => {
    const { overlaySetup, setOverlaySetup } = useConfig();
    const mode = overlaySetup.season?.mode ?? 'auto';

    const handleChange = (_: unknown, next: SeasonMode | null) => {
        if (!next) return; // clicking the selected button would deselect it; keep one option always on
        setOverlaySetup(prev => ({ ...prev, season: { mode: next } }));
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Typography variant="body2" color="text.secondary">
                Decoración navideña del overlay. «Auto» la activa sola del 1 de diciembre al 6 de enero según la
                fecha del dispositivo que muestra el overlay; «Activado» y «Desactivado» la fuerzan.
                La página de espectadores sigue siempre la fecha.
            </Typography>
            <ToggleButtonGroup exclusive size="small" color="primary" value={mode} onChange={handleChange} aria-label="Temporada">
                {OPTIONS.map(o => (
                    <ToggleButton key={o.value} value={o.value}>{o.label}</ToggleButton>
                ))}
            </ToggleButtonGroup>
        </Box>
    );
};
