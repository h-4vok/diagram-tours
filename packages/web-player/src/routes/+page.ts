import type { PageLoad } from "./$types";
import { readOnlyEntry } from "$lib/tour-home";

/** The root page plays the only tour there is; otherwise it shows the home, with no tour selected. */
export const load: PageLoad = async ({ parent }) => {
  const { collection } = await parent();
  const { slug, tour } = readOnlyEntry(collection.entries) ?? { slug: "", tour: null };

  return { collection, initialStepIndex: 0, selectedSlug: slug, tour };
};
