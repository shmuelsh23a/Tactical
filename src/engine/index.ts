/**
 * Public API of the PUM tactical wargame rules engine (משחק מלחמה לפו"ם).
 *
 * Everything is pure TypeScript with a single, seedable source of randomness
 * ({@link Rng}), so a game is fully deterministic and replayable from its seed
 * — the foundation for the browser game now and networked play later.
 */

// Core
export { Rng } from "./rng.js";
export { parseDice, roll, rollDetailed, type Dice } from "./dice.js";
export {
  angleBetween,
  bearingDegrees,
  distance,
  lookupBand,
  withinArc,
  withinRadius,
  segmentIntersectsCircle,
  pointInPolygon,
  distanceToPolygon,
  type Point,
  type RangeBand,
} from "./geometry.js";

// Domain
export type {
  Side,
  Echelon,
  MovementMode,
  Soldier,
  CrewMember,
  TankPart,
  VehicleState,
  Unit,
  AmmoCache,
  AmmoStock,
  SquadAmmo,
  BreachTarget,
  ChargeWork,
  PortalRef,
  CoveringPosture,
  ObservationSector,
  SmokeScreen,
  Mine,
  PendingFireMission,
  PendingSmokeMission,
  Traits,
  MoraleState,
  SoldierMorale,
  Motivation,
  Experience,
  Readiness,
  ForceType,
  CombatExperience,
  ForceQuality,
} from "./types.js";
export {
  fitSoldiers,
  fullStrength,
  refreshUnitStatus,
  applyComponentDamage,
  selectHitSoldier,
  makeInfantry,
  makeMachineGunTeam,
  makeVehicle,
  makeCommandGroup,
} from "./units.js";

// Data tables
export { MOVEMENT_PROFILES, UNDER_FIRE_SPEED_MULTIPLIER } from "./data/movement.js";
export {
  SMALL_ARMS_BANDS,
  MEDIUM_MG_BANDS,
  SUSTAINED_MG_BANDS,
  COVER_MODIFIERS,
  FIRING_FROM_COVER_MODIFIER,
  DIRECTIONAL_COVER,
  UNREADY,
  READINESS,
  SURPRISE_RECOVERY_TURNS,
  READINESS_SPOTTING,
  type CoverState,
} from "./data/directFire.js";
export {
  EXPLOSIVES,
  RIFLE_GRENADIERS,
  SHELL_VS_MEN,
  SHELL_VS_MEN_BEFORE_62,
  SHELL_COVERS,
  shellVsMen,
  type ExplosiveWeapon,
  type DeliveryMethod,
  type Fuze,
  type ShellCover,
  type ShellVsMen,
} from "./data/explosives.js";
export {
  SMOKE_DURATION_TURNS,
  SMOKE_RADIUS_M,
  SMOKE_BLOCKS_FIRE,
  SMOKE_GRENADE_THROW_M,
  type SmokeSource,
} from "./data/smoke.js";
export { UAV_PROFILES, FIXED_WING_MISS_REDUCTION, type UavProfile } from "./data/uav.js";
export { ARMOR_TABLE, MOBILITY_THRESHOLDS, HE_VS_ARMOR, type ArmorRow } from "./data/armor.js";
export { ADJUSTMENT_RADIUS_M, ARTILLERY_DISPERSION, DEFAULT_ROUNDS_FOR_EFFECT, FIRE_SUPPORT_MIN_ECHELON, defaultRoundsForEffect } from "./data/artillery.js";
export { C2_TABLE, ECHELON_RANK, SUCCESSION_TURNS, orderInterval } from "./data/c2.js";
export {
  MAX_ALTERNATE_POSITIONS_PER_FORCE,
  MAX_REGISTERED_TARGETS_PER_WEAPON,
  OBSERVATION_POST_RANGE_M,
  PREPARED_POSITION_REACH_M,
  DEPLOY_CLEAR_OF_ENEMY_M,
} from "./data/planning.js";
export { BREACHING_CHARGES_EACH, CHARGE_LAYING, PORTAL_SEAL, turnsOfWork } from "./data/engineering.js";
export { BASIC_LOAD, CONSERVE, RESUPPLY, ROUNDS_A_TURN } from "./data/ammunition.js";
export { ammunitionState, basicRounds, conserving, tracksAmmunition, type AmmunitionReport } from "./ammunition.js";
export { CASUALTY_RULES, ASSAULT } from "./data/casualties.js";
export {
  TURN_SECONDS,
  LETHALITIES,
  FORCE_FOOTPRINT_RADIUS_M,
  INCAPACITATED_PER_HIT,
  LETHAL_AREA_M2,
  RESEARCH_TANK_TO_HIT,
  RATE_OF_FIRE,
  FATIGUE_TURNS,
  TAIL_WEIGHT,
  FIRE_UNIT_TUBES,
  SMALL_ARMS_COMBAT_FACTOR,
  RESEARCH_ROUNDS_FOR_EFFECT,
  GRENADES_CARRIED,
  RESEARCH_GRENADE_SELF_HIT,
  freshness,
  meanRate,
  rateDistribution,
  rollRate,
  type RateOfFire,
  blastBandsFromLethalArea,
  explosiveFor,
  hitChanceAt,
  type Lethality,
} from "./data/lethality.js";
export {
  BEST_VISUAL_FIX_CE_M,
  CE_PER_SIGMA,
  LOCATION_ERROR,
  UAV_LOCATION_ERROR_M,
  locationSigma,
  type LocationErrorFigures,
} from "./data/locationError.js";
export * as MORALE_RULES from "./data/morale.js";
export { type RuleVariants } from "./data/variants.js";

