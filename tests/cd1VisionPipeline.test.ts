import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CD1_VISION_ARCHITECTURE_TIERS,
  CD1_VISION_DEFAULT_TOOLCHAIN,
  CD1_VISION_OBJECT_CLASS_META,
  CD1_VISION_PIPELINE_STAGES,
  CD1_VISION_SCALE_SITUATION_META,
  MAX_ZIP_ENTRIES,
  buildCd1VisionVucReport,
  buildIbmX3550VisionJobManifest,
  classifyVisionMediaKind,
  createInitialCd1VisionState,
  detectDuplicatePhotoId,
  evaluateCd1VisionPipelineVuc,
  evaluateVisionObjectVuc,
  evaluateVisionPhotoQuality,
  exportCd1QFieldGeoJson,
  exportCd1VisionVectorPlanDxf,
  ingestQFieldGeoJsonCollection,
  inspectZipPackageEntries,
  isSafeArchiveEntryPath,
  parseJpegExifAndDimensions,
  validateVisionIngestSourceUrl,
  type Cd1VisionDetectedObject,
  type Cd1VisionPhotoRecord,
} from '../src/kernel/cd1VisionPipeline';
import { createInitialCd1GpaSurveyState } from '../src/kernel/cd1GpaHvacSurvey';
import { ParametrixSqliteStore } from '../src/server/sqliteStore';

const SAMPLE_SHA = 'a'.repeat(64);
const SAMPLE_SHA_2 = 'b'.repeat(64);

function buildSyntheticZip(entries: Array<{ name: string; size?: number; crc32?: number }>): Uint8Array {
  const cdChunks: Uint8Array[] = [];
  const encoder = new TextEncoder();

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const cd = new Uint8Array(46 + nameBytes.length);
    const view = new DataView(cd.buffer);
    view.setUint32(0, 0x02014b50, true);
    view.setUint16(10, 0, true); // store
    view.setUint32(16, entry.crc32 ?? 0x12345678, true);
    view.setUint32(20, entry.size ?? 1024, true);
    view.setUint32(24, entry.size ?? 1024, true);
    view.setUint16(28, nameBytes.length, true);
    view.setUint16(30, 0, true);
    view.setUint16(32, 0, true);
    cd.set(nameBytes, 46);
    cdChunks.push(cd);
  }

  const cdSize = cdChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(10, entries.length, true);
  eocdView.setUint32(12, cdSize, true);
  eocdView.setUint32(16, 0, true); // central dir starts at offset 0

  const out = new Uint8Array(cdSize + eocd.length);
  let offset = 0;
  for (const chunk of cdChunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  out.set(eocd, offset);
  return out;
}

