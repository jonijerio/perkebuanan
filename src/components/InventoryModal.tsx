import {
  Backpack,
  Droplet,
  Flower2,
  Leaf,
  Milk,
  Pickaxe,
  Sparkles,
  Sprout,
  Wheat,
  Wrench,
  X,
} from 'lucide-react';
import type { FloraSpecies, InventoryState, ToolMode } from '../types/terrarium';

interface InventoryModalProps {
  open: boolean;
  inventory: InventoryState;
  activeTool: ToolMode;
  onClose: () => void;
  onSelectTool: (mode: ToolMode) => void;
}

const SEED_CATALOG: Array<{
  species: FloraSpecies;
  name: string;
  latin: string;
  tool: ToolMode;
  zoneHint: string;
}> = [
  {
    species: 'orchid',
    name: 'Anggrek Bulan',
    latin: 'Phalaenopsis',
    tool: 'plant-orchid',
    zoneHint: 'Rumah kaca & bedeng teduh',
  },
  {
    species: 'fern',
    name: 'Pakis Pedang',
    latin: 'Nephrolepis',
    tool: 'plant-fern',
    zoneHint: 'Tanah lembap & bedeng kebun',
  },
  {
    species: 'monstera',
    name: 'Monstera',
    latin: 'Monstera deliciosa',
    tool: 'plant-monstera',
    zoneHint: 'Bedeng luas & konservatori',
  },
  {
    species: 'vine',
    name: 'Sirih Rambat',
    latin: 'Philodendron',
    tool: 'plant-vine',
    zoneHint: 'Tepi bedeng & tiang rambat',
  },
];

function getDurabilityTone(percent: number): { bar: string; text: string; label: string } {
  if (percent >= 60) {
    return { bar: 'bg-[#4c9a6e]', text: 'text-[#67c58d]', label: 'Prima' };
  }
  if (percent >= 25) {
    return { bar: 'bg-[#d49b4b]', text: 'text-[#e3c074]', label: 'Terpakai' };
  }
  if (percent > 0) {
    return { bar: 'bg-[#d96652]', text: 'text-[#e08b67]', label: 'Hampir Aus' };
  }
  return { bar: 'bg-[#8f382e]', text: 'text-[#e08b67]', label: 'Perlu Asah/Perbaikan' };
}

