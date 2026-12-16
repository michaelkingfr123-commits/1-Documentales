export type BeatTag =
  | 'YEAR_CARD'
  | 'CONNECT'
  | 'REVEAL_PHOTO'
  | 'DOC_FOCUS'
  | 'VINTAGE_2D_INSERT'
  | 'INTERTITLE'
  | 'NETWORK_REVEAL';

export type ArchivalArtId =
  | 'cooper_boeing_727'
  | 'cooper_briefcase'
  | 'cooper_tena_bar_bills'
  | 'cooper_fbi_dossier'
  | 'flannan_lighthouse'
  | 'flannan_logbook'
  | 'flannan_oilskins'
  | 'flannan_sea_cliffs'
  | 'shaffer_missing_poster'
  | 'shaffer_gateway_bar'
  | 'shaffer_back_corridor';

export type VintageSceneType =
  | 'cooper_727_jump'
  | 'flannan_storm_beacon'
  | 'shaffer_cctv_escalator';

export interface MapFeaturePolyline {
  points: [number, number][];
  kind: 'coast' | 'river' | 'highway' | 'border' | 'contour';
  width?: number;
}

export interface MapRegionLabel {
  text: string;
  pos: [number, number];
  size: number;
  rot?: number;
}

export interface MapPointItem {
  id: string;
  type: 'mapPoint';
  pos: [number, number];
  label: string;
  tag: string;
  tagOffset?: [number, number];
  circleRadius?: number;
  pingPulse?: boolean;
}

export interface MissingPosterConfig {
  title?: string;
  name?: string;
  age?: string;
  height?: string;
  eyes?: string;
  lastSeen?: string;
  caseCode?: string;
}

export interface PhotoCardItem {
  id: string;
  type: 'photo';
  exhibit: string; // e.g. "EX. 01"
  pos: [number, number]; // Center in 4320x7680 board coordinates
  width: number;
  height: number;
  rot: number; // degrees, -4 to +4
  artId: ArchivalArtId;
  captionTitle: string;
  tag: string;
  tagSide: 'top' | 'bottom';
  secondaryTag?: string;
  pinAnchor?: [number, number]; // relative offset from card center
  missingPoster?: MissingPosterConfig;
}

export interface MemoCardItem {
  id: string;
  type: 'memo';
  exhibit: string;
  pos: [number, number];
  width: number;
  height: number;
  rot: number;
  header: string;
  sub: string;
  lines: string[];
  pinAnchor?: [number, number];
}

export type BoardItem = MapPointItem | PhotoCardItem | MemoCardItem;

export interface BoardRoute {
  id: string;
  from: string; // item id
  to: string; // item id
  dashed: boolean;
  sag?: number; // slight red string gravity sag (0.01 - 0.03)
}

export interface YearCardConfig {
  smallTop: string;
  fromYear: string;
  toYear: string;
  locationSub?: string;
}

export interface OverBoardSilhouetteConfig {
  enabled: boolean;
  durationSec?: number;
  shoulderSide?: 'left' | 'right';
}

export interface IntertitleConfig {
  headline: string;
  subline: string;
  body: string;
  durationSec?: number;
}

export interface VintageInsertConfig {
  scene: VintageSceneType;
  labelTop: string;
  labelCallout: string;
  irisDurationSec?: number;
}

export interface ThesisConfig {
  strikeMono: string;
  serifLine: string;
  titleRed: string;
  titleSub: string;
  closingPinPos: [number, number];
  thesisStartOffset: number; // seconds after beat start
  glitchStartOffset: number; // seconds after beat start
  closingPinOffset: number; // seconds after beat start
}

export interface CameraKeyframe {
  offsetSec: number; // seconds after beat start
  target: [number, number];
  zoom: number;
  move?: 'glide' | 'whip' | 'snap' | 'hold';
}

export interface BeatDefinition {
  id: string;
  index: number;
  tag: BeatTag;
  label: string;
  startSec: number;
  endSec: number;
  narration: string;
  cameraTarget: [number, number]; // board coordinates at start of beat
  cameraEndTarget?: [number, number]; // optional glide target during beat
  cameraZoom: number; // 1.0 means 1080x1920 window on 4320x7680 board
  cameraEndZoom?: number; // continuous push-in (+4-8%) or pull-out
  cameraKeyframes?: CameraKeyframe[]; // optional multi-stage keyframes inside a beat
  cameraTransition: 'cut' | 'glide' | 'whip' | 'snap' | 'pullout';
  transitionDurationSec?: number;
  overBoardSilhouette?: OverBoardSilhouetteConfig;
  yearCard?: YearCardConfig;
  intertitle?: IntertitleConfig;
  vintageInsert?: VintageInsertConfig;
  thesis?: ThesisConfig;
}

export type TimelineEvent =
  | { t: number; do: 'pin'; item: string; word?: string }
  | { t: number; do: 'route'; routeId: string; duration?: number; word?: string }
  | { t: number; do: 'reveal_photo'; item: string; word?: string }
  | { t: number; do: 'tag'; item: string; secondary?: boolean; word?: string }
  | { t: number; do: 'reveal_memo'; item: string; word?: string }
  | { t: number; do: 'underline'; item: string; lineIndex: number; startFrac?: number; endFrac?: number; word?: string }
  | { t: number; do: 'circle'; item: string; lineIndex: number; startFrac?: number; endFrac?: number; word?: string }
  | { t: number; do: 'map_circle'; item: string; word?: string }
  | { t: number; do: 'map_ping'; item: string; word?: string }
  | { t: number; do: 'stamp'; item: string; text: string; rot?: number; word?: string };

export interface CaseDefinition {
  id: string;
  filename: string;
  title: string;
  subtitle: string;
  seed: number;
  fps: number;
  durationSec: number;
  board: {
    w: number;
    h: number;
    mapCenter: [number, number];
    mapRadius: number;
    polylines: MapFeaturePolyline[];
    regionLabels: MapRegionLabel[];
  };
  items: BoardItem[];
  routes: BoardRoute[];
  beats: BeatDefinition[];
  events: TimelineEvent[];
}

export interface RenderOptions {
  boardScale: number; // 0.8 to 1.4
  showSubtitles: boolean; // default false
  customPhotos: Record<string, HTMLImageElement | HTMLCanvasElement>;
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  rotDeg: number;
  shakeX: number;
  shakeY: number;
  blurDx: number;
  blurDy: number;
  isWhipPan: boolean;
  snapPulse: number;
  lampX: number;
  lampY: number;
  shadowFreeze: boolean;
}

export interface EvaluatedFrameState {
  frameIndex: number;
  timeSec: number;
  beat: BeatDefinition;
  beatProgress: number;
  camera: CameraState;
  activeSubtitleWord: string | null;
  dimFactor: number; // 0 = normal board, up to 0.72 dimmed for year card / thesis
  warmFlash: number; // 0..1 warm flash decay
  overBoardSilhouette: {
    active: boolean;
    progress: number;
    shoulderSide: 'left' | 'right';
  };
  irisRadiusNorm: number | null; // null = no iris, 0..1 circular mask
  vintageActive: boolean;
  vintageProgress: number;
  intertitleAlpha: number;
  thesisPhase: {
    active: boolean;
    strikeProgress: number;
    wordProgress: number;
    dotAlpha: number;
    closingPinProgress: number;
  };
  glitchPhase: {
    active: boolean;
    glitchIntensity: number; // 0..1 during 5-frame digital burst
    titleAlpha: number;
    fadeOutAlpha: number; // black fade at very end
  };
}
