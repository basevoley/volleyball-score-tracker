import React, { useState, useEffect, useMemo } from 'react';
import type { TeamCompetitionStats } from '../../types';
import { useMatchContext } from '../../contexts/MatchContext';
import {
  Paper,
  Box,
  Button,
  ButtonGroup,
  TextField,
  Select,
  MenuItem,
  FormControl,
  Typography,
  Grid,
  InputLabel,
  Divider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Menu,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import CustomCombobox from '../../shared/components/CustomCombobox';
import { getBestBadge } from '../../shared/utils/badgeUtils';
import MatchSelector from './MatchSelector';
import FvcmMatchSelector from './FvcmMatchSelector';
import RfevbMatchSelector from './RfevbMatchSelector';
import EsvoleyMatchSelector from './EsvoleyMatchSelector';
import LigasNacionalesMatchSelector from './LigasNacionalesMatchSelector';
import { TeamColorSelector } from './TeamColorSelector';
import TeamPlayerList from './EditablePlayerList';

type ActiveSelector = 'fmv' | 'fvcm' | 'rfevb' | 'esvoley' | 'ligasNacionales' | null;

// The menu lists federations, not competition types — each entry opens that federation's own
// popup, which owns any further competition-type selection internally (FMV already does this
// with its "Tipo de competición" dropdown; the esvoley popup will grow the same kind of
// selector once there's more than one esvoley-backed competition to choose from again).
const SELECTOR_ORDER: NonNullable<ActiveSelector>[] = ['fmv', 'fvcm', 'ligasNacionales', 'rfevb', 'esvoley'];

function PreMatch() {
  const { matchDetails, setMatchDetails } = useMatchContext();
  const [teamA, setTeamA] = useState(matchDetails.teams.teamA);
  const [teamB, setTeamB] = useState(matchDetails.teams.teamB);
  const [teamALogo, setTeamALogo] = useState(matchDetails.teamLogos.teamA);
  const [teamBLogo, setTeamBLogo] = useState(matchDetails.teamLogos.teamB);
  const [teamAColor, setTeamAColor] = useState(matchDetails.teamColors.teamA);
  const [teamBColor, setTeamBColor] = useState(matchDetails.teamColors.teamB);
  const [matchHeader, setMatchHeader] = useState(matchDetails.matchHeader);
  const [stadium, setStadium] = useState(matchDetails.stadium);
  const [extendedInfo, setExtendedInfo] = useState(matchDetails.extendedInfo);
  const [competitionLogo, setCompetitionLogo] = useState(matchDetails.competitionLogo);
  const [maxSets, setMaxSets] = useState(matchDetails.maxSets);
  const [statsA, setStatsA] = useState(matchDetails.stats.teamA);
  const [statsB, setStatsB] = useState(matchDetails.stats.teamB);

  const [activeSelector, setActiveSelector] = useState<ActiveSelector>(null);
  const [lastSelector, setLastSelector] = useState<NonNullable<ActiveSelector>>('fmv');
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  const esvoleyIcon = (alt: string) => (
    <Box
      component="img"
      src="https://esvoley.es/images/logo.svg"
      alt={alt}
      sx={{ height: '20px' }}
      onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = 'none'; }}
    />
  );

  // The menu shows federation name + logo only — never the competition type. `ligasNacionales`
  // is currently esvoley's only competition-type popup, so it's what "esvoley.es" opens
  // directly; once a second one exists, both should move behind an internal type selector in
  // that popup instead of gaining their own top-level entries here.
  //
  // visible: false keeps the component/route reachable in code (they'll be needed again once
  // their season is active) while removing them from the menu the user actually sees.
  const selectorConfig: Record<NonNullable<ActiveSelector>, { label: string; icon: React.ReactNode; visible: boolean }> = {
    fmv: {
      label: 'FMV',
      icon: <Box component="img" src="fmv_icon.png" alt="FMV" sx={{ height: '20px' }} />,
      visible: true,
    },
    fvcm: {
      label: 'FVCM',
      icon: (
        <Box
          component="img"
          src="https://fvcm.es/wp-content/uploads/logo-fvcm-png-1.png"
          alt="FVCM"
          sx={{ height: '20px' }}
          onError={(e: React.SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.display = 'none'; }}
        />
      ),
      visible: true,
    },
    ligasNacionales: {
      label: 'esvoley.es',
      icon: esvoleyIcon('esvoley.es'),
      visible: true,
    },
    rfevb: {
      label: 'Campeonatos de España',
      icon: esvoleyIcon('RFEVB'),
      visible: false, // out of season — revisit once Copa de España import is planned
    },
    esvoley: {
      label: 'Liga Nacional 2ª División',
      icon: esvoleyIcon('Esvoley'),
      visible: false, // superseded by Ligas Nacionales; ascenso/playoff data may resurface there as a new fase
    },
  };

  const visibleSelectors = SELECTOR_ORDER.filter(key => selectorConfig[key].visible);

  useEffect(() => {
    setMatchDetails(prevDetails => {
      // Return the same reference when nothing changed — React bails out and no
      // downstream effects (including socket broadcast) will fire.
      if (
        prevDetails.teams.teamA === teamA &&
        prevDetails.teams.teamB === teamB &&
        prevDetails.teamLogos.teamA === teamALogo &&
        prevDetails.teamLogos.teamB === teamBLogo &&
        prevDetails.teamColors.teamA === teamAColor &&
        prevDetails.teamColors.teamB === teamBColor &&
        prevDetails.matchHeader === matchHeader &&
        prevDetails.stadium === stadium &&
        prevDetails.extendedInfo === extendedInfo &&
        prevDetails.competitionLogo === competitionLogo &&
        prevDetails.maxSets === maxSets &&
        prevDetails.stats.teamA === statsA &&
        prevDetails.stats.teamB === statsB
      ) return prevDetails;

      return {
        ...prevDetails,
        teams: { teamA, teamB },
        teamLogos: { teamA: teamALogo, teamB: teamBLogo },
        teamColors: { teamA: teamAColor, teamB: teamBColor },
        matchHeader,
        stadium,
        extendedInfo,
        competitionLogo,
        maxSets,
        stats: { teamA: statsA, teamB: statsB },
      };
    });

  // setMatchDetails is a useState setter — stable by spec, excluded from deps to avoid render loops
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamA, teamB, teamALogo, teamBLogo, teamAColor, teamBColor,
    matchHeader, stadium, extendedInfo, competitionLogo,
    maxSets, statsA, statsB]);



  const handleStatChange = (team: 'A' | 'B', stat: keyof TeamCompetitionStats, value: string) => {
    const intValue = parseInt(value, 10);
    if (team === 'A') {
      setStatsA(prevStats => ({
        ...prevStats,
        [stat]: isNaN(intValue) ? 0 : intValue,
      }));
    } else {
      setStatsB(prevStats => ({
        ...prevStats,
        [stat]: isNaN(intValue) ? 0 : intValue,
      }));
    }
  };

  const handleSelectMatch = (selectedMatchDetails: Record<string, unknown>) => {
    setMatchHeader(selectedMatchDetails.matchHeader as string);
    setStadium(selectedMatchDetails.stadium as string);
    setExtendedInfo(selectedMatchDetails.extendedInfo as string);
    setCompetitionLogo(selectedMatchDetails.competitionLogo as string);
    setTeamA(selectedMatchDetails.teamA as string);
    setTeamB(selectedMatchDetails.teamB as string);
    setTeamALogo(selectedMatchDetails.teamALogo as string);
    setTeamBLogo(selectedMatchDetails.teamBLogo as string);
    setMaxSets(selectedMatchDetails.maxSets as number);
    const stats = selectedMatchDetails.stats as Record<string, unknown>;
    setStatsA(stats.teamA as TeamCompetitionStats);
    setStatsB(stats.teamB as TeamCompetitionStats);
    setActiveSelector(null);
  };

  const statFields: { label: string; key: keyof TeamCompetitionStats }[] = [
    { label: 'Posición', key: 'ranking' },
    { label: 'Puntos', key: 'competitionPoints' },
    { label: 'Partidos Jugados', key: 'matchesPlayed' },
    { label: 'Total Ganados', key: 'totalMatchesWon' },
    { label: 'Ganados 3 Puntos', key: 'won3Points' },
    { label: 'Ganados 2 Puntos', key: 'won2Points' },
    { label: 'Total Perdidos', key: 'totalMatchesLost' },
    { label: 'Perdidos 1 Puntos', key: 'lost1Point' },
    { label: 'Perdidos 0 Puntos', key: 'lost0Points' },
    { label: 'Total Puntos Anotados', key: 'totalPointsScored' },
    { label: 'Total Puntos Recibidos', key: 'totalPointsReceived' },
  ];

  const badgeA = useMemo(() => getBestBadge(teamA) ?? undefined, [teamA]);
  const badgeB = useMemo(() => getBestBadge(teamB) ?? undefined, [teamB]);

  const hasStats = [...Object.values(statsA), ...Object.values(statsB)].some(val => Number(val) > 0);
  const hasPlayers = (matchDetails.players.teamA?.length > 0) || (matchDetails.players.teamB?.length > 0);

  const renderStatInputs = (statsA: TeamCompetitionStats, statsB: TeamCompetitionStats) => (
    <Box sx={{ width: '100%', mt: 2 }}>
      <Grid container spacing={1}>
        {/* Header Row */}
        <Grid size={4}>
          <Typography variant="subtitle2" align="center" fontWeight="bold">
            {teamA}
          </Typography>
        </Grid>
        <Grid size={4}>
          <Typography variant="subtitle2" align="center" fontWeight="bold">
            -
          </Typography>
        </Grid>
        <Grid size={4}>
          <Typography variant="subtitle2" align="center" fontWeight="bold">
            {teamB}
          </Typography>
        </Grid>

        {/* Stat Rows */}
        {statFields.map(stat => (
          <React.Fragment key={stat.key}>
            <Grid size={4}>
              <TextField
                type="number"
                size="small"
                fullWidth
                value={statsA[stat.key]}
                onChange={(e) => handleStatChange('A', stat.key, e.target.value)}
                sx={{
                  '& .MuiInputBase-root': {
                    height: '36px'
                  },
                  '& .MuiInputBase-input': {
                    textAlign: 'center',
                    fontSize: '0.875rem',
                    padding: '6px 8px'
                  }
                }}
              />
            </Grid>
            <Grid size={4}>
              <Typography
                variant="body2"
                align="center"
                sx={{
                  fontSize: '0.9rem',
                  // lineHeight: '36px'
                }}
              >
                {stat.label}
              </Typography>
            </Grid>
            <Grid size={4}>
              <TextField
                type="number"
                size="small"
                fullWidth
                value={statsB[stat.key]}
                onChange={(e) => handleStatChange('B', stat.key, e.target.value)}
                sx={{
                  '& .MuiInputBase-root': {
                    height: '36px'
                  },
                  '& .MuiInputBase-input': {
                    textAlign: 'center',
                    fontSize: '0.875rem',
                    padding: '6px 8px'
                  }
                }}
              />
            </Grid>
          </React.Fragment>
        ))}
      </Grid>
    </Box>
  );



  return (
    <Box sx={{ width: '100%', p: { xs: 1, sm: 2 }, boxSizing: 'border-box' }}>
      <Paper
        elevation={3}
        sx={{
          width: '100%',
          maxWidth: '800px',
          margin: '0 auto',
          p: { xs: 2, sm: 4 },
          boxSizing: 'border-box',
          borderRadius: 2
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 4 }}>
          <ButtonGroup variant="contained">
            <Button
              onClick={() => setActiveSelector(lastSelector)}
              sx={{ gap: '6px' }}
            >
              <Box component="span" sx={{ opacity: 0.7, fontWeight: 400 }}>
                Importar desde
              </Box>
              <Box component="span" sx={{ opacity: 0.4 }}>·</Box>
              <Box component="span" sx={{ fontWeight: 600 }}>
                {selectorConfig[lastSelector].label}
              </Box>
              {selectorConfig[lastSelector].icon}
            </Button>
            <Button
              size="small"
              onClick={(e) => setMenuAnchor(e.currentTarget)}
              aria-haspopup="true"
            >
              <ArrowDropDownIcon />
            </Button>
          </ButtonGroup>
          <Menu
            anchorEl={menuAnchor}
            open={Boolean(menuAnchor)}
            onClose={() => setMenuAnchor(null)}
          >
            {visibleSelectors.map(key => (
              <MenuItem
                key={key}
                selected={key === lastSelector}
                onClick={() => { setLastSelector(key); setActiveSelector(key); setMenuAnchor(null); }}
                sx={{ gap: 1 }}
              >
                {selectorConfig[key].label}
                {selectorConfig[key].icon}
              </MenuItem>
            ))}
          </Menu>
        </Box>

        {activeSelector === 'fmv' && (
          <MatchSelector
            onSelectMatch={handleSelectMatch}
            onClose={() => setActiveSelector(null)}
          />
        )}

        {activeSelector === 'fvcm' && (
          <FvcmMatchSelector
            onSelectMatch={handleSelectMatch}
            onClose={() => setActiveSelector(null)}
          />
        )}

        {activeSelector === 'rfevb' && (
          <RfevbMatchSelector
            onSelectMatch={handleSelectMatch}
            onClose={() => setActiveSelector(null)}
          />
        )}

        {activeSelector === 'esvoley' && (
          <EsvoleyMatchSelector
            onSelectMatch={handleSelectMatch}
            onClose={() => setActiveSelector(null)}
          />
        )}

        {activeSelector === 'ligasNacionales' && (
          <LigasNacionalesMatchSelector
            onSelectMatch={handleSelectMatch}
            onClose={() => setActiveSelector(null)}
          />
        )}

        <TextField
          fullWidth
          size='small'
          label="Cabecera de presentación del partido"
          placeholder="Cabecera de presentación del partido"
          value={matchHeader}
          onChange={(e) => setMatchHeader(e.target.value)}
          sx={{ margin: '10px 0' }}
        />

        <TextField
          fullWidth
          size='small'
          label="Información secundaria"
          placeholder="Información secundaria"
          value={extendedInfo}
          onChange={(e) => setExtendedInfo(e.target.value)}
          sx={{ margin: '10px 0' }}
        />

        <TextField
          fullWidth
          size='small'
          label="Pabellón de juego"
          placeholder="Pabellón de juego"
          value={stadium}
          onChange={(e) => setStadium(e.target.value)}
          sx={{ margin: '10px 0' }}
        />

        <FormControl fullWidth sx={{ margin: '10px 0' }} size='small'>
          <InputLabel>Número de Sets</InputLabel>
          <Select
            value={maxSets}
            label="Número de Sets"
            size='small'
            onChange={(e) => {
              setMaxSets(Number(e.target.value));
            }}
          >
            <MenuItem value={3}>3 Sets</MenuItem>
            <MenuItem value={5}>5 Sets</MenuItem>
          </Select>
        </FormControl>

        <Box
          sx={{
            display: 'flex',
            width: '100%',
            gap: '5px',
            alignItems: 'center'
          }}
        >
          <TextField
            fullWidth
            size='small'
            label="Logo de la Competicion"
            placeholder="Logo de la Competicion"
            value={competitionLogo}
            onChange={(e) => setCompetitionLogo(e.target.value)}
          />
          <Box
            component="img"
            src={competitionLogo}
            alt="Competition Logo"
            sx={{ width: '100px', height: '100px', objectFit: 'contain' }}
          />
        </Box>
        <Divider sx={{ mt: 1 }} />
        <Box sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          flexWrap: 'wrap'
        }}>
          <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>
            Equipo Local (Equipo A)
          </Typography>
        </Box>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            width: '100%',
            gap: '5px'
          }}
        >
          <TextField
            fullWidth
            size='small'
            label="Nombre del Equipo A"
            placeholder="Nombre del Equipo A"
            value={teamA}
            onChange={(e) => setTeamA(e.target.value)}
          />
          <TeamColorSelector color={teamAColor} onColorChange={setTeamAColor} />
        </Box>

        <Box sx={{ width: '100%', mt: 1 }}>
          <CustomCombobox
            label="URL del escudo del Equipo A"
            placeholderText="URL del escudo del Equipo A"
            inputValue={teamALogo}
            onInputChange={setTeamALogo}
            fallbackUrl={badgeA}
          />
        </Box>
        <Divider sx={{ mt: 1 }} />
        <Box sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 2,
          flexWrap: 'wrap'
        }}>
          <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>
            Equipo Visitante (Equipo B)
          </Typography>
        </Box>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            width: '100%',
            gap: '5px'
          }}
        >
          <TextField
            fullWidth
            size='small'
            label="Nombre del Equipo B"
            placeholder="Nombre del Equipo B"
            value={teamB}
            onChange={(e) => setTeamB(e.target.value)}
          />
          <TeamColorSelector color={teamBColor} onColorChange={setTeamBColor} />
        </Box>

        <Box sx={{ width: '100%', mt: 1 }}>
          <CustomCombobox label={"URL del escudo del Equipo B"} placeholderText={"URL del escudo del Equipo B"} inputValue={teamBLogo} onInputChange={setTeamBLogo} fallbackUrl={badgeB} />
        </Box>

        <Accordion defaultExpanded={hasStats} sx={{ mt: 1, mb: 0, boxShadow: 'none', border: '1px solid #e0e0e0' }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="h6" >Comparativa de Equipos</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box sx={{ width: '100%', mt: 1 }}>

              {renderStatInputs(statsA, statsB)}
            </Box>

          </AccordionDetails>
        </Accordion>

        <Accordion defaultExpanded={hasPlayers} sx={{ boxShadow: 'none', border: '1px solid #e0e0e0' }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="h6">Jugadores</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box sx={{ width: '100%', mt: 1 }}>
              <Typography variant="subtitle2" fontWeight="bold">
                {teamA}
              </Typography>
              <TeamPlayerList teamId="teamA" matchDetails={matchDetails} setMatchDetails={setMatchDetails} />
              <Typography variant="subtitle2" fontWeight="bold">
                {teamB}
              </Typography>
              <TeamPlayerList teamId="teamB" matchDetails={matchDetails} setMatchDetails={setMatchDetails} />
            </Box>
          </AccordionDetails>
        </Accordion>
      </Paper>
    </Box>
  );
}

export default PreMatch;