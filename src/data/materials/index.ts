import type { Material } from "../../types";
import {
  materialDasarKeamanan,
  materialPhishingPenipuan,
  materialSocialEngineering,
} from "./part-1";
import {
  materialKeamananAplikasi,
  materialKeamananOtp,
  materialVerifikasiInformasi,
} from "./part-2";

export {
  type FlattenedMaterialCardEntry,
  MATERIAL_CARD_DECKS,
  flattenMaterialDeck,
  getMaterialCardDeck,
} from "./cards";

export const MATERIALS: Material[] = [
  materialDasarKeamanan,
  materialSocialEngineering,
  materialPhishingPenipuan,
  materialKeamananOtp,
  materialKeamananAplikasi,
  materialVerifikasiInformasi,
];
