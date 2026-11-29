import type { MessageKey } from "../../app/i18n";
import type { DivisionFeature } from "../../engine/division/arithmetic";

export const fieldLabels = {
  firstBlock: "divisionFirstBlock", quotient: "divisionQuotient", product: "divisionProduct", remainder: "divisionRemainder",
} as const satisfies Record<string, MessageKey>;
export const placeLabels = ["divisionHundreds", "divisionTens", "divisionUnits"] as const;
export const divisionFeatureLabels = {
  "one-digit-start": "divisionOneDigitStart",
  "two-digit-start": "divisionTwoDigitStart",
  "intermediate-remainder": "divisionIntermediateRemainder",
  "internal-zero": "divisionInternalZero",
  "trailing-zero": "divisionTrailingZero",
} as const satisfies Record<DivisionFeature, MessageKey>;