function buildSyntheticJpegWithExif(opts: {
  littleEndian: boolean;
  southWest?: boolean;
  belowSeaLevel?: boolean;
  zeroDenom?: boolean;
  sofMarker?: number;
  make?: string;
}): Uint8Array {
  const le = opts.littleEndian;
  const tiff = new Uint8Array(400);
  const view = new DataView(tiff.buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) tiff[off + i] = s.charCodeAt(i);
    tiff[off + s.length] = 0;
  };
  const writeIfdEntry = (
    off: number,
    tag: number,
    type: number,
    count: number,
    valueOrOffset: number
  ) => {
    view.setUint16(off, tag, le);
    view.setUint16(off + 2, type, le);
    view.setUint32(off + 4, count, le);
    view.setUint32(off + 8, valueOrOffset, le);
  };

  // TIFF Header
  tiff[0] = le ? 0x49 : 0x4d;
  tiff[1] = le ? 0x49 : 0x4d;
  view.setUint16(2, 42, le);
  view.setUint32(4, 8, le); // IFD0 at 8

  // IFD0: 5 entries (Make, Model, ExifIFD, GPSInfo, Unknown)
  view.setUint16(8, 5, le);
  const makeStr = opts.make ?? 'SAMSUNG';
  if (makeStr.length <= 3) {
    writeIfdEntry(10, 0x010f, 2, makeStr.length + 1, 0);
    writeStr(18, makeStr);
  } else {
    writeStr(200, makeStr);
    writeIfdEntry(10, 0x010f, 2, makeStr.length + 1, 200);
  }
  writeStr(220, 'SM-S928B');
  writeIfdEntry(22, 0x0110, 2, 9, 220);
  writeIfdEntry(34, 0x8769, 4, 1, 80); // ExifIFD at 80
  writeIfdEntry(46, 0x8825, 4, 1, 120); // GPS IFD at 120
  writeIfdEntry(58, 0x9999, 4, 1, 0); // unknown tag

  // ExifIFD at 80: 3 entries
  view.setUint16(80, 3, le);
  writeStr(240, '2026:12:16 10:30:00');
  writeIfdEntry(82, 0x9003, 2, 20, 240);
  view.setUint32(264, 240, le);
  view.setUint32(268, opts.zeroDenom ? 0 : 10, le);
  writeIfdEntry(94, 0x920a, 5, 1, 264);
  writeIfdEntry(106, 0xaaaa, 4, 1, 0);

  // GPS IFD at 120: 6 entries
  view.setUint16(120, 6, le);
  writeIfdEntry(122, 0x0001, 2, 2, 0);
  tiff[130] = (opts.southWest ? 'S' : 'N').charCodeAt(0);
  writeIfdEntry(134, 0x0002, 5, 3, 280);
  writeIfdEntry(146, 0x0003, 2, 2, 0);
  tiff[154] = (opts.southWest ? 'W' : 'E').charCodeAt(0);
  writeIfdEntry(158, 0x0004, 5, 3, 304);
  writeIfdEntry(170, 0x0005, 1, 1, 0);
  tiff[178] = opts.belowSeaLevel ? 1 : 0;
  writeIfdEntry(182, 0x0006, 5, 1, 328);

  // GPS Lat: 23 deg 30 min 36 sec
  view.setUint32(280, 23, le);
  view.setUint32(284, opts.zeroDenom ? 0 : 1, le);
  view.setUint32(288, 30, le);
  view.setUint32(292, 1, le);
  view.setUint32(296, 36, le);
  view.setUint32(300, 1, le);

  // GPS Lon: 46 deg 46 min 12 sec
  view.setUint32(304, 46, le);
  view.setUint32(308, 1, le);
  view.setUint32(312, 46, le);
  view.setUint32(316, 1, le);
  view.setUint32(320, 12, le);
  view.setUint32(324, 1, le);

  // GPS Alt: 742.5m
  view.setUint32(328, 1485, le);
  view.setUint32(332, opts.zeroDenom ? 0 : 2, le);

  // Wrap in JPEG SOI + APP1 + SOF0/SOF2 + EOI
  const app1PayloadLen = 2 + 6 + tiff.length;
  const sofPayloadLen = 11;
  const jpeg = new Uint8Array(2 + 2 + app1PayloadLen + 2 + sofPayloadLen + 2);
  let p = 0;
  jpeg[p++] = 0xff;
  jpeg[p++] = 0xd8; // SOI
  jpeg[p++] = 0xff;
  jpeg[p++] = 0xe1; // APP1
  jpeg[p++] = (app1PayloadLen >> 8) & 0xff;
  jpeg[p++] = app1PayloadLen & 0xff;
  jpeg.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], p);
  p += 6;
  jpeg.set(tiff, p);
  p += tiff.length;

  jpeg[p++] = 0xff;
  jpeg[p++] = opts.sofMarker ?? 0xc0; // SOF0 or SOF2
  jpeg[p++] = (sofPayloadLen >> 8) & 0xff;
  jpeg[p++] = sofPayloadLen & 0xff;
  jpeg[p++] = 8; // precision
  jpeg[p++] = (3000 >> 8) & 0xff; // height 3000
  jpeg[p++] = 3000 & 0xff;
  jpeg[p++] = (4000 >> 8) & 0xff; // width 4000
  jpeg[p++] = 4000 & 0xff;
  p += 4;
  jpeg[p++] = 0xff;
  jpeg[p++] = 0xd9; // EOI
  return jpeg;
}

function makePhoto(overrides: Partial<Cd1VisionPhotoRecord> = {}): Cd1VisionPhotoRecord {
  return {
    id: 'PH-1',
    batchId: 'BATCH-1',
    filename: 'IMG_001.jpg',
    relativePath: 'bloco_a/IMG_001.jpg',
    sectorId: 'BUILDING_A_LEVEL_00',
    sizeBytes: 4200000,
    sha256Hex: SAMPLE_SHA,
    widthPx: 4000,
    heightPx: 3000,
    sharpnessLaplacian: 145,
    isDuplicateOfPhotoId: null,
    exif: {
      format: 'JPEG',
      hasExif: true,
      hasGnss: true,
      widthPx: 4000,
      heightPx: 3000,
      make: 'SAMSUNG',
      model: 'SM-S928B',
      dateTimeOriginal: '2026:12:16 10:30:00',
      focalLengthMm: 24,
      gpsLatitudeDeg: -23.51,
      gpsLongitudeDeg: -46.77,
      gpsAltitudeM: 742.5,
    },
    scaleSituation: 'known-scale-target',
    scaleReferenceNote: 'AprilTag 36h11 200x200mm fixado no pilar A1',
    ingestedAt: '2026-12-16T12:00:00.000Z',
    ...overrides,
  };
}

function makeObject(overrides: Partial<Cd1VisionDetectedObject> = {}): Cd1VisionDetectedObject {
  return {
    id: 'VOBJ-1',
    objectClass: 'pilar',
    label: 'Pilar A-01',
    ocrText: 'PIL-A01',
    maskPolygonPx: [
      [100, 100],
      [250, 100],
      [250, 700],
      [100, 700],
    ],
    bboxPx: { x: 100, y: 100, width: 150, height: 600 },
    estimatedDimensions: { widthM: 0.6, heightM: 9.2, depthM: 0.6, unit: 'm' },
    gisPosition: {
      sectorId: 'BUILDING_A_LEVEL_00',
      sirgasEastingM: 319200.5,
      sirgasNorthingM: 7400500.2,
      localXM: 24.5,
      localYM: 18.0,
      elevationM: 0,
      crs: 'EPSG:31983',
    },
    scaleSituation: 'known-scale-target',
    measurementMethod: 'apriltag-target',
    uncertaintyMm: 12,
    maxToleranceMm: 25,
    sourcePhotoId: 'PH-1',
    sourcePhotoFilename: 'IMG_001.jpg',
    sourcePhotoSha256: SAMPLE_SHA,
    claimedMetricApproved: true,
    validationStatus: 'PASS',
    validationNotes: '',
    ...overrides,
  };
}

