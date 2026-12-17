import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import {
  detectPlatformOnboardProfile,
  type HostEnvironmentSignals,
} from '../src/kernel/platformOnboard';

function baseSignals(overrides: Partial<HostEnvironmentSignals> = {}): HostEnvironmentSignals {
  return {
    platform: 'linux',
    arch: 'x64',
    distro: 'Debian GNU/Linux 13 (trixie)',
    nodeVersion: '22.23.5',
    nodeExecPath: '/usr/local/node22/bin/node',
    cpuCount: 8,
    totalMemoryMiB: 16384,
    freeMemoryMiB: 10240,
    ...overrides,
  };
}

describe('platformOnboard multi-platform auto-detector (Mobile/Desktop/VM/Container/Server)', () => {
  it('auto-detects Android Termux / proot MOBILE_LITE and catches Termux Node conflict', () => {
    const cleanMobile = detectPlatformOnboardProfile(
      baseSignals({
        arch: 'arm64',
        cpuCount: 8,
        totalMemoryMiB: 4096,
        freeMemoryMiB: 1200,
        isProot: true,
        androidRootPresent: true,
        nodeExecPath: '/usr/local/node22/bin/node',
      })
    );
    expect(cleanMobile.profile).toBe('mobile-lite');
    expect(cleanMobile.category).toBe('mobile');
    expect(cleanMobile.hypervisor).toBe('proot');
    expect(cleanMobile.supported).toBe(true);
    expect(cleanMobile.nodeSupported).toBe(true);
    expect(cleanMobile.termuxNodeConflict).toBe(false);
    expect(cleanMobile.recommendedHeapMb).toBe(384);
    expect(cleanMobile.recommendedWorkers).toBe(1);
    expect(cleanMobile.recommendedStepTimeoutMs).toBe(90000);
    expect(cleanMobile.cd1Role).toBe('field-capture-lite');
    expect(cleanMobile.recommendedStartCommand).toContain('/usr/local/node22/bin');

    const conflictMobile = detectPlatformOnboardProfile(
      baseSignals({
        arch: 'arm64',
        prefixEnv: '/data/data/com.termux/files/usr',
        nodeExecPath: '/data/data/com.termux/files/usr/bin/node',
        nodeVersion: 'v20.11.0',
      })
    );
    expect(conflictMobile.profile).toBe('mobile-lite');
    expect(conflictMobile.termuxNodeConflict).toBe(true);
    expect(conflictMobile.nodeSupported).toBe(false);
    expect(conflictMobile.notes.some((n) => n.includes('CONFLITO DETECTADO'))).toBe(true);
  });

  it('auto-detects Desktop platforms: Linux Desktop, Windows Desktop, WSL2, macOS Apple Silicon & Intel', () => {
    const linuxDesk = detectPlatformOnboardProfile(
      baseSignals({
        hasDesktopDisplay: true,
        hasGpuDevice: true,
      })
    );
    expect(linuxDesk.profile).toBe('linux-desktop');
    expect(linuxDesk.category).toBe('desktop');
    expect(linuxDesk.hypervisor).toBe('none');
    expect(linuxDesk.cd1Role).toBe('workstation-cad-cam');
    expect(linuxDesk.notes.some((n) => n.includes('GPU detectada'))).toBe(true);

    const wsl2 = detectPlatformOnboardProfile(
      baseSignals({
        procVersion: 'Linux version 5.15.153.1-microsoft-standard-WSL2',
      })
    );
    expect(wsl2.profile).toBe('wsl2-desktop');
    expect(wsl2.hypervisor).toBe('wsl2');

    const win = detectPlatformOnboardProfile(
      baseSignals({
        platform: 'win32',
        arch: 'x64',
        distro: 'Windows_NT',
      })
    );
    expect(win.profile).toBe('windows-desktop');
    expect(win.recommendedStartCommand).toContain('set NODE_OPTIONS=');

    const macArm = detectPlatformOnboardProfile(
      baseSignals({
        platform: 'darwin',
        arch: 'arm64',
        distro: 'macOS 15.2',
      })
    );
    expect(macArm.profile).toBe('macos-desktop');
    expect(macArm.label).toContain('Apple Silicon');

    const macIntel = detectPlatformOnboardProfile(
      baseSignals({
        platform: 'darwin',
        arch: 'x64',
        distro: 'macOS 14.7',
      })
    );
    expect(macIntel.profile).toBe('macos-desktop');
    expect(macIntel.label).toContain('Intel');
  });

  it('auto-detects VMs (KVM/QEMU, VMware, VirtualBox, Hyper-V, Xen, Parallels, cpu hypervisor flag)', () => {
    const cases: Array<[Partial<HostEnvironmentSignals>, string]> = [
      [{ dmiVendor: 'QEMU', dmiProduct: 'Standard PC (Q35 + ICH9)' }, 'kvm-qemu'],
      [{ systemdDetectVirt: 'vmware' }, 'vmware'],
      [{ dmiProduct: 'VirtualBox' }, 'virtualbox'],
      [{ dmiVendor: 'Microsoft Corporation', dmiProduct: 'Virtual Machine' }, 'hyper-v'],
      [{ systemdDetectVirt: 'xen' }, 'xen'],
      [{ dmiVendor: 'Parallels Software International Inc.' }, 'parallels'],
      [{ cpuInfo: 'flags : fpu vme de pse tsc msr pae mce cx8 hypervisor' }, 'kvm-qemu'],
    ];

    for (const [override, expectedHv] of cases) {
      const res = detectPlatformOnboardProfile(baseSignals(override));
      expect(res.profile).toBe('linux-vm');
      expect(res.category).toBe('vm');
      expect(res.hypervisor).toBe(expectedHv);
      expect(res.cd1Role).toBe('compute-vision-gis-node');
      expect(res.recommendedHeapMb).toBeLessThanOrEqual(2048);
    }
  });

  it('auto-detects Containers (Docker, Podman, LXC, Cloud Sandbox) and Bare-Metal Servers (IBM x3550 M2 & headless)', () => {
    const docker = detectPlatformOnboardProfile(baseSignals({ hasDockerEnv: true }));
    expect(docker.profile).toBe('container-runtime');
    expect(docker.hypervisor).toBe('docker');

    const podman = detectPlatformOnboardProfile(baseSignals({ hasContainerEnv: true }));
    expect(podman.profile).toBe('container-runtime');
    expect(podman.hypervisor).toBe('podman');

    const lxc = detectPlatformOnboardProfile(baseSignals({ cgroupContent: '0::/lxc.payload.cd1' }));
    expect(lxc.profile).toBe('container-runtime');
    expect(lxc.hypervisor).toBe('lxc');

    const cloud = detectPlatformOnboardProfile(baseSignals({ isCiEnv: true }));
    expect(cloud.profile).toBe('container-runtime');
    expect(cloud.hypervisor).toBe('cloud-sandbox');

    const ibmServer = detectPlatformOnboardProfile(
      baseSignals({
        dmiVendor: 'IBM',
        dmiProduct: 'System x3550 M2 -[7946AC1]-',
        cpuCount: 16,
        totalMemoryMiB: 65536,
        freeMemoryMiB: 49152,
        hasDesktopDisplay: true,
      })
    );
    expect(ibmServer.profile).toBe('server-baremetal');
    expect(ibmServer.category).toBe('server');
    expect(ibmServer.label).toContain('x3550 M2');
    expect(ibmServer.cd1Role).toBe('compute-vision-gis-node');
    expect(ibmServer.recommendedHeapMb).toBe(4096);

    const powerEdge = detectPlatformOnboardProfile(
      baseSignals({
        dmiVendor: 'Dell Inc.',
        dmiProduct: 'PowerEdge R740',
        cpuCount: 1,
      })
    );
    expect(powerEdge.profile).toBe('server-baremetal');
    expect(powerEdge.recommendedWorkers).toBe(1);

    const genericHeadless = detectPlatformOnboardProfile(
      baseSignals({
        hasDesktopDisplay: false,
      })
    );
    expect(genericHeadless.profile).toBe('server-baremetal');
    expect(genericHeadless.label).toContain('Headless');
  });

  it('handles unsupported platforms, invalid Node strings, and executes real scripts/diagnose-environment.mjs', () => {
    const unsupported = detectPlatformOnboardProfile(
      baseSignals({
        platform: 'freebsd',
        arch: 'ppc64',
        nodeVersion: 'invalid',
        cpuCount: 0,
      })
    );
    expect(unsupported.profile).toBe('unsupported');
    expect(unsupported.supported).toBe(false);
    expect(unsupported.nodeSupported).toBe(false);
    expect(unsupported.vucHash).toMatch(/^VUC-/);

    const cliOut = execFileSync(process.execPath, ['scripts/diagnose-environment.mjs'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      timeout: 15000,
    });
    const parsed = JSON.parse(cliOut);
    expect(parsed.schema).toBe('parametrix.environment.v3');
    expect(parsed.platform.profile).toBeTruthy();
    expect(parsed.platform.category).toBeTruthy();
    expect(parsed.platform.hypervisor).toBeTruthy();
    expect(parsed.recommendations.heapMb).toBeGreaterThanOrEqual(384);
  });
});
