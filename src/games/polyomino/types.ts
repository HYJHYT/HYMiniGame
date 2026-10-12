export type GridCell = readonly [x: number, y: number];

export interface PuzzlePiece {
  id: string;
  name: string;
  color: "coral" | "gold" | "mint" | "lavender" | "blue";
  cells: GridCell[];
}

export interface PlacedPiece {
  pieceId: string;
  x: number;
  y: number;
  rotation: number;
}

export interface PuzzleLevel {
  id: string;
  title: string;
  description: string;
  mode: "pattern" | "counts";
  size: number;
  blockedCells: GridCell[];
  targetCells?: GridCell[];
  rowTargets?: number[];
  columnTargets?: number[];
  pieces: PuzzlePiece[];
  solution?: PlacedPiece[];
}

export interface BoardCell {
  x: number;
  y: number;
  blocked: boolean;
  target: boolean;
  pieceId: string | null;
  pieceName: string | null;
  color: PuzzlePiece["color"] | null;
}

export interface PlacementCheck {
  valid: boolean;
  reason: string;
}

export interface BoardCounts {
  rows: number[];
  columns: number[];
  filled: number;
}
