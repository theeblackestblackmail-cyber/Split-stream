import { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, Download, Headphones, Layers, SlidersHorizontal } from 'lucide-react';
import { AudioMeterSnapshot, DualWebAudioEngine, StreamId } from './audio/DualWebAudioEngine';
import { AndroidCodeExplorer } from './components/AndroidCodeExplorer';
import { ExternalAppsPanel } from './components/ExternalAppsPanel';
import { MediaSourceModal } from './components/MediaSourceModal';
import { DeviceTransportIcon, OutputDeviceSheet } from './components/OutputDeviceSheet';
import { PodSplitCard } from './components/PodSplitCard';
import { StreamPlayerCard } from './components/StreamPlayerCard';
import { SystemTilePanel } from './components/SystemTilePanel';
import { ANDROID_PROJECT_FILES } from './data/androidProjectFiles';
import {
  AppTab,
  AudioDevice,
  ExternalAppSession,
  ShizukuMode,
  StreamSlotState,
} from './types/audio';
import { buildZipBlob } from './utils/zipExporter';

const COVER_A_URL = '/src/assets/images/cover_stream_a_1796745698994.jpg';
const COVER_B_URL = '/src/assets/images/cover_stream_b_1796745699237.jpg';

const BASE_DEVICES: AudioDevice[] = [
  {
    id: 'galaxy-buds-3',
    name: 'Galaxy Buds3 Pro',
    transport: 'le_audio',
    codecLabel: 'LE Audio · LC3',
    sampleRateLabel: '48 kHz',
    batteryPercent: 86,
  },
  {
    id: 'living-room-speaker',
    name: 'Living Room Speaker',
    transport: 'a2dp',
    codecLabel: 'Classic A2DP · AAC',
    sampleRateLabel: '44.1 kHz',
    batteryPercent: 64,
  },
  {
    id: 'usb-c-dac',
    name: 'USB-C DAC Headphones',
    transport: 'usb_wired',
    codecLabel: 'USB Audio · PCM',
    sampleRateLabel: '96 kHz',
  },
  {
    id: 'phone-speaker',
    name: 'Phone Speaker',
    transport: 'speaker',
    codecLabel: 'Built-in Stereo',
    sampleRateLabel: '48 kHz',
  },
];

const INITIAL_EXTERNAL_APPS: ExternalAppSession[] = [
  {
    packageName: 'com.spotify.music',
    appName: 'Spotify',
    trackTitle: 'Late Night Coding Radio',
    subtitle: 'MediaSessionManager · Active',
    uid: 10284,
    isPlaying: true,
    assignedDeviceId: 'living-room-speaker',
  },
  {
    packageName: 'com.zhiliaoapp.musically',
    appName: 'TikTok',
    trackTitle: 'For You Feed Audio',
    subtitle: 'AudioPlaybackConfiguration',
    uid: 10319,
    isPlaying: false,
    assignedDeviceId: 'phone-speaker',
  },
  {
    packageName: 'com.google.android.youtube',
    appName: 'YouTube',
    trackTitle: 'Android Audio Architecture Deep Dive',
    subtitle: 'MediaSessionManager · Active',
    uid: 10192,
    isPlaying: false,
    assignedDeviceId: 'galaxy-buds-3',
  },
];

