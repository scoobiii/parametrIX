/**
 * GOS3
 * file: cad.ts
 * responsibility: shared typed contracts for engineering workspace and navigation tabs
 * owner: turbix-platform / parametrIX-integration
 * version: 0.1.0
 * date: 2026-12-02
 * directory: src/types
 * status: experimental
 * tests: typecheck, contract, unit
 * gates: gos3-header, typecheck, coverage-100-lines-branches, vuc
 * consumers: ParametrIX frontend, ADM navigation, CAD/CAE/CAM modules
 */

export type EngineeringArea = 'cad' | 'cae' | 'cam';

export type WorkspaceTab =
  | 'onboarding'
  | 'library'
  | 'viewport'
  | 'grasshopper'
  | 'cam'
  | 'frostbite'
  | 'ecosystem'
  | 'sustainability'
  | 'mcp'
  | 'plugins'
  | 'files'
  | 'media-studio'
  | 'admin';

export type PresetId = 