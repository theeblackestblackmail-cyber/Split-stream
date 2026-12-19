import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree } from 'lucide-react';
import { ANDROID_PROJECT_FILES, AndroidProjectFile } from '../data/androidProjectFiles';

interface AndroidCodeExplorerProps {
  onDownloadZip: () => void;
}

const GROUP_ORDER: AndroidProjectFile['group'][] = [
  'Audio Engine (Tier 1)',
  'Routing & Shizuku (Tier 2)',
  'Services & Tile',
  'Jetpack Compose UI',
  'Gradle & Manifest',
];

export const AndroidCodeExplorer: React.FC<AndroidCodeExplorerProps> = ({ onDownloadZip }) => {
  const [selectedId, setSelectedId] = useState<string>(ANDROID_PROJECT_FILES[0].id);
  const [copied, setCopied] = useState(false);

  const activeFile = useMemo(
    () => ANDROID_PROJECT_FILES.find((f) => f.id === selectedId) ?? ANDROID_PROJECT_FILES[0],
    [selectedId]
  );

  const groupedFiles = useMemo(() => {
    return GROUP_ORDER.map((group) => ({
      group,
      files: ANDROID_PROJECT_FILES.filter((f) => f.group === group),
    }));
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy if clipboard restricted
    }
  };

  const lines = activeFile.content.split('\n');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Sidebar: Project Tree */}
      <aside className="lg:col-span-4 xl:col-span-3 rounded-3xl bg-[#14171D] border border-white/[0.08] p-4 space-y-4">
        <div className="flex items-center justify-between px-2 pt-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <FolderTree className="w-4 h-4 text-[#60A5FA]" />
            Android Studio Project
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {ANDROID_PROJECT_FILES.length} files
          </span>
        </div>

        <div className="space-y-4 max-h-[65vh] overflow-y-auto code-scroll pr-1">
          {groupedFiles.map(({ group, files }) => (
            <div key={group}>
              <div className="px-2 pb-1.5 text-xs font-semibold text-slate-400">{group}</div>
              <div className="space-y-0.5">
                {files.map((file) => {
                  const isActive = file.id === activeFile.id;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => setSelectedId(file.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors ${
                        isActive
                          ? 'bg-[#3B82F6]/15 text-white'
                          : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <FileCode2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-[#60A5FA]' : 'text-slate-500'
                        }`}
                      />
                      <span className="truncate">{file.shortName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onDownloadZip}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#3B82F6] hover:bg-[#2563EB] text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export Android Studio .zip
          </button>
        </div>
      </aside>

      {/* Right Code Viewer */}
      <section className="lg:col-span-8 xl:col-span-9 rounded-3xl bg-[#14171D] border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white font-mono truncate">
              {activeFile.path}
            </h2>
            <p className="text-xs text-slate-400 mt-1">{activeFile.summary}</p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1E2430] hover:bg-[#272F3F] text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-300" />
                Copy file
              </>
            )}
          </button>
        </div>

        <div className="bg-[#0B0D12] overflow-auto max-h-[68vh] code-scroll p-4">
          <pre className="text-xs leading-6 font-mono text-slate-200">
            {lines.map((line, index) => (
              <div key={index} className="flex">
                <span className="w-10 pr-4 text-right select-none text-slate-600 tabular-nums shrink-0">
                  {index + 1}
                </span>
                <span className="whitespace-pre">{line || ' '}</span>
              </div>
            ))}
          </pre>
        </div>
      </section>
    </div>
  );
};
