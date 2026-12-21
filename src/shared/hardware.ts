export interface HwInfo {
  cpu: { name: string; cores: number; threads: number; ghz: number }
  gpu: { name: string; vramGB: number | null; driver: string; discrete: boolean }
  ram: { totalGB: number; sticks: number; sizesGB: number[]; speed: number; type: string; vendor: string }
  disk: { name: string; sizeGB: number; kind: 'NVMe' | 'SSD' | 'HDD'; bus: string }
  board: { vendor: string; model: string }
}

/** Shown in dev/browser or when detection fails. */
export const HW_FALLBACK: HwInfo = {
  cpu: { name: 'Ryzen 5 1600', cores: 6, threads: 12, ghz: 3.2 },
  gpu: { name: 'GeForce GTX 1650', vramGB: 4, driver: '', discrete: true },
  ram: { totalGB: 16, sticks: 2, sizesGB: [8, 8], speed: 2666, type: 'DDR4', vendor: '' },
  disk: { name: 'SSD', sizeGB: 128, kind: 'SSD', bus: 'SATA' },
  board: { vendor: '', model: 'Placa-mãe' }
}
