import React, { useState } from 'react';
import { Box, Button, Typography, Select, MenuItem, Avatar, Card, CardContent, IconButton, Tooltip, CardActions, Badge, ButtonGroup } from '@mui/material';
import { getContrastColor, isTooSimilar } from '../../shared/utils/colorUtils';
import { Add, Remove, TimerOutlined, SwapHoriz, Flag } from '@mui/icons-material';
import ConfirmationDialog from '../../shared/components/ConfirmationDialog';
import type { TeamKey, MatchDetails } from '../../types';
import type { useMatchManager } from '../../hooks/useMatchManager';
import { POINT_COLOR, POINT_COLOR_HOVER } from './pointColors';
import { MAX_TIMEOUTS_PER_SET, MAX_SUBSTITUTIONS_PER_SET } from '../../domain/match/constants';

type MatchManager = ReturnType<typeof useMatchManager>;

interface Props {
  matchDetails: MatchDetails;
  matchManager: MatchManager;
  noStats?: boolean;
}

function ScoreBoard({
  matchDetails,
  matchManager,
  noStats = false,
}: Props) {

  const { teams, teamLogos, teamColors, maxSets } = matchDetails;

  const {
    match,
    rally,
    handleAction,
    callTimeout,
    callSubstitution,
    adjustScore,
    scorePoint,
    updateSetsWon,
    willRallyEndSet
  } = matchManager;

  const {
    scores,
    setsWon,
    currentServer,
    matchPhase,
    timeouts,
    substitutions,
  } = match;

  const isInProgress = matchPhase === 'in-progress';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleSetsWonChange = (team: TeamKey, event: any) => {
    const newSetsWon = parseInt(String(event.target.value), 10);
    updateSetsWon(team, newSetsWon);
  };

  const renderSetsWonOptions = () => {
    const maxValue = maxSets / 2;
    const options = [];
    for (let i = 0; i <= maxValue; i++) {
      options.push(<MenuItem key={i} value={i} dense>{i}</MenuItem>);
    }
    return options;
  };

  const getServingBorder = (isServing: boolean, color: string) => {
    const green = "#32CD32";
    if (isServing) {
      if (isTooSimilar(green, color)) {
        return `3px solid color-mix(in srgb, ${green}, yellow 50%)`;
      }
      return `3px solid ${green}`;
    }
    return `3px solid transparent`;
  };

  const getPossessionIndicatorBorder = (bgColor: string) => {
    const gold = "#FFD700";
    if (isTooSimilar(bgColor, gold)) {
      return '1px solid #ccc';
    }
    return 'none';
  };

  const getAdjustButtonBorder = (bgColor: string) => {
    const color = "#4CAF50";
    if (isTooSimilar(bgColor, color)) {
      return '1px solid #ffff';
    }
    return 'none';
  };

  // `manual` = "+" correction (adjust entry); otherwise a no-stats "Punto"/"Falta" (point entry)
  interface PendingPoint { winner: TeamKey; faultingTeam: TeamKey | null; manual: boolean; }
  const [confirmSetOpen, setConfirmSetOpen] = useState(false);
  const [pendingPoint, setPendingPoint] = useState<PendingPoint | null>(null);

  const commitPoint = ({ winner, faultingTeam, manual }: PendingPoint) => {
    if (noStats && !manual) scorePoint(winner, faultingTeam);
    else adjustScore(winner, 1);
  };

  // The only confirmation is for a point that ends the set
  const requestPoint = (winner: TeamKey, faultingTeam: TeamKey | null = null, manual = false) => {
    const point = { winner, faultingTeam, manual };
    if (willRallyEndSet(winner)) {
      setPendingPoint(point);
      setConfirmSetOpen(true);
    } else {
      commitPoint(point);
    }
  }

  const performPointSetEnd = () => {
    if (pendingPoint) commitPoint(pendingPoint);
    setConfirmSetOpen(false);
  }

  const handleFault = (faultingTeam: TeamKey) => {
    if (noStats) requestPoint(faultingTeam === 'teamA' ? 'teamB' : 'teamA', faultingTeam);
    else handleAction?.('fault', faultingTeam);
  };

  const adjustButtonSx = (color: string) => ({
    margin: '2px',
    padding: '5px 10px',
    minWidth: 'auto',
    backgroundColor: '#4CAF50',
    color: 'white',
    border: getAdjustButtonBorder(color),
    '&:hover': {
      backgroundColor: '#45a049'
    },
    '&:disabled': {
      opacity: 0.6,
      backgroundColor: '#ccc'
    }
  });

  const renderMinusButton = (teamKey: TeamKey) => (
    <Button
      size="small"
      disabled={!isInProgress}
      onClick={() => adjustScore(teamKey, -1)}
      sx={adjustButtonSx(teamColors[teamKey])}
    >
      <Remove />
    </Button>
  );

  // "+"/"−" manual corrections beside the score (both modes)
  const renderAdjustControls = (teamKey: TeamKey) => {
    return (
      <ButtonGroup orientation="vertical" variant="outlined">
        <Button
          size="small"
          disabled={!isInProgress}
          onClick={() => requestPoint(teamKey, null, true)}
          sx={adjustButtonSx(teamColors[teamKey])}
        >
          <Add />
        </Button>
        {renderMinusButton(teamKey)}
      </ButtonGroup>
    );
  };

  // No-stats mode: own row under the score so a two-digit score never competes with it for width
  const renderPointControls = (teamKey: TeamKey) => {
    if (!noStats) return null;
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mt: 1 }}>
        <Button
          variant="contained"
          disabled={!isInProgress}
          onClick={() => requestPoint(teamKey)}
          sx={{
            width: 84,
            height: 84,
            minWidth: 0,
            p: 0,
            borderRadius: '50%',
            margin: '2px',
            fontWeight: 'bold',
            backgroundColor: POINT_COLOR,
            color: 'white',
            '&:hover': { backgroundColor: POINT_COLOR_HOVER },
            '&:disabled': { opacity: 0.6, backgroundColor: '#ccc' }
          }}
        >
          Punto
        </Button>
      </Box>
    );
  };


  interface PendingAction { type: 'timeout' | 'substitution'; teamKey: TeamKey; }
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const requestConfirm = (type: 'timeout' | 'substitution', teamKey: TeamKey) => {
    setPendingAction({ type, teamKey });
    setConfirmOpen(true);
  };

  const handleConfirm = () => {
    if (!pendingAction) return;
    if (pendingAction.type === 'timeout') {
      callTimeout(pendingAction.teamKey);
    } else if (pendingAction.type === 'substitution') {
      callSubstitution(pendingAction.teamKey);
    }
    setConfirmOpen(false);
  };

  const renderTeamScore = (teamKey: TeamKey) => {
    const color = teamColors[teamKey];
    const isPossession = rally.possession === teamKey;
    const isServing = currentServer === teamKey;
    const contrastColor = getContrastColor(color);
    const timeoutsUsed = timeouts?.[teamKey] || 0;
    const substitutionsUsed = substitutions?.[teamKey] || 0;

    return (
      <Card
        elevation={3}
        sx={{
          flex: 1,
          height: '100%', // Fuerza a ocupar el alto del contenedor flex padre  
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          border: getServingBorder(isServing, color),
          borderRadius: 2,
          ...(!isInProgress && {
            '&::after': {
              content: '""',
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.1)'
            }
          })
        }}
      >
        <CardContent sx={{
          flexGrow: 1,
          padding: '8px !important',
          backgroundColor: color,
          color: contrastColor,
        }}>
          {/* Team Info */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mb: 2,
              mt: 1
            }}
          >
            <Avatar
              src={teamLogos[teamKey]}
              alt={`${teams[teamKey]} logo`}
              sx={{
                width: 40,
                height: 40,
                mr: 1
              }}
            />
            <Typography fontWeight="bold" noWrap>
              {teams[teamKey]}
            </Typography>
          </Box>

          {/* Score and Controls */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              // mb: 2
            }}
          >
            {teamKey === 'teamA' ? (
              <>
                {renderAdjustControls(teamKey)}
                {/* Score */}
                <Typography
                  variant="h1"
                  sx={{
                    fontSize: '3em',
                    margin: '0 10px',
                    fontWeight: 'bold'
                  }}
                >
                  {scores[teamKey]}
                </Typography>

                {/* Sets Won */}
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center'
                  }}
                >
                  <Typography variant="caption" sx={{ fontSize: '0.75rem' }}>
                    Sets:
                  </Typography>
                  <Select
                    size="small"
                    disabled={!isInProgress}
                    value={setsWon[teamKey]}
                    onChange={(event) => handleSetsWonChange(teamKey, event)}
                    sx={{
                      marginTop: '5px',
                      width: 'fit-content',
                      color: contrastColor,
                      '& .MuiSelect-select': {
                        padding: '5px'
                      },
                      '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: contrastColor
                      },
                      '& .MuiSvgIcon-root': {
                        color: contrastColor
                      }
                    }}
                  >
                    {renderSetsWonOptions()}
                  </Select>
                  {/* <Typography fontWeight="bold">
                    {setsWon[teamKey]}
                  </Typography> */}
                </Box>
              </>
            ) : (
              <>
                {/* Sets Won */}
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center'
                  }}
                >
                  <Typography variant="caption" sx={{ fontSize: '0.75rem' }}>
                    Sets:
                  </Typography>
                  <Select
                    size="small"
                    disabled={!isInProgress}
                    value={setsWon[teamKey]}
                    onChange={(event) => handleSetsWonChange(teamKey, event)}
                    sx={{
                      marginTop: '5px',
                      width: 'fit-content',
                      color: contrastColor,
                      '& .MuiSelect-select': {
                        padding: '5px'
                      },
                      '& .MuiOutlinedInput-notchedOutline': {
                        borderColor: contrastColor
                      },
                      '& .MuiSvgIcon-root': {
                        color: contrastColor
                      }
                    }}
                  >
                    {renderSetsWonOptions()}
                  </Select>
                  {/* <Typography fontWeight="bold">
                    {setsWon[teamKey]}
                  </Typography> */}
                </Box>

                {/* Score */}
                <Typography
                  variant="h1"
                  sx={{
                    fontSize: '3em',
                    margin: '0 10px',
                    fontWeight: 'bold'
                  }}
                >
                  {scores[teamKey]}
                </Typography>

                {renderAdjustControls(teamKey)}
              </>
            )}
          </Box>
          {renderPointControls(teamKey)}
        </CardContent>
        <CardActions sx={{ pt: 2, justifyContent: 'space-evenly' }}>
          <Tooltip title={`Tiempo Muerto (${timeoutsUsed}/${MAX_TIMEOUTS_PER_SET})`}>
            <span>
              <Badge badgeContent={`${timeoutsUsed}/${MAX_TIMEOUTS_PER_SET}`} invisible={!isInProgress} color={(timeoutsUsed >= MAX_TIMEOUTS_PER_SET) ? 'error' : 'primary'}>
                <IconButton
                  onClick={() => requestConfirm('timeout', teamKey)}
                  disabled={!isInProgress || timeoutsUsed >= MAX_TIMEOUTS_PER_SET || rally.stage !== 'start'}
                  sx={{
                    backgroundColor: 'rgba(255, 152, 0, 0.9)',
                    // color: 'rgba(255, 152, 0, 0.9)',
                    color: 'white',
                    '&:hover': {
                      backgroundColor: 'rgba(255, 152, 0, 1)'
                      // color: 'rgba(255, 152, 0, 1)'
                    },
                    '&:disabled': {
                      // color: 'rgba(0, 0, 0, 0.12)',
                      backgroundColor: 'rgba(0, 0, 0, 0.12)',
                      color: 'rgba(0, 0, 0, 0.26)'
                    }
                  }}
                >

                  <TimerOutlined />
                </IconButton>
              </Badge>
            </span>
          </Tooltip>

          <Tooltip title={`Cambio (${substitutionsUsed}/${MAX_SUBSTITUTIONS_PER_SET})`}>
            <span>
              <Badge badgeContent={`${substitutionsUsed}/${MAX_SUBSTITUTIONS_PER_SET}`} invisible={!isInProgress} color={(substitutionsUsed >= MAX_SUBSTITUTIONS_PER_SET) ? 'error' : 'primary'}>
                <IconButton
                  onClick={() => requestConfirm('substitution', teamKey)}
                  disabled={!isInProgress || substitutionsUsed >= MAX_SUBSTITUTIONS_PER_SET || rally.stage !== 'start'}
                  sx={{
                    backgroundColor: 'rgba(76, 175, 80, 0.9)',
                    color: 'white',
                    '&:hover': {
                      backgroundColor: 'rgba(76, 175, 80, 1)'
                    },
                    '&:disabled': {
                      // color: 'rgba(0, 0, 0, 0.12)',
                      backgroundColor: 'rgba(0, 0, 0, 0.12)',
                      color: 'rgba(0, 0, 0, 0.26)'
                    }
                  }}
                >

                  <SwapHoriz />
                </IconButton>
              </Badge>
            </span>
          </Tooltip>

          <Tooltip title={'Falta'}>
            <span>
              <IconButton
                onClick={() => handleFault(teamKey)}
                disabled={!isInProgress}
                sx={{
                  backgroundColor: 'rgba(255, 69, 0, 0.9)',
                  color: 'white',
                  '&:hover': {
                    backgroundColor: 'rgba(223, 59, 0, 1)'
                  },
                  '&:disabled': {
                    // color: 'rgba(0, 0, 0, 0.12)',
                    backgroundColor: 'rgba(0, 0, 0, 0.12)',
                    color: 'rgba(0, 0, 0, 0.26)'
                  }
                }}
              >

                <Flag />
              </IconButton>
            </span>
          </Tooltip>
        </CardActions>

        {/* possession Indicator */}
        {isPossession && (
          <Box
            component="img"
            src="voleibol.png"
            alt="volleyball icon"
            sx={{
              position: 'absolute',
              top: '5px',
              right: '5px',
              width: '20px',
              height: '20px',
              backgroundColor: '#FFFF', //'#FFD700',
              borderRadius: '50%',
              border: getPossessionIndicatorBorder(color)
            }}

          />
        )}

        <ConfirmationDialog
          open={confirmSetOpen}
          message={<Typography align='center'>¿Asignar el set para <br /><b>{pendingPoint ? teams[pendingPoint.winner] : ''}</b>?</Typography>}
          onConfirm={performPointSetEnd}
          onCancel={() => setConfirmSetOpen(false)}
        />
        <ConfirmationDialog
          open={confirmOpen}
          message={<Typography align='center'>¿Solicitar un <b>{pendingAction?.type === 'timeout' ? 'Tiempo Muerto' : 'Cambio'}</b> para <br /><b>{pendingAction?.teamKey ? teams[pendingAction.teamKey] : ''}</b>?</Typography>}
          onConfirm={handleConfirm}
          onCancel={() => setConfirmOpen(false)}
        />

      </Card>
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }} >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: 1 }} >
        {renderTeamScore('teamA')}
        {renderTeamScore('teamB')}
      </Box >
    </Box >
  );
};

export default ScoreBoard;