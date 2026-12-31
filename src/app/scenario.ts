import { buildYokneamIllitScenario, buildYokneamIllitTerrain, yokneamIllitListing } from "./scenarios/yokneamIllit.js";
import { telAzekaListing } from "./scenarios/telAzeka.js";
import { telAzekaCompanyListing } from "./scenarios/telAzekaCompany.js";
import { telAzekaAssaultListing } from "./scenarios/telAzekaAssault.js";
import { telAzekaAssault2Listing } from "./scenarios/telAzekaAssault2.js";
import { telAzekaTrenchListing } from "./scenarios/telAzekaTrench.js";
import { telAzekaDelayListing } from "./scenarios/telAzekaDelay.js";
import { yokneamUrbanListing } from "./scenarios/yokneamUrban.js";
import { yokneamRaidListing } from "./scenarios/yokneamRaid.js";
import { yokneamHouseListing } from "./scenarios/yokneamHouse.js";
import { yokneamHouseReserveListing } from "./scenarios/yokneamHouseReserve.js";
import { yokneamTunnelListing } from "./scenarios/yokneamTunnel.js";
import { yokneamBunkerListing } from "./scenarios/yokneamBunker.js";
import { yokneamBuriedBunkerListing } from "./scenarios/yokneamBuriedBunker.js";
import { yokneamBasementListing } from "./scenarios/yokneamBasement.js";
import type { Scenario, ScenarioListing } from "./scenarios/types.js";

export type { Scenario, ScenarioListing };

/**
 * The battles the app offers, in the order the picker shows them.
 *
 * Each entry is **generated** beside its builder by `tools/make-scenario.py`
 * from a JSON spec under `tools/scenarios/` — the forces, the charges, the
 * title and the picker's brief are all in the spec, so laying a battle out is
 * editing JSON rather than this file. The ground under each is generated too
 * (`tools/fetch-dtm.py` and `tools/fetch-osm.py`), so nothing on a map is
 * invented. Adding a battle is one line here, and `scenarioCatalogue.test.ts`
 * fails until every spec under `tools/scenarios/` is listed.
 */
export const SCENARIOS: readonly ScenarioListing[] = [
  yokneamIllitListing,
  telAzekaListing,
  telAzekaCompanyListing,
  telAzekaAssaultListing,
  telAzekaAssault2Listing,
  telAzekaTrenchListing,
  telAzekaDelayListing,
  yokneamUrbanListing,
  yokneamRaidListing,
  yokneamHouseListing,
  yokneamHouseReserveListing,
  yokneamTunnelListing,
  yokneamBunkerListing,
  yokneamBuriedBunkerListing,
  yokneamBasementListing,
];

/** The listing a `?scenario=` id names, or undefined for none or an unknown one. */
export function findScenario(id: string | null | undefined): ScenarioListing | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

/**
 * The demo: the Yokneam battle, whose lesson `scenario.test.ts` pins. Kept by
 * name so the tests that are about *the demo* do not depend on the picker's
 * order.
 */
export const buildDemoTerrain = buildYokneamIllitTerrain;
export const buildDemoScenario = buildYokneamIllitScenario;

/** The scenarios OPORD mode is offered on, the defence's order too: the first is decision 126's, Tel Azeka's company attack. */
export const OPORD_SCENARIOS: readonly string[] = ["telAzekaAssault", "telAzekaAssault2"];

/**
 * Whether an order mode is offered on `listing`: OPORD mode on the scenarios
 * above, and the defence's order only where the defender's brief names the
 * edge the attack comes from (`approach`; the author, 2026-12-25), so its
 * planning never falls back to where the attacker really stands.
 */
export function offersOrder(listing: ScenarioListing, mode: "opord" | "opordDefend"): boolean {
  return OPORD_SCENARIOS.includes(listing.id) && (mode === "opord" || listing.approach !== undefined);
}