export default function App() {
  const engineRef = useRef<DualWebAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new DualWebAudioEngine();
  }

  const [activeTab, setActiveTab] = useState<AppTab>('output');
  const [devices, setDevices] = useState<AudioDevice[]>(BASE_DEVICES);
  const [isLeAudioSupported, setIsLeAudioSupported] = useState(true);
  const [shizukuMode, setShizukuMode] = useState<ShizukuMode>('authorized');
  const [externalDiagnostic, setExternalDiagnostic] = useState<string | null>(null);

  const [streamA, setStreamA] = useState<StreamSlotState>({
    id: 'A',
    title: 'Midnight Architecture',
    artistOrSource: 'Built-in Lo-Fi Synth',
    sourceType: 'demo',
    artworkUrl: COVER_A_URL,
    isPlaying: false,
    volume: 0.82,
    deviceId: 'galaxy-buds-3',
    panMode: 'stereo',
  });

  const [streamB, setStreamB] = useState<StreamSlotState>({
    id: 'B',
    title: 'Studio Pulse Sessions',
    artistOrSource: 'Built-in Rhythmic Synth',
    sourceType: 'demo',
    artworkUrl: COVER_B_URL,
    isPlaying: false,
    volume: 0.76,
    deviceId: 'phone-speaker',
    panMode: 'stereo',
  });

  const [podSplitEnabled, setPodSplitEnabled] = useState(false);
  const [podSplitSwapped, setPodSplitSwapped] = useState(false);
  const [externalApps, setExternalApps] = useState<ExternalAppSession[]>(INITIAL_EXTERNAL_APPS);

  const [meters, setMeters] = useState<AudioMeterSnapshot>({
    streamALevel: 0,
    streamBLevel: 0,
    leftEarLevel: 0,
    rightEarLevel: 0,
  });

  // Output Device Bottom Sheet Target
  const [outputSheetTarget, setOutputSheetTarget] = useState<
    | { kind: 'stream'; slot: StreamId }
    | { kind: 'external'; packageName: string }
    | null
  >(null);

  // Media Source Loader Modal Target
  const [sourceModalSlot, setSourceModalSlot] = useState<StreamId | null>(null);

  // Discover real browser audio output devices if exposed by Chromium/Edge
  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    void navigator.mediaDevices
      .enumerateDevices()
      .then((list) => {
        const realOutputs = list.filter(
          (d) => d.kind === 'audiooutput' && d.deviceId !== 'default' && d.label.trim().length > 0
        );
        if (realOutputs.length > 0) {
          const mapped: AudioDevice[] = realOutputs.slice(0, 2).map((d, idx) => ({
            id: `browser-sink-${idx}`,
            name: d.label,
            transport: 'usb_wired',
            codecLabel: 'Browser Output Sink',
            sampleRateLabel: '48 kHz',
            browserSinkId: d.deviceId,
          }));
          setDevices([...BASE_DEVICES, ...mapped]);
        }
      })
      .catch(() => {
        // Ignore browser permission restrictions cleanly
      });
  }, []);

  // Poll live Web Audio RMS meters smoothly while either stream is playing
  useEffect(() => {
    let frameId = 0;
    const tick = () => {
      if (engineRef.current) {
        setMeters(engineRef.current.getMeterSnapshot());
      }
      frameId = window.requestAnimationFrame(tick);
    };
    if (streamA.isPlaying || streamB.isPlaying) {
      frameId = window.requestAnimationFrame(tick);
    } else {
      setMeters({ streamALevel: 0, streamBLevel: 0, leftEarLevel: 0, rightEarLevel: 0 });
    }
    return () => {
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [streamA.isPlaying, streamB.isPlaying]);

  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  const syncPanModes = (enabled: boolean, swapped: boolean) => {
    const panA = !enabled ? 'stereo' : swapped ? 'right' : 'left';
    const panB = !enabled ? 'stereo' : swapped ? 'left' : 'right';
    engineRef.current?.setPanMode('A', panA);
    engineRef.current?.setPanMode('B', panB);
    setStreamA((prev) => ({ ...prev, panMode: panA }));
    setStreamB((prev) => ({ ...prev, panMode: panB }));
  };

  const handleTogglePlay = (slot: StreamId) => {
    if (slot === 'A') {
      const next = !streamA.isPlaying;
      engineRef.current?.setPlaying('A', next);
      engineRef.current?.setVolume('A', streamA.volume);
      engineRef.current?.setPanMode('A', streamA.panMode);
      setStreamA((prev) => ({ ...prev, isPlaying: next }));
    } else {
      const next = !streamB.isPlaying;
      engineRef.current?.setPlaying('B', next);
      engineRef.current?.setVolume('B', streamB.volume);
      engineRef.current?.setPanMode('B', streamB.panMode);
      setStreamB((prev) => ({ ...prev, isPlaying: next }));
    }
  };

  const handleVolumeChange = (slot: StreamId, volume: number) => {
    engineRef.current?.setVolume(slot, volume);
    if (slot === 'A') {
      setStreamA((prev) => ({ ...prev, volume }));
    } else {
      setStreamB((prev) => ({ ...prev, volume }));
    }
  };

  const handleTogglePodSplit = () => {
    const next = !podSplitEnabled;
    setPodSplitEnabled(next);
    syncPanModes(next, podSplitSwapped);
    // When enabling Pod Split Mode, target the same stereo headset by default
    if (next) {
      setStreamA((prev) => ({ ...prev, deviceId: 'galaxy-buds-3' }));
      setStreamB((prev) => ({ ...prev, deviceId: 'galaxy-buds-3' }));
    }
  };

  const handleSwapPodChannels = () => {
    const nextSwapped = !podSplitSwapped;
    setPodSplitSwapped(nextSwapped);
    syncPanModes(podSplitEnabled, nextSwapped);
  };

  const handleLoadLocalFile = (slot: StreamId, file: File) => {
    const objectUrl = URL.createObjectURL(file);
    engineRef.current?.loadMediaUrl(slot, objectUrl);
    const updater = (prev: StreamSlotState): StreamSlotState => ({
      ...prev,
      title: file.name.replace(/\.[^/.]+$/, ''),
      artistOrSource: 'Local File · ExoPlayer',
      sourceType: 'local_file',
      isPlaying: true,
      webviewUrl: undefined,
    });
    if (slot === 'A') setStreamA(updater);
    else setStreamB(updater);
  };

  const handleLoadDirectUrl = (slot: StreamId, url: string, title: string) => {
    engineRef.current?.loadMediaUrl(slot, url);
    const updater = (prev: StreamSlotState): StreamSlotState => ({
      ...prev,
      title,
      artistOrSource: 'Direct Media URL',
      sourceType: 'direct_url',
      isPlaying: true,
      webviewUrl: undefined,
    });
    if (slot === 'A') setStreamA(updater);
    else setStreamB(updater);
  };

  const handleLoadWebView = (slot: StreamId, url: string) => {
    engineRef.current?.setPlaying(slot, false);
    const updater = (prev: StreamSlotState): StreamSlotState => ({
      ...prev,
      title: new URL(url).hostname,
      artistOrSource: 'Embedded WebView',
      sourceType: 'webview',
      isPlaying: false,
      webviewUrl: url,
    });
    if (slot === 'A') setStreamA(updater);
    else setStreamB(updater);
  };

  const handleRestoreDemo = (slot: StreamId) => {
    engineRef.current?.resetToBuiltInDemo(slot, true);
    if (slot === 'A') {
      setStreamA((prev) => ({
        ...prev,
        title: 'Midnight Architecture',
        artistOrSource: 'Built-in Lo-Fi Synth',
        sourceType: 'demo',
        isPlaying: true,
        webviewUrl: undefined,
      }));
    } else {
      setStreamB((prev) => ({
        ...prev,
        title: 'Studio Pulse Sessions',
        artistOrSource: 'Built-in Rhythmic Synth',
        sourceType: 'demo',
        isPlaying: true,
        webviewUrl: undefined,
      }));
    }
  };

  const handleSelectOutputDevice = (device: AudioDevice) => {
    if (!outputSheetTarget) return;

    if (outputSheetTarget.kind === 'stream') {
      const slot = outputSheetTarget.slot;
      if (device.browserSinkId) {
        void engineRef.current?.setSinkDevice(slot, device.browserSinkId);
      }
      if (slot === 'A') {
        setStreamA((prev) => ({ ...prev, deviceId: device.id }));
      } else {
        setStreamB((prev) => ({ ...prev, deviceId: device.id }));
      }
    } else {
      const app = externalApps.find((a) => a.packageName === outputSheetTarget.packageName);
      if (!app) return;

      if (shizukuMode !== 'authorized') {
        setExternalDiagnostic(
          `Shizuku is ${shizukuMode.replace('_', ' ')}. Android blocks non-privileged apps from rerouting ${app.appName} directly — use Samsung Separate App Sound or authorize Shizuku.`
        );
        return;
      }

      if (!isLeAudioSupported && device.transport === 'a2dp') {
        setExternalDiagnostic(
          `Dispatched Shizuku UID ${app.uid} policy for ${app.appName} → ${device.name}. Note: Classic A2DP only allows 1 active BT sink simultaneously unless LE Audio or Samsung Dual Audio is enabled.`
        );
      } else {
        setExternalDiagnostic(
          `Shizuku UID ${app.uid} routing policy applied: ${app.appName} → ${device.name} (${device.codecLabel}).`
        );
      }

      setExternalApps((prev) =>
        prev.map((item) =>
          item.packageName === app.packageName ? { ...item, assignedDeviceId: device.id } : item
        )
      );
    }
  };

  const handleDownloadAndroidProject = () => {
    const blob = buildZipBlob(
      ANDROID_PROJECT_FILES.map((file) => ({
        path: file.path,
        content: file.content,
      }))
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SplitStreamAudio-AndroidStudio.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const deviceA = useMemo(
    () => devices.find((d) => d.id === streamA.deviceId) ?? devices[0],
    [devices, streamA.deviceId]
  );
  const deviceB = useMemo(
    () => devices.find((d) => d.id === streamB.deviceId) ?? devices[devices.length - 1],
    [devices, streamB.deviceId]
  );

  const outputSheetProps = useMemo(() => {
    if (!outputSheetTarget) return null;
    if (outputSheetTarget.kind === 'stream') {
      const isA = outputSheetTarget.slot === 'A';
      return {
        targetLabel: `Stream ${outputSheetTarget.slot}`,
        selectedDeviceId: isA ? streamA.deviceId : streamB.deviceId,
        otherStreamDeviceId: isA ? streamB.deviceId : streamA.deviceId,
      };
    }
    const app = externalApps.find((a) => a.packageName === outputSheetTarget.packageName);
    return {
      targetLabel: app?.appName ?? 'External App',
      selectedDeviceId: app?.assignedDeviceId ?? devices[0].id,
      otherStreamDeviceId: undefined,
    };
  }, [outputSheetTarget, streamA.deviceId, streamB.deviceId, externalApps, devices]);

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'output', label: 'Media Output' },
    { id: 'external', label: 'External Apps' },
    { id: 'tile', label: 'System Tile' },
    { id: 'code', label: 'Android Code' },
  ];

  return (
    <div className="min-h-screen bg-[#090B0E] text-[#F1F5F9] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#090B0E]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('output')}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 text-left"
          >
            SplitStream Audio
          </button>

          {/* Zone 2: 4 clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-white border-[#3B82F6]'
                      : 'text-slate-400 border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadAndroidProject}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Download Android Project</span>
              <span className="sm:hidden">Export ZIP</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace Canvas */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12">
        {/* Connected Audio Devices Header Bar (Always visible on Media Output & External Apps) */}
        {(activeTab === 'output' || activeTab === 'external') && (
          <section className="mb-7" aria-label="Connected audio devices">
            <div className="flex items-end justify-between gap-4 mb-3.5 flex-wrap">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
                  {activeTab === 'output' ? 'Media output' : 'External app routing'}
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  {activeTab === 'output'
                    ? 'Play two streams simultaneously across separate devices or isolate them to Left and Right earbuds.'
                    : 'Inspect active external media sessions, Bluetooth LE Audio support, and Shizuku / One UI companion routing.'}
                </p>
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                {devices.length} outputs detected · {isLeAudioSupported ? 'LE Audio Ready' : 'Classic A2DP'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {devices.slice(0, 4).map((device) => {
                const usedByA = streamA.deviceId === device.id;
                const usedByB = streamB.deviceId === device.id;
                const activeCount = (usedByA ? 1 : 0) + (usedByB ? 1 : 0);

                return (
                  <button
                    key={device.id}
                    type="button"
                    onClick={() => setOutputSheetTarget({ kind: 'stream', slot: 'A' })}
                    className={`text-left rounded-2xl p-4 border transition-colors ${
                      activeCount > 0
                        ? 'bg-[#171C26] border-[#3B82F6]/45'
                        : 'bg-[#14171D] border-white/[0.08] hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <DeviceTransportIcon
                        transport={device.transport}
                        className={`w-5 h-5 ${activeCount > 0 ? 'text-[#60A5FA]' : 'text-slate-400'}`}
                      />
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        {typeof device.batteryPercent === 'number'
                          ? `${device.batteryPercent}%`
                          : device.sampleRateLabel}
                      </span>
                    </div>
                    <div className="mt-3 text-sm font-semibold text-white truncate">
                      {device.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400 truncate">
                      {device.codecLabel}
                      {usedByA && usedByB
                        ? ' · Streams A & B'
                        : usedByA
                          ? ' · Stream A'
                          : usedByB
                            ? ' · Stream B'
                            : ''}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 1: Media Output (Primary Dual-Stream Panel + Pod Split + Companion) */}
        {activeTab === 'output' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Active Dual-Stream Cards (Tier 1 Zero-Root ExoPlayer) */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300">
                  Active Dual Streams (Tier 1 · Zero Root)
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    const shouldPlay = !(streamA.isPlaying && streamB.isPlaying);
                    engineRef.current?.setPlaying('A', shouldPlay);
                    engineRef.current?.setPlaying('B', shouldPlay);
                    engineRef.current?.setVolume('A', streamA.volume);
                    engineRef.current?.setVolume('B', streamB.volume);
                    engineRef.current?.setPanMode('A', streamA.panMode);
                    engineRef.current?.setPanMode('B', streamB.panMode);
                    setStreamA((prev) => ({ ...prev, isPlaying: shouldPlay }));
                    setStreamB((prev) => ({ ...prev, isPlaying: shouldPlay }));
                  }}
                  className="text-xs font-medium text-[#60A5FA] hover:text-white transition-colors whitespace-nowrap"
                >
                  {streamA.isPlaying && streamB.isPlaying ? 'Pause both streams' : 'Play both streams'}
                </button>
              </div>

              <StreamPlayerCard
                stream={streamA}
                assignedDevice={deviceA}
                audioLevel={meters.streamALevel}
                accentHex="#38BDF8"
                onTogglePlay={() => handleTogglePlay('A')}
                onVolumeChange={(v) => handleVolumeChange('A', v)}
                onOpenOutputPicker={() => setOutputSheetTarget({ kind: 'stream', slot: 'A' })}
                onOpenSourceModal={() => setSourceModalSlot('A')}
                onCloseWebView={() => handleRestoreDemo('A')}
              />

              <StreamPlayerCard
                stream={streamB}
                assignedDevice={deviceB}
                audioLevel={meters.streamBLevel}
                accentHex="#F59E0B"
                onTogglePlay={() => handleTogglePlay('B')}
                onVolumeChange={(v) => handleVolumeChange('B', v)}
                onOpenOutputPicker={() => setOutputSheetTarget({ kind: 'stream', slot: 'B' })}
                onOpenSourceModal={() => setSourceModalSlot('B')}
                onCloseWebView={() => handleRestoreDemo('B')}
              />
            </div>

            {/* Right Column: Pod Split Mode Card + Tier 2 Companion Snapshot */}
            <div className="lg:col-span-5 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-300">
                  Earbud Channel Split &amp; Companion
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('code')}
                  className="text-xs font-medium text-[#60A5FA] hover:text-white transition-colors whitespace-nowrap"
                >
                  Inspect Kotlin code
                </button>
              </div>

              <PodSplitCard
                enabled={podSplitEnabled}
                swapped={podSplitSwapped}
                streamATitle={streamA.title}
                streamBTitle={streamB.title}
                leftEarLevel={meters.leftEarLevel}
                rightEarLevel={meters.rightEarLevel}
                onToggle={handleTogglePodSplit}
                onSwap={handleSwapPodChannels}
              />

              <ExternalAppsPanel
                compact
                devices={devices}
                externalApps={externalApps}
                shizukuMode={shizukuMode}
                isLeAudioSupported={isLeAudioSupported}
                onChangeShizukuMode={(mode) => {
                  setShizukuMode(mode);
                  setExternalDiagnostic(null);
                }}
                onToggleLeAudio={() => setIsLeAudioSupported((v) => !v)}
                onPickExternalDevice={(app) =>
                  setOutputSheetTarget({ kind: 'external', packageName: app.packageName })
                }
                diagnosticMessage={externalDiagnostic}
                onTriggerCompanionShortcut={(label) =>
                  setExternalDiagnostic(
                    `Opened Android system shortcut: ${label}. On Samsung Galaxy devices this launches natively without root.`
                  )
                }
              />
            </div>
          </div>
        )}

        {/* TAB 2: Full External Apps & Tier 2 Architecture */}
        {activeTab === 'external' && (
          <ExternalAppsPanel
            devices={devices}
            externalApps={externalApps}
            shizukuMode={shizukuMode}
            isLeAudioSupported={isLeAudioSupported}
            onChangeShizukuMode={(mode) => {
              setShizukuMode(mode);
              setExternalDiagnostic(null);
            }}
            onToggleLeAudio={() => setIsLeAudioSupported((v) => !v)}
            onPickExternalDevice={(app) =>
              setOutputSheetTarget({ kind: 'external', packageName: app.packageName })
            }
            diagnosticMessage={externalDiagnostic}
            onTriggerCompanionShortcut={(label) =>
              setExternalDiagnostic(
                `Dispatched native Android Intent for ${label}.`
              )
            }
          />
        )}

        {/* TAB 3: Quick Settings Tile & Foreground Service Preview */}
        {activeTab === 'tile' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                System tile &amp; foreground service
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Preview SplitStreamTileService in the Quick Settings shade, the persistent MediaPlayback notification, and Android 13–15 permissions.
              </p>
            </div>
            <SystemTilePanel
              streamA={streamA}
              streamB={streamB}
              deviceA={deviceA}
              deviceB={deviceB}
              podSplitEnabled={podSplitEnabled}
              onOpenPanelFromTile={() => setActiveTab('output')}
              onTogglePlayA={() => handleTogglePlay('A')}
              onTogglePlayB={() => handleTogglePlay('B')}
            />
          </div>
        )}

        {/* TAB 4: Complete Native Android Studio Kotlin + Compose Project */}
        {activeTab === 'code' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Native Android Kotlin &amp; Jetpack Compose project
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Complete MVVM Android Studio project with Media3 ExoPlayer, ChannelSplitAudioProcessor, ShizukuRouterHelper, TileService, and Material 3 UI.
              </p>
            </div>
            <AndroidCodeExplorer onDownloadZip={handleDownloadAndroidProject} />
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (under 15% mobile sticky cap, 44px+ hit targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0D1015]/95 backdrop-blur-md border-t border-white/[0.08]"
      >
        <div className="grid grid-cols-4 h-16">
          {[
            { id: 'output' as AppTab, label: 'Output', icon: Headphones },
            { id: 'external' as AppTab, label: 'Apps', icon: Layers },
            { id: 'tile' as AppTab, label: 'QS Tile', icon: SlidersHorizontal },
            { id: 'code' as AppTab, label: 'Kotlin', icon: Code2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  active ? 'text-[#60A5FA]' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Output Device Bottom Sheet */}
      {outputSheetProps && (
        <OutputDeviceSheet
          isOpen={Boolean(outputSheetTarget)}
          targetLabel={outputSheetProps.targetLabel}
          devices={devices}
          selectedDeviceId={outputSheetProps.selectedDeviceId}
          otherStreamDeviceId={outputSheetProps.otherStreamDeviceId}
          isLeAudioSupported={isLeAudioSupported}
          onSelect={handleSelectOutputDevice}
          onClose={() => setOutputSheetTarget(null)}
        />
      )}

      {/* Media Source Loader Modal */}
      {sourceModalSlot && (
        <MediaSourceModal
          isOpen={Boolean(sourceModalSlot)}
          slot={sourceModalSlot}
          onClose={() => setSourceModalSlot(null)}
          onLoadFile={handleLoadLocalFile}
          onLoadDirectUrl={handleLoadDirectUrl}
          onLoadWebView={handleLoadWebView}
          onRestoreDemo={handleRestoreDemo}
        />
      )}
    </div>
  );
}