export function InventoryModal({
  open,
  inventory,
  activeTool,
  onClose,
  onSelectTool,
}: InventoryModalProps) {
  if (!open) return null;

  const waterPct = Math.round((inventory.bucketWater / Math.max(1, inventory.maxBucketWater)) * 100);
  const fertStockPct = Math.round(
    (inventory.fertilizerCount / Math.max(1, inventory.maxFertilizer)) * 100,
  );
  const hoePct = Math.round((inventory.hoeDurability / Math.max(1, inventory.maxHoeDurability)) * 100);
  const fertDurPct = Math.round(
    (inventory.fertilizerDurability / Math.max(1, inventory.maxFertilizerDurability)) * 100,
  );

  const hoeTone = getDurabilityTone(hoePct);
  const fertTone = getDurabilityTone(fertDurPct);
  const milkPct = Math.round((inventory.milkCount / Math.max(1, inventory.maxMilk)) * 100);
  const feedPct = Math.round(
    (inventory.cattleFeedCount / Math.max(1, inventory.maxCattleFeed)) * 100,
  );

  const totalSeeds =
    inventory.seeds.orchid +
    inventory.seeds.fern +
    inventory.seeds.monstera +
    inventory.seeds.vine;

  const pickToolAndClose = (mode: ToolMode) => {
    onSelectTool(mode);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inventory-modal-title"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#090d0b]/85 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-[#c9a461]/40 bg-[#0e1311] shadow-[0_24px_64px_rgba(0,0,0,0.78)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#131916] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#c9a461]/35 bg-[#1b231f] text-[#c9a461]">
              <Backpack className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="inventory-modal-title"
                className="font-display text-lg font-semibold leading-tight text-[#f4f1ea]"
              >
                Tas Perlengkapan &amp; Benih
              </h2>
              <p className="text-[11px] text-[#9fa79e]">
                Pantau level air ember, ketahanan alat kebun, dan koleksi benih tanaman
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Inventaris"
            className="inline-flex items-center gap-1.5 rounded-md border border-white/12 px-2.5 py-1 text-xs font-medium text-[#c9cfc8] hover:border-white/30 hover:bg-white/5 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461]"
          >
            <span className="font-mono-tabular text-[11px] text-[#9fa79e]">I / Esc</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[78vh] overflow-y-auto p-5 space-y-5">
          {/* Section 1: Bucket Water & Tool Durability */}
          <section aria-label="Peralatan dan Sumber Daya">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c9a461]">
                Status Ember &amp; Ketahanan Alat
              </h3>
              <span className="text-[11px] text-[#9fa79e]">
                Perbaiki &amp; isi ulang di Sumur / Gudang (E)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {/* Water Bucket Card */}
              <div className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#141a17] p-3.5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1a2b33] text-[#59b2d9]">
                        <Droplet className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#f4f1ea]">Ember Air</div>
                        <div className="text-[11px] text-[#9fa79e]">
                          {inventory.bucketWater === 0
                            ? 'Kosong · Isi di Sumur'
                            : inventory.bucketWater === inventory.maxBucketWater
                              ? 'Terisi Penuh'
                              : 'Siap Menyiram'}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#79cbe8]">
                      {inventory.bucketWater}/{inventory.maxBucketWater}
                    </span>
                  </div>

                  {/* Visual Water Level Gauge */}
                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-[#b4bcb4]">
                      <span>Level Air</span>
                      <span className="font-mono-tabular">{waterPct}%</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {Array.from({ length: inventory.maxBucketWater }).map((_, idx) => {
                        const filled = idx < inventory.bucketWater;
                        return (
                          <div
                            key={idx}
                            className={`h-2 rounded-sm transition-colors ${
                              filled ? 'bg-[#4f9ec2]' : 'bg-white/10'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => pickToolAndClose('bucket')}
                  className={`mt-3 w-full rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                    activeTool === 'bucket'
                      ? 'border-[#4f9ec2] bg-[#4f9ec2] text-[#091418]'
                      : 'border-white/12 bg-[#1a221e] text-[#d5dad3] hover:border-[#4f9ec2]/60 hover:text-white'
                  }`}
                >
                  {activeTool === 'bucket' ? 'Sedang Dipakai' : 'Gunakan Ember'}
                </button>
              </div>

              {/* Hoe Durability Card */}
              <div className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#141a17] p-3.5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#2b2417] text-[#d4a459]">
                        <Pickaxe className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#f4f1ea]">Cangkul Kebun</div>
                        <div className={`text-[11px] font-medium ${hoeTone.text}`}>
                          {hoeTone.label}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#f0ece3]">
                      {hoePct}%
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-[#b4bcb4]">
                      <span className="inline-flex items-center gap-1">
                        <Wrench className="h-3 w-3 text-[#9fa79e]" />
                        <span>Ketahanan Mata</span>
                      </span>
                      <span className="font-mono-tabular">
                        {inventory.hoeDurability}/{inventory.maxHoeDurability}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        style={{ width: `${hoePct}%` }}
                        className={`h-full rounded-full transition-[width] duration-200 ${hoeTone.bar}`}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => pickToolAndClose('hoe')}
                  className={`mt-3 w-full rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                    activeTool === 'hoe'
                      ? 'border-[#d49b4b] bg-[#d49b4b] text-[#141008]'
                      : 'border-white/12 bg-[#1a221e] text-[#d5dad3] hover:border-[#d49b4b]/60 hover:text-white'
                  }`}
                >
                  {activeTool === 'hoe' ? 'Sedang Dipakai' : 'Gunakan Cangkul'}
                </button>
              </div>

              {/* Fertilizer Stock & Scoop Durability Card */}
              <div className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#141a17] p-3.5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#262417] text-[#c9a461]">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#f4f1ea]">Pupuk &amp; Sekop</div>
                        <div className={`text-[11px] font-medium ${fertTone.text}`}>
                          Sekop {fertTone.label}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#e9cb8c]">
                      {inventory.fertilizerCount}/{inventory.maxFertilizer}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] text-[#b4bcb4]">
                        <span>Stok Kantong</span>
                        <span className="font-mono-tabular">{fertStockPct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${fertStockPct}%` }}
                          className="h-full rounded-full bg-[#c9a461] transition-[width] duration-200"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px] text-[#b4bcb4]">
                        <span>Ketahanan Sekop</span>
                        <span className="font-mono-tabular">{fertDurPct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${fertDurPct}%` }}
                          className={`h-full rounded-full transition-[width] duration-200 ${fertTone.bar}`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => pickToolAndClose('fertilize')}
                  className={`mt-3 w-full rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                    activeTool === 'fertilize'
                      ? 'border-[#d49b4b] bg-[#d49b4b] text-[#141008]'
                      : 'border-white/12 bg-[#1a221e] text-[#d5dad3] hover:border-[#d49b4b]/60 hover:text-white'
                  }`}
                >
                  {activeTool === 'fertilize' ? 'Sedang Dipakai' : 'Gunakan Pupuk'}
                </button>
              </div>
            </div>
          </section>

          {/* Section 2: Collected Seeds */}
          <section aria-label="Koleksi Benih Tanaman">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c9a461]">
                Koleksi Benih Tanaman
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#b4bcb4]">
                Total {totalSeeds} benih siap tanam
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SEED_CATALOG.map((item) => {
                const count = inventory.seeds[item.species];
                const isSelected = activeTool === item.tool;
                const Icon =
                  item.species === 'orchid'
                    ? Flower2
                    : item.species === 'fern'
                      ? Leaf
                      : Sprout;

                return (
                  <div
                    key={item.species}
                    className={`flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors ${
                      isSelected
                        ? 'border-[#4c9a6e] bg-[#16221b]'
                        : 'border-white/10 bg-[#141a17]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1b241e] text-[#67c58d]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#f4f1ea] truncate">
                            {item.name}
                          </span>
                          <span className="text-[11px] italic text-[#9fa79e] truncate">
                            {item.latin}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#9fa79e] truncate">
                          {item.zoneHint}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <div
                          className={`font-mono-tabular text-sm font-semibold ${
                            count > 0 ? 'text-[#f4f1ea]' : 'text-[#e08b67]'
                          }`}
                        >
                          ×{count}
                        </div>
                        <div className="text-[10px] text-[#9fa79e]">benih</div>
                      </div>

                      <button
                        type="button"
                        disabled={count <= 0}
                        onClick={() => pickToolAndClose(item.tool)}
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#c9a461] ${
                          count <= 0
                            ? 'border-white/5 bg-white/5 text-[#6d756d] cursor-not-allowed'
                            : isSelected
                              ? 'border-[#4c9a6e] bg-[#4c9a6e] text-[#0c1410] cursor-pointer'
                              : 'border-white/15 bg-[#1a231e] text-[#d9dfd7] hover:border-[#4c9a6e]/65 hover:text-white cursor-pointer'
                        }`}
                      >
                        {isSelected ? 'Aktif' : 'Tanam'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 3: Cattle Ranch Supplies & Fresh Milk */}
          <section aria-label="Peternakan Sapi">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c9a461]">
                Peternakan Sapi · Susu &amp; Pakan
              </h3>
              <span className="text-[11px] text-[#9fa79e]">
                Gunakan Ember untuk memerah sapi atau isi palung jerami &amp; air di kandang (E)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-white/10 bg-[#141a17] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1c2326] text-[#f0ece3]">
                      <Milk className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#f4f1ea]">Susu Segar</div>
                      <div className="text-[11px] text-[#9fa79e]">
                        Hasil perahan Bella, Surya &amp; Melati
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#f4f1ea]">
                    {inventory.milkCount}/{inventory.maxMilk}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${milkPct}%` }}
                    className="h-full rounded-full bg-[#e8e3d5] transition-[width] duration-200"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-[#141a17] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#262216] text-[#d9b25f]">
                      <Wheat className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#f4f1ea]">Pakan Jerami</div>
                      <div className="text-[11px] text-[#9fa79e]">
                        Isi ulang di Gudang · Tuang ke palung pakan
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[#e9cb8c]">
                    {inventory.cattleFeedCount}/{inventory.maxCattleFeed}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${feedPct}%` }}
                    className="h-full rounded-full bg-[#d4a459] transition-[width] duration-200"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer Tip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#121714] px-5 py-2.5 text-[11px] text-[#9fa79e]">
          <span>Pangkas tanaman untuk +benih · Perah sapi di kandang untuk Susu Segar</span>
          <span>Isi air di Sumur Batu · Asah alat, ambil pupuk &amp; jerami di Gudang</span>
        </div>
      </div>
    </div>
  );
}
