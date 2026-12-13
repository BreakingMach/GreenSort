import type { BinId } from './modelConfig';

export const bins: Record<BinId, { name: string; destination: string; tone: string }> = {
  BIN_1_DEGRADABLE: { name: 'Degradable', destination: 'Bin 1', tone: 'organic' },
  BIN_2_PLASTIC: { name: 'Plastic', destination: 'Bin 2', tone: 'plastic' },
  BIN_3_METAL: { name: 'Metal', destination: 'Bin 3', tone: 'metal' },
  BIN_4_EWASTE: { name: 'E-Waste', destination: 'Bin 4', tone: 'electronics' },
  REJECT_CHUTE: { name: 'Glass / Other', destination: 'Reject chute', tone: 'glass' },
};
