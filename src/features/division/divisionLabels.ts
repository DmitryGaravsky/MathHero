import type { MessageKey } from "../../app/i18n";

export const fieldLabels = {
  firstBlock: "divisionFirstBlock", quotient: "divisionQuotient", product: "divisionProduct", remainder: "divisionRemainder",
} as const satisfies Record<string, MessageKey>;
export const placeLabels = ["divisionHundreds", "divisionTens", "divisionUnits"] as const;