describe('ParametrIX Vision (CD1 Vision) kernel', () => {
  it('declares 4-tier architecture, 7 pipeline stages, 9 IBM tools, object classes and scale situations', () => {
    expect(CD1_VISION_ARCHITECTURE_TIERS).toHaveLength(4);
    expect(CD1_VISION_PIPELINE_STAGES).toHaveLength(7);
    expect(CD1_VISION_DEFAULT_TOOLCHAIN).toHaveLength(9);
    expect(Object.keys(CD1_VISION_OBJECT_CLASS_META)).toHaveLength(10);
    expect(CD1_VISION_SCALE_SITUATION_META['no-metric-reference'].allowsMetricApproval).toBe(false);
    expect(CD1_VISION_SCALE_SITUATION_META['known-scale-target'].allowsMetricApproval).toBe(true);

    const initial = createInitialCd1VisionState();
    expect(initial.projectId).toBe('CD1-GPA-OSASCO');
    expect(initial.toolchain.every((t) => t.status === 'not-probed')).toBe(true);
  });

  it('blocks Google Photos album scraping and external URLs while allowing local packages', () => {
    const gp = validateVisionIngestSourceUrl('https://photos.app.goo.gl/skutuskU4E2Peijr7');
    expect(gp.allowed).toBe(false);
    expect(gp.code).toBe('BLOCKED_GOOGLE_PHOTOS_SCRAPING');

    expect(validateVisionIngestSourceUrl('https://photos.google.com/share/abc').code).toBe(
      'BLOCKED_GOOGLE_PHOTOS_SCRAPING'
    );
    expect(validateVisionIngestSourceUrl('Google Photos album').code).toBe(
      'BLOCKED_GOOGLE_PHOTOS_SCRAPING'
    );

    const ext = validateVisionIngestSourceUrl('https://example.com/fotos.zip');
    expect(ext.allowed).toBe(false);
    expect(ext.code).toBe('BLOCKED_UNVERIFIED_REMOTE_URL');

    const local = validateVisionIngestSourceUrl('CD1_BlocoA_Inferior.zip');
    expect(local.allowed).toBe(true);
    expect(local.code).toBe('ALLOWED_LOCAL_PACKAGE');
  });

  it('classifies media kinds and blocks unsafe archive traversal paths', () => {
    expect(classifyVisionMediaKind('IMG_01.JPG')).toBe('photo');
    expect(classifyVisionMediaKind('memorial.pdf')).toBe('pdf');
    expect(classifyVisionMediaKind('corredor.mp4')).toBe('video');
    expect(classifyVisionMediaKind('site.geojson')).toBe('gis');
    expect(classifyVisionMediaKind('planta.dxf')).toBe('cad');
    expect(classifyVisionMediaKind('README')).toBe('other');
    expect(classifyVisionMediaKind('notes.txt')).toBe('other');

    expect(isSafeArchiveEntryPath('')).toBe(false);
    expect(isSafeArchiveEntryPath('bad\0name.jpg')).toBe(false);
    expect(isSafeArchiveEntryPath('/etc/passwd')).toBe(false);
    expect(isSafeArchiveEntryPath('C:\\windows\\system.ini')).toBe(false);
    expect(isSafeArchiveEntryPath('bloco_a/../../evil.jpg')).toBe(false);
    expect(isSafeArchiveEntryPath('bloco_a/IMG_001.jpg')).toBe(true);
  });

  it('inspects valid ZIP packages and safely rejects malformed/oversized ZIP buffers', () => {
    expect(inspectZipPackageEntries(new Uint8Array(10)).validZip).toBe(false);
    expect(inspectZipPackageEntries(new Uint8Array(30)).validZip).toBe(false);

    // Oversized entry count
    const tooMany = new Uint8Array(22);
    const tooManyView = new DataView(tooMany.buffer);
    tooManyView.setUint32(0, 0x06054b50, true);
    tooManyView.setUint16(10, MAX_ZIP_ENTRIES + 1, true);
    expect(inspectZipPackageEntries(tooMany).validZip).toBe(false);

    // Out-of-bounds central directory
    const oobCd = new Uint8Array(22);
    const oobView = new DataView(oobCd.buffer);
    oobView.setUint32(0, 0x06054b50, true);
    oobView.setUint16(10, 1, true);
    oobView.setUint32(12, 100, true);
    oobView.setUint32(16, 0, true);
    expect(inspectZipPackageEntries(oobCd).validZip).toBe(false);

    // Truncated CD entry (< 46 bytes before EOCD)
    const truncCd = new Uint8Array(40);
    const truncView = new DataView(truncCd.buffer);
    truncView.setUint32(18, 0x06054b50, true);
    truncView.setUint16(28, 1, true);
    truncView.setUint32(30, 10, true);
    truncView.setUint32(34, 0, true);
    expect(inspectZipPackageEntries(truncCd).validZip).toBe(false);

    // Bad CD signature
    const badSig = new Uint8Array(70);
    const badSigView = new DataView(badSig.buffer);
    badSigView.setUint32(48, 0x06054b50, true);
    badSigView.setUint16(58, 1, true);
    badSigView.setUint32(60, 46, true);
    badSigView.setUint32(64, 0, true);
    expect(inspectZipPackageEntries(badSig).validZip).toBe(false);

    // Truncated filename inside CD entry
    const truncName = new Uint8Array(70);
    const tnView = new DataView(truncName.buffer);
    tnView.setUint32(0, 0x02014b50, true);
    tnView.setUint16(28, 500, true); // huge nameLen
    tnView.setUint32(48, 0x06054b50, true);
    tnView.setUint16(58, 1, true);
    tnView.setUint32(60, 46, true);
    tnView.setUint32(64, 0, true);
    expect(inspectZipPackageEntries(truncName).validZip).toBe(false);

    // Valid ZIP covering every media kind + directory + unsafe path
    const validZip = buildSyntheticZip([
      { name: 'bloco_a/', size: 0 },
      { name: 'bloco_a/IMG_001.jpg', size: 2048 },
      { name: 'bloco_a/site.geojson', size: 512 },
      { name: 'bloco_a/planta.dxf', size: 1024 },
      { name: 'bloco_a/memorial.pdf', size: 4096 },
      { name: 'bloco_a/corredor.mp4', size: 8192 },
      { name: 'bloco_a/notes.txt', size: 128 },
      { name: '/', size: 0 },
      { name: '../evil.jpg', size: 999 },
    ]);
    const res = inspectZipPackageEntries(validZip);
    expect(res.validZip).toBe(true);
    expect(res.photoCount).toBe(1);
    expect(res.gisCount).toBe(1);
    expect(res.cadCount).toBe(1);
    expect(res.pdfCount).toBe(1);
    expect(res.videoCount).toBe(1);
    expect(res.unsafePathsBlocked).toEqual(['/', '../evil.jpg']);
    expect(res.totalUncompressedBytes).toBe(2048 + 512 + 1024 + 4096 + 8192 + 128);
  });

  it('parses real JPEG SOF dimensions and EXIF/GNSS in Little-Endian, Big-Endian, and malformed edge cases', () => {
    expect(parseJpegExifAndDimensions(new Uint8Array([0x89, 0x50, 0x4e, 0x47])).format).toBe('OTHER');

    // JPEG with invalid marker / short segment / SOS stop
    expect(parseJpegExifAndDimensions(new Uint8Array([0xff, 0xd8, 0x00, 0x00, 0x00, 0x00])).format).toBe('JPEG');
    expect(parseJpegExifAndDimensions(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02])).format).toBe('JPEG');
    expect(parseJpegExifAndDimensions(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x01])).format).toBe('JPEG');

    // Little-endian with South/West, below sea level, SOF0
    const leJpeg = buildSyntheticJpegWithExif({
      littleEndian: true,
      southWest: true,
      belowSeaLevel: true,
      sofMarker: 0xc0,
      make: 'DJI',
    });
    const leMeta = parseJpegExifAndDimensions(leJpeg);
    expect(leMeta.format).toBe('JPEG');
    expect(leMeta.hasExif).toBe(true);
    expect(leMeta.hasGnss).toBe(true);
    expect(leMeta.widthPx).toBe(4000);
    expect(leMeta.heightPx).toBe(3000);
    expect(leMeta.make).toBe('DJI');
    expect(leMeta.model).toBe('SM-S928B');
    expect(leMeta.dateTimeOriginal).toBe('2026:12:16 10:30:00');
    expect(leMeta.focalLengthMm).toBe(24);
    expect(leMeta.gpsLatitudeDeg).toBeCloseTo(-23.51, 5);
    expect(leMeta.gpsLongitudeDeg).toBeCloseTo(-46.77, 5);
    expect(leMeta.gpsAltitudeM).toBe(-742.5);

    // Big-endian with North/East, above sea level, SOF2
    const beJpeg = buildSyntheticJpegWithExif({
      littleEndian: false,
      southWest: false,
      belowSeaLevel: false,
      sofMarker: 0xc2,
      make: 'SAMSUNG',
    });
    const beMeta = parseJpegExifAndDimensions(beJpeg);
    expect(beMeta.make).toBe('SAMSUNG');
    expect(beMeta.gpsLatitudeDeg).toBeCloseTo(23.51, 5);
    expect(beMeta.gpsLongitudeDeg).toBeCloseTo(46.77, 5);
    expect(beMeta.gpsAltitudeM).toBe(742.5);

    // Zero denominator rationals -> null focal/gps
    const zeroDen = buildSyntheticJpegWithExif({ littleEndian: true, zeroDenom: true });
    const zeroMeta = parseJpegExifAndDimensions(zeroDen);
    expect(zeroMeta.focalLengthMm).toBeNull();
    expect(zeroMeta.hasGnss).toBe(false);
    expect(zeroMeta.gpsAltitudeM).toBeNull();

    // Bad TIFF byte order & bad TIFF magic & truncated IFD entries & empty/oob ASCII
    const badOrder = new Uint8Array(40);
    badOrder.set([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x18, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x58, 0x58], 0);
    expect(parseJpegExifAndDimensions(badOrder).hasExif).toBe(false);

    const badMagic = new Uint8Array(40);
    badMagic.set([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x18, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x49, 0x49, 0x99, 0x00], 0);
    expect(parseJpegExifAndDimensions(badMagic).hasExif).toBe(false);

    // Truncated IFD0/ExifIFD/GPSIFD & invalid ASCII offsets (count=0, oob offset, empty string, null latRef/lonRef)
    const edgeTiff = new Uint8Array(260);
    const ev = new DataView(edgeTiff.buffer);
    edgeTiff[0] = 0x49;
    edgeTiff[1] = 0x49;
    ev.setUint16(2, 42, true);
    ev.setUint32(4, 8, true);
    ev.setUint16(8, 5, true); // claims 5 entries
    // Entry 0: Make count=0 -> null
    ev.setUint16(10, 0x010f, true);
    ev.setUint32(14, 0, true);
    // Entry 1: Model offset out of bounds -> null
    ev.setUint16(22, 0x0110, true);
    ev.setUint32(26, 10, true);
    ev.setUint32(30, 99999, true);
    // Entry 2: ExifIFD at 90
    ev.setUint16(34, 0x8769, true);
    ev.setUint32(42, 90, true);
    // Entry 3: GPSIFD at 120
    ev.setUint16(46, 0x8825, true);
    ev.setUint32(54, 120, true);
    // ExifIFD at 90 claims 100 entries (triggers break on entry+12 > bytes.length)
    ev.setUint16(90, 100, true);
    ev.setUint16(92, 0x9003, true); // empty string at inline offset (starts with 0x00)
    ev.setUint32(96, 2, true);
    // GPSIFD at 120 claims 50 entries, with empty latRef/lonRef and oob rat offset
    ev.setUint16(120, 50, true);
    ev.setUint16(122, 0x0001, true);
    ev.setUint32(126, 2, true); // empty -> fallback 'N'
    ev.setUint16(134, 0x0003, true);
    ev.setUint32(138, 2, true); // empty -> fallback 'E'
    ev.setUint16(146, 0x0002, true);
    ev.setUint32(154, 99999, true); // oob rational

    const edgeJpeg = new Uint8Array(2 + 2 + 2 + 6 + edgeTiff.length);
    edgeJpeg.set([0xff, 0xd8, 0xff, 0xe1], 0);
    const elen = 2 + 6 + edgeTiff.length;
    edgeJpeg[4] = (elen >> 8) & 0xff;
    edgeJpeg[5] = elen & 0xff;
    edgeJpeg.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 6);
    edgeJpeg.set(edgeTiff, 12);
    const edgeMeta = parseJpegExifAndDimensions(edgeJpeg);
    expect(edgeMeta.hasExif).toBe(true);
    expect(edgeMeta.make).toBeNull();
    expect(edgeMeta.model).toBeNull();
    expect(edgeMeta.dateTimeOriginal).toBeNull();
    expect(edgeMeta.hasGnss).toBe(false);

    // IFD0 truncation break & out-of-bounds IFD0 offset
    const truncIfd0 = new Uint8Array(24);
    truncIfd0.set([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x14, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x49, 0x49, 42, 0, 8, 0, 0, 0, 5, 0, 0, 0], 0);
    expect(parseJpegExifAndDimensions(truncIfd0).hasExif).toBe(true);

    const oobIfd0 = new Uint8Array(22);
    oobIfd0.set([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x12, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x49, 0x49, 42, 0, 0xff, 0x00, 0x00, 0x00, 0, 0], 0);
    expect(parseJpegExifAndDimensions(oobIfd0).hasExif).toBe(true);
  });

  it('detects SHA-256 duplicates and evaluates photo quality across all branches', () => {
    const p1 = makePhoto();
    expect(detectDuplicatePhotoId(SAMPLE_SHA.toUpperCase(), [p1])).toBe('PH-1');
    expect(detectDuplicatePhotoId(SAMPLE_SHA_2, [p1])).toBeNull();

    expect(evaluateVisionPhotoQuality(p1).canEnterPhotogrammetry).toBe(true);

    const noRes = evaluateVisionPhotoQuality(
      makePhoto({
        widthPx: null,
        heightPx: null,
        sharpnessLaplacian: null,
        isDuplicateOfPhotoId: 'PH-1',
        exif: { ...p1.exif, hasExif: false },
      })
    );
    expect(noRes.resolutionOk).toBe(false);
    expect(noRes.exifPreserved).toBe(false);
    expect(noRes.isDuplicate).toBe(true);
    expect(noRes.sharpnessStatus).toBe('UNMEASURED');
    expect(noRes.canEnterPhotogrammetry).toBe(false);

    const lowResBlurry = evaluateVisionPhotoQuality(
      makePhoto({ widthPx: 640, heightPx: 480, sharpnessLaplacian: 22.5 })
    );
    expect(lowResBlurry.resolutionOk).toBe(false);
    expect(lowResBlurry.sharpnessStatus).toBe('BLURRY');
    expect(lowResBlurry.canEnterPhotogrammetry).toBe(false);
  });

  it('enforces strict VUC separation between Detect/Classify and Measure/Reconstruct across all 4 scale situations', () => {
    // 1. Unscaled image: classified UNVERIFIED if not claiming approval, FAIL if claiming approval
    const unscaledOk = evaluateVisionObjectVuc(
      makeObject({
        scaleSituation: 'no-metric-reference',
        measurementMethod: 'unscaled-pixel-only',
        claimedMetricApproved: false,
      })
    );
    expect(unscaledOk.classificationStatus).toBe('CLASSIFIED');
    expect(unscaledOk.metricValidationStatus).toBe('UNVERIFIED');
    expect(unscaledOk.canExportApprovedCad).toBe(false);

    const unscaledBlocked = evaluateVisionObjectVuc(
      makeObject({
        scaleSituation: 'no-metric-reference',
        measurementMethod: 'unscaled-pixel-only',
        claimedMetricApproved: true,
      })
    );
    expect(unscaledBlocked.metricValidationStatus).toBe('FAIL');

    // 2. EXIF/GNSS only: UNVERIFIED unless claiming approval -> FAIL
    expect(
      evaluateVisionObjectVuc(
        makeObject({
          scaleSituation: 'exif-gnss-metadata',
          measurementMethod: 'gnss-exif-only',
          claimedMetricApproved: false,
        })
      ).metricValidationStatus
    ).toBe('UNVERIFIED');
    expect(
      evaluateVisionObjectVuc(
        makeObject({
          scaleSituation: 'exif-gnss-metadata',
          measurementMethod: 'gnss-exif-only',
          claimedMetricApproved: true,
        })
      ).metricValidationStatus
    ).toBe('FAIL');

    // 3. Metric-capable with bad hash / bbox -> FAIL
    expect(
      evaluateVisionObjectVuc(
        makeObject({
          sourcePhotoSha256: 'short',
          bboxPx: { x: 0, y: 0, width: 0, height: 0 },
        })
      ).metricValidationStatus
    ).toBe('FAIL');

    // 4. Uncertainty > maxToleranceMm -> FAIL
    expect(
      evaluateVisionObjectVuc(makeObject({ uncertaintyMm: 40, maxToleranceMm: 25 }))
        .metricValidationStatus
    ).toBe('FAIL');

    // 5. Missing metric parts -> UNVERIFIED (not claimed) or FAIL (claimed)
    const incomplete = makeObject({
      maskPolygonPx: [],
      estimatedDimensions: { widthM: null, heightM: null, depthM: null, unit: 'm' },
      gisPosition: {
        sectorId: 'BUILDING_A_LEVEL_00',
        sirgasEastingM: null,
        sirgasNorthingM: null,
        localXM: null,
        localYM: null,
        elevationM: null,
        crs: 'EPSG:31983',
      },
      uncertaintyMm: null,
      claimedMetricApproved: false,
    });
    expect(evaluateVisionObjectVuc(incomplete).metricValidationStatus).toBe('UNVERIFIED');
    expect(
      evaluateVisionObjectVuc({ ...incomplete, claimedMetricApproved: true }).metricValidationStatus
    ).toBe('FAIL');

    // 6. Complete metric object -> PASS (local coords & SIRGAS coords)
    const passed = evaluateVisionObjectVuc(makeObject());
    expect(passed.metricValidationStatus).toBe('PASS');
    expect(passed.canExportApprovedCad).toBe(true);

    const passedHeightOnly = evaluateVisionObjectVuc(
      makeObject({
        estimatedDimensions: { widthM: null, heightM: 2.4, depthM: null, unit: 'm' },
      })
    );
    expect(passedHeightOnly.metricValidationStatus).toBe('PASS');

    const passedSirgasOnly = evaluateVisionObjectVuc(
      makeObject({
        estimatedDimensions: { widthM: null, heightM: null, depthM: 0.8, unit: 'm' },
        gisPosition: {
          sectorId: 'BUILDING_A_LEVEL_00',
          sirgasEastingM: 319200,
          sirgasNorthingM: 7400500,
          localXM: null,
          localYM: null,
          elevationM: null,
          crs: 'EPSG:31983',
        },
      })
    );
    expect(passedSirgasOnly.metricValidationStatus).toBe('PASS');
  });

  it('audits full pipeline, builds IBM x3550 M2 manifest, exports layered DXF, and persists in SQLite', () => {
    // Empty state
    const empty = createInitialCd1VisionState('2026-12-16T00:00:00.000Z');
    const emptyReport = buildCd1VisionVucReport(empty);
    expect(emptyReport.audit.overallStatus).toBe('UNVERIFIED');
    expect(emptyReport.audit.blockers.length).toBeGreaterThan(0);
    expect(emptyReport.markdownReport).toContain('Relatório VUC');

    // Blurry unscaled photo + FAIL object
    const failState = {
      ...empty,
      batches: [
        {
          id: 'B1',
          label: 'Bloco A Inferior',
          sectorId: 'BUILDING_A_LEVEL_00' as const,
          sourceKind: 'zip-export' as const,
          archiveFilename: 'cd1_a0.zip',
          archiveSha256Hex: SAMPLE_SHA,
          totalFilesInPackage: 1,
          ingestedPhotoCount: 1,
          duplicatePhotoCount: 0,
          createdAt: '2026-12-16T12:00:00.000Z',
        },
      ],
      photos: [
        makePhoto({ scaleSituation: 'no-metric-reference', sharpnessLaplacian: 15 }),
      ],
      objects: [
        makeObject({
          scaleSituation: 'no-metric-reference',
          measurementMethod: 'unscaled-pixel-only',
          claimedMetricApproved: true,
        }),
      ],
    };
    const failAudit = evaluateCd1VisionPipelineVuc(failState);
    expect(failAudit.overallStatus).toBe('FAIL');
    expect(failAudit.stageStatuses.qualidade).toBe('UNVERIFIED');
    expect(failAudit.stageStatuses.gis).toBe('FAIL');

    // Fully verified state (PASS, 0 blockers)
    const passState = {
      ...failState,
      photos: [makePhoto()],
      objects: [
        makeObject(),
        makeObject({
          id: 'VOBJ-2',
          label: 'Rack TI 01',
          objectClass: 'rack',
          ocrText: '',
          estimatedDimensions: { widthM: 0.8, heightM: 2.2, depthM: null, unit: 'm' },
          gisPosition: {
            sectorId: 'BUILDING_A_LEVEL_00',
            sirgasEastingM: null,
            sirgasNorthingM: null,
            localXM: 12,
            localYM: 8,
            elevationM: null,
            crs: 'EPSG:31983',
          },
        }),
      ],
      toolchain: empty.toolchain.map((t, i) =>
        i === 0 ? { ...t, status: 'installed' as const, detectedVersion: '/usr/bin/opencv_version' } : t
      ),
    };
    const passReport = buildCd1VisionVucReport(passState);
    expect(passReport.audit.overallStatus).toBe('PASS');
    expect(passReport.audit.blockers).toEqual([]);
    expect(passReport.markdownReport).toContain('Nenhum bloqueio crítico ativo');

    // Local-only coordinates GIS stage check (without SIRGAS easting/northing)
    const localOnlyAudit = evaluateCd1VisionPipelineVuc({
      ...passState,
      objects: [passState.objects[1]],
    });
    expect(localOnlyAudit.stageStatuses.gis).toBe('PASS');

    // IBM x3550 M2 manifest
    const manifest = buildIbmX3550VisionJobManifest(passState);
    expect(manifest.targetHost).toBe('ibm-x3550-m2');
    expect(manifest.vucContract.blockUnscaledMetricApproval).toBe(true);
    expect(manifest.vucContract.manifestHash).toMatch(/^VUC-/);

    // DXF export (PASS geometry + UNVERIFIED non-metric annotation)
    const dxf = exportCd1VisionVectorPlanDxf({
      ...passState,
      objects: [
        ...passState.objects,
        makeObject({
          id: 'VOBJ-3',
          label: 'AP-Teto',
          objectClass: 'access-point',
          scaleSituation: 'no-metric-reference',
          measurementMethod: 'unscaled-pixel-only',
          claimedMetricApproved: false,
          gisPosition: {
            sectorId: 'BUILDING_A_LEVEL_00',
            sirgasEastingM: null,
            sirgasNorthingM: null,
            localXM: null,
            localYM: null,
            elevationM: null,
            crs: 'EPSG:31983',
          },
        }),
      ],
    });
    expect(dxf).toContain('CD1_VISION_PILAR');
    expect(dxf).toContain('OCR:PIL-A01');
    expect(dxf).toContain('CD1_VISION_UNVERIFIED_ANNOTATIONS');

    // SQLite store persistence roundtrip (get empty -> save -> get -> save without updatedAt -> reset)
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parametrix-vision-'));
    const store = new ParametrixSqliteStore(path.join(tmpDir, 'test.sqlite'));
    expect(store.getCd1VisionState().photos).toEqual([]);

    const saved = store.saveCd1VisionState(passState);
    expect(saved.overallStatus).toBe('PASS');
    expect(store.getCd1VisionState().objects).toHaveLength(2);

    const savedAutoTs = store.saveCd1VisionState({ ...passState, updatedAt: '' });
    expect(savedAutoTs.state.updatedAt.length).toBeGreaterThan(10);

    const reset = store.resetCd1VisionState();
    expect(reset.photos).toEqual([]);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('ingests and exports QField GeoJSON datasets with SIRGAS 2000 projection, vertical datum guard, and VUC scale gates', () => {
    const survey = createInitialCd1GpaSurveyState('2026-12-16T00:00:00.000Z');
    const initial = createInitialCd1VisionState('2026-12-16T00:00:00.000Z');

    // Invalid GeoJSON & > 1000 features cap
    expect(ingestQFieldGeoJsonCollection(null, initial, survey.localOrigin).validGeoJson).toBe(false);
    expect(
      ingestQFieldGeoJsonCollection(
        { type: 'FeatureCollection', features: new Array(1001).fill({}) },
        initial,
        survey.localOrigin
      ).validGeoJson
    ).toBe(false);

    // Empty collection without name
    const emptyRes = ingestQFieldGeoJsonCollection(
      { type: 'FeatureCollection', features: [] },
      initial,
      survey.localOrigin,
      '2026-12-16T12:00:00.000Z'
    );
    expect(emptyRes.validGeoJson).toBe(true);
    expect(emptyRes.importedCount).toBe(0);
    expect(emptyRes.batch?.archiveFilename).toBe('qfield_capture.geojson');

    // Mixed valid + skipped features covering every branch
    const res = ingestQFieldGeoJsonCollection(
      {
        type: 'FeatureCollection',
        name: 'CD1_BlocoA_QField',
        features: [
          null,
          { geometry: { type: 'Polygon', coordinates: [] } },
          { geometry: { type: 'Point', coordinates: ['invalid', -23.5] } },
          { geometry: { type: 'Point', coordinates: [-46.77, 120] } },
          // Validated engineering elevation + metric scale -> PASS
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-46.7712, -23.5089, 742.5] },
            properties: {
              label: 'Pilar QField A1',
              objectClass: 'pilar',
              sectorId: 'BUILDING_A_LEVEL_01',
              ocrText: 'PIL-A1',
              scaleSituation: 'known-scale-target',
              measurementMethod: 'apriltag-target',
              widthM: '0,60',
              heightM: '9.0',
              depthM: '0.60',
              uncertaintyMm: '12',
              maxToleranceMm: 25,
              sourcePhotoId: 'PH-QF-1',
              photoFilename: 'IMG_QF_01.jpg',
              photoSha256: SAMPLE_SHA,
              verticalDatumSource: 'gnss-rtk-geoid',
              verticalDatumCode: 'SIRGAS2000-IMBITUBA',
              claimedMetricApproved: true,
            },
          },
          // Unvalidated Google Earth / GNSS altitude + invalid enums -> fallback & UNVERIFIED
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-46.7715, -23.5091] },
            properties: {
              objectClass: 'desconhecida',
              sectorId: 'SETOR_INVALIDO',
              scaleSituation: 'invalida',
              measurementMethod: 'invalido',
              elevationM: 745.2,
              widthM: 'nao-numero',
            },
          },
          // Feature with missing properties object
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-46.7718, -23.5092] },
          },
        ],
      },
      initial,
      survey.localOrigin,
      '2026-12-16T12:15:00.000Z'
    );

    expect(res.validGeoJson).toBe(true);
    expect(res.importedCount).toBe(3);
    expect(res.skippedCount).toBe(4);
    expect(res.batch?.archiveFilename).toBe('CD1_BlocoA_QField.geojson');
    expect(res.objectsCreated[0].validationStatus).toBe('PASS');
    expect(res.objectsCreated[0].gisPosition.elevationM).toBe(742.5);
    expect(res.objectsCreated[1].validationStatus).toBe('UNVERIFIED');
    expect(res.objectsCreated[1].gisPosition.elevationM).toBeNull();
    expect(res.objectsCreated[1].validationNotes).toContain('Bloqueado pelo critério VUC');

    // Export GeoJSON for Android QField (includes site ref, GNSS photos PASS + UNVERIFIED, and objects with/without localXY)
    const exported = exportCd1QFieldGeoJson({
      ...res.nextState,
      photos: [
        makePhoto({ id: 'PH-PASS', scaleSituation: 'known-scale-target' }),
        makePhoto({ id: 'PH-UNV', scaleSituation: 'no-metric-reference' }),
        makePhoto({
          id: 'PH-NOGNSS',
          exif: { ...makePhoto().exif, hasGnss: false, gpsLatitudeDeg: null, gpsLongitudeDeg: null },
        }),
      ],
      objects: [
        ...res.objectsCreated,
        makeObject({
          id: 'VOBJ-NULL-XY',
          gisPosition: {
            sectorId: 'BUILDING_A_LEVEL_00',
            sirgasEastingM: null,
            sirgasNorthingM: null,
            localXM: null,
            localYM: null,
            elevationM: null,
            crs: 'EPSG:31983',
          },
        }),
      ],
    });

    expect(exported.type).toBe('FeatureCollection');
    expect(exported.features.some((f) => f.properties.featureKind === 'site-reference')).toBe(true);
    expect(exported.features.filter((f) => f.properties.featureKind === 'vision-photo-gnss')).toHaveLength(2);
    expect(exported.features.filter((f) => f.properties.featureKind === 'vision-object')).toHaveLength(4);
  });
});