// Combat resolvers
export {
  resolveDirectFire,
  NOT_A_COAXIAL_WEAPON,
  type DirectFireResult,
  type DirectFireOptions,
  type FriendlyHit,
  type WeaponClass,
} from "./combat/directFire.js";
export { FRIENDLY_FIRE, MASKED_BY_FRIENDS, friendsAtRisk, maskingFriend, type AtRisk } from "./combat/friendlyFire.js";
export { resolveArmorHit, rollArmorLocation, type ArmorHitResult } from "./combat/armorDamage.js";
export { resolveDispersion, type DispersionResult } from "./combat/artillery.js";
export {
  resolveBlast,
  resolveDirectExplosive,
  type BlastResult,
  type DirectExplosiveResult,
} from "./combat/explosives.js";
export { resolveIndirectFire, type IndirectFireResult } from "./combat/indirectFire.js";
export { resolveAssault, ASSAULT_RANGE_M, type AssaultResult } from "./combat/assault.js";
export {
  camouflageBonus,
  detectByMovement,
  detectByUav,
  detectionChance,
  isHidden,
  canObserve,
  observeFromPosition,
  sectorFocus,
  watchingAsPost,
  type DetectionResult,
  type Observation,
} from "./combat/detection.js";
export {
  CAMOUFLAGE,
  CAMOUFLAGE_TURNS_AT_MAX,
  COVER_CONCEALMENT,
  DIG_IN,
  RESEARCH_DIG_IN,
  OBSERVATION,
  OBSERVATION_SECTOR,
  SCOUTING,
  sectorBonus,
} from "./data/concealment.js";
export { IntelLedger, type Contact, type ContactSource } from "./intel.js";
export {
  FLAT_GROUND,
  betterCover,
  boundCost,
  climbAlong,
  coverFromObjects,
  underRoof,
  distanceToFootprint,
  effectiveCover,
  eyeHeight,
  footprintContains,
  groundHeight,
  objectHeight,
  reachAlong,
  reachFan,
  steepestGradeAlong,
  terrainBlocksSight,
  distanceToTrench,
  nearestOnTrench,
  trenchAt,
  type Footprint,
  type Heightfield,
  type MapLine,
  type MapLineKind,
  type MapObject,
  type Terrain,
  type Trench,
  type TrenchLeg,
  type Tunnel,
  type TunnelChamber,
  type TunnelLeg,
  type TunnelMobility,
  type TunnelPortal,
} from "./terrain.js";
export {
  EYE_HEIGHT,
  LOS_SAMPLE_STEP_M,
  OBJECT_COVER,
  OBJECT_COVER_REACH_M,
  OBJECT_HEIGHT_M,
  OWN_OBJECT_SIGHT_M,
  SLOPE,
  type MapObjectKind,
} from "./data/terrain.js";
export {
  CELL_KIND,
  FACINGS,
  breachCell,
  buildingStoreys,
  facingOf,
  floorPlanSeed,
  generateFloorPlan,
  groundOf,
  type CellKind,
  type Facing,
  type FloorPlan,
  type Room,
  type Stairwell,
  type Storey,
  type Underground,
} from "./interior/floorPlan.js";
export { generateTrenchPlan, generateTunnelPlan, openTrench, trapSites, tunnelSeed } from "./interior/tunnel.js";
export {
  GOES_INSIDE,
  INTERIOR_REFUSAL,
  TUNNEL_REFUSAL,
  portalKey,
  trenchPlace,
  tunnelPlace,
  InteriorBattles,
  type InteriorEngagement,
  type InteriorPlan,
  type InteriorReport,
} from "./interior/coupling.js";
export {
  InteriorFight,
  defaultDefence,
  plannedDefence,
  resolveInteriorFight,
  type AttackPlan,
  type DefenderPost,
  type FrameMan,
  type InteriorFightInput,
  type InteriorFrame,
  type InteriorOutcome,
  type InteriorResult,
  type InteriorSoldier,
  type InteriorWound,
  type Kit,
} from "./interior/resolver.js";
export {
  CLOSE_QUARTERS,
  DEFAULT_STOREYS,
  INTERIOR_CELL_M,
  MAX_STOREYS,
  OUTSIDE_DOORS,
  ROOM,
  STAIRWELL_M,
  STOREY_HEIGHT_M,
  TRENCH,
  TUNNEL,
  TUNNEL_BLAST,
  TUNNEL_DARK,
  TUNNEL_DRILL,
  TUNNEL_TRAPS,
  WINDOW_SPACING_M,
} from "./data/interior.js";
export {
  triggerMines,
  MINE_TRIGGER_RADIUS_M,
  type MineDetonation,
} from "./combat/mines.js";
export {
  COVERING_FIRE,
  firstFiringPoint,
  type CoveringFireResult,
} from "./combat/covering.js";

