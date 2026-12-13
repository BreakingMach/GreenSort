import { bins } from '../lib/binLabels';
import { Apple, Milk, Cpu, Cylinder, GlassWater, Layers, List, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  BIN_ORDER,
  CLASS_DISPLAY_NAMES,
  DEFAULT_THRESHOLDS,
  WASTE_CLASSES,
  type BinId,
  type ClassThresholds,
  type WasteClass,
} from '../lib/modelConfig';
import type { SegregationEvent, TriggerDirection } from '../lib/tracker';
import type { InputMode } from './HeaderBar';

const binIcons: Record<BinId, LucideIcon> = {
  BIN_1_DEGRADABLE: Apple,
  BIN_2_PLASTIC: Milk,
  BIN_3_METAL: Cylinder,
  BIN_4_EWASTE: Cpu,
  REJECT_CHUTE: GlassWater,
};

interface TelemetryRailProps {
  binCounts: Record<BinId, number>;
  flashedBins: Partial<Record<BinId, number>>;
  events: SegregationEvent[];
  thresholds: ClassThresholds;
  triggerXRatio: number;
  triggerDirection: TriggerDirection;
  mode: InputMode;
  onThresholdChange: (cls: WasteClass, value: number) => void;
  onTriggerXChange: (value: number) => void;
  onTriggerDirectionChange: (direction: TriggerDirection) => void;
  onResetDefaults: () => void;
  onExportCsv: () => void;
}

export function TelemetryRail({
  binCounts,
  flashedBins,
  events,
  thresholds,
  triggerXRatio,
  triggerDirection,
  mode,
  onThresholdChange,
  onTriggerXChange,
  onTriggerDirectionChange,
  onResetDefaults,
  onExportCsv,
}: TelemetryRailProps) {
  const [calibrationOpen, setCalibrationOpen] = useState(false);

  const totalItems = BIN_ORDER.reduce((sum, binId) => sum + (binCounts[binId] ?? 0), 0);

  return (
    <>
      <aside>
        <section className="panel bins">
          <h2><Layers />{mode === 'image' ? 'Bins for this image' : 'Segregation bins'}</h2>
          {BIN_ORDER.map((id) => {
            const Icon = binIcons[id];
            const { name, destination, tone } = bins[id];
            return (
              <div className={tone} key={id} data-flash={Boolean(flashedBins[id])}>
                <Icon />
                <div>{name}<small>{destination}{id === 'BIN_1_DEGRADABLE' && ' · Organics, paper & cardboard'}</small></div>
                <strong>{binCounts[id] ?? 0}</strong>
              </div>
            );
          })}
          <footer>{mode === 'image' ? 'Total detected' : 'Total sorted'} <strong>{totalItems}</strong></footer>
        </section>

        {/* Collapsible Calibration Drawer (closed by default) */}
        <section className="panel calibration">
          <button
            type="button"
            onClick={() => setCalibrationOpen((prev) => !prev)}
            aria-expanded={calibrationOpen}
          >
            <div>
              <SlidersHorizontal />
              <span>
                Calibration
              </span>
            </div>
            {calibrationOpen ? (
              <ChevronUp />
            ) : (
              <ChevronDown />
            )}
          </button>

          {calibrationOpen && (
            <div className="settings">
              <div>
                <span>
                  Confidence thresholds
                </span>
                <button
                  type="button"
                  onClick={onResetDefaults}
                >
                  <RotateCcw />
                  <span>Reset Defaults</span>
                </button>
              </div>

              <div>
                {WASTE_CLASSES.map((cls) => {
                  const value = thresholds[cls];
                  const defaultVal = DEFAULT_THRESHOLDS[cls];
                  return (
                    <label key={cls}>
                      <div>
                        <span>{CLASS_DISPLAY_NAMES[cls]}</span>
                        <span>
                          {value.toFixed(2)}
                          {Math.abs(value - defaultVal) > 0.001 && (
                            <span> (default {defaultVal.toFixed(2)})</span>
                          )}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={0.9}
                        step={0.01}
                        value={value}
                        onChange={(e) => onThresholdChange(cls, Number.parseFloat(e.target.value))}
                      />
                    </label>
                  );
                })}
              </div>

              {mode !== 'image' && (
                <div>
                  <label>
                    <div>
                      <span>Virtual Gate Position</span>
                      <span>
                        {Math.round(triggerXRatio * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={0.85}
                      step={0.01}
                      value={triggerXRatio}
                      onChange={(e) => onTriggerXChange(Number.parseFloat(e.target.value))}
                    />
                  </label>

                  <div>
                    <span>Crossing Direction</span>
                    <div>
                      <button
                        type="button"
                        onClick={() => onTriggerDirectionChange('ltr')}
                        aria-pressed={triggerDirection === 'ltr'}
                      >
                        Left → Right
                      </button>
                      <button
                        type="button"
                        onClick={() => onTriggerDirectionChange('rtl')}
                        aria-pressed={triggerDirection === 'rtl'}
                      >
                        Right → Left
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </aside>

      <section className="panel log">
        <div className="panel-heading">
          <h2><List />{mode === 'image' ? 'Session log' : 'Detection log'} <small>({events.length})</small></h2>
          <button onClick={onExportCsv} disabled={!events.length}><Download />Export CSV</button>
        </div>
        <div className="table-wrap">
          <table aria-label="Detection log">
            <thead>
              <tr>
                <th>Time</th><th>Track ID</th><th>Waste category</th><th>Conf<span className="max-[650px]:hidden">idence</span><span className="min-[651px]:hidden">.</span></th>
                <th><span className="max-[650px]:hidden">Destination</span><span className="min-[651px]:hidden">Bin</span></th>
              </tr>
            </thead>
            <tbody>
              {!events.length && (
                <tr><td colSpan={5} className="empty">No gate crossings recorded yet.</td></tr>
              )}
              {events.map((ev) => (
                <tr key={ev.id}>
                  <td>{new Date(ev.timestamp).toLocaleTimeString([], {
                    hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit',
                  })}</td>
                  <td>#{ev.trackId}</td>
                  <td className={ev.className === 'paper_cardboard' ? 'paper' : bins[ev.bin].tone}>
                    {CLASS_DISPLAY_NAMES[ev.className]}
                  </td>
                  <td>{(ev.confidence * 100).toFixed(0)}%</td>
                  <td>{bins[ev.bin].destination}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
