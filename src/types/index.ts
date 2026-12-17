// ── Core domain primitives ──────────────────────────────────────────────────

export type TeamKey = 'teamA' | 'teamB';
export type TeamRecord<T> = { teamA: T; teamB: T };

// ── Statistics ───────────────────────────────────────────────────────────────

/** Raw match statistics for a single team — stored in MatchData, no computed fields. */
export interface RawTeamStats {
  serve: number;
  ace: number;
  serveError: number;
  reception: number;
  receptionError: number;
  dig: number;
  digError: number;
  attack: number;
  attackPoint: number;
  attackError: number;
  block: number;
  blockPoint: number;
  blockOut: number;
  fault: number;
}

/** Display/overlay stats — RawTeamStats plus computed effectiveness fields. Produced by computeEffectiveness(). */
export interface ComputedTeamStats extends RawTeamStats {
  selfErrors: number;
  serviceEffectiveness: string;
  receptionEffectiveness: string;
  attackEffectiveness: string;
  defenseEffectiveness: string;
}

/** Raw per-rally stats (no computed effectiveness fields). */
export interface RallyTeamStats {
  serve: number;
  ace: number;
  serveError: number;
  reception: number;
  receptionError: number;
  dig: number;
  digError: number;
  attack: number;
  attackPoint: number;
  attackError: number;
  block: number;
  blockPoint: number;
  blockOut: number;
  fault: number;
}

// ── Match data ───────────────────────────────────────────────────────────────

export interface MatchScores {
  teamA: number;
  teamB: number;
}

export type MatchPhase = 'pre-match' | 'in-progress' | 'between-sets' | 'ended';

export type MatchDomainEvent =
  | { type: 'MatchStarted' }
  | { type: 'MatchReset' }
  | { type: 'ServerSet'; server: TeamKey }
  | { type: 'RallyEnded'; winner: TeamKey; faultingTeam: TeamKey | null }
  | { type: 'RallyDiscarded' }
  | { type: 'TimeoutCalled'; team: TeamKey }
  | { type: 'SubstitutionCalled'; team: TeamKey }
  | { type: 'SetEnded' }
  | { type: 'MatchEnded'; winner: TeamKey }
  | { type: 'ScoreAdjusted' }
  | { type: 'HistoryUndone' };

interface BaseHistoryEntry {
  timestamp: number;
  scores: MatchScores;
  setNumber: number;
}

export interface RallyHistoryEntry extends BaseHistoryEntry {
  entryType: 'rally';
  server: TeamKey;
  faultingTeam: TeamKey | null;
  prevServer: TeamKey | null;
  rallySnapshot: RallySnapshot;
  statsUpdate: TeamRecord<RallyTeamStats>;
}

/** A point registered directly (no-stats mode): no rally, no stats. `team` is the scorer. */
export interface PointHistoryEntry extends BaseHistoryEntry {
  entryType: 'point';
  team: TeamKey;
  faultingTeam: TeamKey | null;
  prevServer: TeamKey | null;
}

export interface TimeoutHistoryEntry extends BaseHistoryEntry {
  entryType: 'timeout';
  team: TeamKey;
}

export interface SubstitutionHistoryEntry extends BaseHistoryEntry {
  entryType: 'substitution';
  team: TeamKey;
}

export interface AdjustHistoryEntry extends BaseHistoryEntry {
  entryType: 'adjust';
  team: TeamKey;
  delta: number;
  prevServer: TeamKey | null;
}

export interface SetEndHistoryEntry extends BaseHistoryEntry {
  entryType: 'set-end';
  prevScores: MatchScores;
  prevSetsWon: MatchScores;
  prevSetStats: TeamRecord<RawTeamStats>;
  prevServer: TeamKey | null;
  prevTimeouts: MatchScores;
  prevSubstitutions: MatchScores;
}

export interface SetsWonAdjustHistoryEntry extends BaseHistoryEntry {
  entryType: 'sets-won-adjust';
  team: TeamKey;
  prevSetsWon: number;
  newSetsWon: number;
}

export type HistoryEntry =
  | RallyHistoryEntry
  | PointHistoryEntry
  | TimeoutHistoryEntry
  | SubstitutionHistoryEntry
  | AdjustHistoryEntry
  | SetEndHistoryEntry
  | SetsWonAdjustHistoryEntry;

export interface SetStats {
  setNumber: number;
  scores: MatchScores;
  statistics: TeamRecord<RawTeamStats>;
}

export interface MatchData {
  scores: MatchScores;
  setsWon: MatchScores;
  currentServer: TeamKey | null;
  matchPhase: MatchPhase;
  timeouts: MatchScores;
  substitutions: MatchScores;
  statistics: TeamRecord<RawTeamStats>;
  currentSetStats: TeamRecord<RawTeamStats>;
  history: HistoryEntry[];
  setStats: SetStats[];
  winner: TeamKey | null;
}

// ── Match details (pre-match setup) ─────────────────────────────────────────

export interface Player {
  id?: number;
  number: number;
  name: string;
  roles: string[];
}

export interface TeamCompetitionStats {
  ranking: number;
  competitionPoints: number;
  matchesPlayed: number;
  totalMatchesWon: number;
  won3Points: number;
  won2Points: number;
  totalMatchesLost: number;
  lost1Point: number;
  lost0Points: number;
  totalPointsScored: number;
  totalPointsReceived: number;
}

export interface MatchDetails {
  teams: TeamRecord<string>;
  teamLogos: TeamRecord<string>;
  teamColors: TeamRecord<string>;
  matchHeader: string;
  extendedInfo: string;
  stadium: string;
  competitionLogo: string;
  maxSets: number;
  stats: TeamRecord<TeamCompetitionStats>;
  players: TeamRecord<Player[]>;
}

