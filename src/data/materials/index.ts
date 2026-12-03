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
export {
  type MaterialLessonFlow,
  type Mat01LessonStepKind,
  type Mat01LessonStepMeta,
  MAT01_LESSON_FLOW,
  buildMat01StepMetas,
  buildMaterialStepMetas,
} from "./mat01-lesson";
export {
  MATERIAL_LESSON_FLOWS,
  getMaterialLessonFlow,
} from "./lessons-part-3";

export const MATERIALS: Material[] = [
  materialDasarKeamanan,
  materialSocialEngineering,
  materialPhishingPenipuan,
  materialKeamananOtp,
  materialKeamananAplikasi,
  materialVerifikasiInformasi,
];