// Morale (rules decision 19)
export {
  effectiveMorale,
  forceBroken,
  forceMorale,
  forceQuality,
  qualityGapFactor,
  qualityScore,
  generateMorale,
  hasMorale,
  isCornered,
  isDry,
  leaderBonus,
  leadership,
  readySoldiers,
  refreshMoraleStates,
  resolveMorale,
  shooterAccuracy,
  sideBroken,
  suppressionLevel,
  enemySuppressionLevel,
  unitSeed,
  StressLedger,
  type FireNote,
  type ForceMorale,
  type ForceMoraleState,
  type MoraleContext,
  type MoraleReport,
  type MoraleStepResult,
  type SoldierSnapshot,
  type SuppressionLevel,
} from "./morale.js";

// Recording / replay
export {
  replayGame,
  replayWithOutcomes,
  sealRecording,
  verifyRecording,
  cloneForRecord,
  RecordingError,
  type RecordingProblem,
  type GameRecording,
  type RecordedAction,
  type ActionOutcome,
  type ReplayStep,
  type RecordingVerification,
} from "./recording.js";
export { stateDigest, canonicalJson, fnv1a } from "./digest.js";
export {
  hasArrived,
  stepTowards,
  ARRIVAL_TOLERANCE_M,
  type StandingOrder,
  type StandingOrderExecution,
} from "./orders.js";

// Turn engine
export {
  Game,
  HOLDING_FIRE,
  HOLDING_COVERING_FIRE,
  OUT_OF_AMMUNITION,
  LAY_CHARGE_REFUSAL,
  MORALE_REFUSAL,
  SMOKE_REFUSAL,
  PHASES,
  PhaseError,
  type Phase,
  type GameOptions,
  type ReceivedFire,
  type FireAllotment,
  type Reinforcement,
  type ReinforcementOption,
  type FireMethod,
  type FireMission,
  type RegisteredTarget,
  type PreparedPosition,
  type DisengagementPlan,
  type MoveResult,
  type BelowMoveReport,
  type ChargeWorkReport,
  type WithCoveringFire,
  type SmokeOrder,
} from "./game.js";