// ── Overlay config ───────────────────────────────────────────────────────────

export interface SocialChannel {
  network: string;
  handle: string;
  icon: string;
}

// RuntimeConfig — live operator toggles, sent via updateConfig on every change.
export interface RuntimeConfig {
  scoreboard: { enabled: boolean; type: string; position: string; showHistory: boolean };
  matchup: { enabled: boolean };
  lowerThird: { enabled: boolean };
  socialMedia: { enabled: boolean; position: string };
  teamComparison: { enabled: boolean };
  afterMatch: { enabled: boolean; showStats: boolean };
  sponsors: { enabled: boolean };
  subscribe: { enabled: boolean; position: string };
  lineup: { enabled: boolean; showStats: boolean };
}

// ThemeTokens — operator-customisable appearance tokens sent via overlaySetup.
export interface ThemeColors {
  background?: string;  // panel background        default: #34495e
  text?: string;        // primary text             default: #ecf0f1
  secondary?: string;   // secondary/muted text     default: #bdc3c7
  primary?: string;     // accent (borders, scores) default: #3498db
  accent?: string;      // highlight (names, sets)  default: #f1c40f
  serving?: string;     // serving indicator        default: #2ecc71
}

export interface ThemeTokens {
  colors?: ThemeColors;
  font?: string;      // CSS font-family string   default: Arial, sans-serif
  radius?: string;    // base border-radius        default: 8px
  animation?: string; // base transition duration  default: 0.5s
}

// Seasonal look of the overlay. 'auto' follows the calendar (the overlay decides), 'on'/'off' force it.
export type SeasonMode = 'auto' | 'on' | 'off';

// OverlaySetup — static broadcaster identity, sent once at handshake and on explicit save from Ajustes.
export interface OverlaySetup {
  socialMedia: { channels: SocialChannel[] };
  sponsors: { imageUrls: string[]; displayTime: number };
  subscribe: { logoUrl: string; callToActionText: string; buttonColor: string };
  theme: ThemeTokens;
  season?: { mode: SeasonMode }; // missing = 'auto'
}

// ── Automation / sequences ───────────────────────────────────────────────────

export interface ConfigChange {
  section: keyof RuntimeConfig;
  key: string;
  value: unknown;
}

// 'preset': sequences set panel positions/variants. 'manual': the operator's layout is kept; sequences only show/hide.
export type AutomationLayoutMode = 'preset' | 'manual';

export interface AutomationCtx {
  hasStats: boolean;
  hasPlayers: boolean;
  hasMatchStats: boolean;
}

export interface SequenceStep {
  label: string;
  changes: ConfigChange[];
  duration: number;
  loopStart?: boolean;
  condition?: (ctx: AutomationCtx) => boolean;
}

export type SequenceTrigger =
  | { type: 'manual' }
  | { type: 'domainEvent'; event: MatchDomainEvent['type'] };

export interface Sequence {
  id: string;
  label: string;
  description: string;
  trigger: SequenceTrigger;
  defaultEnabled?: boolean;
  steps: SequenceStep[];
  snapshotSections?: (keyof RuntimeConfig)[];
  resetOnStop?: (keyof RuntimeConfig)[];
  // Domain-event sequences only: hold the run until the point's celebration (if any) has finished
  waitForCelebration?: boolean;
}

// ── Point celebration effects ────────────────────────────────────────────────

// Which scorer's points are celebrated; 'none' switches the whole feature off
export type EffectTarget = 'none' | 'teamA' | 'teamB' | 'both';
export type EffectMode = 'off' | 'every-point' | 'manual';
export type TextEffectId = 'superman' | 'explosion' | 'pop' | 'shooting' | 'glitch' | 'jumbotron' | 'slam' | 'laser' | 'sonic' | 'wave';
export type TextEffectChoice = TextEffectId | 'random';

export interface CelebrationTextEntry {
  id: string;
  text: string;
  effect: TextEffectChoice;
}

export interface EffectPreferences {
  target: EffectTarget;
  appendTeamName: boolean;
  crowd: { mode: EffectMode };
  text: { mode: EffectMode };
  texts: CelebrationTextEntry[];
}

// What the overlay plays for one point: text and crowd are two parts of the same celebration
export interface Celebration {
  team: TeamKey;
  text?: { content: string; effect: TextEffectId };
  crowd: boolean;
}

// Wire format of the `triggerEffect` socket event
export interface EffectPayload extends Celebration {
  id: number;
  durationMs: number;
}

// ── Rally ────────────────────────────────────────────────────────────────────

export type RallyStage =
  | 'start'
  | 'afterServe'
  | 'afterReception'
  | 'afterAttack'
  | 'afterDig'
  | 'afterBlock';

export type RallyActionType =
  | 'serve'
  | 'reception'
  | 'attack'
  | 'block'
  | 'continue'
  | 'dig'
  | 'error'
  | 'fault'
  | 'point';

export interface RallyActionHistoryEntry {
  action: RallyActionType;
  team: TeamKey;
  rallyStage: RallyStage;
  previousPossession: TeamKey | null;
}

export interface RallySnapshot {
  id: number;
  stage: RallyStage;
  possession: TeamKey | null;
  actionHistory: RallyActionHistoryEntry[];
  stats: TeamRecord<RallyTeamStats>;
}

// ── Socket ───────────────────────────────────────────────────────────────────

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'reconnecting';

// ── Badges ───────────────────────────────────────────────────────────────────

export interface Badge {
  id: number;
  name: string;
  url: string;
}
