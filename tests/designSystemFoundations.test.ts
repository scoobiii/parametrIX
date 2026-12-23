import { describe, expect, it } from 'vitest';
import {
  ANT_GRID_BREAKPOINTS,
  ANT_GRID_COLUMNS,
  ANT_GRID_LAYOUT_PRESETS,
  APPLE_HIG_GUIDELINES,
  ATLASSIAN_SPACING_TOKENS,
  DESIGN_SYSTEM_REFERENCES,
  FLUENT2_SPACING_4PX,
  IBM_CARBON_SPACING,
  MATERIAL3_WINDOW_CLASSES,
  buildUnifiedDesignSnapshot,
  clampAntGridOffset,
  clampAntGridSpan,
  isAppleHigTouchTargetCompliant,
  isFluent4pxAligned,
  resolveAntGridBreakpoint,
  resolveAntGridSpanPercent,
  resolveMaterial3WindowClass,
} from '../src/kernel/designSystemFoundations';

describe('designSystemFoundations', () => {
  it('registers all 6 authoritative design systems in order', () => {
    expect(DESIGN_SYSTEM_REFERENCES).toHaveLength(6);
    expect(DESIGN_SYSTEM_REFERENCES.map((r) => r.id)).toEqual([
      'apple-hig',
      'material-3',
      'fluent-2',
      'ibm-carbon',
      'atlassian-design',
      'ant-design',
    ]);
    for (const ref of DESIGN_SYSTEM_REFERENCES) {
      expect(ref.url.startsWith('https://')).toBe(true);
    }
  });

  it('validates Apple HIG minimum touch targets for mobile and desktop', () => {
    expect(APPLE_HIG_GUIDELINES.minTouchTargetMobilePx).toBe(44);
    expect(APPLE_HIG_GUIDELINES.minTouchTargetDesktopPx).toBe(40);
    expect(isAppleHigTouchTargetCompliant(44)).toBe(true);
    expect(isAppleHigTouchTargetCompliant(43)).toBe(false);
    expect(isAppleHigTouchTargetCompliant(40, 'desktop')).toBe(true);
    expect(isAppleHigTouchTargetCompliant(39, 'desktop')).toBe(false);
    expect(isAppleHigTouchTargetCompliant(Number.NaN, 'mobile')).toBe(false);
  });

  it('resolves Material Design 3 adaptive window size classes across all breakpoints', () => {
    expect(MATERIAL3_WINDOW_CLASSES).toHaveLength(5);
    expect(resolveMaterial3WindowClass(390).sizeClass).toBe('compact');
    expect(resolveMaterial3WindowClass(600).sizeClass).toBe('medium');
    expect(resolveMaterial3WindowClass(840).sizeClass).toBe('expanded');
    expect(resolveMaterial3WindowClass(1200).sizeClass).toBe('large');
    expect(resolveMaterial3WindowClass(1920).sizeClass).toBe('extra-large');
    expect(resolveMaterial3WindowClass(-100).sizeClass).toBe('compact');
    expect(resolveMaterial3WindowClass(Number.NaN).sizeClass).toBe('compact');
  });

  it('enforces Microsoft Fluent 2 strict 4px spacing ramp', () => {
    for (const entry of FLUENT2_SPACING_4PX) {
      expect(isFluent4pxAligned(entry.px)).toBe(true);
    }
    expect(isFluent4pxAligned(0)).toBe(true);
    expect(isFluent4pxAligned(2)).toBe(false);
    expect(isFluent4pxAligned(-4)).toBe(false);
    expect(isFluent4pxAligned(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('defines IBM Carbon 2px-64px spacing scale and Atlassian space.* tokens', () => {
    expect(IBM_CARBON_SPACING[0].px).toBe(2);
    expect(IBM_CARBON_SPACING[IBM_CARBON_SPACING.length - 1].px).toBe(64);
    expect(IBM_CARBON_SPACING).toHaveLength(10);
    expect(ATLASSIAN_SPACING_TOKENS[0].token).toBe('space.0');
    expect(ATLASSIAN_SPACING_TOKENS[ATLASSIAN_SPACING_TOKENS.length - 1].token).toBe('space.800');
    expect(ATLASSIAN_SPACING_TOKENS[ATLASSIAN_SPACING_TOKENS.length - 1].px).toBe(64);
  });

  it('solves Ant Design 24-column responsive grid breakpoints, spans, offsets, and widths', () => {
    expect(ANT_GRID_COLUMNS).toBe(24);
    expect(ANT_GRID_BREAKPOINTS).toHaveLength(6);
    expect(resolveAntGridBreakpoint(320).key).toBe('xs');
    expect(resolveAntGridBreakpoint(576).key).toBe('sm');
    expect(resolveAntGridBreakpoint(768).key).toBe('md');
    expect(resolveAntGridBreakpoint(992).key).toBe('lg');
    expect(resolveAntGridBreakpoint(1200).key).toBe('xl');
    expect(resolveAntGridBreakpoint(1600).key).toBe('xxl');
    expect(resolveAntGridBreakpoint(-1).key).toBe('xs');
    expect(resolveAntGridBreakpoint(Number.NaN).key).toBe('xs');

    expect(clampAntGridSpan(0)).toBe(1);
    expect(clampAntGridSpan(12.4)).toBe(12);
    expect(clampAntGridSpan(30)).toBe(24);
    expect(clampAntGridSpan(Number.NaN)).toBe(24);

    expect(clampAntGridOffset(-3)).toBe(0);
    expect(clampAntGridOffset(6.6)).toBe(7);
    expect(clampAntGridOffset(29)).toBe(23);
    expect(clampAntGridOffset(Number.NaN)).toBe(0);

    expect(resolveAntGridSpanPercent(12)).toBe(50);
    expect(resolveAntGridSpanPercent(6)).toBe(25);
    expect(resolveAntGridSpanPercent(8)).toBeCloseTo(33.3333, 4);

    for (const preset of ANT_GRID_LAYOUT_PRESETS) {
      expect(preset.spans.reduce((acc, n) => acc + n, 0)).toBe(24);
    }
  });

  it('builds unified design snapshots for mobile and desktop viewports', () => {
    const mobile = buildUnifiedDesignSnapshot(390);
    expect(mobile.material3.sizeClass).toBe('compact');
    expect(mobile.antBreakpoint.key).toBe('xs');
    expect(mobile.higMinTouchPx).toBe(44);
    expect(mobile.antColumns).toBe(24);
    expect(mobile.activeStandardsCount).toBe(6);

    const desktop = buildUnifiedDesignSnapshot(1440);
    expect(desktop.material3.sizeClass).toBe('large');
    expect(desktop.antBreakpoint.key).toBe('xl');
    expect(desktop.higMinTouchPx).toBe(40);
    expect(desktop.fluentBaseUnitPx).toBe(4);
    expect(desktop.carbonMinPx).toBe(2);
    expect(desktop.carbonMaxPx).toBe(64);
    expect(desktop.atlassianTokenCount).toBe(ATLASSIAN_SPACING_TOKENS.length);

    const invalid = buildUnifiedDesignSnapshot(-50);
    expect(invalid.viewportWidthPx).toBe(0);
    expect(invalid.material3.sizeClass).toBe('compact');
  });
});
